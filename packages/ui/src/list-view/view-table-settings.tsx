import type { RowData } from "@tanstack/table-core";
import { TableSettings } from "../data-containers/table-settings";
import type { DataTableColumn } from "../data-containers/data-table";
import { pageSizeOptions, useTablePreferencesStore, type PageSizeOption } from "./table-preferences-store";
import type { ListView, ViewFilters } from "./use-list-view";

/**
 * Menyambungkan `TableSettings` ke sebuah `ListView`.
 *
 * `TableSettings` digerakkan props dan tidak menyentuh store — harus begitu,
 * karena ia primitif tampilan. Yang menyambungkannya ke preferensi pengguna
 * adalah komponen ini, dan ia tinggal di `@ozwals/ui` supaya setiap modul bisa
 * memakainya tanpa menyalinnya. Preferensinya sendiri
 * (`tableDensity`, `defaultPageSize`, `stickyTableHeader`) hidup di
 * `table-preferences-store.ts` di paket ini, bukan di `ui-store` milik shell.
 */
export function ViewTableSettings<T extends RowData, S extends ViewFilters>({
  view,
  columns,
}: {
  view: ListView<S>;
  columns: DataTableColumn<T>[];
}) {
  const tableDensity = useTablePreferencesStore((state) => state.tableDensity);
  const setTableDensity = useTablePreferencesStore((state) => state.setTableDensity);
  const defaultPageSize = useTablePreferencesStore((state) => state.defaultPageSize);
  const setDefaultPageSize = useTablePreferencesStore((state) => state.setDefaultPageSize);
  const stickyTableHeader = useTablePreferencesStore((state) => state.stickyTableHeader);
  const setStickyTableHeader = useTablePreferencesStore((state) => state.setStickyTableHeader);

  return (
    <TableSettings
      columns={columns}
      columnVisibility={view.columnVisibility}
      onColumnVisibilityChange={view.setColumnVisibility}
      density={tableDensity}
      onDensityChange={setTableDensity}
      pageSize={defaultPageSize}
      pageSizeOptions={[...pageSizeOptions]}
      onPageSizeChange={(size) => {
        // Paket menerima `number` karena tidak tahu daftar pilihan milik
        // pemanggilnya; preferensi di sini hanya menyimpan salah satu dari
        // daftar itu. Penyempitannya di sini, bukan di `TableSettings`.
        if ((pageSizeOptions as readonly number[]).includes(size)) {
          setDefaultPageSize(size as PageSizeOption);
        }
      }}
      stickyHeader={stickyTableHeader}
      onStickyHeaderChange={setStickyTableHeader}
    />
  );
}