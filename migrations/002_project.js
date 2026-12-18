exports.up = knex => knex.schema.alterTable('cards', t => {
  t.string('project', 80).notNullable().defaultTo('Без проекта');
});
exports.down = knex => knex.schema.alterTable('cards', t => t.dropColumn('project'));
