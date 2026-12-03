"use client";
// Starts what the whole app needs once: sign-in state, community places, the text size and offline support.
import { useEffect } from "react";
import { usePreferences } from "@/hooks/use-stores";
import { startAuth } from "@/services/firebase/auth";
import { connectFirebase } from "@/services/firebase/client";
import {
  refreshCommunityPlaces,
  showSavedCommunityPlaces,
} from "@/services/places/community-places";
import { TEXT_SIZES } from "@/services/preferences";
import { toast } from "@/services/toast";
import { errorMessage } from "@/lib/async";

const isLocalhost = () =>
  ["localhost", "127.0.0.1"].includes(location.hostname);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { textSize } = usePreferences();

  useEffect(() => {
    showSavedCommunityPlaces(); // the device copy first (instant, and offline)
    void startAuth();
    connectFirebase()
      .then(() => refreshCommunityPlaces())
      .catch((error) => {
        console.error(error);
        toast(`Could not connect to Firebase: ${errorMessage(error)}`, 6000);
      });

    // Production only: in development the worker would keep serving old code (e.g. on a phone via the LAN address).
    if (
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production" &&
      !isLocalhost()
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${TEXT_SIZES[textSize] * 100}%`;
  }, [textSize]);

  return children;
}
