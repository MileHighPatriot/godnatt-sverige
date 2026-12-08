"""Draws the app icon and saves every size the manifest and iPhone need.
Run: python3 tools/make-icons.py   (needs Pillow)"""
from PIL import Image, ImageDraw

S = 4  # draw at 4x, then shrink, for smooth edges
NIGHT, SNOW, AMBER, FALU, ROOF, DOOR = "#1B2440", "#F4F1EA", "#E8A33D", "#8E2A1E", "#6f2017", "#22304f"

def k(*v):
    return [x * S for x in v]

img = Image.new("RGB", (512 * S, 512 * S), NIGHT)
d = ImageDraw.Draw(img)

# moon (a snow circle with a night circle biting into it)
d.ellipse(k(320, 92, 392, 164), fill=SNOW)
d.ellipse(k(338, 80, 404, 146), fill=NIGHT)
# stars
for x, y, r in [(120, 120, 4), (190, 84, 3), (96, 210, 3), (420, 230, 3), (270, 104, 3)]:
    d.ellipse(k(x - r, y - r, x + r, y + r), fill=SNOW)
# snowy ground
d.ellipse(k(-140, 352, 652, 700), fill=SNOW)
# cottage
d.rectangle(k(166, 240, 346, 376), fill=FALU)
d.polygon(k(140, 248, 256, 150, 372, 248), fill=ROOF)
d.line(k(140, 248, 256, 150, 372, 248), fill=SNOW, width=14 * S, joint="curve")
for x, y in [(140, 248), (256, 150), (372, 248)]:
    d.ellipse(k(x - 7, y - 7, x + 7, y + 7), fill=SNOW)
d.rectangle(k(194, 274, 246, 326), fill=AMBER, outline=SNOW, width=7 * S)
d.line(k(220, 274, 220, 326), fill=SNOW, width=5 * S)
d.line(k(194, 300, 246, 300), fill=SNOW, width=5 * S)
d.rectangle(k(280, 284, 322, 376), fill=DOOR, outline=SNOW, width=7 * S)

for name, size in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)]:
    img.resize((size, size), Image.LANCZOS).save(f"icons/{name}", optimize=True)
    print("wrote", name)
