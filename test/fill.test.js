/* Testa as funções de fill.js com jsdom, executando-as do mesmo jeito que o
 * Chrome faz: serializando com toString() e avaliando dentro da página. Se a
 * função depender de algo de fora dela, o teste quebra. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { avFillPage, avInsertValue } = require('../fill.js');

const PROFILE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'profile.example.json'), 'utf8'));

/* jsdom não tem layout nem Element.checkVisibility (Chrome 105+): simulamos o
 * suficiente para "display: none" e "visibility: hidden". */
function polyfillCheckVisibility(win) {
  win.Element.prototype.checkVisibility = function checkVisibility() {
    for (let n = this; n && n.nodeType === 1; n = n.parentElement) {
      if (win.getComputedStyle(n).display === 'none') return false;
    }
    return win.getComputedStyle(this).visibility !== 'hidden';
  };
}

function load(fixture) {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', fixture), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  polyfillCheckVisibility(dom.window);
  return dom;
}

/* Equivalente a chrome.scripting.executeScript({ func, args }). */
function inject(dom, fn, ...args) {
  return dom.window.eval(`(${fn.toString()})`)(...args);
}

const val = (dom, sel) => dom.window.document.querySelector(sel).value;

describe('Greenhouse (inglês, First/Last Name separados)', () => {
  test('preenche os campos reconhecidos e informa a contagem', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    const count = inject(dom, avFillPage, PROFILE);

    assert.equal(val(dom, '#first_name'), 'Maria');
    assert.equal(val(dom, '#last_name'), 'Clara Souza Lima');
    assert.equal(val(dom, '#email'), PROFILE.email);
    assert.equal(val(dom, '#phone'), PROFILE.telefone);
    assert.equal(val(dom, '#job_application_location'), PROFILE.cidade, '"Location (City)" pede a cidade');
    assert.equal(val(dom, '#country'), 'BR');
    assert.equal(val(dom, '#job_application_answers_attributes_0_text_value'), PROFILE.linkedin);
    assert.equal(val(dom, '#job_application_answers_attributes_1_text_value'), PROFILE.github,
      'placeholder "github.com/username" não deve disparar a exclusão por "username"');
    assert.equal(val(dom, '#job_application_answers_attributes_2_text_value'), PROFILE.site);
    assert.equal(count, 9);
  });

  test('não mexe em perguntas desconhecidas, empresa, ocultos, desabilitados e somente leitura', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    inject(dom, avFillPage, PROFILE);

    for (const sel of [
      '#job_application_answers_attributes_3_text_value', // How did you hear...
      '#job_application_answers_attributes_4_text_value', // textarea "Why..."
      '#job_application_answers_attributes_5_text_value', // Current company
      '#job_application_answers_attributes_6_text_value', // number
      '#phone_old', // display:none
      '#email_confirm', // disabled
      '#city_ro', // readonly
      'input[type=hidden]',
    ]) {
      assert.equal(val(dom, sel), '', `${sel} deveria continuar vazio`);
    }
  });

  test('destaca os campos preenchidos com contorno verde', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    inject(dom, avFillPage, PROFILE);
    const doc = dom.window.document;
    assert.match(doc.querySelector('#email').style.outline, /solid/);
    assert.equal(doc.querySelector('#job_application_answers_attributes_3_text_value').style.outline, '');
  });
});

describe('Gupy (português, só placeholder)', () => {
  test('preenche pelo placeholder e pelo texto do contêiner', (t) => {
    const dom = load('gupy.html');
    t.after(() => dom.window.close());
    const count = inject(dom, avFillPage, PROFILE);

    assert.equal(val(dom, '#input-1'), PROFILE.nome);
    assert.equal(val(dom, '#input-2'), PROFILE.email);
    assert.equal(val(dom, '#input-3'), PROFILE.telefone);
    assert.equal(val(dom, '#input-4'), PROFILE.cidade);
    assert.equal(val(dom, '#input-5'), PROFILE.linkedin);
    assert.equal(val(dom, '#input-6'), PROFILE.site);
    assert.equal(val(dom, '#input-7'), PROFILE.github);
    assert.equal(val(dom, '#input-8'), PROFILE.localizacao, 'texto do contêiner: "Onde você mora? (localização)"');
    assert.equal(val(dom, '#select-1'), 'br', '<select> de país escolhe "Brasil"');
    assert.equal(count, 9);
  });

  test('ignora CPF, data, número, senha, nome da mãe e textarea livre', (t) => {
    const dom = load('gupy.html');
    t.after(() => dom.window.close());
    inject(dom, avFillPage, PROFILE);
    for (const sel of ['#input-9', '#input-10', '#input-11', '#input-12', '#input-13', '#textarea-1']) {
      assert.equal(val(dom, sel), '', `${sel} deveria continuar vazio`);
    }
  });
});

describe('Campos de empresa e de terceiros', () => {
  test('"Nome da empresa" e afins NÃO são preenchidos', (t) => {
    const dom = load('empresa.html');
    t.after(() => dom.window.close());
    const count = inject(dom, avFillPage, PROFILE);

    for (const sel of ['#empresa_nome', '#company', '#employer', '#referencia', '#emergencia',
      '#recruiter', '#mae', '#pai', '#user', '#faculdade']) {
      assert.equal(val(dom, sel), '', `${sel} deveria continuar vazio`);
    }
    assert.equal(val(dom, '#nome'), PROFILE.nome, '"Nome" sozinho recebe o nome completo');
    assert.equal(val(dom, '#email'), PROFILE.email);
    assert.equal(count, 2);
  });
});

describe('Opção "sobrescrever"', () => {
  test('desligada: preserva o que já foi digitado', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    dom.window.document.querySelector('#email').value = 'outro@exemplo.com';
    const count = inject(dom, avFillPage, { ...PROFILE, sobrescrever: false });
    assert.equal(val(dom, '#email'), 'outro@exemplo.com');
    assert.equal(count, 8);
  });

  test('ligada: substitui o valor existente', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    dom.window.document.querySelector('#email').value = 'outro@exemplo.com';
    inject(dom, avFillPage, { ...PROFILE, sobrescrever: true });
    assert.equal(val(dom, '#email'), PROFILE.email);
  });
});

describe('Compatibilidade com frameworks', () => {
  test('usa o setter nativo e dispara input, change e blur (padrão do React)', (t) => {
    const dom = load('greenhouse.html');
    t.after(() => dom.window.close());
    const win = dom.window;
    const el = win.document.querySelector('#first_name');

    // Imita o "value tracker" do React: um setter na própria instância que
    // registra o valor. Se a extensão usasse el.value = x, o React acharia que
    // nada mudou e o onChange não dispararia.
    const native = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
    let tracked = '';
    Object.defineProperty(el, 'value', {
      configurable: true,
      get() { return native.get.call(this); },
      set(v) { tracked = v; native.set.call(this, v); },
    });
    const events = [];
    let reactOnChange = false;
    el.addEventListener('input', () => {
      events.push('input');
      if (el.value !== tracked) reactOnChange = true;
    });
    el.addEventListener('change', () => events.push('change'));
    el.addEventListener('blur', () => events.push('blur'));

    inject(dom, avFillPage, PROFILE);
    assert.equal(el.value, 'Maria');
    assert.deepEqual(events, ['input', 'change', 'blur']);
    assert.ok(reactOnChange, 'o React perceberia a mudança');
  });

  test('o evento input borbulha até o formulário (delegação de eventos)', (t) => {
    const dom = load('gupy.html');
    t.after(() => dom.window.close());
    let bubbled = 0;
    dom.window.document.querySelector('form').addEventListener('input', () => { bubbled += 1; });
    const count = inject(dom, avFillPage, PROFILE);
    assert.equal(bubbled, count);
  });

  test('encontra campos dentro de shadow DOM aberto', (t) => {
    const dom = new JSDOM('<!DOCTYPE html><body><job-form></job-form></body>', { runScripts: 'outside-only' });
    t.after(() => dom.window.close());
    polyfillCheckVisibility(dom.window);
    const host = dom.window.document.querySelector('job-form');
    host.attachShadow({ mode: 'open' }).innerHTML = '<label>E-mail <input id="mail"></label>';
    const count = inject(dom, avFillPage, PROFILE);
    assert.equal(count, 1);
    assert.equal(host.shadowRoot.querySelector('#mail').value, PROFILE.email);
  });
});

describe('Menu de botão direito (avInsertValue)', () => {
  test('insere o valor no campo em foco, mesmo sem rótulo reconhecível', (t) => {
    const dom = load('gupy.html');
    t.after(() => dom.window.close());
    const el = dom.window.document.querySelector('#input-9'); // CPF: o autofill ignora
    el.focus();
    let changed = false;
    el.addEventListener('change', () => { changed = true; });
    assert.equal(inject(dom, avInsertValue, 'https://mariaclara.dev'), true);
    assert.equal(el.value, 'https://mariaclara.dev');
    assert.ok(changed);
  });

  test('retorna false quando não há campo editável em foco', (t) => {
    const dom = load('gupy.html');
    t.after(() => dom.window.close());
    assert.equal(inject(dom, avInsertValue, 'x'), false);
  });
});
