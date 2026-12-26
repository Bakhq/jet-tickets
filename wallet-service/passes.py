"""Private WSGI endpoint behind HTTPS. No payment or service-role credentials."""
import base64
import hashlib
import io
import json
import os
import subprocess
import uuid
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen
from PIL import Image
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

env = os.environ
notice = 'ДЕМО · НЕ ДЛЯ ВХОДА'


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()


def b64(data):
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


def apple(t):
    cert = x509.load_pem_x509_certificate(Path(env['PASS_CERT']).read_bytes())
    # Use developer-issued identifiers, never caller supplied signing parameters.
    uid = cert.subject.get_attributes_for_oid(x509.NameOID.USER_ID)[0].value
    team = cert.subject.get_attributes_for_oid(x509.NameOID.ORGANIZATIONAL_UNIT_NAME)[0].value
    details = [
        {'key': 'day', 'label': 'ДАТА', 'value': t['day']+' '+(t['time'] or '')},
        {'key': 'tier', 'label': 'ТАРИФ', 'value': t['tier']}]
    barcode = {'format': 'PKBarcodeFormatQR', 'message': t['code'],
               'messageEncoding': 'iso-8859-1', 'altText': notice}
    data = dict(formatVersion=1, organizationName='Jetūna', logoText=notice,
                description=notice, serialNumber=t['id'], passTypeIdentifier=uid,
                teamIdentifier=team, backgroundColor='rgb(16, 47, 43)',
                foregroundColor='rgb(255, 255, 255)', labelColor='rgb(20, 207, 190)',
                barcodes=[barcode], eventTicket={
                    'primaryFields': [{'key': 'event', 'value': t['title']}],
                    'secondaryFields': details,
                    'auxiliaryFields': [{'key': 'person', 'value': t['recipient'], 'label': 'БИЛЕТ'}],
                    'backFields': [{'key': 'venue', 'value': t['venue'], 'label': notice}]})
    files = {'pass.json': encode(data)}
    with Image.open(Path(__file__).resolve().parents[1]/'public/pwa/icon-192.png') as image:
        for scale, suffix in [(1, ''), (2, '@2x'), (3, '@3x')]:
            buf = io.BytesIO()
            image.resize((29*scale, 29*scale), Image.Resampling.LANCZOS).save(buf, 'PNG')
            files['icon'+suffix+'.png'] = buf.getvalue()
    files['manifest.json'] = encode({k: hashlib.sha1(v).hexdigest() for k,v in files.items()})
    files['signature'] = subprocess.run([
        'openssl','cms','-sign','-binary','-md','sha256','-outform','DER',
        '-signer',env['PASS_CERT'],'-inkey',env['PASS_KEY'],'-certfile',env['PASS_WWDR'],
        '-passin','env:PASS_PASSWORD'],input=files['manifest.json'],capture_output=True,
        check=True,timeout=5,env={'PATH':os.defpath,'PASS_PASSWORD':env.get('PASS_PASSWORD','')}).stdout
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for name, value in files.items():
            z.writestr(name, value)
    return out.getvalue()


def google(t):
    account = json.loads(Path(env['GOOGLE_SERVICE_ACCOUNT']).read_text())
    class_id = env['GOOGLE_DEMO_CLASS']
    obj = {'id': class_id.split('.')[0]+'.demo_'+t['id'], 'classId': class_id,
           'state': 'ACTIVE', 'ticketHolderName': t['recipient'],
           'ticketNumber': notice, 'barcode': {'type': 'QR_CODE','value': t['code'],'alternateText': notice},
           'textModulesData': [{'header': notice, 'body': t['title']+' · '+t['day']+' · '+t['venue']+' · '+t['tier']}]}
    payload = {'iss':account['client_email'],'aud':'google','typ':'savetowallet',
               'origins':['https://jetona.ru'],'payload':{'eventTicketObjects':[obj]}}
    msg = b64(encode({'alg':'RS256','typ':'JWT'}))+'.'+b64(encode(payload))
    key = serialization.load_pem_private_key(account['private_key'].encode(),password=None)
    sig = key.sign(msg.encode(),padding.PKCS1v15(),hashes.SHA256())
    return encode({'link':'https://pay.google.com/gp/v/save/'+msg+'.'+b64(sig)})


def application(req, start):
    def respond(status, body=b'', mime='application/json'):
        headers = [('Content-Type', mime), ('Cache-Control','private, no-store'),
                   ('X-Content-Type-Options','nosniff')]
        if mime.endswith('pkpass'):
            headers.append(('Content-Disposition','attachment; filename="jetuna-demo.pkpass"'))
        start(status, headers)
        return [body]
    if req['REQUEST_METHOD']!='POST' or req.get('HTTP_ORIGIN')!='https://jetona.ru':
        return respond('403 Forbidden')
    try:
        size = int(req.get('CONTENT_LENGTH') or 0)
        if not 0<size<=512:
            return respond('400 Bad Request')
        body = json.loads(req['wsgi.input'].read(size))
        ticket_id = str(uuid.UUID(body['id']))
        token = req.get('HTTP_AUTHORIZATION','')
        if not token.startswith('Bearer '):
            return respond('401 Unauthorized')
        # RPC validates the user session and returns a code only to the active holder.
        query = Request(env['SUPABASE_URL'].rstrip('/')+'/rest/v1/rpc/demo_wallet',
                        data=encode({'action':'list'}), headers={'Content-Type':'application/json',
                        'apikey':env['SUPABASE_PUBLISHABLE_KEY'],'Authorization':token})
        with urlopen(query,timeout=7) as res:
            tickets = json.load(res)
        t = next((x for x in tickets if x['id']==ticket_id and x['mine'] and
                  x['status']=='active' and x['code']),None)
        if not t:
            return respond('404 Not Found')
        if body['provider']=='apple':
            return respond('200 OK',apple(t),'application/vnd.apple.pkpass')
        if body['provider']=='google':
            return respond('200 OK',google(t))
        return respond('400 Bad Request')
    except Exception:
        return respond('503 Service Unavailable')
