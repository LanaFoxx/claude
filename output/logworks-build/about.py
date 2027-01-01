from svc import *
A=load(807)['elements']; CV=load(806)['elements']
U='https://www.topnotch-logworks.com/wp-content/uploads/'
VS_IMG={'id':416,'url':U+'2025/09/Top-Notch-Core-Values-Statement.png','alt':'Top Notch value statement','source':'library'}
CV_IMG={'id':353,'url':U+'2025/06/Top-Notch-Core-Values-Statement.png','alt':'Top Notch value statement','source':'library'}
VALUES=[('fas fa-balance-scale','Ethical Practice','Do the Right Thing','Top Notch was started on the principle of \u201cDo the Right Thing.\u201d Trust is a key requirement in our industry and we\u2019re thankful to have a team that chooses ethical behavior in every situation. Paying vendors promptly, respecting our team\u2019s work/life balance and communicating clearly with clients are a few examples of our values in action. We believe treating others how we want to be treated is central to success.'),
('fas fa-users','Team Development','Making Each Other Better','We try to make Top Notch a rewarding and fun place to work that\u2019s geared toward making each other better. Supporting other people\u2019s ideas is a great way to grow, and helping a teammate succeed never holds you back. A \u201cLeader\u201d leads by example. We see our coworkers as equals and teammates. Some of us have more years in the trade than others, but everyone contributes and every role matters. Management can\u2019t run a job without crew leads, crew leads can\u2019t produce without their crews, and none of it works without our office staff.'),
('fas fa-handshake','Long Lasting Partnerships','A Good Reputation','In our geographic region, we\u2019ve been interacting with the same clients and vendors for decades. Whether it\u2019s material vendors selling products we can rely on or client follow-up through our home maintenance inspection program, we want our connections to last. We\u2019ve been able to maintain these long-term relationships by acting with integrity and showing partners we care about their results as well as our own. A good reputation goes a long way.'),
('fas fa-tree','Community Enhancement','Improve Where We Live','Your environment dramatically impacts your experience. Cultivating our surroundings in positive ways increases the well-being of ourselves and others. We want to improve where we live. At our yard, one way we do this is by keeping a clean, organized workspace that helps everyone do their best work. We also prioritize local, small business, or value-aligned organizations as vendors. Employees are encouraged to invest in the greater community through our charitable giving policy.'),
('fas fa-chart-line','Positive Outcomes','Reduce Losses','Our goal is a positive outcome for everyone involved. When a situation is hard, we work toward the best result available for all parties. Whatever happens, happens for us, not to us. We\u2019re in control of how we receive our experiences and can choose to maintain growth and positivity even in hard times. We all have to work together to reduce losses so everyone can benefit.'),
('fas fa-heart','Better Life Quality','Long-Term Wellbeing','We\u2019re concerned with the long-term wellbeing of our employees. Many of our policies are geared toward improving our workers\u2019 lives today and in the future. Our employee-owned structure also enables us to build retirement funds through our 401(k) plan and provide quarterly bonuses for profitable jobs. When families are provided for well, stress levels go down and employees are able to perform their best work.')]
STMT=[('Ethical Practice','Do the Right Thing'),('Team Development','Making Each Other Better'),('Long Lasting Partnerships','A Good Reputation'),('Community Enhancement','Improve Where We Live'),('Positive Outcomes','Everyone Benefits, Reduce Losses'),('Better Life Quality','Long-Term Employee Wellbeing')]
def texthero(eyebrow,title,sub,buttons=('quote',)):
    h=copy.deepcopy(CV[0])
    find(h,'75d18ad0')['settings']['title']=eyebrow; find(h,'440347e2')['settings']['title']=title
    t=find(h,'6c1dd2eb')
    if sub: t['settings']['editor']='<p>%s</p>'%sub
    else: find(h,'93aa05d')['elements'].remove(t)
    acts=find(h,'532fccfe'); q=find(h,'580fed21'); call=find(h,'318f35b'); bs=[]
    for b in buttons:
        if b=='quote': x=reid(q); x['settings'].update(text='Request a Quote',link=link(QUOTE)); bs.append(x)
        elif isinstance(b,tuple): x=reid(q); x['settings'].update(text=b[0],link=link(b[1])); bs.append(x)
    acts['elements']=bs+[call]; return h
def textphoto(title,paras,photo,photo_left=False,dark=False):
    s=copy.deepcopy(A[2] if photo_left else A[1])
    hd=first(s,'heading')[0]; hd['settings']['title']=title
    first(s,'text-editor')[0]['settings']['editor']=''.join('<p>%s</p>'%p for p in paras)
    ph=[c for c in walk(s) if c['elType']=='container' and 'background_image' in c['settings']][0]
    ph['settings']['background_image']=photo
    return s
def linkslist(title,items):
    s=copy.deepcopy(A[4]); find(s,'3898d117')['settings']['title']=title
    il=find(s,'5ef3a92a')['settings']; t0=il['icon_list'][0]
    il['icon_list']=[dict(copy.deepcopy(t0),_id=newid(),text=t,link=link(u)) for t,u in items]; return s
def valuetiles(title,link_url=None):
    s=tiles(title,[(ic,n,'') for ic,n,ph,_ in VALUES])
    for c,(ic,n,ph,_) in zip(find(s,[x['id'] for x in walk(s) if x['settings'].get('_title')=='What We Do / Grid'][0])['elements'],VALUES):
        h=first(c,'heading')[0]
        sub=reid(h); sub['settings'].update(title='<b>%s</b>'%ph,header_size='div',title_color='#C68B4E')
        for k in list(sub['settings']):
            if k.startswith('typography_font_size'): sub['settings'][k]={'unit':'px','size':15,'sizes':[]}
        sub['settings']['typography_font_family']='Manrope'; sub['settings']['_css_classes']=''
        c['elements'].append(sub)
        if link_url: h['settings']['link']=link(link_url)
    return s
# About Us
about=[
 hero_focal(hero('Top Notch Logworks','<b>About</b> Us','An employee-owned custom log structure company, building from our Yard in Gypsum, Colorado since 1999.',M('1090.jpg','Double rainbow over the Top Notch yard and crane in Gypsum')),45,40),
 textphoto('<b>Our</b> story',["Top Notch Logworks\u2019 office and production yard are in Gypsum, Colorado. With a fully equipped construction yard and expert craftsmen, we have the resources to bring success to your project and deliver a premium product. Whether you\u2019re building a new structure or looking to upgrade your current home, Top Notch can provide the skills needed to make it a reality.","Experience and ingenuity let us do your job well and for the right price. Our management team brings more than 100 years of combined experience in the log and timber industry. Our goal is to transform the experience of everyone who works with our company, including clients, employees and vendors. We firmly believe ethical practice and strong partnerships are as vital as quality work for a company\u2019s long-term success.","Those core values shape everything we do, from supporting each other on installs in the field to helping clients choose the right products and designs for their homes. As an employee-owned company, these values also help us keep skilled workers with the expert knowledge it takes to build log structures with lasting strength and beauty."],M('Meyer-Ext.-11-GR-6.jpg','Log walls and timber trusses with tall windows')),
 textphoto('<b>Employee</b> owned',["Because Top Notch is employee owned, the crew working on your home isn\u2019t just doing a job. They\u2019re building the company\u2019s reputation, and their own, one project at a time.",'<a href="/about-us/core-values/" style="color:#C68B4E">Core Values</a> \u00b7 <a href="/about-us/charitable-giving-policy/" style="color:#C68B4E">Charitable Giving</a> \u00b7 <a href="/career-opportunities/" style="color:#C68B4E">Career Opportunities</a>'],M('1093.jpg','Top Notch crew member cutting a log'),photo_left=True),
 valuetiles('<b>Our</b> values','/about-us/core-values/'),
 linkslist('<b>Learn</b> more',[('Value Statement','/about-us/value-statement/'),('Core Values','/about-us/core-values/'),('Charitable Giving Policy','/about-us/charitable-giving-policy/'),('Career Opportunities','/career-opportunities/')]),
 cta('building')]
finish(about,'About Us (new design draft)','about.json')
# Value statement
img={'id':newid(),'elType':'widget','widgetType':'image','isInner':False,'isLocked':False,'settings':{'image':VS_IMG,'image_size':'full','link_to':'file','open_lightbox':'yes','align':'center','custom_css':'selector img{width:100%;max-width:960px;border-radius:4px;display:block;margin:0 auto;}','_title':'Value Statement / Image'},'elements':[]}
imgsec=tiles('<b>We transform</b> others\u2019 experience by building something better',[('fas fa-home','Our customers','Customers should have a more enjoyable structure or home.'),('fas fa-hard-hat','Our workers','Workers should leave us in a better position than they arrived.'),('fas fa-mountain','Our community','Our community should have an improved view of our industry because of our standards.')])
cols(find(imgsec,'33456d'),3,3,1)
st=tiles('<b>Our</b> six values',[('fas fa-check',n,'<strong>%s</strong>'%p) for n,p in STMT])
for c in walk(st):
    if c.get('widgetType')=='icon': pass
btn=reid(find(SRC[0],'245496c7')); btn['settings'].update(text='Read our core values',link=link('/about-us/core-values/'))
g=[x for x in walk(st) if x['settings'].get('_title')=='What We Do / Heading'][0]
vs=[texthero('About Us','<b>Our</b> value statement',None),imgsec,st,cta('building')]
st['elements'].append({'id':newid(),'elType':'container','isInner':True,'isLocked':False,'settings':{'content_width':'full','flex_direction':'row','padding':{'unit':'px','top':'8','right':'0','bottom':'0','left':'0','isLinked':False}},'elements':[btn]})
finish(vs,'Value Statement (new design draft)','valuestatement.json')
# Core values
cv=[copy.deepcopy(x) for x in CV]
hero_cv=texthero('About Us','<b>Our</b> core values','Six values that guide how we hire, build and work with every client.')
intro_cv=cv[1]
find(intro_cv,'4efcca1e')['settings']['title']='<b>Hiring</b> for our values'
find(intro_cv,'75fd2df9')['settings']['editor']='<p>When hiring, Top Notch focuses on finding workers who already embody our core values in their own lives. This ensures a good fit for them at our company, which is designed to reward those values, and promotes an environment in which all stakeholders can thrive.</p>'
ph=find(intro_cv,'1578eb5f')['settings']; ph['background_image']=CV_IMG; ph['background_size']='contain'; ph['background_color']='#FFFFFF'
for k in ['min_height','min_height_laptop']: ph[k]={'unit':'px','size':380,'sizes':[]}
vals=cv[3]; grid=find(vals,'456482d9')
for card,(ic,n,phr,txt) in zip(grid['elements'],VALUES):
    first(card,'icon')[0]['settings']['selected_icon']={'value':ic,'library':'fa-solid'}
    first(card,'icon')[0]['settings']['custom_css']='selector .elementor-icon{display:block;line-height:0;font-size:34px;}selector .elementor-icon svg{width:36px;height:36px;}'
    hs=first(card,'heading'); hs[0]['settings']['title']=n; hs[1]['settings']['title']='<b>%s</b>'%phr
    te=first(card,'text-editor'); te[0]['settings']['editor']='<p>%s</p>'%txt; card['elements']=[e for e in card['elements'] if e['id']!=te[1]['id']]
finish([hero_cv,intro_cv,vals,linkslist('<b>Learn</b> more',[('Value Statement','/about-us/value-statement/'),('Charitable Giving Policy','/about-us/charitable-giving-policy/'),('Career Opportunities','/career-opportunities/'),('About Us','/about-us/')]),cta('building')],'Core Values (new design draft)','corevalues.json')
# Charitable
cg=[texthero('About Us','<b>Giving back</b> where we live',None),
 intro('<b>Two</b> giving programs',['Top Notch Logworks recognizes the important role nonprofit organizations play in the communities where we live and work. To support our employees\u2019 giving and give back to our community, we offer two programs.']),
 tiles('<b>How</b> we give',[('fas fa-hand-holding-heart','Matching Gift Program','We match each employee\u2019s verified gifts to eligible charities, up to $500 per employee per year.'),('fas fa-hands-helping','Dollars for Doers','When an employee or a member of their immediate family volunteers 30 or more verifiable hours in a year with an eligible nonprofit, we donate $500 to that nonprofit. This lets employees focus on the causes that matter most to them.')]),
 band('<b>Eligible</b> donations',['All employee donations to public charities and public educational institutions are eligible for matching, though we encourage employees to choose local organizations that strengthen our communities.'],dark=False),
 cta('building')]
finish(cg,'Charitable Giving Policy (new design draft)','charitable.json')
# Careers
jobs_html='<style>.tn-jobs{font-family:Manrope,sans-serif;color:#14110E}.tn-jobs a{color:#8A5A2B}</style><div class="tn-jobs"><script src="https://hireclick.com/Integrations/Website/WebsiteJobListings.js"></script><div id="hireclickWidgetTopLevel" data-id="DEB8772F-1349-451A-8034-946D3C5D0FF4"></div></div>'
jobs=intro('<b>Open</b> jobs',['Apply for any open position below. Applications go straight to our hiring team.'])
col=[x for x in walk(jobs) if x['settings'].get('_title')=='About / Text column'][0]
col['elements'].append({'id':newid(),'elType':'widget','widgetType':'html','isInner':False,'isLocked':False,'settings':{'html':jobs_html,'_title':'Careers / HireClick job listings'},'elements':[]})
jobs['settings']['_element_id']='jobs'
car=[hero_focal(hero('About Us','<b>Career</b> Opportunities','Build with an employee-owned team.',M('1092.jpg','Top Notch crew member shaping a log with a hand tool'),buttons=(('See Open Jobs','#jobs'),)),80),
 textphoto('<b>Why</b> work here',['Top Notch is employee owned, so the people who do the work share in its success. Our team builds retirement savings through our 401(k) plan, earns quarterly bonuses on profitable jobs and gets matching gifts for the causes they support. <a href="/about-us/core-values/" style="color:#8A5A2B;text-decoration:underline">Read our core values</a> to see what we look for.'],M('1093.jpg','Top Notch crew member cutting a log')),
 jobs,
 photos('<b>Our</b> crew',[(M('logo_2025-10-04_15-34-12-scaled.jpeg','Top Notch crew planning a project at a whiteboard in the yard'),'Planning a project in our Gypsum yard')],dark=False)]
finish(car,'Career Opportunities (new design draft)','careers.json')
