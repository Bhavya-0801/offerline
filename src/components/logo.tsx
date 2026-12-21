export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#050505" />
      <circle cx="14" cy="16" r="6.5" fill="none" stroke="#ECE6DC" strokeWidth="3" />
      <path d="M20.5 16H27" stroke="#ECE6DC" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="font-semibold text-[15px] tracking-tight text-[#050505]">Offerline</span>
    </span>
  );
}
