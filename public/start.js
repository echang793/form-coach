// Lets the app open without a connection, for gyms with no signal.
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Offline use is off', e)); });
