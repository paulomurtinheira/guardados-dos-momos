// Uma chuva curta de corações, para dar vida a um gesto (riscar um item, receber um presente).
// Não faz nada se a pessoa pediu "reduzir movimento" no telemóvel.

const EMOJIS = ['💗', '💖', '💕', '✨', '🌸']

export function confetti(origem?: { x: number; y: number }): void {
  if (typeof document === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const x = origem?.x ?? window.innerWidth / 2
  const y = origem?.y ?? window.innerHeight / 2

  for (let i = 0; i < 12; i++) {
    const peca = document.createElement('span')
    peca.className = 'confetti'
    peca.textContent = EMOJIS[i % EMOJIS.length]
    peca.style.left = `${x}px`
    peca.style.top = `${y}px`
    peca.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 220)}px`)
    peca.style.setProperty('--dy', `${Math.round(-40 - Math.random() * 120)}px`)
    peca.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 120)}deg`)
    peca.setAttribute('aria-hidden', 'true')
    document.body.appendChild(peca)
    peca.addEventListener('animationend', () => peca.remove(), { once: true })
  }
}
