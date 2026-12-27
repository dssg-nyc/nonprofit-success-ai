/// <reference types="vite/client" />

// Only VITE_-prefixed vars reach the client bundle. Anything declared here is public by
// definition — never declare a model key or a Supabase service-role key in this interface.
interface ImportMetaEnv {
  // The anon key is public by design: RLS is what constrains it, not secrecy.
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  // Learning Hub (#82): public Google Calendar links. Optional; /learn shows a placeholder without them.
  readonly VITE_WORKSHOPS_CALENDAR_EMBED_URL?: string;
  readonly VITE_OFFICE_HOURS_BOOKING_URL?: string;
  /** Givebutter membership page for Learning Hub lessons (https, givebutter.com only). */
  readonly VITE_GIVEBUTTER_MEMBERSHIP_URL?: string;
  /** 'true' shows the Volunteers tab and /volunteer (#108). Leave unset until launch. */
  readonly VITE_VOLUNTEERS_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
