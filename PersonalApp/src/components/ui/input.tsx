import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, onMouseDown, ...props }, ref) => {
    const shouldOpenPickerOnFullClick =
      type === "date" || type === "month" || type === "datetime-local";

    function handleMouseDown(event: React.MouseEvent<HTMLInputElement>) {
      onMouseDown?.(event);
      if (event.defaultPrevented || !shouldOpenPickerOnFullClick) return;

      const input = event.currentTarget as HTMLInputElement & {
        showPicker?: () => void;
      };
      if (typeof input.showPicker === "function") {
        try {
          input.showPicker();
        } catch {
          // Some browsers may block programmatic opening even on user gesture.
        }
      }
    }

    return (
      <input
        type={type}
        className={cn(
          "flex h-10 max-lg:min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        onMouseDown={handleMouseDown}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
