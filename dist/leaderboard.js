"use strict";

// Only publish rows the owner has approved. Preview rows never represent live scores.
const approved = {
  speedrun: [
    { name: "Developer", ms: 447000, developer: true },
    { name: "Developer", ms: 401000, developer: true },
    { name: "Developer", ms: 431000, developer: true },
    { name: "Fael", ms: 614000 }
  ],
  completion: [{ name: "Developer", ms: 3422000, developer: true }],
  comments: [
    { name: "Fael", text: "Test" },
    { name: "Developer", text: "Hai, ini Developer!", developer: true }
  ]
};
const preview = {
  speedrun: [{ name: "Pemain A", ms: 522315 }, { name: "Pemain B", ms: 552081 }, { name: "Pemain C", ms: 601407 }],
  completion: [{ name: "Pemain A", ms: 1337415 }, { name: "Pemain B", ms: 1531209 }, { name: "Pemain C", ms: 1683612 }]
};
const rules = {
  speedrun: "Urutan berdasarkan waktu tercepat menamatkan Chapter 1.",
  completion: "Urutan berdasarkan waktu tercepat menamatkan Chapter 1 dengan koleksi lengkap dan kedua arena selesai."
};
const buttons = [...document.querySelectorAll("[data-category]")];
const rows = document.querySelector("#rank-rows");
let kategoriAktif = "speedrun";
let dataOnline = null;
let gagalMuat = false;
const format = (ms, precise) => [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
  .map(n => String(n).padStart(2, "0")).join(":") + (precise ? "." + String(ms % 1000).padStart(3, "0") : "");

function show(category) {
  kategoriAktif = category;
  const samples = location.protocol === "file:" && approved[category].length === 0;
  const manual = approved[category].map(entry => ({ ...entry, manual: true }));
  const list = samples ? preview[category] : [...manual, ...(dataOnline?.[category] ?? [])];
  document.querySelector("#rank-status").textContent = gagalMuat
    ? "Skor dari game belum dapat dimuat." : dataOnline === null && location.protocol !== "file:"
      ? "Memuat skor dari game..." : "";
  document.querySelector("#rank-preview").hidden = !samples;
  document.querySelector("#rank-manual-note").hidden = manual.length === 0;
  document.querySelector("#rank-rule").textContent = rules[category];
  buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.category === category)));
  rows.replaceChildren();
  if (!list.length) {
    const empty = rows.insertRow().insertCell();
    empty.colSpan = 3;
    empty.textContent = gagalMuat ? "Papan peringkat belum tersedia. Coba muat ulang."
      : dataOnline === null ? "Memuat skor..." : "Belum ada skor yang dikirim untuk kategori ini.";
  }
  [...list].sort((a, b) => a.ms - b.ms).forEach(({ name, ms, manual, developer }, index) => {
    const row = rows.insertRow();
    row.insertCell().textContent = index + 1;
    const label = document.createElement("span");
    label.textContent = name;
    if (manual && developer) label.className = "rank-developer";
    row.insertCell().append(label);
    row.insertCell().textContent = format(ms, !manual);
  });
}

const reviews = document.querySelector("#rank-reviews");
const reviewItems = approved.comments.map(comment => {
  const item = document.createElement("li");
  const author = document.createElement("strong");
  author.textContent = comment.name;
  item.append(author, " — ", comment.text);
  if (comment.developer) item.classList.add("rank-developer");
  reviews.append(item);
  return item;
});
document.querySelector("#review-empty").hidden = approved.comments.length > 0;
reviews.hidden = reviewItems.length === 0;

if (reviewItems.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  reviews.classList.add("rank-reviews-moving");
  let distances = [];
  const measure = () => {
    distances = reviewItems.map(item => ({
      x: Math.max(0, reviews.clientWidth - item.offsetWidth - 16),
      y: Math.max(0, reviews.clientHeight - item.offsetHeight - 16)
    }));
  };
  const bounds = new ResizeObserver(measure);
  bounds.observe(reviews);
  reviewItems.forEach(item => bounds.observe(item));
  measure();

  const reflect = (offset, limit) => {
    if (!limit) return 0;
    const position = offset % (2 * limit);
    return limit - Math.abs(limit - position);
  };
  const start = performance.now();
  function bounce(now) {
    const seconds = (now - start) / 1000;
    reviewItems.forEach((item, index) => {
      const { x, y } = distances[index];
      const left = 8 + reflect(seconds * (37 + index * 9) + x * index * 0.65, x);
      const top = 8 + reflect(seconds * (23 + index * 7) + y * index * 0.78, y);
      item.style.transform = `translate(${left}px, ${top}px)`;
    });
    requestAnimationFrame(bounce);
  }
  requestAnimationFrame(bounce);
}
buttons.forEach(button => button.addEventListener("click", () => show(button.dataset.category)));
show("speedrun");
if (location.protocol !== "file:") {
  fetch("/api/leaderboard", { cache: "no-store" }).then(response => {
    if (!response.ok) throw new Error("Skor belum tersedia");
    return response.json();
  }).then(data => {
    if (!Array.isArray(data.speedrun) || !Array.isArray(data.completion)) throw new Error("Format skor tidak valid");
    dataOnline = data;
    show(kategoriAktif);
  }).catch(() => {
    gagalMuat = true;
    show(kategoriAktif);
  });
}
