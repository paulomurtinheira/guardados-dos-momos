import { useSyncExternalStore } from 'react'

function subscrever(aoMudar: () => void) {
  window.addEventListener('online', aoMudar)
  window.addEventListener('offline', aoMudar)
  return () => {
    window.removeEventListener('online', aoMudar)
    window.removeEventListener('offline', aoMudar)
  }
}

/** false quando o telemóvel está sem internet. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscrever, () => navigator.onLine, () => true)
}
