// Inline SVG ikonlar (dekoratif: aria-hidden). Marka bağımsız.
const svg = (body: string, vb = '0 0 24 24', cls = 'icon') =>
  `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  phone: svg(
    '<path d="M5.2 3.5h3.1l1.6 4.3-2.1 1.4a11.5 11.5 0 0 0 7 7l1.4-2.1 4.3 1.6v3.1a1.7 1.7 0 0 1-1.8 1.7A16.6 16.6 0 0 1 3.5 5.3a1.7 1.7 0 0 1 1.7-1.8Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  ),
  whatsapp: svg(
    '<path fill="currentColor" d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z"/>',
  ),
  arrowRight: svg('<path d="M4 12h15m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  arrowDown: svg('<path d="M12 4v15m-5-5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  arrowUp: svg('<path d="M12 20V5m-5 5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  download: svg('<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'),
  sun: svg('<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'),
  moon: svg('<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'),
  drag: svg('<path d="M8 8 4 12l4 4M16 8l4 4-4 4M4 12h16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  pause: svg('<path d="M9 6v12M15 6v12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>', '0 0 24 24', 'icon icon--pause'),
  play: svg('<path d="M8 5.5v13l10-6.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>', '0 0 24 24', 'icon icon--play'),
  instagram: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor"/>'),
};

/** Kuşbakışı tekne silueti — burun +x yönünde (MotionPath autoRotate için). */
export const boatTopDown = `<svg class="route-boat" viewBox="0 0 120 44" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hull" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#EEF0F1"/><stop offset="1" stop-color="#D3D9DE"/></linearGradient>
    <linearGradient id="deck" x1="0" x2="1"><stop offset="0" stop-color="#C9A27A"/><stop offset="1" stop-color="#B8865B"/></linearGradient>
  </defs>
  <ellipse cx="58" cy="24" rx="58" ry="17" fill="#06121F" opacity=".28"/>
  <path d="M6 7h70c18 0 34 6 42 15-8 9-24 15-42 15H6a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4Z" fill="url(#hull)"/>
  <path d="M8 11h20v22H8a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2Z" fill="url(#deck)"/>
  <path d="M30 12h40c10 0 19 4 24 10-5 6-14 10-24 10H30Z" fill="#F6F3EE" stroke="#C8CED3" stroke-width=".8"/>
  <path d="M38 15h26c6 0 11 3 14 7-3 4-8 7-14 7H38Z" fill="#0B1F33"/>
  <path d="M44 18h16c3 0 6 2 7 4-1 2-4 4-7 4H44Z" fill="#2FA4A9" opacity=".55"/>
  <rect x="10" y="15" width="14" height="14" rx="2" fill="#F6F3EE" opacity=".85"/>
  <circle cx="104" cy="22" r="1.6" fill="#B8865B"/>
</svg>`;
