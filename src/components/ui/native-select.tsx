import { ChevronDown } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  function NativeSelect({ className, children, ...props }, ref) {
    return (
      <div className={cn("relative", className)}>
        <select
          ref={ref}
          className="border-input bg-card focus-visible:ring-ring/50 h-11 w-full appearance-none rounded-md border pr-9 pl-3 text-base shadow-xs outline-none focus-visible:ring-[3px] disabled:opacity-50"
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 opacity-60"
        />
      </div>
    );
  },
);

export { NativeSelect };
