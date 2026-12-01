# Build the Federal Tax Law Updates - 3 Hours PDF from the 2026 20 Hour book: cover rewritten, chapters 7-8,
# running header renamed, pages renumbered from 1, Student Notes kept, chapter bookmarks.
import io, sys
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.pdfbase.pdfmetrics import stringWidth

SRC, OUT = sys.argv[1], sys.argv[2]
NAME = 'Federal Tax Law Updates – 3 Hours'
CTEC = '6280-CE-00006'
IRS = 'HPKCW-U-00007-24-S'
CONTENT = list(range(84, 121))      # PDF pages 85-121 (0-based): Chapter 7 - Tax Year 2026, Chapter 8 - OBBBA
NOTES = list(range(177, 180))       # Student Notes
W, H = 612, 792

def overlay(draw):
    buf = io.BytesIO(); c = canvas.Canvas(buf, pagesize=(W, H)); draw(c); c.save(); buf.seek(0)
    return PdfReader(buf).pages[0]

def white(c, x0, y0, x1, y1):
    c.setFillColorRGB(1, 1, 1); c.setStrokeColorRGB(1, 1, 1); c.rect(x0, y0, x1 - x0, y1 - y0, fill=1, stroke=0); c.setFillColorRGB(0, 0, 0)

def header(c, right_aligned):
    # Running header: the 20 Hour course name (right) becomes this course's name.
    if right_aligned:
        white(c, 300, 743, 545, 758)
        c.setFont('Helvetica', 8.4); c.drawRightString(539.6, 747.6, NAME)

def number(c, n):
    white(c, 500, 34, 545, 49)
    c.setFont('Helvetica', 8.4); c.drawRightString(539.6, 39.0, str(n))

r = PdfReader(SRC)
w = PdfWriter()

# Cover (page 1 of the 20 Hour book) with this course's title and numbers.
def cover(c):
    header(c, True)
    white(c, 60, 506, 552, 552)        # title + edition line
    c.setFont('Helvetica-Bold', 17); c.drawCentredString(W / 2, 532.5, NAME)
    c.setFont('Helvetica', 10.5); c.drawCentredString(W / 2, 514.0, 'Tax Year 2026 Updated Edition')
    white(c, 60, 366, 552, 395)        # course numbers (2 lines)
    c.setFont('Helvetica', 8.4)
    parts = [('Helvetica', 'CTEC Course Number '), ('Helvetica-Bold', CTEC), ('Helvetica', '  |  IRS Course Number '), ('Helvetica-Bold', IRS)]
    total = sum(stringWidth(t, f, 8.4) for f, t in parts); x = (W - total) / 2
    for f, t in parts:
        c.setFont(f, 8.4); c.drawString(x, 385.2, t); x += stringWidth(t, f, 8.4)
    c.setFont('Helvetica', 8.4); c.drawCentredString(W / 2, 373.0, '3 CE credit hours · Federal Tax Law Updates category')
p = r.pages[0]; p.merge_page(overlay(cover)); w.add_page(p)

# Content + notes, renumbered from 1. Right-aligned header pages are the ones carrying the 20 Hour course name.
import pypdfium2 as pdfium
doc = pdfium.PdfDocument(SRC)
def has_course_header(i):
    tp = doc[i].get_textpage()
    return 'CTEC 20 Hour' in (tp.get_text_bounded(300, 743, 545, 758) or '')
n = 0
for i in CONTENT + NOTES:
    n += 1
    hdr = has_course_header(i)
    p = r.pages[i]
    p.merge_page(overlay(lambda c, hdr=hdr, n=n: (header(c, hdr), number(c, n))))
    w.add_page(p)

# Bookmarks.
w.add_outline_item('Cover', 0)
w.add_outline_item('Chapter 7 – Tax Year 2026', 1)
w.add_outline_item('Chapter 8 – Impact of the One Big Beautiful Bill Act', 1 + (108 - 84))
w.add_outline_item('Student Notes', 1 + len(CONTENT))
w.add_metadata({'/Title': NAME + ' | 2026 Updated', '/Author': 'California Tax Courses', '/Subject': 'CTEC ' + CTEC + ' | IRS ' + IRS})
w.compress_identical_objects(remove_identicals=True, remove_orphans=True)
with open(OUT, 'wb') as f: w.write(f)
print('pages', len(w.pages))
