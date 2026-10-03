import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider } from "react-i18next";
import { AuthProvider } from "@ozwals/auth";
import { shouldRetryApiRequest } from "@ozwals/api-client";
import { Toaster } from "@ozwals/ui";
import { setFormatterConfig } from "@ozwals/utils";
import { activeIntlLocale, i18next } from "../core/i18n";
import { appConfig } from "../core/config";
import { apiHeaders } from "../core/api";
import { ThemeRuntime } from "./theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetryApiRequest, refetchOnWindowFocus: false } },
});

/** Dates and numbers follow the active language; currency stays IDR. */
function FormatterRuntime() {
  const { i18n } = useTranslation();
  useEffect(() => {
    const locale = activeIntlLocale();
    setFormatterConfig({ locale, numberLocale: locale, timeZone: "Asia/Jakarta", currency: "IDR" });
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nextProvider i18n={i18next}>
      <QueryClientProvider client={queryClient}>
        <ThemeRuntime>
          <FormatterRuntime />
          <Toaster />
          {/* Auth selalu lewat HTTP (/auth/login, /auth/me, /auth/refresh) — mock-server
              yang menjawabnya, jadi alurnya identik dengan backend. */}
          <AuthProvider apiBaseUrl={appConfig.apiBaseUrl} mock={false} headers={apiHeaders}>
            {children}
          </AuthProvider>
        </ThemeRuntime>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
