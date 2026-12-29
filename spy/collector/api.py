import json, urllib.request, urllib.error, time, os
BASE='https://api2.warera.io/trpc/'
_VAULT='/home/sandbox/.vault/warera-api-key-67b149/password'
def _key():
    try:
        k=open(_VAULT).read().strip()
        return k or None
    except Exception:
        return None
KEY=_key()
HDR={'Content-Type':'application/json','User-Agent':'Mozilla/5.0'}
if KEY: HDR['X-API-Key']=KEY
def call(ep, payload=None, timeout=60):
    url=BASE+ep
    data=json.dumps(payload if payload is not None else {}).encode()
    req=urllib.request.Request(url, data=data, headers=HDR)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body=e.read().decode('utf-8','replace')
        raise RuntimeError(f'{e.code} {body}')
def batch(ep, payloads, timeout=90):
    url=BASE+ep+'?batch=1'
    body={str(i):{'json':p} for i,p in enumerate(payloads)}
    data=json.dumps(body).encode()
    req=urllib.request.Request(url, data=data, headers=HDR)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body=e.read().decode('utf-8','replace')
        raise RuntimeError(f'{e.code} {body[:800]}')
