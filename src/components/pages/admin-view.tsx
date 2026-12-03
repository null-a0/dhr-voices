"use client";
import { ImpactPanel } from "@/components/admin/impact-panel";
import { StageAudioPanel } from "@/components/admin/stage-audio-panel";
import { HeritageTranslationsPanel } from "@/components/admin/heritage-translations-panel";
import { ModelCheckPanel } from "@/components/admin/model-check";
import { ReviewQueue } from "@/components/admin/review-queue";
import { Section } from "@/components/shared/section";
import { useAuth } from "@/hooks/use-stores";
import { AuthLoading, SignInPrompt } from "./sign-in-prompt";

export function AdminView() {
  const { user, ready, isAdmin } = useAuth();
  if (!ready) return <AuthLoading />;
  if (!user) {
    return (
      <SignInPrompt title="Admin" label="Sign in">
        <p>Sign in with the admin Google account.</p>
      </SignInPrompt>
    );
  }
  if (!isAdmin) {
    return (
      <Section narrow>
        <h2 className="mb-2">Admin</h2>
        <p>
          This account is not an admin. Add your email to ADMIN_EMAILS in
          src/config/app.ts and to firestore.rules.
        </p>
      </Section>
    );
  }
  return (
    <>
      <Section>
        <ImpactPanel />
      </Section>
      <Section tint>
        <StageAudioPanel />
      </Section>
      <Section>
        <ReviewQueue />
      </Section>
      <Section>
        <ModelCheckPanel />
      </Section>
      <Section tint>
        <HeritageTranslationsPanel />
      </Section>
    </>
  );
}
