# Certificate for the Federal Tax Law Updates - 3 Hours course, from the 2026 20 Hour certificate.
# The course text block is removed by combining the 20 Hour and 5 Hour certificates (same background, text in
# different places: keep the lighter pixel), inpainting what both share, then the new text is set in the same
# fonts / sizes / colour.
import sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

D = '/tmp/claude-0/-home-user-claude/a87e1049-a577-5d82-8622-77f8a784fec1/scratchpad/'
a = np.array(Image.open(D + 'indiv/cert20.png').convert('RGBA'))
b = np.array(Image.open(D + 'indiv/cert5.png').convert('RGBA'))
y0, y1, x0, x1 = 760, 1086, 215, 2265
ra, rb = a[y0:y1, x0:x1, :3], b[y0:y1, x0:x1, :3]
la = cv2.cvtColor(ra, cv2.COLOR_RGB2GRAY).astype(int); lb = cv2.cvtColor(rb, cv2.COLOR_RGB2GRAY).astype(int)
sa = cv2.cvtColor(ra, cv2.COLOR_RGB2HSV)[:, :, 1].astype(int); sb = cv2.cvtColor(rb, cv2.COLOR_RGB2HSV)[:, :, 1].astype(int)
# Score = how much a pixel looks like text/logo (dark or strongly coloured); take the less text-like one.
score_a = (255 - la) + np.maximum(0, sa - 90) * 2
score_b = (255 - lb) + np.maximum(0, sb - 90) * 2
reg = np.where((score_b < score_a)[:, :, None], rb, ra).copy()
g = cv2.cvtColor(reg, cv2.COLOR_RGB2GRAY); sat = cv2.cvtColor(reg, cv2.COLOR_RGB2HSV)[:, :, 1]
mask = (((g < 185) | (sat > 120)) * 255).astype(np.uint8)
mask = cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=1)
reg = cv2.inpaint(reg, mask, 5, cv2.INPAINT_TELEA)
a[y0:y1, x0:x1, :3] = reg
img = Image.fromarray(a)
d = ImageDraw.Draw(img)

title = ImageFont.truetype(D + 'fonts/OpenSans.ttf', 76); title.set_variation_by_name('SemiBold')
bold = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', 33)
lbl = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', 29)
reg_f = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', 29)
small = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', 26)
ink = (51, 51, 51, 255)
CX = 1240

def centred(text, font, y, fill=ink):
    w = d.textlength(text, font=font); d.text((CX - w / 2, y), text, font=font, fill=fill)

centred('CTEC 3 Hour Federal Tax Law Updates Course 2026', title, 768)
centred('This course includes 3 hours of Federal Tax Law Updates', bold, 872, (34, 34, 34, 255))
# "CTEC Course Number: 6280-CE-00006" (bold label + regular number), then the IRS number.
parts = [('CTEC Course Number: ', lbl), ('6280-CE-00006', reg_f)]
w = sum(d.textlength(t, font=f) for t, f in parts); x = CX - w / 2
for t, f in parts:
    d.text((x, 958), t, font=f, fill=(34, 34, 34, 255)); x += d.textlength(t, font=f)
centred('IRS Course Number: HPKCW-U-00007-24-S', small, 998, (34, 34, 34, 255))
img.save(D + 'indiv/cert3h.png', optimize=True)
img.convert('RGB').resize((img.width // 3, img.height // 3)).save(D + 'indiv/cert3h-s.png')
img.convert('RGB').crop((150, 660, 2330, 1120)).save(D + 'indiv/cert3h-zoom.png')
print('ok', img.size)
