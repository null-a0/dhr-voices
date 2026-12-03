// Shared-cache reads and writes are an optimisation: they must never break or slow down a page.
import { errorCode, errorMessage, withTimeout } from "@/lib/async";
import { isOnlineBackendReady } from "@/services/firebase/client";

const DEFAULT_TIMEOUT_MS = 8000;

/** Runs `read` if the backend is reachable; on failure or timeout returns `fallback`. */
export async function cachedRead<T>(label: string, fallback: T, read: () => Promise<T>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  if (!isOnlineBackendReady()) return fallback;
  try {
    return await withTimeout(read(), timeoutMs);
  } catch (error) {
    warn(`read ${label}`, error);
    return fallback;
  }
}

/** Runs `write` if the backend is reachable; failures are logged, never thrown. */
export async function cachedWrite(label: string, write: () => Promise<unknown>): Promise<void> {
  if (!isOnlineBackendReady()) return;
  try {
    await write();
  } catch (error) {
    warn(`save ${label}`, error);
  }
}

function warn(action: string, error: unknown) {
  console.warn(`[shared cache] ${action}:`, errorCode(error) || errorMessage(error));
}
