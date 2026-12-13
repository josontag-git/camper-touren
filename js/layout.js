// Rein visuelle UI-Logik für das Layout (Milestone 24): Begrüßungszeile im
// Hero-Header ("Guten Abend · 12.07. – 20.07.2026") und Schatten am
// klebenden Header, sobald gescrollt wird. Liest nur den State, schreibt
// nichts und ruft keine API auf -- bewusst getrennt von main.js, damit
// Datenzugriff und Layout unabhängig voneinander geändert werden können.

import { getState, subscribe } from "./state.js";

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Gute Nacht";
  if (h < 11) return "Guten Morgen";
  if (h < 18) return "Hallo";
  return "Guten Abend";
}

// "2026-07-12" -> "12.07.2026"; alles andere unverändert durchreichen.
export function formatDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
  return m ? `${m[3]}.${m[2]}.${m[1]}` : (value || "");
}

export function eyebrowText(trip, now = new Date()) {
  const parts = [greeting(now)];
  if (trip?.startDate && trip?.endDate) {
    // Gleiches Jahr: Jahr nur einmal am Ende ("12.07. – 20.07.2026").
    const start = formatDay(trip.startDate);
    const end = formatDay(trip.endDate);
    const sameYear = start.slice(-4) === end.slice(-4) && /^\d{2}\.\d{2}\.\d{4}$/.test(start);
    parts.push(`${sameYear ? start.slice(0, 6) : start} – ${end}`);
  } else if (trip?.startDate || trip?.endDate) {
    parts.push(formatDay(trip.startDate || trip.endDate));
  }
  return parts.join(" · ");
}

function renderEyebrow() {
  const el = document.getElementById("header-eyebrow");
  if (el) el.textContent = eyebrowText(getState().currentTrip);
}

function initScrollShadow() {
  const sticky = document.querySelector(".app-sticky");
  if (!sticky) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = (document.scrollingElement || document.documentElement).scrollTop;
    sticky.classList.toggle("is-scrolled", y > 24);
  };
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

function initLayout() {
  renderEyebrow();
  subscribe(renderEyebrow);
  initScrollShadow();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", initLayout);
}
