"""Discuss fictional game content through the user-authorized provider.

The credential exists only in the parent process environment. Responses and
prompts are reviewable project artifacts; credentials are never saved.
"""
import argparse
import http.client
import json
import os
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('request', type=Path)
parser.add_argument('response', type=Path)
parser.add_argument('--provider', choices=['commandcode', 'cline'], default='commandcode')
args = parser.parse_args()
host, prefix, credential = {'commandcode': ('api.commandcode.ai', '/provider/v1', 'COMMANDCODE_API_KEY'), 'cline': ('api.cline.bot', '/api/v1', 'CLINE_API_KEY')}[args.provider]
key = os.environ.get(credential)
if not key:
    raise SystemExit('Missing process credential; no request sent.')
payload = json.loads(args.request.read_text(encoding='utf-8-sig'))
connection = http.client.HTTPSConnection(host, timeout=120)
connection.request('POST', prefix + '/chat/completions',
                   body=json.dumps(payload, ensure_ascii=False).encode(),
                   headers={'Authorization': 'Bearer ' + key,
                            'Content-Type': 'application/json'})
response = connection.getresponse()
raw = response.read().decode('utf-8').replace(key, '[REDACTED]')
connection.close()
if response.status != 200:
    print(json.dumps({'status': response.status, 'error': raw[:600]}, ensure_ascii=False))
    raise SystemExit(1)
data = json.loads(raw)
args.response.parent.mkdir(parents=True, exist_ok=True)
args.response.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'status': response.status, 'model': data.get('model'),
                  'usage': data.get('usage'), 'saved': str(args.response)}, ensure_ascii=False))
