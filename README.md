# Troca de Habilidades — versão pública (Render + Neon)

Troca gratuita de serviços entre pessoas de todo o Brasil: manicure por
cabeleireira, carona por outro serviço, etc. Sem dinheiro na troca.
Monetização (opcional, sempre por Pix, direto para a Andreia): Destaque
R$ 9,90/mês, e-books R$ 9,90 cada e doação de qualquer valor.

## O que é esta versão

Reescrita standalone do app que antes só rodava dentro do Muse, para
poder ser hospedada de graça no **Render** (Web Service, plano free) com
banco **Neon Postgres** (plano free). O cliente React foi reaproveitado;
o servidor foi reescrito em Node + Express + Drizzle (Postgres).

## Como funciona o login (decisão de segurança)

Na versão do Muse existia um único perfil "eu" compartilhado por todo
mundo que abria o app. Na versão pública isso seria inseguro: qualquer
visitante editaria o perfil da Andreia e veria as conversas dela. Por
isso cada pessoa cria a sua conta com **e-mail + senha** (senha guardada
só como hash bcrypt) e ganha o seu próprio perfil. O acesso usa token
JWT válido por 7 dias. Não há login social nem "esqueci a senha" por
e-mail nesta v1.

## Fotos

A foto do perfil é guardada no Postgres como data URL (até 5 MB, JPG/PNG/
WebP), sem depender de nenhum serviço externo de arquivos. É a solução
gratuita mais simples; se o app crescer, vale migrar as fotos para um
storage (ex.: Cloudflare R2) para não pesar o banco.

## Estrutura

- `client/` — React 19 + Vite + Tailwind 4 (Explorar, Publicar, Trocas,
  Segurança, Perfil, e-books, Destaque, doação, botão de Emergência,
  avaliação do app, anúncios salvos).
- `server/src/` — Express: `index.ts` (rotas + arquivos estáticos),
  `handlers.ts` (as 20 ações), `schema.ts` (Drizzle pg-core), `db.ts`
  (conexão + migração), `auth.ts` (bcrypt + JWT), `seed.ts` (exemplos).
- `migrations/001_init.sql` — tabelas: accounts, profiles, listings,
  proposals, messages, reviews, reports, blocks, app_feedback.
- `scripts/migrate.mjs` — aplica a migração manualmente.

## Variáveis de ambiente

| Variável | De onde vem |
|---|---|
| `DATABASE_URL` | Neon: painel do projeto → Connect → connection string (nunca no Git nem no chat) |
| `JWT_SECRET` | Frase longa e aleatória; no Render use "Generate" (render.yaml já pede) |
| `PORT` | O Render define sozinho; localmente, padrão 3000 |

## Rodar localmente (com um Postgres qualquer)

```bash
npm install
cp .env.example .env   # preencha DATABASE_URL com o seu Neon
npm run build
npm start              # abre em http://localhost:3000
```

## Publicar no Render (grátis) — ver DEPLOY.md

Resumo: conecte o repo no Render como Web Service (Node, plano Free),
`npm install && npm run build` como build, `npm start` como start, e
configure `DATABASE_URL` (Neon) e `JWT_SECRET`. O plano free dorme após
15 min sem uso e demora ~1 min para acordar no primeiro acesso.

## Novidades

- **Avaliação do app:** no topo do Explorar, no cartão "Gostou do app?
  Avalie!" (5 estrelas clicáveis direto ali, com confirmação na tela),
  e na seção completa no Perfil, em "Avalie o app" (estrelas, comentário,
  média e lista). Qualquer pessoa logada dá de 1 a 5 estrelas (uma
  avaliação por conta — enviar de novo atualiza a anterior). A média e a
  lista ficam visíveis para quem está logado, só com o nome, nunca o
  e-mail. Não confundir com as avaliações de pessoa para pessoa, que só
  aparecem depois de uma troca concluída.
- **"Apoie o app" compacto:** Destaque (R$ 9,90/mês), e-books (R$ 9,90
  cada) e doação (qualquer valor) estão numa única seção com abas — só
  um item aparece por vez e o QR Code / Pix Copia e Cola só aparece
  depois de tocar no item. A chave Pix não é mais exibida na tela: o
  QR Code e o Pix Copia e Cola já vão direto para a conta da Andreia.
  Preços e troca gratuita não mudaram.
- **Explorar mais interativo e fácil:** busca grande com botão de limpar,
  atalhos de categoria ("Toque numa categoria para ver só ela"), filtros
  grandes (Estado, Cidade, categoria, oferece/precisa, Salvos), botão
  "Salvar" em cada anúncio (só neste aparelho, sem mudar o banco),
  confirmação na tela ao enviar uma proposta e botões com resposta ao toque.

## Limitações conhecidas da v1

- **Moderação:** qualquer pessoa logada pode mudar o andamento de uma
  denúncia (`updateReportStatus`), igual à versão do Muse. O próximo
  passo é um papel de moderadora só para a Andreia.
- **Sem recuperação de senha** por e-mail (não há serviço de e-mail
  configurado). A senha é redefinida direto no banco, pela dona do app.
- **Sem notificações** (e-mail/push) quando chega uma proposta.
- **Fotos no banco** (data URL): funciona para começar, mas pesa o
  banco se muita gente enviar foto grande.
- **Pix manual:** Destaque, e-books e doação continuam por Pix com
  envio de comprovante, como a Andreia definiu — não há confirmação
  automática de pagamento.
