"""สร้างไอคอนแอป (หน้าจอโฮมมือถือ / PWA / โลโก้ในเว็บ) จากรูป icons/source.*

ใช้:  python3 tools/make_icons.py icons/source.webp <โฟลเดอร์ปลายทาง>
GitHub Actions เรียกให้เองตอน deploy

รูปต้นฉบับมี 2 แบบ
- ไอคอนมุมโค้ง พื้นหลังนอกมุมโปร่งใส (แบบปัจจุบัน): iPhone/iPad และ Android ตัดมุมให้เอง
  จึงต้องส่งรูปเต็มสี่เหลี่ยม สคริปต์จะไล่สีพื้นต่อออกไปให้เต็มมุม ไม่มีขอบขาวหรือขอบดำ
- ตราหรือโลโก้บนพื้นขาว/โปร่งใส: วางกลางพื้นขาว

ถ้ามี icons/source-full.* (โลโก้เดียวกันแบบพื้นเต็มสี่เหลี่ยม เผื่อขอบรอบตราไว้แล้ว) จะใช้รูปนั้นกับไอคอนที่ต้องเต็มสี่เหลี่ยมแทนการต่อพื้นเอง
"""
import glob, os, sys
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
im = Image.open(src).convert('RGBA')
W = 1024


def square(img):
    side = max(img.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    return sq


def is_tile(img):
    """พื้นทึบเต็มรูป เว้นเฉพาะมุมที่โปร่งใส = ไอคอนมุมโค้งสำเร็จรูป"""
    a, (w, h) = img.getchannel('A'), img.size
    corners = all(a.getpixel(p) < 16 for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
    edges = all(a.getpixel(p) > 239 for p in [(w // 2, h // 50), (w // 2, h - 1 - h // 50), (w // 50, h // 2), (w - 1 - w // 50, h // 2)])
    return corners and edges


def spread(img, mask, pad):
    """ต่อพื้นหลังออกไปให้เต็มสี่เหลี่ยม: แต่ละแถวใช้สีตรงขอบซ้ายและขวาของรูปแถวนั้น จึงไล่สีต่อเนื่องไม่มีรอยต่อ"""
    n, big = img.width, img.width + pad * 2
    px, mk = img.convert('RGB').load(), mask.load()
    rows = []
    for y in range(n):
        xs = [x for x in range(n) if mk[x, y] > 250] if y % 4 == 0 or y == n - 1 else None
        rows.append((px[xs[0], y], px[xs[-1], y]) if xs else None)
    known = [i for i, r in enumerate(rows) if r]
    ramp = Image.new('RGB', (2, big))
    for y in range(big):
        i = min(known, key=lambda k: abs(k + pad - y))
        ramp.putpixel((0, y), rows[i][0])
        ramp.putpixel((1, y), rows[i][1])
    ramp = ramp.resize((big, big), Image.BILINEAR).filter(ImageFilter.GaussianBlur(10))
    ramp.paste(img.convert('RGB'), (pad, pad), mask)
    return ramp


if is_tile(im):
    art = square(im).resize((W, W), Image.LANCZOS)
    # ตัดเส้นขอบบาง ๆ รอบไอคอนออกก่อนต่อพื้น ไม่เช่นนั้นจะเห็นเป็นรอยโค้งซ้อนกับมุมที่ระบบตัดให้
    room = Image.new('L', (W + 80, W + 80), 0)
    room.paste(art.getchannel('A').point(lambda v: 255 if v > 250 else 0), (40, 40))
    core = room.filter(ImageFilter.MinFilter(33)).filter(ImageFilter.GaussianBlur(3)).crop((40, 40, 40 + W, 40 + W))

    def full(size, scale):
        return spread(art, core, round((W / scale - W) / 2)).resize((size, size), Image.LANCZOS)

    def tile(size):
        return art.resize((size, size), Image.LANCZOS)
else:
    flat = Image.alpha_composite(Image.new('RGBA', im.size, (255, 255, 255, 255)), im).convert('RGB')
    diff = Image.eval(flat, lambda v: 255 - v).convert('L').point(lambda v: 255 if v > 12 else 0)
    art = square(im.crop(diff.getbbox() or (0, 0, im.width, im.height)))

    def full(size, scale):
        canvas = Image.new('RGBA', (size, size), (255, 255, 255, 255))
        n = max(1, round(size * scale * 0.92))
        a = art.resize((n, n), Image.LANCZOS)
        canvas.paste(a, ((size - n) // 2, (size - n) // 2), a)
        return canvas.convert('RGB')

    def tile(size):
        return full(size, 1)

wide = sorted(glob.glob(os.path.join(os.path.dirname(src) or '.', 'source-full.*')))
if wide:
    big = Image.open(wide[0]).convert('RGB')

    def full(size, scale):
        # scale 1 = ตัดขอบเผื่อออกให้ตราเต็มพอดี (iPhone) · 0.80 = ใช้ทั้งรูป (Android ตัดเป็นวงกลมได้)
        n = round(big.width * (0.8 / scale)); o = (big.width - n) // 2
        return big.crop((o, o, o + n, o + n)).resize((size, size), Image.LANCZOS)


def save(img, name, **kw):
    img.save(os.path.join(out, name), **kw)


save(full(180, 1), 'apple-touch-icon.png', optimize=True)       # iPhone / iPad ตัดมุมโค้งให้เอง
save(tile(192), 'icon-192.png', optimize=True)                  # Windows / Mac / Chrome
save(tile(512), 'icon-512.png', optimize=True)
save(full(192, 0.80), 'icon-maskable-192.png', optimize=True)   # Android: เผื่อพื้นที่ให้ตัดเป็นวงกลมได้โดยรูปไม่ขาด
save(full(512, 0.80), 'icon-maskable-512.png', optimize=True)
save(tile(48), 'favicon-48.png', optimize=True)
save(tile(256), 'logo-256.webp', quality=92, method=6)          # โลโก้ในหน้าเว็บ
print('icons ->', out)
