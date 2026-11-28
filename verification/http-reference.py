"""Replay one guided run against the two station services shipped with V2.1."""
import importlib.util
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile

sample = json.load(sys.stdin)
is_mp = sample['profile'] == 'mp-http-1'
name = 'HTTP_MicroPython' if is_mp else 'HTTP_Arduino'
with TemporaryDirectory() as directory:
    with ZipFile(Path('public/zbirke/V2_1', name + '.zip')) as archive:
        archive.extractall(directory)
    source = next(Path(directory).glob('*.py'))
    spec = importlib.util.spec_from_file_location('station', source)
    service = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(service)
    service.CONTROL_KEY = 'TEST'
    service.Handler.log_message = lambda *args: None
    server = ThreadingHTTPServer(('127.0.0.1', 0), service.Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        for event in sample['records']:
            path = event['path']
            body = event['request']
            req = Request('http://127.0.0.1:%d%s' % (server.server_port,path),
                          data=json.dumps(body).encode() if event['method']=='POST' else None,
                          headers={'Content-Type':'application/json','Authorization':'Bearer TEST'})
            try:
                response = urlopen(req, timeout=3)
            except HTTPError as error:
                response = error
            with response:
                assert response.status == event['status'], (path,response.status,event['status'])
                if path == '/':
                    continue
                actual = json.load(response)
                expected = event['response']
                if path in ('/api/state','/ui/state') and event['method']=='GET':
                    a = actual.get('u07',{}); b = expected.get('u07',{})
                    assert a.get('state') == b.get('state'), path
                    if a and b:
                        field = 'pending' if is_mp else 'queue'
                        assert a[field] == b[field], (path,a[field],b[field])
                elif path == '/api/update':
                    for field in ('device','boot','session','request','cmd_id','command'):
                        assert actual[field] == expected[field], (path,field)
                elif path == '/ui/action':
                    assert actual['command'] == expected['command'], path
                else:
                    assert actual == expected, path
    finally:
        server.shutdown()
        server.server_close()
