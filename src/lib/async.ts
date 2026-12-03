export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Rejects with "timeout" if `promise` takes longer than `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]);
}

/**
 * Runs `task` at most once per key at a time: callers asking for the same key while it runs
 * share its promise.
 */
export function singleFlight<K, V>() {
  const running = new Map<K, Promise<V>>();
  return (key: K, task: () => Promise<V>): Promise<V> => {
    const existing = running.get(key);
    if (existing) return existing;
    const job = task().finally(() => running.delete(key));
    running.set(key, job);
    return job;
  };
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const errorCode = (error: unknown) =>
  String((error as { code?: unknown } | null)?.code ?? "");
