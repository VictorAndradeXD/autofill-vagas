/* Confere as traduções em _locales: todo idioma tem as mesmas chaves e os
 * mesmos placeholders, e toda chave usada no código existe. Uma chave faltando
 * no chrome.i18n vira texto vazio (ou a própria chave) na interface, sem erro. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const LOCALES = fs.readdirSync(path.join(ROOT, '_locales'));
const messages = Object.fromEntries(LOCALES.map((loc) => [loc, JSON.parse(read(`_locales/${loc}/messages.json`))]));
const base = messages[manifest.default_locale];

test('o default_locale do manifest existe e há pt_BR e en', () => {
  assert.ok(base, `_locales/${manifest.default_locale} não existe`);
  assert.ok(messages.pt_BR, 'falta _locales/pt_BR');
  assert.ok(messages.en, 'falta _locales/en');
});

for (const loc of LOCALES) {
  test(`${loc}: mesmas chaves e placeholders do ${manifest.default_locale}`, () => {
    assert.deepEqual(Object.keys(messages[loc]).sort(), Object.keys(base).sort());
    for (const [key, entry] of Object.entries(messages[loc])) {
      assert.ok(entry.message, `${loc}.${key} sem texto`);
      assert.deepEqual(Object.keys(entry.placeholders || {}).sort(), Object.keys(base[key].placeholders || {}).sort(),
        `${loc}.${key}: placeholders diferentes`);
      for (const name of Object.keys(entry.placeholders || {})) {
        assert.ok(entry.message.includes(`$${name.toUpperCase()}$`), `${loc}.${key} não usa $${name.toUpperCase()}$`);
      }
    }
    assert.ok(messages[loc].extDescription.message.length <= 132, `${loc}: descrição passa de 132 caracteres`);
  });
}

test('toda chave usada no código existe nas traduções', () => {
  const used = new Set();
  const collect = (text, rx) => { for (const m of text.matchAll(rx)) used.add(m[1]); };
  collect(read('manifest.json'), /__MSG_(\w+)__/g);
  collect(read('popup.html'), /data-i18n="(\w+)"/g);
  for (const file of ['popup.js', 'background.js', 'defaults.js']) {
    collect(read(file), /avT\('(\w+)'/g);
    collect(read(file), /msg: '(\w+)'/g);
  }
  assert.ok(used.size > 10, 'nenhuma chave encontrada: a busca quebrou?');
  for (const key of used) assert.ok(base[key], `chave "${key}" usada no código e ausente em _locales`);
});
