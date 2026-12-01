"""Browser half of the 29E school receipt integration test."""
import json
import os
import sys
from playwright.sync_api import expect, sync_playwright
config=json.load(sys.stdin)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block')
    url=config['origin'];api=url+'/api/index.php?action='
    csrf=context.request.get(api+'session').json()['csrfToken']
    assert context.request.post(api+'login',headers={'X-CSRF-Token':csrf,'Origin':url},data={
        'username':config['username'],'password':config['password']}).ok
    page=context.new_page();page.set_default_timeout(12000)
    page.goto(url+'/?schoolAssignment='+str(config['assignment'])+'&putanja=iot2&vjezba=%C5%A0-Z1.1')
    note=page.get_by_label('Predviđanje, opažanja i zaključak')
    expect(note).to_be_editable()
    context.set_offline(True)
    note.fill('Mjerenje spremljeno tijekom prekida veze.')
    expect(page.get_by_text('Spremljeno na uređaju',exact=True)).to_be_visible()
    page.get_by_role('button',name='Predaj i zaključaj reviziju').click()
    retry=page.get_by_role('button',name='Ponovi slanje zahtjeva')
    expect(retry).to_be_visible()
    expect(page.get_by_text('Zaključana predaja · revizija',exact=False)).to_have_count(0)
    context.set_offline(False)
    def lose_receipt(route):
        response=route.fetch()
        assert response.ok
        route.abort('failed')
    pattern='**/api/index.php?action=finish-attempt'
    page.route(pattern,lose_receipt)
    with page.expect_event('requestfailed',predicate=lambda r:'action=finish-attempt' in r.url):
        retry.click()
    expect(retry).to_be_enabled()
    expect(retry).to_be_visible()
    expect(page.get_by_text('Zaključana predaja · revizija',exact=False)).to_have_count(0)
    page.unroute(pattern)
    retry.click()
    expect(page.get_by_text('Zaključana predaja · revizija',exact=False)).to_be_visible()
    page.reload()
    expect(page.get_by_text('Zaključana predaja · revizija',exact=False)).to_be_visible()
    expect(note).to_have_value('Mjerenje spremljeno tijekom prekida veze.')
    browser.close()
