"""Four airy metrics, contextual management and accessible season detail."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':1000});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 for script in ('club-onboarding.js','coach-team-fff-onboarding.js'):
  page.route(f'**/{script}*',lambda route:route.fulfill(content_type='application/javascript',body=''))
 page.goto('http://127.0.0.1:3016/?mode=local');page.wait_for_function('typeof playerStatsDecorateCards==="function"')
 page.evaluate("()=>{squadSave(Array.from({length:6},(_,i)=>({id:'clean-'+i,name:['Alex Martin','Noah Bernard','Maxime Petit','Lucas Moreau','Gabriel Thomas','Louis Robert'][i],number:i+1,position:['Gardien','Défenseur','Milieu','Attaquant','Milieu','Milieu'][i],foot:'Droit',photo:''})));}")
 page.locator('#workspace-squad-entry').click();card=page.locator('[data-player-id=clean-0]')
 assert card.locator('.player-stat-badges>.player-stat-metric').count()==4
 assert card.get_by_role('button',name='Modifier Alex Martin',exact=True).is_visible()
 assert card.get_by_role('button',name='Modifier Alex Martin',exact=True).is_visible()
 assert not page.locator('#player-stats-dialog').count()
 assert card.locator('.player-stat-figure').all_text_contents()==['—Buts encaissés','—Matchs sans encaisser']
 for index,order in [(1,['goals','assists']),(2,['assists','goals']),(3,['goals','assists'])]:
  other=page.locator(f'[data-player-id=clean-{index}]')
  assert other.locator('.player-stat-figure').evaluate_all("es=>es.map(e=>e.dataset.stat)")==order
  if index==1:
   assert other.locator('.player-stat-badges > :nth-child(3)').get_attribute('data-stat')=='discipline'
 for width in [1440,768,390,320]:
  page.set_viewport_size({'width':width,'height':1000});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert card.locator('.player-stat-badges').evaluate('e=>getComputedStyle(e).display')==('grid' if width<=580 else 'flex')
  assert card.locator('.player-stat-badges>.player-stat-metric').evaluate_all("es=>es.every(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')")
  assert card.locator('.player-stat-card-symbol.is-yellow').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(250, 204, 21)'
  assert card.locator('.player-stat-card-symbol.is-red').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(228, 31, 40)'
  assert card.locator('.player-stat-badges').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  card.locator('.player-stat-profile-link').click();dialog=page.locator('#player-stats-dialog');assert dialog.is_visible()
  assert dialog.get_by_text('Présences aux séances',exact=True).is_visible()
  assert dialog.locator('[data-stat=yellowCards]').count()==1
  close=dialog.get_by_role('button',name='Fermer le bilan du joueur',exact=True);assert close.evaluate("e=>e.classList.contains('external-modal-close')")
  assert close.evaluate("e=>getComputedStyle(e,'::before').color")=='rgb(228, 31, 40)'
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');close.click();dialog.wait_for(state='detached')
 page.set_viewport_size({'width':1440,'height':1000});page.screenshot(path='/tmp/squad-clean-desktop.png')
 assert not errors,errors
 b.close()
print('Minimal transparent metric row, football card colors, compact height, contextual actions, player sheet and responsive grid passed')
