import { Trash2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import { formatMoney, todayInSingapore } from "@/lib/format";
import { readPref, writePref } from "@/lib/local-pref";
import { fromCents, parseAmountInput } from "@/lib/money";
import { useAddTransaction, useCategoryUsage, useDeleteTransaction, useUpdateTransaction } from "./api";
import { ExpenseForm, type ExpenseValues } from "./expense-form";
import { mostUsedFirst, type Transaction } from "./model";

type SheetState = { mode: "closed" } | { mode: "add" } | { mode: "edit"; transaction: Transaction };

type ExpenseSheetApi = {
  openAdd: () => void;
  openEdit: (t: Transaction) => void;
  requestDelete: (t: Transaction) => void;
};

const ExpenseSheetContext = createContext<ExpenseSheetApi | null>(null);

export function useExpenseSheet(): ExpenseSheetApi {
  const api = useContext(ExpenseSheetContext);
  if (!api) throw new Error("useExpenseSheet must be used inside <ExpenseSheetProvider>");
  return api;
}

const LAST_METHOD = "last-payment-method";

export function ExpenseSheetProvider({ children }: { children: ReactNode }) {
  // The "Add expense" shortcut on the installed app's icon opens /?add=1.
  const [state, setState] = useState<SheetState>(() =>
    new URLSearchParams(window.location.search).get("add") === "1" ? { mode: "add" } : { mode: "closed" },
  );
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("add")) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, []);
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const categories = useCategories();
  const methods = usePaymentMethods();
  const usage = useCategoryUsage();
  const add = useAddTransaction();
  const update = useUpdateTransaction();
  const remove = useDeleteTransaction();
  const toast = useToast();

  const openAdd = useCallback(() => setState({ mode: "add" }), []);
  const openEdit = useCallback((t: Transaction) => setState({ mode: "edit", transaction: t }), []);
  const requestDelete = useCallback((t: Transaction) => setToDelete(t), []);
  const api = useMemo(() => ({ openAdd, openEdit, requestDelete }), [openAdd, openEdit, requestDelete]);
  const close = () => setState({ mode: "closed" });

  const editing = state.mode === "edit" ? state.transaction : null;
  // Archived categories and methods are hidden, except the one an existing
  // expense already uses.
  const activeCategories = (categories.data ?? []).filter(
    (c) => !c.archived || c.id === editing?.category_id,
  );
  const ordered = mostUsedFirst(activeCategories, usage.data ?? []);
  const activeMethods = (methods.data ?? []).filter(
    (m) => !m.archived || m.id === editing?.payment_method_id,
  );

  function handleAdd(values: ExpenseValues) {
    const id = crypto.randomUUID();
    const amount = fromCents(parseAmountInput(values.amount)!);
    writePref(LAST_METHOD, values.paymentMethodId);
    // Saves in the background: the list updates straight away.
    const saving = add.mutateAsync({
      id,
      amount,
      category_id: values.categoryId,
      payment_method_id: values.paymentMethodId,
      txn_date: values.txnDate,
      note: values.note || null,
    });
    saving.catch(() => toast({ message: "Couldn't save that expense. Please try again.", tone: "error" }));
    close();
    const category = categories.data?.find((c) => c.id === values.categoryId);
    toast({
      message: `Saved ${formatMoney(amount)}${category ? ` · ${category.name}` : ""}`,
      action: {
        label: "Undo",
        onClick: async () => {
          // Wait for the save to land so the undo can't arrive first.
          try {
            await saving;
          } catch {
            return;
          }
          remove.mutate(id);
        },
      },
    });
  }

  function handleEdit(t: Transaction, values: ExpenseValues) {
    update.mutate(
      {
        id: t.id,
        previous: t,
        changes: {
          amount: fromCents(parseAmountInput(values.amount)!),
          category_id: values.categoryId,
          payment_method_id: values.paymentMethodId,
          txn_date: values.txnDate,
          note: values.note || null,
        },
      },
      { onError: () => toast({ message: "Couldn't save your changes. Please try again.", tone: "error" }) },
    );
    close();
    toast({ message: "Changes saved", duration: 2500 });
  }

  function confirmDelete(t: Transaction) {
    remove.mutate(t.id, {
      onError: () => toast({ message: "Couldn't delete that expense. Please try again.", tone: "error" }),
    });
    setToDelete(null);
    close();
    toast({ message: `Deleted ${formatMoney(t.amount)}`, duration: 2500 });
  }

  const lastMethod = readPref(LAST_METHOD);
  const defaultMethod = activeMethods.some((m) => m.id === lastMethod) ? lastMethod : null;

  return (
    <ExpenseSheetContext.Provider value={api}>
      {children}
      <Sheet open={state.mode !== "closed"} onOpenChange={(open) => !open && close()}>
        {state.mode !== "closed" && (
          <SheetContent title={editing ? "Edit expense" : "Add expense"}>
            {categories.isPending || methods.isPending ? (
              <p className="text-muted-foreground py-8 text-center text-sm">Loading…</p>
            ) : (
              <ExpenseForm
                key={editing?.id ?? "new"}
                categories={ordered}
                paymentMethods={activeMethods}
                submitLabel={editing ? "Save changes" : "Save"}
                defaultValues={
                  editing
                    ? {
                        amount: Number(editing.amount).toFixed(2),
                        categoryId: editing.category_id,
                        txnDate: editing.txn_date,
                        paymentMethodId: editing.payment_method_id,
                        note: editing.note ?? "",
                      }
                    : {
                        amount: "",
                        categoryId: ordered[0]?.id ?? "",
                        txnDate: todayInSingapore(),
                        paymentMethodId: defaultMethod,
                        note: "",
                      }
                }
                onSubmit={(values) => (editing ? handleEdit(editing, values) : handleAdd(values))}
                extraActions={
                  editing && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      aria-label="Delete expense"
                      onClick={() => setToDelete(editing)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )
                }
              />
            )}
          </SheetContent>
        )}
      </Sheet>
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this expense?"
        description={
          toDelete
            ? `${formatMoney(toDelete.amount)}${toDelete.note ? ` · ${toDelete.note}` : ""}. This can't be undone.`
            : ""
        }
        confirmLabel="Delete"
        onConfirm={() => toDelete && confirmDelete(toDelete)}
      />
    </ExpenseSheetContext.Provider>
  );
}
