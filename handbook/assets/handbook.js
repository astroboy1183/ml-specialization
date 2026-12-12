/* Shared script for every handbook page. Each figure starts only on the page that has it. */
const SCRIPT_URL=document.currentScript?document.currentScript.src:location.href;

/* ---------- reading and navigation ---------- */
{
const root=document.documentElement,store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const el=(tag,attrs={},html)=>{const e=document.createElement(tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(html!=null)e.innerHTML=html;return e};
const escH=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ICON={search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
 type:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19 9 5l5 14M5.8 14h6.4M15 19l3-8 3 8M15.9 16.5h4.2"/></svg>',
 down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'};
const top=document.querySelector('.topbar'),nav=document.querySelector('nav[aria-label=Sections]'),isHome=document.body.classList.contains('toc');
const h1=document.querySelector('.hero h1'),weekName=h1?(h1.textContent.split(':')[0]||'').trim():'';
const page=location.pathname.split('/').pop()||'index.html';

/* Top bar tools: search and display settings */
let openSearch=()=>{};
if(top){
 const tools=el('div',{class:'tools'});
 const sb=el('button',{type:'button',class:'tbtn','aria-label':'Search the handbook'},ICON.search+'<span class="lbl">Search</span><kbd>/</kbd>');
 const db=el('button',{type:'button',class:'tbtn','aria-label':'Display settings','aria-expanded':'false','aria-controls':'prefs'},ICON.type+'<span class="lbl">Display</span>');
 tools.append(sb,db);top.append(tools);
 sb.addEventListener('click',()=>openSearch());
 const P=el('div',{class:'prefs',id:'prefs',hidden:''});
 const groups=[['Theme','mls-theme',[['Automatic',null],['Light','light'],['Dark','dark']],v=>{v?root.dataset.theme=v:delete root.dataset.theme}],
  ['Text size','mls-text',[['Standard',null],['Larger','lg']],v=>root.classList.toggle('text-lg',v==='lg')],
  ['Symbols in formulas','mls-sym',[['Coloured',null],['Plain','off']],v=>root.classList.toggle('no-sym',v==='off')]];
 for(const [name,key,opts,apply] of groups){const fs=el('fieldset');fs.append(el('legend',{},name));const seg=el('div',{class:'seg',role:'group'});
  const cur=store.get(key);for(const [label,val] of opts){const b=el('button',{type:'button','aria-pressed':String(cur===val||(cur==null&&val==null))},label);
   b.addEventListener('click',()=>{store.set(key,val);apply(val);seg.querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',String(o===b)))});seg.append(b)}
  fs.append(seg);P.append(fs)}
 top.append(P);
 const close=()=>{P.hidden=true;db.setAttribute('aria-expanded','false')};
 db.addEventListener('click',e=>{e.stopPropagation();P.hidden=!P.hidden;db.setAttribute('aria-expanded',String(!P.hidden))});
 document.addEventListener('click',e=>{if(!P.hidden&&!P.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!P.hidden){close();db.focus()}});
}

/* Section list: a menu bar on narrow screens, a rail on wide ones; marks the section being read */
const sections=[...document.querySelectorAll('main section[id]')];
if(nav){
 const list=nav.querySelector('.scroll');list.id='secs';
 const links=new Map([...list.querySelectorAll('a[href^="#"]')].map(a=>[a.getAttribute('href').slice(1),a]));
 const btn=el('button',{type:'button',class:'secbtn','aria-expanded':'false','aria-controls':'secs'},'<span class="lbl">Sections</span><span class="cur"></span>'+ICON.down);
 nav.prepend(btn);nav.classList.add('ready');list.append(el('a',{class:'all',href:'./'},'All weeks'));
 const setOpen=o=>{nav.classList.toggle('open',o);btn.setAttribute('aria-expanded',String(o))};
 btn.addEventListener('click',()=>setOpen(!nav.classList.contains('open')));
 list.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
 document.addEventListener('click',e=>{if(nav.classList.contains('open')&&!nav.contains(e.target))setOpen(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){setOpen(false);btn.focus()}});
 const bar=el('div',{class:'progress','aria-hidden':'true'});document.body.append(bar);
 let cur=null,saveT=0,ticking=false;
 const update=()=>{ticking=false;
  const max=document.documentElement.scrollHeight-innerHeight;bar.style.setProperty('--p',max>0?Math.min(1,scrollY/max):0);
  const line=(nav.getBoundingClientRect().bottom>0&&innerWidth<1240?nav.getBoundingClientRect().bottom:90)+40;
  let now=null;for(const s of sections){if(s.getBoundingClientRect().top<=line)now=s;else break}
  if(now===cur)return;cur=now;
  links.forEach(a=>a.removeAttribute('aria-current'));
  const a=now&&links.get(now.id);
  if(a){a.setAttribute('aria-current','true');btn.querySelector('.cur').textContent=a.textContent;if(innerWidth>=1240)a.scrollIntoView({block:'nearest'})}
  else btn.querySelector('.cur').textContent=(nav.querySelector('b')||{}).textContent||'';
  clearTimeout(saveT);if(a)saveT=setTimeout(()=>store.set('mls-last',JSON.stringify({href:page+'#'+now.id,title:a.textContent,week:weekName})),800)};
 addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});
 addEventListener('resize',update);update();
}

/* Contents page: pick up where you left off */
if(isHome){const a=document.getElementById('resume');let last=null;try{last=JSON.parse(store.get('mls-last'))}catch(e){}
 if(a&&last&&/^c\dw\d\.html#[\w-]+$/.test(last.href)){a.href=last.href;a.innerHTML='Continue reading <span>'+escH(last.week)+': '+escH(last.title)+'</span>';a.hidden=false}
 const s=document.getElementById('find');if(s)s.addEventListener('click',()=>openSearch())}

/* Search across every page (search.json is written by the build) */
{let dlg=null,docs=null,sel=0,hits=[];
 const norm=s=>s.toLowerCase();
 const build=()=>{dlg=el('dialog',{class:'search','aria-label':'Search the handbook'});
  dlg.innerHTML='<form method="dialog">'+ICON.search+'<input type="search" placeholder="Search the handbook, e.g. feature scaling" aria-label="Search the handbook" autocomplete="off" spellcheck="false"><button class="close" value="close">Esc</button></form><ul role="listbox" aria-label="Results"></ul>';
  document.body.append(dlg);
  const inp=dlg.querySelector('input'),ul=dlg.querySelector('ul');
  const mark=(s,terms)=>{let h=escH(s);for(const t of terms)if(t)h=h.replace(new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi'),'<mark>$1</mark>');return h};
  const draw=()=>{const q=norm(inp.value.trim());ul.innerHTML='';hits=[];sel=0;
   if(!docs){ul.innerHTML='<li class="none">Loading…</li>';return}
   if(!q){ul.innerHTML='<li class="none">Type a word or two: “sigmoid”, “learning rate”, “np.dot”.</li>';return}
   const terms=q.split(/\s+/).filter(Boolean);
   for(const d of docs){const T=norm(d.t+' '+d.l),X=norm(d.x);if(!terms.every(t=>T.includes(t)||X.includes(t)))continue;
    let sc=T.includes(q)?40:0;for(const t of terms){if(T.includes(t))sc+=10;sc+=Math.min(5,X.split(t).length-1)}hits.push([sc,d])}
   hits.sort((a,b)=>b[0]-a[0]);hits=hits.slice(0,24).map(h=>h[1]);
   if(!hits.length){ul.innerHTML='<li class="none">Nothing found. Try a shorter or different word.</li>';return}
   hits.forEach((d,i)=>{const X=norm(d.x);let at=-1;for(const t of terms){at=X.indexOf(t);if(at>=0)break}
    const snip=at<0?d.x.slice(0,150):(at>60?'…':'')+d.x.slice(Math.max(0,at-60),at+110)+(at+110<d.x.length?'…':'');
    const li=el('li',{role:'presentation'});const a=el('a',{href:d.p+'#'+d.id,role:'option','aria-selected':String(i===0)},'<span class="t">'+mark(d.l,terms)+'</span><span class="w">'+escH(d.w)+' · '+mark(d.t,terms)+'</span><span class="s">'+mark(snip,terms)+'</span>');
    a.addEventListener('click',()=>dlg.close());li.append(a);ul.append(li)})};
  const move=k=>{const as=ul.querySelectorAll('a');if(!as.length)return;sel=(sel+k+as.length)%as.length;as.forEach((a,i)=>a.setAttribute('aria-selected',String(i===sel)));as[sel].scrollIntoView({block:'nearest'})};
  inp.addEventListener('input',draw);
  inp.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();move(1)}else if(e.key==='ArrowUp'){e.preventDefault();move(-1)}else if(e.key==='Enter'){e.preventDefault();const a=ul.querySelectorAll('a')[sel];if(a){dlg.close();location.href=a.href}}});
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  fetch(new URL('../search.json',SCRIPT_URL)).then(r=>r.json()).then(j=>{docs=j;draw()}).catch(()=>{ul.innerHTML='<li class="none">Search couldn’t load. Check your connection and try again.</li>'});
  draw()};
 openSearch=()=>{if(!dlg)build();dlg.showModal();const inp=dlg.querySelector('input');inp.select();inp.focus()};
 document.addEventListener('keydown',e=>{const t=e.target;if(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
  if(e.key==='/'||(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey))){e.preventDefault();openSearch()}})}

/* Colour-coded symbols: after KaTeX has drawn the maths, tag w, b, x and α so each keeps one colour */
const SYM={w:'w',W:'w',b:'b',x:'x',X:'x','α':'a'},NAMES={w:'weights',b:'bias',x:'input features',a:'learning rate'};
const tagMath=()=>{const found=new Set();
 for(const e of document.querySelectorAll('.katex .mathnormal,.katex .mathbf,.katex .boldsymbol')){const k=SYM[e.textContent];if(k){e.classList.add('sym','sym-'+k);found.add(k)}}
 const lede=document.querySelector('.hero .lede');
 if(nav&&lede&&found.size){const key=el('div',{class:'symkey'},'<span>Each symbol keeps its colour on this page:</span>');
  for(const k of ['w','b','x','a'])if(found.has(k))key.append(el('span',{'data-sym':k},'<i class="sym sym-'+k+'">'+(k==='a'?'α':k)+'</i>'+NAMES[k]));
  lede.after(key)}};
document.addEventListener('DOMContentLoaded',()=>setTimeout(tagMath,0));
document.addEventListener('pointerover',e=>{const s=e.target.closest&&e.target.closest('.sym,[data-sym]');const k=s?(s.dataset.sym||(s.className.match(/sym-(\w)/)||[])[1]):null;
 if(k){if(root.dataset.hl!==k)root.dataset.hl=k}else if(root.dataset.hl)delete root.dataset.hl});

/* Step-through figures: the figure, then one step at a time with Previous and Next */
for(const st of document.querySelectorAll('.steps')){
 const pane=st.querySelector(':scope > [data-fig]'),ol=st.querySelector(':scope > ol'),items=ol?[...ol.children].filter(li=>li.tagName==='LI'):[];
 if(!pane||!items.length)continue;
 st.classList.add('ready');const box=el('div',{class:'stepbox'});ol.before(box);box.append(ol);
 const sn=el('div',{class:'stepnav'}),dots=el('div',{class:'dots',role:'group','aria-label':'Steps'}),live=el('span',{class:'small','aria-live':'polite'});
 const prev=el('button',{type:'button'},'Previous'),next=el('button',{type:'button',class:'primary'},'Next');
 const db=items.map((li,i)=>{const b=el('button',{type:'button','aria-label':'Step '+(i+1)+': '+((li.querySelector('b')||li).textContent.trim().replace(/\.$/,''))},String(i+1));b.addEventListener('click',()=>show(i));dots.append(b);return b});
 sn.append(dots,prev,next);box.append(sn,live);
 let i=0;
 const apply=o=>{if(pane.figSet)pane.figSet(o);else pane.addEventListener('fig:ready',()=>pane.figSet(o),{once:true})};
 function show(k){i=k;items.forEach((li,j)=>li.classList.toggle('on',j===k));db.forEach((b,j)=>j===k?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  prev.disabled=k===0;next.textContent=k===items.length-1?'Start again':'Next';live.textContent='';
  let o={};try{o=JSON.parse(items[k].dataset.show||'{}')}catch(e){}apply(o)}
 prev.addEventListener('click',()=>{if(i>0){show(i-1);live.textContent='Step '+(i+1)+' of '+items.length}});
 next.addEventListener('click',()=>{show(i===items.length-1?0:i+1);live.textContent='Step '+(i+1)+' of '+items.length});
 show(0)}
}
{
const X=[1,2,3],Y=[1,2,3],M=3;
const J=w=>X.reduce((s,x,i)=>s+(w*x-Y[i])**2,0)/(2*M);
const dJ=w=>X.reduce((s,x,i)=>s+(w*x-Y[i])*x,0)/M;
const $=id=>document.getElementById(id);
const fmt=v=>{if(!isFinite(v))return'∞';const r=Math.abs(v)<0.005?0:v;return(r<0?'−':'')+Math.abs(r).toFixed(2)};
const W0=2.4;
let w=W0,alpha=0.1,trail=[],steps=0,timer=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const svgL=$('figL'),svgR=$('figR');
if(svgL){
function cross(x,y,s,c){return `<path d="M${x-s} ${y-s}L${x+s} ${y+s}M${x-s} ${y+s}L${x+s} ${y-s}" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`}
function drawL(){
 const W=svgL.clientWidth,H=svgL.clientHeight;if(!W||!H)return;
 const l=34,r=12,t=12,b=30,x0=0,x1=3.5,y0=-1,y1=3.5;
 const sx=x=>l+(x-x0)/(x1-x0)*(W-l-r),sy=y=>t+(y1-y)/(y1-y0)*(H-t-b);
 let s=`<defs><clipPath id="cpL"><rect x="${l}" y="${t}" width="${W-l-r}" height="${H-t-b}"/></clipPath></defs>`;
 for(const v of [0,1,2,3]){s+=`<line x1="${l}" x2="${W-r}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--rule)"/><text x="${l-8}" y="${sy(v)+4}" text-anchor="end">${v}</text><text x="${sx(v)}" y="${H-8}" text-anchor="middle">${v}</text>`}
 s+=`<line x1="${sx(0)}" x2="${sx(0)}" y1="${t}" y2="${H-b}" stroke="var(--muted)"/><line x1="${l}" x2="${W-r}" y1="${sy(0)}" y2="${sy(0)}" stroke="var(--muted)"/>`;
 s+=`<text x="${W-r}" y="${H-b-6}" text-anchor="end">x</text><text x="${l+6}" y="${t+12}">y</text>`;
 s+=`<g clip-path="url(#cpL)">`;
 X.forEach((x,i)=>{s+=`<line x1="${sx(x)}" x2="${sx(x)}" y1="${sy(Y[i])}" y2="${sy(w*x)}" stroke="var(--err)" stroke-width="2" stroke-dasharray="5 4"/>`});
 s+=`<line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(x1)}" y2="${sy(w*x1)}" stroke="var(--acc)" stroke-width="3"/></g>`;
 X.forEach((x,i)=>{s+=cross(sx(x),sy(Y[i]),6,'var(--ink)')});
 svgL.innerHTML=s;
}
function drawR(){
 const W=svgR.clientWidth,H=svgR.clientHeight;if(!W||!H)return;
 const l=34,r=12,t=12,b=30,w0=-0.75,w1=2.75,j0=0,j1=6;
 const sx=v=>l+(v-w0)/(w1-w0)*(W-l-r),sy=v=>t+(j1-v)/(j1-j0)*(H-t-b);
 let s=`<defs><clipPath id="cpR"><rect x="${l}" y="${t-6}" width="${W-l-r}" height="${H-t-b+6}"/></clipPath></defs>`;
 for(const v of [0,2,4,6]){s+=`<line x1="${l}" x2="${W-r}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--rule)"/><text x="${l-8}" y="${sy(v)+4}" text-anchor="end">${v}</text>`}
 const ticks=W<420?[0,1,2]:[-0.5,0,0.5,1,1.5,2,2.5];
 for(const v of ticks){s+=`<text x="${sx(v)}" y="${H-8}" text-anchor="middle">${String(v).replace('-','−')}</text>`}
 s+=`<text x="${W-r}" y="${H-b-6}" text-anchor="end">w</text>`;
 let d='';for(let k=0;k<=120;k++){const v=w0+(w1-w0)*k/120;d+=(k?'L':'M')+sx(v).toFixed(1)+' '+sy(J(v)).toFixed(1)}
 s+=`<g clip-path="url(#cpR)"><path d="${d}" fill="none" stroke="var(--err)" stroke-width="2.5"/>`;
 s+=`<line x1="${sx(1)}" x2="${sx(1)}" y1="${sy(0)}" y2="${sy(0.9)}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
 const pts=[...trail,w];
 if(pts.length>1){s+=`<path d="${pts.map((v,k)=>(k?'L':'M')+sx(v).toFixed(1)+' '+sy(J(v)).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="1.5" opacity=".7"/>`}
 trail.forEach(v=>{s+=`<circle cx="${sx(v)}" cy="${sy(J(v))}" r="4" fill="var(--panel)" stroke="var(--acc)" stroke-width="2"/>`});
 s+=`<circle cx="${sx(w)}" cy="${sy(J(w))}" r="7" fill="var(--acc)"/></g>`;
  svgR.innerHTML=s;
}
function readout(){
 const d=dJ(w);$('rw').textContent=fmt(w);$('rj').textContent=fmt(J(w));$('rd').textContent=fmt(d);$('rs').textContent=fmt(-alpha*d);
 if($('w').value!=String(w)&&isFinite(w))$('w').value=Math.max(-0.5,Math.min(2.5,w));
}
function draw(){drawL();drawR();readout()}
function say(t){$('status').textContent=t}
function step(){
 if(!isFinite(w)||Math.abs(w)>50){say('w has run off to infinity: gradient descent diverged. Press Reset.');return false}
 const d=dJ(w),j0=J(w);trail.push(w);w=w-alpha*d;steps++;const j1=J(w);
 let t=`Step ${steps}: the slope is ${fmt(d)}, which is ${d>0?'positive, so w moves left':'negative, so w moves right'} by ${fmt(Math.abs(alpha*d))}. The cost ${j1<j0?'fell':'rose'} to ${fmt(j1)}.`;
 if(j1>j0)t+=' The step overshot the minimum, so α is too large.';
 else if(Math.abs(w-1)<0.005)t+=' Converged: w ≈ 1, the best line.';
 if(w<-0.75||w>2.75)t+=' The point is now off the chart.';
 say(t);draw();return true;
}
function stop(){if(timer){clearInterval(timer);timer=null}}
$('step').addEventListener('click',()=>{stop();step()});
$('run').addEventListener('click',()=>{stop();if(reduce){for(let k=0;k<10;k++)if(!step())break;return}let k=0;timer=setInterval(()=>{if(!step()||++k>=10)stop()},300)});
$('reset').addEventListener('click',()=>{stop();w=W0;trail=[];steps=0;say('Reset to w = 2.40. Take a step to start gradient descent.');draw()});
$('w').addEventListener('input',e=>{stop();w=+e.target.value;trail=[];steps=0;say(`w set by hand to ${fmt(w)}, so the cost is ${fmt(J(w))}. Take a step and gradient descent will move it towards w = 1.`);draw()});
document.querySelectorAll('.seg button').forEach(bt=>bt.addEventListener('click',()=>{stop();alpha=+bt.dataset.a;document.querySelectorAll('.seg button').forEach(o=>o.setAttribute('aria-pressed',o===bt?'true':'false'));say(`Learning rate set to ${bt.dataset.a}. Take a few steps to see how it moves.`);readout()}));
step();step();
say('Two steps already taken from w = 2.40 with α = 0.1. Each one moved w left, down the slope, and the steps are getting smaller. Keep stepping, or drag w to the left of 1 and try again.');
const roL=new ResizeObserver(drawL);roL.observe(svgL);
const roR=new ResizeObserver(drawR);roR.observe(svgR);
draw();
}
document.querySelectorAll('pre').forEach(p=>{const bt=document.createElement('button');bt.type='button';bt.textContent='Copy';bt.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(p.querySelector('code').innerText);bt.textContent='Copied'}catch(e){bt.textContent='Select and copy'}setTimeout(()=>bt.textContent='Copy',1600)});p.appendChild(bt)});

/* Run Python in the page: Pyodide in a background worker */
const PYBASE='https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const cells=[];let worker=null,busy=null,seq=0;
const addText=(c,s,err)=>{if(c.n>60000)return;c.n+=s.length;if(c.n>60000)s+='\n… output cut off here';const k=err?'e':'o';let d=c.out.lastElementChild;if(!d||d.dataset.k!==k){d=document.createElement('div');d.className='o'+(err?' e':'');d.dataset.k=k;c.out.append(d)}d.textContent+=s};
const stopWorker=()=>{if(worker){worker.terminate();worker=null}};
const finish=(c,msg)=>{busy=null;c.btn.textContent='Run';cells.forEach(o=>o.btn.disabled=false);c.st.textContent=msg};
const onPy=({data:d})=>{const c=busy;if(!c||d.id!==c.id)return;
 if(d.t==='stage')c.st.textContent=d.s;
 else if(d.t==='out'||d.t==='err')addText(c,d.s,d.t==='err');
 else if(d.t==='fig'){const im=new Image();im.alt='Plot drawn by the code';im.src='data:image/png;base64,'+d.s;c.out.append(im)}
 else if(d.t==='done'){const ok=d.s[0],val=d.s[1];if(val!=null){const v=document.createElement('div'),l=document.createElement('span');v.className='o v';l.textContent='Out: ';v.append(l,String(val));c.out.append(v)}finish(c,ok?(c.out.childNodes.length?'Done.':'Done. Nothing was printed: add print(…) to see a value.'):'Finished with an error, shown below.')}
 else if(d.t==='blocked'){stopWorker();addText(c,'Python can’t run in this viewer yet: it blocks the download Python needs. Until that’s fixed, copy the code into Google Colab or a Jupyter notebook to run it.',true);finish(c,'')}
 else if(d.t==='fail'){stopWorker();addText(c,'Python could not run: '+d.s+'\nIt downloads from cdn.jsdelivr.net, so check your connection and try again.',true);finish(c,'')}};
const startWorker=()=>{worker=new Worker(new URL('py-worker.js',SCRIPT_URL),{type:'module'});worker.onmessage=onPy;
 worker.onerror=e=>{e.preventDefault();const c=busy;stopWorker();if(c){addText(c,'Python could not load in this viewer. It downloads from cdn.jsdelivr.net, so check your connection and try again.'+(e.message?'\n('+e.message+')':''),true);finish(c,'')}};};
const run=c=>{if(busy)return;c.out.replaceChildren();c.n=0;
 try{if(!worker)startWorker()}catch(e){addText(c,'Python could not start in this viewer: '+e.message,true);return}
 busy=c;c.id=++seq;c.btn.textContent='Stop';cells.forEach(o=>{if(o!==c)o.btn.disabled=true});c.st.textContent='Starting…';
 worker.postMessage({t:'run',id:c.id,base:PYBASE,code:c.code.innerText.replace(/ /g,' ')})};
// Each week page's code is also built into a notebook that runs in JupyterLite (build/notebooks.py).
const NB=(m=>m?'../lab/notebooks/index.html?path='+m[1]+'.ipynb':'')(location.pathname.match(/(c\dw\d)\.html$/));
const NBFILE=NB?'../lab/files/'+location.pathname.match(/(c\dw\d)\.html$/)[1]+'.ipynb':'';
document.querySelectorAll('pre').forEach(p=>{const code=p.querySelector('code');if(!code)return;
 if(p.dataset.run==='colab'){const bar=document.createElement('div');bar.className='run';bar.innerHTML='<span class="st">TensorFlow doesn’t run in the browser. Copy this into <a href="https://colab.research.google.com/" target="_blank" rel="noopener">Google Colab</a>, which has it installed, or download the notebook.</span>';if(NB){const a=document.createElement('a');a.className='nb';a.href=NBFILE;a.download='';a.textContent='Download notebook';bar.appendChild(a)}p.after(bar);return}
 code.setAttribute('contenteditable','plaintext-only');code.setAttribute('spellcheck','false');code.setAttribute('autocapitalize','off');code.setAttribute('autocorrect','off');code.setAttribute('aria-label','Python code. Edit it, then press Shift + Enter or the Run button.');
 const bar=document.createElement('div');bar.className='run';
 bar.innerHTML='<button type="button" class="primary" title="Run this cell (Shift + Enter)">Run</button><button type="button" hidden>Reset code</button><span class="st" aria-live="polite"></span>';
 if(NB){const a=document.createElement('a');a.className='nb';a.href=NB;a.textContent='Open as a notebook';bar.appendChild(a)}
 const out=document.createElement('div');out.className='out';out.setAttribute('aria-live','polite');
 p.after(bar,out);
 const c={code,btn:bar.children[0],reset:bar.children[1],st:bar.children[2],out,orig:code.textContent,id:0,n:0};cells.push(c);
 c.btn.addEventListener('click',()=>{if(busy===c){stopWorker();addText(c,'Stopped. Python was restarted, so variables from earlier runs are gone.',true);finish(c,'')}else run(c)});
 c.reset.addEventListener('click',()=>{code.textContent=c.orig;c.reset.hidden=true;code.focus()});
 code.addEventListener('input',()=>{c.reset.hidden=code.innerText.replace(/\s+$/,'')===c.orig.replace(/\s+$/,'')});
 let esc=false;
 code.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.shiftKey||e.ctrlKey||e.metaKey)){e.preventDefault();if(!busy)run(c);return}
  if(e.key==='Escape'){esc=true;return}
  if(e.key==='Tab'&&!esc&&!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();document.execCommand('insertText',false,'    ')}
  esc=false});
});

/* Interactive figures: each page describes them in JSON (data-fig), assets/figures.js draws them. */
if(document.querySelector('[data-fig]')){const sc=document.createElement('script');sc.src=new URL('figures.js',SCRIPT_URL).href;document.body.appendChild(sc)}
}
