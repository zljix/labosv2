"""Smoke-test all shared Grade 4 simulations on a Pages build served under /labosv2/."""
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


def exercise(page, base, path, unit):
    page.goto(f'{base}/?putanja={path}&vjezba={unit}')
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    expect(page.locator('.g4-heading')).to_contain_text(unit)
    expect(page.locator('#g4-pokus')).to_be_visible()
    result = page.locator('#g4-rezultat')
    if unit == 'Z5.3':
        page.get_by_label('Očekivani HTTP status').select_option('201')
        page.get_by_label('Očekivani broj zapisa nakon zahtjeva').fill('1')
        button('Izvedi zahtjev').click()
        expect(page.get_by_text('HTTP 201 · spremljeni zapisi:', exact=False).first).to_be_visible()
    elif unit.startswith('Z5.'):
        button('Pošalji uzorak').click()
        page.get_by_label('ID za dohvat').fill('P1-1')
        button('Dohvati uzorak').click()
        expect(result).to_contain_text('200')
    else:
        button('Pokreni zadani niz').click()
        expect(result.locator('table tr').nth(1)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (path, unit)


with tempfile.TemporaryDirectory() as mount, sync_playwright() as pw:
    Path(mount, 'labosv2').symlink_to(Path('dist').resolve(), target_is_directory=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=mount))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
        for path, width in [('iot2',390),('us2',1280)]:
            page = browser.new_page(viewport={'width':width,'height':844})
            for unit in [f'Z{group}.{i}' for group, n in enumerate((2,3,2,2,4,4), 1) for i in range(1,n+1)]:
                exercise(page, f'http://127.0.0.1:{server.server_port}/labosv2', path, unit)
                print(path, unit, width, 'px · pokus OK',flush=True)
            page.close()
        browser.close()
    finally:
        server.shutdown()
        server.server_close()
