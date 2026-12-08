/**
 * A lightweight, dependency-free WhatsApp-style phone-in-chat glyph.
 * Shares currentColor so it works on the footer's dark and green surfaces.
 */
export function WhatsAppIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2.75c-5.1 0-9.25 4.05-9.25 9.05 0 1.75.51 3.45 1.48 4.91L3 21.25l4.7-1.49A9.4 9.4 0 0 0 12 20.8c5.1 0 9.25-4.05 9.25-9.05S17.1 2.75 12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M8.05 7.4c.24-.33.47-.4.74-.4h.57c.25 0 .43.07.56.35l.89 1.85c.13.28.09.48-.09.69l-.72.82c.68 1.15 1.56 2.03 2.7 2.7l.83-.7c.2-.18.41-.22.7-.1l1.86.87c.27.13.34.32.34.56v.58c0 .27-.08.51-.4.74-.48.33-1.4.56-2.48.26-2.14-.59-4.85-3.3-5.46-5.42-.3-1.05-.06-1.99.26-2.45Z"
        fill="currentColor"
      />
    </svg>
  );
}
