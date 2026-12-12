import React from 'react';

interface ToastProps {
  message: string;
  isError?: boolean;
}

export const Toast: React.FC<ToastProps> = ({ message, isError }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[2500] max-w-md w-[90%] pointer-events-none animate-bounce-subtle"
    >
      <div
        className={`px-4 py-3 rounded-2xl text-xs md:text-sm font-bold shadow-lg border text-center ${
          isError
            ? 'bg-danger-soft text-danger border-danger'
            : 'bg-emerald-50 text-emerald-700 border-emerald-600 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-500'
        }`}
      >
        {message}
      </div>
    </div>
  );
};
