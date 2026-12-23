"""AFSP version of taxcoursefinder.com: home page, About page, header and footer.

Usage: afsp_site.py dry      -> write HTML to S/afsp/dry/ for preview
       afsp_site.py publish  -> publish home (697), about (706), header (40), footer (41)
"""
import sys, os, json, random, html as H
sys.path.insert(0, '/tmp/claude-0/s/321914798327/scratchpad/tools')
from wp import *

CORAL, INK, PAPER = '#FF6B57', '#23272A', '#FAF7F2'
CHECKED = 'December 23, 2026'

# Five 18-hour AFSP packages for non-exempt preparers; prices as listed on each provider's site (checked CHECKED).
PROVIDERS = [
    dict(name='1st Attempt (TaxCE)', price='$70', note='18 Hour AFSP Package', url='https://www.taxce.com/annual-filing-season-program/18-hour-afsp-package-course',
         points=['6-hour AFTR course with test', '10 hours federal tax law, 2 hours ethics', 'Online, self-paced']),
    dict(name='Sequoia CPE', price='$79.50', note='18hr. AFTR Package', url='https://sequoiacpe.com/afsp',
         points=['6-hour AFTR course with test', 'Satisfies the full AFSP requirement', 'Online, self-paced']),
    dict(name='Gleim', price='$89.95', note='AFSP 18 Hour Bundle (limited-time price)', url='https://www.gleim.com/afsp/gleim-annual-filing-season-program-18-hour/',
         points=['6-hour AFTR course with 100-question test', 'Hours reported to the IRS for you', 'Online, on demand']),
    dict(name='Fast Forward Academy', price='$99', note='AFSP Bundle for Non-Exempt Preparers', url='https://fastforwardacademy.com/afsp-package-pricing',
         points=['6-hour AFTR, 10 hours federal tax law, 2 hours ethics', 'Open-book exams, multiple attempts', 'Automatic reporting to the IRS']),
    dict(name='Surgent Income Tax School', price='$119', note='Non-Exempt AFSP Package, online. $83.30 with code CHEER2026', url='https://www.surgentcpe.com/afsp-non-exempt',
         points=['Includes the 6-hour AFTR course', 'Online or textbook format', 'Exempt packages also offered']),
]

CSS = '''
.afsp{font-family:'Source Sans 3',system-ui,sans-serif;color:%(ink)s;background:%(paper)s;font-size:18px;line-height:1.6}
.afsp *{box-sizing:border-box}
.afsp p,.afsp li,.afsp h1,.afsp h2,.afsp h3{text-wrap:pretty}
.afsp h1,.afsp h2{font-family:Manrope,sans-serif;font-weight:200;letter-spacing:-.02em;text-wrap:balance;margin:0}
.afsp h1 b,.afsp h2 b{font-weight:800}
.afsp h1{font-size:clamp(40px,6vw,68px);line-height:1.05}
.afsp h2{font-size:clamp(32px,4.2vw,48px);line-height:1.12}
.afsp h3{font:800 21px/1.3 Manrope,sans-serif;margin:0}
.afsp .in{max-width:1160px;margin:0 auto;padding:0 28px}
.afsp .sec{padding:88px 0}
.afsp .eye{font:700 14px Manrope,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:%(coral)s;margin:0 0 16px}
.afsp .lead{font-size:21px;max-width:680px;color:#4A5257;margin:22px 0 0}
.afsp .btns{display:flex;gap:14px;flex-wrap:wrap;margin-top:34px}
.afsp .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;font:700 18px Manrope,sans-serif;border-radius:999px;padding:15px 30px;text-decoration:none}
.afsp .btn-dark{background:%(ink)s;color:#fff}.afsp .btn-dark:hover{background:#000}
.afsp .btn-line{border:2px solid %(ink)s;color:%(ink)s}.afsp .btn-line:hover{background:%(ink)s;color:#fff}
.afsp .btn-coral{background:%(coral)s;color:#fff}.afsp .btn-coral:hover{background:#E85A47}
.afsp .hero{background:%(ink)s;color:#fff;padding:96px 0 104px}
.afsp .hero .lead{color:#D6D9DB}.afsp .hero .btn-line{border-color:#fff;color:#fff}.afsp .hero .btn-line:hover{background:#fff;color:%(ink)s}
.afsp .facts{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:56px;max-width:860px}
.afsp .fact{border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:20px 22px}
.afsp .fact b{display:block;font:800 34px/1 Manrope,sans-serif;color:%(coral)s;margin-bottom:8px}
.afsp .fact span{font-size:16px;color:#D6D9DB}
.afsp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px;margin-top:44px}
.afsp .card{background:#fff;border:1px solid #E6E0D6;border-radius:20px;padding:28px;display:flex;flex-direction:column}
.afsp .card .price{font:800 40px/1 Manrope,sans-serif;margin:16px 0 6px}
.afsp .card .note{font-size:16px;color:#6A7378;margin:0 0 16px}
.afsp .card ul{list-style:none;padding:0;margin:0 0 24px;flex:1}
.afsp .card li{padding-left:26px;position:relative;margin:8px 0;font-size:17px}
.afsp .card li:before{content:"";position:absolute;left:2px;top:9px;width:12px;height:7px;border-left:3px solid %(coral)s;border-bottom:3px solid %(coral)s;transform:rotate(-45deg)}
.afsp .card .btn{width:100%%}
.afsp .small{font-size:15px;color:#6A7378;margin-top:22px}
.afsp .white{background:#fff}
.afsp .two{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:start}
.afsp .req{border-radius:20px;background:%(paper)s;border:1px solid #E6E0D6;padding:30px}
.afsp .req h3{margin-bottom:12px}
.afsp .req table{width:100%%;border-collapse:collapse;font-size:17px}
.afsp .req td{padding:12px 0;border-top:1px solid #E6E0D6}
.afsp .req td:last-child{text-align:right;font-weight:800;font-family:Manrope,sans-serif;white-space:nowrap}
.afsp .req tr:first-child td{border-top:0}
.afsp ol.steps{list-style:none;counter-reset:s;padding:0;margin:44px 0 0;display:grid;grid-template-columns:repeat(4,1fr);gap:20px}
.afsp ol.steps li{counter-increment:s;background:#fff;border:1px solid #E6E0D6;border-radius:20px;padding:26px}
.afsp ol.steps li:before{content:counter(s);display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%%;background:%(coral)s;color:#fff;font:800 18px Manrope,sans-serif;margin-bottom:16px}
.afsp ol.steps p{margin:8px 0 0;font-size:17px;color:#4A5257}
.afsp details{border-top:1px solid #E6E0D6;padding:20px 0}
.afsp details:last-child{border-bottom:1px solid #E6E0D6}
.afsp summary{cursor:pointer;font:700 20px/1.35 Manrope,sans-serif;list-style:none;display:flex;justify-content:space-between;gap:20px}
.afsp summary::-webkit-details-marker{display:none}
.afsp summary:after{content:"+";color:%(coral)s;font-weight:800;font-size:26px;line-height:1}
.afsp details[open] summary:after{content:"\\2013"}
.afsp details p{margin:12px 0 0;color:#4A5257;max-width:820px}
.afsp a.tx{color:%(ink)s;font-weight:700;text-decoration:underline;text-decoration-color:%(coral)s;text-underline-offset:3px}
.afsp .cta{background:%(coral)s;color:#fff;text-align:center}
.afsp .cta .btns{justify-content:center}
@media (max-width:900px){.afsp .two{grid-template-columns:1fr;gap:36px}.afsp ol.steps{grid-template-columns:1fr 1fr}}
@media (max-width:640px){.afsp{font-size:17px}.afsp .sec{padding:64px 0}.afsp .hero{padding:64px 0 72px}.afsp .in{padding:0 20px}
 .afsp .facts{grid-template-columns:1fr;margin-top:40px}.afsp ol.steps{grid-template-columns:1fr}
 .afsp .btns{flex-direction:column}.afsp .btns .btn{width:100%%}.afsp .lead{font-size:19px}}
''' % dict(ink=INK, paper=PAPER, coral=CORAL)

def card(p):
    pts = ''.join('<li>%s</li>' % H.escape(x) for x in p['points'])
    return ('<div class="card"><h3>%s</h3><div class="price">%s</div><p class="note">%s</p><ul>%s</ul>'
            '<a class="btn btn-dark" href="%s" target="_blank" rel="noopener nofollow">View course <span aria-hidden="true" style="color:%s">&rarr;</span></a></div>'
            % (H.escape(p['name']), p['price'], H.escape(p['note']), pts, p['url'], CORAL))

FAQ = [
    ('Is the Annual Filing Season Program required?', 'No. The AFSP is voluntary. Anyone with a valid PTIN can prepare returns for pay, but the AFSP Record of Completion lists you in the IRS directory of preparers and gives you limited representation rights.'),
    ('How many hours do I need?', 'Most unenrolled preparers need 18 hours: the 6-hour Annual Federal Tax Refresher (AFTR) course with its test, 10 hours of federal tax law and 2 hours of ethics. Exempt preparers need 15 hours: 3 hours of federal tax law updates, 10 hours of federal tax law and 2 hours of ethics.'),
    ('Who is exempt from the 6-hour AFTR course?', 'The IRS exempts preparers who passed the Registered Tax Return Preparer test and certain other recognized national and state tests. Exempt preparers complete 15 hours instead of 18.'),
    ('When is the deadline?', 'Complete your hours by December 31 to receive a Record of Completion for the coming filing season. You also need to renew your PTIN and consent to the Circular 230 obligations.'),
    ('Who reports my hours to the IRS?', 'Your course provider. IRS-approved continuing education providers report completed hours to the IRS under your PTIN. Check your PTIN account to confirm they arrived.'),
    ('What does the Record of Completion let me do?', 'You are listed in the IRS Directory of Federal Tax Return Preparers with Credentials and Select Qualifications, and you can represent clients whose returns you prepared and signed before revenue agents, customer service representatives and the Taxpayer Advocate Service.'),
]
FAQ_LD = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}

IRS = 'https://www.irs.gov/tax-professionals/annual-filing-season-program'

def home():
    cards = ''.join(card(p) for p in PROVIDERS)
    faq = ''.join('<details><summary>%s</summary><p>%s</p></details>' % (H.escape(q), H.escape(a)) for q, a in FAQ)
    return f'''<style>{CSS}</style><div class="afsp">
<section class="hero"><div class="in">
<p class="eye">IRS Annual Filing Season Program</p>
<h1>Compare <b>18-hour AFSP courses</b> side by side</h1>
<p class="lead">Five IRS-approved providers, one page. See what each 18-hour AFSP package costs and what it includes, then earn your Record of Completion before the December 31 deadline.</p>
<div class="btns"><a class="btn btn-coral" href="#compare">Compare AFSP courses</a><a class="btn btn-line" href="#requirements">AFSP requirements</a></div>
<div class="facts"><div class="fact"><b>18</b><span>hours for most preparers</span></div><div class="fact"><b>6</b><span>hour AFTR course with test</span></div><div class="fact"><b>Dec 31</b><span>deadline to finish your hours</span></div></div>
</div></section>

<section class="sec" id="compare"><div class="in">
<p class="eye">Compare providers</p>
<h2>Five 18-hour <b>AFSP packages</b></h2>
<p class="lead">Each package covers the full 18 hours for non-exempt preparers: the 6-hour AFTR course with test, 10 hours of federal tax law and 2 hours of ethics.</p>
<div class="grid" id="afsp-grid">{cards}</div><script>(function(){{var g=document.getElementById("afsp-grid");if(!g)return;var c=[].slice.call(g.children);for(var i=c.length-1;i>0;i--){{var j=Math.floor(Math.random()*(i+1)),x=c[i];c[i]=c[j];c[j]=x}}c.forEach(function(e){{g.appendChild(e)}})}})()</script>
<p class="small">Providers appear in random order. Prices as listed on each provider’s website on {CHECKED}. Prices and promotions change, so confirm on the provider’s site before you buy. Tax Course Finder is independent and is not paid for these listings.</p>
</div></section>

<section class="sec white" id="requirements"><div class="in two">
<div><p class="eye">Requirements</p><h2>What the AFSP <b>asks of you</b></h2>
<p class="lead">The Annual Filing Season Program recognizes unenrolled return preparers who keep up with continuing education. To get your Record of Completion, you:</p>
<ul style="margin:20px 0 0;padding-left:22px"><li>Complete your continuing education hours by December 31</li><li>Renew your PTIN for the coming year</li><li>Consent to the obligations in Circular 230, Subpart B and section 10.51</li></ul>
<p style="margin-top:20px">Source: <a class="tx" href="{IRS}" target="_blank" rel="noopener">IRS Annual Filing Season Program</a></p></div>
<div style="display:grid;gap:20px">
<div class="req"><h3>Non-exempt preparers: 18 hours</h3><table><tr><td>Annual Federal Tax Refresher (AFTR) with test</td><td>6 hrs</td></tr><tr><td>Federal tax law</td><td>10 hrs</td></tr><tr><td>Ethics</td><td>2 hrs</td></tr></table></div>
<div class="req"><h3>Exempt preparers: 15 hours</h3><table><tr><td>Federal tax law updates</td><td>3 hrs</td></tr><tr><td>Federal tax law</td><td>10 hrs</td></tr><tr><td>Ethics</td><td>2 hrs</td></tr></table></div>
</div></div></section>

<section class="sec" id="how"><div class="in">
<p class="eye">How it works</p><h2>Four steps to your <b>Record of Completion</b></h2>
<ol class="steps">
<li><h3>Renew your PTIN</h3><p>Your PTIN must be current for the coming year.</p></li>
<li><h3>Pick a package</h3><p>Choose an 18-hour package, or 15 hours if you are exempt from the AFTR.</p></li>
<li><h3>Finish by Dec 31</h3><p>Complete every hour, including the AFTR test, before the deadline.</p></li>
<li><h3>Consent online</h3><p>Accept the Circular 230 consent in your PTIN account to receive your record.</p></li>
</ol></div></section>

<section class="sec white" id="faq"><div class="in" style="max-width:920px">
<p class="eye">FAQ</p><h2 style="margin-bottom:28px">AFSP <b>questions</b>, answered</h2>{faq}
</div></section>

<section class="sec cta"><div class="in">
<h2 style="color:#fff">Ready to finish your <b>AFSP hours?</b></h2>
<div class="btns"><a class="btn btn-dark" href="#compare">Compare AFSP courses</a></div>
</div></section>
</div>'''

def about():
    return f'''<style>{CSS}</style><div class="afsp">
<section class="hero"><div class="in"><p class="eye">About</p><h1>An independent guide to <b>AFSP courses</b></h1>
<p class="lead">Tax Course Finder compares 18-hour Annual Filing Season Program packages from IRS-approved providers, so tax preparers can see price and coverage in one place.</p></div></section>
<section class="sec"><div class="in" style="max-width:860px">
<h2>How we <b>compare</b></h2>
<p>Every provider is checked the same way: the price listed on its own website, what the package includes and how hours are reported to the IRS. We list the date we last checked, and we don’t accept payment for placement.</p>
<p>Tax Course Finder is not affiliated with or endorsed by the IRS or by the providers listed.</p>
<h2 style="margin-top:48px" id="contact">Contact</h2>
<p>Questions or corrections: <a class="tx" href="mailto:hello@taxcoursefinder.com">hello@taxcoursefinder.com</a></p>
</div></section></div>'''

LOGO = (f'<a href="/" aria-label="Tax Course Finder home" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:inherit">'
        f'<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="{CORAL}"/><path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        f'<span style="font:200 24px/1 Manrope,sans-serif;letter-spacing:-.01em;white-space:nowrap">tax course <b style="font-weight:800">finder</b></span></a>')

PLUG = 'https://taxcoursefinder.com/wp-content/plugins/tcf-directory-manager/assets/fonts/'
FONTS = (''.join('<link rel="preload" href="%s%s-latin.woff2" as="font" type="font/woff2" crossorigin>' % (PLUG, n) for n in ('manrope', 'source-sans-3')) + '<style>' +
         ''.join("@font-face{font-family:'%s';font-style:normal;font-weight:%s;font-display:swap;src:url(%s%s-latin.woff2) format('woff2')}" % (f, w, PLUG, n)
                 for f, w, n in (('Manrope', '200 800', 'manrope'), ('Source Sans 3', '200 900', 'source-sans-3'))) + '</style>')

def header():
    nav = [('/#compare', 'Compare Courses'), ('/#requirements', 'Requirements'), ('/#faq', 'FAQ'), ('/about/', 'About')]
    links = ''.join(f'<a href="{u}" style="color:{INK};text-decoration:none;font:600 17px Manrope,sans-serif;white-space:nowrap">{t}</a>' for u, t in nav[1:])
    return FONTS + (f'<style>.tcfh-nav{{display:flex;align-items:center;gap:28px}}@media(max-width:760px){{.tcfh-nav a.tcfh-l{{display:none}}.tcfh-in{{padding:14px 16px!important;gap:10px!important}}.tcfh-in>a span{{font-size:19px!important}}.tcfh-in>a svg{{width:24px;height:24px}}.tcfh-cta{{padding:10px 16px!important;font-size:15px!important}}}}</style>'
            f'<header id="top" class="tcf-header" style="background:#fff;border-bottom:1px solid #E6E0D6;position:sticky;top:0;z-index:50">'
            f'<div class="tcfh-in" style="max-width:1160px;margin:0 auto;padding:18px 28px;display:flex;align-items:center;justify-content:space-between;gap:20px;color:{INK}">{LOGO}'
            f'<nav class="tcfh-nav" aria-label="Main">' + links.replace('<a ', '<a class="tcfh-l" ') +
            f'<a class="tcfh-cta" href="/#compare" style="background:{INK};color:#fff;border-radius:999px;padding:11px 22px;text-decoration:none;font:700 16px Manrope,sans-serif;white-space:nowrap">Compare Courses</a></nav></div></header>')

def footer():
    links = [('/#compare', 'Compare AFSP courses'), ('/#requirements', 'AFSP requirements'), ('/#faq', 'FAQ'), ('/about/', 'About'), ('/privacy-policy/', 'Privacy Policy'), ('/terms-of-use/', 'Terms of Use')]
    l = ''.join(f'<a href="{u}" style="color:#D6D9DB;text-decoration:none;white-space:nowrap">{t}</a>' for u, t in links)
    return (f'<footer id="site-footer" class="tcf-footer" style="background:{INK};color:#fff;padding:56px 28px 40px;font-family:\'Source Sans 3\',sans-serif">'
            f'<div style="max-width:1160px;margin:0 auto">{LOGO}'
            f'<nav aria-label="Footer" style="display:flex;flex-wrap:wrap;gap:12px 28px;margin:28px 0;font-size:17px">{l}</nav>'
            f'<p style="font-size:15px;color:#A9B0B4;margin:0;max-width:760px;text-wrap:pretty">Independent comparison website. Not affiliated with or endorsed by the IRS or the providers listed. © 2026 Tax Course Finder LLC</p>'
            f'</div></footer>')

def el_data(html):
    rid = lambda: '%08x' % random.getrandbits(32)
    return [{'id': rid(), 'elType': 'container', 'isInner': False,
             'settings': {'content_width': 'full', 'flex_direction': 'column', 'padding': {'unit': 'px', 'top': '0', 'right': '0', 'bottom': '0', 'left': '0', 'isLinked': True},
                          'flex_gap': {'column': '0', 'row': '0', 'unit': 'px', 'isLinked': True, 'size': 0}},
             'elements': [{'id': rid(), 'elType': 'widget', 'widgetType': 'html', 'settings': {'html': html}, 'elements': []}]}]

def main_wrap(h):
    return '<div id="content" tabindex="-1" style="outline:none" role="main">' + h + '</div>'

PAGES = {
    697: ('AFSP Courses: Compare 18-Hour Packages', main_wrap(home()) + '<script type="application/ld+json">' + json.dumps(FAQ_LD).replace('</', '<\\/') + '</script>',
          'Compare 18 Hour AFSP Courses: Prices From 5 Providers', 'Compare 18-hour IRS Annual Filing Season Program (AFSP) packages from five IRS-approved providers: prices, what is included and the December 31 deadline.'),
    706: ('About', main_wrap(about()), 'About Tax Course Finder', 'Tax Course Finder is an independent guide comparing 18-hour AFSP course packages from IRS-approved providers.'),
}

if __name__ == '__main__':
    step = sys.argv[1]
    if step == 'dry':
        d = S + '/afsp/dry'; os.makedirs(d, exist_ok=True)
        page = lambda body: '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0">' + header() + body + footer()
        open(d + '/home.html', 'w').write(page(PAGES[697][1])); open(d + '/about.html', 'w').write(page(PAGES[706][1])); print('dry ok')
    if step == 'publish':
        s = session()
        for pid, (title, body, seo_t, seo_d) in PAGES.items():
            api(s, 'POST', 'wp/v2/pages/%d' % pid, json={'title': title, 'meta': {'_elementor_data': json.dumps(el_data(body), ensure_ascii=False), '_elementor_edit_mode': 'builder',
                    '_elementor_page_settings': {'hide_title': 'yes'}, '_yoast_wpseo_title': seo_t, '_yoast_wpseo_metadesc': seo_d}})
            back = api(s, 'GET', 'wp/v2/pages/%d?context=edit' % pid)['meta']['_elementor_data']
            print('page', pid, json.loads(back)[0]['elements'][0]['settings']['html'] == body)
        for tid, h in ((40, header()), (41, footer())):
            api(s, 'POST', 'wp/v2/elementor_library/%d' % tid, json={'meta': {'_elementor_data': json.dumps(el_data(h), ensure_ascii=False)}})
            back = api(s, 'GET', 'wp/v2/elementor_library/%d?context=edit' % tid)['meta']['_elementor_data']
            print('template', tid, json.loads(back)[0]['elements'][0]['settings']['html'] == h)
