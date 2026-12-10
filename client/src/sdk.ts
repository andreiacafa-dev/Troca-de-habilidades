// Substitutos locais dos utilitários do SDK do Muse, que não existem
// fora dele. Comportamento igual ao original, sem dependência externa.
import type { ReactNode } from "react";

export function SafeAreaTopScrim(_props: { backgroundColor?: string }): ReactNode {
  return null;
}

export function setFailureNoticeText(_fn: (error: unknown, message: string) => string): void {
  // Na versão pública os erros já chegam em pt-BR do servidor e são
  // exibidos pelos formulários; não há aviso global a configurar.
}

export async function fileToBase64(file: File): Promise<{ dataBase64: string; mimeType: string }> {
  const buf = await file.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { dataBase64: btoa(binary), mimeType: file.type };
}

// Limites de caracteres dos campos (iguais às validações do servidor),
// usados como maxLength nos formulários — no original vinham da macro
// actionFields do SDK.
const f = (maxLength: number) => ({ maxLength });
export const FIELDS = {
  createReport: { details: f(600) },
  createProposal: {
    offerText: f(120), wantText: f(120), message: f(600), meetPlace: f(120), meetWhen: f(80),
  },
  sendMessage: { body: f(1000) },
  createReview: { comment: f(400) },
  createAppFeedback: { comment: f(400) },
  createListing: { title: f(80), description: f(500) },
  updateMyProfile: {
    name: f(60), neighborhood: f(60), city: f(60), bio: f(400), trustedContactName: f(60),
  },
};
