from lib import *
SRC=load(814)['elements']
MED=json.load(open('/tmp/claude-0/s/807965997273/scratchpad/build/media.json'))
def M(name,alt=''):
    m=MED[name]; return {'id':m['id'],'url':m['url'],'alt':alt,'source':'library'}
QUOTE='/contact/'; PLANS='/contact/#send-your-plans'
PAINT_EST='https://www.topnotch-painting.com/request-an-estimate/'
def S(i): return copy.deepcopy(SRC[i])
def first(e,wt): return [x for x in walk(e) if x.get('widgetType')==wt]
def cols(g,n,tablet=2,mobile=None):
    s=g['settings']
    for k,v in (('grid_columns_grid',n),('grid_columns_grid_laptop',n),('grid_columns_grid_tablet',tablet)):
        s[k]={'unit':'fr','size':v,'sizes':[]}
    if mobile: s['grid_columns_grid_mobile']={'unit':'fr','size':mobile,'sizes':[]}
def btn_outline(b,text,url):
    p=b['settings']; p['text']=text; p['link']=link(url); p['_title']='Button / '+text
    p.update(background_color='#00000000',button_text_color='#F2ECE3',hover_color='#14110E',button_background_hover_color='#F2ECE3',border_border='solid',border_width={'unit':'px','top':'1','right':'1','bottom':'1','left':'1','isLinked':True},border_color='#F2ECE3',button_hover_border_color='#F2ECE3')
    p['text_padding']={'unit':'px','top':'18.5','right':'29','bottom':'18.5','left':'29','isLinked':False}
    return b
def hero(eyebrow,title,sub,photo,buttons=('quote',),h1=True):
    h=S(0)
    find(h,'6c7d7bf0')['settings']['title']=eyebrow
    find(h,'194dcc9f')['settings']['title']=title
    if not h1: find(h,'194dcc9f')['settings']['header_size']='h2'
    t=find(h,'4d9fa95b')
    if sub: t['settings']['editor']='<p>%s</p>'%sub
    else: find(h,'3859823d')['elements'].remove(t)
    acts=find(h,'e1aced'); q=find(h,'245496c7'); call=find(h,'589e32ec')
    new=[]
    for b in buttons:
        if b=='quote': x=reid(q); x['settings'].update(text='Request a Quote',link=link(QUOTE)); new.append(x)
        elif b=='estimate': x=reid(q); x['settings'].update(text='Request an Estimate',link=link(PAINT_EST)); new.append(x)
        elif b=='plans': new.append(btn_outline(reid(q),'Send Your Plans',PLANS))
        elif isinstance(b,tuple): x=reid(q); x['settings'].update(text=b[0],link=link(b[1])); new.append(x)
    new.append(call); acts['elements']=new
    ps=find(h,'7d737290')['settings']; ps['background_image']=photo; ps['background_color']='#3A281B'
    return h
def intro(title,paras,included=None,inc_title="What's included"):
    s=S(1)
    find(s,'55d77e68')['settings']['title']=title
    find(s,'15a8505f')['settings']['editor']=''.join('<p>%s</p>'%p for p in paras)
    if included:
        find(s,'113d107f')['settings']['title']=inc_title
        find(s,'3a92ac0f')['settings']['editor']='<ul>'+''.join('<li>%s</li>'%x for x in included)+'</ul>'
    else:
        lay=find(s,'608ad077'); lay['elements']=[e for e in lay['elements'] if e['id']!='238002b1']
        cols(lay,1,1); lay['settings']['custom_css']=lay['settings'].get('custom_css','')+'selector{max-width:860px;}'
    return s
def tiles(title,items):
    s=S(2); find(s,'21d4c14f')['settings']['title']=title
    g=find(s,'33456d'); card=g['elements'][0]; g['elements']=[]
    for ic,t,d in items:
        c=reid(card)
        first(c,'icon')[0]['settings']['selected_icon']={'value':ic,'library':'fa-solid'}
        first(c,'icon')[0]['settings']['custom_css']='selector .elementor-icon{display:block;line-height:0;font-size:34px;}selector .elementor-icon svg{width:36px;height:36px;}'
        first(c,'heading')[0]['settings']['title']=t
        tx=first(c,'text-editor')[0]
        if d: tx['settings']['editor']='<p>%s</p>'%d
        else: c['elements'].remove(tx)
        g['elements'].append(c)
    n=len(items)
    if n in (4,8): cols(g,4,2)
    elif n==2: cols(g,2,2)
    else: cols(g,3,2)
    return s
def process(steps,title='<b>How we</b> work'):
    s=S(3); find(s,'72dabcbd')['settings']['title']=title
    g=find(s,'13af0d36'); tmpl=g['elements'][0]; g['elements']=[]
    for i,(t,d) in enumerate(steps):
        c=reid(tmpl); hs=first(c,'heading'); hs[0]['settings']['title']='%02d'%(i+1); hs[1]['settings']['title']=t
        first(c,'text-editor')[0]['settings']['editor']='<p>%s</p>'%d; g['elements'].append(c)
    g['settings']['grid_columns_grid']={'unit':'fr','size':len(steps),'sizes':[]}
    return s
def band(title,paras,dark=True,link_text=None,link_url=None):
    s=S(9); s['settings']['_title']='Band'
    find(s,'21c4e20b')['settings']['title']=title
    lay=find(s,'55cb423'); lay['elements']=[e for e in lay['elements'] if e['id']!='3cf0feb']
    txt=reid(find(SRC[0],'4d9fa95b')); ts=txt['settings']
    ts['editor']=''.join('<p>%s</p>'%p for p in paras)
    for k in ['typography_font_size','typography_font_size_laptop','typography_font_size_tablet']: ts[k]={'unit':'px','size':18,'sizes':[]}
    ts['paragraph_spacing']={'unit':'px','size':14,'sizes':[]}
    ts['custom_css']='selector p:last-child{margin-block-end:0;}selector{max-width:640px !important;}selector a{color:#D9A66B;text-decoration:underline;text-underline-offset:4px;}'
    col={'id':newid(),'elType':'container','isInner':True,'isLocked':False,'settings':{'content_width':'full','flex_direction':'column','flex_gap':{'column':'24','row':'24','isLinked':True,'unit':'px','size':24},'padding':{'unit':'px','top':'0','right':'0','bottom':'0','left':'0','isLinked':True}},'elements':[txt]}
    if link_text:
        b=reid(find(SRC[0],'589e32ec')); b['settings'].update(text=link_text,link=link(link_url)); b['settings'].pop('selected_icon',None); col['elements'].append(b)
    lay['elements'].append(col); lay['settings']['grid_align_items']='center'
    if not dark:
        s['settings']['background_color']='#F2ECE3'
        find(s,'21c4e20b')['settings']['title_color']='#14110E'
        ts['text_color']='#5B5046'
    return s
def photos(title,items,dark=False):
    s=S(6); find(s,'4c6a5411')['settings']['title']=title
    g=find(s,'a878cb0'); tmpl=g['elements'][0]; g['elements']=[]
    for img,cap in items:
        c=reid(tmpl)
        first(c,'image')[0]['settings']['image']=img
        first(c,'image')[0]['settings']['custom_css']=first(c,'image')[0]['settings'].get('custom_css','')+'selector a{display:block;width:100%;}'
        first(c,'text-editor')[0]['settings']['editor']='<p>%s</p>'%cap
        g['elements'].append(c)
    n=len(items); cols(g,4 if n>=4 and n%3 else (3 if n%3==0 else n),2,2)
    if n==2: cols(g,2,2,1)
    if n==1:
        cols(g,1,1,1)
        for x in walk(g):
            if x.get('widgetType')=='image': x['settings']['custom_css']=x['settings']['custom_css'].replace('height:300px','height:560px').replace('height:280px','height:420px').replace('height:200px','height:260px')
    return s
def reviews(cards,title='<b>What</b> clients say'):
    s=S(7); find(s,'60d5bb7c')['settings']['title']=title
    g=find(s,'6574e2e3'); tmpl=g['elements'][0]; g['elements']=[]
    for q,who in cards:
        c=reid(tmpl); te=first(c,'text-editor'); te[0]['settings']['editor']='<p>\u201c%s\u201d</p>'%q; te[1]['settings']['editor']='<p>%s</p>'%who; g['elements'].append(c)
    if len(cards)==1:
        cols(g,1,1); g['settings']['custom_css']=g['settings'].get('custom_css','')+'selector{max-width:860px;}'
    return s
def faq(qa):
    s=S(8); h=find(s,'4ea1cfab')['settings']
    style=h['html'][:h['html'].index('</style>')+8]
    body='<div class="tn-faq">'+''.join('<details><summary>%s</summary><div class="a">%s</div></details>'%(q,a) for q,a in qa)+'</div>'
    ld={'@context':'https://schema.org','@type':'FAQPage','mainEntity':[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':re.sub('<[^>]+>','',a)}} for q,a in qa]}
    h['html']=style+body+'<script type="application/ld+json">'+json.dumps(ld)+'</script>'
    return s
SERVICES=[('Log Homes','/our_services/log-homes/'),('Log &amp; Timber Accents','/our_services/log-timber-accents/'),('Timber Framing','/our_services/timber-framing/'),('Log Railing','/our_services/log-railing/'),('Log Stairs','/our_services/log-stairs/'),('Log Restoration &amp; Maintenance Program','/our_services/log-home-restoration/'),('Log Rot Mitigation','/log-rot-repair/'),('Chinking and Sealing','/our_services/chinking-and-sealing/')]
def more(exclude,extra=(),title='<b>More</b> log &amp; timber services'):
    s=S(9); find(s,'21c4e20b')['settings']['title']=title
    il=find(s,'3cf0feb')['settings']; t0=il['icon_list'][0]
    items=list(extra)+[x for x in SERVICES if x[0]!=exclude]+[('All services','/services/')]
    il['icon_list']=[dict(copy.deepcopy(t0),_id=newid(),text=t,link=link(u)) for t,u in items]
    return s
def pullquote(text):
    s=S(10); s['settings'].pop('background_image',None); s['settings']['background_background']='classic'; s['settings']['background_color']='#14110E'; s['settings']['_title']='Pull Quote'
    c=find(s,'3b7ffe6e'); c['elements']=[e for e in c['elements'] if e['id']=='3a1d93ee']
    find(s,'3a1d93ee')['settings']['title']='\u201c%s\u201d'%text
    find(s,'3a1d93ee')['settings']['_css_classes']='tn-contrast'
    return s
def cta(kind='building',extra=None):
    s=S(10)
    s['settings']['background_image']=M('tn-wood-texture.jpg')
    acts=find(s,'31bcc248'); q=find(s,'461bf933'); call=find(s,'3edbb5e6')
    if kind=='building':
        find(s,'6b2d7cd8')['settings']['editor']='<p>Send us your floor plans or blueprints for a free, accurate quote. No plans yet? We can work with you and your architect to design it. We\'ll call within one business day.</p>'
        q['settings'].update(text='Request a Quote',link=link(QUOTE))
        bs=[q,btn_outline(reid(q),'Send Your Plans',PLANS)]
    else:
        find(s,'3a1d93ee')['settings']['title']='<b>Is your log home</b> due for some care?'
        find(s,'6b2d7cd8')['settings']['editor']='<p>Free written estimates across the Vail, Roaring Fork and Grand valleys. We\'ll call within one business day to set up a walkthrough.</p>'
        q['settings'].update(text='Request an Estimate',link=link(PAINT_EST))
        bs=[q]
    if extra: bs.append(btn_outline(reid(q),extra[0],extra[1]))
    acts['elements']=bs+[call]
    return s
def finish(page,title,path):
    page=[reid(x) for x in page]; fix_icons(page)
    left=[u for u in check_left(page) if not u.startswith(('topnotch-painting.com/request-an-estimate','topnotch-painting.com/log-home','topnotch-painting.com/chinking','topnotch-painting.com/rot-repair','topnotch-painting.com/\''))]
    left=[u for u in left if u!='topnotch-painting.com/']
    if left: print('WARN painting refs',left)
    json.dump({'elements':page,'settings':{'template':'elementor_header_footer','post_title':title}},open(path,'w'))
    print('wrote',path,len(json.dumps(page))//1024,'KB')

# ---- correction packet additions ----
def focal(settings,y=50,x=50,prefix='background'):
    settings[prefix+'_position']='initial'
    settings[prefix+'_xpos']={'unit':'%','size':x,'sizes':[]}
    settings[prefix+'_ypos']={'unit':'%','size':y,'sizes':[]}
    for bp in ('_tablet','_mobile'):
        settings[prefix+'_position'+bp]='initial'
        settings[prefix+'_xpos'+bp]={'unit':'%','size':x,'sizes':[]}
        settings[prefix+'_ypos'+bp]={'unit':'%','size':y,'sizes':[]}
def hero_focal(h,y=50,x=50):
    focal(find(h,'7d737290')['settings'],y,x)
    return h
def beforeafter(title,note,before,after):
    s=S(4)
    find(s,'6bb31254')['settings']['title']=title
    find(s,'798f60dc')['settings']['editor']='<p>%s</p>'%note
    find(s,'35138c5a')['settings']['image']=before
    find(s,'c097297')['settings']['image']=after
    return s
def photoband(sec,img,overlay=0.72,y=50):
    st=sec['settings']
    st['background_background']='classic'; st['background_image']=img; st['background_size']='cover'
    focal(st,y)
    st['background_overlay_background']='classic'; st['background_overlay_color']='#14110E'
    st['background_overlay_opacity']={'unit':'px','size':overlay,'sizes':[]}
    return sec
def strip(img,h=(460,380,300,220)):
    st={'_title':'Photo Strip (full width)','content_width':'full','background_background':'classic','background_image':img,'background_size':'cover','background_color':'#14110E',
        'padding':{'unit':'px','top':'0','right':'0','bottom':'0','left':'0','isLinked':True}}
    focal(st,50)
    for k,v in zip(['min_height','min_height_laptop','min_height_tablet','min_height_mobile'],h): st[k]={'unit':'px','size':v,'sizes':[]}
    return {'id':newid(),'elType':'container','isInner':False,'isLocked':False,'settings':st,'elements':[]}
def tile_links(sec,links):
    """links: list of url or None, one per tile; makes the tile title a link"""
    g=[x for x in walk(sec) if x['settings'].get('_title')=='What We Do / Grid'][0]
    for c,u in zip(g['elements'],links):
        if u: first(c,'heading')[0]['settings']['link']=link(u)
    return sec
