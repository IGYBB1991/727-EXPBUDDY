import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, Wallet } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
});
type Values = z.infer<typeof schema>;

export type SendLink = (email: string) => Promise<{ error: string | null }>;

export function SignInPage({ sendLink }: { sendLink: SendLink }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  async function onSubmit(values: Values) {
    setServerError(null);
    const { error } = await sendLink(values.email);
    if (error) setServerError(error);
    else setSentTo(values.email);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-4">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="bg-primary/10 text-primary mb-2 flex size-12 items-center justify-center rounded-full">
            {sentTo ? <Mail aria-hidden className="size-6" /> : <Wallet aria-hidden className="size-6" />}
          </div>
          <CardTitle className="text-xl">{sentTo ? "Check your email" : "Sign in to ExpBuddy"}</CardTitle>
          <CardDescription>
            {sentTo ? (
              <>
                We sent a sign-in link to <strong className="text-foreground">{sentTo}</strong>. Open it to
                continue.
              </>
            ) : (
              "We'll email you a link. No password needed."
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sentTo ? (
            <Button variant="outline" className="w-full" onClick={() => setSentTo(null)}>
              Use a different email
            </Button>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  aria-invalid={form.formState.errors.email ? true : undefined}
                  aria-describedby={form.formState.errors.email ? "email-error" : undefined}
                  {...form.register("email")}
                />
                {form.formState.errors.email && (
                  <p id="email-error" className="text-destructive text-sm">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>
              {serverError && (
                <p role="alert" className="text-destructive text-sm">
                  {serverError}
                </p>
              )}
              <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
                Email me a sign-in link
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
