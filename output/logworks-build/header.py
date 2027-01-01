from lib import *
h=load(797); els=copy.deepcopy(h['elements'])
root=els[0]
fix_icons(els)
# top bar: facebook only
soc=find(root,'6f1fafe4'); fbw=soc['elements'][0]
util=find(root,'252fc837'); util['elements'].append(fbw); util['settings']['align_items']='center'
top=find(root,'416b1e20'); top['elements']=[e for e in top['elements'] if e['id']!='6f1fafe4']; top['settings']['justify_content']='flex-end'
fb=fbw['settings']; fb['link']=link('https://www.facebook.com/topnotchlogworks','aria-label|Top Notch Logworks on Facebook'); fb['link']['is_external']='on'
il=find(root,'c2013ad')['settings']['icon_list']
il[0].update(text='Painting &amp; Staining',link=link('https://www.topnotch-painting.com/'))
il[1].update(text='Career Opportunities',link=link('/career-opportunities/'))
# logo
img=find(root,'48bdd96c')['settings']; img['image']=dict(LOGO)
img['custom_css']=img['custom_css'].replace('height:70px','height:84px').replace('height:60px','height:64px').replace('height:55px','height:56px')
# menus
for mid in ['33d11130','1d5e9fc5']: find(root,mid)['settings']['menu']='new-design-main-draft'
b=find(root,'431117b9')['settings']; b['text']='Send Your Plans'; b['link']=link('/contact/#send-your-plans'); b['_title']='Header / Send Your Plans'
b=find(root,'f8acc10')['settings']; b['text']='Request a Quote'; b['link']=link('/contact/'); b['_title']='Header / Request a Quote'
# text replacements in custom css / attributes
s=json.dumps(els).replace('Top Notch Painting','Top Notch Logworks')
els=json.loads(s)
print('painting refs left:',check_left(els))
json.dump({'elements':els,'settings':{'post_title':'LW Header (new design)'}},open('header.json','w'))
