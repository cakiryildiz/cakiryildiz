import { $, $$ } from '../lib/dom';

/** Rotalar sayfası: bölgeye göre süzme (Tümü / Türkiye / Yunan adaları). JS yoksa hepsi görünür. */
export function initRouteFilter() {
  const root = $('[data-routes]');
  if (!root) return;
  const chips = $$<HTMLButtonElement>('[data-filter]', root);
  const items = $$<HTMLElement>('[data-region]', root);
  const apply = (value: string) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === value)));
    items.forEach((el) => (el.hidden = value !== 'all' && el.dataset.region !== value));
  };
  chips.forEach((c) => c.addEventListener('click', () => apply(c.dataset.filter ?? 'all')));

  // Bağlantıyla gelinen rota filtre yüzünden gizliyse filtreyi sıfırla
  const showHash = () => {
    const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (target?.hidden) {
      apply('all');
      target.scrollIntoView();
    }
  };
  window.addEventListener('hashchange', showHash);
}
