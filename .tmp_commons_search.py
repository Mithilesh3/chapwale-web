import json
import urllib.parse
import urllib.request

queries = [
    'thali indian food',
    'soya chaap',
    'momos food',
    'paneer tikka skewer',
    'chilli paneer',
    'manchurian dish',
    'paneer butter masala curry',
    'hakka noodles',
    'biryani rice',
    'masala dosa',
    'margherita pizza',
    'spring roll fried',
    'veg burger sandwich',
    'naan tea'
]

base = 'https://commons.wikimedia.org/w/api.php'

for q in queries:
    params = {
        'action': 'query',
        'format': 'json',
        'generator': 'search',
        'gsrsearch': q,
        'gsrnamespace': 6,
        'gsrlimit': 8,
        'prop': 'imageinfo',
        'iiprop': 'url|mime',
    }
    url = base + '?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    print('\nQUERY:', q)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.loads(r.read().decode('utf-8'))
        pages = list((data.get('query') or {}).get('pages', {}).values())
        for p in pages[:6]:
            title = p.get('title')
            ii = (p.get('imageinfo') or [{}])[0]
            print('-', title, '=>', ii.get('url'))
    except Exception as e:
        print('ERROR', e)
