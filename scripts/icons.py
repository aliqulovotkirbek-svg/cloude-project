"""Logotipdan ilova ikonkalari va ochilish ekranini yasaydi: python3 scripts/icons.py (Pillow kerak)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
IOS = ROOT / "ios/App/App/Assets.xcassets"

logo = Image.open(ROOT / "assets/logo.png").convert("RGBA")
paper = Image.new("RGBA", logo.size, "white")
paper.alpha_composite(logo)
emblem = paper.crop((118, 45, 756, 568))  # logotipning chap tomonidagi belgi


def tile(size, share, art=emblem):
    """Oq fon o'rtasiga rasmni joylaydi; share — kenglikdagi ulushi."""
    w, h = size
    out = Image.new("RGB", size, "white")
    k = min(w, h) * share / max(art.size)
    small = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
    out.paste(small, ((w - small.width) // 2, (h - small.height) // 2), small)
    return out


for path in RES.glob("mipmap-*/*.png"):
    size = Image.open(path).size
    share = {"ic_launcher_foreground": 0.56, "ic_launcher_round": 0.70}.get(path.stem, 0.84)
    tile(size, share).save(path)
for path in RES.glob("drawable*/splash.png"):
    tile(Image.open(path).size, 0.5).save(path)
tile((1024, 1024), 0.82).save(IOS / "AppIcon.appiconset/AppIcon-512@2x.png")
for path in (IOS / "Splash.imageset").glob("*.png"):
    tile(Image.open(path).size, 0.25).save(path)
