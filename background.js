/* Service worker: popup, atalho de teclado, menu de botão direito e badge. */
importScripts('defaults.js', 'fill.js');

const MENU_ROOT = 'autofill-vagas';
const MENU_PREFIX = 'insert:';
const BADGE_MS = 4000;
const badgeTimers = new Map();

/* Recriado também ao abrir o Chrome: os títulos seguem o idioma do navegador,
 * que pode ter mudado desde a instalação. */
function buildContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ROOT, title: 'Autofill Vagas', contexts: ['editable'] });
    for (const field of AV_FIELDS) {
      chrome.contextMenus.create({
        id: MENU_PREFIX + field.key,
        parentId: MENU_ROOT,
        title: avT('menuInsert', [avT(field.msg)]),
        contexts: ['editable'],
      });
    }
  });
}
chrome.runtime.onInstalled.addListener(buildContextMenus);
chrome.runtime.onStartup.addListener(buildContextMenus);

async function flashBadge(tabId, text, color) {
  clearTimeout(badgeTimers.get(tabId));
  await chrome.action.setBadgeBackgroundColor({ tabId, color });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' });
  await chrome.action.setBadgeText({ tabId, text });
  badgeTimers.set(tabId, setTimeout(() => {
    badgeTimers.delete(tabId);
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }, BADGE_MS));
}

/* Preenche todos os frames da aba (Greenhouse, Lever etc. usam iframes). */
async function fillTab(tabId) {
  const profile = await avGetProfile();
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: avFillPage,
    args: [profile],
  });
  const count = results.reduce((sum, r) => sum + (typeof r.result === 'number' ? r.result : 0), 0);
  await flashBadge(tabId, String(count), count > 0 ? '#16a34a' : '#6b7280');
  return count;
}

async function activeTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab && tab.id;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'fill') return false;
  (async () => {
    const tabId = msg.tabId || await activeTabId();
    return fillTab(tabId);
  })().then(
    (count) => sendResponse({ ok: true, count }),
    (err) => sendResponse({ ok: false, error: String((err && err.message) || err) }),
  );
  return true; // resposta assíncrona
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'fill-page') return;
  const tabId = (tab && tab.id) || await activeTabId();
  if (!tabId) return;
  try {
    await fillTab(tabId);
  } catch (err) {
    console.warn('[Autofill Vagas]', err);
    await flashBadge(tabId, '!', '#dc2626');
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const id = String(info.menuItemId);
  if (!id.startsWith(MENU_PREFIX) || !tab || tab.id === undefined) return;
  const key = id.slice(MENU_PREFIX.length);
  const profile = await avGetProfile();
  const value = String(profile[key] || '').trim();
  if (!value) {
    await flashBadge(tab.id, '?', '#d97706'); // campo vazio no perfil
    return;
  }
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [info.frameId || 0] },
      func: avInsertValue,
      args: [value],
    });
    if (res && res.result) await flashBadge(tab.id, '1', '#16a34a');
  } catch (err) {
    console.warn('[Autofill Vagas]', err);
    await flashBadge(tab.id, '!', '#dc2626');
  }
});
