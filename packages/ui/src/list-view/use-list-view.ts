import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { readFilters, urlHasListState, writeFilters } from "./url-filters";
import { useViewStore, type ColumnVisibility, type SavedView, type ViewFilters } from "./view-store";

export type { ViewFilters };

/** Kunci query string untuk view yang sedang berlaku; lihat `commit`. */
const VIEW_KEY = "view";

export type ListView<S extends ViewFilters> = {
  /** Current filter values — tab, search box, and each filter dropdown. */
  filters: S;
  set: (patch: Partial<S>) => void;
  columnVisibility: ColumnVisibility;
  setColumnVisibility: (visibility: ColumnVisibility) => void;

  saved: SavedView[];
  activeId: string | null;
  defaultId: string | null;
  /** Current state differs from the applied view (or from the page defaults). */
  isDirty: boolean;

  /**
   * Wires a KPI card to the rows it counts.
   *
   * Cards state a number and then have to answer the click — "7 parts on long
   * lead" is only useful if it leads to the seven. Pages keep a `focus` filter
   * for exactly this, and clicking the card that is already focused clears it,
   * so a card is a toggle rather than a one-way trip.
   */
  focusCard: (key: string) => { onClick: () => void; active: boolean };

  apply: (viewId: string | null) => void;
  save: (name: string) => void;
  /**
   * Save over the applied view — or, on a shared one, fork a personal copy.
   *
   * BR-32: a shared view is read-only to its consumers. Letting anyone save
   * over it would mean one person's filter change silently rewrites the list
   * everyone else opens with.
   */
  updateActive: () => void;
  remove: (viewId: string) => void;
  makeDefault: (viewId: string | null) => void;
  /** Publish or unpublish. Gated by `setup.variant.share`. */
  share: (viewId: string, shared: boolean) => void;
  /** True while the applied view is shared — the UI says so rather than guessing. */
  activeIsShared: boolean;
  reset: () => void;
};

function sameFilters(a: ViewFilters, b: ViewFilters) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if ((a[key] ?? "") !== (b[key] ?? "")) return false;
  }
  return true;
}

function sameColumns(a: ColumnVisibility, b: ColumnVisibility) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    // Absent means "the column's own default" — visible, or hidden when the
    // column declares `meta.defaultHidden` — so an explicit value is only
    // equal to the same explicit value.
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/**
 * Filter state for one list page, plus the saved views built on top of it.
 *
 * **URL adalah sumber kebenarannya (K-2).** Filter aktif *tidak* disimpan di
 * state komponen dan tidak disimpan di store: keduanya akan jadi sumber kedua
 * yang harus disepakati dengan URL, dan yang menang menjadi soal urutan render.
 * Yang diingat store hanyalah *nama* view yang disimpan orang.
 *
 * Konsekuensinya `set()` bukan `setState` — ia menulis query string, dan React
 * Router yang memberi nilai barunya kembali. Itu juga yang membuat tombol back
 * bekerja tanpa satu baris pun kode khusus: kembali berarti URL sebelumnya, dan
 * URL sebelumnya berarti filter sebelumnya.
 *
 * Penulisan terjadi di dalam `set()`, `apply()`, dan `reset()`, sekali, bukan
 * lewat `useEffect` yang bereaksi atas state — efek begitu adalah bentuk paling
 * langsung dari render loop yang issue ini ada untuk menghindarinya.
 *
 * The page passes its own default filters; the hook opens on the user's default
 * view when one exists. Keeping filter state here rather than in a pile of
 * `useState` calls is what makes a view savable at all — there is one object to
 * capture instead of five independent values.
 */
export function useListView<S extends ViewFilters>(tableId: string, initial: S): ListView<S> {
  const saved = useViewStore((state) => state.views[tableId]) ?? EMPTY_VIEWS;
  const defaultId = useViewStore((state) => state.defaultViewId[tableId]) ?? null;
  const saveView = useViewStore((state) => state.saveView);
  const updateView = useViewStore((state) => state.updateView);
  const removeView = useViewStore((state) => state.removeView);
  const setDefaultView = useViewStore((state) => state.setDefaultView);
  const shareView = useViewStore((state) => state.shareView);

  // The page passes a fresh object literal every render. Its values never
  // change, so capture the first one: that keeps it stable in dependency
  // arrays and out of the render loop it would otherwise cause. A ref would
  // read during render, which the React Compiler rules out.
  const [defaults] = useState(initial);

  // Dibaca sekali. View bawaan adalah titik berangkat, bukan ikatan hidup:
  // membacanya ulang tiap render akan menimpa filter yang baru dipasang orang.
  const [startingView] = useState(() => saved.find((view) => view.id === defaultId) ?? null);

  const [searchParams, setSearchParams] = useSearchParams();
  /** Diangkat saat `commit` pertama; lihat `urlIsSource`. */
  const [committed, setCommitted] = useState(false);

  /**
   * Apakah URL yang berlaku, bukan view bawaan.
   *
   * Dibaca sekali saat mount supaya alamat yang sudah berisi filter tidak
   * ditimpa view bawaan pengguna. Setelah itu setiap `commit` menaikkannya —
   * lewat ref, karena penulisannya terjadi sebelum `setSearchParams` dan
   * render berikutnya sudah membacanya. Tanpa penanda ini, mengosongkan filter
   * akan mengembalikan view bawaan alih-alih membiarkan layarnya kosong.
   */
  const [initialUrlHasState] = useState(() => urlHasListState(searchParams, initial));
  const urlIsSource = initialUrlHasState || committed;

  const parsed = useMemo(
    () => (urlIsSource ? readFilters(searchParams, defaults) : null),
    [urlIsSource, searchParams, defaults],
  );

  const filters = useMemo(
    () =>
      parsed
        ? parsed.filters
        : ({ ...defaults, ...(startingView?.filters ?? {}) } as S),
    [parsed, defaults, startingView],
  );
  const columns = useMemo(
    () => (parsed ? parsed.columns : (startingView?.columns ?? ({} as ColumnVisibility))),
    [parsed, startingView],
  );

  /**
   * Satu tempat yang menulis URL.
   *
   * Bentuk fungsional dipakai dengan sengaja: halaman juga menulis ke query
   * string yang sama (`?new=1` untuk membuka modal create), dan menulis dari
   * salinan yang dibaca saat render akan menimpanya kembali. Yang diubah di
   * sini hanya kunci milik list ini; kunci lain dibiarkan apa adanya.
   *
   * `replace` sengaja tidak dipakai: tiap perubahan filter adalah langkah yang
   * pantas dikembalikan tombol back.
   */
  const commit = useCallback(
    (nextFilters: S, nextColumns: ColumnVisibility, viewId: string | null) => {
      setCommitted(true);
      setSearchParams(
        (current) => {
          const next = writeFilters(current, nextFilters, nextColumns, defaults);
          if (viewId) next.set(VIEW_KEY, viewId);
          else next.delete(VIEW_KEY);
          return next;
        },
        { preventScrollReset: true },
      );
    },
    [defaults, setSearchParams],
  );

  // Kunci view ikut ke URL bersama filternya.
  //
  // Tampaknya seperti sumber kebenaran kedua, dan kalau dibaca sebagai "view
  // mana yang aktif" ia memang begitu. Yang ia jawab sebenarnya lain: URL harus
  // bisa menjelaskan kenapa angkanya begini, dan nama view yang diingat adalah
  // bagian dari penjelasan itu. Ia tidak pernah dipakai untuk menulis filter —
  // hanya untuk memberi tahu bahwa filter yang ada datang dari sebuah view.
  const viewParam = searchParams.get(VIEW_KEY);
  const activeId = viewParam ?? (urlIsSource ? null : (startingView?.id ?? null));
  const active = saved.find((view) => view.id === activeId) ?? null;

  const isDirty = active
    ? !sameFilters(filters, active.filters) || !sameColumns(columns, active.columns)
    : !sameFilters(filters, defaults) || Object.keys(columns).length > 0;

  const set = useCallback(
    (patch: Partial<S>) => {
      // View yang sedang berlaku sengaja tetap disebut di alamat: filter yang
      // menyimpang dari view tersimpan justru yang membuat `isDirty` benar dan
      // tombol "simpan perubahan" masuk akal. Melepasnya di sini akan
      // menghapus kemampuan menyimpan ulang sebuah view.
      commit({ ...filters, ...patch } as S, columns, activeId);
    },
    [filters, columns, activeId, commit],
  );

  const currentFocus = String(filters.focus ?? "all");
  const focusCard = useCallback(
    (key: string) => ({
      // Clicking the focused card clears it, so the card is a toggle.
      onClick: () => set({ focus: currentFocus === key ? "all" : key } as unknown as Partial<S>),
      // "all" is the resting state, not a selection — an aggregate card that
      // clears the filter must not sit there looking permanently chosen.
      active: key !== "all" && currentFocus === key,
    }),
    [currentFocus, set],
  );

  const setColumnVisibility = useCallback(
    (visibility: ColumnVisibility) => {
      commit(filters, visibility, activeId);
    },
    [filters, activeId, commit],
  );

  const apply = useCallback(
    (viewId: string | null) => {
      const view = saved.find((entry) => entry.id === viewId);
      // Saved view adalah pintasan yang *menulis* ke URL, bukan sumber
      // kebenaran kedua (K-2).
      commit({ ...defaults, ...(view?.filters ?? {}) } as S, view?.columns ?? {}, view?.id ?? null);
    },
    [saved, defaults, commit],
  );

  return {
    filters,
    set,
    columnVisibility: columns,
    setColumnVisibility,
    saved,
    activeId,
    defaultId,
    isDirty,
    focusCard,
    apply,
    save: (name: string) => {
      const id = saveView(tableId, { name, filters, columns });
      commit(filters, columns, id);
    },
    updateActive: () => {
      if (!activeId) return;
      // BR-32 — fork rather than overwrite. The copy keeps the name with a
      // marker so the two are distinguishable in the list, which is the whole
      // reason someone forked.
      if (active?.shared) {
        const id = saveView(tableId, { name: `${active.name} ✳`, filters, columns });
        commit(filters, columns, id);
        return;
      }
      updateView(tableId, activeId, { filters, columns });
    },
    remove: (viewId: string) => {
      removeView(tableId, viewId);
      if (activeId === viewId) commit(defaults, {}, null);
    },
    makeDefault: (viewId: string | null) => setDefaultView(tableId, viewId),
    share: (viewId: string, shared: boolean) => shareView(tableId, viewId, shared),
    activeIsShared: Boolean(active?.shared),
    reset: () => commit(defaults, {}, null),
  };
}

// Stable identity so the selector does not return a new array every render.
const EMPTY_VIEWS: SavedView[] = [];
