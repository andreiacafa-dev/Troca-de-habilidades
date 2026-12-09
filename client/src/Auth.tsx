// Tela de entrada da versão pública: criar conta ou entrar.
// Cada pessoa tem a sua conta (e-mail + senha) e o seu próprio perfil —
// ninguém vê nem edita o perfil ou as conversas de outra pessoa.
import { useState } from "react";
import { authLogin, authSignup } from "./api";

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]";
const primaryBtn =
  "w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-display text-sm font-bold text-white disabled:opacity-60";

export function AuthScreen({ onAuth }: { onAuth: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!name.trim()) throw new Error("Escreva seu nome.");
        await authSignup({ email: email.trim(), password, name: name.trim(), city: city.trim(), state: state.trim(), neighborhood: neighborhood.trim() });
      } else {
        await authLogin({ email: email.trim(), password });
      }
      onAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10">
      <p className="font-display text-3xl leading-tight font-extrabold">Troca de Habilidades</p>
      <p className="mt-2 text-sm text-[var(--dim)]">
        Troque serviços sem dinheiro, em qualquer lugar do Brasil. Gratuito — e a conversa
        acontece só dentro do app, sem passar telefone ou endereço antes da troca.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
        <h1 className="font-display text-xl font-bold">
          {mode === "signup" ? "Criar minha conta" : "Entrar na minha conta"}
        </h1>
        {mode === "signup" ? (
          <>
            <label className="block text-sm font-semibold">
              Seu nome
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-semibold">
                Cidade
                <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
              </label>
              <label className="block text-sm font-semibold">
                Estado (UF)
                <input className={inputCls} value={state} onChange={(e) => setState(e.target.value.toUpperCase())} maxLength={2} placeholder="MG" />
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Bairro
              <input className={inputCls} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} />
            </label>
          </>
        ) : null}
        <label className="block text-sm font-semibold">
          E-mail
          <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="block text-sm font-semibold">
          Senha {mode === "signup" ? "(mínimo 8 caracteres)" : ""}
          <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
        </label>
        {error ? (
          <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>
        ) : null}
        <button type="submit" className={primaryBtn} disabled={busy}>
          {busy ? "Só um instante…" : mode === "signup" ? "Criar conta grátis" : "Entrar"}
        </button>
        <button
          type="button"
          className="w-full text-center text-sm font-semibold text-[var(--accent)]"
          onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); }}
        >
          {mode === "signup" ? "Já tenho conta — entrar" : "Ainda não tenho conta — criar grátis"}
        </button>
        <p className="text-xs text-[var(--dim)]">
          Trocar é sempre grátis. O Destaque opcional (R$ 9,90/mês, por Pix) e os e-books
          (R$ 9,90 cada, por Pix) são pagos à parte, só se você quiser.
        </p>
      </form>
    </div>
  );
}
