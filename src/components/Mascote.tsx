/** O coração com carinha que vive no contador do Início. */
export function Mascote() {
  return (
    <svg className="hero-mascote" viewBox="0 0 120 112" aria-hidden="true">
      <path
        d="M60 104C14 72 6 48 6 33 6 16 19 6 34 6c11 0 21 6 26 16C65 12 75 6 86 6c15 0 28 10 28 27 0 15-8 39-54 71Z"
        fill="#fff"
        stroke="var(--tinta-fixa)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="46" r="5" fill="var(--tinta-fixa)" />
      <circle cx="78" cy="46" r="5" fill="var(--tinta-fixa)" />
      <ellipse cx="32" cy="58" rx="8" ry="5" fill="#ff8fb8" />
      <ellipse cx="88" cy="58" rx="8" ry="5" fill="#ff8fb8" />
      <path
        d="M50 60q10 12 20 0"
        fill="none"
        stroke="var(--tinta-fixa)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  )
}
