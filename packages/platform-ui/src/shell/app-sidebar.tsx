import { useShellUi } from "./shell-context";
import { DefaultSidebar } from "./default-sidebar";
import { RailSidebar } from "./rail-sidebar";

/**
 * Picks the sidebar presentation the shell is currently set to. The mobile
 * drawer is always the labeled sidebar — the chosen style is about how much
 * room the sidebar takes beside the page, and a drawer takes none.
 */
export function AppSidebar({ mobile = false }: { mobile?: boolean }) {
  const { sidebarStyle } = useShellUi();
  return sidebarStyle === "default" || mobile ? (
    <DefaultSidebar mobile={mobile} />
  ) : (
    <RailSidebar />
  );
}
