# Publicar o Troca de Habilidades de graça (Render + Neon)

Pré-requisitos já feitos pela Andreia: conta no Render, conta no Neon
com um projeto criado, e repositório público `troca-de-habilidades` no
GitHub (vazio, por enquanto).

## 1. Colocar o código no GitHub

No computador (ou pelo site do GitHub, em "Add file" → "Upload files"),
suba **todo o conteúdo desta pasta** `troca-public/` para o repositório
`troca-de-habilidades`, na branch `main`. Não suba `.env` nem nenhum
arquivo com senha — o `.gitignore` já protege `.env` e `node_modules/`.

## 2. Criar o Web Service no Render

1. No painel do Render: **New + → Web Service**.
2. Escolha **"Build and deploy from a Git repository"** e conecte o
   GitHub, escolhendo o repositório `troca-de-habilidades`.
3. Configurações:
   - **Name:** `troca-de-habilidades`
   - **Region:** a mais próxima (ex.: Oregon ou Frankfurt)
   - **Branch:** `main`
   - **Runtime:** `Node`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free` (512 MB; dorme após 15 min sem uso,
     acorda em ~1 min no primeiro acesso)
4. Em **Environment → Environment Variables**, adicione:
   - `DATABASE_URL` = a connection string do Neon (painel do Neon →
     Connect → copie; **nunca cole esse valor no chat nem no Git**).
   - `JWT_SECRET` = uma frase longa e aleatória (ou use "Generate" no
     Render). Quem tiver esse valor pode falsificar logins — guarde-o.
   - `NODE_ENV` = `production`
5. Clique em **Create Web Service** e aguarde o deploy (alguns minutos).
   O log deve terminar com "Troca de Habilidades no ar na porta …".

## 3. Testar

1. Abra o link `https://troca-de-habilidades.onrender.com` (o Render
   mostra o endereço exato no painel).
2. Se for o primeiro acesso depois de um tempo parado, aguarde ~1 min
   (o plano free "acorda").
3. Crie uma conta (e-mail + senha, nome, cidade, UF, bairro).
4. Confira: aparecem os perfis de exemplo; crie um anúncio; abra a
   aba Segurança e veja o botão de Emergência (190/192/193/180/100);
   no Perfil, veja "Avalie o app" (estrelas e comentário) e a seção
   "Apoie o app" (abas Destaque, E-books e Doação — o QR Code só aparece
   depois de tocar no item); no Explorar, teste a busca, os atalhos de
   categoria e o botão "Salvar" de um anúncio.
5. Se aparecer "Banco de dados indisponível", confira a `DATABASE_URL`
   no Render e se o projeto do Neon existe.

> **Banco já criado:** a tabela nova `app_feedback` é criada sozinha
> na próxima subida do servidor (`CREATE TABLE IF NOT EXISTS` em
> `migrations/001_init.sql`) — não é preciso apagar nada nem rodar
> migração manual. Basta fazer o deploy do código novo.

## 4. Depois de publicar

- Troque os links de divulgação (Marketplace, Facebook, página pública,
  cartão com QR Code, WhatsApp, OLX) pelo novo link do Render.
- Avise que o app agora é público: cada pessoa cria a sua conta.
- Acompanhe os primeiros cadastros e denúncias na aba Segurança.

## Se algo der errado

- **Build falhou no Render:** abra o log do deploy; o erro mais comum
  é versão do Node — o `package.json` exige Node >= 20.
- **"DATABASE_URL não configurada":** a variável não foi salva no
  Render (Environment Variables) ou o deploy não foi refeito depois.
- **Página em branco:** abra o console do navegador; confira se o
  build do cliente gerou `client/dist/index.html` no log.
