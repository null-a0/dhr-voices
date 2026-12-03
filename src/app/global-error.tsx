"use client";

import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="grid min-h-screen place-items-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-2 text-3xl">Something went wrong</h1>
          <p className="mb-6 text-muted-foreground">The app could not start. Please try again.</p>
          <button onClick={() => retry()} className="min-h-11 cursor-pointer rounded-full bg-primary px-5 font-bold text-white">
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
