# Política de privacidade · Autofill Vagas

*Última atualização: 11 de dezembro de 2026*

[English version below](#privacy-policy--autofill-vagas)

O Autofill Vagas é uma extensão do Chrome que preenche formulários de candidatura a vagas com dados que **você mesmo** digita. Ela foi feita para não coletar nada.

## Quais dados a extensão guarda

Ela guarda só o que você digita em **Meus dados**, no popup:

- nome;
- e-mail;
- telefone;
- links do LinkedIn, do GitHub e do site pessoal;
- cidade, localização e país;
- a preferência "Sobrescrever campos já preenchidos".

## Onde esses dados ficam

Os dados ficam em `chrome.storage.sync`, o armazenamento de extensões do próprio Chrome. Se a sincronização do Chrome estiver ativada, o Google sincroniza esses dados entre os navegadores da **sua** conta, como faz com favoritos e senhas. O desenvolvedor da extensão não tem acesso a eles.

## Como os dados são usados

Os dados são usados **só** para preencher campos de formulário na página aberta. Isso acontece apenas quando você aciona a extensão: pelo botão **Preencher esta página**, pelo atalho de teclado ou pelo menu de botão direito.

## O que a extensão não faz

- Não envia dados para nenhum servidor. A extensão não faz requisições de rede.
- Não usa analytics, rastreamento, cookies ou anúncios.
- Não lê nem guarda o conteúdo das páginas que você visita. Ela só olha os rótulos dos campos de formulário para saber o que preencher, e só quando você pede.
- Não vende, não aluga e não compartilha dados com terceiros.

## Permissões

| Permissão | Para quê |
| --- | --- |
| `storage` | Guardar o seu perfil no armazenamento do Chrome. |
| `scripting` | Inserir os dados nos campos do formulário quando você aciona a extensão. |
| `contextMenus` | Mostrar o menu "Autofill Vagas" no botão direito sobre um campo. |
| Acesso a todos os sites (`<all_urls>`) | Formulários de vaga ficam em sites variados e muitas vezes dentro de iframes de outros domínios (Greenhouse, Lever). Sem essa permissão, a extensão não alcança esses campos. |

## Como apagar os dados

Apague os campos em **Meus dados** e clique em **Salvar**, ou desinstale a extensão. Ao desinstalar, o Chrome remove os dados guardados por ela.

## Código aberto

O código-fonte completo está em https://github.com/VictorAndradeXD/autofill-vagas e pode ser auditado por qualquer pessoa.

## Contato

Dúvidas ou problemas: abra uma issue em https://github.com/VictorAndradeXD/autofill-vagas/issues.

---

# Privacy Policy · Autofill Vagas

*Last updated: December 11, 2026*

Autofill Vagas is a Chrome extension that fills in job application forms with data that **you** type into it. It is designed not to collect anything.

**Data stored.** Only what you type under "Meus dados" (My data): name, email, phone, LinkedIn, GitHub and website links, city, location, country, and the "overwrite filled fields" preference.

**Where it is stored.** In `chrome.storage.sync`, Chrome's own extension storage. If Chrome Sync is on, Google syncs it across browsers signed in to **your** account. The developer has no access to it.

**How it is used.** Only to fill form fields on the open page, and only when you trigger the extension: the popup button, the keyboard shortcut or the right-click menu.

**What the extension does not do.**

- It makes no network requests and sends no data to any server.
- It uses no analytics, tracking, cookies or ads.
- It does not read or store page content beyond the form field labels it needs, and only when you ask.
- It does not sell, rent or share data with third parties.

**Permissions.**

- `storage`: save your profile.
- `scripting`: write the values into form fields on demand.
- `contextMenus`: the right-click menu.
- Access to all sites: job forms live on many domains and often inside cross-origin iframes (Greenhouse, Lever).

**Deleting your data.** Clear the fields and click "Salvar", or uninstall the extension. Uninstalling removes its stored data.

**Source code.** https://github.com/VictorAndradeXD/autofill-vagas

**Contact.** https://github.com/VictorAndradeXD/autofill-vagas/issues
