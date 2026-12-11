# Textos para a Chrome Web Store

Este arquivo reúne tudo o que o painel de desenvolvedor pede, pronto para copiar e colar. O pacote sai de `npm run zip`, que gera `autofill-vagas.zip` sem o `profile.local.json`.

## Pacote

`autofill-vagas.zip`

## Página da loja

**Nome:** Autofill Vagas

**Resumo** (até 132 caracteres):

> Preenche formulários de candidatura a vagas (Greenhouse, Lever, Gupy) com seus dados em um clique. 100% local.

**Descrição:**

> Cansado de digitar nome, e-mail, telefone e LinkedIn em cada candidatura? O Autofill Vagas preenche os formulários de vagas por você.
>
> COMO USAR
> • Clique no ícone e em "Preencher esta página"
> • Ou use o atalho Alt+Shift+F
> • Ou clique com o botão direito num campo → Autofill Vagas → Inserir Nome, E-mail, Telefone, LinkedIn, GitHub, Site, Cidade, Localização ou País
>
> O QUE ELE FAZ
> • Reconhece os campos em português e em inglês, pelo rótulo, pelo placeholder ou pelo texto ao redor
> • Separa nome e sobrenome quando o formulário pede os dois
> • Escolhe "Brasil" ou "Brazil" no seletor de país
> • Funciona em Greenhouse, Lever, Gupy, Workday e outros, inclusive dentro de iframes
> • Funciona com sites feitos em React, Angular e Vue
> • Destaca em verde cada campo preenchido e mostra a contagem no ícone
>
> O QUE ELE NÃO FAZ
> • Não preenche campos sobre empresa, referências, recrutador, contato de emergência ou nome dos pais
> • Não apaga o que você já digitou (a menos que você ative "Sobrescrever")
> • Não envia seus dados para lugar nenhum: tudo fica no seu navegador, sincronizado só com a sua conta do Chrome
>
> Código aberto: https://github.com/VictorAndradeXD/autofill-vagas

**Categoria:** Produtividade (Ferramentas, se for essa a opção)
**Idioma:** Português (Brasil)

## Imagens (pasta `store/`)

| Campo do painel | Arquivo |
| --- | --- |
| Ícone da loja (128×128) | `icons/icon128.png` |
| Capturas de tela (1280×800) | `store/screenshot-1-greenhouse.jpg`, `store/screenshot-2-gupy.jpg`, `store/screenshot-3-empresa.jpg` |
| Bloco promocional pequeno (440×280) | `store/promo-440x280.jpg` |

## Práticas de privacidade

**Descrição do propósito único:**

> Preencher formulários de candidatura a vagas com os dados de perfil que o próprio usuário cadastrou na extensão.

**Justificativas das permissões:**

- **storage:** Guardar localmente o perfil (nome, e-mail, telefone, links, cidade) que o usuário digita no popup, para usá-lo no preenchimento.
- **scripting:** Inserir os dados do perfil nos campos do formulário da página aberta, só quando o usuário aciona a extensão (botão, atalho ou menu de contexto).
- **contextMenus:** Oferecer o menu de botão direito "Autofill Vagas", que insere um dado específico no campo clicado.
- **Permissão de host (`<all_urls>`):** Formulários de candidatura ficam em domínios variados (sites de empresas, Greenhouse, Lever, Gupy, Workday) e muitas vezes dentro de iframes de outro domínio. Por isso a extensão precisa poder injetar o preenchimento em qualquer site e em todos os frames da página. A injeção só acontece por ação explícita do usuário. A extensão não lê nem envia o conteúdo das páginas.
- **Código remoto:** Não, a extensão não usa código remoto. Todo o JavaScript está no pacote.

**Uso de dados:** marque **"Informações de identificação pessoal"** (nome, e-mail, telefone). Marque também as três declarações:

- não vendo nem transfiro dados de usuários a terceiros, fora dos casos de uso aprovados;
- não uso nem transfiro dados de usuários para fins não relacionados ao propósito único do item;
- não uso nem transfiro dados de usuários para avaliar crédito ou conceder empréstimos.

**URL da política de privacidade:**

> https://github.com/VictorAndradeXD/autofill-vagas/blob/main/PRIVACY.md

## Distribuição

- **Visibilidade:** Pública (ou "Não listada" para liberar só para quem tiver o link)
- **Regiões:** todas
