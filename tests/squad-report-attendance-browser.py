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
    page.evaluate('window.reportShelf.showEditor()')
    pointed_month = page.evaluate("""() => {
      const roster = [{id:'squad-attendance-alex',name:'Alex',number:8,photo:'',position:'Milieu'},
        {id:'squad-attendance-noe',name:'Noé',number:9,photo:'',position:'Attaquant'}];
      squadSave(roster);
      const today = agendaCalendarToday();
      playerStatsNow = () => ({day:'2026-07-01',time:'00:00'});
      const previousMonth = agendaCalendarMonth(today.slice(0,7), -1);
      const tenth = previousMonth+'-10';
      const lastMonday = agendaCalendarAdd(tenth, -(new Date(tenth+'T12:00:00Z').getUTCDay()+6)%7);
      const dayOfMatch = agendaCalendarAdd(lastMonday, 6);
      coachStorageSet(agendaRecurringKey, JSON.stringify({
        version:1,scope:'month',revision:1,enabled:true,from:lastMonday,to:dayOfMatch,category:'U17',
        statuses:{},slots:[1,3].map(day => ({id:'attendance-'+day,day,type:'training',time:'19:00',title:'Entraînement',status:'pending'}))
      }));
      currentReport.info.date = dayOfMatch;
      currentReport.players = roster.map(p => ({id:p.id,squadPlayerId:p.id,name:p.name,number:String(p.number),role:'Titulaire'}));
      currentReport.preparation.imported = true;
      reportTab = 'players';
      renderReportTabs();
      renderReportContent();
      return lastMonday.slice(0,7);
    }""")
    alex_badge = page.locator('.report-presence-badge[aria-label^="Alex · lun"]')
    alex_badge.click()
    expect(alex_badge).to_have_attribute("data-status", "present")
    noe_wed_badge = page.locator('.report-presence-badge[aria-label^="Noé · mer"]')
    noe_wed_badge.click()
    noe_wed_badge.click()
    expect(noe_wed_badge).to_have_attribute("data-status", "absent")
    alex_wed_badge = page.locator('.report-presence-badge[aria-label^="Alex · mer"]')
    alex_wed_badge.click()
    alex_wed_badge.click()
    expect(alex_wed_badge).to_have_attribute("data-status", "absent")
    page.locator("#workspace-squad-entry").click()
    squad = page.locator("#coach-squad-dialog")
    alex = squad.locator('[data-player-id="squad-attendance-alex"] .squad-session-attendance')
    noe = squad.locator('[data-player-id="squad-attendance-noe"] .squad-session-attendance')
    expect(alex.locator("summary")).to_have_text("Séances · 1/2 présences")
    expect(noe.locator("summary")).to_have_text("Séances · 0/1 présences")
    month = squad.locator("#player-monthly-month")
    expect(month).to_have_value(pointed_month)
    for player, rate in [("alex", "50 %"), ("noe", "0 %")]:
        metrics = squad.locator(f'[data-player-id="squad-attendance-{player}"] .player-monthly-attendance')
        expect(metrics.filter(has_text="Présence du mois").locator("strong")).to_have_text(rate)
        expect(metrics.filter(has_text="Présence de la saison").locator("strong")).to_have_text(rate)
    squad.get_by_role("button", name="Suivi des joueurs").click()
    expect(squad.locator(".squad-followup-player").filter(has_text="Alex")).to_contain_text("50 %")
    expect(squad.locator(".squad-followup-player").filter(has_text="Noé")).to_contain_text("0 %")
    squad.get_by_role("button", name="Effectif", exact=True).click()
    expect(squad.get_by_role("button", name="Présences", exact=True)).to_have_count(0)
    alex.locator("summary").click()
    expect(alex.locator("li")).to_have_count(2)
    expect(alex.locator("li").filter(has_text="Présent")).to_be_visible()
    expect(alex.locator("li").filter(has_text="Absent")).to_be_visible()
    page.set_viewport_size({"width": 390, "height": 844})
    noe.locator("summary").click()
    expect(noe.locator("li")).to_contain_text("Absent")
    page.set_viewport_size({"width": 1366, "height": 1000})
    page.reload()
    page.locator("#workspace-squad-entry").click()
    expect(alex.locator("summary")).to_have_text("Séances · 1/2 présences")
    expect(noe.locator("summary")).to_have_text("Séances · 0/1 présences")
    expect(month).to_have_value(pointed_month)
    alex_metrics = squad.locator('[data-player-id="squad-attendance-alex"] .player-monthly-attendance')
    expect(alex_metrics.filter(has_text="Présence du mois")).to_contain_text("1/2 aux séances")
    month.fill(page.evaluate("agendaCalendarToday().slice(0,7)"))
    month.dispatch_event("change")
    expect(alex_metrics.filter(has_text="Présence du mois").locator("strong")).to_have_text("—")
    expect(alex_metrics.filter(has_text="Présence de la saison").locator("strong")).to_have_text("50 %")
    # Simulate the library arriving from a second device with a partial copy of Monday.
    page.evaluate("""() => {
      const first = trainingLibrary.find(s => s.attendance.rows.some(row => row.status === 'present'));
      const other = structuredClone(first);
      other.id = crypto.randomUUID();
      other.attendance.validatedAt = new Date(Date.parse(first.attendance.validatedAt) + 60000).toISOString();
      other.attendance.rows = other.attendance.rows.map(({pointedAt, ...row}) => ({
        ...row, status: row.id === 'squad-attendance-noe' ? 'present' : 'uncertain',
      }));
      clubNetworkSetLibrary('training', [other, ...trainingLibrary]);
    }""")
    month.fill(pointed_month)
    month.dispatch_event("change")
    expect(alex_metrics.filter(has_text="Présence du mois")).to_contain_text("1/2 aux séances")
    noe_metrics = squad.locator('[data-player-id="squad-attendance-noe"] .player-monthly-attendance')
    expect(noe_metrics.filter(has_text="Présence de la saison")).to_contain_text("1/2 aux séances")
    assert page.evaluate("""() => {
      const day = trainingLibrary[0].date;
      const event = playerAttendanceSessions.events({date:day,includeFuture:true})[0];
      return playerAttendanceSessions.sessionFor(event).attendance.rows.every(row => row.status === 'present');
    }""")
    assert page.evaluate("trainingLibrary.length") == 3
    browser.close()

print("Bilan attendance appears on roster cards and survives reload")
