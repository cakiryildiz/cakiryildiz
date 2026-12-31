export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel));

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms = 150) {
  let t = 0;
  return (...a: A) => {
    clearTimeout(t);
    t = window.setTimeout(() => fn(...a), ms);
  };
}

/** Bir öğe ekrana yaklaşınca bir kez çalıştırır (lazy init). */
export function whenNear(el: Element, cb: () => void, rootMargin = '600px 0px') {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      cb();
    }
  }, { rootMargin });
  io.observe(el);
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Metni görsel satırlara böler: her satır overflow:hidden maske içinde.
 * Görünür satırlar aria-hidden; ekran okuyucu için tam metin sr-only olarak korunur.
 */
export function splitLines(el: HTMLElement): HTMLElement[] {
  const text = el.dataset.text ?? el.textContent?.trim() ?? '';
  el.dataset.text = text;
  const words = text.split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="split-w" style="display:inline-block">${escapeHtml(w)}</span>`).join(' ');
  const spans = Array.from(el.querySelectorAll<HTMLElement>('.split-w'));
  const lines: string[][] = [];
  let lastTop = -Infinity;
  spans.forEach((s, i) => {
    const top = s.offsetTop;
    if (Math.abs(top - lastTop) > 2) {
      lines.push([]);
      lastTop = top;
    }
    lines[lines.length - 1].push(words[i]);
  });
  el.innerHTML =
    `<span class="sr-only">${escapeHtml(text)}</span>` +
    lines
      .map((l) => `<span class="line-mask" aria-hidden="true"><span class="line-inner">${escapeHtml(l.join(' '))}</span></span>`)
      .join('');
  return Array.from(el.querySelectorAll<HTMLElement>('.line-inner'));
}
