import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { cached, loadArticle, loadHome, loadNews, submitApplication } from "./api.js";
import { normalizePhone } from "./phone.js";
import { SITE } from "./parse.js";

// Android'da menyu yuqorida turadi: pastda u tizim tugmalariga yaqin bo'lib, noqulay.
document.documentElement.classList.toggle("menu-top", Capacitor.getPlatform() === "android");

const PHONE = "+998996603300"; // ma'lumot hali yuklanmagan paytdagi zaxira raqam
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ICONS = {
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zm0 0v13"/>',
  news: '<path d="M4 5h13v14H5a1 1 0 0 1-1-1zM17 9h3v9a1 1 0 0 1-3 0M7.500 9h6M7.500 12.500h6M7.500 16h4"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="m5 17 5-4 3 2.500 3-3 4 4"/>',
  phone: '<path d="M6 4h3l1.500 4.500-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2L20 15v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  back: '<path d="m14.500 5-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const TABS = [
  ["", "Asosiy", "home"],
  ["kurslar", "Kurslar", "book"],
  ["yangiliklar", "Yangiliklar", "news"],
  ["galereya", "Galereya", "image"],
  ["aloqa", "Aloqa", "phone"],
];

let home = cached("home");
let news = cached("news");
let offline = false;
let branch = "";
let sliderTimer;

/* ---------- Bo'laklar ---------- */

const img = (src, cls, alt = "") =>
  src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : "";

const courseCard = (c) => `
  <article class="card course" style="--accent:${esc(c.accent || "var(--brand)")}">
    <div class="course__top"><h3>${esc(c.name)}</h3><span class="badge">${esc(c.branch)}</span></div>
    ${c.text ? `<p class="muted">${esc(c.text)}</p>` : ""}
    <ul class="chips">${c.meta.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
    <div class="course__bottom"><strong>${esc(c.price)}</strong>
      <a class="btn btn--sm" href="#/ariza/${encodeURIComponent(c.id)}" aria-label="${esc(c.name)} kursiga yoziliş">Yoziliş</a></div>
  </article>`;

const newsCard = (n) => `
  <a class="card news" href="#/maqola${esc(n.path)}">
    ${img(n.image, "news__img")}
    <div class="news__body"><time class="muted">${esc(n.date)}</time><h3>${esc(n.title)}</h3>
    <p class="muted">${esc(n.excerpt)}</p></div>
  </a>`;

const slide = (s) => `
  <article class="slide">
    <div class="slide__media">${img(s.image, "slide__blur")}${img(s.image, "slide__img", s.title)}</div>
    <div class="slide__body"><h2>${esc(s.title)}</h2>${s.text ? `<p>${esc(s.text)}</p>` : ""}
    ${s.link?.url ? `<a class="btn btn--light btn--sm" href="${esc(s.link.url)}">${esc(s.link.label)}</a>` : ""}</div>
  </article>`;

const head = (title, more) =>
  `<div class="head"><h2>${title}</h2>${more ? `<a href="${more}">Barchasi</a>` : ""}</div>`;

const skeleton = `<div class="pad stack" aria-busy="true"><div class="sk sk--big"></div><div class="sk"></div><div class="sk"></div></div>`;

const failed = `
  <div class="pad empty"><h2>Ma’lumot yuklanmadi</h2>
  <p class="muted">Internet aloqasini tekshirib, qayta urinib köring.</p>
  <button class="btn" data-action="retry">Qayta uriniş</button>
  <a class="btn btn--ghost" href="tel:${PHONE}">Qönğiroq qiliş</a></div>`;

/* ---------- Ekranlar ---------- */

const screens = {
  "": () => `
    ${home.slides.length ? `<section class="slider" aria-label="E’lonlar"><div class="slider__track">${home.slides.map(slide).join("")}</div>
      <div class="dots" aria-hidden="true">${home.slides.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div></section>` : ""}
    <div class="pad"><a class="btn btn--block" href="#/ariza">Kursga yoziliş</a></div>
    <section class="pad">${head("Kurslarimiz", "#/kurslar")}<div class="stack">${home.courses.slice(0, 3).map(courseCard).join("")}</div></section>
    <section class="pad tint">${head("Biz haqimizda")}${home.about.map((p) => `<p>${esc(p)}</p>`).join("")}</section>
    <section class="pad">${head("Yangiliklar", "#/yangiliklar")}<div class="stack">${home.news.slice(0, 3).map(newsCard).join("")}</div></section>`,

  kurslar: () => {
    const branches = [...new Set(home.courses.map((c) => c.branch).filter(Boolean))];
    if (!branches.includes(branch)) branch = "";
    const list = home.courses.filter((c) => !branch || c.branch === branch);
    return `<section class="pad"><p class="muted">Özingizga mos yönalişni tanlang</p>
      ${branches.length > 1 ? `<div class="filter" role="group" aria-label="Filial">${["", ...branches]
        .map((b) => `<button data-branch="${esc(b)}" aria-pressed="${b === branch}">${esc(b || "Hammasi")}</button>`).join("")}</div>` : ""}
      <div class="stack">${list.map(courseCard).join("")}</div></section>`;
  },

  galereya: () => `<section class="pad"><div class="gallery">${home.gallery
    .map((g, i) => `<button data-photo="${i}" aria-label="${esc(g.caption || "Rasm")}">${img(g.image, "")}</button>`).join("")}</div></section>`,

  aloqa: () => `<section class="pad stack">
    <ul class="card list">${home.contacts.map((c) => `<li><span class="muted">${esc(c.label)}</span>${
      c.url ? `<a href="${esc(c.url)}">${esc(c.value)}</a>` : `<b>${esc(c.value)}</b>`}</li>`).join("")}</ul>
    <a class="btn btn--block" href="#/ariza">Kursga yoziliş</a>
    <a class="btn btn--ghost btn--block" href="${SITE}/app/">Xodimlar uchun kiriş</a></section>`,

  ariza: (courseId) => {
    const opts = (list, chosen) => list.map((o) =>
      `<option value="${esc(o.value)}"${o.value === chosen ? " selected" : ""}>${esc(o.label)}</option>`).join("");
    const courseBranch = home.courses.find((c) => c.id === courseId)?.branch;
    const chosenBranch = courseBranch && home.form.branches.find((b) => b.label === courseBranch)?.value;
    return `<section class="pad"><p class="muted">Ma’lumotlaringizni qoldiring, administratorimiz siz bilan boğlanadi.</p>
    <form class="form" novalidate>
      <label>Ismingiz<input name="full_name" maxlength="150" autocomplete="name" required></label>
      <label>Telefon raqamingiz<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 90 123 45 67" required></label>
      <label>Qaysi kurs?<select name="course">${opts(home.form.courses, courseId)}</select></label>
      ${home.form.branches.length ? `<label>Filial<select name="branch">${opts(home.form.branches, chosenBranch)}</select></label>` : ""}
      <label>Izoh (ixtiyoriy)<textarea name="message" rows="3" maxlength="500"></textarea></label>
      <p class="form__error" role="alert" hidden></p>
      <button class="btn btn--block" type="submit">Ariza yuboriş</button>
    </form></section>`;
  },
};

const newsScreen = () => `<section class="pad"><div class="stack">${news.items.map(newsCard).join("")}</div>
  ${news.more ? '<button class="btn btn--ghost btn--block" data-action="more">Yana körsatiş</button>' : ""}</section>`;

const articleScreen = (a) => `<article class="pad article"><time class="muted">${esc(a.date)}</time><h1>${esc(a.title)}</h1>
  ${img(a.image, "article__img")}${a.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</article>`;

/* ---------- Yo'naltirish ---------- */

const route = () => {
  const [, name = "", ...rest] = location.hash.replace(/^#/, "").split("/");
  return { name, rest };
};
const TITLES = { ariza: "Kursga yoziliş", maqola: "Yangilik" };

function paintChrome(name) {
  const tab = TABS.find(([id]) => id === name);
  $("#bar").innerHTML = tab
    ? `<b>${name ? tab[1] : "Nodirabegim NTM"}</b>`
    : `<button class="iconbtn" data-action="back" aria-label="Orqaga">${icon("back")}</button><b>${TITLES[name] ?? ""}</b>`;
  if (!name) $("#bar").insertAdjacentHTML("afterbegin", '<img src="./logo.png" alt="">');
  if (offline) $("#bar").insertAdjacentHTML("beforeend", '<span class="badge">Oflayn</span>');
  const active = tab ? name : name === "maqola" ? "yangiliklar" : "";
  $("#tabs").innerHTML = TABS.map(([id, label, ic]) =>
    `<a href="#/${id}"${id === active ? ' aria-current="page"' : ""}>${icon(ic)}<span>${label}</span></a>`).join("");
  document.documentElement.classList.toggle("subpage", !tab);
  $("[aria-current]", $("#tabs"))?.scrollIntoView({ block: "nearest", inline: "center" });
  if (home?.brand) document.documentElement.style.setProperty("--brand", home.brand);
}

function paint(html, name) {
  clearInterval(sliderTimer);
  $("#view").innerHTML = html;
  paintChrome(name);
  if (name === "" && home) startSlider();
}

let visit = 0;
async function show({ keepScroll = false } = {}) {
  const id = ++visit;
  const { name, rest } = route();
  const current = () => id === visit;
  if (!keepScroll) window.scrollTo(0, 0);

  if (name === "maqola") {
    const path = "/" + rest.join("/");
    const saved = cached("a:" + path);
    paint(saved ? articleScreen(saved) : skeleton, name);
    try {
      const fresh = await loadArticle(path);
      if (current()) paint(articleScreen(fresh), name);
    } catch {
      if (current() && !saved) paint(failed, name);
    }
    return;
  }
  if (name === "yangiliklar") {
    paint(news ? newsScreen() : skeleton, name);
    try {
      const fresh = await loadNews();
      news = fresh;
      if (current()) paint(newsScreen(), name);
    } catch {
      if (current() && !news) paint(failed, name);
    }
    return;
  }
  const screen = screens[name] ?? screens[""];
  const key = screens[name] ? name : "";
  if (home) paint(screen(decodeURIComponent(rest[0] ?? "")), key);
  else {
    paint(skeleton, key);
    await refresh();
  }
}

/** Saytdan yangi ma'lumot oladi. To'ldirilayotgan ariza formasi qayta chizilmaydi. */
let refreshing;
function refresh() {
  refreshing ??= (async () => {
    const before = JSON.stringify(home);
    const wasOffline = offline;
    try {
      home = await loadHome();
      offline = false;
    } catch {
      offline = true;
    }
    const { name } = route();
    if (!home) paint(failed, name);
    else if (before === "null" || (JSON.stringify(home) !== before && !["ariza", "maqola", "yangiliklar"].includes(name))) show({ keepScroll: true });
    else if (wasOffline !== offline) paintChrome(name);
  })().finally(() => (refreshing = null));
  return refreshing;
}

/* ---------- Slayder, rasm, forma ---------- */

function startSlider() {
  const track = $(".slider__track");
  if (!track) return;
  const dots = document.querySelectorAll(".dots i");
  const at = () => Math.round(track.scrollLeft / track.clientWidth);
  track.addEventListener("scroll", () => dots.forEach((d, i) => d.classList.toggle("on", i === at())), { passive: true });
  if (dots.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const play = () => (sliderTimer = setInterval(() =>
    track.scrollTo({ left: ((at() + 1) % dots.length) * track.clientWidth, behavior: "smooth" }), 7000));
  track.addEventListener("touchstart", () => clearInterval(sliderTimer), { passive: true });
  play();
}

function openPhoto(photo) {
  const box = document.createElement("dialog");
  box.className = "photo";
  box.innerHTML = `<button class="iconbtn" aria-label="Yopiş">${icon("close")}</button>${img(photo.image, "", photo.caption)}<p>${esc(photo.caption)}</p>`;
  box.addEventListener("click", () => box.close());
  box.addEventListener("close", () => box.remove());
  document.body.append(box);
  box.showModal();
}

async function onSubmit(form) {
  const error = $(".form__error", form);
  const button = $("button[type=submit]", form);
  const fail = (message, field) => {
    error.textContent = message;
    error.hidden = false;
    if (field) form.elements[field].focus();
  };
  const fields = Object.fromEntries(new FormData(form));
  fields.full_name = fields.full_name.trim();
  if (!fields.full_name) return fail("Ismingizni yozing.", "full_name");
  fields.phone = normalizePhone(fields.phone);
  if (!fields.phone) return fail("Telefon raqamini töliq yozing, masalan +998 90 123 45 67.", "phone");
  error.hidden = true;
  button.disabled = true;
  button.textContent = "Yuborilmoqda…";
  try {
    const result = await submitApplication(fields);
    if (result.status === "ok") {
      if (form.isConnected) form.parentElement.innerHTML = `<div class="empty"><h2>Arizangiz qabul qilindi</h2><p class="muted">${esc(result.message)}</p><a class="btn" href="#/">Asosiy sahifa</a></div>`;
      return;
    }
    fail(result.status === "error" ? result.message
      : "Ariza yetib borganini aniqlab bölmadi. Iltimos, qayta yuborişdan oldin markazga qönğiroq qiling.");
  } catch {
    fail("Ariza yuborilmadi. Internetni tekshirib, qayta urinib köring yoki markazga qönğiroq qiling.");
  }
  button.disabled = false;
  button.textContent = "Ariza yuboriş";
}

/* ---------- Hodisalar ---------- */

const goBack = () => {
  const box = $("dialog[open]");
  if (box) return box.close();
  if (history.length > 1) history.back();
  else location.hash = "#/";
};

/** Saytdagi ichki havolalarni ilova ekranlariga, qolganlarini tashqariga yo'naltiradi. */
function openLink(href) {
  const url = new URL(href);
  if (url.origin === SITE && !url.pathname.startsWith("/app/")) {
    const section = url.hash.slice(1);
    if (url.pathname === "/" && (section === "" || screens[section])) return (location.hash = "#/" + section);
    if (url.pathname === "/yangiliklar/") return (location.hash = "#/yangiliklar");
    if (url.pathname.startsWith("/yangiliklar/")) return (location.hash = "#/maqola" + url.pathname);
  }
  if (Capacitor.isNativePlatform() && url.origin === SITE) return Browser.open({ url: href });
  window.open(href, "_blank", "noopener"); // Telegram, Instagram va boshqalar o'z ilovasida ochiladi
}

document.addEventListener("click", async (e) => {
  const link = e.target.closest("a[href]");
  if (link) {
    const href = link.getAttribute("href");
    if (/^https?:/.test(href)) {
      e.preventDefault();
      openLink(href);
    }
    return;
  }
  const button = e.target.closest("button");
  if (!button) return;
  if (button.dataset.branch !== undefined) {
    branch = button.dataset.branch;
    show({ keepScroll: true });
  } else if (button.dataset.photo) openPhoto(home.gallery[button.dataset.photo]);
  else if (button.dataset.action === "back") goBack();
  else if (button.dataset.action === "retry") show();
  else if (button.dataset.action === "more") {
    button.disabled = true;
    const page = (news.page ?? 1) + 1;
    try {
      const next = await loadNews(page);
      news = { items: [...news.items, ...next.items], more: next.more, page };
      if (route().name === "yangiliklar") paint(newsScreen(), "yangiliklar");
    } catch {
      button.disabled = false;
    }
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  onSubmit(e.target);
});
// Saytning keng bannerlarida asosiy rasm o'rtada turadi: chetlarini kesib, o'rtasini kattalashtiramiz.
document.addEventListener("load", ({ target: t }) => {
  if (t.className === "slide__img" && t.naturalWidth > 2.5 * t.naturalHeight) t.classList.add("slide__img--wide");
}, true);
window.addEventListener("hashchange", () => show());

if (Capacitor.isNativePlatform()) {
  App.addListener("backButton", () => ($("dialog[open]") || route().name ? goBack() : App.exitApp()));
  App.addListener("resume", refresh);
}

show();
if (home) refresh();
