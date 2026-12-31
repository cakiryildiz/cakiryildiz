import { $, $$ } from '../lib/dom';

/** Header: hero üzerinde şeffaf, kaydırınca lacivert; mobilde tam ekran menü. */
export function initHeader() {
  const header = $('[data-header]');
  const toggle = $<HTMLButtonElement>('[data-menu-toggle]');
  const menu = $('[data-mobile-menu]');
  if (!header) return;

  const setSolid = () => header.classList.toggle('is-solid', window.scrollY > 60);
  setSolid();
  window.addEventListener('scroll', setSolid, { passive: true });

  // Aktif bölüm vurgusu
  const links = $$<HTMLAnchorElement>('.nav__link');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => {
          if (a.getAttribute('aria-current') === 'page') return;
          a.hash === `#${e.target.id}` && a.pathname === location.pathname ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
        });
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  links.forEach((a) => {
    // Yalnızca bu sayfadaki bölümler izlenir ('/rotalar/' gibi sayfa bağlantıları hariç)
    if (!a.hash || a.pathname !== location.pathname) return;
    const s = document.getElementById(a.hash.slice(1));
    if (s) io.observe(s);
  });

  // Mobil menü
  if (!toggle || !menu) return;
  const focusables = () => [toggle, ...$$<HTMLElement>('a, button', menu)];
  const open = (state: boolean) => {
    toggle.setAttribute('aria-expanded', String(state));
    toggle.setAttribute('aria-label', (state ? toggle.dataset.labelClose : toggle.dataset.labelOpen) ?? '');
    menu.hidden = !state;
    document.body.classList.toggle('menu-open', state);
    if (state) $<HTMLElement>('a', menu)?.focus();
  };
  toggle.addEventListener('click', () => open(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') {
      open(false);
      toggle.focus();
    } else if (e.key === 'Tab') {
      // odak tuzağı
      const f = focusables();
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  matchMedia('(min-width: 961px)').addEventListener('change', (m) => m.matches && open(false));
}
