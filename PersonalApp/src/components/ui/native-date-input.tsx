import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type NativeDateInputMode = "date" | "month" | "datetime-local";

interface NativeDateInputProps extends Omit<InputProps, "type"> {
  mode?: NativeDateInputMode;
}

export const NativeDateInput = React.forwardRef<HTMLInputElement, NativeDateInputProps>(
  ({ className, mode = "date", ...props }, ref) => {
    return (
      <Input
        ref={ref}
        type={mode}
        className={cn("[color-scheme:light]", className)}
        {...props}
      />
    );
  }
);

NativeDateInput.displayName = "NativeDateInput";
