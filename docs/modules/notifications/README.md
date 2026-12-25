# 📧 Notificações e E-mail

Tudo que a aplicação envia: templates, fila de saída, feature flags e os
gatilhos de cada aviso.

- **Configuração SMTP**: [`docs/guides/GMAIL_SMTP_CONFIGURATION.md`](../../guides/GMAIL_SMTP_CONFIGURATION.md)
- **Diagrama de fluxo**: [`docs/diagrams/flow/notification/notification-flow.puml`](../../diagrams/flow/notification/notification-flow.puml)

---

## 🧭 Como um aviso acontece

```text
módulo de domínio            NotificationService     EmailDispatchService     email_outbox        EmailOutboxWorker
(cadastro, contato, ...)  →  nomeia o fato        →  renderiza + flags     →  grava a linha  →   entrega (a cada minuto)
```

O request **não** fala com o SMTP: ele grava a intenção e responde. A entrega é
do worker, que tenta, reagenda com backoff e desiste depois de 5 tentativas.

Antes o envio era síncrono dentro do request e uma falha virava só uma linha de
log — ninguém sabia o que deixou de chegar.

---

## 📁 Estrutura

```text
src/communication/notification/
├── notification.module.ts
├── types.ts                          # dados de cada template, ligados à chave
├── constants/
│   ├── email.constants.ts            # nome, slogan, rodapé
│   ├── email-theme.constants.ts      # paleta e medidas
│   └── notification.constants.ts     # outbox, lembretes, logs
├── enums/
│   ├── email-template-key.enum.ts    # o catálogo
│   └── email-outbox-status.enum.ts
├── templates/
│   ├── layout/email-layout.ts        # moldura e blocos (botão, lista, citação)
│   ├── auth.templates.ts
│   ├── inbound.templates.ts
│   ├── operations.templates.ts
│   └── email-template.registry.ts    # chave → renderizador, tipado
├── outbox/
│   ├── email-outbox.entity.ts
│   ├── email-outbox.repository.ts
│   ├── email-outbox.service.ts
│   └── email-outbox.worker.ts        # @Cron a cada minuto
├── services/
│   ├── email-dispatch.service.ts     # renderiza, consulta flags, enfileira
│   └── notification.service.ts       # fachada do domínio
└── preview/
    ├── email-preview.controller.ts
    └── email-preview.samples.ts
```

---

## ✉️ Os templates

Dezesseis, todos com dados tipados. A chave e os dados andam juntos: passar o
payload de um template em outro **não compila**.

```ts
await this.dispatcher.dispatch(
  EmailTemplateKey.PASSWORD_RESET,
  { userName, resetLink, ttlMinutes },   // ← só este formato serve aqui
  [user.email],
);
```

| Chave | Quando |
|-------|--------|
| `password-reset` | pedido de recuperação de senha |
| `password-changed` | senha alterada |
| `email-verification` | cadastro criado ou reenvio pedido |
| `account-approved` | coordenação ativa a conta |
| `contact-received` | formulário de contato do site |
| `event-notice` | evento criado, atualizado ou cancelado |
| `feedback-received` | feedback do site |
| `comment-received` | comentário publicado, aguardando revisão |
| `team-assignment-changed` | membro entra ou sai de uma equipe |
| `pagela-reminder` | pagelas pendentes após a visita |
| `visit-report-reminder` | visita sem relatório |
| `image-shared-notification` | foto nova no feed de abrigos (coordenação revisa) |
| `image-rejected-notification` | publicação reprovada (autor) |
| `feed-comment-pending` / `feed-comment-approved` / `feed-comment-rejected` | moderação de comentários do feed |

### Escrever um template novo

1. Uma chave em `EmailTemplateKey`.
2. Os dados em `EmailTemplateDataMap` (`types.ts`).
3. O renderizador, compondo os blocos de `templates/layout/email-layout.ts`.
4. A entrada em `EMAIL_TEMPLATES`.
5. Uma amostra em `EMAIL_PREVIEW_SAMPLES` — **sem ela não compila**, então o
   preview nunca fica para trás do catálogo.

O TypeScript cobra os passos 2, 4 e 5.

### Escape

Todo dado do usuário passa por `escapeHtml`. Os blocos `definitionList`,
`quotedText` e a saudação escapam sozinhos; ao interpolar direto num
`paragraph`, escape na mão — há teste cobrindo isso.

---

## 👀 Preview

Revisar um template exigia provocar o acontecimento real e abrir a caixa de
entrada. Agora:

```
GET /email-previews            # lista, com assunto e link de cada um
GET /email-previews/:key       # o HTML, direto no navegador
GET /email-previews/:key/text  # a versão texto
```

Só admin, e nada é enviado.

---

## 🎚️ Feature flags

| Flag | Efeito |
|------|--------|
| `email_delivery` | chave-mestra: desligada, **nenhum** e-mail sai |
| `email_<tipo>` | desliga um tipo (ex.: `email_pagela_reminder`, `email_image_shared_notification`) |

Regra: **todo template nasce com a própria flag `email_*`** (`emailFeatureFlagKey`);
o teste `email-flag-catalog.spec.ts` falha se um `EmailTemplateKey` ficar sem flag.
As flags são internas (prefixo `email_`): não aparecem em `GET /feature-flags/map`.
As chaves legadas `email-*` ainda existem no banco (rollout em dois passos do
plano 08) e seguem escondidas do mapa público; a remoção do prefixo `email-` em
`INTERNAL_FEATURE_FLAG_PREFIXES` só pode ocorrer **depois** de o plano 08 apagar essas linhas.

**Flag ausente = ligada.** `isEnabled` devolve `false` para flag inexistente, o
que desligaria a recuperação de senha num banco sem as linhas; por isso o
módulo usa `isEnabledOrDefault(chave, true)`.

O e-mail barrado por flag **fica registrado** no outbox como `skipped`:
desligar o envio não apaga o rastro de que a aplicação quis avisar alguém.
A flag é conferida ao enfileirar **e de novo no envio**: o que já estava `pending`
(ou aguardando nova tentativa) quando a flag foi desligada também vira `skipped`.

No ambiente local `email_delivery` fica **desligada** — sem isso, rodar
os testes dispararia e-mail de verdade, porque `env/local.env` costuma ter
credencial real do Gmail. Flags internas têm cache de 5 s: mudar a flag leva até 5 s para valer.

---

## 📬 A fila de saída (`email_outbox`)

Uma linha por destinatário — uma caixa recusada não impede as outras, e o
histórico mostra quem recebeu o quê.

| Coluna | Para quê |
|--------|----------|
| `status` | `pending`, `sent`, `failed`, `skipped` |
| `attempts` / `lastError` | quantas tentativas e o motivo da última falha |
| `scheduledFor` | quando tentar; o backoff empurra para frente |
| `dedupeKey` | impede a mesma cobrança duas vezes |

Backoff de 60 s dobrando a cada tentativa, teto de 1 h, 5 tentativas.

O `dedupeKey` é o que permite o agendador rodar todo dia sem transformar uma
pendência em cobrança diária.

---

## ⏰ Lembretes

`src/shelter/reminders/` — ficam no domínio de abrigo, que é quem conhece as
tabelas de visita, pagela e equipe. Uma passada por dia às 9h.

- **Relatório de visita**: visita com data passada (2 dias de carência, janela
  de 30 dias) e sem relatório → líderes da equipe.
- **Pagela**: acolhidos ativos sem pagela na visita mais recente → líderes.
  Só cobra se **alguma** pagela já foi lançada naquela visita: nenhuma pode
  significar que a visita não ocorreu.

---

## ⚙️ Configuração

| Variável | Para quê |
|----------|----------|
| `GMAIL_SMTP_USER` / `GMAIL_SMTP_APP_PASSWORD` | credencial de envio |
| `EMAIL_FROM_NAME` | remetente exibido (padrão: Orfanatos NIB) |
| `APP_URL` | endereço do frontend nos links; sem ela, cai no mapa por ambiente |
| `APP_LOGO_URL` | logo do cabeçalho (aceita `CONTACT_EMAIL_LOGO_URL` como legado) |

**Sem credencial a API sobe normalmente** e o e-mail fica na fila com erro de
configuração. Antes o provider lia a credencial no construtor: um ambiente sem
`GMAIL_SMTP_USER` — o caso de `env/prod.env` — derrubava o boot inteiro.

---

## 🧪 Testes

```bash
npx jest src/communication/notification src/shelter/reminders
npx playwright test --config=playwright.live.config.ts e2e/live/notifications/email-outbox.api.spec.ts e2e/live/notifications/email-previews.api.spec.ts   # no repo do app
```

---

### E2E (repositório do app, `e2e/live/notifications/`)

- `email-previews.api.spec.ts`: autorização das 3 rotas de prévia (4 perfis + 404).
- `email-outbox.api.spec.ts`: `SELECT` em `email_outbox` — flag do tipo desligada ou mestra desligada ⇒ linhas `skipped`; ambas ligadas ⇒ linhas `pending/sent/failed` por admin ativo com template e assunto corretos; SMTP indisponível não desfaz a origem (a entrega é do worker); payload inválido ⇒ 400 e outbox inalterado. O sink é a tabela: **SMTP nunca é real** e a rodada começa com todas as `email_*` desligadas (projeto `setup`).
- Idempotência por `dedupeKey`: sem rota que a exercite (só o agendador de lembretes); coberta em `email-outbox.service.spec.ts`.
- O outbox é trilha de auditoria: não há rota para apagar linhas, então as do E2E ficam (identificáveis pelo `RUN_TAG` no corpo).
- Sem tela administrativa de e-mail/prévia: não há E2E de UI nem mobile 375 px.

## 📌 Débitos conhecidos

- O worker roda em **todas** as instâncias. Com mais de uma, duas passadas
  podem pegar a mesma linha: falta um `SELECT ... FOR UPDATE SKIP LOCKED` ou
  uma coluna de posse. Hoje a aplicação roda em instância única.
- Não há tela de administração do outbox; a consulta é por SQL.
- `POST /auth/forgot-password` ainda revela quais e-mails existem (ver o README
  do módulo auth).

## Central de notificações

A caixa persistida é independente da entrega de e-mails. A flag `notification_center` libera a leitura e a gestão para administradores, líderes e membros autenticados. O servidor usa o destinatário da sessão. Um ID alheio recebe 404 nas operações individuais e é ignorado em lotes.

| Método | Caminho sob `/notifications/me` | Resultado |
| --- | --- | --- |
| GET | `/summary` | Total, não lidas e revisão para polling. O campo legado `recentUnread` é uma lista vazia. |
| GET | raiz | Página de avisos, do mais recente ao mais antigo. |
| GET | `/:id` | Detalhe de um aviso próprio. |
| PATCH | `/:id/read`, `/:id/unread` | Aviso atualizado. Repetir a leitura preserva a primeira data. |
| PATCH | `/read-all` | Marca toda a caixa como lida. |
| POST | `/bulk-status` | Recebe `ids` e o booleano `read`. |
| POST | `/bulk-delete` | Exclui os avisos indicados em `ids`. |
| DELETE | `/:id`, `/read` | Exclui um aviso ou todas as lidas. |

A lista aceita `page` a partir de 1, `limit` de 1 a 50, `status` (ALL, READ ou UNREAD, sem diferenciar maiúsculas), `source`, `type` e `search` de até 100 caracteres. A busca trata % e _ literalmente. Lotes aceitam 1 a 100 UUIDs v4. Um corpo inválido recebe 400. Ações coletivas retornam `summary` e `updatedCount` ou `deletedCount`.

O serviço de criação exclui o autor por padrão. A geração do Estúdio avisa o solicitante ao concluir e todos os administradores ativos se falhar. Ações manuais, moderação, cadastros, agenda e lembretes usam uma chave de evento por destinatário. O agendador diário das 03h30 remove lidas há mais de 90 dias e não lidas criadas há mais de 180 dias.

Aplique a migration ExpandInbox antes de iniciar produtores novos. Antes de reverter, verifique a presença de valores novos nos três enums, pois o esquema anterior não os aceita.
