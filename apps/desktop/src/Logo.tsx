/**
 * The Plonk P: lime on dark, ink on bright, with its pink block (brand kit, `plonk-symbol-colour`). It sits in the
 * title bar and nowhere else in the app.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="20 4 216 248" role="img" aria-label="Plonk" className={className}>
      <path
        fill="var(--app-accent)"
        fillRule="evenodd"
        d="M44 244A14 14 0 0 1 30 230L30 26A14 14 0 0 1 44 12L180 12A46 46 0 0 1 226 58L226 114A46 46 0 0 1 180 160L98 160L98 230A14 14 0 0 1 84 244ZM98 64A8 8 0 0 1 106 56L150 56A8 8 0 0 1 158 64L158 108A8 8 0 0 1 150 116L106 116A8 8 0 0 1 98 108Z"
      />
      <path
        fill="var(--pink)"
        fillRule="evenodd"
        d="M164.72 178.99A8 8 0 0 1 174.51 173.33L217.01 184.72A8 8 0 0 1 222.67 194.51L211.28 237.01A8 8 0 0 1 201.49 242.67L158.99 231.28A8 8 0 0 1 153.33 221.49Z"
      />
    </svg>
  );
}
