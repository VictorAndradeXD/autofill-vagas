const $ = (sel) => document.querySelector(sel);

function setStatus(text, kind = '') {
  const el = $('#status');
  el.textContent = text;
  el.className = kind;
}

function renderFields(profile) {
  const container = $('#fields');
  container.replaceChildren();
  for (const field of AV_FIELDS) {
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = field.label;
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
  setStatus('Preenchendo…');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.runtime.sendMessage({ type: 'fill', tabId: tab && tab.id });
    if (!res || !res.ok) throw new Error(res && res.error);
    if (res.count > 0) setStatus(`${res.count} campo(s) preenchido(s)`, 'ok');
    else setStatus('Nenhum campo reconhecido. Use o botão direito no campo.');
  } catch (err) {
    console.warn('[Autofill Vagas]', err);
    setStatus('Não foi possível acessar esta página (ex.: chrome:// ou Chrome Web Store).', 'error');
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
  saved.textContent = 'Salvo ✓';
  setTimeout(() => { saved.textContent = ''; }, 2000);
}

$('#fill').addEventListener('click', fillPage);
$('#form').addEventListener('submit', saveProfile);
avGetProfile().then(renderFields);
