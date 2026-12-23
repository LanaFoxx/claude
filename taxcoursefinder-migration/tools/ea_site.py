"""Enrolled agent version of taxcoursefinder.com: EA exam prep + EA continuing education.
Reuses the styles, cards, logo and fonts from afsp_site.py.

Usage: ea_site.py dry | publish
"""
import sys, os, json, html as H
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/tmp/claude-0/s/321914798327/scratchpad/tools')
from wp import *
from afsp_site import CSS, CORAL, INK, LOGO, FONTS, el_data, main_wrap, card

CHECKED = 'December 23, 2026'

# Full EA exam review (all three SEE parts); prices as listed on each provider's site on CHECKED.
EXAM = [
    dict(name='Gleim', price='$454', note='Traditional EA Review (regular $699)', url='https://www.gleim.com/ea-review',
         points=['All three SEE parts', 'SmartAdapt study plan', 'Premium and test-bank options']),
    dict(name='Surgent', price='$499', note='EA Review Premier', url='https://surgent.com/ea-exam-review/course-pricing/',
         points=['All three SEE parts', 'Adaptive, AI-driven study plan', 'Access until you pass']),
    dict(name='Becker', price='$499', note='EA Review Essentials', url='https://www.becker.com/ea-review',
         points=['All three SEE parts', 'Premium and Pro packages add a pass guarantee', 'Concept and tax form videos']),
    dict(name='Fast Forward Academy', price='$549', note='EA Online Course', url='https://fastforwardacademy.com/',
         points=['155+ audio lectures', 'Access and updates until you pass', 'Academic support included']),
    dict(name='PassKey Learning Systems', price='$59.99/mo', note='HOCK EA Membership (50% off through Dec 31; regular $119.99/mo)', url='https://www.passkeyonline.com/ea-review',
         points=['Full preparation for all three parts', 'Monthly membership, cancel anytime', 'Pay only for the months you study']),
]

# Continuing education for enrolled agents; prices as listed on CHECKED.
CE = [
    dict(name='Gleim', price='$76', note='16 Hours Bundle (unlimited hours: $199.92)', url='https://www.gleim.com/products/productdetails.php/EA+CE+BUNDLE+UNL',
         points=['Meets the 16-hour annual minimum', 'IRS-approved courses', 'Hours reported to the IRS']),
    dict(name='101 Education Services', price='$109.95', note='24 Hour EA Continuing Education', url='https://www.irstaxtraining.com/',
         points=['19 hours federal tax law', '3 hours federal tax updates', '2 hours ethics']),
    dict(name='Surgent', price='$129', note='16-hour self-study package. $90.30 with code CHEER2026', url='https://www.surgentcpe.com/cpe-packages/enrolled-agent-ce',
         points=['16- or 40-hour packages', 'Self-study or live webinar', 'Automatic IRS credit reporting']),
    dict(name='Fast Forward Academy', price='$164', note='24 CE hours (unlimited: $219)', url='https://fastforwardacademy.com/',
         points=['IRS-approved tax courses', 'Online, self-paced', 'Unlimited-hours option']),
    dict(name='Becker', price='$181', note='EA CE Subscription, 12 months (regular $329)', url='https://www.becker.com/cpe/enrolled-agent-ce',
         points=['160+ hours of IRS-approved CE', 'Unlimited for 12 months', 'Covers more than the annual minimum']),
]

SHUFFLE = ('<script>document.querySelectorAll("[data-shuffle]").forEach(function(g){var c=[].slice.call(g.children);'
           'for(var i=c.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=c[i];c[i]=c[j];c[j]=x}c.forEach(function(e){g.appendChild(e)})})</script>')

IRS_BECOME = 'https://www.irs.gov/tax-professionals/enrolled-agents/become-an-enrolled-agent'
IRS_MAINTAIN = 'https://www.irs.gov/tax-professionals/enrolled-agents/maintain-your-enrolled-agent-status'

FAQ = [
    ('What is an enrolled agent?', 'An enrolled agent is a tax professional licensed by the IRS to represent taxpayers. It is the highest credential the IRS awards, and like attorneys and CPAs, enrolled agents have unlimited practice rights before the IRS.'),
    ('How do I become an enrolled agent?', 'Get a PTIN, pass all three parts of the Special Enrollment Examination (SEE) within three years, apply for enrollment on Form 23 and pass a suitability check that covers your tax compliance and criminal background.'),
    ('Who gives the SEE exam?', 'Since March 1, 2026, the SEE is developed and administered by PSI Services. You register, schedule your appointments and find the current exam fee on PSI’s SEE page.'),
    ('How much continuing education do enrolled agents need?', '72 hours every three years, with at least 16 hours each year. 2 of each year’s hours must be ethics. Courses must come from an IRS-approved continuing education provider.'),
    ('How often do enrolled agents renew?', 'Enrolled agents renew their enrollment every three years and renew their PTIN every year.'),
    ('Do I need a review course to pass the SEE?', 'No, but most candidates use one. The exam covers individuals, businesses, and representation, practices and procedures, so a structured course and practice questions help you study all three parts.'),
]
FAQ_LD = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}

def home():
    exam = ''.join(card(p) for p in EXAM)
    ce = ''.join(card(p) for p in CE)
    faq = ''.join('<details><summary>%s</summary><p>%s</p></details>' % (H.escape(q), H.escape(a)) for q, a in FAQ)
    note = f'<p class="small">Providers appear in random order. Prices as listed on each provider’s website on {CHECKED}. Prices and promotions change, so confirm on the provider’s site before you buy. Tax Course Finder is independent and is not paid for these listings.</p>'
    return f'''<style>{CSS}</style><div class="afsp">
<section class="hero"><div class="in">
<p class="eye">Enrolled agents</p>
<h1>Compare <b>enrolled agent courses</b> side by side</h1>
<p class="lead">Studying for the Special Enrollment Exam, or keeping your EA credential current? Compare exam prep and continuing education from IRS-approved providers on one page.</p>
<div class="btns"><a class="btn btn-coral" href="#exam-prep">Compare EA exam prep</a><a class="btn btn-line" href="#continuing-education">Compare EA CE</a></div>
<div class="facts"><div class="fact"><b>3</b><span>SEE exam parts to pass</span></div><div class="fact"><b>72</b><span>CE hours every three years</span></div><div class="fact"><b>16</b><span>CE hours minimum each year</span></div></div>
</div></section>

<section class="sec" id="exam-prep"><div class="in">
<p class="eye">Become an EA</p>
<h2>EA exam prep, <b>five providers</b></h2>
<p class="lead">Review courses for all three parts of the Special Enrollment Examination: individuals, businesses, and representation, practices and procedures.</p>
<div class="grid" data-shuffle>{exam}</div>{note}
</div></section>

<section class="sec white" id="requirements"><div class="in two">
<div><p class="eye">Requirements</p><h2>How to become an <b>enrolled agent</b></h2>
<p class="lead">Enrolled agent status is the highest credential the IRS awards. To earn it, you:</p>
<ul style="margin:20px 0 0;padding-left:22px"><li>Get a preparer tax identification number (PTIN)</li><li>Pass all three parts of the SEE within three years</li><li>Apply for enrollment on Form 23 and pay the enrollment fee</li><li>Pass a suitability check covering tax compliance and criminal background</li></ul>
<p style="margin-top:20px">Source: <a class="tx" href="{IRS_BECOME}" target="_blank" rel="noopener">IRS: Become an enrolled agent</a></p></div>
<div style="display:grid;gap:20px">
<div class="req"><h3>Special Enrollment Examination</h3><table><tr><td>Part 1: Individuals</td><td>Required</td></tr><tr><td>Part 2: Businesses</td><td>Required</td></tr><tr><td>Part 3: Representation, practices and procedures</td><td>Required</td></tr><tr><td>Window to pass all three parts</td><td>3 years</td></tr></table></div>
<div class="req"><h3>Keeping your credential</h3><table><tr><td>Continuing education per 3-year cycle</td><td>72 hrs</td></tr><tr><td>Minimum each year</td><td>16 hrs</td></tr><tr><td>Ethics each year</td><td>2 hrs</td></tr><tr><td>Enrollment renewal</td><td>Every 3 yrs</td></tr></table></div>
</div></div></section>

<section class="sec" id="continuing-education"><div class="in">
<p class="eye">Stay enrolled</p>
<h2>EA continuing education, <b>five providers</b></h2>
<p class="lead">IRS-approved CE for enrolled agents: at least 16 hours a year, including 2 hours of ethics, and 72 hours over each three-year cycle.</p>
<div class="grid" data-shuffle>{ce}</div>{note}
</div></section>

<section class="sec white" id="how"><div class="in">
<p class="eye">How it works</p><h2>Four steps to <b>your EA credential</b></h2>
<ol class="steps">
<li><h3>Get a PTIN</h3><p>Register for your preparer tax identification number with the IRS.</p></li>
<li><h3>Pass the SEE</h3><p>Schedule all three parts with PSI and pass them within three years.</p></li>
<li><h3>Apply on Form 23</h3><p>Apply for enrollment and pass the IRS suitability check.</p></li>
<li><h3>Keep up your CE</h3><p>Complete 16+ hours a year and 72 hours every three years.</p></li>
</ol></div></section>

<section class="sec" id="faq"><div class="in" style="max-width:920px">
<p class="eye">FAQ</p><h2 style="margin-bottom:28px">Enrolled agent <b>questions</b>, answered</h2>{faq}
<p class="small">Sources: <a class="tx" href="{IRS_BECOME}" target="_blank" rel="noopener">IRS: Become an enrolled agent</a> · <a class="tx" href="{IRS_MAINTAIN}" target="_blank" rel="noopener">IRS: Enrolled agent renewal</a></p>
</div></section>

<section class="sec cta"><div class="in">
<h2 style="color:#fff">Ready to take the next step <b>as an EA?</b></h2>
<div class="btns"><a class="btn btn-dark" href="#exam-prep">Compare EA exam prep</a><a class="btn btn-dark" href="#continuing-education">Compare EA CE</a></div>
</div></section>
</div>{SHUFFLE}'''

def about():
    return f'''<style>{CSS}</style><div class="afsp">
<section class="hero"><div class="in"><p class="eye">About</p><h1>An independent guide to <b>enrolled agent courses</b></h1>
<p class="lead">Tax Course Finder compares enrolled agent exam prep and continuing education from IRS-approved providers, so you can see price and coverage in one place.</p></div></section>
<section class="sec"><div class="in" style="max-width:860px">
<h2>How we <b>compare</b></h2>
<p>Every provider is checked the same way: the price listed on its own website and what the course or package includes. We list the date we last checked, and we don’t accept payment for placement.</p>
<p>Tax Course Finder is not affiliated with or endorsed by the IRS or by the providers listed.</p>
<h2 style="margin-top:48px" id="contact">Contact</h2>
<p>Questions or corrections: <a class="tx" href="mailto:hello@taxcoursefinder.com">hello@taxcoursefinder.com</a></p>
</div></section></div>'''

def header():
    nav = [('/#exam-prep', 'Exam Prep'), ('/#continuing-education', 'EA CE'), ('/#requirements', 'Requirements'), ('/#faq', 'FAQ')]
    links = ''.join(f'<a class="tcfh-l" href="{u}" style="color:{INK};text-decoration:none;font:600 17px Manrope,sans-serif;white-space:nowrap">{t}</a>' for u, t in nav)
    return FONTS + (f'<style>.tcfh-nav{{display:flex;align-items:center;gap:28px}}@media(max-width:900px){{.tcfh-nav a.tcfh-l{{display:none}}}}@media(max-width:760px){{.tcfh-in{{padding:14px 16px!important;gap:10px!important}}.tcfh-in>a span{{font-size:19px!important}}.tcfh-in>a svg{{width:24px;height:24px}}.tcfh-cta{{padding:10px 16px!important;font-size:15px!important}}}}</style>'
            f'<header id="top" class="tcf-header" style="background:#fff;border-bottom:1px solid #E6E0D6;position:sticky;top:0;z-index:50">'
            f'<div class="tcfh-in" style="max-width:1160px;margin:0 auto;padding:18px 28px;display:flex;align-items:center;justify-content:space-between;gap:20px;color:{INK}">{LOGO}'
            f'<nav class="tcfh-nav" aria-label="Main">{links}'
            f'<a class="tcfh-cta" href="/#exam-prep" style="background:{INK};color:#fff;border-radius:999px;padding:11px 22px;text-decoration:none;font:700 16px Manrope,sans-serif;white-space:nowrap">Compare Courses</a></nav></div></header>')

def footer():
    links = [('/#exam-prep', 'EA exam prep'), ('/#continuing-education', 'EA continuing education'), ('/#requirements', 'EA requirements'), ('/#faq', 'FAQ'), ('/about/', 'About'), ('/privacy-policy/', 'Privacy Policy'), ('/terms-of-use/', 'Terms of Use')]
    l = ''.join(f'<a href="{u}" style="color:#D6D9DB;text-decoration:none;white-space:nowrap">{t}</a>' for u, t in links)
    return (f'<footer id="site-footer" class="tcf-footer" style="background:{INK};color:#fff;padding:56px 28px 40px;font-family:\'Source Sans 3\',sans-serif">'
            f'<div style="max-width:1160px;margin:0 auto">{LOGO}'
            f'<nav aria-label="Footer" style="display:flex;flex-wrap:wrap;gap:12px 28px;margin:28px 0;font-size:17px">{l}</nav>'
            f'<p style="font-size:15px;color:#A9B0B4;margin:0;max-width:760px;text-wrap:pretty">Independent comparison website. Not affiliated with or endorsed by the IRS or the providers listed. © 2026 Tax Course Finder LLC</p>'
            f'</div></footer>')

SEO = {
    697: ('Enrolled Agent Courses: Compare EA Exam Prep & CE', 'Compare enrolled agent exam prep and EA continuing education from IRS-approved providers: prices, what is included, and the requirements to become and stay an EA.'),
    706: ('About Tax Course Finder', 'Tax Course Finder is an independent guide comparing enrolled agent exam prep and continuing education from IRS-approved providers.'),
}
PAGES = {
    697: ('Enrolled Agent Courses', main_wrap(home()) + '<script type="application/ld+json">' + json.dumps(FAQ_LD).replace('</', '<\\/') + '</script>'),
    706: ('About', main_wrap(about())),
}

def plain(h):
    import re
    h = re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>', '', h)
    h = re.sub(r'</(h1|h2|h3|p|li|summary|div|a|td)>', lambda m: '</%s> ' % m.group(1), h)
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', h))).strip()

if __name__ == '__main__':
    step = sys.argv[1]
    if step == 'dry':
        d = S + '/afsp/dry'; os.makedirs(d, exist_ok=True)
        page = lambda body: '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0">' + header() + body + footer()
        open(d + '/home.html', 'w').write(page(PAGES[697][1])); open(d + '/about.html', 'w').write(page(PAGES[706][1])); print('dry ok')
    if step == 'publish':
        s = session()
        for pid, (title, body) in PAGES.items():
            api(s, 'POST', 'wp/v2/pages/%d' % pid, json={'title': title, 'content': '<p>' + H.escape(plain(body)) + '</p>',
                'meta': {'_elementor_data': json.dumps(el_data(body), ensure_ascii=False), '_elementor_edit_mode': 'builder', '_elementor_page_settings': {'hide_title': 'yes'}}})
            back = api(s, 'GET', 'wp/v2/pages/%d?context=edit' % pid)['meta']['_elementor_data']
            print('page', pid, json.loads(back)[0]['elements'][0]['settings']['html'] == body)
            t, dsc = SEO[pid]
            s.put(BASE + '/wp-json/seopress/v1/posts/%d/title-description-metas' % pid, json={'title': t, 'description': dsc})
            s.put(BASE + '/wp-json/seopress/v1/posts/%d/social-settings' % pid, json={'_seopress_social_fb_title': t, '_seopress_social_fb_desc': dsc, '_seopress_social_twitter_title': t, '_seopress_social_twitter_desc': dsc})
        for tid, h in ((40, header()), (41, footer())):
            api(s, 'POST', 'wp/v2/elementor_library/%d' % tid, json={'meta': {'_elementor_data': json.dumps(el_data(h), ensure_ascii=False)}})
            back = api(s, 'GET', 'wp/v2/elementor_library/%d?context=edit' % tid)['meta']['_elementor_data']
            print('template', tid, json.loads(back)[0]['elements'][0]['settings']['html'] == h)
        print(api(s, 'POST', 'wp/v2/settings', json={'description': 'Compare enrolled agent exam prep and CE'})['description'])
