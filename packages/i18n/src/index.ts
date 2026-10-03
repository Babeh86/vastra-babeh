import i18next, { type Resource } from "i18next";
import { initReactI18next } from "react-i18next";
import {
  defaultLanguage,
  supportedLanguages,
  isSupportedLanguage,
  type SupportedLanguage,
} from "./languages";

export * from "./languages";
export { i18next };

type LangResources = Record<string, Record<string, unknown>>;

export const LANGUAGE_STORAGE_KEY = "ozwals_language";

export function getStoredLanguage(): SupportedLanguage {
  if (typeof localStorage !== "undefined") {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(stored)) return stored;
  }
  return defaultLanguage;
}

const registeredLoaders = new Set<(lang: SupportedLanguage) => Promise<void>>();

export async function changeLanguage(language: SupportedLanguage) {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }
  // Load bundles across all registered modules in parallel
  await Promise.all(Array.from(registeredLoaders).map((loader) => loader(language)));
  if (i18next.language !== language) {
    await i18next.changeLanguage(language);
  }
}

/**
 * Initializes (or extends) this monorepo's one shared `i18next` singleton.
 *
 * The bug this exists to prevent: when a host app mounts module apps as
 * workspace-source imports, they all share the *same* `i18next` module
 * instance once bundled together. A second `.init()` call on that shared
 * instance doesn't merge — it replaces `defaultNS`/`ns`/
 * `resources` wholesale, so whichever app's route module happened to
 * import last silently wiped out every other app's (and shell's own)
 * namespaces, and every `t()` call anywhere in the tree started rendering
 * raw keys instead of text.
 *
 * The fix: call this once per app, always. It calls the real `.init()`
 * only the first time (whichever app's module loads first — shell, in
 * practice, since it's the entry point); every subsequent call from
 * another app just merges that app's own namespace + eager (English)
 * resource bundle into the existing instance instead of re-initializing
 * it.
 */
export function ensureI18n(options: {
  defaultNS: string;
  ns: readonly string[];
  /** Eager (English) resources for this app's own namespace(s) only. */
  resources: LangResources;
  /**
   * Post-processors every translation runs through, by module.
   *
   * Registered on whichever call arrives, first or not: a processor that is
   * only honoured on the first `init()` depends on import order, and the
   * shell's company vocabulary sat unregistered for exactly that kind of
   * reason — written, exported, never wired.
   */
  postProcessors?: { type: "postProcessor"; name: string; process: (value: unknown) => unknown }[];
}) {
  for (const processor of options.postProcessors ?? []) {
    i18next.use(processor as never);
    const active = (i18next.options.postProcess ?? []) as string[] | string;
    const list = Array.isArray(active) ? active : active ? [active] : [];
    if (!list.includes(processor.name)) i18next.options.postProcess = [...list, processor.name];
  }
  const initialLng = getStoredLanguage();

  if (!i18next.isInitialized) {
    void i18next.use(initReactI18next).init({
      lng: initialLng,
      fallbackLng: defaultLanguage,
      supportedLngs: supportedLanguages as unknown as string[],
      defaultNS: options.defaultNS,
      ns: options.ns as string[],
      resources: options.resources as Resource,
      interpolation: { escapeValue: false },
      returnNull: false,
      postProcess: (options.postProcessors ?? []).map((processor) => processor.name),
      react: {
        useSuspense: false,
        bindI18n: "languageChanged loaded",
        bindI18nStore: "added",
      },
    });
    return;
  }

  if (!i18next.options.ns) i18next.options.ns = [];
  const ns = i18next.options.ns as string[];
  for (const namespace of options.ns) {
    if (!ns.includes(namespace)) ns.push(namespace);
  }
  for (const [lang, namespaces] of Object.entries(options.resources)) {
    for (const [namespace, bundle] of Object.entries(namespaces)) {
      i18next.addResourceBundle(lang, namespace, bundle, true, true);
    }
  }
}

type LocaleModules = Record<string, () => Promise<{ default: Record<string, unknown> }>>;

/**
 * Builds this app's `changeLanguage(language)` — fetches a language's
 * namespace bundles (via the app's own `import.meta.glob`, since Vite's
 * glob pattern must be a literal at each call site and so can't be
 * centralized here) and registers them, then switches to it.
 *
 * Safe to call with a language that is already loaded — bundles are only
 * fetched once. Until a chunk lands, the UI keeps rendering the fallback
 * (English), which is why the switch happens after the await rather than
 * before it: half-translated frames are worse than a moment of English.
 */
export function createChangeLanguage(namespaces: readonly string[], localeModules: LocaleModules) {
  const loadForLanguage = async (language: SupportedLanguage) => {
    await Promise.all(
      namespaces.map(async (ns) => {
        if (i18next.hasResourceBundle(language, ns)) return;
        const load = localeModules[`../../locales/${language}/${ns}.json`];
        // A namespace a language hasn't been translated into yet simply
        // falls back to English rather than rendering raw keys.
        if (!load) return;
        const mod = await load();
        i18next.addResourceBundle(language, ns, mod.default, true, true);
      }),
    );
  };

  registeredLoaders.add(loadForLanguage);

  // If the active language is not default, eagerly load this module's bundle for it
  const activeLang = (i18next.language || getStoredLanguage()) as SupportedLanguage;
  if (isSupportedLanguage(activeLang) && activeLang !== defaultLanguage) {
    void loadForLanguage(activeLang);
  }

  // When language is changed anywhere (e.g. from Shell or another module),
  // automatically ensure this module's namespace bundles are loaded as well.
  i18next.on("languageChanged", (newLang) => {
    void loadForLanguage(newLang as SupportedLanguage);
  });

  return changeLanguage;
}
