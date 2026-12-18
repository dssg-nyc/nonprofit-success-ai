/** Small pieces the admin screens share. */

export function Badge({ label, className }: { label: string; className: string }) {
  return (
    <span className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-[0.1em] border ${className}`}>
      {label}
    </span>
  );
}
