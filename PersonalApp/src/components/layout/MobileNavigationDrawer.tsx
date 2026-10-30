import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { navigationItems } from "./navigation";

interface MobileNavigationDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileNavigationDrawer({
  open,
  onOpenChange,
}: MobileNavigationDrawerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed inset-y-0 left-0 top-0 h-dvh max-h-dvh w-[min(20rem,85vw)] max-w-none translate-x-0 translate-y-0 grid-cols-1 content-start gap-0 overflow-y-auto rounded-none border-y-0 border-l-0 border-r p-0 sm:rounded-none">
        <DialogHeader className="border-b px-6 py-5 pr-12">
          <DialogTitle>Navegação principal</DialogTitle>
          <DialogDescription className="sr-only">
            Escolha uma área da aplicação.
          </DialogDescription>
        </DialogHeader>
        <nav aria-label="Navegação principal" className="space-y-1 p-3">
          {navigationItems.map(({ to, label, icon: Icon, end }) => (
            <Button
              key={to}
              asChild
              variant="ghost"
              className={cn(
                "h-11 min-h-11 w-full justify-start rounded-lg px-3 text-sm font-medium",
                "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                "[&[aria-current=page]]:bg-primary [&[aria-current=page]]:text-primary-foreground"
              )}
            >
              <NavLink
                to={to}
                end={end}
                onClick={() => onOpenChange(false)}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                {label}
              </NavLink>
            </Button>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
