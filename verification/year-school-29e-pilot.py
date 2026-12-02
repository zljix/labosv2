"""Check pilot entry and aggregated import from a Pages build mounted at /labosv2/."""
import json
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with tempfile.TemporaryDirectory() as mount, sync_playwright() as pw:
    Path(mount, 'labosv2').symlink_to(Path('dist').resolve(), target_is_directory=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=mount))
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
    try:
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        page.goto(f'http://127.0.0.1:{server.server_port}/labosv2/school.html')
        page.get_by_role('link', name='Izmjeri trajanje dvosata').click()
        expect(page).to_have_url(f'http://127.0.0.1:{server.server_port}/labosv2/pilot.html')
        field = lambda name: page.locator(f'[name="{name}"]')
        expect(field('lesson').locator('optgroup option')).to_have_count(9)
        field('lesson').select_option('iot2/S-Z1.1')
        expect(field('target')).to_have_value('physical')
        field('recordKind').select_option('pupil')
        field('outcome').select_option('assisted')
        inputs = {'participant':'TEST','date':'2026-12-01','computer':'Testno računalo',
                  'browser':'Testni Chromium','reading':'12','execution':'30','independent':'40',
                  'handover':'9','conclusion':'Provjera obrasca.','helpStep':'Druga točka mjerenja',
                  'assistance':'Provjera broja koordinate.'}
        for name, value in inputs.items():
            field(name).fill(value)
        expect(field('minutes')).to_have_value('91')
        expect(page.locator('#duration-status')).to_contain_text('Prelazi 90 minuta za 1 min')
        with page.expect_download() as downloading:
            page.locator('#save').click()
        record=json.loads(Path(downloading.value.path()).read_text())
        assert record['observations']['minutes']=='91' and record['version']==4
        def file(name, **changes):
            fixture={**record, 'observations':{**record['observations'],**changes}}
            return {'name':name+'.json', 'mimeType':'application/json','buffer':json.dumps(fixture).encode()}
        page.locator('#sample-files').set_input_files([
            file('prvo'), file('kopija'), file('uredaj',recordKind='device'),
            file('ponovljeno',round='repeat',revisionNote='Dodan primjer.',handover='7'),
            file('prekinuto',outcome='blocked',issues='Pokus prekinut.')])
        expect(page.locator('#summary-status')).to_contain_text('1 / 9. Učeničkih zapisa u pregledu: 3. Preskočeno: 2.')
        cells=page.locator('#sample-results tr').filter(has_text='Š-Z1.1').locator('td')
        assert cells.all_text_contents()[1:]==['2','1','1','1']
        page.locator('#record-file').set_input_files(file('restore',round='repeat',revisionNote='Dodan primjer.'))
        expect(field('revisionNote')).to_have_value('Dodan primjer.')
        for path, label in [('iot2','IoT 2'),('us2','US 2')]:
            page.goto(f'http://127.0.0.1:{server.server_port}/labosv2/school.html')
            page.get_by_role('link', name=label+' · Z2.2', exact=True).click()
            expect(field('lesson')).to_have_value(path+'/Z2.2')
            expect(field('target')).to_have_value('temperature-series')
            expect(field('minutes')).to_have_value('')
            expect(page.locator('#phase-plan')).to_contain_text('Čeka unos.')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            for name,value in [('reading','0'),('execution','22.5'),('independent','57.5'),('handover','10')]:
                field(name).fill(value)
            expect(field('minutes')).to_have_value('90')
            expect(page.locator('#phase-plan')).to_contain_text('Odstupanje +7,5 min')
            expect(page.locator('#phase-plan')).to_contain_text('Opaženo 0 min')
            field('handover').fill('')
            expect(field('minutes')).to_have_value('')
            field('lesson').select_option('iot/V2.1')
            expect(page.locator('#phase-plan')).to_be_hidden()
        common={'target':'temperature-series','reading':'10','execution':'22.5','independent':'47.5','handover':'10'}
        page.locator('#sample-files').set_input_files([
            file('iot',**common,lesson='iot2/Z2.2',outcome='independent'),
            file('us',**common,lesson='us2/Z2.2',round='repeat',revisionNote='Dodan primjer.')])
        expect(page.locator('#summary-status')).to_contain_text('2 / 9.')
        for label,counts in [('IoT 2','1. Dovršeno uz pomoć: 0'),('US 2','0. Dovršeno uz pomoć: 1')]:
            row=page.locator('#sample-results tr').filter(has_text=label+' · Z2.2')
            expect(row).to_contain_text('Samostalno do 90 min: '+counts)
            row.locator('summary').click()
            expect(row).to_contain_text('Vođeno izvođenje +2,5 min')
        print('Pages /labosv2/ · devet dvosata, oba predmeta, odstupanja, izvoz i uvoz prolaze.')
    finally:
        browser.close()
        server.shutdown()
        server.server_close()
