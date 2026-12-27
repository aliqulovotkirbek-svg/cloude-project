import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { SITE, parseHome, parseNewsList, parseArticle, parseCsrf, parseSubmitResult } from "./parse.js";

const native = Capacitor.isNativePlatform();
const toDoc = (html) => new DOMParser().parseFromString(html, "text/html");

async function request(path, { method = "GET", body, headers = {} } = {}) {
  if (native) {
    // Telefonda so'rov brauzer cheklovlarisiz (CORS) yuboriladi.
    const res = await CapacitorHttp.request({
      url: SITE + path,
      method,
      headers,
      data: body,
      responseType: "text",
      connectTimeout: 15000,
      readTimeout: 20000,
    });
    return { status: res.status, html: String(res.data ?? ""), headers: res.headers ?? {} };
  }
  const res = await fetch("/__sayt" + path, { method, headers, body, signal: AbortSignal.timeout(20000) });
  return { status: res.status, html: await res.text(), headers: {} };
}

async function getDoc(path) {
  const res = await request(path);
  if (res.status !== 200) throw new Error("HTTP " + res.status);
  return toDoc(res.html);
}

/* Oxirgi muvaffaqiyatli nusxa telefonda saqlanadi — internet bo'lmasa shu ko'rsatiladi. */
const cache = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem("nb1:" + key));
    } catch {
      return null;
    }
  },
  set(key, data) {
    try {
      localStorage.setItem("nb1:" + key, JSON.stringify(data));
    } catch {
      /* joy qolmagan bo'lsa, saqlamasdan davom etamiz */
    }
  },
};

export const cached = (key) => cache.get(key);

async function load(key, path, parse) {
  const data = parse(await getDoc(path));
  cache.set(key, data);
  return data;
}

export const loadHome = () => load("home", "/", parseHome);
export const loadArticle = (path) => load("a:" + path, path, parseArticle);

export async function loadNews(page = 1) {
  const doc = await getDoc("/yangiliklar/" + (page > 1 ? "?page=" + page : ""));
  const data = {
    items: parseNewsList(doc),
    more: [...doc.querySelectorAll(".pager a")].some((a) => new RegExp(`[?&]page=${page + 1}\\b`).test(a.getAttribute("href") ?? "")),
  };
  if (page === 1) cache.set("news", data);
  return data;
}

/** Arizani saytdagi forma yuboradigan manzilning o'ziga yuboradi. */
export async function submitApplication(fields) {
  const page = await request("/");
  const token = parseCsrf(toDoc(page.html));
  if (page.status !== 200 || !token) throw new Error("Forma ochilmadi");
  const headers = { "Content-Type": "application/x-www-form-urlencoded" };
  if (native) {
    headers.Referer = SITE + "/";
    headers.Origin = SITE;
    const setCookie = Object.entries(page.headers).find(([k]) => k.toLowerCase() === "set-cookie")?.[1] ?? "";
    const csrf = String(setCookie).match(/csrftoken=[^;,\s]+/)?.[0];
    if (csrf) headers.Cookie = csrf;
  }
  // "website" — saytdagi robotlarga qarshi maydon, u doim bo'sh ketishi kerak.
  const body = new URLSearchParams({ ...fields, website: "", csrfmiddlewaretoken: token }).toString();
  const res = await request("/ariza/", { method: "POST", headers, body });
  if (res.status >= 400) throw new Error("HTTP " + res.status);
  return parseSubmitResult(toDoc(res.html));
}
