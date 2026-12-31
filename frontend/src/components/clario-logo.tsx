export function ClarioMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16.8 6.8a7.3 7.3 0 1 0 0 10.4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M17.5 8.8c.35 1.9 1.15 2.75 3.1 3.2-1.95.45-2.75 1.3-3.1 3.2-.35-1.9-1.15-2.75-3.1-3.2 1.95-.45 2.75-1.3 3.1-3.2Z"
        fill="currentColor"
      />
    </svg>
  );
}
