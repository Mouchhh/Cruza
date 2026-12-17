"""Role and write-path tests for the Responsable page, without production writes."""
import os, json
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
base=os.environ.get('TEST_BASE_URL','http://127.0.0.1:8371')
now=datetime.now(timezone.utc).isoformat()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1440,'height':960})
 p.set_default_timeout(5000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.route('**/club-cloud-config.js',lambda route:route.fulfill(content_type='application/javascript',body="window.CLUB_CLOUD_CONFIG={url:'https://mock.supabase.co',publishableKey:'sb_publishable_test',clubId:'club'};"))
 p.add_init_script("sessionStorage.setItem('vestiaire-private-session:https://mock.supabase.co/club',JSON.stringify({session:{user:{id:'director'},access_token:'token',expires_at:Date.now()/1000+3600}}));")
 pending=[dict(name='Camille Test',email='test@example.org',id='new'),dict(name='Alex Test',email='a@example.org',id='other')]
 role='director';calls=[];decisions=[];records=[]
 def handle(route):
  req=route.request; name=req.url.split('/')[-1]
  assert req.headers['x-cruza-club']=='club' and req.method=='POST'
  calls.append(name)
  args=req.post_data_json
  access=dict(allowed=role in ['director','pole'],role=role,categories=['U17'],display_name='Test')
  if name=='cruza_agenda_can_publish':value=role in ['director','agenda']
  elif name=='club_management_access_info':value=access
  elif name=='club_management_overview' and access['allowed']:value=dict(access=access,educators=[dict(id='coach',name='Coach Test',active=True)],documents=[],generated_at=now)
  elif name=='cruza_agenda_coordination':value=dict(educators=[dict(id='coach',name='Coach Test')],entries=[])
  elif name=='cruza_pending_affiliations':value=pending
  elif name=='cruza_decide_affiliation':
   decisions.append(args);pending.pop(0);route.fulfill(status=204);return
  elif name=='cruza_manager_project':value=records
  elif name=='cruza_manager_save':
   assert args['p_kind']=='project'
   records.append(dict(kind='project',payload=args['p_payload'],id='test',revision=1));value='test'
  elif name in ['cruza_manager_portraits','cruza_manager_schedule']:value=[]
  else:route.fulfill(status=403,json={'code':'42501'});return
  route.fulfill(json=value)
 p.route('https://mock.supabase.co/rest/v1/rpc/*',handle)
 p.goto(base+'/manager.html')
 p.wait_for_function("document.querySelector('#club-badge img')?.naturalWidth>0")
 assert p.locator('#club-badge img').get_attribute('src')=='assets/club-logo.jpg'
 p.evaluate("""()=>{const canvas=document.createElement('canvas');
 localStorage.setItem('vestiaire-coach:mc-club-director:vestiaire-club-details',JSON.stringify({name:'Club Test',logo:canvas.toDataURL(),version:1}))}""")
 p.locator('#refresh').click()
 p.wait_for_function("document.querySelector('#club-badge img')?.src.startsWith('data:image/png;')")
 assert p.locator('#club-name').inner_text()=='Club Test'
 p.locator('.accept').first.click()
 p.wait_for_function('document.querySelector("#pending").textContent==="1"')
 p.locator('.deny').click()
 p.get_by_text('Aucune demande en attente.').wait_for()
 assert decisions==[dict(p_user='new',p_accept=True),dict(p_user='other',p_accept=False)]
 p.locator('#playbook').click()
 p.get_by_text('Rédiger le projet').click()
 p.locator('[name=vision]').fill('Projet de test')
 p.get_by_text('Publier pour le club').click()
 p.get_by_text('Projet de test').wait_for()
 for role in ['agenda','pole','reader','denied']:
  calls.clear()
  p.goto(base+'/manager.html'+('?view=project' if role=='reader' else ''))
  if role=='denied':
   p.locator('#status').wait_for()
   assert p.locator('#content').is_hidden() and p.locator('#club-badge').is_hidden()
  else:
   p.locator('#content').wait_for()
   if role=='reader':
    p.get_by_text('Projet de test').wait_for()
    assert p.get_by_text('Modifier le projet').count()==0
   if role=='agenda':assert p.locator('#coordination-panel').is_visible()
   if role=='pole':assert p.locator('#overview-panel').is_visible()
  assert 'cruza_pending_affiliations' not in calls
  assert p.locator('#inbox').is_hidden() and p.locator('#affiliations').is_hidden()
  assert p.locator('.review-link').count()==0
 assert not errors,errors
 b.close()
print('PASS: affiliation decisions, 204 refresh, project publish, director/agenda/pole/reader/denied.')
