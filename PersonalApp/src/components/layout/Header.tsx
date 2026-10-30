import { Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/contexts/ThemeContext";

export function Header({
  title,
  onOpenChange,
}: {
  title: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const { theme, toggle } = useTheme();
  return (
    <header className="flex h-16 items-center justify-between gap-2 border-b bg-card px-6">
      <Button
        variant="ghost"
        size="icon"
        className="h-11 w-11 shrink-0 lg:hidden"
        onClick={() => onOpenChange?.(true)}
        aria-label="Abrir menu de navegação"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">{title}</h1>
      <Button variant="ghost" size="icon" onClick={toggle} aria-label="Alternar tema">
        {theme === "light" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
      </Button>
    </header>
  );
}
