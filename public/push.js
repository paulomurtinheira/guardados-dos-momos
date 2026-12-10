// Recebe os avisos (push) e abre a app quando se toca neles.
// É carregado pelo service worker da app (importScripts em vite.config.ts).

self.addEventListener('push', (evento) => {
  let dados = {}
  try {
    dados = evento.data ? evento.data.json() : {}
  } catch {
    dados = { corpo: evento.data ? evento.data.text() : '' }
  }
  evento.waitUntil(
    self.registration.showNotification(dados.titulo || 'Guardados dos Momos', {
      body: dados.corpo || '',
      icon: 'pwa-192x192.png',
      badge: 'pwa-64x64.png',
      // Avisos com a mesma etiqueta substituem-se em vez de se acumularem
      tag: dados.etiqueta,
    }),
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const janela of janelas) {
        if ('focus' in janela) return janela.focus()
      }
      return self.clients.openWindow(self.registration.scope)
    })(),
  )
})
