import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64, FIELDS } from "./sdk";
import { AuthScreen } from "./Auth";
import { clearToken, getToken } from "./api";
import {
ArrowLeftRight,
BadgeCheck,
Ban,
Bell,
Bookmark,
BookOpen,
Camera,
Car,
Check,
ChevronRight,
Clock,
Copy,
Flag,
HandHeart,
HeartHandshake,
Home,
MapPin,
Megaphone,
MessageCircle,
Phone,
PlusCircle,
Rocket,
Search,
Send,
ShieldAlert,
ShieldCheck,
Siren,
Sparkles,
Star,
TrendingUp,
UserRound,
Wallet,
X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { api, type ApiResponse } from "./api";
import heroUrl from "./hero.webp";



type Bootstrap = ApiResponse<typeof api, "getBootstrap">;
type Profile = Bootstrap["profiles"][number];
type Listing = Bootstrap["listings"][number];
type Proposal = Bootstrap["proposals"][number];
type Review = Bootstrap["reviews"][number];
type Report = Bootstrap["reports"][number];

const CATEGORIES = [
  "Beleza",
  "Casa e reparos",
  "Transporte e caronas",
  "Aulas e reforço",
  "Comida e doces",
  "Saúde e cuidados",
  "Tecnologia",
  "Costura e roupas",
  "Pets",
  "Outros",
];

const BRAZIL_STATES: Array<{ uf: string; name: string }> = [
  { uf: "AC", name: "Acre" },
  { uf: "AL", name: "Alagoas" },
  { uf: "AP", name: "Amapá" },
  { uf: "AM", name: "Amazonas" },
  { uf: "BA", name: "Bahia" },
  { uf: "CE", name: "Ceará" },
  { uf: "DF", name: "Distrito Federal" },
  { uf: "ES", name: "Espírito Santo" },
  { uf: "GO", name: "Goiás" },
  { uf: "MA", name: "Maranhão" },
  { uf: "MT", name: "Mato Grosso" },
  { uf: "MS", name: "Mato Grosso do Sul" },
  { uf: "MG", name: "Minas Gerais" },
  { uf: "PA", name: "Pará" },
  { uf: "PB", name: "Paraíba" },
  { uf: "PR", name: "Paraná" },
  { uf: "PE", name: "Pernambuco" },
  { uf: "PI", name: "Piauí" },
  { uf: "RJ", name: "Rio de Janeiro" },
  { uf: "RN", name: "Rio Grande do Norte" },
  { uf: "RS", name: "Rio Grande do Sul" },
  { uf: "RO", name: "Rondônia" },
  { uf: "RR", name: "Roraima" },
  { uf: "SC", name: "Santa Catarina" },
  { uf: "SP", name: "São Paulo" },
  { uf: "SE", name: "Sergipe" },
  { uf: "TO", name: "Tocantins" },
];

function stateName(uf: string): string {
  return BRAZIL_STATES.find((s) => s.uf === uf)?.name ?? uf;
}

function formatLocation(p: { neighborhood: string; city: string; state: string }): string {
  const place = p.state ? `${p.city} - ${p.state}` : p.city;
  return p.neighborhood ? `${p.neighborhood} · ${place}` : place;
}

const REPORT_REASONS = [
  "Comportamento inadequado ou ofensivo",
  "Tentou pedir dinheiro pela troca",
  "Pediu telefone, endereço ou dados pessoais",
  "Não apareceu no encontro combinado",
  "Suspeita de golpe ou perfil falso",
  "Assédio ou insistência depois da recusa",
  "Outro motivo",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Combinação: a pessoa oferece o que eu preciso, ou precisa do que eu ofereço (mesma categoria). */
function matchesMe(listing: Listing, myListings: Listing[]): boolean {
  if (listing.type === "oferece") {
    return myListings.some(
      (m) => m.type === "precisa" && m.category === listing.category && m.status === "ativo",
    );
  }
  return myListings.some(
    (m) => m.type === "oferece" && m.category === listing.category && m.status === "ativo",
  );
}

function Avatar({ profile, size = 44 }: { profile: Profile; size?: number }) {
  if (profile.photoUrl) {
    return (
      <img
        src={profile.photoUrl}
        alt={`Foto de ${profile.name}`}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: size,
        height: size,
        backgroundColor: profile.avatarColor,
        fontSize: size * 0.38,
      }}
    >
      {initials(profile.name)}
    </span>
  );
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Nota ${value} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={
            i <= Math.round(value)
              ? "fill-[var(--amber)] text-[var(--amber)]"
              : "text-[var(--border)]"
          }
        />
      ))}
    </span>
  );
}

function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
      <BadgeCheck size={13} aria-hidden />
      Verificação básica
    </span>
  );
}

function DemoTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--amber)]">
      <Sparkles size={12} aria-hidden />
      Perfil de exemplo
    </span>
  );
}

function RatingLine({ profile }: { profile: Profile }) {
  if (profile.ratingCount === 0) {
    return <span className="text-xs text-[var(--dim)]">Ainda sem avaliações</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--dim)]">
      <Stars value={profile.ratingAvg} />
      <strong className="text-[var(--text)]">{profile.ratingAvg.toFixed(1)}</strong>
      ({profile.ratingCount}{" "}
      {profile.ratingCount === 1 ? "avaliação" : "avaliações"} · {profile.completedCount}{" "}
      {profile.completedCount === 1 ? "troca concluída" : "trocas concluídas"})
    </span>
  );
}

const SAFETY_ITEMS = [
  "Vou conversar e combinar tudo só aqui dentro do aplicativo — nada de passar telefone, endereço ou redes sociais antes da troca estar combinada.",
  "O primeiro encontro vai ser em local público e movimentado, em horário de movimento.",
  "Vou avisar uma pessoa de confiança sobre a troca: com quem, onde e quando.",
  "Se eu me sentir desconfortável a qualquer momento, posso cancelar a troca — sem precisar me justificar.",
];

function SafetyChecklist({
  checked,
  onToggle,
  rideCategory,
}: {
  checked: boolean[];
  onToggle: (index: number, value: boolean) => void;
  rideCategory?: boolean;
}) {
  return (
    <fieldset className="rounded-2xl bg-[var(--amber-soft)] p-4">
      <legend className="flex items-center gap-2 px-1 text-sm font-bold text-[var(--text)]">
        <ShieldAlert size={16} aria-hidden /> Antes de confirmar, confira a segurança
      </legend>
      <div className="mt-2 space-y-3">
        {SAFETY_ITEMS.map((item, i) => (
          <label key={item} className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
              checked={checked[i] ?? false}
              onChange={(e) => onToggle(i, e.target.checked)}
            />
            <span>{item}</span>
          </label>
        ))}
        {rideCategory ? (
          <p className="flex items-start gap-2 rounded-xl bg-[var(--surface)] p-3 text-sm leading-snug">
            <Car size={16} className="mt-0.5 shrink-0 text-[var(--coral)]" aria-hidden />
            <span>
              <strong>Troca com carona:</strong> confira a placa e o modelo do carro antes de
              entrar, compartilhe sua localização com sua pessoa de confiança durante o trajeto
              e desça em local movimentado se algo parecer errado.
            </span>
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)] focus:outline-2 focus:outline-[var(--accent)]";
const labelCls = "mb-1.5 block text-sm font-semibold";
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50";
const ghostBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--surface-2)] px-4 py-2.5 font-semibold text-[var(--text)] transition active:scale-[0.98] disabled:opacity-50";

/** Números oficiais de emergência no Brasil — tocar abre o discador do celular. */
const EMERGENCY_CONTACTS = [
  { number: "192", label: "SAMU", desc: "Alguém passando mal, ferido ou desmaiado" },
  { number: "193", label: "Corpo de Bombeiros", desc: "Incêndio, acidente de carro ou resgate" },
  {
    number: "180",
    label: "Central de Atendimento à Mulher",
    desc: "Violência contra a mulher — gratuito e sigiloso, 24 horas",
  },
  {
    number: "100",
    label: "Direitos Humanos",
    desc: "Violência contra crianças, idosos e pessoas vulneráveis",
  },
];

function EmergencyModal({
  onClose,
  contextText,
  trustedContactName,
}: {
  onClose: () => void;
  contextText: string;
  trustedContactName: string;
}) {
  const [locationUrl, setLocationUrl] = useState("");
  const [locMsg, setLocMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const getLocation = () => {
    if (!("geolocation" in navigator)) {
      setLocMsg("Este aparelho não consegue informar a localização. Na ligação, diga onde você está.");
      return;
    }
    setLocMsg("Buscando sua localização…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationUrl(
          `https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`,
        );
        setLocMsg("Localização pronta — ela já entrou no aviso de ajuda abaixo.");
      },
      () => {
        setLocMsg(
          "Não foi possível pegar sua localização. Na ligação para o 190, diga onde você está.",
        );
      },
      { timeout: 10000 },
    );
  };

  const helpText = [
    "Preciso de ajuda!",
    "Estou em uma troca combinada pelo app Troca de Habilidades.",
    contextText || null,
    locationUrl ? `Minha localização agora: ${locationUrl}` : null,
    "Por favor, tente falar comigo ou venha até o local.",
  ]
    .filter(Boolean)
    .join("\n");

  const shareHelp = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: helpText });
        return;
      } catch {
        // Compartilhamento cancelado ou indisponível: cai para copiar o texto.
      }
    }
    try {
      await navigator.clipboard.writeText(helpText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal title="Emergência" onClose={onClose}>
      <div className="rounded-2xl bg-[#c0271b] p-4 text-white">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Siren size={22} aria-hidden className="shrink-0" /> Está em perigo agora?
        </p>
        <p className="mt-1 text-sm leading-relaxed">
          Ligue para a polícia. O botão abaixo abre o discador do seu celular já com o 190
          preenchido — é só confirmar a chamada.
        </p>
        <a
          href="tel:190"
          className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-display text-lg font-extrabold text-[#c0271b]"
        >
          <Phone size={20} aria-hidden /> Ligar 190 — Polícia Militar
        </a>
      </div>

      <h3 className="mt-5 font-display text-base font-bold">
        Outros números de emergência — toque para ligar
      </h3>
      <div className="mt-2 space-y-2">
        {EMERGENCY_CONTACTS.map((c) => (
          <a
            key={c.number}
            href={`tel:${c.number}`}
            className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-3"
          >
            <span className="font-display text-xl font-extrabold">{c.number}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{c.label}</span>
              <span className="block text-xs text-[var(--dim)]">{c.desc}</span>
            </span>
            <Phone size={17} aria-hidden className="shrink-0 text-[var(--accent)]" />
          </a>
        ))}
      </div>

      <div className="mt-5 rounded-2xl bg-[var(--surface-2)] p-4">
        <h3 className="font-display text-base font-bold">Avise sua pessoa de confiança</h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          {trustedContactName
            ? `Envie este aviso para ${trustedContactName} enquanto pede ajuda: compartilhe pelo WhatsApp ou copie e cole na conversa.`
            : "Envie este aviso para alguém de confiança enquanto pede ajuda: compartilhe pelo WhatsApp ou copie e cole na conversa. Você pode cadastrar o nome dessa pessoa no seu perfil."}
        </p>
        <pre className="mt-3 rounded-xl bg-[var(--surface)] p-3 font-sans text-sm whitespace-pre-wrap">
          {helpText}
        </pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={ghostBtn} onClick={getLocation}>
            <MapPin size={16} aria-hidden /> Incluir minha localização
          </button>
          <button type="button" className={primaryBtn} onClick={shareHelp}>
            <Send size={16} aria-hidden /> Enviar aviso de ajuda
          </button>
        </div>
        {locMsg ? <p className="mt-2 text-sm text-[var(--dim)]">{locMsg}</p> : null}
        {copied ? (
          <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-[var(--accent)]">
            <Check size={15} aria-hidden /> Aviso copiado — agora é só colar na conversa.
          </p>
        ) : null}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--dim)]">
        Este app não tem central própria nem avisa a polícia sozinho, como a central do Uber:
        quem liga é você, pelo seu celular, direto para os números oficiais — por isso o número
        já vai preenchido. Em perigo imediato, ligue 190 primeiro e avise sua pessoa de
        confiança depois.
      </p>
    </Modal>
  );
}

function ListingCard({
  listing,
  profile,
  highlight,
  saved,
  onToggleSave,
  onOpenProfile,
  onPropose,
}: {
  listing: Listing;
  profile: Profile;
  highlight: boolean;
  saved: boolean;
  onToggleSave: () => void;
  onOpenProfile: (p: Profile) => void;
  onPropose: (listing: Listing) => void;
}) {
  return (
    <article className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onOpenProfile(profile)}
          aria-label={`Ver perfil de ${profile.name}`}
          className="shrink-0"
        >
          <Avatar profile={profile} size={48} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              onClick={() => onOpenProfile(profile)}
              className="font-semibold text-[var(--text)]"
            >
              {profile.name}
            </button>
            {profile.basicVerified ? <VerifiedBadge /> : null}
            {profile.isDemo ? <DemoTag /> : null}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--dim)]">
            <MapPin size={12} aria-hidden />
            {formatLocation(profile)}
          </p>
          <div className="mt-1">
            <RatingLine profile={profile} />
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
            listing.type === "oferece"
              ? "bg-[var(--surface-2)] text-[var(--accent)]"
              : "bg-[var(--coral-soft)] text-[var(--coral)]"
          }`}
        >
          {listing.type === "oferece" ? "Oferece" : "Precisa"}
        </span>
      </div>

      <h3 className="mt-3 font-display text-lg leading-snug font-bold">{listing.title}</h3>
      {listing.description ? (
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{listing.description}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs font-semibold">
          {listing.category}
        </span>
        {highlight ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-xs font-bold text-[var(--on-accent)]">
            <HeartHandshake size={13} aria-hidden /> Combina com você
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1 text-xs text-[var(--dim)]">
          <Clock size={12} aria-hidden /> {formatWhen(listing.createdAt)}
        </span>
      </div>

      <div className="mt-4 flex gap-2">
        <button type="button" className={`${primaryBtn} flex-1`} onClick={() => onPropose(listing)}>
          <ArrowLeftRight size={17} aria-hidden /> Propor troca
        </button>
        <button type="button" className={ghostBtn} onClick={() => onOpenProfile(profile)}>
          Ver perfil
        </button>
        <button
          type="button"
          aria-label={saved ? "Remover dos salvos" : "Salvar anúncio para ver depois"}
          aria-pressed={saved}
          onClick={onToggleSave}
          className={`inline-flex min-h-11 items-center justify-center rounded-xl px-3.5 transition active:scale-95 ${
            saved
              ? "bg-[var(--amber-soft)] text-[var(--amber)] ring-1 ring-[var(--amber)]"
              : "bg-[var(--surface-2)] text-[var(--text)]"
          }`}
        >
          <Bookmark
            size={19}
            aria-hidden
            className={saved ? "fill-[var(--amber)]" : ""}
          />
        </button>
      </div>
    </article>
  );
}

function ProfileSheet({
  profile,
  listings,
  reviews,
  reviewerName,
  isBlocked,
  onClose,
  onPropose,
  onReport,
  onBlock,
  onUnblock,
}: {
  profile: Profile;
  listings: Listing[];
  reviews: Review[];
  reviewerName: (id: number) => string;
  isBlocked: boolean;
  onClose: () => void;
  onPropose: (listing: Listing) => void;
  onReport: (p: Profile) => void;
  onBlock: (p: Profile) => void;
  onUnblock: (p: Profile) => void;
}) {
  const history = reviews.slice(0, 10);
  return (
    <Modal title={profile.name} onClose={onClose}>
      <div className="flex items-start gap-3">
        <Avatar profile={profile} size={64} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {profile.basicVerified ? <VerifiedBadge /> : null}
            {profile.isDemo ? <DemoTag /> : null}
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-[var(--dim)]">
            <MapPin size={14} aria-hidden /> {formatLocation(profile)}
          </p>
          <div className="mt-1">
            <RatingLine profile={profile} />
          </div>
        </div>
      </div>

      {profile.bio ? <p className="mt-4 text-sm leading-relaxed">{profile.bio}</p> : null}

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--surface-2)] p-3 text-xs leading-relaxed text-[var(--dim)]">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
        {profile.basicVerified
          ? "Verificação básica: nome, cidade, estado, bairro e foto confirmados dentro do aplicativo. Isso NÃO é verificação de documento oficial — a confiança vem também das avaliações da comunidade abaixo."
          : "Este perfil ainda não completou a verificação básica (nome, cidade, estado, bairro e foto). Redobre o cuidado e siga as dicas de segurança."}
      </p>
      <p className="mt-2 text-xs text-[var(--dim)]">
        Por segurança, telefone, endereço e redes sociais nunca aparecem aqui. A conversa é só
        dentro do aplicativo.
      </p>

      <h3 className="mt-5 font-display text-base font-bold">Anúncios de {profile.name.split(" ")[0]}</h3>
      <div className="mt-2 space-y-2">
        {listings.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">Nenhum anúncio ativo no momento.</p>
        ) : (
          listings.map((l) => (
            <div
              key={l.id}
              className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  <span
                    className={
                      l.type === "oferece" ? "text-[var(--accent)]" : "text-[var(--coral)]"
                    }
                  >
                    {l.type === "oferece" ? "Oferece: " : "Precisa: "}
                  </span>
                  {l.title}
                </p>
                <p className="text-xs text-[var(--dim)]">{l.category}</p>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--on-accent)]"
                onClick={() => onPropose(l)}
              >
                Propor troca
              </button>
            </div>
          ))
        )}
      </div>

      <h3 className="mt-5 font-display text-base font-bold">
        Avaliações da comunidade ({profile.ratingCount})
      </h3>
      <div className="mt-2 space-y-3">
        {history.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">
            Ainda não há avaliações. Elas aparecem aqui depois de cada troca concluída.
          </p>
        ) : (
          history.map((r) => (
            <div key={r.id} className="rounded-2xl bg-[var(--surface-2)] p-3">
              <div className="flex items-center justify-between gap-2">
                <Stars value={r.stars} />
                <span className="text-xs text-[var(--dim)]">{formatWhen(r.createdAt)}</span>
              </div>
              {r.comment ? <p className="mt-1.5 text-sm leading-relaxed">{r.comment}</p> : null}
              <p className="mt-1 text-xs text-[var(--dim)]">
                Avaliação de {reviewerName(r.reviewerProfileId)} após uma troca concluída
              </p>
            </div>
          ))
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
        <button type="button" className={ghostBtn} onClick={() => onReport(profile)}>
          <Flag size={16} aria-hidden /> Denunciar
        </button>
        {isBlocked ? (
          <button type="button" className={ghostBtn} onClick={() => onUnblock(profile)}>
            Desbloquear
          </button>
        ) : (
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 font-semibold text-[var(--danger)]"
            onClick={() => onBlock(profile)}
          >
            <Ban size={16} aria-hidden /> Bloquear
          </button>
        )}
      </div>
    </Modal>
  );
}

function ReportModal({
  target,
  proposalId,
  onClose,
}: {
  target: Profile;
  proposalId: number | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState(REPORT_REASONS[0] ?? "");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const report = useMutation({
    mutationFn: async () =>
      await api.createReport({
        targetProfileId: target.id,
        proposalId,
        reason,
        details: details.trim(),
      }),
    onSuccess: () => {
      setSent(true);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível enviar."),
  });

  if (sent) {
    return (
      <Modal title="Denúncia enviada" onClose={onClose}>
        <p className="text-sm leading-relaxed">
          Obrigada por avisar. A denúncia contra <strong>{target.name}</strong> foi registrada e
          entra na fila da moderação. Você pode acompanhar o andamento na aba{" "}
          <strong>Segurança</strong>, em “Moderação”.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          Se não quiser mais contato com essa pessoa, use também o botão{" "}
          <strong>Bloquear</strong> no perfil dela: os anúncios somem da sua busca e a conversa
          fecha na hora.
        </p>
        <button type="button" className={`${primaryBtn} mt-5 w-full`} onClick={onClose}>
          Entendi
        </button>
      </Modal>
    );
  }

  return (
    <Modal title={`Denunciar ${target.name}`} onClose={onClose}>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        A denúncia é sigilosa: {target.name.split(" ")[0]} não fica sabendo quem denunciou. A
        moderação analisa e pode pausar anúncios e bloquear o perfil.
      </p>
      <div className="mt-4">
        <label className={labelCls} htmlFor="report-reason">
          Motivo
        </label>
        <select
          id="report-reason"
          className={inputCls}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          {REPORT_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4">
        <label className={labelCls} htmlFor="report-details">
          Detalhes (opcional)
        </label>
        <textarea
          id="report-details"
          className={inputCls}
          rows={3}
          {...FIELDS.createReport.details}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Conte o que aconteceu, sem expor seus dados pessoais."
        />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className={`${primaryBtn} mt-5 w-full`}
        disabled={report.isPending}
        onClick={() => report.mutate()}
      >
        <Flag size={17} aria-hidden /> Enviar denúncia
      </button>
    </Modal>
  );
}

function ProposeModal({
  target,
  initialListing,
  myListings,
  targetListings,
  onClose,
  onDone,
}: {
  target: Profile;
  initialListing: Listing | null;
  myListings: Listing[];
  targetListings: Listing[];
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const myOffers = myListings.filter((l) => l.type === "oferece" && l.status === "ativo");
  const [offerId, setOfferId] = useState<number | null>(myOffers[0]?.id ?? null);
  const [offerText, setOfferText] = useState("");
  const [wantId, setWantId] = useState<number | null>(
    initialListing && initialListing.type === "oferece" ? initialListing.id : null,
  );
  const [wantFree, setWantFree] = useState(
    initialListing && initialListing.type === "precisa" ? initialListing.title : "",
  );
  const [message, setMessage] = useState("");
  const [meetPlace, setMeetPlace] = useState("");
  const [meetWhen, setMeetWhen] = useState("");
  const [checks, setChecks] = useState<boolean[]>(SAFETY_ITEMS.map(() => false));
  const [error, setError] = useState("");

  const chosenWant = targetListings.find((l) => l.id === wantId) ?? null;
  const isRide =
    chosenWant?.category === "Transporte e caronas" ||
    myOffers.find((l) => l.id === offerId)?.category === "Transporte e caronas" ||
    initialListing?.category === "Transporte e caronas";
  const allChecked = checks.every(Boolean);

  const create = useMutation({
    mutationFn: async () =>
      await api.createProposal({
        toProfileId: target.id,
        offerListingId: offerId,
        wantListingId: wantId,
        offerText: offerId ? "" : offerText.trim(),
        wantText: wantId ? "" : wantFree.trim(),
        message: message.trim(),
        meetPlace: meetPlace.trim(),
        meetWhen: meetWhen.trim(),
        safetyAck: allChecked,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível enviar."),
  });

  const submit = () => {
    setError("");
    if (!offerId && !offerText.trim()) {
      setError("Escolha ou escreva o que você oferece em troca.");
      return;
    }
    if (!wantId && !wantFree.trim()) {
      setError("Escolha ou escreva o que você quer receber nessa troca.");
      return;
    }
    if (!allChecked) {
      setError("Marque todos os itens de segurança para confirmar a proposta.");
      return;
    }
    create.mutate();
  };

  return (
    <Modal title={`Propor troca com ${target.name.split(" ")[0]}`} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar profile={target} size={44} />
        <div>
          <p className="font-semibold">{target.name}</p>
          <RatingLine profile={target} />
        </div>
      </div>

      <div className="mt-5">
        <label className={labelCls} htmlFor="prop-offer">
          O que você oferece
        </label>
        {myOffers.length > 0 ? (
          <select
            id="prop-offer"
            className={inputCls}
            value={offerId ?? ""}
            onChange={(e) => setOfferId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Escrever outra coisa…</option>
            {myOffers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        ) : null}
        {!offerId ? (
          <input
            id="prop-offer-text"
            aria-label="O que você oferece, em texto livre"
            className={`${inputCls} mt-2`}
            {...FIELDS.createProposal.offerText}
            value={offerText}
            onChange={(e) => setOfferText(e.target.value)}
            placeholder="Ex.: corte e escova de cabelo"
          />
        ) : null}
        {myOffers.length === 0 ? (
          <p className="mt-1.5 text-xs text-[var(--dim)]">
            Dica: publique um anúncio “Ofereço” na aba Publicar para facilitar as próximas
            trocas.
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <label className={labelCls} htmlFor="prop-want">
          O que você quer em troca
        </label>
        <select
          id="prop-want"
          className={inputCls}
          value={wantId ?? ""}
          onChange={(e) => setWantId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Escrever outra coisa…</option>
          {targetListings
            .filter((l) => l.status === "ativo")
            .map((l) => (
              <option key={l.id} value={l.id}>
                {l.type === "oferece" ? "Oferece: " : "Precisa de: "}
                {l.title}
              </option>
            ))}
        </select>
        {!wantId ? (
          <input
            id="prop-want-text"
            aria-label="O que você quer em troca, em texto livre"
            className={`${inputCls} mt-2`}
            {...FIELDS.createProposal.wantText}
            value={wantFree}
            onChange={(e) => setWantFree(e.target.value)}
            placeholder="Ex.: manicure completa"
          />
        ) : null}
      </div>

      <div className="mt-4">
        <label className={labelCls} htmlFor="prop-msg">
          Primeira mensagem (vai para a conversa dentro do app)
        </label>
        <textarea
          id="prop-msg"
          className={inputCls}
          rows={3}
          {...FIELDS.createProposal.message}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Oi! Vi seu anúncio e acho que a gente combina. Sem passar telefone nem endereço, tá?"
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="prop-place">
            Local público sugerido
          </label>
          <input
            id="prop-place"
            className={inputCls}
            {...FIELDS.createProposal.meetPlace}
            value={meetPlace}
            onChange={(e) => setMeetPlace(e.target.value)}
            placeholder="Ex.: praça do bairro, shopping, salão"
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="prop-when">
            Quando (dia e horário)
          </label>
          <input
            id="prop-when"
            className={inputCls}
            {...FIELDS.createProposal.meetWhen}
            value={meetWhen}
            onChange={(e) => setMeetWhen(e.target.value)}
            placeholder="Ex.: sábado, 10h"
          />
        </div>
      </div>

      <div className="mt-5">
        <SafetyChecklist
          checked={checks}
          rideCategory={isRide}
          onToggle={(i, v) => setChecks((c) => c.map((x, j) => (j === i ? v : x)))}
        />
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className={`${primaryBtn} mt-5 w-full`}
        disabled={create.isPending}
        onClick={submit}
      >
        <Send size={17} aria-hidden /> Enviar proposta de troca
      </button>
    </Modal>
  );
}

const STATUS_LABEL: Record<Proposal["status"], string> = {
  pendente: "Aguardando resposta",
  aceita: "Troca combinada",
  recusada: "Recusada",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

function ProposalDetail({
  proposal,
  me,
  other,
  messages,
  myReview,
  onBack,
  onOpenProfile,
  onReport,
  onBlock,
  onEmergency,
}: {
  proposal: Proposal;
  me: Profile;
  other: Profile;
  messages: Bootstrap["messages"];
  myReview: Review | undefined;
  onBack: () => void;
  onOpenProfile: (p: Profile) => void;
  onReport: (p: Profile, proposalId: number) => void;
  onBlock: (p: Profile) => void;
  onEmergency: () => void;
}) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [checks, setChecks] = useState<boolean[]>(SAFETY_ITEMS.map(() => false));
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const iAmProposer = proposal.fromProfileId === me.id;
  const isRide =
    proposal.offerText.toLowerCase().includes("carona") ||
    proposal.wantText.toLowerCase().includes("carona");
  const allChecked = checks.every(Boolean);
  const chatOpen =
    proposal.status === "pendente" ||
    proposal.status === "aceita" ||
    proposal.status === "concluida";

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Algo não deu certo. Tente de novo.");

  const respond = useMutation({
    mutationFn: async (accept: boolean) =>
      await api.respondProposal({ id: proposal.id, accept, safetyAck: allChecked }),
    onSuccess: invalidate,
    onError: fail,
  });
  const setStatus = useMutation({
    mutationFn: async (action: "concluir" | "cancelar") =>
      await api.setProposalStatus({ id: proposal.id, action }),
    onSuccess: invalidate,
    onError: fail,
  });
  const send = useMutation({
    mutationFn: async () => await api.sendMessage({ proposalId: proposal.id, body: body.trim() }),
    onSuccess: () => {
      setBody("");
      invalidate();
    },
    onError: fail,
  });
  const review = useMutation({
    mutationFn: async () =>
      await api.createReview({ proposalId: proposal.id, stars, comment: comment.trim() }),
    onSuccess: invalidate,
    onError: fail,
  });
  const markShared = useMutation({
    mutationFn: async () => await api.markShared({ id: proposal.id }),
    onSuccess: invalidate,
    onError: fail,
  });

  const shareText = [
    `Vou fazer uma troca pelo app Troca de Habilidades 🙂`,
    `Com: ${other.name} (${formatLocation(other)})`,
    `Eu ofereço: ${iAmProposer ? proposal.offerText : proposal.wantText}`,
    `Recebo em troca: ${iAmProposer ? proposal.wantText : proposal.offerText}`,
    proposal.meetPlace ? `Local combinado: ${proposal.meetPlace}` : null,
    proposal.meetWhen ? `Quando: ${proposal.meetWhen}` : null,
    `Te aviso quando terminar!`,
  ]
    .filter(Boolean)
    .join("\n");

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
    markShared.mutate();
  };

  return (
    <section aria-label="Detalhes da troca">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)]"
      >
        ← Voltar para minhas trocas
      </button>

      <div className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenProfile(other)}
            aria-label={`Ver perfil de ${other.name}`}
          >
            <Avatar profile={other} size={52} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-tight font-bold">{other.name}</p>
            <p className="text-xs text-[var(--dim)]">
              {formatLocation(other)}
            </p>
            <RatingLine profile={other} />
          </div>
          <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs font-bold">
            {STATUS_LABEL[proposal.status]}
          </span>
        </div>

        <div className="mt-4 grid gap-2 text-sm">
          <p className="rounded-xl bg-[var(--surface-2)] p-3">
            <strong>{iAmProposer ? "Você oferece: " : `${other.name.split(" ")[0]} oferece: `}</strong>
            {proposal.offerText}
          </p>
          <p className="rounded-xl bg-[var(--coral-soft)] p-3">
            <strong>Em troca: </strong>
            {proposal.wantText}
          </p>
          {proposal.meetPlace || proposal.meetWhen ? (
            <p className="flex items-center gap-2 px-1 text-[var(--dim)]">
              <MapPin size={15} aria-hidden />
              {proposal.meetPlace}
              {proposal.meetPlace && proposal.meetWhen ? " · " : ""}
              {proposal.meetWhen}
            </p>
          ) : null}
        </div>

        {proposal.status === "pendente" && !iAmProposer ? (
          <div className="mt-4 space-y-3">
            <SafetyChecklist
              checked={checks}
              rideCategory={isRide}
              onToggle={(i, v) => setChecks((c) => c.map((x, j) => (j === i ? v : x)))}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className={`${primaryBtn} flex-1`}
                disabled={respond.isPending || !allChecked}
                onClick={() => respond.mutate(true)}
              >
                <Check size={17} aria-hidden /> Aceitar troca
              </button>
              <button
                type="button"
                className={ghostBtn}
                disabled={respond.isPending}
                onClick={() => respond.mutate(false)}
              >
                Recusar
              </button>
            </div>
            {!allChecked ? (
              <p className="text-xs text-[var(--dim)]">
                Para aceitar, marque todos os itens de segurança acima.
              </p>
            ) : null}
          </div>
        ) : null}

        {proposal.status === "aceita" ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={primaryBtn}
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate("concluir")}
            >
              <Check size={17} aria-hidden /> Marcar como concluída
            </button>
            <button
              type="button"
              className={ghostBtn}
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate("cancelar")}
            >
              Cancelar troca
            </button>
          </div>
        ) : null}
        {proposal.status === "pendente" && iAmProposer ? (
          <button
            type="button"
            className={`${ghostBtn} mt-4`}
            disabled={setStatus.isPending}
            onClick={() => setStatus.mutate("cancelar")}
          >
            Cancelar proposta
          </button>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onEmergency}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#c0271b] px-4 py-3 font-display text-base font-bold text-white"
      >
        <Siren size={19} aria-hidden /> Emergência — ligar para a polícia (190)
      </button>

      {(proposal.status === "aceita" || proposal.status === "concluida") && (
        <div className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Bell size={17} aria-hidden className="text-[var(--accent)]" />
            Avise sua pessoa de confiança
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            {me.trustedContactName
              ? `Envie os detalhes da troca para ${me.trustedContactName}: copie o texto abaixo e cole na conversa com ela.`
              : "Copie o texto abaixo e envie para alguém de confiança, para ela saber com quem, onde e quando é a troca. Você pode cadastrar o nome dessa pessoa no seu perfil."}
          </p>
          <pre className="mt-3 rounded-xl bg-[var(--surface-2)] p-3 font-sans text-sm whitespace-pre-wrap">
            {shareText}
          </pre>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={primaryBtn} onClick={copyShare}>
              <Copy size={16} aria-hidden /> Copiar e marcar como avisado
            </button>
            {proposal.sharedWithTrusted ? (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)]">
                <Check size={15} aria-hidden /> Pessoa de confiança avisada
              </span>
            ) : copied ? (
              <span className="text-sm text-[var(--dim)]">Texto copiado!</span>
            ) : null}
          </div>
        </div>
      )}

      <div className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <h3 className="flex items-center gap-2 font-display text-base font-bold">
          <MessageCircle size={17} aria-hidden className="text-[var(--accent)]" /> Conversa
        </h3>
        <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--dim)]">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
          Conversa só dentro do app: telefone, endereço e redes sociais não aparecem aqui. Se a
          pessoa insistir em sair do app ou pedir dinheiro, denuncie.
        </p>
        <div ref={scrollRef} className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <p className="py-4 text-center text-sm text-[var(--dim)]">
              Nenhuma mensagem ainda. Mande um oi para combinar os detalhes!
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.senderProfileId === me.id;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      mine
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--surface-2)] text-[var(--text)]"
                    }`}
                  >
                    <p>{m.body}</p>
                    <p className={`mt-1 text-right text-[11px] ${mine ? "opacity-80" : "text-[var(--dim)]"}`}>
                      {formatTime(m.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
        {chatOpen ? (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (body.trim()) send.mutate();
            }}
          >
            <label className="sr-only" htmlFor={`chat-input-${proposal.id}`}>
              Escrever mensagem
            </label>
            <input
              id={`chat-input-${proposal.id}`}
              className={inputCls}
              {...FIELDS.sendMessage.body}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escreva aqui, sem dados pessoais…"
            />
            <button
              type="submit"
              aria-label="Enviar mensagem"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--on-accent)] disabled:opacity-50"
              disabled={send.isPending || !body.trim()}
            >
              <Send size={18} aria-hidden />
            </button>
          </form>
        ) : (
          <p className="mt-3 rounded-xl bg-[var(--surface-2)] p-3 text-sm text-[var(--dim)]">
            Esta conversa está fechada porque a troca foi {STATUS_LABEL[proposal.status].toLowerCase()}.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={ghostBtn} onClick={() => onReport(other, proposal.id)}>
            <Flag size={15} aria-hidden /> Denunciar
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 font-semibold text-[var(--danger)]"
            onClick={() => onBlock(other)}
          >
            <Ban size={15} aria-hidden /> Bloquear
          </button>
        </div>
      </div>

      {proposal.status === "concluida" && (
        <div className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
          <h3 className="font-display text-base font-bold">
            Avalie {other.name.split(" ")[0]}
          </h3>
          {myReview ? (
            <div className="mt-2">
              <Stars value={myReview.stars} size={18} />
              {myReview.comment ? <p className="mt-1 text-sm">{myReview.comment}</p> : null}
              <p className="mt-1 text-xs text-[var(--dim)]">
                Sua avaliação já aparece no perfil de {other.name.split(" ")[0]}.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Sua avaliação fica visível no perfil e ajuda a comunidade a trocar com confiança.
              </p>
              <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Nota da troca">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
                    onClick={() => setStars(n)}
                    className="p-1"
                  >
                    <Star
                      size={30}
                      className={
                        n <= stars
                          ? "fill-[var(--amber)] text-[var(--amber)]"
                          : "text-[var(--border)]"
                      }
                    />
                  </button>
                ))}
              </div>
              <label className={labelCls} htmlFor={`review-comment-${proposal.id}`}>
                Comentário (opcional)
              </label>
              <textarea
                id={`review-comment-${proposal.id}`}
                className={inputCls}
                rows={2}
                {...FIELDS.createReview.comment}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Como foi a troca? A pessoa foi pontual, cuidadosa…?"
              />
              <button
                type="button"
                className={`${primaryBtn} mt-3`}
                disabled={review.isPending}
                onClick={() => review.mutate()}
              >
                Enviar avaliação
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

// Espaço de anúncio: estrutura pronta para receber, no futuro, anúncios pagos
// por clique de uma rede de anúncios ou de comércios de todo o Brasil. Nenhuma
// rede está conectada hoje — o espaço fica discreto, rotulado como
// publicidade, e explica que os anúncios e o destaque pago opcional são o que
// mantêm o app gratuito para quem troca. Trocar nunca é cobrado.
// O atributo data-ad-slot identifica cada posição quando a rede for ligada.
function AdSlot({ slotId }: { slotId: string }) {
  return (
    <aside
      aria-label="Espaço de anúncio"
      data-ad-slot={slotId}
      className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-4 py-3"
    >
      <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[var(--dim)] uppercase">
        <Megaphone size={13} aria-hidden /> Publicidade
      </p>
      <p className="mt-1.5 text-sm leading-relaxed">
        Anúncios de comércios e serviços de todo o Brasil aparecem neste espaço.
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        São os anúncios — e o destaque pago opcional (R$ 9,90 por mês, pago por Pix) de quem quer
        aparecer mais — que mantêm o app gratuito: trocar continua sem custo para você, em
        qualquer cidade e estado. Quem paga é o anunciante, por clique, nunca quem só quer trocar.
      </p>
    </aside>
  );
}

// Pagamento do Destaque: somente Pix, para a chave aleatória escolhida pela
// Andreia. O código Pix Copia e Cola (padrão BR Code do Banco Central) é
// montado aqui com a chave, o valor fixo de R$ 9,90 e o CRC16 do padrão —
// o mesmo código gera o QR Code exibido ao lado. Nenhuma outra forma de
// pagamento existe no app.
const PIX_KEY = "72376ef8-f353-4c6a-9648-162368de5fe0";
const PIX_AMOUNT = "9.90";

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function pixField(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function buildPixPayload(amount?: string): string {
  const merchantAccount = pixField(
    "26",
    pixField("00", "br.gov.bcb.pix") + pixField("01", PIX_KEY),
  );
  const body =
    pixField("00", "01") +
    pixField("01", "11") +
    merchantAccount +
    pixField("52", "0000") +
    pixField("53", "986") +
    (amount ? pixField("54", amount) : "") +
    pixField("58", "BR") +
    pixField("59", "ANDREIA DELFINO DA SILVA") +
    pixField("60", "CONTAGEM") +
    pixField("62", pixField("05", "***")) +
    "6304";
  return body + crc16Ccitt(body);
}

const PIX_PAYLOAD = buildPixPayload(PIX_AMOUNT);

// Doação / apoio: mesmo Pix (mesma chave aleatória), mas SEM valor no código —
// o campo de valor (54) fica fora do BR Code, então quem doa digita no app do
// banco o valor que quiser. Nenhuma outra chave ou forma de pagamento existe.
const DONATION_PIX_PAYLOAD = buildPixPayload();

function CopyField({
  label,
  value,
  ariaLabel,
}: {
  label: string;
  value: string;
  ariaLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  };
  return (
    <div>
      <p className="text-xs font-bold tracking-wide text-[var(--dim)] uppercase">{label}</p>
      <div className="mt-1 flex items-start gap-2">
        <code className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2 font-mono text-xs leading-relaxed break-all ring-1 ring-[var(--border)]">
          {value}
        </code>
        <button
          type="button"
          className={`${ghostBtn} shrink-0`}
          onClick={copy}
          aria-label={ariaLabel}
        >
          {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      {failed ? (
        <p role="alert" className="mt-1 text-xs font-semibold text-[var(--danger)]">
          Não foi possível copiar automaticamente — selecione o código e copie manualmente.
        </p>
      ) : null}
    </div>
  );
}

function PixPayment() {
  return (
    <div className="rounded-2xl bg-[var(--surface-2)] p-3.5">
      <p className="font-display text-base font-bold">Pague os R$ 9,90 por Pix</p>
      <div className="mt-3 flex justify-center">
        <div className="rounded-2xl bg-white p-3">
          <QRCodeSVG
            value={PIX_PAYLOAD}
            size={152}
            role="img"
            aria-label="QR Code Pix de R$ 9,90 para ativar o Destaque"
          />
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">
        Aponte a câmera ou use o app do seu banco para escanear o QR Code.
      </p>
      <div className="mt-3 space-y-3">
        <CopyField
          label="Pix Copia e Cola"
          value={PIX_PAYLOAD}
          ariaLabel="Copiar código Pix Copia e Cola do Destaque"
        />
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
        <li>Abra o app do seu banco e escolha pagar com Pix.</li>
        <li>
          Escaneie o QR Code acima ou cole o Pix Copia e Cola — o valor de{" "}
          <strong>R$ 9,90</strong> já vai preenchido.
        </li>
        <li>Confira os dados e confirme o pagamento.</li>
        <li>
          <strong>Envie o comprovante do Pix</strong> para a ativação do seu Destaque ser
          confirmada — ele vale por 1 mês a partir da confirmação.
        </li>
      </ol>
    </div>
  );
}

function DonationPayment() {
  return (
    <div className="rounded-2xl bg-[var(--surface-2)] p-3.5">
      <p className="font-display text-base font-bold">Doe o valor que quiser por Pix</p>
      <div className="mt-3 flex justify-center">
        <div className="rounded-2xl bg-white p-3">
          <QRCodeSVG
            value={DONATION_PIX_PAYLOAD}
            size={152}
            role="img"
            aria-label="QR Code Pix para doar qualquer valor e apoiar o app"
          />
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">
        Aponte a câmera ou use o app do seu banco para escanear o QR Code.
      </p>
      <div className="mt-3 space-y-3">
        <CopyField
          label="Pix Copia e Cola"
          value={DONATION_PIX_PAYLOAD}
          ariaLabel="Copiar código Pix Copia e Cola da doação"
        />
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
        <li>Abra o app do seu banco e escolha pagar com Pix.</li>
        <li>
          Escaneie o QR Code acima ou cole o Pix Copia e Cola.
        </li>
        <li>
          <strong>Digite o valor que você quiser doar</strong> — o código não traz valor
          nenhum preenchido, quem escolhe é você.
        </li>
        <li>Confira os dados e confirme. Pronto: sua doação cai direto para quem mantém o app.</li>
      </ol>
    </div>
  );
}

function ApoieCard() {
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-label="Apoie o app com uma doação por Pix"
      className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <HeartHandshake size={20} aria-hidden className="text-[var(--coral)]" /> Apoie o app
        </p>
        <span className="rounded-full bg-[var(--coral-soft)] px-3 py-1 text-xs font-bold text-[var(--coral)]">
          Doação opcional · Pix
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        O Troca de Habilidades é <strong className="text-[var(--text)]">gratuito para todo mundo</strong>:
        trocar, publicar e conversar <strong className="text-[var(--text)]">não custam nada, nunca</strong>.
        Se o app te ajudou e você quiser apoiar, pode fazer uma{" "}
        <strong className="text-[var(--text)]">doação de qualquer valor por Pix</strong> — R$ 2,
        R$ 5, R$ 10, o que couber no seu bolso. Qualquer valor ajuda a manter o app no ar e
        gratuito para quem troca. Doar é totalmente opcional: quem não doar continua usando
        tudo do mesmo jeito, sem perder nada.
      </p>
      {open ? (
        <div className="mt-4">
          <DonationPayment />
          <button
            type="button"
            className={`${ghostBtn} mt-3`}
            onClick={() => setOpen(false)}
            aria-label="Fechar as opções de doação por Pix"
          >
            Fechar
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`${primaryBtn} mt-3`}
          onClick={() => setOpen(true)}
          aria-label="Apoie o app — ver QR Code e Pix Copia e Cola para doar qualquer valor"
        >
          <HeartHandshake size={17} aria-hidden /> Apoie o app
        </button>
      )}
    </section>
  );
}

// E-books à venda: 4 e-books escolhidos pela Andreia, cada um por R$ 9,90,
// pagos somente por Pix para a MESMA chave aleatória do Destaque e da doação
// — o código Pix é o mesmo PIX_PAYLOAD (chave + valor fixo de R$ 9,90).
// Nenhuma outra chave, valor ou forma de pagamento existe. A entrega é pelo
// comprovante: depois de pagar e enviar o comprovante, a pessoa recebe o PDF
// do e-book escolhido. Trocar, publicar e conversar continuam gratuitos.
type Ebook = {
  title: string;
  coverTitle: string;
  coverColor: string;
  learn: string[];
  pages?: string;
};

const EBOOKS: Ebook[] = [
  {
    title: "Como ganhar dinheiro com suas habilidades, sem investir nada",
    coverTitle: "Ganhar dinheiro com suas habilidades",
    coverColor: "#0B5D4E",
    learn: [
      "Descobrir o que você sabe fazer que vale dinheiro",
      "Montar sua oferta e conseguir os primeiros clientes sem gastar nada",
      "Divulgar de graça, com exemplos por habilidade e modelos prontos para copiar",
    ],
  },
  {
    title:
      "Como trocar serviços sem dinheiro e sem cair em golpe, em qualquer lugar do Brasil",
    coverTitle: "Trocar sem dinheiro e sem cair em golpe",
    coverColor: "#1D4E89",
    pages: "15 páginas",
    learn: [
      "Reconhecer os sinais de golpe antes de fechar a troca",
      "O que combinar antes da troca, em qualquer cidade do Brasil",
      "Encontro em local público e o que fazer se der problema",
    ],
  },
  {
    title: "Renda extra no Brasil com o que você já sabe fazer",
    coverTitle: "Renda extra no Brasil",
    coverColor: "#C2431F",
    pages: "12 páginas",
    learn: [
      "Ideias de renda extra por habilidade e quanto cobrar",
      "Onde divulgar de graça no Brasil inteiro",
      "Plano de 30 dias para começar, sem investir nada",
    ],
  },
  {
    title:
      "Do zero ao primeiro cliente: manicure, cabeleireira, chopp, carona e outros serviços",
    coverTitle: "Do zero ao primeiro cliente",
    coverColor: "#5B4B8A",
    learn: [
      "Escolher o serviço e montar a primeira oferta",
      "Divulgar de graça e atender o primeiro cliente",
      "Atender com segurança e receber por Pix",
    ],
  },
];

const EBOOK_ICONS = [Wallet, ShieldCheck, TrendingUp, Rocket];

function EbookPayment({ title }: { title: string }) {
  return (
    <div className="rounded-2xl bg-[var(--surface-2)] p-3.5">
      <p className="font-display text-base font-bold">Pague os R$ 9,90 por Pix</p>
      <div className="mt-3 flex justify-center">
        <div className="rounded-2xl bg-white p-3">
          <QRCodeSVG
            value={PIX_PAYLOAD}
            size={152}
            role="img"
            aria-label={`QR Code Pix de R$ 9,90 para comprar o e-book ${title}`}
          />
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">
        Aponte a câmera ou use o app do seu banco para escanear o QR Code.
      </p>
      <div className="mt-3 space-y-3">
        <CopyField
          label="Pix Copia e Cola"
          value={PIX_PAYLOAD}
          ariaLabel={`Copiar código Pix Copia e Cola do e-book ${title}`}
        />
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
        <li>Abra o app do seu banco e escolha pagar com Pix.</li>
        <li>
          Escaneie o QR Code acima ou cole o Pix Copia e Cola — o valor de{" "}
          <strong>R$ 9,90</strong> já vai preenchido.
        </li>
        <li>Confira os dados e confirme o pagamento.</li>
        <li>
          <strong>Envie o comprovante do Pix</strong> — depois da confirmação, você recebe o{" "}
          <strong>PDF do e-book</strong> que comprou.
        </li>
      </ol>
    </div>
  );
}

function EbookCard({ ebook, index }: { ebook: Ebook; index: number }) {
  const [open, setOpen] = useState(false);
  const { title } = ebook;
  const CoverIcon = EBOOK_ICONS[index % EBOOK_ICONS.length] ?? BookOpen;
  return (
    <article className="rounded-2xl bg-[var(--surface-2)] p-4">
      <div className="flex gap-3.5">
        <div
          aria-hidden
          className="flex w-20 shrink-0 flex-col items-center justify-between gap-2 self-start rounded-lg px-1.5 py-3 text-center shadow-sm sm:w-24"
          style={{ backgroundColor: ebook.coverColor, aspectRatio: "3 / 4" }}
        >
          <CoverIcon size={24} className="text-white" />
          <span className="font-display text-[10px] leading-tight font-bold text-white sm:text-[11px]">
            {ebook.coverTitle}
          </span>
          <span className="text-[9px] font-semibold tracking-wide text-white/80 uppercase">
            E-book · PDF
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 flex-1 font-display text-base leading-snug font-bold">
              {title}
            </p>
            <span className="shrink-0 rounded-full bg-[var(--surface)] px-3 py-1 text-sm font-bold text-[var(--accent)] ring-1 ring-[var(--border)]">
              R$ 9,90
            </span>
          </div>
          <p className="mt-2 text-xs font-bold tracking-wide text-[var(--dim)] uppercase">
            Você vai aprender
          </p>
          <ul className="mt-1 space-y-1 text-sm leading-relaxed">
            {ebook.learn.map((item) => (
              <li key={item} className="flex items-start gap-1.5">
                <Check
                  size={14}
                  aria-hidden
                  className="mt-1 shrink-0 text-[var(--accent)]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-semibold text-[var(--dim)]">
            Formato PDF{ebook.pages ? ` · ${ebook.pages}` : ""} · pagamento por Pix · envio
            do PDF após o comprovante
          </p>
        </div>
      </div>
      {open ? (
        <div className="mt-3">
          <EbookPayment title={title} />
          <button
            type="button"
            className={`${ghostBtn} mt-3`}
            onClick={() => setOpen(false)}
            aria-label={`Fechar as opções de compra do e-book ${title}`}
          >
            Fechar
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`${primaryBtn} mt-3`}
          onClick={() => setOpen(true)}
          aria-label={`Comprar o e-book ${title} por R$ 9,90 — ver QR Code e Pix Copia e Cola`}
        >
          <BookOpen size={17} aria-hidden /> Comprar por Pix — R$ 9,90
        </button>
      )}
    </article>
  );
}

function EbooksSection() {
  return (
    <section
      id="ebooks"
      aria-label="E-books à venda por Pix"
      className="scroll-mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <BookOpen size={20} aria-hidden className="text-[var(--accent)]" /> E-books à venda
        </p>
        <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
          R$ 9,90 cada · Pix
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        Quatro guias práticos para ganhar com o que você já sabe fazer — cada um por{" "}
        <strong className="text-[var(--text)]">R$ 9,90</strong>, pago por Pix. Você paga, envia o
        comprovante e recebe o <strong className="text-[var(--text)]">PDF do e-book</strong>.
        Comprar e-book é opcional:{" "}
        <strong className="text-[var(--text)]">
          trocar, publicar e conversar continuam sempre gratuitos
        </strong>
        , compre você ou não.
      </p>
      <div className="mt-4 space-y-3">
        {EBOOKS.map((ebook, i) => (
          <EbookCard key={ebook.title} ebook={ebook} index={i} />
        ))}
      </div>
    </section>
  );
}

function DestaqueBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber-soft)] px-2.5 py-1 text-xs font-bold text-[var(--amber)] ring-1 ring-[var(--amber)]">
      <Sparkles size={13} aria-hidden /> Destaque
    </span>
  );
}

function DestaqueInfo({ me }: { me?: Profile } = {}) {
  if (me) return <DestaqueCard me={me} />;
  return (
    <section
      aria-label="Troca gratuita e destaque opcional"
      className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex items-center gap-2 font-display text-base font-bold">
          <Sparkles size={18} aria-hidden className="text-[var(--amber)]" /> Trocar é sempre
          gratuito
        </p>
        <span className="rounded-full bg-[var(--amber-soft)] px-2.5 py-1 text-xs font-bold text-[var(--amber)]">
          Destaque ativo · Pix
        </span>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
        Você nunca paga para publicar, propor ou fazer uma troca — em nenhuma cidade do Brasil.
        O app se mantém com anúncios e com um <strong className="text-[var(--text)]">destaque pago opcional por R$ 9,90 por mês</strong>:
        só paga quem quiser aparecer primeiro nas buscas e ter o selo de Destaque. Quem não
        quiser destaque continua usando tudo grátis, do mesmo jeito. O Destaque já está{" "}
        <strong className="text-[var(--text)]">ativo</strong> e o pagamento é{" "}
        <strong className="text-[var(--text)]">por Pix</strong> — QR Code e Pix Copia e Cola
        no cartão de Destaque.
      </p>
    </section>
  );
}

function DestaqueCard({ me }: { me: Profile }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [showPix, setShowPix] = useState(false);
  const toggle = useMutation({
    mutationFn: async (interested: boolean) =>
      await api.setMyDestaqueInterest({ interested }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível salvar sua solicitação."),
  });
  const interested = me.destaqueInterest;
  return (
    <section
      aria-label="Destaque opcional — ativo, pagamento por Pix"
      className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--amber)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Sparkles size={20} aria-hidden className="text-[var(--amber)]" /> Destaque
        </p>
        <span className="rounded-full bg-[var(--amber-soft)] px-3 py-1 text-xs font-bold text-[var(--amber)]">
          Ativo · pagamento por Pix
        </span>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
        <span className="font-display text-2xl font-extrabold">R$ 9,90</span>
        <span className="text-sm font-semibold text-[var(--dim)]">por mês · opcional</span>
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        Para quem quiser ser visto primeiro — <strong className="text-[var(--text)]">totalmente opcional</strong>.
        Trocar, publicar e conversar continuam <strong className="text-[var(--text)]">sempre grátis</strong>,
        com ou sem Destaque.
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed">
        <li className="flex items-start gap-2">
          <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span><strong>Aparecer primeiro nas buscas</strong> e no Explorar, na frente dos anúncios comuns.</span>
        </li>
        <li className="flex items-start gap-2">
          <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span className="flex flex-wrap items-center gap-2">
            <span><strong>Selo de Destaque</strong> no seu perfil e nos seus anúncios — assim ele vai aparecer:</span>
            <DestaqueBadge />
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span>Mais pessoas vendo o que você oferece, em qualquer cidade e estado.</span>
        </li>
      </ul>
      <div className="mt-4 rounded-2xl bg-[var(--amber-soft)] p-3.5">
        <p className="text-sm leading-relaxed">
          {interested ? (
            <>
              <strong>Sua solicitação de Destaque está registrada.</strong> Para ativar, pague
              R$ 9,90 por Pix usando o QR Code ou o Pix Copia e Cola logo abaixo, e
              envie o comprovante — a ativação vale por 1 mês a partir da confirmação do
              pagamento.
            </>
          ) : (
            <>
              <strong>O Destaque já está ativo.</strong> Toque no botão abaixo para registrar
              sua solicitação e pague R$ 9,90 por Pix usando o QR Code ou o Pix Copia e Cola
              logo abaixo — depois é só enviar o comprovante para confirmar a ativação.
            </>
          )}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
          O pagamento do Destaque é só por Pix, no valor de <strong>R$ 9,90 por mês</strong>.
          Quem não quiser destaque não perde nada: trocar, publicar e conversar continuam
          grátis, do mesmo jeito.
        </p>
        {error ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-[var(--danger)]">{error}</p>
        ) : null}
        {interested ? (
          <button
            type="button"
            className={`${ghostBtn} mt-3`}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate(false)}
          >
            Cancelar minha solicitação de Destaque
          </button>
        ) : (
          <button
            type="button"
            className={`${primaryBtn} mt-3`}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate(true)}
            aria-label="Solicitar ativação do Destaque opcional por Pix"
          >
            <Sparkles size={17} aria-hidden /> Quero ativar o Destaque
          </button>
        )}
      </div>
      {showPix ? (
        <div className="mt-4">
          <PixPayment />
          <button
            type="button"
            className={`${ghostBtn} mt-3`}
            onClick={() => setShowPix(false)}
            aria-label="Esconder o QR Code Pix do Destaque"
          >
            Fechar pagamento
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          onClick={() => setShowPix(true)}
          aria-label="Ver QR Code e Pix Copia e Cola para pagar o Destaque de R$ 9,90 por mês"
        >
          <Sparkles size={17} aria-hidden /> Ver QR Code e pagar por Pix — R$ 9,90
        </button>
      )}
      <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
        O app também se mantém com os anúncios marcados como “Publicidade” que aparecem no
        Explorar e na Segurança — quem paga é o anunciante, por clique, nunca quem só quer trocar.
      </p>
    </section>
  );
}

// Apoie o app: Destaque, e-books e doação reunidos numa única seção
// compacta, com abas. Só um item aparece por vez e o QR Code / Pix
// Copia e Cola de cada um só aparece depois de tocar no item — nada de
// mostrar todos os pagamentos ao mesmo tempo. Preços e a
// troca gratuita não mudam: Destaque R$ 9,90/mês, e-books R$ 9,90 cada,
// doação de qualquer valor, tudo opcional. A chave Pix não é exibida na
// tela — o QR Code e o Pix Copia e Cola já vão direto para a conta.
type ApoieTab = "destaque" | "ebooks" | "doacao";

const APOIE_TABS: Array<{ key: ApoieTab; label: string; price: string }> = [
  { key: "destaque", label: "Destaque", price: "R$ 9,90/mês" },
  { key: "ebooks", label: "E-books", price: "R$ 9,90 cada" },
  { key: "doacao", label: "Doação", price: "qualquer valor" },
];

function ApoieAppSection({
  me,
  tab,
  onTabChange,
}: {
  me: Profile;
  tab?: ApoieTab;
  onTabChange?: (t: ApoieTab) => void;
}) {
  const [internalTab, setInternalTab] = useState<ApoieTab>("destaque");
  const activeTab = tab ?? internalTab;
  const setActiveTab = onTabChange ?? setInternalTab;
  return (
    <section
      id="apoie-app"
      aria-label="Apoie o app"
      className="scroll-mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <HeartHandshake size={20} aria-hidden className="text-[var(--coral)]" /> Apoie o app
        </p>
        <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--on-accent)]">
          Trocar é sempre grátis
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        Trocar, publicar e conversar <strong className="text-[var(--text)]">não custam nada, nunca</strong>.
        Quem quiser ajudar o app a continuar no ar pode apoiar de um jeito só por vez — toque
        numa opção abaixo para ver os detalhes.
      </p>
      <div className="mt-3 flex gap-2" role="tablist" aria-label="Formas de apoiar o app">
        {APOIE_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            onClick={() => setActiveTab(t.key)}
            className={`min-h-12 flex-1 rounded-2xl px-2 py-2 text-center transition active:scale-[0.98] ${
              activeTab === t.key
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-2)] text-[var(--text)] ring-1 ring-[var(--border)]"
            }`}
          >
            <span className="block text-sm font-bold">{t.label}</span>
            <span className="block text-[11px] font-semibold opacity-80">{t.price}</span>
          </button>
        ))}
      </div>
      <div className="mt-4">
        {activeTab === "destaque" ? <DestaqueCard me={me} /> : null}
        {activeTab === "ebooks" ? <EbooksSection /> : null}
        {activeTab === "doacao" ? <ApoieCard /> : null}
      </div>
    </section>
  );
}

// Avaliação do app em si (diferente das avaliações de pessoa para pessoa,
// que aparecem depois de uma troca concluída). Uma por conta: enviar de
// novo atualiza a avaliação. A média e a lista ficam visíveis para quem
// está logado; só o nome aparece, nunca o e-mail.
function AppFeedbackSection() {
  const queryClient = useQueryClient();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const feedbackQuery = useQuery({
    queryKey: ["appFeedback"],
    queryFn: () => api.getAppFeedback({}),
  });
  const myFeedback = feedbackQuery.data?.myFeedback ?? null;

  useEffect(() => {
    if (myFeedback) {
      setStars(myFeedback.stars);
      setComment(myFeedback.comment);
    }
  }, [myFeedback?.id]);

  const send = useMutation({
    mutationFn: async () =>
      await api.createAppFeedback({ stars, comment: comment.trim() }),
    onSuccess: () => {
      setError("");
      setSent(true);
      queryClient.invalidateQueries({ queryKey: ["appFeedback"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível enviar sua avaliação."),
  });

  const list = feedbackQuery.data?.feedback ?? [];
  const average = feedbackQuery.data?.average ?? 0;
  const count = feedbackQuery.data?.count ?? 0;

  return (
    <section id="avalie-o-app" aria-label="Avalie o app">
      <h2 className="font-display text-xl font-bold">Avalie o app</h2>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        Conte o que você achou do Troca de Habilidades — sua opinião ajuda a melhorar o app
        para todo mundo.
      </p>
      {count > 0 ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <Stars value={average} size={18} />
          <strong>{average.toFixed(1)}</strong>
          <span className="text-[var(--dim)]">
            ({count} {count === 1 ? "avaliação" : "avaliações"} do app)
          </span>
        </p>
      ) : (
        <p className="mt-3 text-sm text-[var(--dim)]">
          Ainda não há avaliações do app — seja a primeira pessoa a avaliar!
        </p>
      )}
      <div className="mt-3 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <p className="text-sm font-bold">
          {myFeedback ? "Sua avaliação do app" : "O que você achou do app?"}
        </p>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Nota do app, de 1 a 5 estrelas">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
              onClick={() => {
                setStars(n);
                setSent(false);
              }}
              className="p-1 transition active:scale-90"
            >
              <Star
                size={32}
                className={
                  n <= stars
                    ? "fill-[var(--amber)] text-[var(--amber)]"
                    : "text-[var(--border)]"
                }
              />
            </button>
          ))}
        </div>
        <label className={labelCls} htmlFor="app-feedback-comment">
          Comentário (opcional)
        </label>
        <textarea
          id="app-feedback-comment"
          className={inputCls}
          rows={2}
          {...FIELDS.createAppFeedback.comment}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setSent(false);
          }}
          placeholder="O que você gostou? O que pode melhorar?"
        />
        {error ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        {sent ? (
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
            <Check size={16} aria-hidden /> Avaliação enviada! Obrigado por ajudar o app.
          </p>
        ) : null}
        <button
          type="button"
          className={`${primaryBtn} mt-3`}
          disabled={send.isPending || stars === 0}
          onClick={() => {
            setError("");
            if (stars === 0) {
              setError("Toque numa estrela para dar sua nota, de 1 a 5.");
              return;
            }
            send.mutate();
          }}
        >
          {myFeedback ? "Atualizar minha avaliação" : "Enviar avaliação"}
        </button>
      </div>
      <div className="mt-3 space-y-2">
        {list.map((f) => (
          <div key={f.id} className="rounded-2xl bg-[var(--surface)] p-3.5 ring-1 ring-[var(--border)]">
            <div className="flex items-center justify-between gap-2">
              <Stars value={f.stars} />
              <span className="text-xs text-[var(--dim)]">{formatWhen(f.createdAt)}</span>
            </div>
            {f.comment ? <p className="mt-1 text-sm">{f.comment}</p> : null}
            <p className="mt-1 text-xs text-[var(--dim)]">de {f.name}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// Atalho da avaliação do app no Explorar: as mesmas 5 estrelas clicáveis
// da seção completa do Perfil, direto no topo do Explorar — sem precisar
// procurar no Perfil. Avaliar aqui envia a nota na hora (com confirmação
// na tela); o comentário pode ser escrito na seção completa do Perfil.
// A lista e a média ficam na seção completa; aqui aparece só a média.
function AppFeedbackQuick({ goProfile }: { goProfile: () => void }) {
  const queryClient = useQueryClient();
  const [stars, setStars] = useState(0);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const feedbackQuery = useQuery({
    queryKey: ["appFeedback"],
    queryFn: () => api.getAppFeedback({}),
  });
  const myFeedback = feedbackQuery.data?.myFeedback ?? null;

  useEffect(() => {
    if (myFeedback) setStars(myFeedback.stars);
  }, [myFeedback?.id]);

  const send = useMutation({
    mutationFn: async () =>
      await api.createAppFeedback({ stars, comment: myFeedback?.comment ?? "" }),
    onSuccess: () => {
      setError("");
      setSent(true);
      queryClient.invalidateQueries({ queryKey: ["appFeedback"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível enviar sua avaliação."),
  });

  const average = feedbackQuery.data?.average ?? 0;
  const count = feedbackQuery.data?.count ?? 0;

  return (
    <section
      aria-label="Avalie o app"
      className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--amber)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Star size={20} aria-hidden className="fill-[var(--amber)] text-[var(--amber)]" />
          Gostou do app? Avalie!
        </p>
        {count > 0 ? (
          <span className="flex items-center gap-1.5 text-sm">
            <Stars value={average} size={16} />
            <strong>{average.toFixed(1)}</strong>
            <span className="text-[var(--dim)]">
              ({count} {count === 1 ? "avaliação" : "avaliações"})
            </span>
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        Toque numa estrela para dar sua nota de 1 a 5 — é rapidinho e ajuda a melhorar o app.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Nota do app, de 1 a 5 estrelas">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
            onClick={() => {
              setStars(n);
              setSent(false);
              setError("");
            }}
            className="p-1 transition active:scale-90"
          >
            <Star
              size={32}
              className={
                n <= stars
                  ? "fill-[var(--amber)] text-[var(--amber)]"
                  : "text-[var(--border)]"
              }
            />
          </button>
        ))}
        <button
          type="button"
          className={`${primaryBtn} ml-2`}
          disabled={send.isPending || stars === 0}
          onClick={() => {
            setError("");
            if (stars === 0) {
              setError("Toque numa estrela para dar sua nota, de 1 a 5.");
              return;
            }
            send.mutate();
          }}
        >
          {myFeedback ? "Atualizar avaliação" : "Enviar avaliação"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-[var(--danger)]">{error}</p>
      ) : null}
      {sent ? (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
          <Check size={16} aria-hidden /> Avaliação enviada! Obrigado por ajudar o app.
        </p>
      ) : null}
      <button
        type="button"
        className="mt-2 text-sm font-bold text-[var(--accent)] underline"
        onClick={goProfile}
      >
        Ver todas as avaliações e escrever um comentário no Perfil
      </button>
    </section>
  );
}

function ExploreView({
  data,
  onOpenProfile,
  onPropose,
  goPublish,
  goSafety,
  goProfile,
}: {
  data: Bootstrap;
  onOpenProfile: (p: Profile) => void;
  onPropose: (listing: Listing) => void;
  goPublish: () => void;
  goSafety: () => void;
  goProfile: () => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Todas");
  const [typeFilter, setTypeFilter] = useState<"todos" | "oferece" | "precisa" | "salvos">("todos");
  const [stateFilter, setStateFilter] = useState<string>("Todos");
  const [cityFilter, setCityFilter] = useState<string>("Todas");
  const [apoieTab, setApoieTab] = useState<ApoieTab>("destaque");
  // Anúncios salvos: só neste aparelho e nesta conta, sem mudar o banco.
  const [savedIds, setSavedIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("troca_salvos");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === "number") : [];
    } catch {
      return [];
    }
  });
  const toggleSave = (id: number) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("troca_salvos", JSON.stringify(next));
      } catch {
        /* armazenamento indisponível — o botão continua funcionando na tela */
      }
      return next;
    });
  };

  const scrollToApoie = () => {
    document.getElementById("apoie-app")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scrollToListings = () => {
    document.getElementById("lista-anuncios")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pickCategory = (c: string) => {
    setCategory(c);
    setTypeFilter("todos");
    scrollToListings();
  };
  const clearFilters = () => {
    setQuery("");
    setCategory("Todas");
    setTypeFilter("todos");
    setStateFilter("Todos");
    setCityFilter("Todas");
  };

  const profileById = useMemo(
    () => new Map(data.profiles.map((p) => [p.id, p])),
    [data.profiles],
  );
  const myListings = data.listings.filter((l) => l.profileId === data.me.id);
  const blocked = new Set(data.blockedIds);

  // Estados e cidades que realmente têm anúncios, para os filtros mostrarem
  // só o que existe — além de "Brasil inteiro" / "Todas as cidades".
  const availableStates = useMemo(() => {
    const ufs = new Set<string>();
    for (const l of data.listings) {
      if (l.status !== "ativo" || l.profileId === data.me.id) continue;
      const owner = profileById.get(l.profileId);
      if (owner?.state) ufs.add(owner.state);
    }
    return BRAZIL_STATES.filter((s) => ufs.has(s.uf));
  }, [data.listings, data.me.id, profileById]);

  const availableCities = useMemo(() => {
    const cities = new Set<string>();
    for (const l of data.listings) {
      if (l.status !== "ativo" || l.profileId === data.me.id) continue;
      const owner = profileById.get(l.profileId);
      if (!owner?.city) continue;
      if (stateFilter !== "Todos" && owner.state !== stateFilter) continue;
      cities.add(owner.city);
    }
    return [...cities].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [data.listings, data.me.id, profileById, stateFilter]);

  const visible = data.listings.filter((l) => {
    if (l.profileId === data.me.id || l.status !== "ativo") return false;
    if (blocked.has(l.profileId)) return false;
    if (typeFilter === "salvos" && !savedIds.includes(l.id)) return false;
    if (typeFilter !== "todos" && typeFilter !== "salvos" && l.type !== typeFilter) return false;
    if (category !== "Todas" && l.category !== category) return false;
    const owner = profileById.get(l.profileId);
    if (stateFilter !== "Todos" && owner?.state !== stateFilter) return false;
    if (cityFilter !== "Todas" && owner?.city !== cityFilter) return false;
    if (query.trim()) {
      const hay = `${l.title} ${l.description} ${l.category} ${owner?.name ?? ""} ${owner?.neighborhood ?? ""} ${owner?.city ?? ""} ${owner?.state ?? ""} ${owner?.state ? stateName(owner.state) : ""}`.toLowerCase();
      if (!hay.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });
  const combos = visible.filter((l) => matchesMe(l, myListings));
  const rest = visible.filter((l) => !matchesMe(l, myListings));

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]">
        <img
          src={heroUrl}
          alt="Ilustração de pessoas de várias cidades do Brasil trocando serviços: cabelo, unha, carona, reparos e bolo"
          className="h-28 w-full object-cover object-top sm:h-44"
        />
        <div className="p-4 sm:p-5">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--on-accent)]">
            <MapPin size={13} aria-hidden /> Brasil inteiro · troca gratuita, sem dinheiro
          </p>
          <h1 className="mt-3 font-display text-2xl leading-tight font-extrabold sm:text-3xl">
            O que você precisa hoje?
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Pessoas de <strong className="text-[var(--text)]">qualquer cidade e estado do Brasil</strong>{" "}
            trocam aqui: você oferece o que sabe fazer e recebe o que precisa,{" "}
            <strong className="text-[var(--text)]">sem pagar nada pela troca</strong>. Perto de
            você, para encontrar pessoalmente — ou à distância, quando o serviço permitir.
          </p>
          <label className={labelCls} htmlFor="explore-search">
            Buscar no app
          </label>
          <div className="relative mt-1">
            <Search
              size={20}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--dim)]"
            />
            <input
              id="explore-search"
              className={`${inputCls} py-3 pr-11 pl-11 text-base`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite o que você procura: manicure, carona, bolo…"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)] transition active:scale-90"
              >
                <X size={16} aria-hidden />
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            A busca funciona na hora: digite e os anúncios filtram sozinhos.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="explore-state">
                Estado
              </label>
              <select
                id="explore-state"
                className={inputCls}
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setCityFilter("Todas");
                }}
              >
                <option value="Todos">Brasil inteiro — todos os estados</option>
                {availableStates.map((s) => (
                  <option key={s.uf} value={s.uf}>
                    {s.name} ({s.uf})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="explore-city">
                Cidade
              </label>
              <select
                id="explore-city"
                className={inputCls}
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
              >
                <option value="Todas">Todas as cidades</option>
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-sm font-bold">Toque numa categoria para ver só ela:</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Atalhos rápidos por categoria">
              {["Beleza", "Casa e reparos", "Transporte e caronas", "Comida e doces", "Aulas e reforço", "Saúde e cuidados", "Tecnologia", "Pets"].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => pickCategory(c)}
                  className={`min-h-12 rounded-2xl px-3 py-2.5 text-sm font-bold transition active:scale-[0.97] ${
                    category === c
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "bg-[var(--surface-2)] text-[var(--text)] ring-1 ring-[var(--border)]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            {category !== "Todas" ? (
              <button
                type="button"
                className="mt-2 font-bold text-[var(--accent)] underline"
                onClick={() => pickCategory("Todas")}
              >
                Ver todas as categorias
              </button>
            ) : null}
          </div>
          {stateFilter !== "Todos" || cityFilter !== "Todas" ? (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
              <span>
                Mostrando{" "}
                {cityFilter !== "Todas" ? cityFilter : "todas as cidades"}
                {stateFilter !== "Todos"
                  ? ` em ${stateName(stateFilter)} (${stateFilter})`
                  : " do Brasil"}
                .
              </span>
              <button
                type="button"
                className="font-bold text-[var(--accent)] underline"
                onClick={() => {
                  setStateFilter("Todos");
                  setCityFilter("Todas");
                }}
              >
                Ver o Brasil inteiro
              </button>
            </p>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">
              Sem filtro de lugar: você está vendo anúncios de todo o Brasil. Use Estado e
              Cidade acima para ver só quem está perto de você.
            </p>
          )}
        </div>
      </div>

      <AppFeedbackQuick goProfile={goProfile} />

      <button
        type="button"
        onClick={() => {
          setApoieTab("ebooks");
          scrollToApoie();
        }}
        aria-label="Ver os e-books à venda — R$ 9,90 cada"
        className="flex w-full items-center gap-3 rounded-2xl bg-[var(--amber-soft)] p-3.5 text-left ring-1 ring-[var(--amber)] transition active:scale-[0.99]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--amber)] text-[var(--on-accent)]">
          <BookOpen size={19} aria-hidden />
        </span>
        <span className="flex-1 text-sm leading-snug">
          <strong className="block text-base">E-books à venda — R$ 9,90 cada</strong>
          Guias práticos para ganhar com o que você já sabe fazer. Toque para ver os 4 títulos.
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0" />
      </button>

      <button
        type="button"
        onClick={goSafety}
        className="flex w-full items-center gap-3 rounded-2xl bg-[var(--accent)] p-3.5 text-left text-[var(--on-accent)]"
      >
        <ShieldCheck size={24} aria-hidden className="shrink-0" />
        <span className="flex-1 text-sm leading-snug">
          <strong className="block text-base">Troque com segurança</strong>
          Converse só pelo app, encontre em local público e confira as avaliações.
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0" />
      </button>

      {myListings.filter((l) => l.status === "ativo").length === 0 ? (
        <div className="rounded-3xl bg-[var(--coral-soft)] p-4">
          <p className="flex items-center gap-2 font-display text-base font-bold">
            <HandHeart size={18} aria-hidden className="text-[var(--coral)]" /> Comece pelo seu
            primeiro anúncio
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            Poste o que você sabe fazer (ex.: cabeleireira) e o que você precisa (ex.: manicure).
            Aí o app mostra quem <strong>combina com você</strong>.
          </p>
          <button type="button" className={`${primaryBtn} mt-3`} onClick={goPublish}>
            <PlusCircle size={17} aria-hidden /> Publicar anúncio
          </button>
        </div>
      ) : null}

      <p className="mt-2 text-sm font-bold">Filtrar — toque e muda na hora:</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
        {(
          [
            ["todos", "Tudo"],
            ["oferece", "Quem oferece"],
            ["precisa", "Quem precisa"],
            ["salvos", `Salvos (${savedIds.length})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={typeFilter === value}
            onClick={() => setTypeFilter(value)}
            className={`min-h-11 rounded-full px-4 py-2.5 text-base font-semibold transition active:scale-[0.97] ${
              typeFilter === value
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] ring-1 ring-[var(--border)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
        {["Todas", ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`min-h-11 rounded-full px-3.5 py-2.5 text-sm font-semibold transition active:scale-[0.97] ${
              category === c
                ? "bg-[var(--text)] text-[var(--bg)]"
                : "bg-[var(--surface-2)] text-[var(--text)]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {combos.length > 0 ? (
        <section aria-label="Combina com você">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <HeartHandshake size={21} aria-hidden className="text-[var(--coral)]" /> Combina com
            você
          </h2>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            Pessoas cuja oferta ou necessidade cruza com os seus anúncios.
          </p>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {combos.map((l) => {
              const owner = profileById.get(l.profileId);
              if (!owner) return null;
              return (
                <ListingCard
                  key={l.id}
                  listing={l}
                  profile={owner}
                  highlight
                  saved={savedIds.includes(l.id)}
                  onToggleSave={() => toggleSave(l.id)}
                  onOpenProfile={onOpenProfile}
                  onPropose={onPropose}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      <section id="lista-anuncios" aria-label="Anúncios da comunidade" className="scroll-mt-4">
        <h2 className="font-display text-xl font-bold">
          {combos.length > 0
            ? "Mais anúncios no Brasil"
            : stateFilter !== "Todos" || cityFilter !== "Todas"
              ? "Anúncios neste lugar"
              : "Anúncios em todo o Brasil"}
        </h2>
        <p className="mt-0.5 text-sm text-[var(--dim)]">
          {visible.length > 0
            ? `${visible.length} ${visible.length === 1 ? "anúncio ativo" : "anúncios ativos"}${
                stateFilter === "Todos" && cityFilter === "Todas"
                  ? " de norte a sul do país. Filtre por estado e cidade para ver quem está perto de você."
                  : " neste lugar, pelo filtro que você escolheu acima."
              }`
            : "Nenhum anúncio com esse filtro agora — limpe o filtro ou publique o que você precisa."}
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {rest.map((l) => {
            const owner = profileById.get(l.profileId);
            if (!owner) return null;
            return (
              <ListingCard
                key={l.id}
                listing={l}
                profile={owner}
                highlight={false}
                saved={savedIds.includes(l.id)}
                onToggleSave={() => toggleSave(l.id)}
                onOpenProfile={onOpenProfile}
                onPropose={onPropose}
              />
            );
          })}
        </div>
        {visible.length === 0 ? (
          <div className="rounded-3xl bg-[var(--surface)] p-6 text-center ring-1 ring-[var(--border)]">
            <p className="font-display text-lg font-bold">Nada por aqui com esse filtro</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Tente outra palavra, categoria, cidade ou estado — ou limpe o filtro para ver o
              Brasil inteiro. Você também pode publicar o que precisa para a comunidade
              encontrar você.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                className={ghostBtn}
                onClick={clearFilters}
              >
                Ver o Brasil inteiro
              </button>
              <button type="button" className={primaryBtn} onClick={goPublish}>
                <PlusCircle size={17} aria-hidden /> Publicar o que eu preciso
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <ApoieAppSection me={data.me} tab={apoieTab} onTabChange={setApoieTab} />
      <AdSlot slotId="explorar" />
    </div>
  );
}

function PublishView({ data, onPublished }: { data: Bootstrap; onPublished: () => void }) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<"oferece" | "precisa">("oferece");
  const [category, setCategory] = useState(CATEGORIES[0] ?? "Beleza");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [wantDestaque, setWantDestaque] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const create = useMutation({
    mutationFn: async () =>
      await api.createListing({
        type,
        category,
        title: title.trim(),
        description: description.trim(),
        destaqueInterest: wantDestaque,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      setDone(true);
      setTitle("");
      setDescription("");
      setWantDestaque(false);
      onPublished();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível publicar."),
  });

  const submit = () => {
    setError("");
    if (title.trim().length < 3) {
      setError("Dê um título claro ao anúncio (ex.: “Manicure completa” ou “Carona para o Centro”).");
      return;
    }
    create.mutate();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Publicar anúncio — grátis</h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Poste o que você sabe fazer e o que você precisa, de qualquer cidade e estado do
          Brasil. Publicar e trocar é sempre gratuito. Quanto mais claro o título, mais fácil o
          app encontrar quem combina com você — perto de você ou online, quando der.
        </p>
      </div>

      {done ? (
        <p className="flex items-center gap-2 rounded-2xl bg-[var(--surface-2)] p-3 text-sm font-semibold text-[var(--accent)]">
          <Check size={17} aria-hidden /> Anúncio publicado! Ele já aparece no Explorar e em “Meu
          perfil”.
        </p>
      ) : null}

      <div className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo do anúncio">
          {(
            [
              ["oferece", "Eu ofereço", "Uma habilidade ou serviço meu"],
              ["precisa", "Eu preciso", "Algo que procuro em troca"],
            ] as const
          ).map(([value, label, hint]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={type === value}
              onClick={() => setType(value)}
              className={`rounded-2xl p-3.5 text-left ring-2 ${
                type === value
                  ? "bg-[var(--surface-2)] ring-[var(--accent)]"
                  : "bg-[var(--surface)] ring-[var(--border)]"
              }`}
            >
              <span className="block font-display text-base font-bold">{label}</span>
              <span className="mt-0.5 block text-xs text-[var(--dim)]">{hint}</span>
            </button>
          ))}
        </div>

        <div className="mt-4">
          <label className={labelCls} htmlFor="pub-title">
            Título do anúncio
          </label>
          <input
            id="pub-title"
            className={inputCls}
            {...FIELDS.createListing.title}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === "oferece" ? "Ex.: Corte, escova e hidratação" : "Ex.: Manicure aos sábados"
            }
          />
        </div>
        <div className="mt-4">
          <label className={labelCls} htmlFor="pub-category">
            Categoria
          </label>
          <select
            id="pub-category"
            className={inputCls}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4">
          <label className={labelCls} htmlFor="pub-desc">
            Detalhes
          </label>
          <textarea
            id="pub-desc"
            className={inputCls}
            rows={4}
            {...FIELDS.createListing.description}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Conte como funciona: onde você atende (bairro), dias e horários, o que está incluído. Não coloque telefone nem endereço aqui — a conversa é dentro do app."
          />
        </div>
        <div className="mt-4 rounded-2xl bg-[var(--amber-soft)] p-3.5">
          <label className="flex items-start gap-3 text-sm leading-relaxed" htmlFor="pub-destaque">
            <input
              id="pub-destaque"
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0"
              checked={wantDestaque}
              onChange={(e) => setWantDestaque(e.target.checked)}
            />
            <span>
              <span className="flex flex-wrap items-center gap-2 font-bold">
                <Sparkles size={16} aria-hidden className="text-[var(--amber)]" />
                Quero Destaque neste anúncio — R$ 9,90 por mês
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--amber)]">Ativo · Pix</span>
              </span>
              <span className="mt-1 block text-[var(--dim)]">
                Opcional: com Destaque, este anúncio aparece primeiro nas buscas e ganha o selo
                de Destaque. Sem Destaque, publicar continua grátis do mesmo jeito. Marcar aqui
                registra sua solicitação — para ativar, pague R$ 9,90 por Pix (QR Code e Pix Copia
                e Cola no cartão de Destaque, no Explorar e no Perfil) e envie o
                comprovante.
              </span>
            </span>
          </label>
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          className={`${primaryBtn} mt-5 w-full`}
          disabled={create.isPending}
          onClick={submit}
        >
          <PlusCircle size={17} aria-hidden /> Publicar anúncio
        </button>
        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--dim)]">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
          Seu anúncio mostra só seu nome, bairro, cidade e estado. Telefone e endereço nunca aparecem.
        </p>
      </div>

      <DestaqueInfo me={data.me} />
    </div>
  );
}

function TradesView({
  data,
  openId,
  setOpenId,
  onOpenProfile,
  onReport,
  onBlock,
  onEmergency,
}: {
  data: Bootstrap;
  openId: number | null;
  setOpenId: (id: number | null) => void;
  onOpenProfile: (p: Profile) => void;
  onReport: (p: Profile, proposalId: number | null) => void;
  onBlock: (p: Profile) => void;
  onEmergency: () => void;
}) {
  const profileById = useMemo(
    () => new Map(data.profiles.map((p) => [p.id, p])),
    [data.profiles],
  );
  const me = data.me;

  const open = data.proposals.find((p) => p.id === openId) ?? null;
  if (open) {
    const other = profileById.get(
      open.fromProfileId === me.id ? open.toProfileId : open.fromProfileId,
    );
    if (other) {
      return (
        <ProposalDetail
          proposal={open}
          me={me}
          other={other}
          messages={data.messages.filter((m) => m.proposalId === open.id)}
          myReview={data.reviews.find(
            (r) => r.proposalId === open.id && r.reviewerProfileId === me.id,
          )}
          onBack={() => setOpenId(null)}
          onOpenProfile={onOpenProfile}
          onReport={onReport}
          onBlock={onBlock}
          onEmergency={onEmergency}
        />
      );
    }
  }

  const groups: Array<{ key: string; title: string; items: Proposal[] }> = [
    {
      key: "pendentes",
      title: "Precisam da sua resposta",
      items: data.proposals.filter((p) => p.status === "pendente" && p.toProfileId === me.id),
    },
    {
      key: "aguardando",
      title: "Aguardando resposta delas",
      items: data.proposals.filter((p) => p.status === "pendente" && p.fromProfileId === me.id),
    },
    {
      key: "combinadas",
      title: "Trocas combinadas",
      items: data.proposals.filter((p) => p.status === "aceita"),
    },
    {
      key: "historico",
      title: "Histórico",
      items: data.proposals.filter(
        (p) => p.status === "concluida" || p.status === "recusada" || p.status === "cancelada",
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Minhas trocas</h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Propostas, conversas e avaliações — tudo dentro do app, sem expor seus dados.
        </p>
      </div>
      {data.proposals.length === 0 ? (
        <div className="rounded-3xl bg-[var(--surface)] p-6 text-center ring-1 ring-[var(--border)]">
          <ArrowLeftRight size={30} aria-hidden className="mx-auto text-[var(--accent)]" />
          <p className="mt-2 font-display text-lg font-bold">Nenhuma troca por aqui ainda</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Vá ao Explorar, encontre alguém que combine com você e proponha a primeira troca.
          </p>
        </div>
      ) : (
        groups.map((g) =>
          g.items.length === 0 ? null : (
            <section key={g.key} aria-label={g.title}>
              <h2 className="font-display text-lg font-bold">{g.title}</h2>
              <div className="mt-2 space-y-2">
                {g.items.map((p) => {
                  const other = profileById.get(
                    p.fromProfileId === me.id ? p.toProfileId : p.fromProfileId,
                  );
                  if (!other) return null;
                  const lastMsg = [...data.messages]
                    .filter((m) => m.proposalId === p.id)
                    .pop();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setOpenId(p.id)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface)] p-3.5 text-left shadow-sm ring-1 ring-[var(--border)]"
                    >
                      <Avatar profile={other} size={46} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm">{other.name}</strong>
                          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold">
                            {STATUS_LABEL[p.status]}
                          </span>
                          {other.isDemo ? <DemoTag /> : null}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-[var(--dim)]">
                          {p.offerText} ⇄ {p.wantText}
                        </span>
                        {lastMsg ? (
                          <span className="block truncate text-xs text-[var(--dim)]">
                            {lastMsg.senderProfileId === me.id ? "Você: " : ""}
                            {lastMsg.body}
                          </span>
                        ) : null}
                      </span>
                      <ChevronRight size={18} aria-hidden className="shrink-0 text-[var(--dim)]" />
                    </button>
                  );
                })}
              </div>
            </section>
          ),
        )
      )}
    </div>
  );
}

const REPORT_STATUS_LABEL: Record<Report["status"], string> = {
  recebida: "Recebida",
  em_analise: "Em análise",
  resolvida: "Resolvida",
};

function SafetyView({ data }: { data: Bootstrap }) {
  const queryClient = useQueryClient();
  const profileById = useMemo(
    () => new Map(data.profiles.map((p) => [p.id, p])),
    [data.profiles],
  );
  const blockedProfiles = data.profiles.filter((p) => data.blockedIds.includes(p.id));

  const updateReport = useMutation({
    mutationFn: async (args: { id: number; status: Report["status"]; note: string }) =>
      await api.updateReportStatus({
        id: args.id,
        status: args.status,
        moderatorNote: args.note,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });
  const unblock = useMutation({
    mutationFn: async (id: number) => await api.unblockProfile({ profileId: id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });

  const tips: Array<{ icon: ReactNode; title: string; text: string }> = [
    {
      icon: <MessageCircle size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Converse só dentro do app",
      text: "Telefone, endereço e redes sociais não aparecem no perfil de ninguém. Se a pessoa insistir em sair do app logo no começo, desconfie e denuncie.",
    },
    {
      icon: <MapPin size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Primeiro encontro: local público e movimentado",
      text: "Praça, shopping, salão, portaria do prédio com movimento. Evite ir à casa de um desconhecido ou receber em casa no primeiro encontro.",
    },
    {
      icon: <Bell size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Avise uma pessoa de confiança",
      text: "Em cada troca combinada há um botão para copiar os detalhes (com quem, onde e quando) e enviar para alguém de confiança. Cadastre o nome dela no seu perfil.",
    },
    {
      icon: <BadgeCheck size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Confira selo e avaliações",
      text: "O selo “Verificação básica” confirma nome, cidade, estado, bairro e foto dentro do app — não é verificação de documento oficial. A confiança de verdade vem das avaliações e do histórico de trocas concluídas no perfil.",
    },
    {
      icon: <Car size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Caronas pedem cuidado extra",
      text: "Confira placa e modelo do carro antes de entrar, compartilhe sua localização durante o trajeto, combine ponto de subida e descida em local movimentado e confie no seu desconforto: pode cancelar a qualquer momento.",
    },
    {
      icon: <Flag size={20} aria-hidden className="text-[var(--accent)]" />,
      title: "Denuncie e bloqueie sem medo",
      text: "Pediu dinheiro, insistiu depois da recusa, faltou ao encontro? Denuncie pelo perfil ou pela conversa. Bloquear faz os anúncios da pessoa sumirem da sua busca e fecha a conversa na hora.",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          <ShieldCheck size={26} aria-hidden className="text-[var(--accent)]" /> Segurança
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Trocar com desconhecidos pede cuidado — em qualquer cidade e estado do Brasil. Estas
          regras valem para todas as trocas do app, e o checklist de segurança aparece antes de
          você propor ou aceitar qualquer troca. Para trocas à distância (aulas, ajuda online),
          mantenha a conversa aqui dentro do app do mesmo jeito.
        </p>
      </div>

      <section
        aria-label="Emergência: números oficiais"
        className="rounded-3xl bg-[var(--danger-soft)] p-4 ring-1 ring-[var(--danger)]"
      >
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Siren size={21} aria-hidden className="text-[#c0271b]" /> Emergência: ligue direto
          para a autoridade
        </h2>
        <p className="mt-1 text-sm leading-relaxed">
          Se algo der errado durante uma troca — ameaça, assédio, alguém se machucou — não
          espere a moderação do app: ligue na hora. Tocar em um número abre o discador do seu
          celular já com ele preenchido.
        </p>
        <a
          href="tel:190"
          className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c0271b] px-4 py-3 font-display text-lg font-extrabold text-white"
        >
          <Phone size={20} aria-hidden /> Ligar 190 — Polícia Militar
        </a>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {EMERGENCY_CONTACTS.map((c) => (
            <a
              key={c.number}
              href={`tel:${c.number}`}
              className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3"
            >
              <span className="font-display text-lg font-extrabold">{c.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{c.label}</span>
                <span className="block text-xs text-[var(--dim)]">{c.desc}</span>
              </span>
              <Phone size={16} aria-hidden className="shrink-0 text-[var(--accent)]" />
            </a>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          O botão vermelho “Emergência” fica visível em todas as telas do app, no canto da
          tela, para você não precisar procurar na hora do aperto. Ele também monta um aviso
          pronto — com os detalhes da troca aberta e sua localização, se você permitir — para
          enviar à sua pessoa de confiança.
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {tips.map((t) => (
          <div
            key={t.title}
            className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]"
          >
            <p className="flex items-center gap-2 font-display text-base font-bold">
              {t.icon} {t.title}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{t.text}</p>
          </div>
        ))}
      </div>

      <section aria-label="Moderação de denúncias" className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <h2 className="font-display text-lg font-bold">Moderação de denúncias</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Denúncias feitas no app caem aqui. Acompanhe o andamento e registre o que foi feito em
          cada caso.
        </p>
        <div className="mt-3 space-y-3">
          {data.reports.length === 0 ? (
            <p className="rounded-xl bg-[var(--surface-2)] p-3 text-sm text-[var(--dim)]">
              Nenhuma denúncia registrada. Quando alguém denunciar um perfil ou uma conversa, ela
              aparece aqui.
            </p>
          ) : (
            data.reports.map((r) => {
              const target = profileById.get(r.targetProfileId);
              const reporter = profileById.get(r.reporterProfileId);
              return (
                <ReportRow
                  key={r.id}
                  report={r}
                  targetName={target?.name ?? "Perfil removido"}
                  reporterName={reporter?.name ?? "Alguém"}
                  isMine={r.reporterProfileId === data.me.id}
                  pending={updateReport.isPending}
                  onSave={(status, note) => updateReport.mutate({ id: r.id, status, note })}
                />
              );
            })
          )}
        </div>
      </section>

      <section aria-label="Pessoas bloqueadas" className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <h2 className="font-display text-lg font-bold">Pessoas que você bloqueou</h2>
        {blockedProfiles.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--dim)]">
            Ninguém bloqueado. O botão de bloquear fica no perfil da pessoa e dentro da conversa.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {blockedProfiles.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-3">
                <Avatar profile={p} size={38} />
                <span className="flex-1 text-sm font-semibold">{p.name}</span>
                <button
                  type="button"
                  className={ghostBtn}
                  disabled={unblock.isPending}
                  onClick={() => unblock.mutate(p.id)}
                >
                  Desbloquear
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ApoieAppSection me={data.me} />
      <AdSlot slotId="seguranca" />
    </div>
  );
}

function ReportRow({
  report,
  targetName,
  reporterName,
  isMine,
  pending,
  onSave,
}: {
  report: Report;
  targetName: string;
  reporterName: string;
  isMine: boolean;
  pending: boolean;
  onSave: (status: Report["status"], note: string) => void;
}) {
  const [status, setStatus] = useState<Report["status"]>(report.status);
  const [note, setNote] = useState(report.moderatorNote);
  useEffect(() => {
    setStatus(report.status);
    setNote(report.moderatorNote);
  }, [report.status, report.moderatorNote]);

  return (
    <div className="rounded-2xl bg-[var(--surface-2)] p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-sm">{report.reason}</strong>
        <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold">
          {REPORT_STATUS_LABEL[report.status]}
        </span>
        <span className="text-xs text-[var(--dim)]">{formatWhen(report.createdAt)}</span>
      </div>
      <p className="mt-1 text-sm">
        Contra <strong>{targetName}</strong> · denúncia de {isMine ? "você" : reporterName}
      </p>
      {report.details ? (
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">“{report.details}”</p>
      ) : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="sr-only" htmlFor={`report-status-${report.id}`}>
          Andamento da denúncia
        </label>
        <select
          id={`report-status-${report.id}`}
          className={inputCls}
          value={status}
          onChange={(e) => setStatus(e.target.value as Report["status"])}
        >
          <option value="recebida">Recebida</option>
          <option value="em_analise">Em análise</option>
          <option value="resolvida">Resolvida</option>
        </select>
        <label className="sr-only" htmlFor={`report-note-${report.id}`}>
          Nota da moderação
        </label>
        <input
          id={`report-note-${report.id}`}
          className={inputCls}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota da moderação (ex.: perfil avisado)"
        />
        <button
          type="button"
          className={primaryBtn}
          disabled={pending || (status === report.status && note === report.moderatorNote)}
          onClick={() => onSave(status, note)}
        >
          Salvar
        </button>
      </div>
    </div>
  );
}

function ProfileView({
  data,
  onOpenProposal,
}: {
  data: Bootstrap;
  onOpenProposal: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const me = data.me;
  const [name, setName] = useState(me.name);
  const [city, setCity] = useState(me.city);
  const [state, setState] = useState(me.state || "MG");
  const [neighborhood, setNeighborhood] = useState(me.neighborhood);
  const [bio, setBio] = useState(me.bio);
  const [trusted, setTrusted] = useState(me.trustedContactName);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(me.name);
    setCity(me.city);
    setState(me.state || "MG");
    setNeighborhood(me.neighborhood);
    setBio(me.bio);
    setTrusted(me.trustedContactName);
  }, [me.id, me.name, me.city, me.state, me.neighborhood, me.bio, me.trustedContactName]);

  const myListings = data.listings.filter((l) => l.profileId === me.id);
  const myReviews = data.reviews.filter((r) => r.targetProfileId === me.id);
  const profileById = useMemo(
    () => new Map(data.profiles.map((p) => [p.id, p])),
    [data.profiles],
  );
  const completed = data.proposals.filter((p) => p.status === "concluida");

  const checks = [
    { label: "Nome preenchido", ok: name.trim().length > 0 },
    { label: "Cidade preenchida", ok: city.trim().length > 0 },
    { label: "Estado selecionado", ok: state.trim().length > 0 },
    { label: "Bairro preenchido", ok: neighborhood.trim().length > 0 },
    { label: "Foto de perfil enviada", ok: Boolean(me.photoUrl) },
  ];

  const save = useMutation({
    mutationFn: async () =>
      await api.updateMyProfile({
        name: name.trim(),
        city: city.trim(),
        state: state.trim(),
        neighborhood: neighborhood.trim(),
        bio: bio.trim(),
        trustedContactName: trusted.trim(),
      }),
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar."),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return await api.uploadMyPhoto({ dataBase64, mimeType });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
    onError: (e) =>
      setPhotoError(e instanceof Error ? e.message : "Não foi possível enviar a foto."),
  });

  const setStatus = useMutation({
    mutationFn: async (args: { id: number; status: Listing["status"] }) =>
      await api.setListingStatus(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });

  const setListingDestaque = useMutation({
    mutationFn: async (args: { id: number; interested: boolean }) =>
      await api.setListingDestaqueInterest(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm ring-1 ring-[var(--border)]">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <Avatar profile={me} size={76} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Trocar foto do perfil"
              className="absolute -right-1 -bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] ring-2 ring-[var(--surface)]"
            >
              <Camera size={16} aria-hidden />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              aria-label="Enviar foto do perfil"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setPhotoError("");
                  upload.mutate(f);
                }
                e.target.value = "";
              }}
            />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-tight font-extrabold">{me.name}</h1>
            <p className="flex items-center gap-1 text-sm text-[var(--dim)]">
              <MapPin size={14} aria-hidden /> {formatLocation(me)}
            </p>
            <div className="mt-1">
              <RatingLine profile={me} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {me.basicVerified ? <VerifiedBadge /> : null}
            </div>
          </div>
        </div>
        {photoError ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
            {photoError}
          </p>
        ) : null}

        <div className="mt-4 rounded-2xl bg-[var(--surface-2)] p-3.5">
          <p className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck size={16} aria-hidden className="text-[var(--accent)]" />
            {me.basicVerified
              ? "Seu perfil tem a verificação básica"
              : "Complete a verificação básica do seu perfil"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2 text-sm">
                {c.ok ? (
                  <Check size={15} aria-hidden className="text-[var(--accent)]" />
                ) : (
                  <Clock size={15} aria-hidden className="text-[var(--dim)]" />
                )}
                <span className={c.ok ? "" : "text-[var(--dim)]"}>{c.label}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
            A verificação básica confirma seus dados dentro do aplicativo — ela não é
            verificação de documento oficial. Quem vê seu perfil enxerga o selo junto das suas
            avaliações da comunidade.
          </p>
        </div>

        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            setSaved(false);
            if (!name.trim()) {
              setError("Escreva seu nome.");
              return;
            }
            save.mutate();
          }}
        >
          <div>
            <label className={labelCls} htmlFor="me-name">
              Nome (como aparece para a comunidade)
            </label>
            <input
              id="me-name"
              className={inputCls}
              {...FIELDS.updateMyProfile.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="me-neighborhood">
              Bairro
            </label>
            <input
              id="me-neighborhood"
              className={inputCls}
              {...FIELDS.updateMyProfile.neighborhood}
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="Ex.: Riacho das Pedras, Moema, Tijuca…"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="me-city">
                Cidade — qualquer cidade do Brasil
              </label>
              <input
                id="me-city"
                className={inputCls}
                {...FIELDS.updateMyProfile.city}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: Contagem, São Paulo, Salvador…"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-state">
                Estado (UF)
              </label>
              <select
                id="me-state"
                className={inputCls}
                value={state}
                onChange={(e) => setState(e.target.value)}
              >
                <option value="">Selecione o estado…</option>
                {BRAZIL_STATES.map((s) => (
                  <option key={s.uf} value={s.uf}>
                    {s.name} ({s.uf})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--dim)]">
                O app é nacional: pessoas de todos os estados podem se encontrar e trocar.
                Seu estado ajuda quem busca por perto a te encontrar no filtro.
              </p>
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="me-bio">
              Apresentação
            </label>
            <textarea
              id="me-bio"
              className={inputCls}
              rows={3}
              {...FIELDS.updateMyProfile.bio}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Conte quem você é e o que sabe fazer. Sem telefone nem endereço, por segurança."
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="me-trusted">
              Pessoa de confiança (quem recebe os detalhes das suas trocas)
            </label>
            <input
              id="me-trusted"
              className={inputCls}
              {...FIELDS.updateMyProfile.trustedContactName}
              value={trusted}
              onChange={(e) => setTrusted(e.target.value)}
              placeholder="Ex.: minha irmã Carla"
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm font-semibold text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
              <Check size={16} aria-hidden /> Perfil salvo!
            </p>
          ) : null}
          <button type="submit" className={`${primaryBtn} w-full`} disabled={save.isPending}>
            Salvar perfil
          </button>
        </form>
      </div>

      <ApoieAppSection me={me} />

      <section aria-label="Meus anúncios">
        <h2 className="font-display text-xl font-bold">Meus anúncios</h2>
        <div className="mt-3 space-y-2">
          {myListings.length === 0 ? (
            <p className="rounded-2xl bg-[var(--surface)] p-4 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
              Você ainda não publicou nada. Use a aba Publicar para anunciar o que oferece e o
              que precisa.
            </p>
          ) : (
            myListings.map((l) => (
              <div
                key={l.id}
                className="rounded-2xl bg-[var(--surface)] p-3.5 ring-1 ring-[var(--border)]"
              >
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      <span className={l.type === "oferece" ? "text-[var(--accent)]" : "text-[var(--coral)]"}>
                        {l.type === "oferece" ? "Ofereço: " : "Preciso: "}
                      </span>
                      {l.title}
                    </p>
                    <p className="text-xs text-[var(--dim)]">
                      {l.category} ·{" "}
                      {l.status === "ativo"
                        ? "visível no Explorar"
                        : l.status === "pausado"
                          ? "pausado"
                          : "encerrado"}
                    </p>
                  </div>
                  {l.status === "ativo" ? (
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: l.id, status: "pausado" })}
                    >
                      Pausar
                    </button>
                  ) : l.status === "pausado" ? (
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: l.id, status: "ativo" })}
                    >
                      Reativar
                    </button>
                  ) : null}
                  {l.status !== "encerrado" ? (
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-sm font-semibold text-[var(--danger)]"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: l.id, status: "encerrado" })}
                    >
                      Encerrar
                    </button>
                  ) : null}
                </div>
                {l.status !== "encerrado" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <Sparkles size={14} aria-hidden className="text-[var(--amber)]" />
                      Destaque — R$ 9,90/mês
                    </span>
                    <span className="rounded-full bg-[var(--amber-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--amber)]">
                      Ativo · Pix
                    </span>
                    {l.destaqueInterest ? (
                      <>
                        <span className="text-xs font-semibold text-[var(--accent)]">Destaque solicitado neste anúncio — pague R$ 9,90 por Pix no cartão de Destaque desta aba e envie o comprovante</span>
                        <DestaqueBadge />
                        <button
                          type="button"
                          className={`${ghostBtn} ml-auto`}
                          disabled={setListingDestaque.isPending}
                          onClick={() => setListingDestaque.mutate({ id: l.id, interested: false })}
                        >
                          Cancelar solicitação
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-xs text-[var(--dim)]">Apareça primeiro nas buscas com o selo de Destaque. Pagamento por Pix de R$ 9,90/mês — QR Code e Pix Copia e Cola no cartão de Destaque desta aba. Opcional — sem ele, o anúncio continua grátis.</span>
                        <button
                          type="button"
                          className={`${ghostBtn} ml-auto`}
                          disabled={setListingDestaque.isPending}
                          onClick={() => setListingDestaque.mutate({ id: l.id, interested: true })}
                          aria-label={`Solicitar Destaque por R$ 9,90 por mês, pago por Pix, para o anúncio ${l.title}`}
                        >
                          <Sparkles size={15} aria-hidden /> Quero destaque neste anúncio
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>

      <section aria-label="Histórico de trocas concluídas">
        <h2 className="font-display text-xl font-bold">
          Histórico de trocas concluídas ({completed.length})
        </h2>
        <div className="mt-3 space-y-2">
          {completed.length === 0 ? (
            <p className="rounded-2xl bg-[var(--surface)] p-4 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
              Quando uma troca for concluída, ela entra aqui e conta para a confiança do seu
              perfil.
            </p>
          ) : (
            completed.map((p) => {
              const other = profileById.get(
                p.fromProfileId === me.id ? p.toProfileId : p.fromProfileId,
              );
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProposal(p.id)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface)] p-3.5 text-left ring-1 ring-[var(--border)]"
                >
                  {other ? <Avatar profile={other} size={40} /> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {p.offerText} ⇄ {p.wantText}
                    </span>
                    <span className="text-xs text-[var(--dim)]">
                      com {other?.name ?? "—"} · {formatWhen(p.updatedAt)}
                    </span>
                  </span>
                  <ChevronRight size={17} aria-hidden className="text-[var(--dim)]" />
                </button>
              );
            })
          )}
        </div>
      </section>

      <section aria-label="Avaliações que recebi">
        <h2 className="font-display text-xl font-bold">
          Avaliações que recebi ({myReviews.length})
        </h2>
        <div className="mt-3 space-y-2">
          {myReviews.length === 0 ? (
            <p className="rounded-2xl bg-[var(--surface)] p-4 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
              Suas avaliações aparecem aqui depois das trocas concluídas — e ficam visíveis no seu
              perfil para a comunidade.
            </p>
          ) : (
            myReviews.map((r) => (
              <div key={r.id} className="rounded-2xl bg-[var(--surface)] p-3.5 ring-1 ring-[var(--border)]">
                <div className="flex items-center justify-between">
                  <Stars value={r.stars} />
                  <span className="text-xs text-[var(--dim)]">{formatWhen(r.createdAt)}</span>
                </div>
                {r.comment ? <p className="mt-1 text-sm">{r.comment}</p> : null}
                <p className="mt-1 text-xs text-[var(--dim)]">
                  de {profileById.get(r.reviewerProfileId)?.name ?? "alguém da comunidade"}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      <AppFeedbackSection />

      <section aria-label="Conta">
        <button
          type="button"
          className="w-full rounded-2xl bg-[var(--surface)] p-3.5 text-left text-sm font-semibold text-[var(--danger)] ring-1 ring-[var(--border)]"
          onClick={() => {
            clearToken();
            window.location.reload();
          }}
        >
          Sair da conta
        </button>
      </section>
    </div>
  );
}

type Tab = "explorar" | "publicar" | "trocas" | "seguranca" | "perfil";

export function App() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("explorar");
  const [profileSheet, setProfileSheet] = useState<Profile | null>(null);
  const [proposeTarget, setProposeTarget] = useState<{
    profile: Profile;
    listing: Listing | null;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    profile: Profile;
    proposalId: number | null;
  } | null>(null);
  const [openProposalId, setOpenProposalId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const [token, setToken] = useState<string | null>(() => getToken());
  const boot = useQuery({
    queryKey: ["bootstrap"],
    queryFn: () => api.getBootstrap({}),
    enabled: Boolean(token),
    retry: false,
  });

  const seed = useMutation({
    mutationFn: async () => await api.seedDemo({}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });
  const seededRef = useRef(false);
  useEffect(() => {
    if (boot.data && !seededRef.current) {
      seededRef.current = true;
      // seedDemo é incremental: cria os exemplos que faltam (inclusive os de
      // outros estados, para mostrar a cobertura nacional) sem duplicar.
      seed.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot.data]);

  const block = useMutation({
    mutationFn: async (id: number) => await api.blockProfile({ profileId: id }),
    onSuccess: (_d, id) => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      setProfileSheet(null);
      const p = boot.data?.profiles.find((x) => x.id === id);
      setNotice(
        p
          ? `${p.name} foi bloqueada(o). Os anúncios dela(e) somem da sua busca e a conversa fecha. Você pode desbloquear na aba Segurança.`
          : "Pessoa bloqueada.",
      );
    },
  });
  const unblock = useMutation({
    mutationFn: async (id: number) => await api.unblockProfile({ profileId: id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
  });

  const openPropose = (listing: Listing) => {
    const owner = boot.data?.profiles.find((p) => p.id === listing.profileId);
    if (!owner) return;
    setProfileSheet(null);
    setProposeTarget({ profile: owner, listing });
  };

  const tabs: Array<{ key: Tab; label: string; icon: ReactNode }> = [
    { key: "explorar", label: "Explorar", icon: <Home size={21} aria-hidden /> },
    { key: "publicar", label: "Publicar", icon: <PlusCircle size={21} aria-hidden /> },
    { key: "trocas", label: "Trocas", icon: <ArrowLeftRight size={21} aria-hidden /> },
    { key: "seguranca", label: "Segurança", icon: <ShieldCheck size={21} aria-hidden /> },
    { key: "perfil", label: "Perfil", icon: <UserRound size={21} aria-hidden /> },
  ];
  const pendingCount =
    boot.data?.proposals.filter(
      (p) => p.status === "pendente" && p.toProfileId === boot.data.me.id,
    ).length ?? 0;

  // Detalhes da troca aberta entram no aviso de emergência para a pessoa de
  // confiança saber com quem, onde e quando é o encontro.
  const emergencyContext = useMemo(() => {
    if (!boot.data || openProposalId == null) return "";
    const p = boot.data.proposals.find((x) => x.id === openProposalId);
    if (!p) return "";
    const iAmProposer = p.fromProfileId === boot.data.me.id;
    const other = boot.data.profiles.find(
      (x) => x.id === (iAmProposer ? p.toProfileId : p.fromProfileId),
    );
    if (!other) return "";
    return [
      `Troca com ${other.name} (${formatLocation(other)}).`,
      `Eu ofereço: ${iAmProposer ? p.offerText : p.wantText}.`,
      `Recebo em troca: ${iAmProposer ? p.wantText : p.offerText}.`,
      p.meetPlace ? `Local combinado: ${p.meetPlace}.` : null,
      p.meetWhen ? `Quando: ${p.meetWhen}.` : null,
    ]
      .filter(Boolean)
      .join(" ");
  }, [boot.data, openProposalId]);

  if (!token) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
        <AuthScreen
          onAuth={() => {
            setToken(getToken());
            queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-40">
        {boot.isPending ? (
          <div className="py-16 text-center">
            <p className="font-display text-xl font-bold">Carregando a comunidade…</p>
            <p className="mt-1 text-sm text-[var(--dim)]">Só um instante.</p>
          </div>
        ) : boot.error ? (
          <div className="py-16 text-center">
            <p className="font-display text-xl font-bold">Não foi possível carregar</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Confira a conexão e tente de novo.
            </p>
            <button
              type="button"
              className={`${primaryBtn} mt-4`}
              onClick={() => boot.refetch()}
            >
              Tentar de novo
            </button>
          </div>
        ) : boot.data ? (
          <>
            {tab === "explorar" ? (
              <ExploreView
                data={boot.data}
                onOpenProfile={setProfileSheet}
                onPropose={openPropose}
                goPublish={() => setTab("publicar")}
                goSafety={() => setTab("seguranca")}
                goProfile={() => {
                  setTab("perfil");
                  window.setTimeout(() => {
                    document
                      .getElementById("avalie-o-app")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 100);
                }}
              />
            ) : null}
            {tab === "publicar" ? (
              <PublishView data={boot.data} onPublished={() => setNotice("")} />
            ) : null}
            {tab === "trocas" ? (
              <TradesView
                data={boot.data}
                openId={openProposalId}
                setOpenId={setOpenProposalId}
                onOpenProfile={setProfileSheet}
                onReport={(p, proposalId) => setReportTarget({ profile: p, proposalId })}
                onBlock={(p) => block.mutate(p.id)}
                onEmergency={() => setEmergencyOpen(true)}
              />
            ) : null}
            {tab === "seguranca" ? <SafetyView data={boot.data} /> : null}
            {tab === "perfil" ? (
              <ProfileView
                data={boot.data}
                onOpenProposal={(id) => {
                  setOpenProposalId(id);
                  setTab("trocas");
                }}
              />
            ) : null}
          </>
        ) : null}
      </main>

      {notice ? (
        <div className="fixed inset-x-4 bottom-44 z-40 mx-auto max-w-md rounded-2xl bg-[var(--text)] p-3.5 text-sm font-semibold text-[var(--bg)] shadow-lg">
          <div className="flex items-start gap-2">
            <ShieldCheck size={17} aria-hidden className="mt-0.5 shrink-0" />
            <p className="flex-1">{notice}</p>
            <button type="button" aria-label="Fechar aviso" onClick={() => setNotice("")}>
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>
      ) : null}

      {boot.data ? (
        <button
          type="button"
          onClick={() => setEmergencyOpen(true)}
          aria-label="Emergência: ligar para a polícia e pedir ajuda"
          className="fixed right-4 bottom-24 z-40 flex min-h-11 items-center gap-1.5 rounded-full bg-[#c0271b] px-3.5 py-2.5 font-display text-[13px] font-extrabold text-white shadow-lg ring-2 ring-white/50"
        >
          <Siren size={19} aria-hidden /> Emergência
        </button>
      ) : null}

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] pb-safe"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-current={tab === t.key ? "page" : undefined}
              onClick={() => {
                setTab(t.key);
                if (t.key !== "trocas") setOpenProposalId(null);
              }}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition active:scale-95 ${
                tab === t.key ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}
            >
              {t.icon}
              {t.label}
              {tab === t.key ? (
                <span
                  aria-hidden
                  className="absolute inset-x-7 top-0 h-[3px] rounded-full bg-[var(--accent)]"
                />
              ) : null}
              {t.key === "trocas" && pendingCount > 0 ? (
                <span className="absolute top-1.5 right-1/2 flex h-5 min-w-5 translate-x-5 items-center justify-center rounded-full bg-[var(--coral)] px-1 text-[10px] font-bold text-white">
                  {pendingCount}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </nav>

      {profileSheet && boot.data ? (
        <ProfileSheet
          profile={
            boot.data.profiles.find((p) => p.id === profileSheet.id) ?? profileSheet
          }
          listings={boot.data.listings.filter(
            (l) => l.profileId === profileSheet.id && l.status === "ativo",
          )}
          reviews={boot.data.reviews.filter((r) => r.targetProfileId === profileSheet.id)}
          reviewerName={(id) =>
            boot.data?.profiles.find((p) => p.id === id)?.name ?? "alguém da comunidade"
          }
          isBlocked={boot.data.blockedIds.includes(profileSheet.id)}
          onClose={() => setProfileSheet(null)}
          onPropose={openPropose}
          onReport={(p) => {
            setProfileSheet(null);
            setReportTarget({ profile: p, proposalId: null });
          }}
          onBlock={(p) => block.mutate(p.id)}
          onUnblock={(p) => unblock.mutate(p.id)}
        />
      ) : null}

      {proposeTarget && boot.data ? (
        <ProposeModal
          target={proposeTarget.profile}
          initialListing={proposeTarget.listing}
          myListings={boot.data.listings.filter((l) => l.profileId === boot.data.me.id)}
          targetListings={boot.data.listings.filter(
            (l) => l.profileId === proposeTarget.profile.id,
          )}
          onClose={() => setProposeTarget(null)}
          onDone={() => {
            setProposeTarget(null);
            setNotice("Proposta enviada! A pessoa vai ver sua proposta na aba Trocas e pode responder por lá.");
            setTab("trocas");
          }}
        />
      ) : null}

      {reportTarget ? (
        <ReportModal
          target={reportTarget.profile}
          proposalId={reportTarget.proposalId}
          onClose={() => setReportTarget(null)}
        />
      ) : null}

      {emergencyOpen && boot.data ? (
        <EmergencyModal
          onClose={() => setEmergencyOpen(false)}
          contextText={emergencyContext}
          trustedContactName={boot.data.me.trustedContactName}
        />
      ) : null}
    </div>
  );
}
