"use client";

import { useActionState } from "react";
import { adminLogin, type AdminFormState } from "@/app/admin/actions";
import { PasswordInput } from "@/components/forms/password-input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/button";
import { describedBy, Field, inputClass } from "@/components/ui/field";

export function AdminLoginForm() {
  const [state, action] = useActionState<AdminFormState, FormData>(adminLogin, {});
  const err = (field: string) => state.errors?.[field]?.[0];

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.message ? <Alert tone="error" title={state.message} /> : null}
      <Field id="email" label="E-mail" error={err("email")}>
        <input
          id="email"
          name="email"
          type="email"
          defaultValue={state.values?.email}
          autoComplete="username"
          inputMode="email"
          required
          aria-invalid={err("email") ? true : undefined}
          aria-describedby={describedBy("email", err("email"))}
          className={inputClass}
        />
      </Field>
      <PasswordInput autoComplete="current-password" error={err("password")} />
      <SubmitButton pendingLabel="Entrando…" className="mt-1 min-h-12 w-full">
        Entrar
      </SubmitButton>
    </form>
  );
}
