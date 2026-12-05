import { Switch as SwitchPrimitive } from "radix-ui";
import * as React from "react";

import { cn } from "@/lib/utils";

// An on/off switch. The visible track is small, but the button around it is
// 44px tall so it is easy to tap.
const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentProps<typeof SwitchPrimitive.Root>
>(function Switch({ className, ...props }, ref) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        "group focus-visible:ring-ring/50 inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="bg-input group-data-[state=checked]:bg-primary flex h-6 w-11 items-center rounded-full p-0.5 transition-colors">
        <SwitchPrimitive.Thumb className="bg-card block size-5 rounded-full shadow transition-transform data-[state=checked]:translate-x-5" />
      </span>
    </SwitchPrimitive.Root>
  );
});

export { Switch };
