"""Merge the REAL product list (assets/real-products-2026-09.json: 732 items, real prices, stock, images; from the old
GitHub shop) into src/data/catalog.json (373 items from the Talabat Excel, Arabic names, demo prices).
Match by barcode: real price/stock win. New items get a category from the same keyword rules as excel_to_demo.py.
Catalogue items with no real price are hidden (active=false, tag 'demo-price') so customers never see a made-up price.
Usage: python tools/merge_real_products.py"""
import json, re, hashlib
src = open('tools/excel_to_demo.py', encoding='utf-8').read()
exec(src[src.index('CATS = ['):src.index('wb = openpyxl')])  # CATS, ORDER, classify, h, slug (no side effects)

cat = json.load(open('src/data/catalog.json', encoding='utf-8'))
real = json.load(open('assets/real-products-2026-09.json', encoding='utf-8'))['products']
by_bc = {p['barcode']: p for p in cat['products'] if p.get('barcode')}
catinfo = {c[0]: c for c in CATS}
num = lambda v: float(v) if isinstance(v, (int, float)) or (isinstance(v, str) and re.match(r'^\d+(\.\d+)?$', v)) else 0.0
stats = {'updated': 0, 'added': 0, 'hidden_demo': 0}
seen_real = set()
for r in real:
    sku = str(r.get('sku') or '').strip(); price = num(r.get('price')); was = num(r.get('was'))
    if not sku or sku in seen_real: continue
    seen_real.add(sku)
    p = by_bc.get(sku)
    old = was if was > price else None
    if p:
        if p['variants']:  # sold by weight: real price is per kg
            p['variants'] = [{**v, 'price': round(price * v['uq'], 2)} for v in p['variants']]
            p['price'] = p['variants'][0]['price']
        else: p['price'] = price
        p['oldPrice'] = round(old * (p['price'] / price), 2) if old and price else None
        p['stock'] = int(num(r.get('stock'))); p['demoPrice'] = False
        if not p['image'] and r.get('img'): p['image'] = r['img']
        p['active'] = bool(p['active'] or r.get('visible')) and price > 0
        stats['updated'] += 1
    else:
        name = str(r['name']).strip(); c = classify(name.lower(), '')
        s = slug(name) + '-' + sku[-6:]
        cat['products'].append({'id': 'r' + sku, 'slug': s, 'code': sku, 'barcode': sku, 'name': {'en': name, 'ar': ''},
            'desc': {'en': '', 'ar': ''}, 'cat': c, 'brand': '', 'price': price, 'oldPrice': old, 'demoPrice': False,
            'stock': int(num(r.get('stock'))), 'emoji': catinfo[c][3], 'color': catinfo[c][4], 'image': r.get('img') or '',
            'popular': h(s + 'p', 60), 'sold': 0, 'age18': False, 'active': bool(r.get('visible')) and price > 0, 'featured': False,
            'tags': ['needs-arabic-name', 'source:' + str(r.get('cat') or '')], 'createdAt': 1764000000000 - h(s, 60) * 86400000,
            'size': str(r.get('weight') or ''), 'unit': {'en': 'pc', 'ar': 'حبة'}, 'uq': 1, 'variants': []})
        stats['added'] += 1
for p in cat['products']:
    if p.get('demoPrice') and p['active']:
        p['active'] = False; p['tags'] = list(set((p.get('tags') or []) + ['demo-price'])); stats['hidden_demo'] += 1
# unique slugs
seen = set()
for p in cat['products']:
    while p['slug'] in seen: p['slug'] += '-x'
    seen.add(p['slug'])
open('src/data/catalog.json', 'w', encoding='utf-8').write(json.dumps(cat, ensure_ascii=False))
ps = cat['products']
print(stats, '| total', len(ps), '| active', sum(p['active'] for p in ps), '| active with photo', sum(1 for p in ps if p['active'] and p['image']),
      '| active needing Arabic name', sum(1 for p in ps if p['active'] and not p['name']['ar']))
