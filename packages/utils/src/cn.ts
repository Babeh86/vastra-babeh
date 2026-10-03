import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Langkah ukuran huruf milik design token (`primitive.css`, dipetakan di
 * `@theme` config). `tailwind-merge` tidak mengenalnya, sehingga membaca
 * `text-display` sebagai **warna** teks — dan membuangnya begitu kelas warna
 * lain menyusul (`text-danger-on-tint`). Akibatnya `Money size="display"
 * tone="danger"` tampil seukuran teks biasa, tanpa galat apa pun. Didaftarkan
 * di sini sebagai ukuran huruf, satu-satunya tempat yang menggabungkan kelas.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["micro", "mini", "dense", "display", "preview-2xs", "preview-xs"] }],
    },
  },
});

/**
 * Merge conditional class names (`clsx`) and resolve conflicting Tailwind
 * utility classes so the last one wins (`tailwind-merge`). Standard helper
 * for any component that accepts a `className` prop it needs to combine
 * with its own default classes.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
