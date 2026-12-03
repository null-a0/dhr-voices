// One short message at a time, at the bottom of the screen.
export interface ToastMessage {
  id: number;
  text: string;
}

const DEFAULT_MS = 3400;
let current: ToastMessage | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export const toastStore = {
  get: () => current,
  getServer: (): ToastMessage | null => null,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function toast(text: string, ms = DEFAULT_MS) {
  current = { id: nextId++, text };
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, ms);
}
