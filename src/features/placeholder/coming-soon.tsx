import type { LucideIcon } from "lucide-react";

export function ComingSoon({ title, icon: Icon, text }: { title: string; icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
        <Icon aria-hidden className="text-muted-foreground size-8" />
        <p className="text-muted-foreground text-sm">{text}</p>
      </div>
    </div>
  );
}
