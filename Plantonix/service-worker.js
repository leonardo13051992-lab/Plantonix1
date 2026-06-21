// ============================================
// service-worker.js - FUNCIONA OFFLINE (PWA)
// ============================================

// ===== NOME DO CACHE =====
// Quando você atualizar o app, mude este número para forçar atualização
const CACHE_NAME = 'plantonix-v6.0';

// ===== ARQUIVOS PARA SALVAR OFFLINE =====
const ASSETS = [
    '/',
    '/index.html',
    '/styles.css',
    '/js/app.js',
    '/js/firebase.js',
    '/js/auth.js',
    '/js/firestore.js',
    '/manifest.json',
    // Bibliotecas externas (CDN)
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js'
];

// ===== QUANDO O APP É INSTALADO =====
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('📦 Cache do PLANTONIX instalado');
                return cache.addAll(ASSETS);
            })
            .catch(err => {
                console.warn('⚠️ Erro ao instalar cache:', err);
            })
    );
    // Força o service worker a ativar imediatamente
    self.skipWaiting();
});

// ===== QUANDO O APP É ATIVADO =====
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    // Remove caches antigos (de versões anteriores)
                    if (cacheName !== CACHE_NAME) {
                        console.log('🗑️ Removendo cache antigo:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    // Toma controle de todas as abas abertas
    self.clients.claim();
});

// ===== INTERCEPTA REQUISIÇÕES (CARREGA DO CACHE) =====
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(cachedResponse => {
                // Se tem no cache, retorna do cache (rápido!)
                if (cachedResponse) {
                    return cachedResponse;
                }
                
                // Se não tem no cache, busca na internet
                return fetch(event.request)
                    .then(response => {
                        // Não cachear requisições do Firebase (são dinâmicas)
                        if (event.request.url.includes('firebase') || 
                            event.request.url.includes('googleapis')) {
                            return response;
                        }
                        
                        // Cachear outros recursos
                        const responseClone = response.clone();
                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(event.request, responseClone);
                            })
                            .catch(err => {
                                console.warn('⚠️ Erro ao cachear:', err);
                            });
                        return response;
                    })
                    .catch(() => {
                        // Se offline e não tem cache, mostra a página inicial
                        return caches.match('/index.html');
                    });
            })
    );
});

// ===== NOTIFICAÇÕES PUSH (OPCIONAL) =====
self.addEventListener('push', event => {
    const data = event.data ? event.data.json() : {};
    const title = data.title || 'PLANTONIX';
    const options = {
        body: data.body || 'Nova atualização disponível!',
        icon: '/assets/icon-192.png',
        badge: '/assets/icon-72.png',
        vibrate: [200, 100, 200]
    };
    
    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

console.log('📱 Service Worker do PLANTONIX carregado!');