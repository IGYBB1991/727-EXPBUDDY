import * as React from "react";

import { cn } from "@/lib/utils";

// React 18 needs forwardRef so form libraries (React Hook Form) can reach the
// underlying <input>.
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(function Input(
  { className, type, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "border-input bg-card placeholder:text-muted-foreground focus-visible:ring-ring/50 aria-invalid:border-destructive flex h-11 w-full min-w-0 rounded-md border px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
});

export { Input };
