"""Turn the Talabat fix-list Excel into the store's demo catalogue (src/data/catalog.json).
Usage: python tools/excel_to_demo.py assets/Masaarna_Talabat_Fix_List_SHARE.xlsx
The Excel has no prices/stock: demo prices are generated per category and flagged demoPrice=true."""
import sys, re, json, hashlib, openpyxl

CATS = [  # id, en, ar, emoji, colour, keywords: English whole words (stem ok with *), Arabic substrings
 ('fruits','Fruits','فواكه','🍎','#f6d9cf', 'apple* banana* orange* mango* kiwi grape* berry strawberr* pear* peach* plum* fig fig* date dates cherr* lemon* lime* pomegranate pomelo melon watermelon prickly avocado* fruit apricot* guava persimmon kaki nectarine* pineapple mandarin* quince balah مانجو كيوي فراولة كرز أناناس خوخ دراق مشمش برتقال موز تفاح كاكا صبر رمان بطيخ شمام جوافة'),
 ('veg','Vegetables & Herbs','خضروات وأعشاب طازجة','🥬','#dfe9c9', 'tomato* cucumber* potato* onion* garlic carrot* okra eggplant* zucchini kousa marrow lettuce khass cabbage cauliflower beetroot parsley mint coriander molokhia khubaiza mallow spinach purslane baqla vegetable* mushroom* chili chilli chard beans yalanji leek* radish turnip* rocket dill طماطم خيار بطاطا بصل ثوم جزر بامية باذنجان كوسا خس ملفوف زهرة شمندر بقدونس نعناع كزبرة ملوخية خبيزة سبانخ بقلة فطر'),
 ('dairy','Dairy, Labneh & Cheese','الألبان واللبنة والأجبان','🧀','#e3ecf3', 'cheese labneh labnah laban milk yogurt yoghurt butter cream akawi halloumi nabulsi chellal kashkaval feta ghee shanklish jameed جبن جبنة لبنة لبن حليب زبادي زبدة قشطة عكاوي حلوم نابلسي سمنة شنكليش جميد'),
 ('meat','Meat & Ready to Cook','اللحوم والجاهز للطبخ','🍗','#f4d6d2', 'chicken beef meat lamb veal steak* ribeye striploin topside kebab kofta tawook tawooq shawarma fajitas sausage* mortadella luncheon burger* liver kubba kibbeh sambousek barak ozee ouzi دجاج لحم كباب كفتة طاووق شاورما نقانق مرتديلا برجر كبدة كبة سمبوسك'),
 ('mezze','Pickles, Olives & Mezze','مخللات وزيتون ومازة','🫒','#e2e6c9', 'makdous pickle* pickled olive olives hummus mutabal muhammara stuffed vine leaves mezze مكدوس مخلل زيتون حمص متبل محمرة'),
 ('sweets','Sweets, Chocolate & Bakery','الحلويات والشوكولاتة والمخبوزات','🍫','#efdccc', 'baqlawa baklava halva! halawa halawet maamoul cake! biscuit*! cookie*! chocolate*! sweet* jelly candy! fondant gelato jelato marshmallow ice! bread kaak croissant pastry kunafa knafeh barazek truffle* pudding gum petit chocogo bulbul بقلاوة حلاوة معمول كيك بسكويت شوكولاتة حلوى خبز كعك كرواسون كنافة برازق مهلبية'),
 ('snacks','Nuts, Chips & Snacks','المكسرات والشيبس والتسالي','🥜','#ecdcc4', 'pistachio* nut nuts! almond* cashew* peanut* walnut* hazelnut* pecan* kernel* cracker* chips! puffs! cheetos! snack* raisin* mulberr* seeds! فستق مكسرات لوز كاجو فول جوز بندق شيبس تسالي زبيب'),
 ('pantry','Pantry & Cooking','المؤن ومستلزمات الطبخ','🍚','#ede4d3', 'rice lentil* bulgur freekeh flour sugar salt oil! vinegar molasses! tahini tahina paste! sauce! ketchup! mayonnaise! mustard pasta kidney chickpea* honey jam! semolina starch curry magi powder! sesame رز أرز عدس برغل فريكة طحين سكر ملح زيت خل دبس طحينة معجون صلصة كاتشب مايونيز معكرونة عسل مربى سميد'),
 ('spices','Spices & Zaatar','البهارات والزعتر','🌿','#e8e0c4', 'spice* zaatar! zatar sumac! cumin cinnamon cardamom! turmeric seasoning paprika! thyme بهار زعتر سماق كمون قرفة هيل كركم'),
 ('drinks','Drinks, Coffee & Tea','المشروبات والقهوة والشاي','🧃','#dcebe3', 'concentrate! juice! water pepsi cola soda drink! syrup! tamarind jalab jallab coffee! cafe! tea! herbal! zhourat verbena chamomile hibiscus nescafe energy عصير مياه بيبسي مشروب شراب تمر هندي جلاب قهوة شاي زهورات'),
 ('home','Home, Gifts & Care','المنزل والهدايا والعناية','🎁','#e1e4ef', 'cup cups pot jewelry jewellery wooden mosaic handmade gift tray dallah kettle plate glass candle bakhour burner daan brazier press pump mold mould corer rolling straw* loofah toothbrush keepsake tissue كوب ركوة مجوهرات خشب موزاييك يدوي هدية صينية دلة إبريق بخور مبخرة ليفة فرشاة'),
]
ORDER = ['meat','mezze','drinks','dairy','sweets','snacks','spices','pantry','home','fruits','veg']  # tie-break priority
PRICE = {'fruits':(6,22),'veg':(3,14),'dairy':(9,45),'meat':(22,55),'mezze':(14,42),'sweets':(8,45),'snacks':(4,60),'pantry':(5,30),'spices':(6,28),'drinks':(2.5,22),'home':(15,120)}

def emoji_strip(s): return re.sub(r'^[^\w؀-ۿ(]+', '', s or '').strip()
def head(desc): return emoji_strip((desc or '').split(' — ')[0])
def first_emoji(s):
    m = re.match(r'^\s*(\S+?)\s', s or ''); e = m.group(1) if m else ''
    return e if e and not re.match(r'[\w؀-ۿ]', e) else ''
def classify(name_en, name_ar):
    words = re.findall(r'[a-z]+', name_en.lower())
    best, best_score = 'pantry', 0
    for cid in ORDER:
        score = 0
        for k in next(c for c in CATS if c[0] == cid)[5].split():
            if re.match(r'[a-z]', k):
                wt = 6 if k.endswith('!') else 2; k = k.rstrip('!')
                score += wt * sum(1 for w in words if (w.startswith(k[:-1]) if k.endswith('*') else w == k))
            elif k in name_ar: score += 1
        if score > best_score: best, best_score = cid, score
    return best
def h(s, n): return int(hashlib.md5(s.encode()).hexdigest(), 16) % n
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60] or 'item'

wb = openpyxl.load_workbook(sys.argv[1], data_only=True); ws = wb['Items']
prods, seen = [], set()
for r in ws.iter_rows(min_row=4, values_only=True):
    status, item, code, barcode, unit, typ, img, en, ar = r[0], r[4], r[5], r[6], r[7], r[8], r[9], r[11], r[12]
    if not item: continue
    name_en = head(en) or str(item).strip(); name_ar = head(ar) or name_en
    name_en = name_en[0].upper() + name_en[1:]
    cat = classify(f'{item} {name_en}', name_ar)
    u = (unit or 'PCS').strip().lower()
    by_weight = u in ('kg', '1kg', '0.5kg')
    lo, hi = PRICE[cat]; price = round((lo + h(str(code), int((hi - lo) * 4) + 1) / 4) * (1 if not by_weight else 1.4), 2)
    price = round(price * 4) / 4 - 0.05 if price > 5 else round(price, 2)
    active = not str(status).startswith(('Disabled', 'Unknown'))
    s = slug(name_en) + '-' + str(code)
    if s in seen: continue
    seen.add(s)
    p = {'id': 'c' + str(code), 'slug': s, 'code': str(code), 'barcode': str(barcode or ''), 'name': {'en': name_en, 'ar': name_ar},
         'desc': {'en': en or '', 'ar': ar or ''}, 'cat': cat, 'brand': '', 'price': price, 'oldPrice': None, 'demoPrice': True,
         'stock': 0 if h(s, 23) == 0 else 5 + h(s, 60), 'emoji': first_emoji(en) or next(c for c in CATS if c[0] == cat)[3],
         'color': next(c for c in CATS if c[0] == cat)[4], 'image': img or '', 'popular': h(s + 'p', 100), 'sold': h(s + 's', 300),
         'age18': False, 'active': active, 'featured': False, 'tags': [typ or ''], 'createdAt': 1764000000000 - h(s, 90) * 86400000,
         'size': '', 'unit': {'en': 'pc', 'ar': 'حبة'}, 'uq': 1, 'variants': []}
    if by_weight:  # sold by weight: price is per kg, customer picks the amount
        p['unit'] = {'en': 'kg', 'ar': 'كغ'}; p['size'] = '1 kg'
        p['variants'] = [{'id': 'w250', 'label': {'en': '250 g', 'ar': '250 غ'}, 'price': round(price / 4, 2), 'uq': .25},
                         {'id': 'w500', 'label': {'en': '500 g', 'ar': '500 غ'}, 'price': round(price / 2, 2), 'uq': .5},
                         {'id': 'w1000', 'label': {'en': '1 kg', 'ar': '1 كغ'}, 'price': price, 'uq': 1}]
        p['price'] = p['variants'][0]['price']
    if h(s + 'o', 7) == 0 and active: p['oldPrice'] = round(p['price'] * 1.2, 2)
    prods.append(p)

cats = [{'id': c[0], 'name': {'en': c[1], 'ar': c[2]}, 'emoji': c[3], 'color': c[4], 'parent': None, 'sort': i + 1} for i, c in enumerate(CATS)]
open('src/data/catalog.json', 'w', encoding='utf-8').write(json.dumps({'categories': cats, 'products': prods}, ensure_ascii=False))
from collections import Counter
print(len(prods), 'products,', sum(p['active'] for p in prods), 'active,', sum(1 for p in prods if p['image']), 'with image')
print(Counter(p['cat'] for p in prods))
