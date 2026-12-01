"use strict";

// Only publish rows the owner has approved. Preview rows never represent live scores.
const approved = {
  speedrun: [
    { name: "Developer", ms: 447000, developer: true },
    { name: "Developer", ms: 401000, developer: true },
    { name: "Developer", ms: 431000, developer: true },
    { name: "Fael", ms: 614000 }
  ],
  completion: [{ name: "Developer", ms: 3420000, developer: true }],
  comments: []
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

for (const comment of approved.comments) {
  const item = document.createElement("li");
  item.textContent = comment;
  document.querySelector("#rank-reviews").append(item);
}
document.querySelector("#review-empty").hidden = approved.comments.length > 0;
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
