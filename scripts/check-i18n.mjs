#!/usr/bin/env node
/**
 * Fast i18n gate (< 1s): every static t("key") used in the app and in our UI
 * packages must exist in BOTH locales, and en/id must have the same key set.
 * A missing key doesn't crash — it silently renders the raw key — so this is
 * the only thing that catches it before a demo.
 *
 *   pnpm check:i18n
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LOCALES = join(ROOT, "apps/prototype/src/locales");
const LANGS = ["en", "id"];
const SCAN = ["apps/prototype/src", "packages/ui/src", "packages/platform-ui/src"];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (name === "node_modules" || name === "dist") return [];
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|jsx?)$/.test(name) ? [p] : [];
  });

const bundles = Object.fromEntries(
  LANGS.map((l) => [
    l,
    Object.fromEntries(readdirSync(join(LOCALES, l)).filter((f) => f.endsWith(".json")).map((f) => [basename(f, ".json"), JSON.parse(readFileSync(join(LOCALES, l, f), "utf8"))])),
  ]),
);

const has = (lang, ns, key) => {
  if (["_other", "_one"].some((sfx) => key.endsWith(sfx))) key = key.replace(/_(one|other)$/, "");
  const node = (k) => {
    let cur = bundles[lang][ns];
    for (const part of k.split(".")) {
      if (!cur || typeof cur !== "object" || !(part in cur)) return undefined;
      cur = cur[part];
    }
    return cur;
  };
  if (typeof node(key) === "string" || typeof node(`${key}_other`) === "string") return true;
  let cur = bundles[lang][ns];
  for (const part of key.split(".")) {
    if (!cur || typeof cur !== "object" || !(part in cur)) return false;
    cur = cur[part];
  }
  return typeof cur === "string";
};

const flat = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

const problems = [];

// 1. en and id carry the same keys per namespace. Plural suffixes collapse to
//    the base key: Indonesian has no plural, so it legitimately has only `_other`.
const PLURAL = /_(zero|one|two|few|many|other)$/;
for (const ns of new Set(LANGS.flatMap((l) => Object.keys(bundles[l])))) {
  const [a, b] = LANGS.map((l) => new Set(flat(bundles[l][ns] ?? {}).map((k) => k.replace(PLURAL, ""))));
  for (const k of a) if (!b.has(k)) problems.push(`id missing   ${ns}:${k}`);
  for (const k of b) if (!a.has(k)) problems.push(`en missing   ${ns}:${k}`);
}

// 2. Every static key used in code exists.
const NS = new Set(Object.keys(bundles.en));
for (const file of SCAN.flatMap((d) => walk(join(ROOT, d)))) {
  if (file.includes("/mocks/")) continue;
  const src = readFileSync(file, "utf8");
  if (!src.includes("useTranslation") && !/"(app|customers|mfg|gallery|common):/.test(src)) continue;
  const m = src.match(/useTranslation\(\s*(?:\[\s*)?"(\w+)"/);
  const defaultNs = m ? m[1] : "common";
  const keys = [...src.matchAll(/\bt\(\s*"([^"$]+)"/g)].map((x) => x[1]);
  keys.push(...[...src.matchAll(/"((?:\w+):[\w.]+)"/g)].map((x) => x[1]).filter((k) => NS.has(k.split(":")[0])));
  for (const k of keys) {
    const [ns, key] = k.includes(":") ? k.split(/:(.*)/s) : [defaultNs, k];
    if (!NS.has(ns)) continue;
    for (const l of LANGS) if (!has(l, ns, key)) problems.push(`${l} missing   ${ns}:${key}   (${relative(ROOT, file)})`);
  }
}

const unique = [...new Set(problems)];
if (unique.length) {
  console.error(`✖ i18n: ${unique.length} problem(s)\n  ` + unique.join("\n  "));
  process.exit(1);
}
console.log("✓ i18n: all keys present in en + id");
