import json
import urllib.request
import urllib.parse
from collections import Counter,defaultdict

project='chaapwale-prod'


def decode(v):
    if not isinstance(v, dict):
        return None
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v:
        try: return int(v['integerValue'])
        except: return None
    if 'doubleValue' in v:
        try: return float(v['doubleValue'])
        except: return None
    if 'booleanValue' in v: return bool(v['booleanValue'])
    if 'nullValue' in v: return None
    if 'arrayValue' in v:
        vals=(v.get('arrayValue') or {}).get('values') or []
        return [decode(x) for x in vals]
    if 'mapValue' in v:
        f=(v.get('mapValue') or {}).get('fields') or {}
        return {k:decode(val) for k,val in f.items()}
    return None


def fetch_collection(name):
    docs=[]
    token=''
    while True:
        params={'pageSize':'500'}
        if token:
            params['pageToken']=token
        q=urllib.parse.urlencode(params)
        url=f'https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/{name}?{q}'
        req=urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            payload=json.loads(r.read().decode('utf-8'))
        docs.extend(payload.get('documents',[]))
        token=payload.get('nextPageToken','')
        if not token:
            break
    return docs

menu_items=fetch_collection('menuItems')
menu=fetch_collection('menu')
cats=fetch_collection('menuCategories')


def map_item(doc):
    f={k:decode(v) for k,v in (doc.get('fields') or {}).items()}
    hidden=bool(f.get('isHidden') or f.get('hidden'))
    active=f.get('active') if isinstance(f.get('active'), bool) else True
    deleted=bool(f.get('isDeleted') or f.get('deleted') or f.get('deletedAt') or hidden or (active is False))
    if deleted:
        return None
    return {
        'id': doc['name'].split('/')[-1],
        'name': f.get('name') or '',
        'category': (f.get('category') or '').strip(),
        'categoryId': (f.get('categoryId') or '').strip(),
    }

mapped_items=[x for x in (map_item(d) for d in menu_items) if x]
mapped_menu=[x for x in (map_item(d) for d in menu) if x]
preferred=mapped_items if len(mapped_items)>0 else mapped_menu

cat_records=[]
for d in cats:
    f={k:decode(v) for k,v in (d.get('fields') or {}).items()}
    name=(f.get('name') or '').strip()
    if not name: continue
    cat_records.append({'id': d['name'].split('/')[-1], 'name': name, 'slug': (f.get('slug') or '').strip()})

print('preferred_count=',len(preferred))
print('categories_count=',len(cat_records))
print('\nCategory docs:')
for c in sorted(cat_records, key=lambda z:z['name'].lower()):
    print(f"- id={c['id']} | name={c['name']} | slug={c['slug']}")

print('\nItem category raw values (category field):')
cc=Counter([x['category'] for x in preferred])
for k,v in sorted(cc.items(), key=lambda kv:(-kv[1], kv[0].lower())):
    print(f'- {k!r}: {v}')

print('\nItem categoryId raw values:')
cid=Counter([x['categoryId'] for x in preferred])
for k,v in sorted(cid.items(), key=lambda kv:(-kv[1], kv[0].lower())):
    print(f'- {k!r}: {v}')

# resolution simulation from current logic
name_to_id={c['name'].lower():c['id'] for c in cat_records}
slug_to_id={c['slug'].lower():c['id'] for c in cat_records if c['slug']}
id_set={c['id'] for c in cat_records}

resolved=defaultdict(int)
unresolved=[]
for it in preferred:
    rid=''
    rcid=it['categoryId']
    rcn=it['category']
    if rcid:
        if rcid in id_set:
            rid=rcid
        else:
            rid=slug_to_id.get(rcid.lower(),'')
    if not rid and rcn:
        rid=name_to_id.get(rcn.lower(),'')
    if rid:
        resolved[rid]+=1
    else:
        unresolved.append(it)

print('\nResolved counts by category id:')
for c in cat_records:
    print(f"- {c['name']}: {resolved.get(c['id'],0)}")
print('unresolved_items=',len(unresolved))
if unresolved:
    print('sample_unresolved=', unresolved[:5])
