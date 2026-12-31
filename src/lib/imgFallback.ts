/**
 * Görsel yedeği: <picture> kaynağını yalnızca TÜR desteğine göre seçer. Tarayıcı "AVIF destekliyorum" deyip
 * dosyayı çözemezse (eski/kısıtlı iOS, Lockdown Mode, bozuk ağ yanıtı) WebP'ye geri dönmez, kırık görsel ("?") gösterir.
 * Burada hata alan <picture> görselinin <source> etiketleri kaldırılır; tarayıcı <img src> içindeki JPEG'e geçer.
 * Her görsel en fazla bir kez denenir (JPEG de yüklenemezse döngüye girilmez).
 */
function fallback(img: HTMLImageElement) {
  const pic = img.parentElement;
  if (!pic || pic.tagName !== 'PICTURE' || img.dataset.fellBack) return;
  const sources = pic.querySelectorAll('source');
  if (!sources.length) return;
  img.dataset.fellBack = '1';
  sources.forEach((s) => s.remove());
  // Kaynak kaldırmak seçimi yeniden tetikler; src'yi yeniden yazmak tüm tarayıcılarda yeniden yüklemeyi garanti eder.
  const src = img.getAttribute('src');
  if (src) img.setAttribute('src', src);
}

export function initImgFallback() {
  // 'error' kabarcıklanmaz → yakalama (capture) aşamasında dinlenir; sonradan eklenen görseller (lightbox) de kapsanır.
  document.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) fallback(e.target);
  }, true);
  // Betik yüklenmeden önce hata almış görseller (ör. öncelikli hero görseli)
  document.querySelectorAll<HTMLImageElement>('picture > img').forEach((img) => {
    if (img.complete && img.currentSrc && img.naturalWidth === 0) fallback(img);
  });
}
