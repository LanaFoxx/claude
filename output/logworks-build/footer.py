from lib import *
f=load(798); els=copy.deepcopy(f['elements']); root=els[0]; bar=els[1]
fix_icons(els)
img=find(root,'2fbc410b')['settings']; img['image']=dict(LOGO)
img['custom_css']=img['custom_css'].replace('height:60px','height:84px').replace('height:52px','height:76px').replace('height:47px','height:72px')
find(root,'2f6f1e60')['settings']['editor']='<p>Handcrafted log and timber homes, built in Gypsum, Colorado since 1999.</p>'
bbb=find(root,'28d2a7dc')['settings']; bbb['image']={'id':489,'url':'https://www.topnotch-logworks.com/wp-content/uploads/2026/12/topnotch-logo-bbb-a-plus-white.png','alt':'BBB A+ Accredited Business','source':'library'}
ins=find(root,'3ec70eaf')['settings']
it0=ins['icon_list'][0]
it1=copy.deepcopy(it0); it1['_id']=newid(); it1['text']='Employee owned &amp; operated'; it1['selected_icon']={'value':'fas fa-users','library':'fa-solid'}
ins['icon_list']=[it0,it1]
# quick links
find(root,'10ea8f57')['settings']['title']='Quick Links'
ql=[('Log Homes in Colorado','log-homes'),('Log Railing in Colorado','log-railing'),('Log Stairs in Vail','log-stairs'),('Timber Framing in Colorado','timber-framing'),('Log Home Restoration in Colorado','log-home-restoration'),('Log Home Builders in Colorado','log-homes'),('Log Home Builders in Vail','log-homes'),('Log Homes in Aspen','log-homes'),('Log Homes in Vail','log-homes'),('Timber Framing in Vail','timber-framing'),('Chinking in Colorado','chinking-and-sealing'),('Log Home Chinking in Aspen','chinking-and-sealing')]
lst=find(root,'396276b3')['settings']; tmpl=lst['icon_list'][0]
lst['icon_list']=[dict(copy.deepcopy(tmpl),_id=newid(),text=t,link=link('/our_services/%s/'%u)) for t,u in ql]
lst['_title']='Footer / Quick Links'
find(root,'1209feca')['settings']['_title']='Footer / Quick Links'
# areas
ar=find(root,'7bfc8455')['settings']
ar['editor']=ar['editor']+'<p>Log shells ship anywhere. Out-of-area builds get a Top Notch supervisor on site.</p>'
areas=find(root,'7fe9c400'); areas['elements']=[e for e in areas['elements'] if e['id']!='25a7253c']
# contact
find(root,'1320dbaa')['settings']['editor']='<p>Yard: 4722 Hwy 6<br>Gypsum, CO 81637</p>'
c=find(root,'3de9abc9'); ph=find(root,'23b404f9')
tf=copy.deepcopy(ph); tf['id']=newid(); s=tf['settings']; s['title']='Toll free (888) 566-4336'; s['link']=link('tel:+18885664336'); s['typography_font_size']={'unit':'px','size':14,'sizes':[]}; s['typography_font_weight']='500'; s['title_color']='#D7CFC4'; s['_title']='Footer / Toll Free'; s['_css_classes']=''
i=[e['id'] for e in c['elements']].index('23b404f9'); c['elements'].insert(i+1,tf)
soc=find(root,'1407f24b'); soc['elements']=[soc['elements'][0]]
fb=soc['elements'][0]['settings']; fb['link']=link('https://www.facebook.com/topnotchlogworks','aria-label|Top Notch Logworks on Facebook'); fb['link']['is_external']='on'
# fine print: page links row + copyright + sister link
fp=find(root,'54c90b23')
cp=find(root,'177c90f7')['settings']
cp['__dynamic__']['title']=cp['__dynamic__']['title'].replace('%20Top%20Notch%20Painting%20%C2%B7%20A%20Top%20Notch%20Logworks%20company%20%C2%B7%20Employee%20owned%20%26%20operated','%20Top%20Notch%20Logworks%2C%20Inc.%20%C2%B7%20Employee%20owned%20%26%20operated')
cp['title']='\u00a9 2026 Top Notch Logworks, Inc. \u00b7 Employee owned &amp; operated'
sis=find(root,'70306ff1')['settings']; sis['text']='Sister company: Top Notch Painting \u2192'; sis['link']=link('https://www.topnotch-painting.com/'); sis['_title']='Footer / Sister company'
# page links row (new) above fine print
pages=[('Home','/'),('About Us','/about-us/'),('Value Statement','/about-us/value-statement/'),('Core Values','/about-us/core-values/'),('Charitable Giving Policy','/about-us/charitable-giving-policy/'),('Services','/services/'),('Log Homes','/our_services/log-homes/'),('Log &amp; Timber Accents','/our_services/log-timber-accents/'),('Timber Framing','/our_services/timber-framing/'),('Log Railing','/our_services/log-railing/'),('Log Stairs','/our_services/log-stairs/'),('Log Restoration &amp; Maintenance Program','/our_services/log-home-restoration/'),('Log Rot Mitigation','/log-rot-repair/'),('Chinking and Sealing','/our_services/chinking-and-sealing/'),('Gallery','/gallery/'),('Testimonials','/testimonials/'),('Career Opportunities','/career-opportunities/'),('Contact','/contact/')]
row=reid(find(root,'396276b3')); rs=row['settings']
rs['icon_list']=[dict(copy.deepcopy(tmpl),_id=newid(),text=t,link=link(u)) for t,u in pages]
rs['view']='inline'; rs['space_between']={'unit':'px','size':22,'sizes':[]}; rs['_title']='Footer / All Pages'
rs['custom_css']='selector .elementor-icon-list-items{row-gap:6px;}selector .elementor-icon-list-item > a{display:inline-flex;align-items:center;min-height:32px;}'
rowc={'id':newid(),'elType':'container','isInner':True,'isLocked':False,'settings':{'_title':'Footer / Page Links','content_width':'full','flex_direction':'row','width':{'unit':'%','size':100,'sizes':[]},'padding':{'unit':'px','top':'20','right':'0','bottom':'20','left':'0','isLinked':False},'border_border':'solid','border_width':{'unit':'px','top':'1','right':'0','bottom':'0','left':'0','isLinked':False},'border_color':'#F2ECE31A'},'elements':[row]}
k=root['elements'].index(fp); root['elements'].insert(k,rowc)
# mobile bar
mb=bar['elements']; mb[1]['settings']['text']='Request a Quote'; mb[1]['settings']['link']=link('/contact/'); mb[1]['settings']['_title']='Mobile Bar / Request a Quote'
els=json.loads(json.dumps(els).replace('Top Notch Painting on','Top Notch Logworks on').replace('7:30am','8:00am'))
print('painting refs left:',check_left(els))
json.dump({'elements':els,'settings':{'post_title':'LW Footer (new design)'}},open('footer.json','w'))
