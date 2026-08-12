import json
import urllib.parse
import urllib.request

titles = [
    'Thali',
    'Momo_(food)',
    'Jiaozi',
    'Dim_sum',
    'Masala_dosa',
    'Dosa_(food)',
    'Soya_chaap',
    'Paneer_tikka',
    'Chow_mein',
    'Biryani',
    'Spring_roll',
    'Chilli_paneer',
    'Paneer_butter_masala',
    'Manchurian_(dish)',
    'Naan',
    'Pizza',
    'Veggie_burger',
]

for t in titles:
    url = f'https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(t)}'
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    print('\nTITLE', t)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.loads(r.read().decode('utf-8'))
        print('type=', data.get('type'), 'title=', data.get('title'))
        print('thumb=', (data.get('thumbnail') or {}).get('source'))
        print('orig=', (data.get('originalimage') or {}).get('source'))
    except Exception as e:
        print('ERROR', e)
