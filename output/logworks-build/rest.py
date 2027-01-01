from svc import *
from about import texthero, textphoto, linkslist, VALUES
H=load(821)['elements']; C=load(820)['elements']; LH=json.load(open('loghomes.json'))['elements']
def sec(lst,title): return reid(copy.deepcopy([e for e in lst if e['settings'].get('_title')==title][0]))
YEARS='<span class="tn-yrs">27</span><script>document.querySelectorAll(".tn-yrs").forEach(function(e){e.textContent=new Date().getFullYear()-1999;});</script>'
def btnrow(*bs):
    out=[]
    for t,u,outline in bs:
        b=reid(find(SRC[0],'245496c7')); b['settings'].update(text=t,link=link(u))
        if outline: btn_outline(b,t,u)
        out.append(b)
    return {'id':newid(),'elType':'container','isInner':True,'isLocked':False,'settings':{'content_width':'full','flex_direction':'row','flex_wrap':'wrap','flex_gap':{'column':'16','row':'16','isLinked':True,'unit':'px','size':16},'padding':{'unit':'px','top':'8','right':'0','bottom':'0','left':'0','isLinked':False}},'elements':out}
def photocards(title,items,dark=False,button=None):
    s=photos(title,[(img,'<strong>%s</strong><br>%s%s'%(t,d,'<br><a href="%s">Read More \u2192</a>'%u if u else '')) for img,t,d,u in items])
    for c,(img,t,d,u) in zip([x for x in walk(s) if x['settings'].get('_title','').startswith('Photo Strip / Photo') and x['elType']=='container'],items):
        im=first(c,'image')[0]['settings']
        if u: im['link_to']='custom'; im['link']=link(u)
        tx=first(c,'text-editor')[0]['settings']
        tx['custom_css']=tx.get('custom_css','')+'selector strong{display:block;font-family:"Young Serif",serif;font-weight:400;font-size:20px;line-height:1.25;color:inherit;margin:6px 0 6px;}selector a{display:inline-block;margin-top:8px;color:#C68B4E;font-weight:600;text-decoration:none;}selector a:hover{color:#8A5A2B;}'
        for k in ['typography_font_size','typography_font_size_laptop','typography_font_size_tablet','typography_font_size_mobile']: tx[k]={'unit':'px','size':15,'sizes':[]}
    if button: s['elements'][0]['elements'].append(btnrow(button)) if False else s['elements'].append(btnrow(button))
    return s
SVC=[ # title, home sentence, services-page sentence, url, photo
 ('Timber Framing','About half of our projects are timber, from structural timber frames to timber appliqu\u00e9 homes.',"Although our name is Top Notch Logworks, approximately 50% of our projects are actually done with timbers.",'/our_services/timber-framing/',M('inner_timber.jpg','Timber frame home with a stone chimney')),
 ('Log Railing','Hand-peeled lodgepole and red cedar railing, built in volume at competitive prices.','Top Notch Logworks produces and installs thousands of lineal feet of log railing each year.','/our_services/log-railing/',M('rail-w-metal.jpg','Log rail with decorative metal panels')),
 ('Log Chinking','Certified Perma-Chink and Sashco chinking and sealing for new and older homes.','Certified Perma-Chink and Sashco chinking and sealing for new and older log homes.','/our_services/chinking-and-sealing/',M('tn-chinking-log-wall.jpg','Fresh chinking on a log wall')),
 ('Log Restoration','Cleaning, media blasting, preservatives, chinking and log replacement.','Inspections, cleaning, media blasting, preservatives, chinking, sealing and log replacement.','/our_services/log-home-restoration/',M('inner_restoration.jpg','Crew member media blasting a log wall')),
 ('Log Homes','Handcrafted log shells, from small cabins to resort estates, built in our Gypsum yard.','Let us build your dream, from small cabins to elaborate resort estates, each log shell handcrafted in our Gypsum yard.','/our_services/log-homes/',M('inner_homes.jpg','Handcrafted log home exterior')),
 ('Log &amp; Timber Accents','Trusses, mantels, entries, gates and other handcrafted details.','Top Notch Logworks specializes in handcrafting all types of log and timber accents for your home.','/our_services/log-timber-accents/',M('inner_accents.jpg','Log home with log balconies and railing')),
 ('Log Stairs','Log and timber stair systems, inside or out.','Top Notch Logworks has built log and timber stair systems, along with framed stairs, for more than 20 years. We can build any type of log stair, inside or outside. Let us design and build your dream log stairs.','/our_services/log-stairs/',M('tn-log-stair-interior.jpg','Log staircase inside a log home')),
 ('Log Rot Mitigation','Ways to extend the life of your logs and reduce rot repairs.','Ways to extend the life of your logs and reduce rot repairs.','/log-rot-repair/',M('image0000002.jpg','Copper cap protecting a log beam end')),
]
REV_LEE=("As promised, the work done on our house not only met and exceeded our expectations in quality and appearance but it was completed within the time-frame that was proposed. We could not be happier with the end result.","<strong>Lee F.</strong> \u00b7 Gypsum, CO<br>Log home blasting and refinishing")
REV_DAVE=("Top Notch was the vendor of choice to replace structural and decorative logwork on this project and they have performed in an expedient manner and have produced an exceptional product at a fair price.","<strong>David M.</strong>, project manager \u00b7 Aspen Construction<br>Structural and decorative logwork")
REV_ERIN=("Your men have been very professional and a pleasure to work with. I will be sure to recommend you all to any neighbors in need of maintenance or restoration.","<strong>Erin Y.</strong><br>Log maintenance and restoration")
FIELD_CSS=None
def form_section(kind):
    s=copy.deepcopy(H[8] if kind=='home' else C[0])
    f=[x for x in walk(s) if x.get('widgetType')=='form'][0]; fs=f['settings']
    for k in list(fs):
        if k.endswith('_2'): fs.pop(k)
    fs.update(email_to='info@topnotch-logworks.com',email_from='noreply@topnotch-logworks.com',email_from_name='Top Notch Logworks Website',email_subject='New message from the Top Notch Logworks website',submit_actions=['email'],success_message="Thanks. We've got your project details and will call within one business day.")
    fs.pop('redirect_to',None)
    def fld(cid,lab,typ='text',req=True,width=None,opts=None,**kw):
        d={'_id':newid()[:7],'custom_id':cid,'field_label':lab,'field_type':typ}
        if req: d['required']='true'
        if width: d['width']=width; d['width_mobile']=width
        if opts: d['field_options']='\n'.join(opts)
        d.update(kw); return d
    INTEREST=['Building a log or timber home','Remodel/addition','Exterior log home restoration','Rot mitigation','Exterior painting/staining','Interior painting/staining','Log railing','Timber framing','Log &amp; timber accents','Log stairs','Chinking and sealing','Deck']
    HEARD=['Choose one|','Google','Facebook / Instagram','Referral from a friend or neighbor','Repeat customer','Builder or property manager','Saw our crew or truck','Other']
    if kind=='home':
        fs['form_name']='Contact - Logworks homepage'; fs['button_text']='Send Message'
        fs['form_fields']=[fld('name','Name',width='50'),fld('phone','Phone','tel',width='50'),fld('email','Email','email',width='50'),fld('town','Project address or town',width='50'),
          fld('interest','What are you interested in?','select',opts=['Choose one|']+INTEREST),fld('message','Tell us about your project','textarea',req=False,rows=5),fld('heard','How did you hear about us?','select',req=False,opts=HEARD)]
        find(s,'1e6945bc')['settings']['title']='<b>Want to connect</b> with our team?'
        find(s,'31b17854')['settings']['editor']="<p>Have a question or a project in mind? Send us a note and someone from our team will get back to you within one business day.</p>"
        find(s,'17979762')['settings']['title']='<b>Contact</b> us'
        find(s,'5293921b')['settings']['editor']="<p>Request a quote, ask a question or check on a project. We'll get back to you within one business day.</p>"
        note=find(s,'129d0359'); note['settings']['editor']='<p>Have plans or photos to share? <a href="/contact/#send-your-plans">Send your plans</a></p>'
    else:
        fs['form_name']='Contact - Logworks contact page'; fs['button_text']='Send My Project Details'
        fs['form_fields']=[fld('name','Name',width='50'),fld('email','Email','email',width='50'),fld('phone','Phone','tel',width='50'),fld('town','Project address or town',width='50'),
          fld('mailing','Current home mailing address',req=False),
          fld('contact_pref','Preferred communication?','select',width='50',opts=['Choose one|','Email','Phone','Postal mail','Text']),
          fld('start','Desired start date','select',width='50',opts=['Choose one|','ASAP','Within 6 months','Within 1 year','2 or more years']),
          fld('interest','What are you interested in?','checkbox',opts=INTEREST,inline_list=''),
          fld('property','Property status','select',opts=['Choose one|','Own building site','In contract','Working with a Realtor','Still deciding']),
          fld('plans','Upload plans or photos (optional)','upload',req=False,file_sizes='15',file_types='pdf,jpg,jpeg,png,heic,webp',allow_multiple_upload='yes',max_files=8),
          fld('message','Tell us about your project','textarea',req=False,rows=5),fld('heard','How did you hear about us?','select',req=False,opts=HEARD)]
        fs['custom_css']+='selector .elementor-field-type-checkbox .elementor-field-subgroup{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;padding:12px 0 4px;}@media (max-width:600px){selector .elementor-field-type-checkbox .elementor-field-subgroup{grid-template-columns:1fr;}}selector .elementor-field-type-checkbox > .elementor-field-label{position:static !important;font-size:14px !important;color:#14110E !important;}selector .elementor-field-type-upload > .elementor-field-label{z-index:3;}selector .elementor-field-option label{color:#14110E;font-size:15px;}'
        find(s,'72a3c451')['settings']['title']='<b>Contact</b> Us'
        find(s,'c79f785')['settings']['editor']="<p>Tell us about your project and we'll call within one business day. Have floor plans or blueprints? Upload them with the form. Inside our service area, quotes are free. Quotes for homes under a sales contract and requests outside our service area carry an upfront admin fee, which is credited toward the contract if the bid is accepted.</p><p><strong>Top Notch Logworks</strong><br>Yard and office: 4722 Hwy 6, Gypsum, CO 81637<br>Toll free <a href=\"tel:+18885664336\">(888) 566-4336</a><br><a href=\"mailto:info@topnotch-logworks.com\">info@topnotch-logworks.com</a><br>Monday\u2013Friday, 8:00am\u20134:30pm</p>"
        find(s,'768d79a9')['settings']['title']='<b>Send</b> a Message'
        find(s,'58c9ee6b')['settings']['editor']='<p>Enter your project information below.</p>'
        note=find(s,'78159354')
        note['settings']['editor']='<p>Restoration, chinking and staining estimates are handled by our sister company, <a href="https://www.topnotch-painting.com/request-an-estimate/">Top Notch Painting</a>.</p>'
        js='''<div id="tn-redirect-note" style="display:none;margin-top:12px;padding:14px 18px;background:#F2ECE3;border-left:3px solid #C68B4E;color:#14110E;font:500 15px/1.5 Manrope,sans-serif">Chinking, staining and restoration estimates are handled by our sister company, Top Notch Painting. Taking you to their estimate form now.</div>
<script>(function(){var P=['Exterior log home restoration','Exterior painting/staining','Interior painting/staining','Chinking and sealing'];var go=false;
document.addEventListener('submit',function(e){var f=e.target;if(!f||f.getAttribute('name')!=='Contact - Logworks contact page'||go)return;var all=[].slice.call(f.querySelectorAll('input[name="form_fields[interest][]"]:checked')).map(function(x){return x.value});if(!all.length||all.some(function(v){return P.indexOf(v)<0}))return;e.preventDefault();e.stopImmediatePropagation();go=true;var n=document.getElementById('tn-redirect-note');var w=f.querySelector('.e-form__buttons');if(n&&w){w.parentNode.appendChild(n);n.style.display='block';}setTimeout(function(){location.href='https://www.topnotch-painting.com/request-an-estimate/';},2200);},true);
function init(){var f=document.querySelector('form[name="Contact - Logworks contact page"]');if(!f)return;var u=new URLSearchParams(location.search).get('interest');if(u==='log-railing'){var c=f.querySelector('input[value="Log railing"]');if(c)c.checked=true;}}if(document.readyState!=='loading')init();else document.addEventListener('DOMContentLoaded',init);})();</script>'''
        find(s,'44d2df27')['elements'].append({'id':newid(),'elType':'widget','widgetType':'html','isInner':False,'isLocked':False,'settings':{'html':js,'_title':'Contact / Painting choice redirect'},'elements':[]})
        call=find(s,'4f9600b4'); 
    s['settings']['_element_id']='send-your-plans' if kind!='home' else 'contact'
    for x in walk(s):
        bi=x['settings'].get('background_image')
        if isinstance(bi,dict) and 'topnotch-painting' in bi.get('url',''): x['settings']['background_image']=M('tn-wood-texture.jpg')
    return reid(s)
def mapsec():
    s=band('<b>Our</b> Address',['Top Notch Logworks<br>Yard and office: 4722 Hwy 6, Gypsum, CO 81637','Call <a href="tel:+19705247323">(970) 524-7323</a> or toll free <a href="tel:+18885664336">(888) 566-4336</a>.'],dark=False)
    m={'id':newid(),'elType':'widget','widgetType':'html','isInner':False,'isLocked':False,'settings':{'html':'<iframe title="Map to Top Notch Logworks, 4722 Hwy 6, Gypsum, CO" src="https://maps.google.com/maps?q=4722%20Hwy%206%2C%20Gypsum%2C%20CO%2081637&z=13&output=embed" style="width:100%;height:380px;border:0;border-radius:4px;display:block" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>','_title':'Address / Map'},'elements':[]}
    s['elements'].append(m); return s

# ---------- HOME ----------
hh=reid(copy.deepcopy(H[0])); hs=hh['settings']
U='https://www.topnotch-logworks.com/wp-content/uploads/'
hs['background_slideshow_gallery']=[{'id':MED[f]['id'],'url':MED[f]['url']} for f in ['IMG_3344.jpg','Fire-Tower-071.JPG','142-Blue-Flax-2.jpeg']]
hs['background_slideshow_slide_duration']=7000
t=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Title (H1)'][0]
t['settings']['title']='Handcrafted <b>log and timber homes</b>, built in Gypsum, Colorado.'
eyebrow=reid(find(SRC[0],'6c7d7bf0')); eyebrow['settings']['title']='Top Notch Logworks \u00b7 Since 1999'
hh['elements'].insert(hh['elements'].index(t),eyebrow)
[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Subline'][0]['settings']['editor']='<p>We look forward to transforming your experience with a custom log structure built to last.</p>'
acts=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Actions'][0]
q,call=acts['elements']
q['settings'].update(text='Request a Quote',link=link(QUOTE))
pl=btn_outline(reid(q),'Send Your Plans',PLANS)
more=reid(call); more['settings'].update(text='Read More About Us',link=link('/about-us/')); more['settings'].pop('selected_icon',None)
acts['elements']=[q,pl,call,more]
revs=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Reviews'][0]
r1,r2=revs['elements']
first(r1,'heading')[0]['settings']['title']='\u201cWe could not be happier with the end result.\u201d'; first(r1,'heading')[1]['settings']['title']='Lee F. \u00b7 Gypsum, log home refinish'
first(r2,'heading')[0]['settings']['title']='\u201cAn exceptional product at a fair price.\u201d'; first(r2,'heading')[1]['settings']['title']='David M. \u00b7 Aspen Construction'
ha=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Credentials / HomeAdvisor'][0]
rat=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Credentials / Ratings'][0]; rat['elements']=[e for e in rat['elements'] if e is not ha]
logos=[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Credentials / Logos'][0]
bbb=logos['elements'][0]; bbb['settings']['image']={'id':MED['topnotch-logo-bbb-a-plus-white.png']['id'],'url':MED['topnotch-logo-bbb-a-plus-white.png']['url'],'alt':'BBB A+ Accredited Business','source':'library'}
logos['elements']=[bbb]
[x for x in walk(hh) if x['settings'].get('_title')=='Hero / Credentials / Value statement'][0]['settings']['editor']='<p>Building Something Better Since 1999</p>'

welcome=textphoto('<b>Welcome</b> to Top Notch Logworks',["Top Notch Logworks is a custom log and timber company, and everything we build is handcrafted. We build log homes in Swedish cope, dovetail and round notch styles, along with post and beam structures, decks, roof systems, stairs and railing.","We craft the details that make a log home stand out, including log entries and gates, mantels and protective copper. When a home needs care, our crews handle media blasting, chinking, staining, rot mitigation and full restoration.","Whether we\u2019re building a new log structure from the ground up or preserving, repairing or remodeling an existing one, our staff have a love and talent for custom log work.","With a fully equipped construction yard and crews who have been doing this since 1999, we can partner with your architect and contractor or design the project with you using our consultation and computer design services. We believe your success is our success."],M('abt_1.jpg','Log home with a covered log porch'))
ph=[c for c in walk(welcome) if c['elType']=='container' and 'background_image' in c['settings']][0]
p2=copy.deepcopy(ph); p2['id']=newid(); p2['settings']['background_image']=M('nice-deck-and-rail-done-pic.jpg','Finished deck with handcrafted log railing')
p1=copy.deepcopy(ph); p1['id']=newid()
for p in (p1,p2):
    for k in ['min_height','min_height_laptop','min_height_tablet','min_height_mobile']: p['settings'][k]={'unit':'px','size':[260,240,240,200][['min_height','min_height_laptop','min_height_tablet','min_height_mobile'].index(k)],'sizes':[]}
ph['settings']={'content_width':'full','flex_direction':'column','flex_gap':{'column':'16','row':'16','isLinked':True,'unit':'px','size':16},'padding':{'unit':'px','top':'0','right':'0','bottom':'0','left':'0','isLinked':True},'_title':'Welcome / Photos'}
ph['elements']=[p1,p2]

paths=reid(copy.deepcopy(H[1]))
cols2=[x for x in walk(paths) if x['settings'].get('_title') in ('What We Do / Painting','What We Do / Staining')]
for col,(word,title,text,photo,items) in zip(cols2,[
 ('Build','Log &amp; Timber Building','Log homes, timber frames, railing, stairs and accents, handcrafted and test-fit in our Gypsum yard before they\u2019re installed.',M('Meyer48.JPG','Log and stone home with a log railing balcony'),[('Log Homes','/our_services/log-homes/'),('Timber Framing','/our_services/timber-framing/'),('Log Railing','/our_services/log-railing/'),('Log Stairs','/our_services/log-stairs/'),('Log &amp; Timber Accents','/our_services/log-timber-accents/')]),
 ('Restore','Restoration &amp; Care','Restoration, rot mitigation, chinking and sealing from crews who know the best practice techniques to build and repair log homes.',M('tn-blasting-two-crew.jpg','Two crew members media blasting a log home'),[('Log Restoration &amp; Maintenance Program','/our_services/log-home-restoration/'),('Log Rot Mitigation','/log-rot-repair/'),('Chinking and Sealing','/our_services/chinking-and-sealing/')])]):
    bg=[c for c in walk(col) if c['elType']=='container' and 'background_image' in c['settings']][0]; bg['settings']['background_image']=photo
    hd=first(col,'heading'); hd[0]['settings']['title']='<b>%s</b>'%word; hd[1]['settings']['title']=title
    first(col,'text-editor')[0]['settings']['editor']='<p>%s</p>'%text
    il=first(col,'icon-list')[0]['settings']; t0=il['icon_list'][0]
    if word=='Restore': il['custom_css']='selector .elementor-icon-list-items{grid-template-columns:1fr !important;}'
    il['icon_list']=[dict(copy.deepcopy(t0),_id=newid(),text=a,link=link(b)) for a,b in items]
proven=band('<b>Proven</b> on the biggest projects. Priced right for the small ones.',["We've completed some of the largest private and commercial log projects in the Vail and Aspen areas. Because we fabricate in our own yard and reassemble on site, we stay competitive on even the smallest job."])
badge={'id':newid(),'elType':'widget','widgetType':'html','isInner':False,'isLocked':False,'settings':{'html':'<div style="display:inline-block;padding:18px 26px;border:1px solid rgba(217,166,107,.45);border-radius:4px"><div style="font:600 13px/1.3 Manrope,sans-serif;color:#D9A66B;margin-bottom:6px">In business for over</div><div style="font:400 40px/1.05 \'Young Serif\',serif;color:#F2ECE3">'+YEARS+' years</div></div>','_title':'Proven / Years badge'},'elements':[]}
photoband(proven,M('slider_1.jpg','Timber and stone facade'),0.78)
pcol=[x for x in walk(proven) if x['elType']=='container' and x['isInner'] and any(e.get('widgetType')=='text-editor' for e in x['elements'])][0]; pcol['elements'].append(badge)
services=photocards('<b>Our</b> services',[(ph_,t_,d_,u_) for t_,d_,_,u_,ph_ in SVC],button=('All Services','/services/',True))
gallery=photos('<b>Gallery</b>',[(M('inner_contact.jpg','Log pergola'),'Log pergola'),(M('Meyer-Int.-Breakfast-2.jpg','Octagon timber ceiling over a breakfast nook'),'Timber ceiling'),(M('lakota-d.jpg','Log entry porch'),'Log entry porch'),(M('AUT_0010.jpg','Round log ends on a log wall'),'Log corner detail')],dark=False)
gallery['elements'].append(btnrow(('View Full Gallery','/gallery/',False)))
process=sec(LH,'Process')
feat=photos('<b>Featured</b> work',[(M('Meyer1.JPG','Log and timber home with a stone chimney'),'Log and timber home'),(M('IMG_1822.JPG','Timber bus depot with a stone base'),'Timber bus depot')])
ft=[x for x in walk(feat) if x['settings'].get('_title')=='Photo Strip / Title (H2)' or (x.get('widgetType')=='heading')][0]
fintro=reid(find(SRC[0],'4d9fa95b')); fintro['settings']['editor']='<p>Every log and timber we use is selected for its beauty and strength. Combined with key rot mitigation techniques, we can add longevity to your home beyond the average life of a log structure in the Colorado sun, snow and wind.</p>'; fintro['settings']['text_color']='#5B5046'
hdr=[x for x in walk(feat) if x['elType']=='container' and ft in x['elements']][0]; hdr['elements'].append(fintro)
why=tiles('<b>Why</b> choose Top Notch',[('fas fa-warehouse','Built in our own yard','Every log shell is fabricated and test-fit in our Yard before it is installed.'),('fas fa-truck','Hauling and safe installation','We handle hauling and ensure safe installation by using the correct equipment for the job.'),('fas fa-ruler-combined','Trained to ILBA standards',"We train our staff on International Log Builders' Association standards."),('fas fa-certificate','Certified applicators','Trained and certified in Perma-Chink, Sashco and Trex decking products.'),('fas fa-clipboard-check','Free home maintenance inspection','A free 15-point home maintenance inspection the year after we work on your home.'),('fas fa-users','Employee owned','The crew building your home shares in its success.')])
rv=reviews([REV_LEE,REV_DAVE,REV_ERIN]); g=[x for x in walk(rv) if x['settings'].get('_title')=='Reviews / Grid'][0]; cols(g,3,1)
rv['elements'].append(btnrow(('Read More Testimonials','/testimonials/',True)))
emp=textphoto('<b>Employee</b> owned',['Top Notch is employee owned, so the people operating the business benefit from every successful project. Long-term project quality contributes to employees\u2019 long-term financial success.','<a href="/about-us/" style="color:#C68B4E">About Us</a> \u00b7 <a href="/about-us/core-values/" style="color:#C68B4E">Core Values</a> \u00b7 <a href="/career-opportunities/" style="color:#C68B4E">Career Opportunities</a>'],M('1092.jpg','Top Notch crew member shaping a log with a hand tool'),photo_left=True)
focal([c for c in walk(emp) if c['elType']=='container' and 'background_image' in c['settings']][0]['settings'],80)
sister=band('<b>Need painting</b> or staining?',['Our sister company, Top Notch Painting, handles fine interior and exterior painting and log and timber staining.'],dark=False,link_text='Visit Top Notch Painting',link_url='https://www.topnotch-painting.com/')
home=[hh,welcome,paths,proven,services,gallery,process,feat,why,rv,emp,sister,cta('building'),form_section('home')]
for e in walk(home):
    if e.get('widgetType')=='html' and 'tn-paint' in e['settings'].get('html',''): pass
finish(home,'Home (new design draft)','home.json')

# ---------- SERVICES ----------
svcpage=[hero('Services','<b>Our</b> services','Log and timber building, restoration and care, all from our yard in Gypsum, Colorado.',M('tn-log-home-winter.jpg','Large log home in winter')),
 intro('<b>From the ground up</b>',["Our framing division lets us handle your project from the ground up, and our restoration division can preserve, chink and seal a new log home or bring a tired one back to like-new condition. With a fully equipped construction yard and crews who have been doing this since 1999, we can partner with your architect and contractor or design the project with you using our consultation and computer design services. We believe your success is our success.","Choose a service below to see how we work."]),
 photocards('<b>All</b> services',[(SVC[i][4],SVC[i][0].replace('Log Chinking','Chinking and Sealing').replace('Log Restoration','Log Restoration &amp; Maintenance Program'),SVC[i][1],SVC[i][3]) for i in (4,5,0,1,6,3,7,2)]),
 cta('building')]
finish(svcpage,'Services (new design draft)','services_page.json')

# ---------- GALLERY ----------
GAL=[('Thunderbowl-Web.jpg','Log and timber home at night in the snow'),('142-Blue-Flax-2.jpeg','Log home exterior'),('inner_accents.jpg','Log home with log balconies'),('Meyer-Ext.-11-GR-6.jpg','Log home exterior'),('IMG_3344.jpg','Log home exterior'),('inner_timber.jpg','Timber frame home'),
 ('inner_homes.jpg','Handcrafted log home'),('Meyer1.JPG','Log home under construction'),('Meyer48.JPG','Log home interior'),('Meyer-Int.-Breakfast-2.jpg','Log home breakfast nook'),('lakota-d.jpg','Log entry porch'),('inner_about.jpg','Log home with a green roof'),
 ('IMG_1822.JPG','Timber bus depot'),('Thunderbowl5.jpg','Timber trusses'),('Stub-out-above-double-bent.jpg','Log and timber structure'),('5.jpeg','WYLD bar at the Ritz-Carlton, Bachelor Gulch'),('Fire-Tower-071.JPG','Fire watch overlook for the Forest Service'),('rail-w-metal.jpg','Log rail with metal panels'),
 ('Glen-Falls-Log-Rail-Pickets.jpg','Log railing with pickets'),('nice-deck-and-rail-done-pic.jpg','Deck with log railing'),('IMG_3355.jpg','Covered deck with log railing'),('inner_contact.jpg','Log pergola'),('inner_restoration.jpg','Media blasting a log wall'),('IMG_2335.JPG','Log home restoration')]
gp=photos('<b>Our</b> work',[(M(f,a),a) for f,a in GAL],dark=False)
for x in walk(gp):
    if x.get('widgetType')=='image': x['settings'].update(link_to='file',open_lightbox='yes')
gg=[x for x in walk(gp) if x['settings'].get('_title')=='Photo Strip / Grid'][0]; cols(gg,3,2,1)
galpage=[hero('Our Work','<b>Gallery</b>','Log and timber work across Colorado.',M('tn-log-home-stained-windows.jpg','Stained log home with tall windows')),gp,cta('building')]
# hero photo should differ from first grid photo: use 142? keep IMG_3344 for hero and it's also in gallery (allowed twice)
finish(galpage,'Gallery (new design draft)','gallery.json')

# ---------- TESTIMONIALS ----------
def long(first_part,rest): return first_part+'\u201d</p><details class="tn-more"><summary>Read full review</summary>'+''.join('<p>%s</p>'%p for p in rest)+'</details><p style="display:none">'
LEE=["After the many compliments that we have received on our log home I felt compelled to write you a letter of \u201cmany thanks\u201d for the fantastic work that you and your team provided on refinishing our log home this summer. When my wife and I purchased our log home we knew that eventually we would have to have it refinished; we never imagined our home could look as beautiful and transformed as it does today.",
"From start to finish Mike and his team were wonderful on accommodating every detail and request when working on our home. The allotted time frame of the project was very important due to our home based business operations and the known disruption we would experience with this project. Mike was able to fit the entire project into a timeline that was conducive to our schedule and understood the need to start and finish within a specific date. As promised, the work done on our house not only met and exceeded our expectations in quality and appearance but it was completed within the time-frame that was proposed.",
"We knew that blasting the old finish would be a messy task and disrupt the normal day-to-day living at our home. Your team was efficient and detail oriented in making sure the interior living space was not affected and adequately protected. After blasting the old finish from the home, the result was a beautiful natural looking log home. Working with Mike on determining the best product and color for the finish was very comfortable and efficient. I really appreciated the fact that Mike applied a few colors to the logs in an effort to choose the color that was attractive to us. We could not be happier with the end result.",
"It is really nice to finally feel confident that our log home is properly protected from the diverse Colorado weather; and it looks absolutely beautiful. Top Notch Logworks really came through for us and we would be happy to recommend you to anyone considering refinishing their log home."]
DAR=["I wanted to say thanks again for the \u201cTop Notch\u201d service you and your team provided while overhauling my log home at Sweetwater. From the first day you and I walked the property I felt confident I had made the right choice by going with you and your firm.",
"While we discovered many hidden surprises as we looked further into the project, you and Mike were most sensitive to cost and offered a variety of solutions at each juncture, much appreciated. Mike\u2019s daily updates kept me in the loop of what was happening, along with photos of progress, testament to your great service.",
"Finally, as we wrapped up the project Mike was careful about informing me of some lurking issues that need to be addressed in the future as well as requirements for maintenance to keep the 20 year old place looking literally brand new. Thanks for a job well done, and an ongoing association built on trust and confidence in you and your team. As a customer, I couldn\u2019t ask for more."]
def card_long(paras,n=1): return '\u201c'+paras[0]+'\u201d</p><details class="tn-more"><summary>Read full review</summary>'+''.join('<p>%s</p>'%p for p in paras[n:])+'</details><p hidden>'
T=reviews([
 (card_long(LEE),"<strong>Lee F.</strong> \u00b7 Gypsum, CO<br>Log home blasting and refinishing"),
 ("It was such a pleasure working with Dave and Top Notch Logworks for the deck restoration and rot abatement at our Treehouse in Grand Lake. On top of being reliable, honest, resourceful, and efficient, the total project came in $1,300 under their original estimate!</p><p>They took an old, rotting deck and restored it so beautifully that we will be able to enjoy it for decades to come \u2013 we can\u2019t thank them enough, and highly recommend them to everyone for their log restoration needs.","<strong>Hervey L.</strong>, architect \u00b7 Grand Lake, CO<br>Deck restoration and rot abatement"),
 ("I have had the pleasure of working with Top Notch Logworks on our current project located in Snowmass Village Colorado.</p><p>Top Notch was the vendor of choice to replace structural and decorative logwork on this project and they have performed in an expedient manner and have produced an exceptional product at a fair price.</p><p>I highly recommend Top Notch Logworks for all manners of log construction.","<strong>David M.</strong>, project manager \u00b7 Aspen Construction<br>Structural and decorative logwork"),
 (REV_ERIN[0],REV_ERIN[1]),
 (card_long(DAR),"<strong>Darrell W.</strong> \u00b7 Sweetwater<br>Log home overhaul")],title='<b>What our</b> clients say')
# fix quote wrapping: reviews() wraps with curly quotes around full html; clean for long ones
for x in walk(T):
    if x.get('widgetType')=='text-editor' and 'Read full review' in x['settings'].get('editor',''):
        e=x['settings']['editor']; e=e.replace('<p>\u201c\u201c','<p>\u201c').replace('<p hidden>\u201d</p>','')
        x['settings']['editor']=e
    if x.get('widgetType')=='text-editor':
        x['settings']['custom_css']=x['settings'].get('custom_css','')+'selector details.tn-more summary{cursor:pointer;color:#D9A66B;font-weight:600;margin:10px 0;list-style:none;}selector details.tn-more summary::-webkit-details-marker{display:none;}selector details.tn-more summary::after{content:" \u2193";}selector details.tn-more[open] summary::after{content:" \u2191";}selector details.tn-more p{margin-top:12px;}'
tg=[x for x in walk(T) if x['settings'].get('_title')=='Reviews / Grid'][0]; tg['settings']['grid_align_items']='start'
testi=[hero('Client Reviews','<b>Testimonials</b>','We believe clients should be informed and involved in their log or timber project from start to finish. Many thanks to the past clients who have shared reviews to help others find a team they can trust.',M('Thunderbowl-Web.jpg','Log and timber home lit up at dusk in the snow')),T,cta('building')]
finish(testi,'Testimonials (new design draft)','testimonials.json')

# ---------- CONTACT ----------
contact=[form_section('contact'),mapsec()]
finish(contact,'Contact (new design draft)','contact.json')
