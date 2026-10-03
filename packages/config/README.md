## Kenapa `lint` paket ini bergantung pada `build`-nya sendiri

`eslint.config.js` di sini mengimpor `./dist/index.js` — preset lint-nya adalah
hasil build paket ini sendiri. Tugas `lint` di `turbo.json` bergantung pada
`^build`, yaitu build **dependensinya**, bukan build dirinya sendiri.

Di mesin yang pernah membangun, `dist/` sudah ada dan lint berjalan. Pada klon
baru ia tidak ada, dan `pnpm run verify` gagal pada langkah pertama dengan
`ERR_MODULE_NOT_FOUND` — galat yang tidak menyebut sebabnya.

Ini tidak pernah terlihat sampai CI menjalankannya pada mesin bersih, dan cache
turbo menyembunyikannya bahkan setelah `dist/` dihapus secara lokal. Karena itu
`@ozwals/config#lint` menyebut `build` secara eksplisit.
