import json
import urllib.parse
import urllib.request

queries = [
    'Indian thali',
    'Soya chaap',
    'Momos',
    'Paneer tikka',
    'Chilli paneer',
    'Manchurian (dish)',
    'Paneer butter masala',
    'Noodles',
    'Biryani',
    'Dosa',
    'Pizza',
    'Spring roll',
    'Veggie burger',
    'Naan'
]

for q in queries:
    title = urllib.parse.quote(q.replace(' ', '_'))
    url = f'https://en.wikipedia.org/api/rest_v1/page/summary/{title}'
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.loads(r.read().decode('utf-8'))
        img = data.get('originalimage', {}).get('source') or data.get('thumbnail', {}).get('source')
        print(f'{q} -> {img}')
    except Exception as e:
        print(f'{q} -> ERROR: {e}')
