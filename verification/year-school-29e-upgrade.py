"""Run against two root builds. Pass the older dist directory as the first argument."""
import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

old, new = Path(sys.argv[1]).resolve(), Path('dist').resolve()
builds = [json.loads((d / 'offline-package.json').read_text()) for d in (old, new)]
assert builds[0]['build'] != builds[1]['build']
catalog = Path('.build/school-catalog')
project = json.loads((catalog/'gpio-blink-micropython.json').read_text())
network = json.loads((catalog/'iot-V2_1-micropython.json').read_text())
project['files']['main.py'] = 'from time import sleep\nprint("29E-START")\nwhile True:\n    sleep(0.1)\n'

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
    for width in [1360, 390]:
        serving = [old]
        server = ThreadingHTTPServer(('127.0.0.1',0), lambda *args: Handler(*args, directory=str(serving[0])))
        Thread(target=server.serve_forever,daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(viewport={'width':width,'height':920},has_touch=width<500,is_mobile=width<500)
        page=context.new_page()
        page.set_default_timeout(20000)
        def click(label):
            page.get_by_role('button',name=label,exact=True).filter(visible=True).first.click()
        def dismiss():
            button=page.get_by_role('button',name='Zatvori prozor',exact=True)
            # The restored editor can mount before the start dialog is displayed.
            page.locator('dialog[open]').wait_for(state='visible')
            button.first.click()
        def code():
            if width<500:click('Kôd')
            return page.locator('.cm-content:visible').first
        try:
            page.goto(url);dismiss()
            page.locator('input[accept=".zip,.json"]').set_input_files({'name':'pilot.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
            expect(code()).to_contain_text('29E-START')
            editor=code();editor.click();page.keyboard.press('Control+a')
            marker=f'RAD-{width}-SACUVAN'
            page.keyboard.insert_text(project['files']['main.py'].replace('29E-START',marker))
            expect(editor).to_contain_text(marker)
            page.wait_for_function('!!navigator.serviceWorker.controller',timeout=120000)
            click('Status aplikacije i offline rad')
            serving[0]=new
            click('Provjeri novu verziju / ponovi preuzimanje')
            with page.expect_navigation(timeout=120000):
                page.get_by_role('button',name='Spremi i otvori novu verziju').click(timeout=120000)
            dismiss()
            expect(code()).to_contain_text(marker)
            assert page.evaluate("async()=> (await (await fetch('offline-package.json')).json()).build")==builds[1]['build']
            context.set_offline(True)
            page.reload();dismiss();expect(code()).to_contain_text(marker)
            for i in range(2):
                marker = f'OFFLINE-{width}-{i+1}'
                editor=code();editor.click();page.keyboard.press('Control+a')
                page.keyboard.insert_text(project['files']['main.py'].replace('29E-START',marker))
                click('Pokreni')
                if width<500:click('Izlaz')
                expect(page.locator('pre[aria-label="Izlaz programa"]')).to_contain_text(marker,timeout=30000)
                click('Zaustavi')
                expect(page.get_by_role('button',name='Pokreni',exact=True).first).to_be_enabled()
            page.reload();dismiss();expect(code()).to_contain_text(marker)
            network_marker='KARTICA-'+str(width)
            network['files']['main.py']='# '+network_marker+'\n'+network['files']['main.py']
            page.locator('input[accept=".zip,.json"]').set_input_files({'name':'mreza.json','mimeType':'application/json','buffer':json.dumps(network).encode()})
            expect(code()).to_contain_text(network_marker)
            click('Mreža')
            with page.expect_popup() as opened:click('Otvori simulirani preglednik u novoj kartici')
            child=opened.value
            child.get_by_role('button',name='Zatvori karticu').click()
            expect(code()).to_contain_text(network_marker)
            page.reload();dismiss();expect(code()).to_contain_text(network_marker)
            print(f'{width}px: {builds[0]["version"]} → {builds[1]["version"]}, izvor očuvan, offline pokretanje 2/2, prekid i povratak iz kartice.',flush=True)
        except Exception:
            print(page.locator('dialog[open]').all_inner_texts(),file=sys.stderr)
            raise
        finally:
            context.close();server.shutdown();server.server_close()
    browser.close()
