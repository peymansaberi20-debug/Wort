import React, { useSyncExternalStore } from 'react';
import { getConfirm, getToast, subscribeFeedback } from '../utils/feedback';
import { Toast } from './Toast';
import { ConfirmDialog } from './trainerUI';

/** تنها محل رندر اعلان‌ها و تأییدیه‌ها؛ یک بار در ریشهٔ برنامه. */
export const FeedbackHost: React.FC = () => {
  const toast = useSyncExternalStore(subscribeFeedback, getToast);
  const req = useSyncExternalStore(subscribeFeedback, getConfirm);
  return (
    <>
      <Toast message={toast.message} isError={toast.isError} />
      {req && (
        <ConfirmDialog
          title={req.title}
          message={req.message}
          confirmLabel={req.confirmLabel}
          tone={req.tone}
          onCancel={() => req.resolve(false)}
          onConfirm={() => req.resolve(true)}
        />
      )}
    </>
  );
};
