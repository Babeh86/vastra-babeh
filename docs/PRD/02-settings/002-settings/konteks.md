# Konteks — 002 Settings

Status: **Draft**

## Latar belakang
Pengaturan yang dibaca semua modul di [PRD §4.2](../../../PRD.md): profil perusahaan (kop
dokumen), penomoran dokumen, batas diskon & target Sales, parameter PPIC, default indirect cost
Engineering, reminder Accounting. Dibangun bersama [Master Data](../../01-master-data/002-master-data/spec.md)
dalam branch `dev/002-master-data`.

## Kondisi sekarang
- Belum ada halaman pengaturan; tema & nama aplikasi per klien lewat `VITE_THEME`.
- Komponen siap pakai: SectionNav, TextField/SelectField/CurrencyField/SwitchField.

## Batasan
- Tanpa backend; data di mock (localStorage).
- Hanya Superadmin yang boleh mengubah. Modul lain hanya membaca dan meminta nomor dokumen.
