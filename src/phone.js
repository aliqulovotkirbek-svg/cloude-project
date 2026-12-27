/** O'zbekiston raqamini +998XXXXXXXXX ko'rinishiga keltiradi; noto'g'ri bo'lsa bo'sh qator. */
export function normalizePhone(value) {
  let digits = String(value).replace(/\D/g, "");
  if (digits.length === 9) digits = "998" + digits;
  return /^998\d{9}$/.test(digits) ? "+" + digits : "";
}
