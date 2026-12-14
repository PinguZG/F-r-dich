/// <reference path="../pb_data/types.d.ts" />
// Security-Header auf allen Antworten. Admin-UI (/_/) bekommt keine CSP (eigene Regeln), nur die übrigen Header.
// CSP läuft vorerst als Report-Only: app/index.html hat 2 Inline-<script>-Blöcke (script-src ohne 'unsafe-inline' würde sie blockieren).
// Sobald die Inline-Scripts ausgelagert sind: Header-Namen unten auf 'Content-Security-Policy' ändern.
// Gehört nach /home/pingu/pb/pb_hooks/.

routerUse((e) => {
  const h = e.response.header();
  h.set('Strict-Transport-Security', 'max-age=31536000');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-XSS-Protection', '0');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  const path = e.request.url.path || '';
  if (path !== '/_' && !path.startsWith('/_/')) {
    h.set('Content-Security-Policy-Report-Only', [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self'",
    ].join('; '));
  }
  return e.next();
});
