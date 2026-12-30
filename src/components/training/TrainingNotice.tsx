/**
 * What Training keeps, who sees it and for how long (#132). Staff approved these words: a change
 * of substance needs their yes and a new TRAINING_NOTICE_VERSION. Nothing here deletes itself,
 * so the two periods are kept by hand.
 */

const H = 'm-0 pt-2 text-sm font-bold text-dssg-blue';
const P = 'm-0 text-sm text-slate-700';
const UL = 'm-0 pl-5 list-disc text-sm text-slate-700 space-y-1';

export default function TrainingNotice() {
  return (
    <div className="space-y-3">
      <p className={P}>Data Diplomats for Nonprofits, Inc. (DSSG NYC) uses this information to run the program: to match squads, track progress and record completion. We do not sell it, and Training does not send your writing to any AI tool.</p>
      <h2 className={H}>What we keep</h2>
      <ul className={UL}>
        <li>Your sign-in details: email, and your name if you sign in with Google</li>
        <li>Your region, time zone and the times you can meet</li>
        <li>Attendance, checklist progress, written work and feedback, quiz answers and scores, and your completion record</li>
        <li>Help requests and anything you write in them, including accommodation needs. You do not need to share a diagnosis. Just say what you need.</li>
      </ul>
      <h2 className={H}>Who can see it</h2>
      <ul className={UL}>
        <li>Training screens show you as a number, such as Associate 7. Staff keep a private list matching numbers to names.</li>
        <li>Associates: your Fellow sees your attendance, checklist, written work, feedback and quiz scores. Other Associates see only how many in the squad have sent work.</li>
        <li>Staff see attendance, progress, scores, help requests and Fellows' written work. Fellows do not see help requests.</li>
        <li>The few people who manage our systems can open anything stored.</li>
        <li>Our hosting and database providers (Vercel, Supabase), and Google if you sign in with it, handle it for us.</li>
      </ul>
      <h2 className={H}>How long we keep it</h2>
      <ul className={UL}>
        <li>Help requests: deleted within 90 days after your cohort ends.</li>
        <li>Everything else from Training: deleted within 12 months after your cohort ends.</li>
      </ul>
      <h2 className={H}>See, correct or delete it</h2>
      <p className={P}>Email <a className="underline" href="mailto:dssgnyc@gmail.com">dssgnyc@gmail.com</a> from the address you were invited at. We reply within 30 days. Staff delete by hand. Deleting your records ends your place in the cohort and removes your completion record.</p>
    </div>
  );
}
