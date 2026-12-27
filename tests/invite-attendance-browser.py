"""Authenticated request stub with real Cruza attendance UI and delayed family replies."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='fr-FR')
 page.set_default_timeout(4500)
 page.goto(os.getenv('TEST_BASE_URL','http://127.0.0.1:3016')+'/?mode=local')
 page.evaluate("""()=>{
 document.querySelectorAll("dialog[open]").forEach(d=>d.close());
 currentTraining={...newTraining(),date:'2026-09-10',time:'18:00',players:10,keepers:0,space:'full'};
 syncTrainingForm();
 squadPlayers=()=>['Alex','Max','Paul','Noé','Léo'].map(name=>({id:name,name,position:'Milieu'}));
 document.querySelector('#view-training').click();trainingWizard.go(0);
 clubNetworkBound=()=>true;
 clubNetworkRequest=async path=>{
   if(!path.startsWith('/rest/v1/cruza_invites?'))throw Error(path);
   return new Promise(resolve=>window.reply=()=>resolve(squadPlayers().map((p,i)=>({
    player:p.id,answer:['yes','yes','yes','no','yes'][i],starts:i===4?'2026-09-10T17:00:00Z':'2026-09-10T16:00:00Z'
   }))));
 };
 }""")
 page.wait_for_timeout(500)
 page.locator('#attendance-quick').click()
 d=page.locator('#training-attendance-dialog')
 field=lambda n:d.get_by_label('Réponse de '+n,exact=True)
 field('Alex').select_option('injured')
 page.evaluate('reply()')
 assert field('Alex').input_value()=='injured'
 assert field('Max').input_value()=='present'
 assert field('Paul').input_value()=='present'
 assert field('Noé').input_value()=='absent'
 assert field('Léo').input_value()=='uncertain'
 assert page.evaluate('!currentTraining.attendance')
 page.evaluate('clubNetworkBound=()=>false')
 d.locator('#training-attendance-confirm').check()
 d.get_by_text('Valider l’effectif',exact=True).click()
 assert page.evaluate('!!trainingLibrary.find(s=>s.id===currentTraining.id)?.attendance?.validatedAt')
 page.evaluate('clubNetworkBound=()=>true')
 page.wait_for_timeout(500)
 page.locator('#attendance-quick').click()
 assert field('Alex').input_value()=='injured'
 print('PASS prefill, late reply, time mismatch, validation, reopening')
 page.evaluate("""()=>{
  document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  clubNetworkBound=()=>false;
  document.querySelector('#view-reports').click();
  trainingLibrary=[{...newTraining(),title:'Mardi',date:'2026-09-08',time:'18:00',players:10,keepers:0}];
  currentReport.info.date='2026-09-13';reportTab='players';
  cruzaInviteStats.proposed=async s=>new Map([['Alex','present'],['Paul','absent']]);
  renderReportContent();
 }""")
 page.locator('.report-row-all-present .primary').first.evaluate('b=>b.click()')
 page.locator('dialog[open] select').first.select_option('injured')
 page.get_by_text('Valider le pointage',exact=True).click()
 assert page.evaluate("trainingLibrary.some(s=>s.attendance?.rows.some(r=>r.id==='Alex'&&r.status==='injured'))")
 assert page.evaluate("playerStatsSeasonSnapshot(2026).players.get('Paul').attendance.absent===1")
 print('PASS report to validated attendance and player statistics')
