import { $ } from '../lib/dom';

/**
 * KVKK aydınlatma metni (açılır pencere).
 * - "#kvkk" ile biten her bağlantı (footer, form onay kutusu etiketi) pencereyi açar; sayfa kaymaz.
 * - Etiket içindeki bağlantıya tıklamak onay kutusunu değiştirmez.
 * - Esc, × düğmesi ya da pencere dışına tıklama kapatır; odak açan bağlantıya döner.
 * - Adres çubuğunda #kvkk ile gelinirse pencere açık başlar.
 */
export function initPrivacy() {
  const dialog = $<HTMLDialogElement>('[data-privacy]');
  if (!dialog) return;
  let opener: HTMLElement | null = null;

  const open = (from?: HTMLElement) => {
    if (dialog.open) return;
    opener = from ?? null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('.privacy__body')?.scrollTo(0, 0);
  };

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href$="#kvkk"]');
    if (!a) return;
    e.preventDefault(); // etiket içindeyse onay kutusunu da değiştirmez
    open(a);
  });

  $('[data-privacy-close]', dialog)?.addEventListener('click', () => dialog.close());
  // Panelin dışına (koyu zemine) tıklayınca kapanır
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  if (location.hash === '#kvkk') open();
}
