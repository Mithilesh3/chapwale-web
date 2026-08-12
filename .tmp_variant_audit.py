import json, urllib.request, urllib.parse
project='chaapwale-prod'

def decode(v):
    if not isinstance(v, dict): return None
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v:
        try:return int(v['integerValue'])
        except:return None
    if 'doubleValue' in v:
        try:return float(v['doubleValue'])
        except:return None
    if 'booleanValue' in v:return bool(v['booleanValue'])
    if 'arrayValue' in v:
        vals=((v.get('arrayValue') or {}).get('values') or [])
        return [decode(x) for x in vals]
    if 'mapValue' in v:
        f=((v.get('mapValue') or {}).get('fields') or {})
        return {k:decode(val) for k,val in f.items()}
    if 'nullValue' in v:return None
    return None

def fetch(name):
    url=f'https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/{name}?pageSize=500'
    req=urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        payload=json.loads(r.read().decode('utf-8'))
    return payload.get('documents',[])

docs=fetch('menuItems')
if not docs:
    docs=fetch('menu')

rows=[]
for d in docs:
    f={k:decode(v) for k,v in (d.get('fields') or {}).items()}
    hidden=bool(f.get('isHidden') or f.get('hidden'))
    active=f.get('active') if isinstance(f.get('active'), bool) else True
    deleted=bool(f.get('isDeleted') or f.get('deleted') or f.get('deletedAt') or hidden or (active is False))
    if deleted:
        continue
    variants=f.get('variants') if isinstance(f.get('variants'), list) else []
    rows.append({
        'name':f.get('name',''),
        'categoryId':f.get('categoryId',''),
        'price':f.get('price'),
        'singlePrice':f.get('singlePrice'),
        'halfPrice':f.get('halfPrice'),
        'fullPrice':f.get('fullPrice'),
        'pricingModel':f.get('pricingModel'),
        'variants':variants,
    })

with_variants=[r for r in rows if r['variants'] or (r['halfPrice'] and r['fullPrice']) or r['pricingModel']=='half_full']
print('total_items=',len(rows))
print('items_with_variant_signals=',len(with_variants))
for r in with_variants[:20]:
    print('\n',r['name'])
    print(' categoryId=',r['categoryId'])
    print(' pricingModel=',r['pricingModel'],' price=',r['price'],' single=',r['singlePrice'],' half=',r['halfPrice'],' full=',r['fullPrice'])
    if r['variants']:
        print(' variants=',r['variants'])
