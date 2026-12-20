import { useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info' | 'error';
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const tone = toast.tone || 'success';
  const style =
    tone === 'error'
      ? 'bg-[#7B141A] border-[#F6B6A5] text-[#FFF8E7]'
      : tone === 'info'
        ? 'bg-[#120B38] border-[#CBA7F5] text-[#FFF8E7]'
        : 'bg-[#D2F27D] border-[#120B38] text-[#120B38]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-2rem)] sm:max-w-md w-auto rounded-2xl border-3 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-extrabold mood-comic-card ${style}`}
    >
      {tone === 'error' ? (
        <AlertTriangle className="w-4 h-4 shrink-0" />
      ) : tone === 'info' ? (
        <Info className="w-4 h-4 shrink-0 text-[#F8CA48]" />
      ) : (
        <CheckCircle2 className="w-4 h-4 shrink-0" />
      )}
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 opacity-70 hover:opacity-100 shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
