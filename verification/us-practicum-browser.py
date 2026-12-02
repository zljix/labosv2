"""Verify the 19 US 2 workspaces and their stored evidence on a Pages build."""
import json
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright,expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def exercise(page,base,unit):
    page.goto(f'{base}/?putanja=us2&vjezba={unit}')
    btn=lambda n:page.get_by_role('button',name=n,exact=True)
    prediction=unit+' · predviđanje učenika'
    page.get_by_label('Moje predviđanje prije pokusa A').fill(prediction)
    if unit.startswith('U9'):
        for width in ('0','5'):
            page.get_by_label('Poluširina histereze (lx)').fill(width)
            page.get_by_label('Predviđeni broj preklapanja').fill('2')
            btn('Izvedi i zabilježi niz').click()
        expect(page.get_by_role('table',name='Usporedba spremljenih nizova rasvjete').locator('tbody tr')).to_have_count(2)
    else:
        plan=page.get_by_role('group',name='Plan provjere')
        if plan.count():
            for i,box in enumerate(plan.get_by_role('textbox').all()):box.fill('Kriterij '+str(i+1))
        btn('Pokreni zadani niz').click()
        btn('Zabilježi pokus A').click()
        if unit.startswith('U6'):
            code=page.get_by_label('Upravljački program')
            original=code.input_value()
            assert 'true &&' in original
            code.fill(original.replace('true &&','u.povjerenje &&'))
        btn('Izvedi usporedni pokus iz A').click()
        btn('Zabilježi pokus B').click()
        btn('Započni novi trag').click()
    expect(page.get_by_text('Spremljeno na uređaju',exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_label('Moje predviđanje prije pokusa A')).to_have_value(prediction)
    if not unit.startswith('U9'):
        for slot in ('A','B'):
            page.get_by_text('Spremljeni pokus '+slot+' · ulazi i odziv',exact=True).click()
            table=page.get_by_role('table',name='Ulazi i odziv u pokusu '+slot)
            expect(table.locator('tbody tr').first).to_be_visible()
            assert table.locator('thead th').count()==table.locator('tbody tr').first.locator('td').count()
    with page.expect_download() as job:btn('Preuzmi Word zapisnik').click()
    with ZipFile(job.value.path()) as doc:
        xml=doc.read('word/document.xml')
        words=' '.join(ElementTree.fromstring(xml).itertext())
        assert prediction in words and xml.count(b'<w:tbl>')>=2
        if unit in ('U4.1','U7.1'):assert 'Kriterij 3' in words
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),unit

if __name__=='__main__':
    units=[r['id'] for r in json.loads(Path('src/putanje/grade4.json').read_text()) if r['us2'] and not r['iot2'] and r['kind']=='simulator']
    assert len(units)==19
    with tempfile.TemporaryDirectory() as mount,sync_playwright() as pw:
        Path(mount,'labosv2').symlink_to(Path('dist').resolve(),target_is_directory=True)
        srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=mount))
        Thread(target=srv.serve_forever,daemon=True).start()
        try:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
            for i,unit in enumerate(units):
                p=browser.new_page(viewport={'width':390 if i%2==0 else 1280,'height':844})
                exercise(p, f'http://127.0.0.1:{srv.server_port}/labosv2',unit)
                print(unit,'· spremljeni pokusi i Word OK',flush=True)
                p.context.close()
            browser.close()
        finally:srv.shutdown();srv.server_close()
