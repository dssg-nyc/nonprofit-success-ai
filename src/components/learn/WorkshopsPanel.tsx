import { CalendarDays, CalendarPlus } from 'lucide-react';
import { officeHoursBookingUrl, workshopsEmbedUrl } from './workshops';

const embedUrl = workshopsEmbedUrl(import.meta.env.VITE_WORKSHOPS_CALENDAR_EMBED_URL);
const bookingUrl = officeHoursBookingUrl(import.meta.env.VITE_OFFICE_HOURS_BOOKING_URL);

/** The "Book office hours" button. Renders nothing until the booking link is configured. */
export function BookOfficeHoursButton({ className = '' }: { className?: string }) {
  if (!bookingUrl) return null;
  return (
    <a
      href={bookingUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 py-3 px-4 min-h-11 bg-dssg-orange text-white rounded-xl text-sm font-bold hover:bg-dssg-orange-light transition-colors ${className}`}
    >
      <CalendarPlus size={18} aria-hidden="true" />
      Book office hours
    </a>
  );
}

/**
 * Upcoming DSSG workshops: the public "DSSG Workshops" Google Calendar, embedded in agenda
 * view, plus the office-hours booking link. Only the workshops calendar is shown — never a
 * personal calendar.
 */
export default function WorkshopsPanel() {
  return (
    <section aria-labelledby="workshops-heading" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-start gap-3">
        <CalendarDays className="text-dssg-blue shrink-0 mt-0.5" size={20} aria-hidden="true" />
        <div>
          <h2 id="workshops-heading" className="text-lg font-display font-bold text-dssg-blue">
            Live workshops &amp; office hours
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mt-1">
            Every track ends with a live workshop. Bring your questions to weekly office hours, or book a session
            with the DSSG team.
          </p>
        </div>
      </div>

      {embedUrl ? (
        <iframe
          title="Upcoming DSSG workshops"
          src={embedUrl}
          className="w-full h-[420px] rounded-xl border border-slate-100"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
        />
      ) : (
        <p className="text-sm text-slate-500 bg-slate-50 border border-slate-100 rounded-xl p-4">
          The workshop schedule is being set up. Check back soon.
        </p>
      )}

      <BookOfficeHoursButton className="w-full sm:w-auto" />
    </section>
  );
}
