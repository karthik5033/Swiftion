export function HsrMapThumbnail() {
  return (
    <svg
      viewBox="0 0 88 56"
      className="h-14 w-[88px] shrink-0 rounded-control border border-line bg-mist"
      role="img"
      aria-label="Map thumbnail of HSR Layout Sector 2 delivery route"
    >
      <rect width="88" height="56" fill="#F5F6F4" />
      <path
        d="M0 14H88 M0 32H88 M0 46H88 M18 0V56 M46 0V56 M70 0V56"
        stroke="#E3E5E1"
        strokeWidth="2"
      />
      <path
        d="M22 40 C 34 38, 46 22, 66 18"
        fill="none"
        stroke="#0F6E68"
        strokeWidth="2"
        strokeDasharray="3 2.5"
        strokeLinecap="round"
      />
      <circle cx="22" cy="40" r="3.5" fill="#1A1D21" />
      <circle cx="66" cy="18" r="4.5" fill="#0F6E68" />
      <circle cx="66" cy="18" r="2" fill="#FFFFFF" />
    </svg>
  )
}
