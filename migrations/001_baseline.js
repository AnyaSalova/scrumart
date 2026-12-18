// Настройка доски: стадии видеопроизводства и WIP-лимиты (NULL — без лимита).
// Это часть структуры, а не демо-записи: без колонок доску не построить.
const COLUMNS = [
  ['brief', 'Бриф', 3, 1],
  ['script', 'Сценарий', 2, 2],
  ['shooting', 'Съёмка', 2, 3],
  ['editing', 'Монтаж', 2, 4],
  ['review', 'Согласование', 2, 5],
  ['done', 'Готово', null, 6],
];

// Команда студии — из кого выбирается исполнитель карточки.
// Роли — из ролевой модели третьего курса (менеджер / участник / наблюдатель / администратор).
const USERS = [
  ['Анна Салова', 'менеджер'],
  ['Илья Морозов', 'участник'],
  ['Дарья Ким', 'участник'],
  ['Максим Орлов', 'участник'],
];

const SCHEMA = `
-- COLUMN третьего курса; имя board_columns, потому что COLUMN — служебное слово SQL
CREATE TABLE IF NOT EXISTS board_columns (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  wip_limit  INTEGER CHECK (wip_limit > 0),
  position   INTEGER NOT NULL
);

-- USER третьего курса без email и password_hash: входа в систему в этой версии нет
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  role        TEXT NOT NULL CHECK (role IN ('менеджер', 'участник', 'наблюдатель', 'администратор')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- CARD третьего курса; description добавлено по FR-03
CREATE TABLE IF NOT EXISTS cards (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL CHECK (title <> ''),
  description   TEXT NOT NULL DEFAULT '',
  column_id     TEXT NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
  assignee_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  priority      TEXT NOT NULL CHECK (priority IN ('Низкий', 'Средний', 'Высокий')),
  deadline      DATE,
  is_blocked     BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_reason TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Новая таблица: отказ по WIP-лимиту должен переживать перезапуск
CREATE TABLE IF NOT EXISTS wip_refusals (
  id           SERIAL PRIMARY KEY,
  attempted_by TEXT NOT NULL,
  card_title   TEXT NOT NULL,
  column_id    TEXT NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
  cards_count  INTEGER NOT NULL,
  wip_limit    INTEGER NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wip_events (
 id SERIAL PRIMARY KEY,
 refusal_id INTEGER NOT NULL UNIQUE REFERENCES wip_refusals(id) ON DELETE CASCADE,
 observed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
`;


exports.up = async function(knex) {
  await knex.raw(SCHEMA);
  for (const [id,title,wip_limit,position] of COLUMNS)
    await knex('board_columns').insert({id,title,wip_limit,position}).onConflict('id').ignore();
  for (const [name,role] of USERS)
    await knex('users').insert({name,role}).onConflict('name').ignore();
};
exports.down = async () => { throw Error('Для отката используйте копию базы'); };
