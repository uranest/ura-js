let cursorWired = false;
let observer: IntersectionObserver | null = null;
const seen = new WeakSet<Element>();
let homeWired = false;

function reveal(el: Element) {
  el.classList.add("in");
}

export function initMotion() {
  if (typeof window === "undefined") return;

  if (!cursorWired) {
    cursorWired = true;
    const root = document.documentElement;
    window.addEventListener("pointermove", (e) => {
      root.style.setProperty("--mx", e.clientX + "px");
      root.style.setProperty("--my", e.clientY + "px");
    });
  }

  const targets = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    targets.forEach(reveal);
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            obs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
  }
  targets.forEach((el) => {
    if (seen.has(el)) return;
    seen.add(el);
    observer!.observe(el);
  });
}

function paintManifest() {
  const section = document.querySelector(".cine-manifest");
  if (!section) return;
  const lines = [...section.querySelectorAll(".manifest-line")];
  const rect = section.getBoundingClientRect();
  const start = window.innerHeight * 0.78;
  const end = window.innerHeight * 0.22;
  const raw = (start - rect.top) / (start - end + rect.height * 0.35);
  const progress = Math.max(0, Math.min(1, raw));
  lines.forEach((line, i) => {
    const local = Math.max(0, Math.min(1, progress * lines.length - i));
    (line as HTMLElement).style.opacity = String(0.18 + local * 0.82);
    (line as HTMLElement).style.transform = `translateY(${(1 - local) * 18}px)`;
  });
}

export function initHomeMotion() {
  if (typeof window === "undefined") return;
  initMotion();

  document.querySelectorAll(".glow-card").forEach((card) => {
    const node = card as HTMLElement;
    if (node.dataset.glowWired) return;
    node.dataset.glowWired = "1";
    node.addEventListener("pointermove", (e) => {
      const box = node.getBoundingClientRect();
      node.style.setProperty("--gx", e.clientX - box.left + "px");
      node.style.setProperty("--gy", e.clientY - box.top + "px");
    });
  });

  paintManifest();
  if (homeWired) return;
  homeWired = true;
  window.addEventListener("scroll", paintManifest, { passive: true });
  window.addEventListener("resize", paintManifest);
}
