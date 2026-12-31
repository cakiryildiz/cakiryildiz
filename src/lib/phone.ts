/**
 * Türkiye telefon numarası doğrulama.
 * Kabul: +90 / 90 / 0 önekli ya da öneksiz 10 haneli ulusal numara.
 * Ulusal numara 2-4 (sabit hat), 5 (cep) veya 8 (850 vb.) ile başlamalı.
 * Boşluk, tire, nokta ve parantez yok sayılır.
 */
const TR_PHONE = /^(?:\+?90|0)?([2-58]\d{9})$/;

export function normalizeTrPhone(input: string): string | null {
  const digits = input.trim().replace(/[\s\-().]/g, '');
  const m = digits.match(TR_PHONE);
  return m ? m[1] : null;
}

/** 5321234567 → "0532 123 45 67" */
export function formatTrPhone(national: string): string {
  return `0${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6, 8)} ${national.slice(8)}`;
}

/** E.164: +905321234567 */
export const toE164 = (national: string) => `+90${national}`;

/**
 * Uluslararası numara (İngilizce site): ülke koduyla, + ya da 00 önekli 8–15 hane → E.164 ("+447700900000").
 * Türkiye numarası ülke kodsuz yazılırsa (0532…) o da kabul edilir.
 */
export function normalizeIntlPhone(input: string): string | null {
  const tr = normalizeTrPhone(input);
  if (tr && !/^\s*(\+|00)(?!90)/.test(input)) return toE164(tr);
  const s = input.trim().replace(/[\s\-().]/g, '').replace(/^00/, '+');
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
