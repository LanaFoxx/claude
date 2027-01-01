from lib import *
src=load(814)['elements']
S=lambda i: copy.deepcopy(src[i])
def img(i,url,alt): return {'id':i,'url':url,'alt':alt,'source':'library'}
U='https://www.topnotch-logworks.com/wp-content/uploads/2026/12/'
QUOTE='/contact/'; PLANS='/contact/#send-your-plans'
# 0 hero
hero=S(0)
find(hero,'6c7d7bf0')['settings']['title']='Services'
find(hero,'194dcc9f')['settings']['title']='<b>Let us build</b> your dream'
find(hero,'4d9fa95b')['settings']['editor']='<p>Handcrafted log homes, from small cabins to elaborate resort estates.</p>'
b=find(hero,'245496c7')['settings']; b['text']='Request a Quote'; b['link']=link(QUOTE); b['_title']='Page Header / Request a Quote'
ph=find(hero,'7d737290')['settings']; ph['background_image']=img(484,U+'Meyer1.jpg','Handcrafted log home exterior with stone chimney'); ph['background_color']='#3A281B'
# 1 intro
intro=S(1)
find(intro,'55d77e68')['settings']['title']='<b>Handcrafted</b> in our Gypsum yard'
find(intro,'15a8505f')['settings']['editor']=('<p>Let Top Notch Logworks build your dream. From small cabins to elaborate resort estates, every log shell is crafted by hand from logs selected for their beauty and strength.</p>'
 '<p>Our goal is simple: an exceptional home, great service and a competitive price.</p>'
 '<p>At our yard in Gypsum, Colorado, we start with hand-peeled logs from 12 to 18 inches in diameter at mid-length. We build in Swedish cope, dovetail or round notch chink style, and we work closely with your architect and general contractor so every part of the fabrication is covered. Every home we build meets International Log Builders\' Association standards.</p>'
 '<p>We then ship the shell to your site. For local clients, our own craftsmen reassemble it to make sure it\'s installed correctly. For clients outside our area, we send a Top Notch supervisor to oversee reassembly. We own our trucking and crane equipment, so we handle all hauling and lifting ourselves.</p>'
 '<p>For a free, accurate quote, send us your floor plans or blueprints. Don\'t have plans yet? We can work with you and your architect to design your home.</p>')
find(intro,'3a92ac0f')['settings']['editor']='<ul><li>Hand-peeled logs, 12" to 18"</li><li>Swedish cope, dovetail or round notch chink style</li><li>Coordination with your architect and contractor</li><li>Built to ILBA standards</li><li>Trucking and crane service</li><li>On-site reassembly by our crew</li></ul>'
# 3 process
proc=S(3)
steps=[('Send your plans','Floor plans or blueprints, or we help you design your home.'),
       ('Free, accurate quote','Inside our service area, we price your home from your plans, at no cost to you.'),
       ('Handcrafted in Gypsum','Every log shell is built by hand and test-fit in our Gypsum yard.'),
       ('Delivered to your site','Hauled on our own trucks and lifted into place with the right equipment for the job.'),
       ('Reassembled on site','Our skilled staff install your custom structure.')]
grid=find(proc,'13af0d36')
for st,(t,d) in zip(grid['elements'],steps):
    hs=[e for e in st['elements'] if e.get('widgetType')=='heading']; hs[1]['settings']['title']=t
    [e for e in st['elements'] if e.get('widgetType')=='text-editor'][0]['settings']['editor']='<p>%s</p>'%d
# kits band: reuse Related Services layout (dark), heading left, text right
kits=S(9)
find(kits,'21c4e20b')['settings']['title']='<b>Want to help</b> build your own home?'
kits['settings']['_title']='Log Home Kits'
lay=find(kits,'55cb423'); lay['elements']=[e for e in lay['elements'] if e['id']!='3cf0feb']
txt=reid(find(src[0],'4d9fa95b')); ts=txt['settings']
ts['editor']='<p>We also offer log home kits from Yellowstone Log Homes, the industry leader in milled log homes with beautiful, high-quality designs at economical prices.</p>'
for k in ['typography_font_size','typography_font_size_laptop','typography_font_size_tablet']: ts[k]={'unit':'px','size':18,'sizes':[]}
ts['_title']='Log Home Kits / Text'; ts['custom_css']='selector p:last-child{margin-block-end:0;}selector{max-width:640px !important;}'
lay['elements'].append(txt)
lay['settings']['grid_align_items']='center'
from svc import photoband, M as _M
photoband(kits,_M('TOM-Ext.jpg','Large log and timber lodge'),0.7)
# 6 recent work
rw=S(6)
find(rw,'4c6a5411')['settings']['title']='<b>Recent</b> log home work'
photos=[(488,'inner_homes.jpg','Handcrafted log home with stone accents','Handcrafted log home'),
        (485,'Meyer48.jpg','Log and stone home with log railing balcony','Log and stone home with log railing'),
        (486,'Meyer-Ext.-11-GR-6.jpg','Log walls and timber trusses with tall windows','Log walls and timber trusses'),
        (487,'Meyer-Int.-Breakfast-2.jpg','Log ceiling and stone fireplace inside a log home','Log ceiling and stone fireplace')]
for card,(i,f,alt,cap) in zip(find(rw,'a878cb0')['elements'],photos):
    for e in card['elements']:
        if e.get('widgetType')=='image': e['settings']['image']=img(i,U+f,alt)
        else: e['settings']['editor']='<p>%s</p>'%cap
# 7 review (single)
rv=S(7)
g=find(rv,'6574e2e3'); g['elements']=[g['elements'][0]]
for k in list(g['settings']):
    if k.startswith('grid_columns_grid'): g['settings'][k]={'unit':'fr','size':1,'sizes':[]}
g['settings']['custom_css']=(g['settings'].get('custom_css','')+'selector{max-width:860px;}')
c=g['elements'][0]
find(c,'58268f73')['settings']['editor']='<p>\u201cTop Notch was the vendor of choice to replace structural and decorative logwork on this project and they have performed in an expedient manner and have produced an exceptional product at a fair price.\u201d</p>'
find(c,'510c030e')['settings']['editor']='<p><strong>David M.</strong>, project manager \u00b7 Aspen Construction<br>Structural and decorative logwork</p>'
# 8 faq
fq=S(8)
qa=[('Do you work with my architect and builder?','Yes. We work closely with your architect and general contractor so every part of the fabrication is covered.'),
    ('Do you build outside Colorado?','Yes. Log shells ship anywhere, and for clients outside our area we send a Top Notch supervisor to oversee reassembly.'),
    ('What do you need for a quote?','Floor plans or blueprints. Don\'t have plans yet? We can work with you and your architect to design your home.')]
h=find(fq,'4ea1cfab')['settings']
style=h['html'][:h['html'].index('</style>')+8]
body='<div class="tn-faq">'+''.join('<details><summary>%s</summary><div class="a">%s</div></details>'%(q,a) for q,a in qa)+'</div>'
ld={'@context':'https://schema.org','@type':'FAQPage','mainEntity':[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in qa]}
h['html']=style+body+'<script type="application/ld+json">'+json.dumps(ld)+'</script>'
# 9 more services
ms=S(9)
il=find(ms,'3cf0feb')['settings']; t0=il['icon_list'][0]
svc=[('Log &amp; Timber Accents','/our_services/log-timber-accents/'),('Timber Framing','/our_services/timber-framing/'),('Log Railing','/our_services/log-railing/'),('Log Stairs','/our_services/log-stairs/'),('Log Restoration &amp; Maintenance Program','/our_services/log-home-restoration/'),('Log Rot Mitigation','/log-rot-repair/'),('Chinking and Sealing','/our_services/chinking-and-sealing/'),('All services','/services/')]
il['icon_list']=[dict(copy.deepcopy(t0),_id=newid(),text=t,link=link(u)) for t,u in svc]
# 10 ready to talk (building version)
cta=S(10)
cta['settings']['background_image']={'url':U+'tn-wood-texture.jpg','id':496,'size':'','alt':'','source':'library'}
find(cta,'6b2d7cd8')['settings']['editor']='<p>Send us your floor plans or blueprints for a free, accurate quote. No plans yet? We can work with you and your architect to design it. We\'ll call within one business day.</p>'
acts=find(cta,'31bcc248')
q=find(cta,'461bf933')['settings']; q['text']='Request a Quote'; q['link']=link(QUOTE); q['_title']='Closing CTA / Request a Quote'
pl=reid(find(cta,'461bf933')); p=pl['settings']; p['text']='Send Your Plans'; p['link']=link(PLANS); p['_title']='Closing CTA / Send Your Plans'
p.update(background_color='#00000000',button_text_color='#F2ECE3',hover_color='#14110E',button_background_hover_color='#F2ECE3',border_border='solid',border_width={'unit':'px','top':'1','right':'1','bottom':'1','left':'1','isLinked':True},border_color='#F2ECE3',button_hover_border_color='#F2ECE3')
p['text_padding']={'unit':'px','top':'18.5','right':'29','bottom':'18.5','left':'29','isLinked':False}
acts['elements'].insert(1,pl)
page=[hero,intro,proc,kits,rw,rv,fq,ms,cta]
page=[reid(x) for x in page]
fix_icons(page)
print('painting refs:',check_left(page))
json.dump({'elements':page,'settings':{'template':'elementor_header_footer','post_title':'Log Homes (new design draft)'}},open('loghomes.json','w'))
