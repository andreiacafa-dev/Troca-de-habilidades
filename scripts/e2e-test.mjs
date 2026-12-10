// Teste ponta a ponta do servidor (banco em memória pg-mem).
// Uso: node scripts/e2e-test.mjs   (o servidor precisa estar compilado)
import { spawn } from "node:child_process";

const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
}
async function req(path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const act = (token, action, args = {}) => req("/api/actions", { token, body: { action, args } });

const server = spawn("node", ["server/dist/index.js"], {
  cwd: new URL("..", import.meta.url).pathname,
  env: { ...process.env, PORT: String(PORT), DATABASE_URL: "pglite://test", JWT_SECRET: "test-secret-for-e2e-only" },
  stdio: "pipe",
});
server.stdout.on("data", (d) => process.stdout.write("[server] " + d));
server.stderr.on("data", (d) => process.stdout.write("[server:err] " + d));

async function waitHealth() {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(BASE + "/api/health"); if (r.ok) return true; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

try {
  check("health sobe", await waitHealth());
  const health = await (await fetch(BASE + "/api/health")).json();
  check("health db up (PGlite)", health.db === "up", JSON.stringify(health));

  const noAuth = await act(undefined, "getBootstrap");
  check("bootstrap sem token -> 401", noAuth.status === 401, String(noAuth.status));

  const a = await req("/api/auth/signup", { body: { email: "andreia@teste.local", password: "senha-segura-123", name: "Andreia", city: "Contagem", state: "MG", neighborhood: "Riacho das Pedras" } });
  check("signup A 201 + token", a.status === 201 && !!a.data.token, JSON.stringify(a.data).slice(0, 200));
  const tokenA = a.data.token;

  const dup = await req("/api/auth/signup", { body: { email: "andreia@teste.local", password: "senha-segura-123", name: "Andreia 2", city: "Contagem", state: "MG", neighborhood: "Centro" } });
  check("signup duplicado -> 400", dup.status === 400, String(dup.status));

  const badLogin = await req("/api/auth/login", { body: { email: "andreia@teste.local", password: "errada" } });
  check("login senha errada -> 401", badLogin.status === 401, String(badLogin.status));

  const login = await req("/api/auth/login", { body: { email: "andreia@teste.local", password: "senha-segura-123" } });
  check("login ok", login.status === 200 && !!login.data.token, JSON.stringify(login.data).slice(0, 120));

  const seed = await act(tokenA, "seedDemo");
  check("seedDemo", seed.status === 200 && seed.data.seeded === true, JSON.stringify(seed.data));

  const boot = await act(tokenA, "getBootstrap");
  check("bootstrap 200", boot.status === 200, JSON.stringify(boot.data).slice(0, 200));
  check("bootstrap me = Andreia", boot.data?.me?.name === "Andreia");
  check("bootstrap tem 13 perfis de exemplo", (boot.data?.profiles?.filter((p) => p.isDemo).length ?? 0) === 13, String(boot.data?.profiles?.length));
  check("bootstrap tem 26 anúncios de exemplo", (boot.data?.listings?.length ?? 0) >= 26, String(boot.data?.listings?.length));
  check("bootstrap tem proposta de exemplo chegando", (boot.data?.proposals?.length ?? 0) >= 1, String(boot.data?.proposals?.length));
  const meId = boot.data.me.id;
  const juliana = boot.data.profiles.find((p) => p.name === "Juliana Prado");
  check("Juliana existe", !!juliana);

  const listing = await act(tokenA, "createListing", { type: "oferece", category: "Beleza", title: "Corte e escova de cabelo", description: "Corte e escova no Riacho das Pedras.", destaqueInterest: false });
  check("createListing", listing.status === 200 && !!listing.data.id, JSON.stringify(listing.data));
  const myListingId = listing.data.id;

  const b = await req("/api/auth/signup", { body: { email: "carlos@teste.local", password: "senha-segura-123", name: "Carlos Teste", city: "Contagem", state: "MG", neighborhood: "Eldorado" } });
  const tokenB = b.data.token;
  check("signup B", b.status === 201 && !!tokenB);

  const prop = await act(tokenB, "createProposal", {
    toProfileId: meId, offerListingId: null, wantListingId: myListingId,
    offerText: "Reparo elétrico", wantText: "Corte e escova de cabelo",
    message: "Oi! Topa trocar?", meetPlace: "Praça pública", meetWhen: "Sábado",
    safetyAck: true,
  });
  check("createProposal B->A", prop.status === 200 && !!prop.data.id, JSON.stringify(prop.data));
  const propId = prop.data.id;

  const noAck = await act(tokenB, "createProposal", {
    toProfileId: meId, offerListingId: null, wantListingId: myListingId,
    offerText: "X", wantText: "Y", message: "", meetPlace: "", meetWhen: "", safetyAck: false,
  });
  check("proposta sem safetyAck -> 400", noAck.status === 400, String(noAck.status));

  const resp = await act(tokenA, "respondProposal", { id: propId, accept: true, safetyAck: true });
  check("respondProposal aceitar", resp.status === 200, JSON.stringify(resp.data));

  const msg = await act(tokenB, "sendMessage", { proposalId: propId, body: "Combinado!" });
  check("sendMessage", msg.status === 200 && !!msg.data.id, JSON.stringify(msg.data));

  const shared = await act(tokenA, "markShared", { id: propId });
  check("markShared", shared.status === 200, JSON.stringify(shared.data));

  const done = await act(tokenA, "setProposalStatus", { id: propId, action: "concluir" });
  check("setProposalStatus concluir", done.status === 200, JSON.stringify(done.data));

  const review = await act(tokenB, "createReview", { proposalId: propId, stars: 5, comment: "Ótima troca!" });
  check("createReview", review.status === 200, JSON.stringify(review.data));

  const review2 = await act(tokenB, "createReview", { proposalId: propId, stars: 5, comment: "De novo" });
  check("segunda avaliação bloqueada", review2.status === 400, String(review2.status));

  // Avaliação do app (não é avaliação de pessoa)
  const fbNoAuth = await act(undefined, "getAppFeedback");
  check("getAppFeedback sem token -> 401", fbNoAuth.status === 401, String(fbNoAuth.status));
  const fbEmpty = await act(tokenA, "getAppFeedback");
  check("getAppFeedback vazio (média 0, total 0)", fbEmpty.status === 200 && fbEmpty.data.count === 0 && fbEmpty.data.average === 0, JSON.stringify(fbEmpty.data));
  const fbBad = await act(tokenA, "createAppFeedback", { stars: 6, comment: "x" });
  check("createAppFeedback nota 6 -> 400", fbBad.status === 400, String(fbBad.status));
  const fbA = await act(tokenA, "createAppFeedback", { stars: 5, comment: "App fácil de usar!" });
  check("createAppFeedback A (cria)", fbA.status === 200 && fbA.data.updated === false, JSON.stringify(fbA.data));
  const fbB = await act(tokenB, "createAppFeedback", { stars: 4, comment: "Gostei, podia ter busca melhor." });
  check("createAppFeedback B (cria)", fbB.status === 200 && fbB.data.updated === false, JSON.stringify(fbB.data));
  const fbList = await act(tokenA, "getAppFeedback");
  check("getAppFeedback lista 2, média 4.5, sem e-mail", fbList.status === 200 && fbList.data.count === 2 && fbList.data.average === 4.5 && !JSON.stringify(fbList.data).includes("teste.local"), JSON.stringify(fbList.data));
  check("getAppFeedback traz minha avaliação", fbList.data?.myFeedback?.stars === 5 && fbList.data?.myFeedback?.comment === "App fácil de usar!");
  const fbUpd = await act(tokenA, "createAppFeedback", { stars: 4, comment: "Melhorou depois da atualização." });
  check("createAppFeedback A de novo atualiza (não duplica)", fbUpd.status === 200 && fbUpd.data.updated === true, JSON.stringify(fbUpd.data));
  const fbList2 = await act(tokenA, "getAppFeedback");
  check("após atualizar continua 2 avaliações, média 4", fbList2.data?.count === 2 && fbList2.data?.average === 4, JSON.stringify(fbList2.data));
  check("minha avaliação atualizada", fbList2.data?.myFeedback?.stars === 4 && fbList2.data?.myFeedback?.comment === "Melhorou depois da atualização.");

  const report = await act(tokenB, "createReport", { targetProfileId: juliana.id, proposalId: null, reason: "Outro motivo", details: "teste" });
  check("createReport", report.status === 200, JSON.stringify(report.data));

  const boot2 = await act(tokenA, "getBootstrap");
  check("bootstrap vê avaliação (ratingCount)", (boot2.data?.profiles?.find((p) => p.id === meId)?.ratingCount ?? 0) === 1, JSON.stringify(boot2.data?.profiles?.find((p) => p.id === meId)));

  const block = await act(tokenA, "blockProfile", { profileId: juliana.id });
  check("blockProfile", block.status === 200, JSON.stringify(block.data));
  const boot3 = await act(tokenA, "getBootstrap");
  check("blockedIds contém Juliana", (boot3.data?.blockedIds ?? []).includes(juliana.id));
  const unblock = await act(tokenA, "unblockProfile", { profileId: juliana.id });
  check("unblockProfile", unblock.status === 200, JSON.stringify(unblock.data));

  const upd = await act(tokenA, "updateMyProfile", { name: "Andreia Silva", city: "Contagem", state: "mg", neighborhood: "Riacho das Pedras", bio: "Enfermeira", trustedContactName: "Maria" });
  check("updateMyProfile (UF vira maiúscula)", upd.status === 200, JSON.stringify(upd.data));

  const photo = await act(tokenA, "uploadMyPhoto", { dataBase64: Buffer.from("fake-png-bytes").toString("base64"), mimeType: "image/png" });
  check("uploadMyPhoto", photo.status === 200, JSON.stringify(photo.data));
  const boot4 = await act(tokenA, "getBootstrap");
  check("photoUrl é data URL", (boot4.data?.me?.photoUrl ?? "").startsWith("data:image/png;base64,"));
  check("basicVerified após foto", boot4.data?.me?.basicVerified === true);

  const destaque = await act(tokenA, "setMyDestaqueInterest", { interested: true });
  check("setMyDestaqueInterest", destaque.status === 200, JSON.stringify(destaque.data));
  const pause = await act(tokenA, "setListingStatus", { id: myListingId, status: "pausado" });
  check("setListingStatus pausado", pause.status === 200, JSON.stringify(pause.data));
  const dest = await act(tokenA, "setListingDestaqueInterest", { id: myListingId, interested: true });
  check("setListingDestaqueInterest", dest.status === 200, JSON.stringify(dest.data));

  const home = await fetch(BASE + "/");
  const html = await home.text();
  check("SPA serve index.html", home.status === 200 && html.includes("Troca de Habilidades"), String(home.status));
  check("bundle JS servido", (await fetch(BASE + "/assets/" + html.match(/assets\/index-[^"]+\.js/)?.[0].split("/").pop())).status === 200);
} finally {
  server.kill();
}
console.log(`\nResultado: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
