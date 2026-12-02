"""Run all forty IoT 2 workspaces through the Pages entry point and round-trip their recorded work."""
import json
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, base, unit):
    page.goto(f'{base}/?putanja=iot2&vjezba={unit}')
    btn = lambda name: page.get_by_role('button', name=name, exact=True)
    control = page.get_by_role('group', name='Primjeri za ovaj dvosat')
    number = int(unit[1:].split('.')[0])
    page.get_by_label('Moje predviđanje prije pokusa A').fill('Uspoređujem dva stvarno izvedena pokusa.')
    btn('Učitaj početni primjer s dva mjerenja').click()
    expect(page.get_by_role('heading', name='mjerenja · 2 prikazanih redaka')).to_be_visible(timeout=20000)
    expect(btn('Zabilježi pokus A')).to_be_disabled()
    names = control.get_by_role('button').all_text_contents()
    results = []
    code = page.get_by_label('Izvor programa')
    def execute(name):
        btn(name).click()
        expect(btn(name)).to_be_enabled(timeout=20000)
        alert=page.locator('.g4-alert')
        if alert.count() and 'Projekt' not in alert.inner_text():
            assert not alert.inner_text().strip(), (unit, name, alert.inner_text())
    def record(slot):
        btn('Zabilježi pokus '+slot).click()
        expect(btn('Zamijeni pokus '+slot)).to_be_visible()
    if unit == 'I4.2':
        execute('Ponovno otvori bazu i pregledaj migraciju')
        record('A')
        execute('Primijeni migraciju')
    for index,name in enumerate(names):
        control.get_by_role('button', name=name, exact=True).click()
        if number <= 5:
            execute('Pokreni pokus ORM-a')
            expect(page.locator('.g4-response strong')).to_have_text('Rezultat pokusa ORM-a')
            result=json.loads(page.locator('.g4-response pre').inner_text())
            if unit=='I2.2' and index==1:
                assert result['prije']==result['poslije'] and 'FOREIGN KEY' in result['razlog'].upper()
            if unit=='I5.1' and index==1:
                assert result['kopija']['vrijednost']!=result['pohranjeno']['vrijednost']
            if unit=='I5.2' and index==1:
                assert result['kopija']['vrijednost']==result['pohranjeno']['vrijednost']
        else:
            execute('Pošalji zahtjev')
            results.append(int(page.locator('.g4-response strong').inner_text().split()[-1]))
        if index==0 and unit!='I4.2':
            record('A')
            expect(btn('Zabilježi pokus B')).to_be_disabled()
    if unit=='I4.1':
        page.get_by_label('Datoteka',exact=True).select_option('model')
        code.fill(code.input_value().replace('naziv: { type: String }', 'naziv: { type: String }, lokacija: { type: String, default:"škola" }'))
        expect(btn('Zabilježi pokus B')).to_be_disabled()
        execute('Ponovno otvori bazu i pregledaj migraciju')
        expect(btn('Primijeni migraciju')).to_be_visible()
    # Complete the code-editing tasks with an independent change and check the new behavior.
    def patch_code(file, before, after):
        page.get_by_label('Datoteka',exact=True).select_option(file)
        previous=code.input_value()
        assert before in previous,unit
        code.fill(previous.replace(before,after,1))
        expect(btn('Zabilježi pokus B')).to_be_disabled()
    def send_case(name,status):
        control.get_by_role('button',name=name,exact=True).click()
        execute('Pošalji zahtjev')
        expect(page.locator('.g4-response strong')).to_have_text('Odgovor '+str(status))
    if unit=='I2.3':
        patch_code('model','vrijednost: { type: "real" }','vrijednost: { type: "real", name:"temperatura" }')
        execute('Ponovno otvori bazu i pregledaj migraciju')
        execute('Primijeni migraciju')
        control.get_by_role('button',name=names[0],exact=True).click()
        execute('Pokreni pokus ORM-a')
        expect(page.get_by_role('columnheader',name='temperatura',exact=True)).to_be_visible()
    if unit in ('I8.2','I13.2'):
        patch_code('api','ulaz.vrijednost > 150','ulaz.vrijednost > 85')
        for label in names:
            value=int(label.split()[0])
            send_case(label,201 if -40<=value<=85 else 400)
            row=page.get_by_role('table',name='Broj redaka pri posljednjoj radnji').get_by_role('row').filter(has_text='mjerenja')
            counts=[int(v) for v in row.locator('td').all_text_contents()]
            assert counts[1]-counts[0]==int(-40<=value<=85)
    if unit=='I7.3':
        patch_code('api','200 /* odredi status za oba rezultata */','rezultat.affected ? 204 : 404')
        page.get_by_label('Putanja zahtjeva').fill('/mjerenja/2')
        execute('Pošalji zahtjev')
        expect(page.locator('.g4-response strong')).to_have_text('Odgovor 204')
        page.get_by_label('HTTP metoda').select_option('GET')
        execute('Pošalji zahtjev')
        expect(page.locator('.g4-response strong')).to_have_text('Odgovor 404')
    if unit in ('I9.1','I9.2'):
        field='humidityPost' if unit=='I9.1' else 'humidityGet'
        route=Path('src/putanje/webExample.ts').read_text().split('const '+field+' = `')[1].split('`')[0].replace('\\n','\n')
        patch_code('api','  const adresa =',route+'  const adresa =')
        if unit=='I9.1':
            for value in (0,65,100,110):
                send_case(str(value)+' %',201 if value<=100 else 400)
        else:
            send_case('/vlaga',200)
            result=json.loads(page.locator('.g4-response pre').inner_text())
            assert result and all(x['jedinica']=='%' for x in result)
    if unit=='I9.3':
        patch_code('api','if (adresa.searchParams.has("uredaj"))','upit.andWhere("m.jedinica = :j", {j:"°C"});\n    if (adresa.searchParams.has("uredaj"))')
        for route,j in [('/mjerenja','°C'),('/vlaga','%')]:
            send_case(route,200)
            result=json.loads(page.locator('.g4-response pre').inner_text())
            assert result and all(x['jedinica']==j for x in result)
    if unit=='I11.2':
        patch_code('api','tijelo: zapis } :','tijelo: izlaz(zapis) } :')
        send_case('/mjerenja/2',200)
        result=json.loads(page.locator('.g4-response pre').inner_text())
        assert 'biljeska' not in result and result['uredaj']=='P2'
    record('B')
    expected={'I6.2':[201,400,400], 'I7.2':[200,200,200,200], 'I8.3':[404,400,200,201],
              'I9.2':[201,201,404,201], 'I9.3':[201,200,201,200], 'I11.1':[201,201,404],
              'I12.3':[200,200,404,200], 'I13.3':[400,400,201,200], 'I14.2':[200,201,201,200]}
    if unit in expected:
        assert results==expected[unit], (unit,results)
    if unit=='I14.2':
        assert [x['vrijeme'] for x in json.loads(page.locator('.g4-response pre').inner_text())]==[6000,7000]
    expect(page.get_by_text('Spremljeno na uređaju',exact=True)).to_be_visible()
    page.reload()
    expect(btn('Zamijeni pokus B')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),unit
    def download(label):
        with page.expect_download() as job:
            btn(label).click()
        return job.value.path()
    draft=json.loads(Path(download('Izvezi rad (JSON)')).read_text())
    assert draft['unit']==unit and draft['prediction'].startswith('Uspoređujem')
    for entry in draft['experiments'].values():
        assert 'mjerenja' in entry['observation']['detail']
    with ZipFile(download('Preuzmi Word zapisnik')) as doc:
        words=' '.join(ElementTree.fromstring(doc.read('word/document.xml')).itertext())
        assert all(w in words for w in [unit,'Uspoređujem','Pokus A','Pokus B','mjerenja'])


if __name__=='__main__':
    rows=json.loads(Path('src/putanje/grade4.json').read_text())
    units=[r['id'] for r in rows if r['iot2'] and not r['us2'] and r['kind']=='simulator']
    assert len(units)==40
    with tempfile.TemporaryDirectory() as mount, sync_playwright() as pw:
        Path(mount,'labosv2').symlink_to(Path('dist').resolve(),target_is_directory=True)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=mount))
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
            for i,unit in enumerate(units):
                if os.environ.get('IOT_UNIT') and unit not in os.environ['IOT_UNIT'].split(','):continue
                ctx=browser.new_context(viewport={'width':390 if i%2==0 else 1280,'height':844})
                page=ctx.new_page()
                page.set_default_timeout(12000)
                page.on('dialog',lambda dialog:dialog.accept())
                exercise(page,'http://127.0.0.1:'+str(server.server_port)+'/labosv2',unit)
                print(unit,'· A/B, SQLite, JSON, Word OK',flush=True)
                ctx.close()
            browser.close()
        finally:
            server.shutdown()
            server.server_close()
