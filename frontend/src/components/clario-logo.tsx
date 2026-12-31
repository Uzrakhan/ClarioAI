export function ClarioMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="8.2"
        stroke="currentColor"
        strokeWidth="2.35"
      />
      <path
        d="M12 6.8A5.2 5.2 0 0 1 17.2 12"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
        opacity="0.65"
      />
      <circle cx="12" cy="12" r="2.75" fill="currentColor" />
    </svg>
  );
}
