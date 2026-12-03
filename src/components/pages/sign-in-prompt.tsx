"use client";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/async";
import { signIn } from "@/services/firebase/auth";
import { toast } from "@/services/toast";

export function SignInPrompt({ title, children, label = "Sign in with Google" }: { title: string; children: React.ReactNode; label?: string }) {
  return (
    <Section narrow>
      <h2 className="mb-2">{title}</h2>
      <div className="mb-4">{children}</div>
      <Button size="lg" onClick={() => signIn().catch((error) => toast(errorMessage(error)))}>
        {label}
      </Button>
    </Section>
  );
}

export function AuthLoading() {
  return (
    <Section narrow>
      <p className="text-muted-foreground">Checking your sign-in…</p>
    </Section>
  );
}
