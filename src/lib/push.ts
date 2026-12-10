// Avisos no telemóvel (push): o que o telemóvel suporta e como preparar a subscrição.

export type Suporte = 'disponivel' | 'instalar-primeiro' | 'nao-suportado'

export interface Ambiente {
  temServiceWorker: boolean
  temPushManager: boolean
  temNotification: boolean
  eIos: boolean
  /** A app foi aberta pelo ícone no ecrã principal (e não no navegador). */
  emModoApp: boolean
}

/** No iPhone os avisos só existem com a app instalada no ecrã principal. */
export function suporteDeAvisos(a: Ambiente): Suporte {
  if (a.eIos && !a.emModoApp) return 'instalar-primeiro'
  return a.temServiceWorker && a.temPushManager && a.temNotification ? 'disponivel' : 'nao-suportado'
}

export function lerAmbiente(): Ambiente {
  const ua = navigator.userAgent
  const eIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return {
    temServiceWorker: 'serviceWorker' in navigator,
    temPushManager: 'PushManager' in window,
    temNotification: 'Notification' in window,
    eIos,
    emModoApp: standalone || window.matchMedia('(display-mode: standalone)').matches,
  }
}

/** A chave pública (base64 do endereço web) no formato que o navegador pede. */
export function chaveParaBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const texto = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(texto.length))
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i)
  return bytes
}

export interface LinhaSubscricao {
  endpoint: string
  p256dh: string
  auth: string
}

/** Os três valores que a função "avisar" precisa para enviar para este telemóvel. */
export function linhaDaSubscricao(sub: PushSubscriptionJSON): LinhaSubscricao | null {
  const { endpoint, keys } = sub
  if (!endpoint || !keys?.p256dh || !keys.auth) return null
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth }
}
