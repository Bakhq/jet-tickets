import base64
import io
import json
import os
import subprocess
import tempfile
import zipfile
from pathlib import Path
from unittest.mock import patch
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.asymmetric import padding
import passes

ticket = dict(id='10000000-0000-4000-8000-000000000003',code='10000000-0000-4000-8000-000000000004',
              day='02.05.2027',time='18:00',title='Тест',tier='Демо',recipient='Ряд 1 · место 2',
              venue='Москва',mine=True,status='active')
with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    def run(*args, data=None):
        subprocess.run(['openssl',*args],cwd=tmp,input=data,check=True,capture_output=True)
    run('req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=Test CA',
        '-keyout','ca.key','-out','ca.pem')
    run('req','-new','-newkey','rsa:2048','-nodes','-subj','/CN=Demo/UID=pass.test/OU=DEMO',
        '-keyout','demo.key','-out','demo.csr')
    run('x509','-req','-in','demo.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial',
        '-days','1','-out','demo.pem')
    (folder/'google.json').write_text(json.dumps({'client_email':'demo@example.invalid',
        'private_key':(folder/'demo.key').read_text()}))
    os.environ.update(PASS_KEY=str(folder/'demo.key'),PASS_CERT=str(folder/'demo.pem'),
        PASS_WWDR=str(folder/'ca.pem'),GOOGLE_DEMO_CLASS='123.demo',SUPABASE_URL='https://example.invalid',
        SUPABASE_PUBLISHABLE_KEY='test',GOOGLE_SERVICE_ACCOUNT=str(folder/'google.json'))
    with zipfile.ZipFile(io.BytesIO(passes.apple(ticket))) as z:
        assert json.loads(z.read('pass.json'))['barcodes'][0]['message']==ticket['code']
        (folder/'manifest').write_bytes(z.read('manifest.json'))
        run('cms','-verify','-binary','-inform','DER','-content','manifest','-CAfile','ca.pem',
            data=z.read('signature'))
    link=json.loads(passes.google(ticket))['link']
    msg,sig=link.rsplit('/',1)[1].rsplit('.',1)
    key=serialization.load_pem_private_key((folder/'demo.key').read_bytes(),password=None)
    key.public_key().verify(base64.urlsafe_b64decode(sig+'=='),msg.encode(),padding.PKCS1v15(),hashes.SHA256())
    for status in ['used','cancelled','active']:
        data=passes.encode({'id':ticket['id'],'provider':'apple'})
        req={'REQUEST_METHOD':'POST','HTTP_ORIGIN':'https://jetona.ru','HTTP_AUTHORIZATION':'Bearer test',
             'CONTENT_LENGTH':str(len(data)),'wsgi.input':io.BytesIO(data)}
        result=[]
        with patch.object(passes,'urlopen',return_value=io.BytesIO(passes.encode([{**ticket,'status':status}]))):
            passes.application(req,lambda code,headers:result.append(code))
        assert result==(['200 OK'] if status=='active' else ['404 Not Found'])
print('PASS local Apple CMS, Google JWT and inactive ticket checks')
