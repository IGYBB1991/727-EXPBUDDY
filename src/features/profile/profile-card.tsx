import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import type { Tables } from "@/lib/database.types";
import { db } from "@/lib/supabase";

type Profile = Tables<"profiles">;
const profileKey = ["profile"] as const;

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await db().from("profiles").select("*").single();
      if (error) throw error;
      return data;
    },
  });
}

const schema = z.object({
  displayName: z.string().trim().min(1, "Enter a name").max(60, "Keep it under 60 characters"),
});
type Values = z.infer<typeof schema>;

export function ProfileCard({ email }: { email: string }) {
  const profile = useProfile();
  const qc = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: async (displayName: string) => {
      const { error } = await db()
        .from("profiles")
        .update({ display_name: displayName })
        .eq("id", profile.data!.id);
      if (error) throw error;
    },
    onMutate: (displayName) => {
      const before = qc.getQueryData<Profile>(profileKey);
      if (before) qc.setQueryData(profileKey, { ...before, display_name: displayName });
      return { before };
    },
    onError: (_e: unknown, _v, ctx) => {
      qc.setQueryData(profileKey, ctx?.before);
      toast({ message: "Couldn't save your name. Please try again.", tone: "error" });
    },
    onSuccess: () => toast({ message: "Name saved" }),
    onSettled: () => qc.invalidateQueries({ queryKey: profileKey }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Signed in as {email}</CardDescription>
      </CardHeader>
      <CardContent>
        {profile.isPending ? (
          <Skeleton className="h-20" />
        ) : profile.isError ? (
          <p className="text-destructive text-sm">Couldn't load your profile.</p>
        ) : (
          <NameForm
            key={profile.data.display_name}
            defaultName={profile.data.display_name}
            onSave={(name) => save.mutate(name)}
          />
        )}
      </CardContent>
    </Card>
  );
}

function NameForm({ defaultName, onSave }: { defaultName: string; onSave: (name: string) => void }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: defaultName },
  });
  const error = form.formState.errors.displayName?.message;
  return (
    <form
      onSubmit={form.handleSubmit((v) => onSave(v.displayName))}
      className="flex flex-col gap-2"
      noValidate
    >
      <Label htmlFor="display-name">Your name</Label>
      <div className="flex gap-2">
        <Input
          id="display-name"
          autoComplete="name"
          className="flex-1"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "display-name-error" : undefined}
          {...form.register("displayName")}
        />
        <Button type="submit" variant="outline" disabled={!form.formState.isDirty}>
          Save
        </Button>
      </div>
      {error && (
        <p id="display-name-error" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
