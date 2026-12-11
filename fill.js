/* Funções injetadas nas páginas com chrome.scripting.executeScript({ func }).
 *
 * O Chrome serializa cada função com toString() e a executa dentro da página
 * (em cada frame), então elas precisam ser AUTOCONTIDAS: nada de usar variáveis
 * ou funções declaradas fora delas. Por isso os helpers ficam aninhados e há um
 * pouco de duplicação entre avFillPage e avInsertValue. */

/**
 * Preenche os campos reconhecidos do documento (frame) atual.
 * @param {object} profile perfil do usuário (veja AV_DEFAULTS em defaults.js)
 * @returns {number} quantos campos foram preenchidos neste frame
 */
function avFillPage(profile) {
  const overwrite = Boolean(profile.sobrescrever);
  const fullName = String(profile.nome || '').trim().replace(/\s+/g, ' ');
  const space = fullName.indexOf(' ');
  const VALUES = {
    linkedin: profile.linkedin,
    github: profile.github,
    email: profile.email,
    telefone: profile.telefone,
    primeiroNome: space === -1 ? fullName : fullName.slice(0, space),
    sobrenome: space === -1 ? '' : fullName.slice(space + 1),
    site: profile.site,
    cidade: profile.cidade,
    localizacao: profile.localizacao,
    pais: profile.pais,
    nome: fullName,
  };

  const IGNORED_TYPES = new Set([
    'hidden', 'file', 'checkbox', 'radio', 'password', 'submit', 'button', 'date', 'number',
    'image', 'reset', 'color', 'range', 'time', 'datetime-local', 'month', 'week',
  ]);

  /* Minúsculas, sem acentos, só letras/dígitos separados por um espaço. */
  const normalize = (s) => String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const splitCamel = (s) => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* "prefix": a palavra precisa começar numa fronteira ("ethnicity" não casa
   * com "city", "preference" não casa com "reference").
   * "whole": fronteira dos dois lados ("pai" não casa com "pais"). */
  const prefix = (w) => new RegExp('(?:^|[^a-z0-9])' + escapeRx(normalize(w)));
  const whole = (w) => new RegExp('(?:^|[^a-z0-9])' + escapeRx(normalize(w)) + '(?:$|[^a-z0-9])');
  const anywhere = (w) => new RegExp(escapeRx(normalize(w)));

  const EXCLUDE = [
    ...['company', 'empresa', 'employer', 'referência', 'reference', 'recruiter', 'recrutador',
      'indicação', 'emergency', 'emergência', 'username', 'user name', 'usuário',
      'school', 'escola', 'faculdade'].map(prefix),
    ...['mãe', 'pai'].map(whole),
  ];

  /* Em ordem de prioridade. "exact": o texto inteiro de alguma fonte é a palavra. */
  const RULES = [
    { key: 'linkedin', rx: ['linkedin'].map(anywhere) },
    { key: 'github', rx: ['github'].map(anywhere) },
    { key: 'email', rx: ['email', 'e-mail'].map(prefix) },
    { key: 'telefone', rx: [...['phone', 'telefone', 'celular', 'whatsapp', 'mobile'].map(prefix), whole('tel')] },
    { key: 'primeiroNome', rx: ['first name', 'firstname', 'primeiro nome', 'given name', 'givenname'].map(prefix) },
    { key: 'sobrenome', rx: ['last name', 'lastname', 'sobrenome', 'surname', 'family name', 'familyname'].map(prefix) },
    { key: 'site', rx: ['portfolio', 'website', 'site pessoal', 'personal site', 'blog'].map(prefix) },
    { key: 'cidade', rx: [...['city', 'cidade'].map(prefix), whole('address level2')] },
    { key: 'localizacao', rx: ['location', 'localização', 'where are you based'].map(prefix) },
    { key: 'pais', rx: ['country', 'país'].map(prefix) },
    {
      key: 'nome',
      rx: ['full name', 'fullname', 'nome completo', 'your name', 'seu nome'].map(prefix),
      exact: ['name', 'nome'],
    },
  ];
  const COUNTRY_RULE = RULES.find((r) => r.key === 'pais');
  const BRAZIL_RX = [whole('brazil'), whole('brasil')];

  /* URLs de exemplo em placeholders ("github.com/username") não contam para a exclusão. */
  const URL_RX = /(?:https?:\/\/|www\.)\S*|[\w-]+\.(?:com|dev|io|me|org|net)(?:\.br)?\/\S*/gi;

  const cleanText = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function ariaLabelledByText(el) {
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    const root = el.getRootNode();
    return ids.map((id) => {
      const ref = (root.getElementById ? root.getElementById(id) : null) || el.ownerDocument.getElementById(id);
      return ref ? ref.textContent : '';
    }).join(' ');
  }

  function containerText(el) {
    let node = el.parentElement;
    for (let i = 0; i < 4 && node; i += 1, node = node.parentElement) {
      const fields = node.querySelectorAll('input:not([type="hidden"]), textarea, select');
      if (fields.length > 1) break; // o contêiner já engloba outro campo: texto ambíguo
      const text = cleanText(node.innerText || node.textContent);
      if (text) return text.slice(0, 120);
    }
    return '';
  }

  /* Textos que descrevem o campo, já normalizados. */
  function describe(el) {
    const human = [];
    if (el.labels) for (const label of el.labels) human.push(label.textContent);
    const ancestorLabel = el.closest('label');
    if (ancestorLabel) human.push(ancestorLabel.textContent);
    human.push(el.getAttribute('aria-label'), ariaLabelledByText(el), el.getAttribute('placeholder'), el.getAttribute('title'));

    const attrs = [];
    for (const name of ['name', 'id', 'autocomplete', 'data-automation-id']) {
      const v = el.getAttribute(name);
      if (v) attrs.push(v, splitCamel(v));
    }

    const raw = [...human, ...attrs].map(cleanText).filter(Boolean);
    // name/id costumam ser códigos ("input_23"): sem texto "humano", olha o contêiner.
    if (!human.some((t) => cleanText(t))) {
      const around = containerText(el);
      if (around) raw.push(around);
    }
    return raw;
  }

  function classify(el) {
    const raw = describe(el);
    const texts = raw.map(normalize).filter(Boolean);
    const hay = texts.join(' | ');
    const hayNoUrls = raw.map((t) => normalize(t.replace(URL_RX, ' '))).join(' | ');
    if (EXCLUDE.some((rx) => rx.test(hayNoUrls))) return null;

    if (el.tagName === 'SELECT') {
      return COUNTRY_RULE.rx.some((rx) => rx.test(hay)) ? 'pais' : null;
    }

    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'email') return 'email';
    if (type === 'tel') return 'telefone';

    for (const rule of RULES) {
      if (rule.rx.some((rx) => rx.test(hay))) return rule.key;
      if (rule.exact && texts.some((t) => rule.exact.includes(t))) return rule.key;
    }
    return null;
  }

  function isVisible(el) {
    if (typeof el.checkVisibility === 'function') {
      return el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
    }
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
  }

  function isCandidate(el) {
    if (el.disabled || el.readOnly) return false;
    if (el.tagName === 'INPUT' && IGNORED_TYPES.has((el.type || 'text').toLowerCase())) return false;
    return isVisible(el);
  }

  function isFilled(el) {
    if (el.tagName === 'SELECT') return el.selectedIndex > 0 && el.value !== '';
    return el.value.trim() !== '';
  }

  /* Setter nativo do protótipo: passa por cima do "value tracker" do React e
   * de propriedades sobrescritas por Vue/Angular; depois avisa o framework. */
  function setNativeValue(el, value) {
    const win = el.ownerDocument.defaultView || window;
    const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT' ? win.HTMLSelectElement.prototype
        : win.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new win.Event('input', { bubbles: true }));
    el.dispatchEvent(new win.Event('change', { bubbles: true }));
    el.dispatchEvent(new win.FocusEvent('blur'));
  }

  function highlight(el) {
    const prev = { outline: el.style.outline, outlineOffset: el.style.outlineOffset };
    el.style.outline = '2px solid #16a34a';
    el.style.outlineOffset = '1px';
    setTimeout(() => {
      el.style.outline = prev.outline;
      el.style.outlineOffset = prev.outlineOffset;
    }, 2500);
  }

  function collectFields(root, out) {
    for (const el of root.querySelectorAll('input, textarea, select')) out.push(el);
    for (const host of root.querySelectorAll('*')) {
      if (host.shadowRoot) collectFields(host.shadowRoot, out);
    }
    return out;
  }

  let filled = 0;
  for (const el of collectFields(document, [])) {
    if (!isCandidate(el)) continue;
    if (!overwrite && isFilled(el)) continue;
    const key = classify(el);
    if (!key) continue;

    if (el.tagName === 'SELECT') {
      const option = Array.from(el.options).find((o) => {
        const t = normalize(o.textContent) + ' ' + normalize(o.value);
        return BRAZIL_RX.some((rx) => rx.test(t));
      });
      if (!option || el.value === option.value) continue;
      setNativeValue(el, option.value);
    } else {
      const value = String(VALUES[key] || '').trim();
      if (!value || el.value === value) continue;
      setNativeValue(el, value);
    }
    highlight(el);
    filled += 1;
  }
  return filled;
}

/**
 * Insere um valor no campo em foco (o que recebeu o clique direito) do frame atual.
 * @param {string} value
 * @returns {boolean} se conseguiu inserir
 */
function avInsertValue(value) {
  let el = document.activeElement;
  while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
  if (!el || el === document.body || !value) return false;

  if (el.isContentEditable) {
    el.focus();
    document.execCommand('selectAll', false, null);
    return document.execCommand('insertText', false, value);
  }
  if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return false;
  if (el.disabled || el.readOnly) return false;

  const win = el.ownerDocument.defaultView || window;
  const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
  el.dispatchEvent(new win.Event('change', { bubbles: true }));
  el.dispatchEvent(new win.FocusEvent('blur'));

  const prev = { outline: el.style.outline, outlineOffset: el.style.outlineOffset };
  el.style.outline = '2px solid #16a34a';
  el.style.outlineOffset = '1px';
  setTimeout(() => {
    el.style.outline = prev.outline;
    el.style.outlineOffset = prev.outlineOffset;
  }, 2500);
  return true;
}

/* Para os testes em Node (no service worker, `module` não existe). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { avFillPage, avInsertValue };
}
