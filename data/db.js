const { Pool, types } = require('pg');
const pkg = require('../package.json');

// Поле DATE отдаём строкой 'ГГГГ-ММ-ДД', без перевода в часовой пояс
types.setTypeParser(1082, (v) => v);

const APP = {
  name: 'ScrumArt',
  description: 'Веб-сервис управления проектами для небольших студий видеопродакшена',
  version: pkg.version,
};

// Адрес базы задаёт docker-compose.yml (сервис db), пароля в коде нет
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const priorities = ['Низкий', 'Средний', 'Высокий'];

async function init() {
  const knex = require('knex')({client:'pg', connection:process.env.DATABASE_URL});
  try {
    const [,files] = await knex.migrate.latest({directory: require('path').join(__dirname,'../migrations')});
    console.log('Миграции:', files);
  } finally { await knex.destroy(); }
}

const CARD_SELECT = `
  SELECT c.id, c.project, c.title, c.description, c.column_id AS column, c.priority, c.deadline,
         c.is_blocked AS blocked, COALESCE(c.blocked_reason, '') AS "blockReason", c.created_at AS "createdAt",
         c.assignee_id AS "assigneeId", COALESCE(u.name, 'не назначен') AS assignee, COALESCE(u.role, '—') AS "assigneeRole"
  FROM cards c LEFT JOIN users u ON u.id = c.assignee_id`;

async function getColumns() {
  const { rows } = await pool.query(`
    SELECT b.id, b.title, b.wip_limit AS wip, COUNT(c.id)::int AS count
    FROM board_columns b LEFT JOIN cards c ON c.column_id = b.id
    GROUP BY b.id ORDER BY b.position`);
  return rows.map((col) => ({ ...col, full: col.wip !== null && col.count >= col.wip }));
}

async function getColumn(id) {
  const cols = await getColumns();
  return cols.find((c) => c.id === id) || null;
}

async function getMembers() {
  const { rows } = await pool.query('SELECT id, name AS "fullName", role FROM users ORDER BY id');
  return rows;
}

async function getCards() {
  const { rows } = await pool.query(`${CARD_SELECT} ORDER BY c.id`);
  return rows;
}

async function getCard(id) {
  const { rows } = await pool.query(`${CARD_SELECT} WHERE c.id = $1`, [id]);
  return rows[0] || null;
}


async function submit(form) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [col] } = await client.query('SELECT wip_limit FROM board_columns WHERE id=$1 FOR UPDATE', [form.column]);
    const { rows: [row] } = await client.query('SELECT count(*)::int AS n FROM cards WHERE column_id=$1', [form.column]);
    let result;
    if (col.wip_limit !== null && row.n >= col.wip_limit) {
      const event = await client.query(`WITH denied AS (
        INSERT INTO wip_refusals (attempted_by,card_title,column_id,cards_count,wip_limit)
        VALUES ('Менеджер проекта (продюсер)',$1,$2,$3,$4) RETURNING id
      ) INSERT INTO wip_events(refusal_id) SELECT id FROM denied RETURNING refusal_id`,
      [form.title,form.column,row.n,col.wip_limit]);
      result = {refusal: event.rows[0].refusal_id};
    } else {
      const card = await client.query(`INSERT INTO cards (title, description, column_id, assignee_id, priority, deadline, project)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [form.title, form.description, form.column, form.assigneeId, form.priority, form.deadline || null, form.project]);
      result = {id: card.rows[0].id};
    }
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

async function status() {
  const {rows} = await pool.query(`SELECT e.refusal_id, e.observed_at, r.card_title, b.title,
    r.cards_count, r.wip_limit, count(*) OVER () AS total FROM wip_events e
    JOIN wip_refusals r ON r.id=e.refusal_id JOIN board_columns b ON b.id=r.column_id
    ORDER BY e.id DESC LIMIT 1`);
  return rows[0];
}

async function getLastRefusal(id) {
  const { rows } = await pool.query(`
    SELECT r.attempted_by AS who, r.card_title AS title, b.title AS column,
           r.cards_count AS count, r.wip_limit AS wip, r.created_at AS at
    FROM wip_refusals r JOIN board_columns b ON b.id = r.column_id
    WHERE ($1::integer IS NULL OR r.id=$1) ORDER BY r.id DESC LIMIT 1`, [id]);
  return rows[0] || null;
}

module.exports = {
  APP, priorities, pool, init,
  getColumns, getColumn, getMembers, getCards, getCard, submit, status, getLastRefusal,
};
