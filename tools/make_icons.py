"""สร้างไอคอนแอป (หน้าจอโฮมมือถือ / PWA) จากรูป icons/source.png

ใช้:  python3 tools/make_icons.py icons/source.png <โฟลเดอร์ปลายทาง> [โฟลเดอร์เว็บที่จะปรับลิงก์ไอคอน]
GitHub Actions เรียกให้เองตอน deploy ถ้ามีไฟล์ icons/source.png (หรือ .jpg / .webp)
"""
import json, os, re, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
site = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)

im = Image.open(src).convert('RGBA')
# ตัดขอบโปร่งใส/ขาวรอบรูป ให้ตราอยู่กึ่งกลางพอดี
bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
flat = Image.alpha_composite(bg, im).convert('RGB')
diff = Image.eval(flat, lambda v: 255 - v).convert('L').point(lambda v: 255 if v > 12 else 0)
box = diff.getbbox() or (0, 0, im.width, im.height)
im = im.crop(box)
side = max(im.size)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)

def make(size, scale, name, bg=(255, 255, 255, 255)):
    canvas = Image.new('RGBA', (size, size), bg)
    inner = max(1, round(size * scale))
    art = sq.resize((inner, inner), Image.LANCZOS)
    off = (size - inner) // 2
    canvas.paste(art, (off, off), art)
    canvas.convert('RGB').save(os.path.join(out, name), optimize=True)

make(180, 0.90, 'apple-touch-icon.png')   # iPhone / iPad (iOS ตัดมุมโค้งให้เอง)
make(192, 0.92, 'icon-192.png')
make(512, 0.92, 'icon-512.png')
make(512, 0.76, 'icon-maskable-512.png')  # Android: เผื่อพื้นที่ปลอดภัยให้รูปไม่ถูกตัด
make(48, 0.96, 'favicon-48.png')

if site:
    idx = os.path.join(site, 'index.html')
    html = open(idx, encoding='utf-8').read()
    html = html.replace('<link rel="icon" href="icons/icon.svg" type="image/svg+xml">', '<link rel="icon" href="icons/favicon-48.png" type="image/png">')
    open(idx, 'w', encoding='utf-8').write(html)
    mf = os.path.join(site, 'manifest.webmanifest')
    m = json.load(open(mf, encoding='utf-8'))
    m['icons'] = [i for i in m['icons'] if not i['src'].endswith('.svg')]
    m['background_color'] = '#ffffff'
    json.dump(m, open(mf, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('icons ->', out)
