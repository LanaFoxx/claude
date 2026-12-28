import json,copy,random,re
DUMP='/tmp/claude-0/s/807965997273/scratchpad/tp/dump/'
def load(i): return json.load(open(DUMP+str(i)+'.json'))
def newid(): return '%07x'%random.randrange(16**7)
def reid(e):
    e=copy.deepcopy(e)
    def w(x):
        x['id']=newid()
        for c in x.get('elements',[]): w(c)
    w(e); return e
def find(root,eid):
    st=[root] if isinstance(root,dict) else list(root)
    while st:
        x=st.pop()
        if x['id']==eid: return x
        st+=x.get('elements',[])
    raise KeyError(eid)
def walk(root):
    for x in ([root] if isinstance(root,dict) else list(root)):
        yield x
        yield from walk(x.get('elements',[]))
FA={'facebook-logo-light.svg':('fab fa-facebook-f','fa-brands'),'phone.svg':('fas fa-phone-alt','fa-solid'),'menu.svg':('fas fa-bars','fa-solid'),'shield-check-light.svg':('fas fa-shield-alt','fa-solid'),'instagram-logo-light.svg':('fab fa-instagram','fa-brands')}
def fix_icons(root):
    for x in walk(root):
        s=x.get('settings',{})
        for k,v in list(s.items()):
            if isinstance(v,dict) and v.get('library')=='svg':
                name=v['value']['url'].split('/')[-1]
                if name in FA: s[k]={'value':FA[name][0],'library':FA[name][1]}
            if k=='icon_list':
                for it in v:
                    si=it.get('selected_icon',{})
                    if si.get('library')=='svg':
                        name=si['value']['url'].split('/')[-1]; it['selected_icon']={'value':FA[name][0],'library':FA[name][1]}
        if 'custom_css' in s:
            s['custom_css']=s['custom_css'].replace('.elementor-button-icon svg{','.elementor-button-icon svg,selector .elementor-button-icon i{font-size:inherit;')
def link(u,attrs=''):
    d={'url':u,'is_external':'','nofollow':''}
    if attrs: d['custom_attributes']=attrs
    return d
def check_left(root):
    s=json.dumps(root)
    return sorted(set(re.findall(r'topnotch-painting\.com[^"\\]*',s)))
LOGO={'id':483,'url':'https://www.topnotch-logworks.com/wp-content/uploads/2026/12/TNL-Employee-Owned-Logo-White.png','alt':'Top Notch Logworks','source':'library'}
