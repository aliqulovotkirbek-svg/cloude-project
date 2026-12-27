import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseHTML } from "linkedom";
import { parseArticle, parseCsrf, parseHome, parseNewsList, parseSubmitResult, safeUrl } from "../src/parse.js";
import { normalizePhone } from "../src/phone.js";

const doc = (html) => parseHTML(html).document;
const fixture = (name) => doc(readFileSync(new URL(`fixtures/${name}.html`, import.meta.url), "utf8"));

test("bosh sahifadan barcha bo'limlar o'qiladi", () => {
  const home = parseHome(fixture("home"));
  assert.equal(home.brand, "#ffc800");
  assert.equal(home.slides.length, 4);
  assert.equal(home.courses.length, 13);
  assert.equal(home.news.length, 5);
  assert.equal(home.gallery.length, 6);
  assert.equal(home.contacts.length, 5);
  assert.equal(home.form.courses.length, 14);
  assert.equal(home.form.branches.length, 3);
  const cefr = home.courses[0];
  assert.equal(cefr.name, "CEFR tayyorlov");
  assert.equal(cefr.price, "300 000 so'm / oy");
  assert.deepEqual(cefr.meta, ["4 oy", "haftada 3 dars", "120 daqiqa"]);
  assert.ok(home.form.courses.some((o) => o.value === cefr.id), "kurs formadagi tanlovga mos");
  assert.equal(home.contacts[0].url, "tel:+998996603300");
  assert.equal(home.contacts[0].value, "+998 99 660 33 00");
  assert.equal(parseCsrf(fixture("home")), "test-token");
});

test("yangiliklar ro'yxati va maqola o'qiladi", () => {
  assert.equal(parseNewsList(fixture("news"))[1].path, "/yangiliklar/yangi-guruhlar/");
  const article = parseArticle(fixture("art"));
  assert.match(article.title, /Diplomat/);
  assert.ok(article.paragraphs.length >= 5);
});

test("notanish sahifa saqlangan ma'lumotni almashtirmaydi", () => {
  assert.throws(() => parseHome(doc("<html><body>502</body></html>")));
});

test("xavfli havolalar o'tkazilmaydi", () => {
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("/media/a.jpg"), "https://nodirabegimntm.uz/media/a.jpg");
});

test("ariza natijasi faqat sayt tasdiqlaganda muvaffaqiyatli", () => {
  assert.equal(parseSubmitResult(doc('<div class="alert alert--success">Rahmat</div>')).status, "ok");
  assert.equal(parseSubmitResult(doc('<span class="field__error">Xato</span>')).status, "error");
  assert.equal(parseSubmitResult(doc("<p></p>")).status, "unknown");
});

test("telefon raqami", () => {
  assert.equal(normalizePhone("90 123 45 67"), "+998901234567");
  assert.equal(normalizePhone("+998 (90) 123-45-67"), "+998901234567");
  assert.equal(normalizePhone("12345"), "");
});
