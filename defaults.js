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

/* Ordem usada no popup e no menu de botão direito. */
const AV_FIELDS = [
  { key: 'nome', label: 'Nome', type: 'text', autocomplete: 'name' },
  { key: 'email', label: 'E-mail', type: 'email', autocomplete: 'email' },
  { key: 'telefone', label: 'Telefone', type: 'tel', autocomplete: 'tel' },
  { key: 'linkedin', label: 'LinkedIn', type: 'url' },
  { key: 'github', label: 'GitHub', type: 'url' },
  { key: 'site', label: 'Site', type: 'url' },
  { key: 'cidade', label: 'Cidade', type: 'text' },
  { key: 'localizacao', label: 'Localização', type: 'text' },
  { key: 'pais', label: 'País', type: 'text' },
];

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
