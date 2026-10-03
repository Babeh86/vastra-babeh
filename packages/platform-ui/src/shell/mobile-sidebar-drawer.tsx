import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@ozwals/ui";
import { useShellUi } from "./shell-context";
import { AppSidebar } from "./app-sidebar";

export function MobileSidebarDrawer() {
  const { mobileSidebarOpen, setMobileSidebarOpen } = useShellUi();

  return (
    <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
      <SheetContent side="left" className="w-[min(100vw,20rem)] p-0">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <SheetDescription className="sr-only">The app's main navigation menu.</SheetDescription>
        <AppSidebar mobile />
      </SheetContent>
    </Sheet>
  );
}
