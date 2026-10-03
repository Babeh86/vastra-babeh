/**
 * Server-side message language, the way a real backend does it: read the
 * request's `Accept-Language` and answer in that language. The prototype app
 * sends `id-ID` or `en-US` from its active UI language.
 *
 *   const s = say(request);
 *   return conflict("kit_incomplete", s("Kitting belum lengkap.", "Kitting is incomplete."));
 */
export type Say = (id: string, en: string) => string;

export function isEnglish(request: Request): boolean {
  return (request.headers.get("Accept-Language") ?? "").trim().toLowerCase().startsWith("en");
}

export function say(request: Request): Say {
  const en = isEnglish(request);
  return (id, enText) => (en ? enText : id);
}
