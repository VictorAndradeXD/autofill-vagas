# Autofill Vagas

[![Testes](https://github.com/VictorAndradeXD/autofill-vagas/actions/workflows/test.yml/badge.svg)](https://github.com/VictorAndradeXD/autofill-vagas/actions/workflows/test.yml)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-16a34a)
![Sem dependências](https://img.shields.io/badge/runtime-0%20depend%C3%AAncias-16a34a)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Extensão do Chrome que preenche formulários de candidatura a vagas (Greenhouse, Lever, Gupy, Workday...) com os seus dados: nome, e-mail, telefone, LinkedIn, GitHub, site, cidade, localização e país.

Funciona **100% local**: sem servidor, sem conta e sem coleta de dados. O código roda como está, em HTML, CSS e JavaScript puros, sem bundler e sem build.

<p align="center">
  <img src="docs/demo-greenhouse.png" alt="Formulário estilo Greenhouse preenchido, com contorno verde nos campos reconhecidos" width="620">
  &nbsp;
  <img src="docs/popup.png" alt="Popup da extensão com o botão Preencher esta página e a seção Meus dados" width="220">
</p>

## Por quê

Quem se candidata a muitas vagas digita os mesmos dados dezenas de vezes por semana. O autocompletar do navegador ajuda pouco nesses formulários:

- Os campos costumam ter rótulos ou atributos fora do padrão.
- Muitos formulários ficam dentro de `iframe` (Greenhouse e Lever, por exemplo).
- Os campos são controlados por React, Angular ou Vue, que ignoram `input.value = "..."`.

Esta extensão resolve esses três problemas.

## Como usar

| Forma | Como |
| --- | --- |
| Popup | Clique no ícone e depois em **Preencher esta página** |
| Atalho | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> |
| Campo a campo | Botão direito num campo → **Autofill Vagas** → *Inserir Nome / E-mail / Telefone / ...* (funciona também dentro de iframes) |

Os campos preenchidos ganham um contorno verde por 2,5 s. O ícone da extensão mostra quantos campos foram preenchidos, somando todos os frames.

### Idiomas

A interface (popup, menu de botão direito e descrição) aparece em **português** ou **inglês**, conforme o idioma do Chrome, via [`chrome.i18n`](https://developer.chrome.com/docs/extensions/reference/api/i18n). Em qualquer outro idioma, ela aparece em inglês. Os textos ficam em [`_locales`](_locales): para adicionar um idioma, copie `_locales/en/messages.json` para `_locales/<código>/messages.json` e traduza os campos `message`.

O reconhecimento dos campos não depende do idioma do Chrome: formulários em português e em inglês são preenchidos nos dois casos.

## Instalação

> **Chrome Web Store:** em breve. O link aparece aqui assim que a extensão for aprovada.

Enquanto isso, a instalação manual leva uns 2 minutos e não exige saber programar:

1. **Baixe a extensão.** Nesta página, clique no botão verde **Code → Download ZIP** (ou [baixe direto](https://github.com/VictorAndradeXD/autofill-vagas/archive/refs/heads/main.zip)) e descompacte o arquivo.
2. **Abra a página de extensões.** Digite `chrome://extensions` na barra de endereço e ative o **Modo do desenvolvedor**, no canto superior direito.
3. **Carregue a pasta.** Clique em **Carregar sem compactação** e escolha a pasta descompactada, a que tem o arquivo `manifest.json` dentro.
4. **Cadastre seus dados.** Clique no ícone de quebra-cabeça da barra e fixe o **Autofill Vagas**. Depois abra o popup, preencha **Meus dados** e clique em **Salvar**.

Pronto: abra uma vaga e clique em **Preencher esta página**, ou use <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd>.

> Não apague nem mova a pasta depois de instalar, porque o Chrome carrega a extensão direto dela. Para atualizar, baixe de novo, substitua a pasta e clique em ↻ no card da extensão em `chrome://extensions`.

Os dados ficam em `chrome.storage.sync` e acompanham você em todos os Chromes logados na mesma conta. Nada é enviado para servidor nenhum: veja a [política de privacidade](PRIVACY.md).

Para desenvolver, clone com git:

```bash
git clone https://github.com/VictorAndradeXD/autofill-vagas.git
```

> **Opcional:** para já vir com os seus dados ao instalar, copie `profile.example.json` para `profile.local.json` e edite. Esse arquivo está no `.gitignore` e serve só de valor padrão. O que você salva no popup sempre tem prioridade.

Se o atalho não funcionar (algum outro programa pode estar usando a mesma combinação), troque-o em `chrome://extensions/shortcuts`.

## Como funciona

```
popup / atalho / menu de contexto
            │
            ▼
   background.js (service worker)
            │  chrome.scripting.executeScript({ allFrames: true, func: avFillPage })
            ▼
   fill.js roda em cada frame ──► classifica cada campo ──► setter nativo + eventos
            │
            ▼
   soma dos frames ──► badge no ícone (4 s)
```

**1. Encontrar os campos.** A extensão percorre `input`, `textarea` e `select` visíveis, habilitados e editáveis, inclusive dentro de *shadow DOM* aberto. Ficam de fora os tipos `hidden`, `file`, `checkbox`, `radio`, `password`, `submit`, `button`, `date` e `number`. Campos que já têm valor são pulados, a menos que **Sobrescrever** esteja ligado.

**2. Descobrir o que cada campo pede.** O texto de cada campo é montado a partir de várias fontes:

- `label[for]` e `label` ancestral;
- `aria-label` e `aria-labelledby`;
- `placeholder`, `title`, `name`, `id`, `autocomplete` e `data-automation-id`.

Quando não há nenhum texto legível, a extensão usa o texto do contêiner pai: sobe até 4 níveis e para se o contêiner já tiver outro campo. Tudo é normalizado para minúsculas, sem acentos, e `firstName` vira `first name`.

**3. Classificar.** `type="email"` e `type="tel"` são sinais fortes. Nos demais casos, as regras são testadas nesta ordem, em português e inglês:

| Valor | Palavras-chave |
| --- | --- |
| LinkedIn | linkedin |
| GitHub | github |
| E-mail | email, e-mail |
| Telefone | phone, telefone, celular, whatsapp, mobile, tel |
| Primeiro nome | first name, primeiro nome, given name |
| Sobrenome | last name, sobrenome, surname, family name |
| Site | portfolio, website, site pessoal, personal site, blog |
| Cidade | city, cidade |
| Localização | location, localização, where are you based |
| País | country, país (num `<select>`, escolhe *Brazil* ou *Brasil*) |
| Nome completo | full name, nome completo, your name; ou "name" e "nome" sozinhos |

Campos que falam de **outra pessoa ou entidade** nunca são preenchidos: company, empresa, employer, referência, reference, recruiter, indicação, emergency, username, usuário, mãe, pai, school, faculdade.

As palavras-chave são comparadas a partir do início de uma palavra. Assim, *ethnicity* não casa com *city*, *preference* não casa com *reference* e *pai* não casa com *país*. URLs de exemplo em placeholders, como `github.com/username`, não disparam as exclusões.

**4. Escrever o valor de um jeito que o framework perceba.** React, Vue e Angular sobrescrevem a propriedade `value` do elemento. Por isso a extensão chama o *setter nativo* do protótipo (`HTMLInputElement.prototype`) e depois dispara `input`, `change` e `blur`.

## Testes

```bash
npm install
npm test           # unitários com jsdom
npm run test:e2e   # ponta a ponta num Chromium/Chrome real (headless)
```

- **Unitários (jsdom).** As funções são serializadas com `toString()` e avaliadas dentro do documento, exatamente como o `chrome.scripting.executeScript` faz. Se alguma função depender de algo de fora dela, o teste quebra. Os testes usam três formulários de exemplo em [`test/fixtures`](test/fixtures):
  - um no estilo Greenhouse, em inglês, com First Name e Last Name separados;
  - um no estilo Gupy, em português, só com placeholder;
  - um com "Nome da empresa" e outros campos de terceiros, que **não** podem ser preenchidos.

  Também cobrem a opção de sobrescrever, a compatibilidade com o React (*value tracker*), o *shadow DOM* e a inserção pelo menu de contexto. Um teste à parte confere se as traduções em `_locales` têm as mesmas chaves e se toda chave usada no código existe.
- **Ponta a ponta.** O teste abre um Chromium headless e carrega a extensão pelo DevTools Protocol (`Extensions.loadUnpacked`). A página de teste tem o formulário Gupy no topo e o Greenhouse num **iframe de outra origem**. O teste confere os dois frames, o badge, a inserção pelo menu de contexto e se o popup aparece traduzido no idioma do Chrome (rode com `LANGUAGE=pt_BR` ou `LANGUAGE=en` para escolher).

O CI roda as duas suítes no GitHub Actions a cada push.

## Estrutura

```
manifest.json         Manifest V3: permissões, atalho, popup
background.js         service worker: popup, atalho, menu de contexto, badge
fill.js               funções injetadas na página (autocontidas)
defaults.js           perfil padrão, lista de campos, leitura do perfil
popup.html / .js      interface
_locales/             textos da interface em pt_BR e en (chrome.i18n)
profile.example.json  modelo para profile.local.json (opcional, fora do git)
PRIVACY.md            política de privacidade (exigida pela Chrome Web Store)
store/                imagens e textos da página da Chrome Web Store
icons/                ícones gerados por scripts/make-icons.js (Node puro, sem libs)
test/                 testes unitários (jsdom), e2e (Chromium) e formulários de exemplo
```

## Privacidade

Nenhum dado sai do seu navegador. A extensão não faz requisições de rede. A permissão `<all_urls>` existe só para injetar o preenchimento nas páginas e iframes de qualquer site de vagas, e a injeção só acontece quando você aciona a extensão. Detalhes na [política de privacidade](PRIVACY.md).

## Licença

[MIT](LICENSE)
