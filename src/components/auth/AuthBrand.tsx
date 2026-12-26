/** The brand panel beside the sign-in and password forms. Decorative apart from its two lines. */
export default function AuthBrand() {
  return (
    <aside className="auth-brand">
      <p className="auth-brand-kicker">Nonprofit Success Portal</p>
      <p className="auth-brand-title">
        Scope.
        <br />
        Build.
        <br />
        Hand off.
      </p>
      <div className="auth-sun" aria-hidden="true" />
      <div className="auth-grid" aria-hidden="true" />
    </aside>
  );
}
