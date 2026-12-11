const $ = (sel) => document.querySelector(sel);

function setStatus(text, kind = '') {
  const el = $('#status');
  el.textContent = text;
  el.className = kind;
}

/* Textos fixos do popup.html: cada elemento com data-i18n recebe a mensagem. */
function translatePage() {
  document.documentElement.lang = avT('htmlLang');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = avT(el.dataset.i18n);
}

function renderFields(profile) {
  const container = $('#fields');
  container.replaceChildren();
  for (const field of AV_FIELDS) {
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = avT(field.msg);
    const input = document.createElement('input');
    input.type = field.type || 'text';
    input.name = field.key;
    input.value = profile[field.key] || '';
    input.autocomplete = 'off';
    label.append(input);
    container.append(label);
  }
  $('#sobrescrever').checked = Boolean(profile.sobrescrever);
}

async function fillPage() {
  const button = $('#fill');
  button.disabled = true;
  setStatus(avT('statusFilling'));
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.runtime.sendMessage({ type: 'fill', tabId: tab && tab.id });
    if (!res || !res.ok) throw new Error(res && res.error);
    if (res.count === 1) setStatus(avT('statusFilledOne'), 'ok');
    else if (res.count > 1) setStatus(avT('statusFilledMany', [String(res.count)]), 'ok');
    else setStatus(avT('statusNoneFound'));
  } catch (err) {
    console.warn('[Autofill Vagas]', err);
    setStatus(avT('statusError'), 'error');
  } finally {
    button.disabled = false;
  }
}

async function saveProfile(event) {
  event.preventDefault();
  const data = { sobrescrever: $('#sobrescrever').checked };
  for (const field of AV_FIELDS) {
    data[field.key] = $(`#fields input[name="${field.key}"]`).value.trim();
  }
  await chrome.storage.sync.set(data);
  const saved = $('#saved');
  saved.textContent = avT('saved');
  setTimeout(() => { saved.textContent = ''; }, 2000);
}

translatePage();
$('#fill').addEventListener('click', fillPage);
$('#form').addEventListener('submit', saveProfile);
avGetProfile().then(renderFields);
