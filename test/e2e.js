#!/usr/bin/env node
/* Teste ponta a ponta num Chromium/Chrome de verdade, sem dependências:
 *  - carrega a extensão pelo DevTools Protocol (Extensions.loadUnpacked), já que
 *    o --load-extension foi desativado nas versões recentes;
 *  - serve uma página com o formulário "Gupy" no topo e o "Greenhouse" num
 *    iframe de OUTRA origem;
 *  - aciona o preenchimento pelo service worker e confere os dois frames, o
 *    badge e a inserção do menu de botão direito.
 * Uso: npm run test:e2e   (CHROME_PATH=/caminho/do/chrome para escolher o binário) */
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures');
const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'profile.example.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const bin of ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome']) {
    try { return execFileSync('which', [bin], { encoding: 'utf8' }).trim(); } catch (_) { /* próximo */ }
  }
  throw new Error('Chrome/Chromium não encontrado: defina CHROME_PATH.');
}

function serve(pages) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const name = path.basename(req.url.split('?')[0]) || 'index.html';
      const body = pages[name] ?? (fs.existsSync(path.join(FIXTURES, name)) ? fs.readFileSync(path.join(FIXTURES, name)) : null);
      res.writeHead(body ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
      res.end(body || '');
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  const opened = new Promise((r) => { ws.onopen = r; });
  const send = (method, params = {}) => new Promise((r) => {
    seq += 1; pending.set(seq, r); ws.send(JSON.stringify({ id: seq, method, params }));
  });
  return {
    opened,
    close: () => ws.close(),
    async eval(expression) {
      const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    },
  };
}

/* Comandos de navegador pelo --remote-debugging-pipe (fd 3 escreve, fd 4 lê). */
function pipeCommand(chrome, method, params) {
  return new Promise((resolve, reject) => {
    let buf = '';
    chrome.stdio[4].on('data', (chunk) => {
      buf += chunk;
      const parts = buf.split('\0');
      buf = parts.pop();
      for (const part of parts) {
        const msg = JSON.parse(part);
        if (msg.id === 1) (msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result));
      }
    });
    chrome.stdio[3].write(JSON.stringify({ id: 1, method, params }) + '\0');
  });
}

async function main() {
  const other = await serve({});
  const otherOrigin = `http://localhost:${other.address().port}`;
  const gupyBody = fs.readFileSync(path.join(FIXTURES, 'gupy.html'), 'utf8').match(/<body>([\s\S]*)<\/body>/)[1];
  const top = await serve({
    'index.html': `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>e2e</title></head><body>
      ${gupyBody}<iframe src="${otherOrigin}/greenhouse.html" width="800" height="900"></iframe></body></html>`,
  });
  const topUrl = `http://127.0.0.1:${top.address().port}/index.html`;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autofill-vagas-e2e-'));
  const chrome = spawn(findChrome(), [
    '--headless=new', '--remote-debugging-pipe', '--remote-debugging-port=0', '--enable-unsafe-extension-debugging',
    `--user-data-dir=${userDataDir}`, '--no-first-run', '--no-default-browser-check', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  const sockets = [];
  try {
    const { id: extId } = await pipeCommand(chrome, 'Extensions.loadUnpacked', { path: ROOT });
    const portFile = path.join(userDataDir, 'DevToolsActivePort');
    for (let i = 0; i < 40 && !fs.existsSync(portFile); i += 1) await sleep(250);
    const devtools = `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').split('\n')[0]}`;

    let worker;
    for (let i = 0; i < 40 && !worker; i += 1) {
      const targets = await (await fetch(`${devtools}/json/list`)).json();
      worker = targets.find((t) => t.type === 'service_worker' && t.url === `chrome-extension://${extId}/background.js`);
      if (!worker) await sleep(250);
    }
    assert.ok(worker, 'service worker da extensão não subiu');
    const sw = connect(worker.webSocketDebuggerUrl);
    sockets.push(sw);
    await sw.opened;
    // O alvo do worker aparece antes de o Chrome expor a API "chrome" nele.
    for (let i = 0; i < 40; i += 1) {
      if (await sw.eval(`typeof chrome !== 'undefined' && !!chrome.storage && typeof avT === 'function'`)) break;
      await sleep(250);
    }
    await sw.eval(`chrome.storage.sync.set(${JSON.stringify(PROFILE)})`);

    const page = await (await fetch(`${devtools}/json/new?${topUrl}`, { method: 'PUT' })).json();
    const tab = connect(page.webSocketDebuggerUrl);
    sockets.push(tab);
    await tab.opened;
    for (let i = 0; i < 40; i += 1) {
      if (await tab.eval(`document.readyState === 'complete' && !!document.querySelector('iframe').contentWindow`)) break;
      await sleep(250);
    }
    await sleep(500);

    const out = await sw.eval(`(async () => {
      const [tab] = await chrome.tabs.query({ url: ${JSON.stringify(topUrl)} });
      const count = await fillTab(tab.id);
      const badge = await chrome.action.getBadgeText({ tabId: tab.id });
      const frames = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () =>
        Object.fromEntries([...document.querySelectorAll('input, select, textarea')]
          .filter((e) => e.id).map((e) => [e.id, e.value])) });
      return { tabId: tab.id, count, badge, top: frames.find((f) => f.frameId === 0).result,
        iframe: frames.find((f) => f.frameId !== 0).result };
    })()`);

    assert.equal(out.top['input-1'], PROFILE.nome);
    assert.equal(out.top['input-8'], PROFILE.localizacao);
    assert.equal(out.top['select-1'], 'br');
    assert.equal(out.top['input-13'], '', 'nome da mãe não é preenchido');
    assert.equal(out.iframe.first_name, 'Maria', 'iframe de outra origem também é preenchido');
    assert.equal(out.iframe.last_name, 'Clara Souza Lima');
    assert.equal(out.iframe.country, 'BR');
    assert.equal(out.iframe.job_application_answers_attributes_5_text_value, '', '"Current company" fica vazio');
    assert.equal(out.count, 18, '9 campos no topo + 9 no iframe');
    assert.equal(out.badge, '18');
    console.log(`✔ preencheu ${out.count} campos (topo + iframe de outra origem), badge "${out.badge}"`);

    await tab.eval(`document.querySelector('#input-9').focus()`);
    const inserted = await sw.eval(`(async () => {
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: ${out.tabId}, frameIds: [0] }, func: avInsertValue, args: [${JSON.stringify(PROFILE.github)}] });
      return r.result;
    })()`);
    assert.equal(inserted, true);
    assert.equal(await tab.eval(`document.querySelector('#input-9').value`), PROFILE.github);
    console.log('✔ menu de botão direito insere o valor no campo em foco');

    await sleep(4300);
    assert.equal(await sw.eval(`chrome.action.getBadgeText({ tabId: ${out.tabId} })`), '');
    console.log('✔ badge some depois de 4 s');

    const menuTitle = await sw.eval(`avT('menuInsert', [avT('fieldEmail')])`);
    assert.ok(menuTitle && !menuTitle.includes('menuInsert') && !menuTitle.includes('$'), `menu sem tradução: "${menuTitle}"`);

    const popupUrl = `chrome-extension://${extId}/popup.html`;
    await sw.eval(`chrome.tabs.create({ url: ${JSON.stringify(popupUrl)} }).then(() => true)`);
    let popupTarget;
    for (let i = 0; i < 40 && !popupTarget; i += 1) {
      popupTarget = (await (await fetch(`${devtools}/json/list`)).json()).find((t) => t.type === 'page' && t.url === popupUrl);
      if (!popupTarget) await sleep(250);
    }
    assert.ok(popupTarget, 'aba do popup não abriu');
    const popup = connect(popupTarget.webSocketDebuggerUrl);
    sockets.push(popup);
    await popup.opened;
    let where = '';
    for (let i = 0; i < 40; i += 1) {
      where = await popup.eval(`location.href + ' ' + document.readyState + ' ' + document.querySelectorAll('#fields label').length`)
        .catch((err) => err.message); // a aba pode estar no meio da navegação
      if (where === `${popupUrl} complete 9`) break;
      await sleep(250);
    }
    assert.equal(where, `${popupUrl} complete 9`, 'popup não terminou de carregar');
    const ui = await popup.eval(`({
        locale: chrome.i18n.getUILanguage(),
        lang: document.documentElement.lang,
        expectedLang: chrome.i18n.getMessage('htmlLang'),
        untranslated: [...document.querySelectorAll('[data-i18n]')]
          .filter((el) => !el.textContent || el.textContent !== chrome.i18n.getMessage(el.dataset.i18n))
          .map((el) => el.dataset.i18n),
        labels: [...document.querySelectorAll('#fields label')].map((l) => l.firstChild.textContent),
        button: document.querySelector('#fill').textContent,
      })`);
    assert.deepEqual(ui.untranslated, [], 'elementos do popup sem tradução');
    assert.equal(ui.lang, ui.expectedLang);
    assert.equal(ui.labels.length, 9);
    assert.ok(ui.labels.every((l) => l && !l.startsWith('field')), `rótulos sem tradução: ${ui.labels}`);
    console.log(`✔ popup traduzido (Chrome em ${ui.locale}): "${ui.button}", menu "${menuTitle}"`);
  } finally {
    sockets.forEach((s) => s.close());
    chrome.kill();
    top.close();
    other.close();
    await sleep(300);
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('✘', err.message);
  process.exit(1);
});
