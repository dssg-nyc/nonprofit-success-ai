import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Lock, X } from 'lucide-react';
import { givebutterUrl } from './membership';

const MEMBERSHIP_URL = givebutterUrl(import.meta.env.VITE_GIVEBUTTER_MEMBERSHIP_URL);

/**
 * "Available with membership" (#82): opens the Givebutter membership page in a pop-up,
 * with an open-in-new-tab fallback. Access is granted on our side once the payment is
 * matched to the account (docs/learning-hub-open-questions.md).
 */
export default function MembershipButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center justify-center gap-2 py-3 px-4 min-h-11 bg-dssg-orange text-white rounded-xl text-sm font-bold hover:opacity-90 ${className}`}
      >
        <Lock size={16} aria-hidden="true" /> Available with membership
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="membership-title"
        className="w-[min(640px,95vw)] max-h-[90vh] rounded-2xl p-0 backdrop:bg-slate-900/60"
      >
        {open && (
          <div className="flex flex-col h-[min(720px,85vh)]">
            <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-200">
              <div>
                <h2 id="membership-title" className="text-lg font-display font-bold text-dssg-blue">Become a member</h2>
                <p className="text-sm text-slate-600">
                  Membership opens every lesson, badge and certificate. Access starts once your payment is confirmed.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-2 min-h-11 min-w-11 text-slate-500 hover:text-slate-900">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {MEMBERSHIP_URL ? (
              <>
                <iframe title="Givebutter membership" src={MEMBERSHIP_URL} className="flex-1 w-full border-0" allow="payment" />
                <a href={MEMBERSHIP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 p-3 text-sm font-bold text-dssg-blue hover:underline border-t border-slate-200">
                  Open the membership page in a new tab <ExternalLink size={14} aria-hidden="true" />
                </a>
              </>
            ) : (
              <p className="p-6 text-sm text-slate-600">Membership sign-up is not open yet. Please ask the NYC-DSSG team.</p>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
