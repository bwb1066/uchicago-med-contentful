// Small inline icons for nav items (Contentful navItem.icon).
export default function Icon({ name }: { name?: string }) {
  const common = { "aria-hidden": true, width: 18, height: 18, viewBox: "0 0 24 24", className: "icon" } as const;
  switch (name) {
    case "user":
      return <svg {...common} fill="currentColor"><circle cx="12" cy="7.5" r="4.5" /><path d="M3.5 21c0-4.4 3.8-7.5 8.5-7.5s8.5 3.1 8.5 7.5z" /></svg>;
    case "monster":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 9 3.5 4.5 8 7M19 9l1.5-4.5L16 7" /><rect x="4.5" y="7" width="15" height="13" rx="6" />
          <circle cx="9.5" cy="12.5" r="1.2" fill="currentColor" /><circle cx="14.5" cy="12.5" r="1.2" fill="currentColor" /><path d="M9.5 16.5c1.5 1 3.5 1 5 0" />
        </svg>
      );
    case "search":
      return <svg {...common} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.8-4.8" /></svg>;
    default:
      return null;
  }
}
