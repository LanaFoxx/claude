#!/usr/bin/env python3
"""Builds the client handoff sheet (Cabrera-Torres-SEO-Handoff.xlsx) from the page files, the plan and the
status below. Re-run at the end of the project after updating STATUS / TECH / ACCESS.

    python3 seo/handoff/build_handoff.py [out.xlsx]
"""
import glob
import json
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = 'https://cabreratorres.com'
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'seo', 'handoff', 'Cabrera-Torres-SEO-Handoff.xlsx')

# Page status for every new page (update at launch): 'Draft (noindex)' -> 'Live (indexed)'.
PAGE_STATUS = 'Live and indexable (Dec 12, 2026)'

TECH = [
    # (item, what was done, status, date)
    ('LegalService / LocalBusiness schema', 'Firm name, address, phone, languages, founder and Gwinnett service area on every page (Code Snippets: "CT SEO")', 'Done', '2026-12-10'),
    ('Organization schema', 'Yoast Organization + WebPage + Breadcrumb graph; LegalService linked to it', 'Done', '2026-12-10'),
    ('FAQ schema', 'FAQPage structured data on every new page (FAQ accordion)', 'Done', '2026-12-10'),
    ('hreflang (English / Spanish)', 'Server-side alternate links on every page that has both language versions', 'Done', '2026-12-10'),
    ('Title tags', 'Trimmed to 60 characters or fewer: home, Cases We Handle and the Spanish pages; all 28 new pages within limit', 'Done', '2026-12-10'),
    ('Meta descriptions', 'Added to Privacy Policy and SMS Terms; all 28 new pages 140-155 characters', 'Done', '2026-12-10'),
    ('Headings', 'One H1 per page with H2/H3 structure (existing pages audited; new pages built that way)', 'Done', '2026-12-10'),
    ('Broken links', 'Internal links on every sitemap URL checked: 0 broken', 'Done', '2026-12-10'),
    ('Canonicals and robots.txt', 'Canonical tags correct on every page; robots.txt allows crawling and lists the sitemap', 'Done', '2026-12-10'),
    ('Mobile', 'All 28 new pages plus home, Cases We Handle and Contact (English and Spanish) checked at 360, 390, 430 and 768 px: no sideways scroll, no text under 12 px, long buttons wrap, 20 px form checkbox, click-to-call and form on every page', 'Done', '2026-12-14'),
    ('Built with native Elementor widgets', 'New pages use Heading, Text Editor, Image, Icon List, Button, Divider, Accordion and Form widgets only: no HTML widgets, so every part is editable in Elementor', 'Done', '2026-12-14'),
    ('Page speed', 'Lighthouse on the new pages (see Speed tab)', 'Done', '2026-12-10'),
    ('Images', 'One photo per new page; descriptive alt text on every image in the media library', 'Done', '2026-12-10'),
    ('Indexing of new pages', 'All 28 pages indexable and listed in the Yoast sitemap (page-sitemap.xml) after client approval', 'Done', '2026-12-12'),
    ('Internal linking (nav, footer, hub)', 'Nav dropdown under Cases We Handle (top cases first); footer Case Types and Areas We Serve lists; city pages list every case type; hub links and directory of every new page; home page case cards; 3+ related links on every new page; English/Spanish pairs for the top cases', 'Done', '2026-12-12'),
    ('Top case pages', 'Truck/18-wheeler, car accident and slip-and-fall pages (English and Spanish) expanded to 1,300+ words with 7 FAQs each', 'Done', '2026-12-12'),
    ('Archive pages hidden from Google', 'Yoast: category archives set to noindex, author archives turned off (they redirect to the home page); category and author sitemaps removed', 'Done', '2026-12-20'),
    ('Blog posts credited to Jennifer', 'WordPress author "Jennifer Cabrera-Torres, Esq." (bio, link to /meet-jennifer/); all 6 posts reassigned, so the byline, Article schema and twitter:data show her name', 'Done', '2026-12-20'),
    ('301 redirects', '/truck-accidents-different/ to /truck-accident-lawyer/, /georgia-dog-bite-law/ to /dog-bite-lawyer/, /fell-in-a-store/ to /slip-and-fall-lawyer/; removed from the post sitemap, Resources page and related links', 'Done', '2026-12-20'),
    ('Footer link lists', '"Case Types" (all 13 case pages) and "Areas We Serve" (Gwinnett hub + 7 city pages) in the English and Spanish footers; Spanish pages used where they exist', 'Done', '2026-12-20'),
    ('City and case-page cross-links', '"Cases We Handle in <City>" list (all 13 case types) on the 7 city pages; every case-type page links to the Gwinnett County hub', 'Done', '2026-12-20'),
    ('Cache preload', 'W3 Total Cache page-cache preload on, from /sitemap_index.xml (20 pages every 15 minutes)', 'Done', '2026-12-20'),
    ('LegalService schema additions', 'geo (lat/long from the street address), hasMap (Google Maps link), openingHoursSpecification (office Mon-Fri 9-5), contactPoint with the phone answered 24/7. sameAs waits for the firm\'s updated profile links', 'Done (sameAs pending)', '2026-12-20'),
    ('Firm name consistency', '"Cabrera Torres Law Firm" (no hyphen) in the WordPress site title, Yoast Organization and Website names (the Website name had read "Dream Web Digital"), og:site_name, logo and image alt text; Contact page hours updated to 9-5', 'Done', '2026-12-20'),
    ('Security headers', 'Strict-Transport-Security (1 year, includeSubDomains), X-Content-Type-Options nosniff, X-Frame-Options SAMEORIGIN via W3 Total Cache (cached pages included)', 'Done', '2026-12-20'),
    ('Twitter tags', 'twitter:title and twitter:image on every page (from the Open Graph title and image)', 'Done', '2026-12-20'),
    ('Home page consultation form', 'Free case review form (same as the case pages) on the English and Spanish home pages, above the closing call-to-action', 'Done', '2026-12-20'),
    ('Sitemap submitted to Search Console', 'Submit /sitemap_index.xml and request indexing of the new pages', 'Access granted Dec 17; in progress', ''),
    ('GA4 + conversion tracking verified', 'Form submissions and click-to-call recorded as conversions', 'Access granted Dec 17; in progress', ''),
]

ACCESS = [
    ('Google Search Console', 'Add mike@dreamwebdigital.com as Owner (or Full user) on the cabreratorres.com property', 'Granted Dec 17'),
    ('Google Analytics 4', 'Add mike@dreamwebdigital.com as Editor on the GA4 property; share the Measurement ID (G-...)', 'Granted Dec 17'),
]

AFTER = [
    'Keep publishing: one helpful article or case-type update a month keeps the site growing.',
    'Ask happy clients for Google reviews; reviews and the Google Business Profile drive the map pack.',
    'Keep the Google Business Profile name, address and phone exactly as on the website.',
    'Check Search Console monthly: Pages (indexing), Performance (queries and clicks) and any errors.',
    'Before changing a page URL, ask us to set up a redirect so rankings are not lost.',
    'Case results: only add results the firm approves, always with "Prior results do not guarantee a similar outcome."',
]

HEAD = Font(bold=True, color='FFFFFF')
FILL = PatternFill('solid', fgColor='2B1D17')
WRAP = Alignment(wrap_text=True, vertical='top')


MOVED = ('/truck-accidents-different/', '/georgia-dog-bite-law/', '/fell-in-a-store/')
HUB = '/gwinnett-county-personal-injury-lawyer/'


def related(p):
    # Same rules as pages/seo.cjs: redirected posts dropped, case-type pages (1-13) link to the Gwinnett hub.
    r = [u for u in p.get('related', []) if u not in MOVED]
    return ([HUB] if 1 <= p['n'] <= 13 and HUB not in r else []) + r


def sheet(wb, title, cols, rows, widths):
    ws = wb.create_sheet(title)
    ws.append(cols)
    for c in ws[1]:
        c.font, c.fill, c.alignment = HEAD, FILL, Alignment(vertical='center', wrap_text=True)
    for r in rows:
        ws.append(list(r))
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = WRAP
    ws.freeze_panes = 'A2'
    return ws


def main():
    plan = json.load(open(os.path.join(ROOT, 'seo', 'page-plan.json')))
    groups = {p['url']: g['name'] for g in plan['groups'] for p in g['pages']}
    pages = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(ROOT, 'seo', 'content', '*.json')))]

    wb = Workbook()
    ov = wb.active
    ov.title = 'Overview'
    for r in [
        ('Cabrera Torres Law Firm: SEO project handoff',),
        ('',),
        ('New pages', len(pages)),
        ('English / Spanish', f"{sum(1 for p in pages if p.get('lang') != 'es')} / {sum(1 for p in pages if p.get('lang') == 'es')}"),
        ('Technical items done', sum(1 for t in TECH if t[2] == 'Done')),
        ('Technical items still open', sum(1 for t in TECH if t[2] != 'Done')),
        ('Prepared by', 'Michael Tarr, Dream Web Digital'),
    ]:
        ov.append(list(r))
    ov['A1'].font = Font(bold=True, size=14)
    ov.column_dimensions['A'].width = 30
    ov.column_dimensions['B'].width = 40

    sheet(wb, 'Pages', ['#', 'Group', 'Language', 'URL', 'Primary keyword', 'SEO title', 'Title chars', 'Meta description', 'Meta chars', 'H1', 'Related pages', 'Status'], [
        (p['n'], groups.get(p['url'], ''), 'Spanish' if p.get('lang') == 'es' else 'English', SITE + p['url'], p['focusKeyword'], p['seoTitle'], len(p['seoTitle']),
         p['metaDescription'], len(p['metaDescription']), p['h1'], ', '.join(related(p)), PAGE_STATUS) for p in pages
    ], [5, 16, 10, 48, 34, 44, 8, 60, 8, 44, 50, 28])

    sheet(wb, 'Existing pages', ['URL', 'Role after this project'], [(SITE + u, r) for u, r in plan['keep'].items()], [48, 90])
    sheet(wb, 'Technical SEO', ['Item', 'What was done', 'Status', 'Date'], TECH, [36, 90, 26, 12])

    speed_path = os.path.join(ROOT, 'seo', 'handoff', 'speed.json')
    speed = json.load(open(speed_path)) if os.path.exists(speed_path) else []
    sheet(wb, 'Speed', ['URL', 'Mobile performance', 'Desktop performance', 'Accessibility', 'Best practices', 'LCP (mobile)', 'CLS (mobile)'],
          [(SITE + s['url'], s.get('mobile'), s.get('desktop'), s.get('a11y'), s.get('bp'), s.get('lcp'), s.get('cls')) for s in speed], [48, 12, 12, 12, 12, 12, 12])

    sheet(wb, 'Access & tracking', ['Account', 'What is needed', 'Status'], ACCESS, [26, 80, 22])
    sheet(wb, 'Keeping it growing', ['Recommendation'], [(a,) for a in AFTER], [110])

    wb.save(OUT)
    print('wrote', OUT, len(pages), 'pages')


if __name__ == '__main__':
    main()
