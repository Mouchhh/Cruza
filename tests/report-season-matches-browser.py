"""Season catch-up: played matches since July, create a missing bilan, reopen it."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:3016/?mode=local');page.wait_for_function('typeof reportSeasonMatches==="function"')
 page.locator('#view-reports').click()
 page.evaluate('''()=>{const today=agendaCalendarToday();const past=agendaCalendarAdd(today,-20);
  const st=structuredClone(getCompositionBoard());st.documentId='season-test';st.matchPreparation={...newMatchPreparation(),date:past,opponent:'AS Exemple',match:'Match test'};saves.push({name:'Compo test',date:past,state:st});
  reportLibrary=[];document.querySelector('#report-season').open=false;}''')
 page.locator('#report-season > summary').click()
 row=page.locator('.report-season-row',has_text='Match test');assert row.get_by_text('Pas de bilan').is_visible()
 row.get_by_role('button',name='Faire le bilan',exact=True).click()
 assert page.evaluate('currentReport.info.opponent')=='AS Exemple'
 page.locator('#report-save').click();page.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
 page.evaluate("()=>{const s=document.querySelector('#report-season');s.open=false;s.open=true}")
 assert page.locator('.report-season-row',has_text='Match test').get_by_role('button',name='Modifier le bilan',exact=True).is_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 assert not errors,errors
 b.close()
print('Season match list, missing bilan creation and reopening passed')
