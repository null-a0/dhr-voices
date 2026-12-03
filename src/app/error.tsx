"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/shared/section";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Section narrow>
      <h2 className="mb-2">Something went wrong</h2>
      <p className="mb-6 text-muted-foreground">{error.message || "An unexpected error occurred. Please try again."}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to the route
        </Link>
      </div>
    </Section>
  );
}
