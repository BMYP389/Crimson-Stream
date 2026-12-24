// Service worker for the phone app. It only makes the page installable.
// Every request goes to the network, so the site never serves an old page.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
