/** بازخورد سراسری برنامه: اعلان (Toast) و تأییدیه — بدون عبور دادن prop از لایه‌ها. */

export interface ToastState { message: string; isError: boolean; }
export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  /** danger = حذف و عملیات برگشت‌ناپذیر (پیش‌فرض) */
  tone?: 'danger' | 'primary';
  resolve: (ok: boolean) => void;
}

let toast: ToastState = { message: '', isError: false };
let confirmReq: ConfirmRequest | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export const subscribeFeedback = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getToast = () => toast;
export const getConfirm = () => confirmReq;

export const showToast = (message: string, isError = false): void => {
  clearTimeout(timer);
  toast = { message, isError };
  emit();
  timer = setTimeout(() => { toast = { message: '', isError: false }; emit(); }, 4000);
};

export const askConfirm = (
  title: string,
  message: string,
  confirmLabel?: string,
  tone: 'danger' | 'primary' = 'danger',
): Promise<boolean> =>
  new Promise<boolean>(resolve => {
    confirmReq?.resolve(false);
    confirmReq = {
      title, message, confirmLabel, tone,
      resolve: ok => { confirmReq = null; emit(); resolve(ok); },
    };
    emit();
  });
