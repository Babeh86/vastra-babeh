import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocation } from "react-router-dom";

const pageTransition = { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

/**
 * Membungkus isi halaman dalam fade/slide kecil supaya perpindahan rute tidak
 * terasa sebagai potongan keras.
 *
 * **Ia membungkus `children`, bukan `<Outlet />`.** Shell ini tidak memakai
 * rute bersarang: router app menaruh satu `<Routes>` di
 * dalam `MainLayout`, dan tiap modul (`SalesRoutes`, dst.) punya `<Routes>`
 * sendiri di bawahnya. Tidak ada satu pun `<Outlet />` di seluruh repo, jadi
 * `useOutlet()` di sini akan mengembalikan `null` dan halamannya kosong.
 *
 * Karena itu pemanggilnya harus menaruhnya **di luar** router, dan **di dalam**
 * chrome: sidebar, header, dan panel agen harus berada di atas titik ini,
 * kalau tidak mereka ikut remount dan kontinuitas yang dijanjikan hilang —
 * animasinya hanya jadi kedipan yang lebih lambat (K-6).
 *
 * `fullBleed`: untuk layar yang memang memakai tinggi penuh (P-07 Terminal),
 * supaya wrapper-nya tidak memunculkan scrollbar selama transisi lalu
 * menghilangkannya lagi setelah selesai.
 *
 * Gerakan dihormati: dengan `prefers-reduced-motion`, durasinya nol dan tidak
 * ada properti yang dianimasikan, sehingga layarnya sepenuhnya bisa dipakai
 * seperti tanpa transisi.
 */
export function RouteTransition({
  children,
  fullBleed = false,
  className,
}: {
  children: ReactNode;
  fullBleed?: boolean;
  className?: string;
}) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false} mode="popLayout">
      <motion.div
        // Kunci pada pathname: pindah halaman mengganti elemen, dan elemen
        // yang berganti itulah yang dianimasikan.
        key={location.pathname}
        initial={reduceMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -2 }}
        transition={reduceMotion ? { duration: 0 } : pageTransition}
        className={[fullBleed ? "h-full min-w-0" : "min-w-0", className].filter(Boolean).join(" ")}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
