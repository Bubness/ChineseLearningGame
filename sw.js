const CACHE_NAME = 'chinese-learning-game-v6'
const ASSET_CACHE = [
  'app.html',
  'scoreboard.html',
  'statistics.html',
  'mystyle.css',
  'main.js',
  'gameNew.js',
  'scripts/offlineDataStore.js',
  'scripts/offlineViews.js',
  'scripts/offlineHome.js',
  'scripts/offlineScoreboard.js',
  'scripts/offlineStatistics.js',
  'scripts/learningMode.js',
  'data/gameData.seed.json',
  'hsk4sentences.csv',
  'manifest.json'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSET_CACHE))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
    ))
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return
  }

  const requestUrl = new URL(event.request.url)
  const isLocalDev = requestUrl.hostname === 'localhost' || requestUrl.hostname === '127.0.0.1'

  if (isLocalDev) {
    event.respondWith(fetch(event.request))
    return
  }

  const isDynamicPage = requestUrl.pathname.endsWith('.php')

  if (isDynamicPage) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const responseClone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone))
          return response
        })
        .catch(() => caches.match(event.request))
    )
    return
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached
      }
      return fetch(event.request)
    })
  )
})
