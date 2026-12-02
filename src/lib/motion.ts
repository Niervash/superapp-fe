import anime from "animejs";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function animateStaggerIn(targets: string | HTMLElement | NodeListOf<Element>) {
  if (prefersReducedMotion()) return;
  anime({
    targets,
    opacity: [0, 1],
    translateY: [8, 0],
    duration: 280,
    easing: "easeOutQuad",
    delay: anime.stagger(40),
  });
}
