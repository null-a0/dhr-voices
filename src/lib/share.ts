import { siteConfig } from "@/config/site";
import { toast } from "@/services/toast";

const SHOW_URL_MS = 8000;

/** The phone's share sheet when there is one, otherwise copy the link. */
export async function shareLink(title: string, url: string) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text: `${title} · ${siteConfig.name}`, url });
      return;
    }
  } catch (error) {
    if ((error as { name?: string })?.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied. Paste it anywhere to share.");
  } catch {
    toast(url, SHOW_URL_MS);
  }
}
