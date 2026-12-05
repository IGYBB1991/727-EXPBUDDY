import { X } from "lucide-react";
import { Toast as ToastPrimitive } from "radix-ui";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

type ToastAction = { label: string; onClick: () => void };
type ToastItem = {
  id: number;
  message: string;
  action?: ToastAction;
  duration: number;
  tone: "default" | "error";
};
type ShowToast = (t: {
  message: string;
  action?: ToastAction;
  duration?: number;
  tone?: ToastItem["tone"];
}) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const show = useCallback<ShowToast>(({ message, action, duration = 5000, tone = "default" }) => {
    // One at a time keeps the screen calm; a new one replaces the old.
    setToasts([{ id: nextId++, message, action, duration, tone }]);
  }, []);
  const dismiss = (id: number) => setToasts((all) => all.filter((t) => t.id !== id));
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      <ToastPrimitive.Provider swipeDirection="down">
        {children}
        {toasts.map((t) => (
          <ToastPrimitive.Root
            key={t.id}
            duration={t.duration}
            onOpenChange={(open) => !open && dismiss(t.id)}
            className={cn(
              "bg-foreground text-background flex items-center gap-3 rounded-xl border py-2 pr-2 pl-4 text-sm shadow-lg",
              t.tone === "error" && "bg-destructive text-destructive-foreground",
            )}
          >
            <ToastPrimitive.Description className="flex-1">{t.message}</ToastPrimitive.Description>
            {t.action && (
              <ToastPrimitive.Action
                altText={t.action.label}
                onClick={t.action.onClick}
                className="focus-visible:ring-ring/50 h-11 rounded-md px-3 font-semibold underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:outline-none"
              >
                {t.action.label}
              </ToastPrimitive.Action>
            )}
            <ToastPrimitive.Close
              aria-label="Dismiss"
              className="flex size-11 items-center justify-center rounded-md opacity-70 hover:opacity-100"
            >
              <X className="size-4" />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="fixed inset-x-0 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-4 outline-none md:bottom-6" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
