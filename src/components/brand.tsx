import Link from "next/link";

/** The PeerED mark: two people whose shoulders make an open book (the same drawing as src/app/icon.svg). */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className="shrink-0" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#0047AB"/>
      <circle cx="13.400" cy="12.800" r="3.700" fill="#fff"/>
      <path d="M19.300 31.500c-2.900-2.400-6.700-3.300-11.300-3.300V18.800c4.700 0 8.600 1 11.300 3.400z" fill="#fff"/>
      <circle cx="26.600" cy="12.800" r="3.700" fill="#FDB813"/>
      <path d="M20.700 31.500c2.900-2.400 6.700-3.300 11.300-3.300V18.800c-4.700 0-8.600 1-11.300 3.400z" fill="#FDB813"/>
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="flex w-fit items-center gap-2.5 rounded-xl no-underline">
      <Mark />
      <span className="text-xl font-bold leading-none tracking-[-0.03em] text-ink">PeerED</span>
    </Link>
  );
}
