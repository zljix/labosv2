"""Follow both temperature lessons from the Pages entry point to saved Word evidence."""
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, base, path, unit):
    page.goto(f'{base}/?putanja={path}&vjezba={unit}')
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    prediction = 'Provjerit ću prihvaća li model najviše očitanje.'
    page.get_by_label('Moje predviđanje prije pokusa A').fill(prediction)
    button('Pokreni zadani niz').click()
    button('Zabilježi pokus A').click()
    if unit == 'Z2.1':
        page.get_by_label('Temperatura · °C', exact=True).fill('34')
        page.get_by_label('Vrijeme koraka · ms').fill('11000')
        button('Izvedi korak').click()
        peaks = ['29 °C pri 5000 ms', '34 °C pri 11000 ms']
    else:
        source = page.get_by_label('Upravljački program', exact=True)
        source.fill(source.input_value().replace('<= 85','<= 60'))
        button('Ponovi ulaze iz A s trenutačnim programom').click()
        peaks = ['82 °C pri 5000 ms', '60 °C pri 3000 ms']
    button('Zabilježi pokus B').click()
    if unit == 'Z2.3':
        button('Provjeri niz s granicom 60 °C').click()
        expect(page.get_by_text('4 od 4 provjera zadovoljava kriterij.')).to_be_visible()
        expect(page.get_by_text('Promijenjena odluka: 4000 ms (61 °C), 5000 ms (82 °C).')).to_be_visible()
    button('Započni novi trag').click()
    expect(page.get_by_text('Spremljeno na uređaju', exact=True)).to_be_visible()
    page.reload()
    for slot, peak in zip('AB', peaks):
        details = page.locator('details').filter(has=page.get_by_text('Spremljeni pokus '+slot+' · tablica i graf', exact=True))
        details.locator('summary').click()
        expect(details).to_contain_text(peak)
        expect(details.get_by_role('img')).to_be_visible()
    with page.expect_download() as downloaded:
        button('Preuzmi Word zapisnik').click()
    with ZipFile(downloaded.value.path()) as doc:
        root = ElementTree.fromstring(doc.read('word/document.xml'))
        body = ' '.join(root.itertext())
        assert all(text in body for text in [prediction, *peaks])
        assert len([n for n in doc.namelist() if n.endswith('.png')]) == 2
        if unit == 'Z2.3':
            assert '4000 ms (61 °C), 5000 ms (82 °C)' in body
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


with tempfile.TemporaryDirectory() as mount, sync_playwright() as pw:
    Path(mount, 'labosv2').symlink_to(Path('dist').resolve(), target_is_directory=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=mount))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
        for path, width in [('iot2',390),('us2',1280)]:
            page = browser.new_page(viewport={'width':width,'height':844})
            for unit in ['Z2.1','Z2.3']:
                exercise(page, f'http://127.0.0.1:{server.server_port}/labosv2', path, unit)
                print(path, unit, width, 'px · A/B, ponovno otvaranje, Word OK',flush=True)
            page.close()
        browser.close()
    finally:
        server.shutdown()
        server.server_close()
