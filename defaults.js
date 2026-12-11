/* Perfil padrão e lista de campos. Carregado pelo service worker (importScripts)
 * e pelo popup (<script>). Os seus dados reais ficam em profile.local.json, que
 * não vai para o git: veja profile.example.json. */

const AV_DEFAULTS = {
  nome: '',
  email: '',
  telefone: '',
  linkedin: '',
  github: '',
  site: '',
  cidade: '',
  localizacao: '',
  pais: 'Brasil',
  sobrescrever: false,
};

/* Ordem usada no popup e no menu de botão direito. "msg" é a chave do rótulo
 * em _locales/<idioma>/messages.json. */
const AV_FIELDS = [
  { key: 'nome', msg: 'fieldNome', type: 'text', autocomplete: 'name' },
  { key: 'email', msg: 'fieldEmail', type: 'email', autocomplete: 'email' },
  { key: 'telefone', msg: 'fieldTelefone', type: 'tel', autocomplete: 'tel' },
  { key: 'linkedin', msg: 'fieldLinkedin', type: 'url' },
  { key: 'github', msg: 'fieldGithub', type: 'url' },
  { key: 'site', msg: 'fieldSite', type: 'url' },
  { key: 'cidade', msg: 'fieldCidade', type: 'text' },
  { key: 'localizacao', msg: 'fieldLocalizacao', type: 'text' },
  { key: 'pais', msg: 'fieldPais', type: 'text' },
];

/* Texto traduzido para o idioma do Chrome (cai no default_locale do manifest
 * quando o idioma não tem tradução). Na falta da chave, devolve a própria chave
 * para o erro ficar visível em vez de um texto vazio. */
function avT(key, substitutions) {
  return chrome.i18n.getMessage(key, substitutions) || key;
}

/* Perfil efetivo: o que foi salvo no chrome.storage.sync; o que faltar vem de
 * profile.local.json (se existir) e, por último, de AV_DEFAULTS. */
async function avGetProfile() {
  let local = {};
  try {
    const res = await fetch(chrome.runtime.getURL('profile.local.json'));
    if (res.ok) local = await res.json();
  } catch (_) {
    /* sem profile.local.json: fica só com AV_DEFAULTS */
  }
  return chrome.storage.sync.get({ ...AV_DEFAULTS, ...local });
}
