import * as Icons from "lucide-react";
import { HelpCircle } from "lucide-react";

export function DynamicIcon({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  if (!name) return <HelpCircle className={className} />;
  const Icon = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name];
  if (!Icon) return <HelpCircle className={className} />;
  return <Icon className={className} />;
}
