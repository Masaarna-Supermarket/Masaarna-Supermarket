exec(open('/tmp/aud.py').read())
import openpyxl
R=[]
def t(c,m): R.append(bool(c)); print(('ok  ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=p.chromium.launch();a=login(b);T=a.get_by_test_id
    def go(x,w=900): a.evaluate(f"location.hash='{x}'");a.wait_for_timeout(w)
    def dl(click):
        with a.expect_download() as d: click()
        f='/tmp/aud/'+d.value.suggested_filename;d.value.save_as(f);return d.value.suggested_filename,f
    rows=lambda f:[r for r in openpyxl.load_workbook(f).worksheets[0].iter_rows(values_only=True)]
    # products
    go('products');t(T('xl-shown-export').inner_text().endswith('(466)'),'all products count')
    T('pf-nophoto').click();n,f=dl(lambda:T('xl-shown-export').click());r=rows(f);t(len(r)==14 and 'nophoto' in n,f'filter No photo exports 13 {n} {len(r)}')
    T('p-clear').click();T('pf-more').click();T('pf-c-dairy').click();T('pf-c-sweets').click();T('pf-smin').fill('1');T('pf-smax').fill('3');a.wait_for_timeout(200)
    c=int(T('p-count').inner_text().split()[0]);a.screenshot(path='/tmp/aud/p1.png')
    n,f=dl(lambda:(T('xl-shown-menu').click(),T('xl-shown-price').click()));r=rows(f);t(len(r)==c+1 and {x[3] for x in r[1:]}=={'Dairy and cheese','Sweets and bakery'} and all(1<=x[9]<=3 for x in r[1:]),f'2 categories + stock 1-3: {c} rows, price list {n}')
    n,f=dl(lambda:(T('xl-shown-menu').click(),T('xl-shown-csvfile').click()));t(open(f,encoding='utf-8').read().startswith('\ufeff') and n.endswith('.csv'),'csv opens in Arabic Excel '+n)
    n,f=dl(lambda:(T('xl-shown-menu').click(),T('xl-shown-talabat').click()));t(n=='1118657.csv','talabat name '+n)
    go('orders');go('products');t(int(T('p-count').inner_text().split()[0])==c and T('p-chips').locator('button').count()==3,'filters kept when coming back')
    a.locator('[data-testid=prow] input[type=checkbox]').nth(0).check();a.locator('[data-testid=prow] input[type=checkbox]').nth(1).check();a.wait_for_timeout(200);a.screenshot(path='/tmp/aud/p2.png');n,f=dl(lambda:T('xl-sel-export').click());t(len(rows(f))==3,'selected only')
    # upload of an exported list only changes those
    T('p-chips').locator('button').first.click();a.wait_for_timeout(100);t(T('p-chips').locator('button').count()==2,'chip removes one filter')
    # orders
    go('orders');T('of-st-done').click();a.wait_for_timeout(200);n,f=dl(lambda:T('xl-orders-export').click());r=rows(f);i=r[0].index('status');t(len(r)==5 and {x[i] for x in r[1:]}=={'done'} and 'phenix_invoice' in r[0] and 'done' in n,'orders by status '+n)
    n,f=dl(lambda:T('xl-items-export').click());r=rows(f);t(r[0][7]=='product' and len(r)>5,'order items '+str(len(r)));a.screenshot(path='/tmp/aud/o1.png')
    go('customers');T('cu-q').fill('fat');a.wait_for_timeout(200);n,f=dl(lambda:T('xl-customers-export').click());t(len(rows(f))==T('xl-customers-export').inner_text().count('(') +int(T('xl-customers-export').inner_text().split('(')[1][:-1]),'customers search export');a.screenshot(path='/tmp/aud/c1.png')
    go('log');dl(lambda:T('xl-log-export').click())
    # studio
    T('design-link').click();a.wait_for_timeout(2500);f=a.frame_locator('[data-testid=pv-frame]')
    bars=f.locator('.edb');t(bars.count()>=10,'strips '+str(bars.count()))
    cover=f.locator('body').evaluate("()=>{const bad=[];document.querySelectorAll('.edb').forEach(b=>{const r=b.getBoundingClientRect();document.querySelectorAll('#main>[data-blk]').forEach(k=>{const q=k.getBoundingClientRect();if(q.height&&r.top<q.bottom-1&&r.bottom>q.top+1)bad.push(b.dataset.for+'/'+k.dataset.blk)})});return bad}");t(not cover,'strips cover no block '+str(cover))
    o=lambda:f.locator('body').evaluate("()=>[...document.querySelectorAll('#main>[data-blk]')].filter(n=>n.offsetHeight).map(n=>n.dataset.blk)")
    o1=o();f.locator('.edb[data-for=facts] [data-act=down]').click();a.wait_for_timeout(900);o2=o();t(o1!=o2 and sorted(o1)==sorted(o2) and bars.first.get_attribute('data-for')==o2[0],'move in preview')
    f.locator(f'.edb[data-for={o2[3]}] [data-act=hide]').click();a.wait_for_timeout(900);t(o2[3] not in o(),'hide in preview')
    T('hp-back').click();a.wait_for_timeout(700);t(o()==o2,'undo one step');T('hp-back').click();a.wait_for_timeout(700);t(o()==o1,'undo two');T('hp-again').click();a.wait_for_timeout(700);t(o()==o2,'redo')
    T('pv-bars').click();a.wait_for_timeout(500);t(not f.locator('.edb').first.is_visible(),'clean view');T('pv-bars').click()
    f.locator('.slide').first.click();a.wait_for_timeout(700);t(a.locator('[data-testid=sl-title-en]').is_visible(),'press a banner opens it')
    a.screenshot(path='/tmp/aud/d5.png')
    T('hp-look').click();T('pv-page').select_option('shop');a.wait_for_timeout(2500);T('look-sea').click();a.wait_for_timeout(900);t(f.locator('.fbt').is_visible() and f.locator('body').evaluate("()=>getComputedStyle(document.documentElement).getPropertyValue('--olive').trim()")=='#1F5673','colours on the shop page');a.screenshot(path='/tmp/aud/d4.png')
    T('look-main').evaluate("e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'#ffee88');e.dispatchEvent(new Event('input',{bubbles:true}))}");a.wait_for_timeout(300);t('darker' in T('hp-state').inner_text(),'unreadable colour refused');T('look-sea').click();a.wait_for_timeout(500);T('look-r-none').click()
    T('hp-save').click();a.wait_for_timeout(1500);t(DB['settings'][0]['data']['home'].get('theme',{}).get('main')=='#1F5673' and 'Everything' in T('hp-state').inner_text(),'saved');T('st-exit').click();a.wait_for_timeout(2500);t(T('go-full').is_visible(),'back to admin')
    # customer
    c2=b.new_context(viewport={'width':390,'height':844},service_workers='block');c2.route(re.compile(r'^https?://(?!localhost)'),lambda r:r.abort());c2.route('**/ekvoiwdrfomvlvljowdr.supabase.co/**',api);s=c2.new_page();er=[];s.on('pageerror',lambda e:er.append(str(e)))
    pin=DB['products'][50]['id'];DB['settings'][0]['data'].update(collections={'popular':{'pins':[pin]},'new':{'pins':[DB['products'][60]['id'],DB['products'][61]['id']]}},pages={'returns':{'ar':'# مدة الإرجاع\nخلال يومين <b>','en':''}})
    DB['products'][50]['data']['stock']=5;[DB['products'][k]['data'].update(stock=5,createdAt=0) for k in(60,61)]
    s.goto('http://localhost:8099/shop');s.wait_for_timeout(1500);t(s.locator('[data-list] .card').first.get_attribute('data-id')==pin,'pinned product first in the shop');t(s.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--olive').trim()")=='#1F5673','customer sees the colours')
    s.locator('[data-fopen]').click();s.locator('[data-onsale]').check();s.locator('[data-max]').fill('20');s.wait_for_timeout(200);t(s.locator('[data-fn]').inner_text()=='2' and 'max=20' in s.url and s.locator('[data-list] .card').count()>0,'shop filters');s.screenshot(path='/tmp/aud/s1.png');s.reload();s.wait_for_timeout(1200);t(s.locator('[data-max]').input_value()=='20' and s.locator('[data-fpanel]').is_visible(),'filters in the link');s.locator('[data-fclear]').click();t(s.locator('[data-fn]').is_hidden(),'cleared')
    s.goto('http://localhost:8099/');s.wait_for_timeout(1500);print(s.evaluate("[...document.querySelectorAll('#main>[data-blk]')].map(n=>n.dataset.blk).join()"),er);t(s.locator('[data-blk=fresh]').count() and s.locator('[data-blk=fresh] .card').first.get_attribute('data-id')==DB['products'][60]['id'],'pinned first in New arrivals');t(s.locator('[data-fp=returns]').is_visible() and not s.locator('[data-fp=terms]').is_visible(),'footer link only when written')
    s.goto('http://localhost:8099/returns');s.wait_for_timeout(1200);t(s.locator('[data-own] h2').inner_text()=='مدة الإرجاع' and '<b>' in s.locator('[data-own] p').inner_text(),'own returns text');t(s.locator('.edb').count()==0,'no edit buttons for customers')
    t(not er and not a.errs,str(er+a.errs))
for s in S:s.kill()
print(sum(R),'of',len(R))
