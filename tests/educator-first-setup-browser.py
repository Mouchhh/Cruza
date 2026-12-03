"""Use existing Effectif and Agenda dialogs before finishing a newly configured team."""
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 page.set_default_timeout(5000)
 page.add_init_script("window.captureEvent = []; const listen = document.addEventListener; document.addEventListener = function(type, fn, ...args){ if(type==='club-session-ready') captureEvent.push(fn); return listen.call(this,type,fn,...args); };")
 page.route('**/*',lambda route: route.continue_() if route.request.url.startswith('http://127.0.0.1:3036') else route.abort())
 page.goto('http://127.0.0.1:3036/?mode=local')
 page.evaluate("""() => {
  clubNetworkBound=()=>true;
  clubNetworkSession={user:{id:'test-first-setup'}};
  const team={id:'team-setup-test',label:'U13 A',category:'U13',team:'FC des Vallons',fffProfile:{version:1,gender:'Masculin',format:'Football à 8',number:1,season:'2026-2027',level:'Championnat',officialName:'',sourceURL:''}};
  team.id=activeCoachTeam.id;coachTeams=[team];
  window.setupApply=()=>captureEvent.find(callback=>callback.name==='open')();
  window.metadata={[coachFFFMetadataKey]:[team]};
  clubNetworkRequest=async (url,options)=>{if(url!=='/auth/v1/user')throw Error('UNEXPECTED'); if(options?.method==='PUT')metadata={...metadata,...options.body.data};return {user_metadata:metadata};};
  setupApply();
 }""")
 panel=page.get_by_role('dialog',name='Configuration de votre équipe')
 expect(panel).to_have_count(0)
 page.evaluate("()=>{coachTeams[0].cruzaSetup='pending';setupApply();}")
 expect(panel).to_be_visible()
 panel.get_by_label('Prénom',exact=True).fill('Camille')
 panel.get_by_label('Nom',exact=True).fill('Laurent')
 next=panel.get_by_role('button',name='Continuer')
 next.click()
 expect(panel.get_by_role('heading',name='Récupérer la liste dans Footclubs')).to_be_visible()
 expect(next).to_be_disabled()
 panel.get_by_role('button',name='Ajouter manuellement').click()
 nested=page.locator('#coach-squad-editor')
 expect(nested).to_be_visible()
 page.evaluate("""()=>{
  const day=agendaCalendarAdd(agendaCalendarToday(),3);
  const fixture={key:'paste:sc:setup',date:day,time:'15:00',home:'FC des Vallons',away:'FC du Lac',title:'FC des Vallons / FC du Lac',competition:'Championnat',round:0,roundLabel:'',category:'U13',location:'À domicile',status:'confirmed',sequence:0,team:'FC des Vallons',opponent:'FC du Lac'};
  if(!agendaPasteValid(fixture))throw Error('Fixture invalid');
  coachStorageSet('vestiaire-pasted-fixtures',JSON.stringify({version:1,fixtures:[fixture]}));
 }""")
 page.evaluate("""()=>{squadSave([{id:'first-player',name:'Alex Martin',position:'Milieu',photo:''}]);document.querySelector('#coach-squad-editor').close();}""")
 expect(next).to_be_enabled();next.click()
 page.set_viewport_size({'width':390,'height':844})
 assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 expect(next).to_be_disabled()
 expect(panel.get_by_role('checkbox', name='C’est bien mon calendrier Sportcorico')).to_be_visible()
 for width in (390, 768, 1366):
  page.set_viewport_size({'width':width,'height':900})
  assert panel.locator('.educator-setup-check').evaluate("""label => {
   const box=label.querySelector('input').getBoundingClientRect();
   const text=label.querySelector('span').getBoundingClientRect();
   return box.width<=24 && text.width>120 && text.right<=label.getBoundingClientRect().right+1;
  }""")
 page.set_viewport_size({'width':390,'height':844})
 panel.get_by_role('button',name='Configurer ma semaine type').click()
 week=page.locator('#agenda-week-template')
 expect(week).to_be_visible()
 page.evaluate("""()=>{const now=agendaCalendarToday();const plan=agendaRecurringReplace(null,[{id:'slot-test',day:1,type:'training',time:'19:00',title:'Entraînement',status:'pending'}],now,true,'U13');agendaRecurringCommit(plan,0);document.querySelector('#agenda-week-template').close();}""")
 panel.get_by_role('checkbox').check()
 expect(next).to_be_enabled();next.click()
 panel.get_by_role('button',name='Accéder à Cruza').click()
 expect(panel).to_have_count(0)
 assert page.evaluate("metadata[coachFFFMetadataKey][0].cruzaSetup==='complete'")
 print('Nouveau parcours validé et ancienne équipe non bloquée.')
