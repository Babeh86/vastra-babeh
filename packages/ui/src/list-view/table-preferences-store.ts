import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TableDensity } from "../data-containers/table-settings";

/**
 * Ukuran halaman yang ditawarkan tabel, satu-satunya daftar di monorepo.
 *
 * Sebelumnya `pageSizeOptions` hidup di `@ozwals/design-tokens` dan
 * `defaultPageSizeOptions` hidup di `data-table-pagination.tsx` — dua daftar
 * untuk hal yang sama. Ia tinggal di `@ozwals/ui` karena `@ozwals/design-tokens`
 * bergantung pada paket ini dan bukan sebaliknya; menaruhnya di sana berarti
 * paket tabel menunggu paket token hanya untuk empat angka.
 */
export const pageSizeOptions = [10, 25, 50, 100] as const;

export type PageSizeOption = (typeof pageSizeOptions)[number];

export type TableDensityPreference = TableDensity;

/**
 * Preferensi tabel yang dibagi ke seluruh modul: kerapatan baris, ukuran
 * halaman, dan header yang menempel. Shell tetap pemilik preferensi
 * tampilannya (tema, sidebar, bahasa); paket tabel memiliki tiga setelan yang
 * memang tentang tabel.
 */
const isTableDensity = (value: unknown): value is TableDensity =>
  value === "compact" || value === "default" || value === "relaxed";

const isPageSize = (value: unknown): value is PageSizeOption =>
  typeof value === "number" && (pageSizeOptions as readonly number[]).includes(value);

export type TablePreferences = {
  tableDensity: TableDensity;
  defaultPageSize: PageSizeOption;
  stickyTableHeader: boolean;
};

export const tablePreferenceDefaults = {
  tableDensity: "default",
  defaultPageSize: 10,
  stickyTableHeader: true,
} as const satisfies TablePreferences;

type TablePreferencesState = TablePreferences & {
  setTableDensity: (density: TableDensity) => void;
  setDefaultPageSize: (size: PageSizeOption) => void;
  setStickyTableHeader: (sticky: boolean) => void;
  applyTablePreferences: (preferences: TablePreferences) => void;
};

export const useTablePreferencesStore = create<TablePreferencesState>()(
  persist(
    (set) => ({
      ...tablePreferenceDefaults,

      setTableDensity: (tableDensity) => set({ tableDensity }),
      setDefaultPageSize: (defaultPageSize) => set({ defaultPageSize }),
      setStickyTableHeader: (stickyTableHeader) => set({ stickyTableHeader }),
      applyTablePreferences: (preferences) => set({ ...preferences }),
    }),
    {
      name: "erp-table-preferences",
      version: 1,
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== "object") {
          return persistedState;
        }
        // localStorage adalah input tak tepercaya: nilai dari build lama,
        // suntingan tangan, atau produk lain di origin yang sama tidak boleh
        // membuat aplikasi gagal render.
        const state = persistedState as Partial<TablePreferences>;
        return {
          ...state,
          tableDensity: isTableDensity(state.tableDensity)
            ? state.tableDensity
            : tablePreferenceDefaults.tableDensity,
          defaultPageSize: isPageSize(state.defaultPageSize)
            ? state.defaultPageSize
            : tablePreferenceDefaults.defaultPageSize,
          stickyTableHeader:
            typeof state.stickyTableHeader === "boolean"
              ? state.stickyTableHeader
              : tablePreferenceDefaults.stickyTableHeader,
        };
      },
      partialize: (state) => ({
        tableDensity: state.tableDensity,
        defaultPageSize: state.defaultPageSize,
        stickyTableHeader: state.stickyTableHeader,
      }),
    },
  ),
);