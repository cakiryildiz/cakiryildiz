import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
/** Hareket azaltma tercihi — tüm animasyon kurulumları bu kapıdan geçer. */
export const reducedMotion = () => rmQuery.matches;
rmQuery.addEventListener('change', () => location.reload());

export { gsap, ScrollTrigger };
