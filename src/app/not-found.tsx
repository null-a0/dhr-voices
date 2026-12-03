import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/shared/section";

export default function NotFound() {
  return (
    <Section narrow className="text-center">
      <div className="sign mx-auto mb-6 w-fit">
        <b>Wrong platform</b>
        <small>ERROR 404</small>
      </div>
      <h2 className="mb-2">This page isn&apos;t on the line</h2>
      <p className="mb-6 text-muted-foreground">The page you are looking for does not exist or might have been moved.</p>
      <Link href="/" className={buttonVariants()}>
        Back to the route
      </Link>
    </Section>
  );
}
