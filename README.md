# Nodirabegim ilovasi

[nodirabegimntm.uz](https://nodirabegimntm.uz) saytining Android va iPhone ilovasi. Bitta umumiy kod (HTML/CSS/JS), [Capacitor](https://capacitorjs.com) orqali ikkala platformaga yig'iladi.

Ilovada alohida baza yo'q: kurslar, narxlar, yangiliklar, galereya va aloqa saytning ochiq sahifalaridan o'qiladi. Admin panelda o'zgargan narsa ilovada ham yangilanadi. Oxirgi yuklangan nusxa telefonda saqlanadi va internet yo'qligida ko'rsatiladi. Ariza saytdagi formaning o'ziga (`/ariza/`) yuboriladi.

> Sayt dizayni (HTML klasslari) o'zgarsa, `src/parse.js` ni ham moslash kerak. `npm test` buni saqlangan sahifa nusxalarida tekshiradi.

## Ishga tushirish

Node 24 kerak.

```sh
npm ci
npm run dev     # brauzerda ko'rish
npm test
npm run sync    # android/ va ios/ papkalariga ko'chirish
```

- Android: `cd android && ./gradlew assembleDebug` (Android SDK kerak). Tayyor APK har bir pull request'da GitHub Actions'dagi `nodirabegim-android` faylida ham bo'ladi.
- iPhone: `ios/App/App.xcodeproj` ni Mac'dagi Xcode'da oching. Telefonga o'rnatish va App Store uchun Apple Developer hisobi kerak.
- Ikonkalar: `python3 scripts/icons.py`

## Tuzilishi

- `src/parse.js`: sayt sahifalarini ma'lumotga aylantiradi
- `src/api.js`: yuklash, saqlash, ariza yuborish
- `src/main.js`, `src/style.css`: ekranlar
