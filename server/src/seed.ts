// Perfis e anúncios de exemplo (marcados como exemplo em toda a
// interface), iguais aos da versão do Muse. Incremental: não duplica
// quem já existe. Recebe o id do perfil de quem está logado para criar
// a proposta de exemplo chegando para essa pessoa (Juliana → eu).
import { eq } from "drizzle-orm";
import type { Db } from "./db.js";
import * as schema from "./schema.js";

const DEMOS = [
  { name: "Juliana Prado", city: "Contagem", state: "MG", neighborhood: "Riacho das Pedras", bio: "Manicure há 6 anos, atendo em salão no bairro. Faço unha em gel, esmaltação e spa dos pés.", color: "#C2452D", verified: true },
  { name: "Carlos Menezes", city: "Contagem", state: "MG", neighborhood: "Eldorado", bio: "Eletricista e faz-tudo: chuveiro, tomada, ventilador de teto e pequenos reparos em casa.", color: "#8A5A12", verified: true },
  { name: "Patrícia Gomes", city: "Belo Horizonte", state: "MG", neighborhood: "Centro", bio: "Trabalho no centro de BH e passo por Contagem todo dia de manhã. Ofereço carona no caminho.", color: "#5B4B9E", verified: false },
  { name: "Rita Almeida", city: "Contagem", state: "MG", neighborhood: "Industrial", bio: "Faço bolos de festa, docinhos e salgados por encomenda. Cozinha é minha paixão desde menina.", color: "#A83272", verified: true },
  { name: "Thiago Santos", city: "Contagem", state: "MG", neighborhood: "Riacho das Pedras", bio: "Estudante de engenharia. Dou reforço de matemática e ajudo com celular, computador e internet.", color: "#1D5FA8", verified: false },
  { name: "Fernanda Lima", city: "Belo Horizonte", state: "MG", neighborhood: "Barreiro", bio: "Costureira: ajustes, barras, zíper e reforma de roupas em geral.", color: "#0E7A6D", verified: true },
  { name: "Mariana Costa", city: "São Paulo", state: "SP", neighborhood: "Moema", bio: "Professora de inglês há 8 anos. Dou aulas de conversação para adultos e reforço para adolescentes, presencial e online.", color: "#7A3B8F", verified: true },
  { name: "Diego Ferreira", city: "Rio de Janeiro", state: "RJ", neighborhood: "Tijuca", bio: "Marceneiro e montador de móveis. Monto guarda-roupa, prateleira e faço pequenos reparos em madeira.", color: "#2F5D3A", verified: true },
  { name: "Camila Rocha", city: "Salvador", state: "BA", neighborhood: "Pituba", bio: "Confeiteira em Salvador. Faço bolos, tortas e doces para festas e ensino o básico de confeitaria.", color: "#B85C1E", verified: true },
  { name: "Lucas Almeida", city: "Curitiba", state: "PR", neighborhood: "Água Verde", bio: "Personal trainer. Monte treino funcional em casa ou na praça e acompanho iniciantes.", color: "#2456A6", verified: false },
  { name: "Beatriz Nogueira", city: "Recife", state: "PE", neighborhood: "Boa Viagem", bio: "Fotógrafa. Faço fotos para Instagram, cardápio e produtos de pequenos negócios.", color: "#9C2B4A", verified: true },
  { name: "Rafael Duarte", city: "Fortaleza", state: "CE", neighborhood: "Aldeota", bio: "Designer e social media. Crio logo, posts e ajudo pequenos negócios a aparecer no Instagram.", color: "#0F766E", verified: false },
  { name: "Paula Mendes", city: "Belém", state: "PA", neighborhood: "Batista Campos", bio: "Cuidadora de idosos e acompanhante hospitalar em Belém, com curso e experiência com família.", color: "#6D4C1F", verified: true },
] as const;

const DEMO_LISTINGS: Array<{ who: string; type: "oferece" | "precisa"; category: string; title: string; description: string }> = [
  { who: "Juliana Prado", type: "oferece", category: "Beleza", title: "Manicure e pedicure completa", description: "Unha em gel, esmaltação e spa dos pés. Atendo no meu salão no Riacho das Pedras, com horário marcado." },
  { who: "Juliana Prado", type: "precisa", category: "Beleza", title: "Corte e escova de cabelo", description: "Preciso de uma cabeleireira para corte e escova, de preferência perto do Riacho das Pedras." },
  { who: "Carlos Menezes", type: "oferece", category: "Casa e reparos", title: "Reparos elétricos e pequenos consertos", description: "Troco chuveiro, instalo tomada e ventilador, conserto torneira. Levo minhas ferramentas." },
  { who: "Carlos Menezes", type: "precisa", category: "Comida e doces", title: "Bolo de aniversário", description: "Preciso de um bolo de chocolate para o aniversário da minha filha, para umas 20 pessoas." },
  { who: "Patrícia Gomes", type: "oferece", category: "Transporte e caronas", title: "Carona Contagem → Centro de BH", description: "Saio do Eldorado às 7h, de segunda a sexta, e vou até o Centro de BH. Tenho 2 vagas no carro." },
  { who: "Patrícia Gomes", type: "precisa", category: "Beleza", title: "Manicure aos sábados", description: "Procuro manicure para fazer a unha aos sábados de manhã, perto do Centro ou no caminho." },
  { who: "Rita Almeida", type: "oferece", category: "Comida e doces", title: "Bolos e doces para festas", description: "Bolo de festa, brigadeiro, beijinho e salgados. Faço por encomenda, com 3 dias de antecedência." },
  { who: "Rita Almeida", type: "precisa", category: "Tecnologia", title: "Ajuda para divulgar no Instagram", description: "Preciso de alguém para montar meu Instagram de bolos e me ensinar a postar as fotos." },
  { who: "Thiago Santos", type: "oferece", category: "Aulas e reforço", title: "Reforço de matemática e ajuda com celular", description: "Reforço escolar de matemática até o ensino médio e ajuda com celular e computador para idosos." },
  { who: "Thiago Santos", type: "precisa", category: "Beleza", title: "Corte de cabelo masculino", description: "Preciso cortar o cabelo a cada 3 semanas, de preferência no Riacho das Pedras." },
  { who: "Fernanda Lima", type: "oferece", category: "Costura e roupas", title: "Costura e ajustes de roupas", description: "Barra, zíper, ajuste de cintura e reforma de roupas. Atendo no Barreiro." },
  { who: "Fernanda Lima", type: "precisa", category: "Transporte e caronas", title: "Carona para o Centro de BH", description: "Preciso de carona do Barreiro para o Centro 2 vezes por semana, no período da manhã." },
  { who: "Mariana Costa", type: "oferece", category: "Aulas e reforço", title: "Aulas de inglês e conversação", description: "Aulas para adultos e adolescentes em Moema, São Paulo — presencial ou online. Primeira conversa para conhecer o nível." },
  { who: "Mariana Costa", type: "precisa", category: "Beleza", title: "Manicure e design de sobrancelha", description: "Procuro manicure em Moema ou Vila Mariana, em São Paulo, para fazer a cada 15 dias." },
  { who: "Diego Ferreira", type: "oferece", category: "Casa e reparos", title: "Montagem de móveis e marcenaria", description: "Monto móveis, instalo prateleiras e faço reparos em madeira na Tijuca e região, no Rio." },
  { who: "Diego Ferreira", type: "precisa", category: "Aulas e reforço", title: "Aulas de inglês para minha filha", description: "Procuro professora de inglês para minha filha de 12 anos, na Tijuca." },
  { who: "Camila Rocha", type: "oferece", category: "Comida e doces", title: "Bolos e doces em Salvador", description: "Bolos de festa e doces por encomenda na Pituba, Salvador. Também ensino o básico de confeitaria." },
  { who: "Camila Rocha", type: "precisa", category: "Tecnologia", title: "Fotos e Instagram para minha confeitaria", description: "Preciso de fotos bonitas dos meus bolos e ajuda para organizar o Instagram em Salvador." },
  { who: "Lucas Almeida", type: "oferece", category: "Saúde e cuidados", title: "Treino funcional para iniciantes", description: "Treino em casa ou na praça no Água Verde, Curitiba. Para quem está começando e quer acompanhamento." },
  { who: "Lucas Almeida", type: "precisa", category: "Tecnologia", title: "Logo e posts para divulgar meu trabalho", description: "Preciso de logo e modelos de post para divulgar os treinos em Curitiba." },
  { who: "Beatriz Nogueira", type: "oferece", category: "Tecnologia", title: "Fotos para Instagram e cardápio", description: "Fotografo produtos, comidas e lojas em Boa Viagem, Recife, para Instagram e cardápio." },
  { who: "Beatriz Nogueira", type: "precisa", category: "Comida e doces", title: "Bolo para ensaio e portfólio", description: "Procuro confeiteira em Recife para parceria de fotos: eu fotografo e divulgo seu trabalho." },
  { who: "Rafael Duarte", type: "oferece", category: "Tecnologia", title: "Logo e social media para pequenos negócios", description: "Crio logo, posts e identidade visual em Fortaleza, no bairro Aldeota e online para todo o Brasil." },
  { who: "Rafael Duarte", type: "precisa", category: "Saúde e cuidados", title: "Treino funcional ou acompanhamento", description: "Procuro personal em Fortaleza para montar meu treino 3x por semana." },
  { who: "Paula Mendes", type: "oferece", category: "Saúde e cuidados", title: "Cuidadora de idosos em Belém", description: "Acompanhamento de idosos em casa ou hospital em Belém, bairro Batista Campos e região." },
  { who: "Paula Mendes", type: "precisa", category: "Casa e reparos", title: "Pequenos reparos em casa", description: "Preciso de ajuda com torneira, chuveiro e prateleira em Belém." },
];

export async function seedDemo(db: Db, meId: number): Promise<boolean> {
  let createdAny = false;
  const existingDemos = await db.select().from(schema.profiles).where(eq(schema.profiles.isDemo, true));
  const ids = new Map<string, number>();
  for (const d of DEMOS) {
    const already = existingDemos.find((p) => p.name === d.name);
    if (already) { ids.set(d.name, already.id); continue; }
    const inserted = await db.insert(schema.profiles).values({
      name: d.name, city: d.city, state: d.state, neighborhood: d.neighborhood,
      bio: d.bio, avatarColor: d.color, isDemo: true, basicVerified: d.verified,
    }).returning({ id: schema.profiles.id });
    if (inserted[0]) { ids.set(d.name, inserted[0].id); createdAny = true; }
  }
  const allListings = await db.select().from(schema.listings);
  for (const l of DEMO_LISTINGS) {
    const pid = ids.get(l.who);
    if (!pid) continue;
    if (allListings.some((x) => x.profileId === pid && x.title === l.title)) continue;
    await db.insert(schema.listings).values({ profileId: pid, type: l.type, category: l.category, title: l.title, description: l.description, status: "ativo" });
    createdAny = true;
  }
  const allProposals = await db.select().from(schema.proposals);
  const between = (a?: number, b?: number) => allProposals.some((p) => (p.fromProfileId === a && p.toProfileId === b) || (p.fromProfileId === b && p.toProfileId === a));
  const carlos = ids.get("Carlos Menezes");
  const rita = ids.get("Rita Almeida");
  const juliana = ids.get("Juliana Prado");
  const thiago = ids.get("Thiago Santos");
  if (carlos && rita && !between(carlos, rita)) {
    const p = await db.insert(schema.proposals).values({
      fromProfileId: carlos, toProfileId: rita,
      offerText: "Reparos elétricos e pequenos consertos", wantText: "Bolos e doces para festas",
      message: "Oi, Rita! Instalo o ventilador e troco as tomadas da sua cozinha pelo bolo da festa da minha filha.",
      meetPlace: "Casa da Rita, com a família presente", meetWhen: "Sábado passado, de manhã",
      safetyAck: true, sharedWithTrusted: true, status: "concluida",
    }).returning({ id: schema.proposals.id });
    if (p[0]) {
      await db.insert(schema.reviews).values([
        { proposalId: p[0].id, reviewerProfileId: carlos, targetProfileId: rita, stars: 5, comment: "Bolo maravilhoso, todo mundo elogiou na festa. A Rita é muito caprichosa." },
        { proposalId: p[0].id, reviewerProfileId: rita, targetProfileId: carlos, stars: 5, comment: "O Carlos resolveu tudo rapidinho e deixou a cozinha funcionando. Muito educado." },
      ]);
      createdAny = true;
    }
  }
  if (juliana && thiago && !between(juliana, thiago)) {
    const p = await db.insert(schema.proposals).values({
      fromProfileId: thiago, toProfileId: juliana,
      offerText: "Reforço de matemática e ajuda com celular", wantText: "Manicure e pedicure completa",
      message: "Oi, Juliana! Ajudo seu filho com matemática e faço a unha da minha mãe com você?",
      meetPlace: "Salão da Juliana, no Riacho das Pedras", meetWhen: "Semana passada",
      safetyAck: true, sharedWithTrusted: true, status: "concluida",
    }).returning({ id: schema.proposals.id });
    if (p[0]) {
      await db.insert(schema.reviews).values([
        { proposalId: p[0].id, reviewerProfileId: thiago, targetProfileId: juliana, stars: 5, comment: "Unha perfeita, minha mãe adorou. Atendimento nota dez." },
        { proposalId: p[0].id, reviewerProfileId: juliana, targetProfileId: thiago, stars: 4, comment: "O Thiago explicou a matéria com muita paciência. Só atrasou um pouquinho no dia." },
      ]);
      createdAny = true;
    }
  }
  // Proposta de exemplo chegando para quem acabou de entrar, para testar
  // o fluxo completo (aceitar, compartilhar, concluir, avaliar).
  if (juliana && !allProposals.some((p) => p.fromProfileId === juliana && p.toProfileId === meId)) {
    const p = await db.insert(schema.proposals).values({
      fromProfileId: juliana, toProfileId: meId,
      offerText: "Manicure e pedicure completa", wantText: "Corte e escova de cabelo",
      message: "Oi! Vi seu perfil por aqui. Topa trocar? Eu faço sua unha e você faz meu cabelo. A gente combina tudo por aqui mesmo, sem passar telefone.",
      meetPlace: "Salão da Juliana, no Riacho das Pedras (local movimentado)", meetWhen: "Sábado, de manhã",
      safetyAck: false, sharedWithTrusted: false, status: "pendente",
    }).returning({ id: schema.proposals.id });
    if (p[0]) {
      await db.insert(schema.messages).values({
        proposalId: p[0].id, senderProfileId: juliana,
        body: "Oi! Vi seu perfil por aqui. Topa trocar? Eu faço sua unha e você faz meu cabelo. A gente combina tudo por aqui mesmo, sem passar telefone.",
      });
      createdAny = true;
    }
  }
  return createdAny;
}
