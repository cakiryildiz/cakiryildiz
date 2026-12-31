/** Modüller arası küçük paylaşılan durum (rota → su efekti). */
export const routeState = {
  /** Teknenin rota bölümüne göre konumu (px) ve yönü (derece). */
  x: 0,
  y: 0,
  angle: 90,
  /** Tekne hareket ediyor mu (son karede konum değişti mi) */
  speed: 0,
  ready: false,
};
