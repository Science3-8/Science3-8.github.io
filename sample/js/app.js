const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let all=[],loved=new Set,unit='月',tab='アーティスト',limit=20;
const day=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
async function salvage(file){
 const u=new Uint8Array(await file.arrayBuffer()),v=new DataView(u.buffer),out=[];let p=0;
 while(p+30<=u.length&&v.getUint32(p,true)===0x04034b50){
  const flag=v.getUint16(p+6,true),method=v.getUint16(p+8,true),nl=v.getUint16(p+26,true),start=p+30+nl+v.getUint16(p+28,true),name=new TextDecoder().decode(u.subarray(p+30,p+30+nl));
  let end=start+v.getUint32(p+18,true);
  if(flag&8){end=start;while(end+4<=u.length&&!(u[end]===80&&u[end+1]===75&&((u[end+2]===3&&u[end+3]===4)||(u[end+2]===7&&u[end+3]===8))))end++;if(end+4>u.length)end=u.length}
  const raw=u.subarray(start,Math.min(end,u.length)),chunks=[];let whole=end<=u.length;
  if(method===8){const ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter(),r=ds.readable.getReader();w.write(raw).catch(()=>{});w.close().catch(()=>{});
   try{for(;;){const{done,value}=await r.read();if(done)break;chunks.push(value)}}catch{whole=false}}else chunks.push(raw);
  let text=await new Blob(chunks).text();if(!whole)text=text.slice(0,text.lastIndexOf('\n')+1);
  if(name!=='user.json'||whole)out.push({name,dir:name.endsWith('/'),async:async()=>text});
  p=end;if(flag&8)p+=v.getUint32(p,true)===0x08074b50?16:0}
 return out}
function rec(o){
 const m=o.track_metadata,x=m.mbid_mapping,d=new Date(o.listened_at*1000);
     return{rel:x?.release_mbid||'',cover:x?.caa_id&&x.caa_release_mbid?`https://coverartarchive.org/release/${encodeURIComponent(x.caa_release_mbid)}/${encodeURIComponent(x.caa_id)}-250.jpg`:'',d,day:day(d),t:m.track_name,a:m.artist_name,al:m.release_name||'',as:x?.artists?.length?x.artists.map(v=>v.artist_credit_name):[m.artist_name],ids:[x?.recording_mbid,o.recording_msid]};
}
let owner='';
function setData(out,likes,user){all=out.sort((a,b)=>a.d-b.d);loved=likes;owner=user;if(user)$('user').value=user;$('from').value=all[0].day;$('to').value=all.at(-1).day;$('app').hidden=false;apply();draw();initCompare();loaded()}
function db(mode,f){return new Promise((ok,ng)=>{const o=indexedDB.open('lb-analyzer',1);o.onupgradeneeded=()=>o.result.createObjectStore('s');o.onerror=ng;o.onsuccess=()=>{const t=o.result.transaction('s',mode),q=f(t.objectStore('s'));t.oncomplete=()=>{o.result.close();ok(q.result)};t.onerror=t.onabort=ng}})}
async function keep(){try{await db('readwrite',s=>s.put({all,loved:[...loved],owner},'data'));$('store').textContent='このブラウザに保存しました。次回はZipを選ばずに開けます。'}catch{$('store').textContent='ブラウザへの保存はできませんでした。'}}
async function restore(){try{const v=await db('readonly',s=>s.get('data'));if(v?.all?.length&&!all.length){setData(v.all,new Set(v.loved),v.owner);$('msg').textContent=`保存していた ${all.length.toLocaleString()} 件を開きました。`}}catch{}}
async function fetchNew(){
 if(window.claude?.use){$('store').textContent='直接取得は、ダウンロード版かGitHub Pages版で使えます。';return}
 const user=$('user').value.trim();if(!user)return;const same=!owner||owner.toLowerCase()===user.toLowerCase(),base=same?all:[],stop=base.length&&!$('whole').checked?+base.at(-1).d/1000-86400:0;
 const got=[];let max=0,tries=0;$('get').disabled=true;
 try{for(;;){const r=await fetch(`https://api.listenbrainz.org/1/user/${encodeURIComponent(user)}/listens?count=100`+(max?'&max_ts='+max:''));
   if(r.status===429&&++tries<6){await new Promise(f=>setTimeout(f,(+r.headers.get('X-RateLimit-Reset-In')||10)*1000));continue}
   if(!r.ok)throw Error(r.status===404?'ユーザーが見つかりません':'HTTP '+r.status);tries=0;
   const L=(await r.json()).payload.listens;if(!L.length)break;got.push(...L.map(rec));max=L.at(-1).listened_at;$('store').textContent=`取得中… ${got.length.toLocaleString()} 件`;
   if(max<=stop)break;await new Promise(f=>setTimeout(f,400))}
  const m=new Map(base.map(x=>[+x.d+'|'+x.ids[1],x])),before=m.size;for(const x of got)m.set(+x.d+'|'+x.ids[1],x);
  if(!m.size)throw Error('記録がありません');setData([...m.values()],same?loved:new Set,user);$('msg').textContent=`${(m.size-before).toLocaleString()} 件を追加しました。`;await keep()
 }catch(e){$('store').textContent='取得できませんでした（'+e.message+'）。保存済みの記録は変わりません。'}
 $('get').disabled=false}
function miles(){const by=[...all],n=by.length,G=[];for(let i=1000;i<=n;i+=1000)G.push([`通算${i.toLocaleString()}回`,by[i-1].day,'']);
 const T=count(data,keyT);for(const x of T)for(let i=100;i<=x.n;i+=100)G.push([`「${x.name}」${i}回`,x.rows[i-1].day,'']);
 const near=T.filter(x=>x.n>=50).sort((a,b)=>(100-a.n%100)-(100-b.n%100)).slice(0,3);
 $('next').textContent=`次の節目: 通算${(Math.floor(n/1000+1)*1000).toLocaleString()}回まであと${1000-n%1000}回。`+near.map(x=>`「${x.name}」${Math.floor(x.n/100+1)*100}回まであと${100-x.n%100}回。`).join('');
 $('miles').innerHTML=G.sort((a,b)=>b[1].localeCompare(a[1])).slice(0,20).map(([a,d])=>`<li><span>${esc(a)}</span><b>${d}</b></li>`).join('')||'<li>まだありません</li>'}
const finder=q=>`<p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener">YouTubeで検索</a>　<a href="https://open.spotify.com/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">Spotifyで検索</a></p>`;
async function load(files){
 if(!files.length)return;$('msg').textContent='読み込み中…';
 try{
  const out=[],likes=new Set,seen=new Set,users=new Set,entries=[];let bad=0,dup=0;const cut=[];
  for(const f of files){try{entries.push(...Object.values((await JSZip.loadAsync(f)).files))}catch(err){const got=await salvage(f);if(!got.length)throw err;entries.push(...got);cut.push(f.name)}}
  for(const e of entries){
   if(e.dir)continue;const n=e.name;
   if(n.endsWith('user.json'))users.add(JSON.parse(await e.async('string')).username);
   const isL=/listens\/.*\.jsonl$/.test(n),isF=n.endsWith('feedback.jsonl');
   if(!isL&&!isF)continue;
   for(const line of (await e.async('string')).split('\n')){
    if(!line.trim())continue;
    try{const o=JSON.parse(line);
     if(isF){if(o.score===1)likes.add(o.recording_mbid||o.recording_msid);continue}
     const id=o.listened_at+'|'+o.recording_msid;if(seen.has(id)){dup++;continue}seen.add(id);
     out.push(rec(o));
    }catch{bad++}
   }
  }
  if(!out.length)throw Error('listensフォルダーに再生記録が見つかりません');
  const msg=`${[...users].join('、')} の再生記録 ${out.length.toLocaleString()} 件を読み込みました。`+(dup?`重複 ${dup} 件は除きました。`:'')+(cut.length?`注意: ${cut.join('、')} はファイルが途中で切れているため、読めた部分だけを表示しています。ListenBrainzからもう一度ダウンロードしてください。`:'')+(bad?`読めない行が ${bad} 件ありました。`:'');
  setData(out,likes,[...users][0]||'');$('msg').textContent=msg;await keep();
 }catch(e){$('msg').textContent='読み込めませんでした。ListenBrainzのエクスポートZipを選んでください（'+e.message+'）'}
}
function count(rows,keys){const m=new Map;for(const r of rows)for(const [k,name,sub,l] of keys(r)){let v=m.get(k);if(!v)m.set(k,v={k,name,sub,n:0,l,rows:[]});v.n++;v.rows.push(r);v.l||=l}return[...m.values()].sort((a,b)=>b.n-a.n)}
const low=s=>String(s).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
let rules=[],data=[],view='概要',cur={L:[],all:{}};try{rules=JSON.parse(localStorage.getItem('rules'))||[]}catch{}
function apply(){const map=k=>new Map(rules.filter(x=>x[0]===k).map(x=>[low(x[1]),x[2]])),A=map('a'),T=map('t'),fa=n=>A.get(low(n))||n;
 data=all.map(r=>({...r,a:fa(r.a),as:r.as.map(fa),t:T.get(low(r.t))||r.t}));
 $('names').innerHTML=[...new Set(data.flatMap(r=>[...r.as,r.a,r.t]))].map(n=>`<option value="${esc(n)}">`).join('');
 $('rules').innerHTML=rules.map((x,i)=>`<li><span>${esc(x[1])} を ${esc(x[2])} に統合</span><button data-del="${i}">解除</button></li>`).join('')}
function saveRules(){try{localStorage.setItem('rules',JSON.stringify(rules))}catch{}apply();draw();compare()}
const keyA=r=>($('split').checked?[...new Map(r.as.map(a=>[low(a),a])).values()]:[r.a]).map(a=>[low(a),a,'']);
const keyT=r=>[[low(r.a)+'|'+low(r.t),r.t,r.a,r.ids.some(i=>i&&loved.has(i))]];
const keyAl=r=>r.al?[[low(r.as[0])+'|'+low(r.al),r.al,r.as[0]]]:[];
const li=(n,sub,v,max,x='')=>`<li ${x} style="--w:${max?n/max*100:0}%"><span>${esc(v)}<small>${esc(sub)}</small></span><b>${n}</b></li>`;
const list=(L,n=10)=>L.slice(0,n).map(x=>li(x.n,x.sub,x.name,L[0].n)).join('')||'<li>該当する記録がありません</li>';
const opts=(id,v)=>{const e=$(id),old=e.value;e.innerHTML=v.map(x=>`<option>${x}</option>`).join('');e.value=v.includes(old)?old:v.at(-1)};
function draw(){
 const q=low($('q').value),f=$('from').value,t=$('to').value;
 const R=data.filter(r=>r.day>=f&&r.day<=t&&(!q||low(r.t+' '+r.a+' '+r.al+' '+r.as.join(' ')).includes(q)));
 const artists=count(R,keyA),tracks=count(R,keyT),albums=count(R,keyAl);
 const days=[...new Set(R.map(r=>r.day))];let best=0,run=0,prev=0;
 for(const d of days){const n=Date.parse(d)/864e5;run=n-prev===1?run+1:1;prev=n;best=Math.max(best,run)}
 $('stats').innerHTML=[['再生数',R.length],['曲',tracks.length],['アーティスト',artists.length],['聴いた日',days.length],['1日あたり',days.length?(R.length/days.length).toFixed(1):0],['最長の連続日数',best]].map(([k,v])=>`<div><b>${v.toLocaleString()}</b>${k}</div>`).join('');
 const g=Array.from({length:7},()=>Array(24).fill(0));R.forEach(r=>g[(r.d.getDay()+6)%7][r.d.getHours()]++);
 const max=Math.max(1,...g.flat()),W='月火水木金土日';let top=[0,0];
 $('heat').innerHTML='<span></span>'+[...Array(24).keys()].map(h=>`<span>${h%3?'':h}</span>`).join('')+g.map((row,w)=>`<span>${W[w]}</span>`+row.map((v,h)=>{if(v>g[top[0]][top[1]])top=[w,h];return`<i style="--a:${v/max}" title="${W[w]}曜 ${h}時台: ${v}回"></i>`}).join('')).join('');
 $('peak').textContent=R.length?`いちばん多いのは${W[top[0]]}曜の${top[1]}時台（${g[top[0]][top[1]]}回）。時刻はこの端末のタイムゾーンです。`:'条件に合う記録がありません。';
 const b=new Map;if(R.length){for(let d=new Date(f+'T12:00');day(d)<=t;d.setDate(d.getDate()+1))b.set(day(d).slice(0,unit==='月'?7:10),0);R.forEach(r=>{const k=r.day.slice(0,unit==='月'?7:10);b.set(k,b.get(k)+1)})}
 const bm=Math.max(1,...b.values()),ks=[...b.keys()];
 $('bars').innerHTML=[...b].map(([k,v])=>`<i style="height:${v/bm*100}%" title="${k}: ${v}回"></i>`).join('');
 $('range').innerHTML=ks.length?`<small>${ks[0]}</small><small>最大 ${bm}回</small><small>${ks.at(-1)}</small>`:'';
 btns('unit',['月','日'],unit,v=>unit=v);
 btns('tabs',['アーティスト','曲','アルバム','お気に入り'],tab,v=>{tab=v;limit=20});
 const L={'アーティスト':artists,'曲':tracks,'アルバム':albums,'お気に入り':tracks.filter(x=>x.l)}[tab];
 cur.L=L;$('rank').innerHTML=L.slice(0,limit).map((x,i)=>`<li data-k="${i}" tabindex="0" style="--w:${x.n/L[0].n*100}%"><span>${i+1}. ${x.l?'♥ ':''}${esc(x.name)}<small>${esc(x.sub)}</small></span><b>${x.n}</b></li>`).join('')||'<li>該当する記録がありません</li>';
 $('more').hidden=L.length<=limit;
 covers();extra(R);presets();
}
function group(rows,f){const m=new Map;for(const r of rows){const k=f(r);(m.get(k)||m.set(k,[]).get(k)).push(r)}return m}
const mon=r=>r.day.slice(0,7);
function extra(R){
 btns('views',['概要','ランキング','ふり返り','分析','ジャケット','設定'],view,v=>{view=v;scrollTo(0,0)});
 document.querySelectorAll('section').forEach(e=>e.hidden=e.dataset.v!==view);
 $('filter').hidden=!['概要','ランキング','分析','ふり返り','ジャケット'].includes(view);
 $('trend').innerHTML='<table><tr><th>月</th>'+[1,2,3,4,5].map(i=>`<th>${i}位</th>`).join('')+'</tr>'+[...group(R,mon)].map(([m,r])=>`<tr><th>${m}</th>`+count(r,keyA).slice(0,5).map(x=>`<td>${esc(x.name)}（${x.n}）</td>`).join('')+'</tr>').join('')+'</table>';
 const dy=[];for(const [d,r] of group(R,r=>r.day))for(const x of count(r,keyT))if(x.n>1)dy.push({...x,sub:x.sub+' / '+d});
 $('daily').innerHTML=list(dy.sort((a,b)=>b.n-a.n));
 const st=[];let p;for(const r of R){const k=keyT(r)[0][0];if(p&&p.k===k)p.n++;else st.push(p={k,n:1,name:r.t,sub:r.a+' / '+r.day})}
 $('streak').innerHTML=list(st.filter(x=>x.n>1).sort((a,b)=>b.n-a.n));
 miles();past();more_(R);tend(R);jackets(R);
 opts('month',[...new Set(data.map(mon))]);const M=$('month').value;
 $('news').innerHTML=[['アーティスト',keyA],['曲',keyT]].map(([n,f])=>{const L=count(data,f).filter(x=>mon(x.rows[0])===M);
  return`<div><h2>${n} ${L.length}件</h2><ol>${L.slice(0,15).map(x=>li(x.n,x.rows.some(r=>mon(r)>M)?'翌月以降も再生':'',x.name,L[0].n)).join('')}</ol></div>`}).join('');
 const end=Date.parse(data.at(-1).day);
 $('forgot').innerHTML=list(count(data,keyT).filter(x=>x.n>=5&&end-Date.parse(x.rows.at(-1).day)>=30*864e5).map(x=>({...x,sub:x.sub+' / 最後は'+x.rows.at(-1).day})),20);
 opts('year',[...new Set(data.map(r=>r.day.slice(0,4)))]);const Y=data.filter(r=>r.day.startsWith($('year').value)),top=count(Y,r=>[[r.day,r.day,'']])[0];
 $('wrap').innerHTML=`<p>${Y[0].day} から ${Y.at(-1).day} までの記録で、再生数は ${Y.length.toLocaleString()} 回。いちばん聴いた日は ${top.name}（${top.n}回）です。</p><div class="cols">`+[['アーティスト',keyA],['曲',keyT],['アルバム',keyAl]].map(([n,f])=>`<div><h2>${n}トップ5</h2><ol>${list(count(Y,f),5)}</ol></div>`).join('')+'</div>';
}
let groups={};try{groups=JSON.parse(localStorage.getItem('groups'))||{}}catch{}
function saveGroups(){try{localStorage.setItem('groups',JSON.stringify(groups))}catch{}draw()}
function more_(R){
 $('members').innerHTML=Object.entries(groups).map(([k,[a,g]])=>`<li><span>${esc(a)}<small>${esc(g)}</small></span><button data-g="${esc(k)}">外す</button></li>`).join('');
 const gk=r=>[...new Set(r.as.map(a=>groups[low(a)]?.[1]).filter(Boolean))].map(g=>[g,g,'']);
 const G=count(R,gk);
 $('groups').innerHTML=G.length?`<ol>${G.map(x=>li(x.n,Math.round(x.n/R.length*100)+'%',x.name,G[0].n)).join('')}</ol><div class="scroll"><table><tr><th>月</th>${G.map(x=>`<th>${esc(x.name)}</th>`).join('')}</tr>${[...group(R,mon)].map(([m,r])=>`<tr><th>${m}</th>${G.map(x=>`<td>${x.rows.filter(y=>mon(y)===m).length}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>アーティストをグループに追加すると、割合と推移が表示されます。</p>';
 $('collab').innerHTML=list(count(R,r=>{const a=[...new Set(r.as)].sort(),o=[];a.forEach((x,i)=>a.slice(i+1).forEach(y=>o.push([low(x)+'|'+low(y),x+' と '+y,''])));return o}),15);
 const S=[];let prev=0;for(const r of R){if(r.d-prev>18e5)S.push([]);S.at(-1).push(r);prev=+r.d}
 const long=S.reduce((a,b)=>b.length>a.length?b:a,[]);
 $('sess').innerHTML=S.length?`<p>${S.length}回のまとまりがあり、平均${(R.length/S.length).toFixed(1)}曲です。最も長いのは${long[0].day}の${long.length}曲です。</p>`:'<p>該当する記録がありません</p>';
 $('craze').innerHTML=list(count(R,keyT).filter(x=>x.n>=5).map(x=>{let j=0,n=0,at;x.rows.forEach((r,i)=>{while(r.d-x.rows[j].d>=7*864e5)j++;if(i-j+1>n){n=i-j+1;at=x.rows[j].day}});return{name:x.name,n,sub:x.sub+' / '+at+'からの7日間'}}).sort((a,b)=>b.n-a.n),15);
 suggest();
}
let sugg=[];
function suggest(){
 const known={a:new Map,t:new Map};for(const r of data)if(r.ids[0]){r.as.forEach(a=>known.a.set(low(a),a));known.t.set(low(r.t),r.t)}
 const found=new Map,put=(k,a,b)=>{if(low(a)!==low(b)&&!rules.some(x=>x[0]===k&&low(x[1])===low(a)))found.set(k+low(a),[k,a,b])};
 for(const r of data){if(r.ids[0])continue;
  const parts=r.t.split(/[\/⧸|｜【】「」『』()（）\[\]]| - /).map(low).filter(Boolean);
  for(const x of parts)if(x.length>2&&known.t.has(x)){put('t',r.t,known.t.get(x));break}
  const m=r.a.match(/^(.*?)\s*(channel|ch\.|official|- topic|チャンネル)/i);
  if(m){const hit=known.a.get(low(m[1]))||[...known.a].find(([k])=>k.length>2&&low(r.t).includes(k))?.[1];if(hit)put('a',r.a,hit)}
 }
 sugg=[...found.values()].slice(0,30);
 $('sugg').innerHTML=sugg.map(([k,a,b],i)=>`<li><span>${k==='a'?'アーティスト':'曲名'}: ${esc(a)} を ${esc(b)} に統合</span><button data-s="${i}">統合する</button></li>`).join('')||'<li>候補はありません</li>';
}
async function image(){
 await document.fonts.ready;const y=$('year').value,Y=data.filter(r=>r.day.startsWith(y)),c=document.createElement('canvas');c.width=1080;c.height=1880;const g=c.getContext('2d');
 g.fillStyle='#14213d';g.fillRect(0,0,1080,1880);
 const text=(t,x,py,size,color='#e8eefb')=>{g.font=`700 ${size}px "Zen Kaku Gothic New",sans-serif`;g.fillStyle=color;g.fillText(t,x,py,1080-x-60)};
 text(y+'年の再生記録',60,120,64);text(`${Y[0].day} から ${Y.at(-1).day}、${Y.length.toLocaleString()}回`,60,180,32,'#9aa8c4');
 [['アーティスト',keyA,290],['曲',keyT,820],['アルバム',keyAl,1350]].forEach(([n,f,top])=>{text(n+'トップ5',60,top,40,'#6d9bff');count(Y,f).slice(0,5).forEach((x,i)=>{text(`${i+1}. ${x.name}`,60,top+80+i*84,38);text(`${x.n}回${x.sub?'　'+x.sub:''}`,110,top+112+i*84,24,'#9aa8c4')})});
 try{const b=await new Promise(r=>c.toBlob(r,'image/png')),name=`listens-${y}.png`;if(dl)await dl.save({filename:name,data:b});else if(!window.claude?.use){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click()}else throw 0;$('imgmsg').textContent='画像を書き出しました。'}catch{$('imgmsg').textContent='画像を保存できませんでした。'}
}
$('img').onclick=image;
async function report(multi){
 const R=picks;if(!R?.length){$('a4msg').textContent='条件に合う記録がありません。';return}
 await document.fonts.ready;const c=document.createElement('canvas');c.width=1240;c.height=1754;const g=c.getContext('2d'),ink='#14213d',sb='#56627a',ac='#2457d6';
 const box=(x,y,w,h,col,a=1)=>{g.globalAlpha=a;g.fillStyle=col;g.fillRect(x,y,w,h);g.globalAlpha=1};
 const text=(t,x,y,size=22,col=ink,w=1100)=>{g.font=`700 ${size}px "Zen Kaku Gothic New",sans-serif`;g.fillStyle=col;let v=String(t);if(g.measureText(v).width>w){while(v&&g.measureText(v+'…').width>w)v=v.slice(0,-1);v+='…'}g.fillText(v,x,y)};
 box(0,0,1240,1754,'#fff');
 const A=count(R,keyA),T=count(R,keyT),Al=count(R,keyAl),days=group(R,r=>r.day),q=$('q').value;
 text('再生記録レポート',70,100,48);text(`${$('from').value} から ${$('to').value}${q?'　絞り込み: '+q:''}`,70,142,24,sb);
 [['再生数',R.length],['曲',T.length],['アーティスト',A.length],['聴いた日',days.size],['1日あたり',(R.length/days.size).toFixed(1)]].forEach(([k,v],i)=>{const x=70+i*224;box(x,170,212,110,'#f3f6fb');text(v.toLocaleString(),x+16,230,40,ink,180);text(k,x+16,263,20,sb)});
 const M=[...group(R,mon)],mm=Math.max(...M.map(x=>x[1].length)),step=1100/M.length,bw=Math.min(step*.7,90);
 text('月ごとの再生数',70,340,28);M.forEach(([m,r],i)=>{const x=70+i*step+(step-bw)/2,h=r.length/mm*190;box(x,590-h,bw,h,ac);text(r.length,x,582-h,16,sb,step);if(M.length<=14||i%Math.ceil(M.length/12)===0)text(M.length>12?m.slice(2):m,x,615,16,sb,100)});
 text('曜日と時刻',70,675,28);const H=Array.from({length:7},()=>Array(24).fill(0));R.forEach(r=>H[(r.d.getDay()+6)%7][r.d.getHours()]++);const hm=Math.max(...H.flat());
 H.forEach((row,d)=>{const y=695+d*34;text('月火水木金土日'[d],70,y+23,18,sb);row.forEach((v,h)=>{const x=110+h*44;box(x,y,41,31,'#e6ebf5');box(x,y,41,31,ac,v/hm)})});
 for(let h=0;h<24;h+=3)text(h+'時',110+h*44,956,16,sb);
 [['アーティスト',A],['曲',T],['アルバム',Al]].forEach(([n,L],col)=>{const x=70+col*373;text(n+'トップ10',x,1025,28);L.slice(0,10).forEach((v,i)=>{const y=1072+i*64;box(x,y+20,350*v.n/L[0].n,6,ac);text(`${i+1}. ${v.name}`,x,y,21,ink,295);text(v.n,x+305,y,21,sb,50);text(v.sub,x,y+17,14,sb,340)})});
 const url=c.toDataURL('image/png');window.lastDetail=multi?detailPages(R):[];$('a4view').src=url;$('a4view').hidden=false;
 try{const pdf=new jspdf.jsPDF({unit:'mm',format:'a4'});pdf.addImage(url,'PNG',0,0,210,297,undefined,'FAST');if(multi)for(const pg of window.lastDetail){pdf.addPage();pdf.addImage(pg.toDataURL('image/jpeg',.88),'JPEG',0,0,210,297)}const b=pdf.output('blob'),name=multi?'listening-report-full.pdf':'listening-report.pdf';
  if(dl)await dl.save({filename:name,data:b});else if(!window.claude?.use){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click()}else throw 0;$('a4msg').textContent='PDFを書き出しました。'}catch{$('a4msg').textContent='PDFを保存できませんでした。下の画像を長押しか右クリックで保存してください。'}
}
$('a4').onclick=()=>report(false);$('full').onclick=()=>report(true);
function detailPages(R){
 const pages=[];let g,y=9999;const F=(n,c)=>{g.font=`700 ${n}px "Zen Kaku Gothic New",sans-serif`;g.fillStyle=c};
 const page=()=>{const c=document.createElement('canvas');c.width=1240;c.height=1754;g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1240,1754);pages.push(c);F(18,'#56627a');g.fillText(pages.length+1,610,1720);y=90};
 const fit=(t,w)=>{let v=String(t);if(g.measureText(v).width<=w)return v;while(v&&g.measureText(v+'…').width>w)v=v.slice(0,-1);return v+'…'};
 const head=(t,cont)=>{if(y>1500)page();y+=20;F(30,'#14213d');g.fillText(t+(cont?'（続き）':''),70,y);g.fillStyle='#2457d6';g.fillRect(70,y+10,1100,3);y+=50};
 const section=(t,rows)=>{if(!rows.length)return;head(t);for(const [a,b,n] of rows){if(y>1660){page();head(t,true)}F(20,'#14213d');const l=fit(a,n===''?1100:600);g.fillText(l,70,y);const w=g.measureText(l).width;F(16,'#56627a');if(b)g.fillText(fit(b,Math.max(0,980-w)),90+w,y);F(20,'#14213d');g.textAlign='right';g.fillText(n,1170,y);g.textAlign='left';g.fillStyle='#d5ddeb';g.fillRect(70,y+10,1100,1);y+=36}};
 const rank=(L,n)=>L.slice(0,n).map((x,i)=>[`${i+1}. ${x.name}`,x.sub,x.n]);
 const dom=id=>[...$(id).querySelectorAll('li')].flatMap(e=>{const b=e.querySelector('b'),sp=e.querySelector('span');if(!b||!sp)return[];return[[sp.firstChild?.textContent||'',sp.querySelector('small')?.textContent||'',b.textContent]]});
 section('アーティストランキング（上位50）',rank(count(R,keyA),50));
 section('曲ランキング（上位50）',rank(count(R,keyT),50));
 section('アルバムランキング（上位30）',rank(count(R,keyAl),30));
 section('月ごとの上位アーティスト',[...group(R,mon)].flatMap(([m,r])=>count(r,keyA).slice(0,5).map((x,i)=>[`${m}　${i+1}位　${x.name}`,'',x.n])));
 for(const e of $('slots').children)section(e.querySelector('h2').textContent+'の上位アーティスト',[...e.querySelectorAll('li')].map(l=>[l.querySelector('span').firstChild.textContent,'',l.querySelector('b')?.textContent||'']));
 section('聴き方の傾向',[...$('tend').textContent.split('。'),...$('sess').textContent.split('。')].filter(Boolean).map(t=>[t+'。','','']));
 [['1日に何度も聴いた曲','daily'],['連続で再生した曲','streak'],['ハマっていた時期','craze'],['よく聴く共演の組み合わせ','collab'],['最近聴いていない曲（全期間）','forgot']].forEach(([t,id])=>section(t,dom(id)));
 section('グループ別の再生数',dom('groups'));
 section('新しく出会ったアーティスト（全期間の記録から判定）',[...group(count(data,keyA),x=>mon(x.rows[0]))].sort().flatMap(([m,L])=>[[`${m}　${L.length}組`,L.slice(0,5).map(x=>x.name).join('、'),'']]));
 return pages;
}
$('exp').onclick=async()=>{const t=JSON.stringify({rules,groups,links}),name='analyzer-settings.json';try{if(dl)await dl.save({filename:name,data:t});else if(!window.claude?.use){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t]));a.download=name;a.click()}else throw 0;$('setmsg').textContent='設定を書き出しました。'}catch{$('setmsg').textContent='設定を保存できませんでした。'}};
$('imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text()),str=v=>typeof v==='string';
 if(!Array.isArray(j.rules)||!j.groups)throw 0;
 for(const x of j.rules)if(Array.isArray(x)&&(x[0]==='a'||x[0]==='t')&&str(x[1])&&str(x[2])){rules=rules.filter(y=>!(y[0]===x[0]&&low(y[1])===low(x[1])));rules.push(x.slice(0,3))}
 for(const v of Object.values(j.groups))if(Array.isArray(v)&&str(v[0])&&str(v[1]))groups[low(v[0])]=[v[0],v[1]];
 for(const [k,v] of Object.entries(j.links||{})){if(str(v?.img)&&v.img.startsWith('data:image/'))links[k]={img:v.img};else if(/^[\w-]{11}$/.test(v?.yt))links[k]={yt:v.yt,title:String(v.title||'')};else if(str(v?.id)&&uuid(v.id))links[k]={id:v.id,title:String(v.title||'')}}
 saveLinks();saveGroups();saveRules();$('setmsg').textContent='設定を読み込みました。'}catch{$('setmsg').textContent='読み込めませんでした。このツールで保存した設定ファイルを選んでください。'}e.target.value=''};
$('gadd').onclick=()=>{const a=$('ga').value.trim(),g=$('gn').value.trim();if(!a||!g)return;groups[low(a)]=[a,g];$('ga').value='';saveGroups()};
$('members').onclick=e=>{const k=e.target.dataset.g;if(k!==undefined){delete groups[k];saveGroups()}};
$('sugg').onclick=e=>{const i=e.target.dataset.s;if(i!==undefined){rules.push(sugg[i]);saveRules()}};
let picks=null;
function tend(R){picks=R;const A=count(R,keyA),T=count(R,keyT),n=R.length,pc=v=>n?Math.round(v/n*100):0;
 $('tend').innerHTML=n?`<p>上位10アーティストが関わる再生は全体の${pc(R.filter(r=>keyA(r).some(k=>A.slice(0,10).some(a=>a.k===k[0]))).length)}%です。同じ曲の2回目以降の再生は${pc(n-T.length)}%です。お気に入りに登録した曲の再生は${pc(T.filter(x=>x.l).reduce((a,x)=>a+x.n,0))}%です。</p>`:'<p>該当する記録がありません</p>';
 const slot=h=>h<5?3:h<11?0:h<17?1:h<23?2:3;
 $('slots').innerHTML=['朝（5〜10時台）','昼（11〜16時台）','夜（17〜22時台）','深夜（23〜4時台）'].map((l,i)=>`<div><h2>${l}</h2><ol>${list(count(R.filter(r=>slot(r.d.getHours())===i),keyA),5)}</ol></div>`).join('');
 const h=new Date().getHours();$('now').innerHTML=list(count(R.filter(r=>Math.min(Math.abs(r.d.getHours()-h),24-Math.abs(r.d.getHours()-h))<=1),keyT));
}

let links={};try{links=JSON.parse(localStorage.getItem('links'))||{}}catch{}
const web=()=>!window.claude?.use;
const uuid=v=>/^[0-9a-f-]{36}$/i.test(v);
function coverFor(k,rows){const l=links[k];if(l?.img)return l.img;if(!web())return'';if(l?.yt)return`https://i.ytimg.com/vi/${l.yt}/mqdefault.jpg`;return l?.id?`https://coverartarchive.org/release/${l.id}/front-250`:rows.find(r=>r.cover)?.cover||''}
const thumb=(u,n)=>{const i=new Image(n,n);i.alt='';i.loading='lazy';i.style.cssText='object-fit:'+(u.includes('i.ytimg.com')?'contain;background:#000':'cover')+';margin-right:8px;vertical-align:middle';i.onerror=()=>i.remove();i.src=u;return i};
function covers(){if(tab==='アーティスト')return;$('rank').querySelectorAll('li[data-k]').forEach(el=>{const x=cur.L[el.dataset.k],r=x.rows[0],u=coverFor(keyAl(r)[0]?.[0]??keyS(r)[0]?.[0],x.rows);if(u)el.firstElementChild.prepend(thumb(u,40))})}
function jackets(R){const all_=count(data,keyAl),miss=all_.filter(x=>!links[x.k]&&!x.rows.some(r=>r.cover));
 $('missing').innerHTML=miss.slice(0,40).map(x=>`<li><span>${esc(x.name)}<small>${esc(x.sub)}（${x.n}回）</small></span><button data-al="${esc(x.k)}">検索</button></li>`).join('')||'<li>ありません</li>';
 $('linked').innerHTML=targets().filter(x=>links[x.k]).map(x=>`<li><span>${esc(x.name)}<small>${esc(links[x.k].title||'手元の画像')}</small></span><span><button data-al="${esc(x.k)}">変更</button> <button data-un="${esc(x.k)}">解除</button></span></li>`).join('')||'<li>まだありません</li>'}
function saveLinks(){try{localStorage.setItem('links',JSON.stringify(links))}catch{$('mkmsg').textContent='ブラウザの保存容量が足りません。設定をファイルに保存してください。'}draw()}
let last=0;async function mb(path){const wait=last+1100-Date.now();last=Date.now()+Math.max(0,wait);if(wait>0)await new Promise(r=>setTimeout(r,wait));const r=await fetch('https://musicbrainz.org/ws/2/'+path);if(!r.ok)throw 0;return r.json()}
const credit=r=>(r['artist-credit']||[]).map(a=>a.name+(a.joinphrase||'')).join('');
function search(x){
 $('detail').innerHTML=`<h2>${esc(x.name)}</h2><div class="row"><input id="sa" aria-label="アルバム名" value="${esc(x.name)}"><input id="sb" aria-label="アーティスト名" placeholder="アーティスト名（空でも可）" value="${esc(x.sub)}"><button id="go">検索</button></div><p id="smsg" role="status"></p><ol id="hits"></ol><p>YouTubeの動画を指定: <input id="yturl" placeholder="動画のURL" aria-label="YouTubeの動画URL"></p><p>手元の画像を使う: <input type="file" id="own" accept="image/*"></p>`;
 if(!$('dlg').open)$('dlg').showModal();
 $('go').onclick=async()=>{if(!web()){$('smsg').textContent='検索は、ダウンロード版かGitHub Pages版で使えます。';return}
  const q=v=>v.replace(/["\\]/g,' ').trim(),a=q($('sa').value),b=q($('sb').value);if(!a)return;$('smsg').textContent='検索中…';
  try{const j=await mb('release?fmt=json&limit=8&query='+encodeURIComponent(`release:"${a}"`+(b?` AND artist:"${b}"`:'')));
   $('smsg').textContent=j.releases.length?'正しいものを選んでください。':'見つかりません。題名から「Cover」などを消すか、アーティスト名を空にしてください。';
   $('hits').replaceChildren(...j.releases.filter(r=>uuid(r.id)).map(r=>{const l=document.createElement('li'),n=document.createElement('span'),btn=document.createElement('button');n.textContent=`${r.title} / ${credit(r)} ${r.date||''} ${r['track-count']||''}曲`;n.prepend(thumb(`https://coverartarchive.org/release/${r.id}/front-250`,56));btn.textContent='紐付ける';btn.onclick=()=>{links[x.k]={id:r.id,title:r.title};$('dlg').close();saveLinks()};l.append(n,btn);return l}))
  }catch{$('smsg').textContent='検索できませんでした。少し待ってもう一度お試しください。'}};
 $('yturl').onchange=e=>{const id=e.target.value.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/)?.[1];if(!id){$('smsg').textContent='YouTubeの動画URLを入力してください。';return}links[x.k]={yt:id,title:'YouTubeのサムネイル'};$('dlg').close();saveLinks()};
 $('own').onchange=async e=>{try{const m=await createImageBitmap(e.target.files[0]),c=document.createElement('canvas'),d=Math.min(m.width,m.height);c.width=c.height=500;c.getContext('2d').drawImage(m,(m.width-d)/2,(m.height-d)/2,d,d,0,0,500,500);links[x.k]={img:c.toDataURL('image/jpeg',.85)};$('dlg').close();saveLinks()}catch{$('smsg').textContent='画像を読み込めませんでした。'}}}
function albumInfo(x){const rows=data.filter(r=>keyAl(r)[0]?.[0]===x.k),T=count(rows,keyT),M=[...group(rows,mon)],max=Math.max(...M.map(m=>m[1].length)),id=links[x.k]?.id||rows.find(r=>r.rel)?.rel;
 $('detail').innerHTML=`<h2>${esc(x.name)}</h2><p>${esc(x.sub)}</p><div id="art"></div><p>${rows.length}回再生。初めて聴いた日は${rows[0].day}、最後は${rows.at(-1).day}。</p><h2>聴いた曲</h2><ol>${list(T,100)}</ol><h2>月ごと</h2><ol>${M.map(([m,r])=>li(r.length,'',m,max)).join('')}</ol><div id="info"></div>`;
 const u=coverFor(x.k,rows);if(u)$('art').append(thumb(u,180));$('dlg').showModal();
 if(links[x.k]?.yt)$('art').insertAdjacentHTML('beforeend',`<p><a href="https://www.youtube.com/watch?v=${links[x.k].yt}" target="_blank" rel="noopener">サムネイル元の動画を開く</a></p>`);
 if(!id||!uuid(id)||!web())return;const box=$('info');box.textContent='発売日と収録曲を取得中…';
 mb(`release/${id}?fmt=json&inc=recordings+artist-credits`).then(j=>{box.innerHTML=`<h2>収録曲</h2><p>発売日: ${esc(j.date||'不明')}</p><ol>${(j.media||[]).flatMap(m=>m.tracks||[]).map(t=>`<li><span>${esc(t.position)}. ${esc(t.title)}</span></li>`).join('')}</ol><p><a href="https://musicbrainz.org/release/${id}" target="_blank" rel="noopener">MusicBrainzで開く</a></p>`}).catch(()=>box.textContent='収録曲を取得できませんでした。')}
async function collage(){const n=+$('size').value,L=count(picks||[],keyAl).slice(0,n*n);if(!L.length){$('mkmsg').textContent='アルバムの記録がありません。';return}$('mkmsg').textContent='画像を集めています…';
 const S=1500/n,c=document.createElement('canvas');c.width=c.height=1500;const g=c.getContext('2d');g.fillStyle='#14213d';g.fillRect(0,0,1500,1500);
 await Promise.all(L.map((x,i)=>new Promise(done=>{const X=i%n*S,Y=Math.floor(i/n)*S,text=()=>{g.fillStyle='#e8eefb';g.font=`700 ${S/13}px sans-serif`;g.fillText(x.name,X+16,Y+S/2,S-32);g.fillText(x.sub,X+16,Y+S/2+S/9,S-32);done()},u=coverFor(x.k,x.rows);if(!u)return text();const m=new Image;m.crossOrigin='anonymous';m.onload=()=>{const d=Math.min(m.width,m.height);g.drawImage(m,(m.width-d)/2,(m.height-d)/2,d,d,X,Y,S,S);done()};m.onerror=text;m.src=u})));
 try{const b=await new Promise(r=>c.toBlob(r,'image/png'));$('mkview').src=c.toDataURL('image/jpeg',.85);$('mkview').hidden=false;if(dl)await dl.save({filename:'collage.png',data:b});else if(web()){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='collage.png';a.click()}else throw 0;$('mkmsg').textContent='画像を書き出しました。'}catch{$('mkmsg').textContent='保存できませんでした。プレビューを長押しか右クリックで保存してください。'}}
$('mk').onclick=collage;
const keyS=r=>r.al?[]:[['s:'+keyT(r)[0][0],r.t,r.a]];
const targets=()=>[...count(data,keyAl),...count(data,keyS)].sort((a,b)=>b.n-a.n);
const pick=k=>targets().find(x=>x.k===k);
$('missing').onclick=$('linked').onclick=e=>{const d=e.target.dataset;if(d.al!==undefined)search(pick(d.al));else if(d.un!==undefined){delete links[d.un];saveLinks()}};
function presets(){const first=all[0].day,last=all.at(-1).day,L=[['全期間',first,last]];
 for(const y of [...new Set(all.map(r=>r.day.slice(0,4)))])L.push([y+'年',y+'-01-01',y+'-12-31']);
 const d=new Date(last+'T12:00');d.setDate(d.getDate()-29);L.push(['直近30日',day(d),last]);
 $('preset').replaceChildren(...L.map(([n,f,t])=>{const b=document.createElement('button');f=f<first?first:f;t=t>last?last:t;b.textContent=n;b.setAttribute('aria-pressed',$('from').value===f&&$('to').value===t);b.onclick=()=>{$('from').value=f;$('to').value=t;limit=20;draw()};return b}));
 $('preset').hidden=$('filter').hidden}
function past(){const now=new Date();$('past').innerHTML=[['1週間前',0,7],['1か月前',1,0],['3か月前',3,0],['半年前',6,0],['1年前',12,0]].map(([n,m,d])=>{const x=new Date(now.getFullYear(),now.getMonth()-m,1);x.setDate(Math.min(now.getDate(),new Date(x.getFullYear(),x.getMonth()+1,0).getDate())-d);const k=day(x),r=data.filter(v=>v.day===k);return r.length?`<div><h2>${n}（${k}）</h2><ol>${list(count(r,keyT),5)}</ol></div>`:''}).join('')||'<p>該当する日の記録がありません</p>';
 $('years').innerHTML='<table><tr><th>年</th><th>再生数</th><th>聴いた日</th><th>1位のアーティスト</th><th>1位の曲</th></tr>'+[...group(data,r=>r.day.slice(0,4))].map(([y,r])=>`<tr><th>${y}</th><td>${r.length}</td><td>${group(r,v=>v.day).size}</td><td>${esc(count(r,keyA)[0].name)}</td><td>${esc(count(r,keyT)[0].name)}</td></tr>`).join('')+'</table>'}
function compare(){$('cmp').querySelectorAll('[data-side]').forEach(e=>{const [f,t]=[...e.querySelectorAll('input')].map(i=>i.value),r=data.filter(r=>r.day>=f&&r.day<=t),n=new Set(r.map(x=>x.day)).size;
 e.querySelector('div').innerHTML=`<p>${r.length}回、1日あたり${n?(r.length/n).toFixed(1):0}回</p><ol>${list(count(r,keyA))}</ol>`})}
function initCompare(){const first=all[0].day,last=all.at(-1).day,mid=day(new Date((+all[0].d+ +all.at(-1).d)/2));
 $('cmp').innerHTML=[['期間A',first,mid],['期間B',mid,last]].map(([n,f,t])=>`<div data-side><b>${n}</b><div class="row"><input type="date" value="${f}" aria-label="${n}の開始"><input type="date" value="${t}" aria-label="${n}の終了"></div><div></div></div>`).join('');compare()}
function detail(x){if(tab!=='アーティスト'&&tab!=='アルバム')setTimeout(()=>{const r=x.rows[0],u=coverFor(keyAl(r)[0]?.[0]??keyS(r)[0]?.[0],x.rows);if(u)$('detail').querySelector('h2')?.after(thumb(u,180))});if(tab==='アルバム'){albumInfo(x);$('detail').insertAdjacentHTML('beforeend',finder(x.name+' '+x.sub));return}const all_=data.filter(r=>[keyA,keyT,keyAl][tab==='アーティスト'?0:tab==='アルバム'?2:1](r).some(k=>k[0]===x.k)),m=count(all_,r=>[[mon(r),mon(r),'']]).sort((a,b)=>a.k.localeCompare(b.k)),h=count(all_,r=>[[r.d.getHours(),r.d.getHours()+'時台','']])[0],max=Math.max(...m.map(v=>v.n));
 $('detail').innerHTML=`<h2>${esc(x.name)}</h2><p>全期間で${all_.length}回。初めて聴いた日は${all_[0].day}、最後は${all_.at(-1).day}。よく聴くのは${h.name}です。</p><ol>${m.map(v=>li(v.n,'',v.name,max)).join('')}</ol>`;$('detail').insertAdjacentHTML('beforeend',finder((x.name+' '+x.sub).trim()));$('dlg').showModal()}
let dl=null;window.claude?.use?.('downloads').then(d=>dl=d);
async function csv(name,rows){const text='\ufeff'+rows.map(r=>r.map(v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
 try{if(dl)await dl.save({filename:name,data:text});else if(!window.claude?.use){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click()}else throw 0;$('saved').textContent='CSVを書き出しました。'}catch{$('saved').textContent='CSVを保存できませんでした。'}}
$('csv').onclick=()=>csv('ranking.csv',[['順位','名前','アーティスト','再生数'],...cur.L.map((x,i)=>[i+1,x.name,x.sub,x.n])]);
$('csvAll').onclick=()=>csv('listens.csv',[['日時','曲','アーティスト','アルバム'],...data.map(r=>[r.day+' '+r.d.toTimeString().slice(0,8),r.t,r.a,r.al])]);
const open_=e=>{const l=e.target.closest('li[data-k]');if(l)detail(cur.L[l.dataset.k])};$('rank').onclick=open_;$('rank').onkeydown=e=>{if(e.key==='Enter')open_(e)};
$('add').onclick=()=>{const k=$('kind').value,a=$('src').value.trim(),b=$('dst').value.trim();if(!a||!b||low(a)===low(b))return;rules=rules.filter(x=>!(x[0]===k&&low(x[1])===low(a)));rules.push([k,a,b]);$('src').value=$('dst').value='';saveRules()};
$('rules').onclick=e=>{const i=e.target.dataset.del;if(i!==undefined){rules.splice(i,1);saveRules()}};
$('month').onchange=$('year').onchange=draw;$('cmp').onchange=compare;$('split').addEventListener('input',compare);
function btns(id,list,cur,set){$(id).replaceChildren(...list.map(v=>{const b=document.createElement('button');b.textContent=v;b.setAttribute('aria-pressed',v===cur);b.onclick=()=>{set(v);draw()};return b}))}
$('file').onchange=e=>load([...e.target.files]);
$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();load([...e.dataTransfer.files])};
['from','to','q','split'].forEach(i=>$(i).oninput=()=>{limit=20;draw()});
$('more').onclick=()=>{limit+=30;draw()};
$('get').onclick=fetchNew;$('wipe').onclick=async()=>{try{await db('readwrite',s=>s.delete('data'));$('store').textContent='保存データを削除しました。'}catch{$('store').textContent='削除できませんでした。'}};

// 画面の組み立て
document.querySelectorAll('section').forEach(sec=>{let card;for(const el of [...sec.children]){if(el.matches('.stats'))continue;if(el.tagName==='H2'){card=document.createElement('div');card.className='card';sec.insertBefore(card,el)}card?.append(el)}
 sec.querySelectorAll(':scope>.card').forEach(c=>{if(c.querySelector('#heat,#bars,#trend,#rank,#years,#cmp,#a4,#news,#past'))c.classList.add('wide')})});
document.querySelector('.stats').insertAdjacentHTML('afterend','<p id="delta"></p>');
function loaded(){let s=document.querySelector('section[data-v="設定"]'),c=$('datacard');if(!c){c=document.createElement('div');c.id='datacard';c.className='card';c.innerHTML='<h2>データの読み込み</h2>';s.prepend(c)}c.append($('loader'))}
const baseDraw=draw;draw=()=>{baseDraw();const f=Date.parse($('from').value),t=Date.parse($('to').value),iso=v=>new Date(v).toISOString().slice(0,10),len=t-f+864e5,a=iso(f-len),b=iso(f-864e5);
 const now=data.filter(r=>r.day>=$('from').value&&r.day<=$('to').value).length,old=data.filter(r=>r.day>=a&&r.day<=b).length;
 $('delta').textContent=!$('q').value&&old&&a>=data[0].day?`直前の同じ長さの期間（${a} から ${b}）と比べて、再生数は${now>=old?'+':''}${(now-old).toLocaleString()}回です。`:''};
const root=document.documentElement;try{const v=localStorage.getItem('theme');if(v)root.dataset.theme=v}catch{}
$('theme').onclick=()=>{const dark=root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;root.dataset.theme=dark?'light':'dark';try{localStorage.setItem('theme',root.dataset.theme)}catch{}};
{const c=$('miles').closest('.card');c.parentNode.append(c)}
// YouTubeサムネイル（ジャケットが取得できないアルバムのみ）
{const card=document.createElement('div');card.className='card wide';card.innerHTML='<h2>YouTubeのサムネイルで補う</h2><p>ジャケットを取得できないアルバムと、アルバム名のない曲を、再生数の多い順に一度に20件まで検索します。YouTube Data APIのキーが必要で、アルバム名とアーティスト名がYouTubeに送られます。違う動画が選ばれた場合は、下の一覧で解除するか変更してください。</p><div class="row"><input id="ytkey" type="password" placeholder="APIキー" aria-label="YouTube Data APIのキー"><button id="ytgo">サムネイルを取得</button></div><p id="ytmsg" role="status"></p>';
 document.querySelector('section[data-v="ジャケット"]').prepend(card)}
try{$('ytkey').value=localStorage.getItem('ytkey')||''}catch{}
const loads=u=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(true);i.onerror=()=>ok(false);i.src=u});
$('ytgo').onclick=async()=>{const say=t=>$('ytmsg').textContent=t;if(!web()){say('この機能は、ダウンロード版かGitHub Pages版で使えます。');return}
 const key=$('ytkey').value.trim();if(!key){say('APIキーを入力してください。');return}try{localStorage.setItem('ytkey',key)}catch{}
 $('ytgo').disabled=true;let used=0,hit=0;
 try{for(const x of targets()){if(used>=20)break;if(links[x.k])continue;say(`確認中… ${x.name}`);const u=coverFor(x.k,x.rows);if(u&&await loads(u))continue;
   used++;spend(1);const r=await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q='+encodeURIComponent(x.name+' '+x.sub)+'&key='+encodeURIComponent(key));
   if(!r.ok){const why=await r.text();if(/quota|rateLimit/i.test(why))spend(100)}
   if(!r.ok)throw Error(r.status===403||r.status===429?'キーの設定か1日の上限を確認してください':'HTTP '+r.status);
   const v=(await r.json()).items?.[0];if(v&&/^[\w-]{11}$/.test(v.id.videoId)){links[x.k]={yt:v.id.videoId,title:'YouTube: '+new DOMParser().parseFromString(v.snippet.title,'text/html').body.textContent};hit++;saveLinks()}}
  say(`${used}件を検索し、${hit}件のサムネイルを設定しました。`)}catch(e){say(`中断しました（${e.message}）。設定できたのは${hit}件です。`)}
 $('ytgo').disabled=false};
// 取得済みの一覧と残り回数
const ptDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
let usage={d:'',n:0};try{usage=JSON.parse(localStorage.getItem('ytuse'))||usage}catch{}
function left(){if(usage.d!==ptDay())usage={d:ptDay(),n:0};return Math.max(0,100-usage.n)}
function spend(n){left();usage.n=Math.min(100,usage.n+n);try{localStorage.setItem('ytuse',JSON.stringify(usage))}catch{}showLeft()}
function showLeft(){$('ytleft').textContent=`本日の検索は残り約${left()}回です（100回のうち）。このブラウザで数えた目安で、日本時間の16時か17時に戻ります。`}
$('ytmsg').insertAdjacentHTML('beforebegin','<p id="ytleft"></p>');
$('ytmsg').insertAdjacentHTML('afterend','<h2 id="ytcount"></h2><ol id="ytlist"></ol>');
showLeft();
function ytList(){const L=targets().filter(x=>links[x.k]?.yt);$('ytcount').textContent=`サムネイルを取得したアルバムと曲（${L.length}件）`;
 $('ytlist').replaceChildren(...L.map(x=>{const l=document.createElement('li');l.innerHTML=`<span>${esc(x.name)}<small>${esc(x.sub)}</small><br><small>${x.k.startsWith('s:')?'曲単位（'+x.n+'回）':'曲: '+esc([...new Set(x.rows.map(r=>r.t))].slice(0,5).join('、'))}</small><br><small>${esc(links[x.k].title||'')}</small></span><span style="flex:none"><button data-al="${esc(x.k)}">変更</button> <button data-un="${esc(x.k)}">解除</button></span>`;
  if(web())l.firstElementChild.prepend(thumb(`https://i.ytimg.com/vi/${links[x.k].yt}/mqdefault.jpg`,64));return l}))}
$('ytlist').onclick=$('missing').onclick;
const listDraw=draw;draw=()=>{listDraw();ytList();showLeft()};
restore();
