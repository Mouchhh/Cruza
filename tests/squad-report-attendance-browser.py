"""Saved Bilan attendance appears on the same recurring session in the squad."""
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1366, "height": 1000}, reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith("http://127.0.0.1:3016") else route.abort())
    for script in ("club-onboarding.js", "coach-team-fff-onboarding.js"):
        page.route(f"**/{script}*", lambda route: route.fulfill(content_type="application/javascript", body=""))
    page.goto("http://127.0.0.1:3016/?mode=local")
    page.locator("#view-reports").click()
    day = page.evaluate("""() => {
      const roster = [{id:'squad-attendance-alex',name:'Alex',number:8,photo:'',position:'Milieu'},
        {id:'squad-attendance-noe',name:'Noé',number:9,photo:'',position:'Attaquant'}];
      squadSave(roster);
      const today = agendaCalendarToday();
      const lastMonday = agendaCalendarAdd(today, -7 - (new Date(today + 'T12:00:00Z').getUTCDay()+6)%7);
      const dayOfMatch = agendaCalendarAdd(lastMonday, 6);
      coachStorageSet(agendaRecurringKey, JSON.stringify({
        version:1,scope:'month',revision:1,enabled:true,from:lastMonday,to:dayOfMatch,category:'U17',
        statuses:{},slots:[{id:'attendance-monday',day:1,type:'training',time:'19:00',title:'Entraînement',status:'pending'}]
      }));
      currentReport.info.date = dayOfMatch;
      currentReport.players = roster.map(p => ({id:p.id,squadPlayerId:p.id,name:p.name,number:String(p.number),role:'Titulaire'}));
      currentReport.preparation.imported = true;
      reportTab = 'players';
      renderReportTabs();
      renderReportContent();
      return lastMonday;
    }""")
    alex_badge = page.locator('.report-presence-badge[aria-label^="Alex · lun"]')
    alex_badge.click()
    expect(alex_badge).to_have_attribute("data-status", "present")
    page.locator("#workspace-squad-entry").click()
    panel = page.locator("#squad-presences")
    alex = panel.get_by_role("button", name=f"Présent · Alex · {day}", exact=True)
    noe = panel.get_by_role("button", name=f"Absent · Noé · {day}", exact=True)
    expect(alex).to_have_attribute("aria-pressed", "true")
    noe.click()
    expect(noe).to_have_attribute("aria-pressed", "true")
    expect(alex).to_have_attribute("aria-pressed", "true")
    page.set_viewport_size({"width": 390, "height": 844})
    expect(panel.get_by_role("button", name="Présent · Alex", exact=True)).to_have_attribute("aria-pressed", "true")
    expect(panel.get_by_role("button", name="Absent · Noé", exact=True)).to_have_attribute("aria-pressed", "true")
    page.set_viewport_size({"width": 1366, "height": 1000})
    page.reload()
    page.locator("#workspace-squad-entry").click()
    panel.get_by_role("button", name="Semaine précédente").click()
    expect(alex).to_have_attribute("aria-pressed", "true")
    expect(noe).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("trainingLibrary.length") == 1
    browser.close()

print("Bilan to squad attendance, mobile display and saved session after reload verified")
