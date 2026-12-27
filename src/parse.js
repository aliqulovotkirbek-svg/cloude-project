// Saytning HTML sahifalarini ilova ma'lumotlariga aylantiradi.
// Saytda alohida API yo'q, shuning uchun manba — ochiq sahifalarning o'zi.
export const SITE = "https://nodirabegimntm.uz";

const text = (el) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

/** Nisbiy havolani to'liq qiladi; xavfli sxemalarni (javascript: va h.k.) tashlab yuboradi. */
export function safeUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value, SITE + "/");
    return ["https:", "http:", "tel:", "mailto:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

const safeColor = (value) => (/^#[0-9a-f]{3,8}$/i.test(value ?? "") ? value : "");
const options = (select) =>
  [...(select?.querySelectorAll("option") ?? [])].map((o) => ({ value: o.getAttribute("value") ?? "", label: text(o) }));

export function parseNewsList(root) {
  return [...root.querySelectorAll("a.news-card")].map((card) => ({
    path: new URL(card.getAttribute("href"), SITE).pathname,
    title: text(card.querySelector(".news-card__title")),
    date: text(card.querySelector("time")),
    excerpt: text(card.querySelector(".news-card__text")),
    image: safeUrl(card.querySelector("img")?.getAttribute("src")),
  }));
}

export function parseHome(doc) {
  const styles = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  const data = {
    brand: safeColor(styles.match(/--brand:\s*(#[0-9a-f]{3,8})/i)?.[1]),
    slides: [...doc.querySelectorAll(".hero-slider .slide")].map((s) => {
      const link = s.querySelector("a.btn");
      return {
        image: safeUrl(s.querySelector(".slide__img")?.getAttribute("src")),
        title: text(s.querySelector(".slide__title")),
        text: text(s.querySelector(".slide__text")),
        link: link ? { label: text(link), url: safeUrl(link.getAttribute("href")) } : null,
      };
    }),
    courses: [...doc.querySelectorAll("#kurslar .course")].map((c) => ({
      id: c.querySelector("[data-enroll-course]")?.getAttribute("data-enroll-course") ?? "",
      name: text(c.querySelector(".course__name")),
      branch: text(c.querySelector(".badge")),
      text: text(c.querySelector(".course__desc")),
      meta: [...c.querySelectorAll(".course__meta li")].map(text),
      price: text(c.querySelector(".course__price")),
      accent: safeColor(c.getAttribute("style")?.match(/--accent:\s*(#[0-9a-f]{3,8})/i)?.[1]),
    })),
    about: [...doc.querySelectorAll("#biz-haqimizda .prose p")].map(text).filter(Boolean),
    news: parseNewsList(doc),
    gallery: [...doc.querySelectorAll("[data-gallery] [data-full]")].map((g) => ({
      image: safeUrl(g.getAttribute("data-full")),
      caption: g.getAttribute("data-caption") ?? "",
    })),
    contacts: [...doc.querySelectorAll("#aloqa .info-list li")].map((li) => {
      const label = text(li.querySelector(".info-list__label"));
      return { label, value: text(li).slice(label.length).trim(), url: safeUrl(li.querySelector("a")?.getAttribute("href")) };
    }),
    form: {
      courses: options(doc.querySelector('#ariza select[name="course"]')),
      branches: options(doc.querySelector('#ariza select[name="branch"]')),
    },
  };
  // Sayt tuzilishi o'zgargan yoki xato sahifa kelgan bo'lsa, saqlangan yaxshi nusxani buzmaymiz.
  if (!data.courses.length && !data.contacts.length) throw new Error("Sahifa tanilmadi");
  return data;
}

export function parseArticle(doc) {
  const article = doc.querySelector("article");
  if (!article) throw new Error("Maqola topilmadi");
  // Panelda yozilgan qator tashlashlar saytda ikkita bo'shliq bo'lib qoladi — ularni qaytaramiz.
  const paragraphs = [...article.querySelectorAll(".prose p")]
    .flatMap((p) => p.textContent.split(/\n+|\s{2,}|\s(?=• )/))
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    title: text(article.querySelector(".article__title")),
    date: text(article.querySelector("time")),
    image: safeUrl(article.querySelector(".article__cover")?.getAttribute("src")),
    paragraphs,
  };
}

export const parseCsrf = (doc) =>
  doc.querySelector('#ariza input[name="csrfmiddlewaretoken"]')?.getAttribute("value") ?? "";

/** Ariza yuborilgandan keyin qaytgan sahifadan natijani aniqlaydi. */
export function parseSubmitResult(doc) {
  const errors = [...doc.querySelectorAll(".field__error, .alert--error")].map(text).filter(Boolean);
  if (errors.length) return { status: "error", message: errors.join(" ") };
  const ok = doc.querySelector(".alert--success");
  if (ok) return { status: "ok", message: text(ok) };
  return { status: "unknown", message: "" };
}
