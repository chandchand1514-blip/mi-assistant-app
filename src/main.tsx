import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Capacitor APKs serve the bundled UI from a local WebView origin. Route
// same-origin /api requests back to the live MI Assistant deployment instead
// of capacitor://localhost or https://localhost. Browser behavior is unchanged.
const isAndroidNativeShell =
  window.location.protocol === 'capacitor:' ||
  window.location.protocol === 'ionic:' ||
  (window.location.hostname === 'localhost' && /Android/i.test(navigator.userAgent));

if (isAndroidNativeShell) {
  const liveApiOrigin = 'https://mi-assistant.vercel.app';
  const nativeFetch = window.fetch.bind(window);

  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    let target: RequestInfo | URL = input;

    if (typeof input === 'string' && input.startsWith('/api/')) {
      target = liveApiOrigin + input;
    } else if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith('/api/')) {
      target = new URL(input.pathname + input.search + input.hash, liveApiOrigin);
    } else if (input instanceof Request) {
      const requestUrl = new URL(input.url);
      if (requestUrl.origin === window.location.origin && requestUrl.pathname.startsWith('/api/')) {
        target = new Request(new URL(requestUrl.pathname + requestUrl.search + requestUrl.hash, liveApiOrigin), input);
      }
    }

    return nativeFetch(target, init);
  }) as typeof window.fetch;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
