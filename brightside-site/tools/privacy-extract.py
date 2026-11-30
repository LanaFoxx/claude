# Converts the Fossil Free Media privacy policy page (saved HTML) into clean HTML for an Elementor
# Text Editor widget: section titles (ALL CAPS) -> h2, short sub-titles -> h3, paragraphs and lists kept,
# all classes/spans stripped. Wording is copied verbatim.
#   python3 -I tools/privacy-extract.py saved-page.html out.html
import html
import re
import sys

src = open(sys.argv[1], encoding='utf-8').read()
start = src.find('<p class="p1"><b>INTRODUCTION')
end = src.find('</div>', src.find('info@fossilfree.media', start))
body = src[start:end]

blocks = re.findall(r'(?s)<(p|ul|ol)\b[^>]*>(.*?)</\1>', body)
out = []


def clean(t):
    t = re.sub(r'<br\s*/?>', ' ', t)
    t = re.sub(r'(?s)<(?!/?(strong|em|a)\b)[^>]+>', '', t)
    t = re.sub(r'<(strong|em)\b[^>]*>', r'<\1>', t)
    t = html.unescape(t).replace('\xa0', ' ')
    t = re.sub(r'\s+', ' ', t).strip()
    return html.escape(t, quote=False).replace('&lt;', '<').replace('&gt;', '>')


for i, (tag, inner) in enumerate(blocks):
    if tag in ('ul', 'ol'):
        items = [clean(x) for x in re.findall(r'(?s)<li\b[^>]*>(.*?)</li>', inner)]
        out.append(f'<{tag}>' + ''.join(f'<li>{x}</li>' for x in items if x) + f'</{tag}>')
        continue
    t = clean(inner)
    plain = re.sub(r'<[^>]+>', '', t)
    if len(plain) <= 1:  # empty / stray single-letter artefacts in the source
        continue
    if plain.isupper() and len(plain) < 60:
        out.append(f'<h2>{plain.title() if False else plain}</h2>')
    elif len(plain) < 60 and not plain.rstrip().endswith(('.', ':')) and '@' not in plain:
        out.append(f'<h3>{plain}</h3>')
    else:
        t = t.replace('info@fossilfree.media', '<a href="mailto:info@fossilfree.media">info@fossilfree.media</a>')
        out.append(f'<p>{t}</p>')

open(sys.argv[2], 'w', encoding='utf-8').write('\n'.join(out))
print(len(out), 'blocks')
