(() => {
'use strict';
const q = id => document.getElementById(id);
const root = q('kai-catalog');
if (!root) return;
const node = (tag, value, cls) => {
  const el = document.createElement(tag);
  if(value != null) el.textContent = value;
  if(cls) el.className = cls;
  return el;
};
let spots = [], limit = 10;
const readyHome = () => typeof HOME !== 'undefined' && HOME &&
  Number.isFinite(HOME.lat) && Math.abs(HOME.lat) < 90 &&
  Number.isFinite(HOME.lng) && Math.abs(HOME.lng) <= 180;
const formatDistance = km => km < 1 ? Math.round(km * 1000) + ' m' :
  new Intl.NumberFormat('ja-JP', {maximumFractionDigits: km < 10 ? 1 : 0}).format(km) + ' km';
function readDay() {
  if (typeof HERO_LAST === 'undefined' || !Array.isArray(HERO_LAST?.r0)) return null;
  const h = HERO_LAST, result = new Map();
  // Use the same eight sectors, correction and ratings as the existing 今日の一言.
  for (const dir of DIRS) {
    const match = h.r0.flatMap(row => {
      if (row.fugu || !row.rate?.[dir.p] || row.start + 2 * HOUR_MS <= h.nowW) return [];
      const lv = levelOf(row.rate[dir.p]);
      return lv === 'great' || lv === 'good' ? [{lv, label: row.label}] : [];
    });
    result.set(dir.n, match);
  }
  return result;
}
function rank(a) {
  if (!readyHome()) return {a};
  const dest = {lat:a[2], lng:a[3]}, km = distKm(HOME,dest);
  const dir = km < 0.05 ? null : DIRS[Math.round(bearing(HOME,dest)/45)%8].n;
  return {a, km, dir};
}
function draw() {
  const home = !!readyHome(), day = readDay();
  q('kai-home-state').textContent = home ? '自宅を登録済み • 近い順に表示' : '自宅を登録すると方角と距離が表示されます';
  q('kai-fortune-only').disabled = !home || !day;
  q('kai-fortune-help').textContent = !home ? '自宅を登録すると、吉方位で絞れます。' : !day ? '今日の吉方位を読み込めないため、方角と距離のみ表示中です。' : '「今日の一言」と同じ地域・時刻基準の、これからの吉・大吉を表示します。';
  if (!spots.length) return;
  const pref = q('kai-pref').value, text = q('kai-search').value.trim().normalize('NFKC');
  const filtered = spots.filter(x => (!pref || x[1]===pref) &&
    (!text || (x[0]+x[1]).normalize('NFKC').includes(text))).map(rank)
    .filter(x => !home || !day || !q('kai-fortune-only').checked || day.get(x.dir)?.length);
  if(home) filtered.sort((a,b) => a.km - b.km);
  q('kai-result-count').textContent = filtered.length ? filtered.length+'件' : '条件に合う神社がありません。';
  q('kai-more').hidden = filtered.length <= limit;
  const els = filtered.slice(0,limit).map(({a,km,dir}) => {
    const li = node('li', null,'kai-result');
    const h = node('div',null,'kai-result-head');
    const detail = node('div');
    detail.append(node('small',a[1]),node('strong',a[0]));
    h.append(detail);
    if (home) h.append(node('span', (dir || '自宅付近')+' · '+formatDistance(km),'kai-result-dir'));
    li.append(h);
    const times = day?.get(dir) || [];
    if(times.length) li.append(node('p',(times[0].lv==='great'?'大吉':'吉')+' '+times[0].label+(times.length>1?' ほか'+(times.length-1)+'枠':''),'kai-result-time'));
    const link = node('a','地理院地図で見る');
    link.href = 'https://maps.gsi.go.jp/#16/'+a[2]+'/'+a[3]+'/&base=std&ls=std&disp=1&vs=c1g1j0h0k0l0u0t0z0r0s0m0f0&d=m';
    link.target='_blank'; link.rel='noopener noreferrer';
    li.append(link);
    return li;
  });
  q('kai-results').replaceChildren(...els);
}
function save(lat,lng) {
  if (!Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lng) || Math.abs(lng)>180) return false;
  const next={lat:+lat.toFixed(4), lng:+lng.toFixed(4), label:'登録した自宅'};
  try {
    localStorage.setItem('qm-home',JSON.stringify(next));
    HOME=next;
  } catch { q('kai-home-message').textContent='このブラウザでは自宅を保存できませんでした。'; return false; }
  q('kai-home-message').textContent='自宅をこのブラウザに登録しました。';
  q('kai-lat').value=''; q('kai-lng').value='';
  if (typeof mapFull === 'function') mapFull();
  draw();
  return true;
}
q('kai-home-form').addEventListener('submit', ev => {
  ev.preventDefault();
  const lat=q('kai-lat'), lng=q('kai-lng');
  if(lat.value.trim() && lng.value.trim()) save(+lat.value,+lng.value);
});
q('kai-home-current').addEventListener('click', () => {
  const b=q('kai-home-current');
  if (!navigator.geolocation) {q('kai-home-message').textContent='現在地を取得できない端末です。緯度・経度を入力してください。';return;}
  b.disabled=true;
  q('kai-home-message').textContent='現在地を確認中です…';
  navigator.geolocation.getCurrentPosition(p=>{
    b.disabled=false;
    if(p.coords.accuracy>1000){q('kai-home-message').textContent='現在地の誤差が大きいため保存していません。緯度・経度で登録できます。';return;}
    save(p.coords.latitude,p.coords.longitude);
  },()=>{
    b.disabled=false;
    q('kai-home-message').textContent='現在地を取得できませんでした。位置情報の許可を確認するか、緯度・経度を入力してください。';
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
});
q('kai-home-clear').addEventListener('click', () => {
  try { localStorage.removeItem('qm-home'); HOME=null; }
  catch {q('kai-home-message').textContent='このブラウザでは削除できませんでした。';return;}
  q('kai-fortune-only').checked=false;
  q('kai-home-message').textContent='自宅の登録を消しました。';
  if (typeof mapFull === 'function') mapFull();
  draw();
});
for (const [id,event] of [['kai-pref','change'],['kai-search','input'],['kai-fortune-only','change']])
  q(id).addEventListener(event,()=>{limit=10;draw();});
q('kai-more').addEventListener('click',()=>{const old=limit;limit+=10;draw();const a=q('kai-results').children[old]?.querySelector('a'); if(a) a.focus();});
window.addEventListener('kai-home-changed',draw);
if(q('hero')) new MutationObserver(draw).observe(q('hero'),{childList:true});
if (typeof HOME !== 'undefined') draw();
fetch('./kaiun-spots-v27.json',{credentials:'same-origin'}).then(r=>{
  if(!r.ok) throw new Error('catalog');
  return r.json();
}).then(items=>{
  if(!Array.isArray(items) || items.length!==100) throw new Error('catalog');
  spots=items;
  const select=q('kai-pref');
  for(const p of new Set(spots.map(x=>x[1]))) { const a=node('option',p); a.value=p; select.append(a); }
  draw();
}).catch(()=>{q('kai-result-count').textContent='神社一覧を読み込めませんでした。ページを開き直してください。';});
})();
