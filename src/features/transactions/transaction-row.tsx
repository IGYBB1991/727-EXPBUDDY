import { Repeat, Trash2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";

import type { Category, PaymentMethod } from "@/features/categories/api";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Transaction } from "./model";

const SWIPE_DELETE_PX = 90;
const LONG_PRESS_MS = 550;

// Tap to edit. Swipe left or long-press to delete (the parent confirms).
export function TransactionRow({
  transaction: t,
  category,
  paymentMethod,
  onEdit,
  onDelete,
}: {
  transaction: Transaction;
  category: Category | undefined;
  paymentMethod: PaymentMethod | undefined;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const horizontal = useRef(false);
  const pressTimer = useRef<number | null>(null);
  const suppressClick = useRef(false);

  function clearPress() {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    horizontal.current = false;
    suppressClick.current = false;
    pressTimer.current = window.setTimeout(() => {
      suppressClick.current = true;
      start.current = null;
      onDelete();
    }, LONG_PRESS_MS);
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearPress();
    if (!horizontal.current && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      horizontal.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (horizontal.current) setOffset(Math.min(0, Math.max(dx, -140)));
  }

  function onPointerUp() {
    clearPress();
    if (horizontal.current) {
      suppressClick.current = true;
      if (offset <= -SWIPE_DELETE_PX) onDelete();
    }
    horizontal.current = false;
    start.current = null;
    setOffset(0);
  }

  return (
    <li className="relative overflow-hidden">
      <div
        aria-hidden
        className={cn(
          "bg-destructive text-destructive-foreground absolute inset-y-0 right-0 flex items-center gap-1 px-5 text-sm font-medium transition-opacity",
          offset === 0 ? "opacity-0" : "opacity-100",
        )}
      >
        <Trash2 className="size-4" /> Delete
      </div>
      <button
        type="button"
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          onEdit();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onDelete();
          }
        }}
        style={{ transform: `translateX(${offset}px)`, touchAction: "pan-y" }}
        className={cn(
          "bg-card focus-visible:ring-ring/50 relative flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left select-none focus-visible:ring-[3px] focus-visible:outline-none focus-visible:ring-inset",
          offset === 0 && "transition-transform",
        )}
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-lg"
          style={{ backgroundColor: category ? `${category.color}26` : undefined }}
        >
          {category?.icon ?? "🏷️"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{t.note || category?.name || "Expense"}</span>
          <span className="text-muted-foreground flex items-center gap-1 truncate text-xs">
            {t.note ? <span className="sr-only">, </span> : null}
            {t.note ? category?.name : null}
            {t.note && paymentMethod ? " · " : null}
            {paymentMethod?.name}
            {t.recurring_rule_id && <Repeat aria-label="Recurring" className="size-3" />}
          </span>
        </span>
        <span className="text-sm font-semibold tabular-nums">{formatMoney(t.amount)}</span>
        {/* The visible text is the button's name; this tells screen reader users what it does. */}
        <span className="sr-only">, tap to edit</span>
      </button>
    </li>
  );
}
