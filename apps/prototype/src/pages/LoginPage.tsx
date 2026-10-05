/**
 * @floorplan P-08
 * @reference /design/floorplans/initial-page
 *
 * Dua panel: ilustrasi brand dan formulir masuk. Ilustrasi disembunyikan di
 * bawah `lg` — di layar sempit ia hanya mendorong formulir ke bawah lipatan.
 *
 * Login sungguhan lewat POST /auth/login. Saat mode mock, akun contoh bisa
 * dipilih dan langsung masuk supaya presentasi tidak tersendat mengetik.
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Button, Text, TextField } from "@ozwals/ui";
import { useAuth } from "@ozwals/auth";
import { ApiError } from "@ozwals/api-client";
import { appConfig } from "../core/config";
import { demoAccounts } from "../core/demo-accounts";
import { resetDemo } from "../core/demo";
import { MantaCanvas } from "./MantaCanvas";

// Messages are i18n keys, translated where the error is shown.
const loginSchema = z.object({
  email: z.string().min(1, "app:login.emailRequired").email("app:login.emailInvalid"),
  password: z.string().min(1, "app:login.passwordRequired"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { t } = useTranslation(["common", "app"]);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await login(values);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/";
      navigate(from, { replace: true });
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : t("app:login.failed"));
    }
  });

  if (isAuthenticated) return <Navigate to="/" replace />;

  // Memilih akun contoh mengisi kedua field lalu langsung mengirim. Field-nya
  // tetap diisi supaya yang masuk terlihat.
  const pickDemoAccount = (email: string) => {
    const account = demoAccounts.find((a) => a.email === email);
    if (!account) return;
    setValue("email", account.email);
    setValue("password", account.password);
    void onSubmit();
  };

  return (
    <div className="grid min-h-svh grid-rows-1 bg-surface-muted lg:grid-cols-[1.05fr_1fr]">
      {/* Panel brand. Tiga warna biru diturunkan dari `--primary`, jadi
          mengganti warna brand ikut mengganti ilustrasinya. */}
      <aside
        className="relative hidden overflow-hidden p-10 lg:flex lg:flex-col lg:justify-end"
        style={
          {
            "--manta-deep": "color-mix(in oklch, var(--primary) 62%, oklch(0.18 0.13 264))",
            "--manta-mid": "color-mix(in oklch, var(--primary) 55%, oklch(0.62 0.19 250))",
            "--manta-glow": "color-mix(in oklch, var(--primary) 25%, oklch(0.88 0.14 205))",
            background:
              "radial-gradient(120% 90% at 15% 0%, color-mix(in oklch, var(--primary) 55%, oklch(0.55 0.2 250)), transparent 60%), linear-gradient(160deg, color-mix(in oklch, var(--primary) 70%, oklch(0.32 0.16 262)), oklch(0.22 0.12 265))",
          } as React.CSSProperties
        }
      >
        <MantaCanvas />
        <div className="relative z-10 max-w-md">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-white/70">{appConfig.name}</p>
          <p className="text-3xl font-semibold leading-tight tracking-tight text-white">
            {t("login.brandingQuote")}
          </p>
        </div>
      </aside>

      {/* Panel formulir */}
      <main className="relative flex flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <h1 className="mb-1 text-lg font-semibold text-foreground">{t("login.title")}</h1>
          <p className="mb-6 text-sm text-foreground-muted">{appConfig.name}</p>


          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <TextField<LoginFormValues>
              control={control}
              name="email"
              label={t("login.email")}
              placeholder={t("app:login.emailPlaceholder")}
              disabled={isSubmitting}
            />
            <TextField<LoginFormValues>
              control={control}
              name="password"
              label={t("login.password")}
              placeholder="••••••••"
              disabled={isSubmitting}
              type={showPassword ? "text" : "password"}
              rightElement={
                <button
                  type="button"
                  aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-muted transition-colors hover:text-foreground"
                >
                  {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              }
            />

            {submitError ? (
              <Text as="p" className="text-danger">
                {submitError}
              </Text>
            ) : null}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? t("login.submitting") : t("login.submit")}
            </Button>
          </form>

          {appConfig.useMock ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-border p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-foreground-muted">{t("login.devAccounts")}</p>
                <button
                  type="button"
                  onClick={() => void resetDemo()}
                  className="text-mini text-foreground-muted underline-offset-2 hover:text-foreground hover:underline"
                >
                  {t("app:login.resetDemo")}
                </button>
              </div>
              <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {demoAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => pickDemoAccount(account.email)}
                    className="flex w-full items-start justify-between gap-3 rounded-[var(--radius-input)] border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-interactive-hover disabled:opacity-50"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">{t(`app:demo.${account.key}.label`)}</span>
                      <span className="block text-mini text-foreground-muted">{t(`app:demo.${account.key}.desc`)}</span>
                    </span>
                    <span className="shrink-0 text-mini text-foreground-muted">{account.email}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
