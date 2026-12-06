/* Shared script for every handbook page. Each figure starts only on the page that has it. */
const SCRIPT_URL=document.currentScript?document.currentScript.src:location.href;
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
document.querySelectorAll('pre').forEach(p=>{const code=p.querySelector('code');if(!code)return;
 code.setAttribute('contenteditable','plaintext-only');code.setAttribute('spellcheck','false');code.setAttribute('autocapitalize','off');code.setAttribute('autocorrect','off');code.setAttribute('aria-label','Python code. Edit it, then press Shift + Enter or the Run button.');
 const bar=document.createElement('div');bar.className='run';
 bar.innerHTML='<button type="button" class="primary">Run</button><button type="button" hidden>Reset code</button><span class="st" aria-live="polite"></span>';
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

const probes={};for(const k of ['acc','soft','err','ink','panel','muted']){const sp=document.createElement('span');sp.style.cssText=`color:var(--${k});display:none`;document.body.appendChild(sp);probes[k]=sp}
const C={};
const toRGB=str=>{const n=(str.match(/-?[\d.]+/g)||['0','0','0']).slice(0,3).map(Number);return str.startsWith('color(')?n.map(v=>v*255):n};
const readC=()=>{for(const k in probes)C[k]=toRGB(getComputedStyle(probes[k]).color)};
readC();
const rgba=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const mixC=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const tickf=v=>String(Math.round(v*10)/10).replace('-','−');
function View3D(cv,o){
 const st={yaw:o.yaw??-0.7,pitch:o.pitch??0.6};
 const N=o.N||36;
 const nx=x=>(x-o.xr[0])/(o.xr[1]-o.xr[0])*2-1,ny=y=>(y-o.yr[0])/(o.yr[1]-o.yr[0])*2-1,nz=z=>(Math.min(Math.max(z,o.zr[0]),o.zr[1])-o.zr[0])/(o.zr[1]-o.zr[0])*1.1-0.55;
 const G=[];let zmin=Infinity,zmax=-Infinity;
 for(let i=0;i<=N;i++){G[i]=[];for(let j=0;j<=N;j++){const x=o.xr[0]+(o.xr[1]-o.xr[0])*i/N,y=o.yr[0]+(o.yr[1]-o.yr[0])*j/N,z=o.f(x,y);G[i][j]=[nx(x),ny(y),nz(z),z];zmin=Math.min(zmin,z);zmax=Math.max(zmax,z)}}
 let s=1,cx=0,cy=0;
 const proj=(X,Y,Z)=>{const ca=Math.cos(st.yaw),sa=Math.sin(st.yaw),ce=Math.cos(st.pitch),se=Math.sin(st.pitch),X1=X*ca-Y*sa,Y1=X*sa+Y*ca;return[cx+s*X1,cy-s*(Z*ce+Y1*se),Y1*ce-Z*se]};
 const P3=(x,y,z)=>proj(nx(x),ny(y),nz(z));
 const LT=[-0.35,-0.45,0.82];
 const label=(ctx,t,x,y,col,al)=>{ctx.textAlign=al||'center';const tw=ctx.measureText(t).width,Wc=cv.clientWidth;x=al==='left'?Math.min(x,Wc-tw-4):Math.max(tw/2+4,Math.min(Wc-tw/2-4,x));ctx.lineWidth=4;ctx.strokeStyle=rgba(C.panel);ctx.strokeText(t,x,y);ctx.fillStyle=col||rgba(C.muted);ctx.fillText(t,x,y)};
 function draw(){
  const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
  const d=window.devicePixelRatio||1;
  if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
  const ctx=cv.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
  const pc=Math.cos(st.pitch),ps=Math.sin(st.pitch),top=0.62*pc+1.55*ps,bot=0.55*pc+1.6*ps;s=Math.min((W-16)/3.2,(H-34)/(top+bot));cx=W/2;cy=24+s*top+((H-34)-s*(top+bot))/2;
  ctx.font='13px Inter, sans-serif';ctx.textBaseline='middle';
  const fl=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([X,Y])=>proj(X,Y,-0.55));
  ctx.beginPath();fl.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
  ctx.fillStyle=rgba(C.ink,0.035);ctx.fill();ctx.strokeStyle=rgba(C.muted,0.7);ctx.lineWidth=1;ctx.stroke();
  const ey=Math.cos(st.yaw)>=0?-1:1,ex=Math.sin(st.yaw)>0?-1:1,a0=proj(-ex,-ey,-0.55),a1=proj(-ex,-ey,0.62);
  const upright=st.pitch<1.35;if(upright){ctx.beginPath();ctx.moveTo(a0[0],a0[1]);ctx.lineTo(a1[0],a1[1]);ctx.stroke()}
  const Q=[];
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
   const p=[G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]];
   const u=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],v=[p[3][0]-p[0][0],p[3][1]-p[0][1],p[3][2]-p[0][2]];
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],nl=Math.hypot(n[0],n[1],n[2])||1;
   const sh=0.72+0.28*Math.max(0,(n[0]*LT[0]+n[1]*LT[1]+n[2]*LT[2])/nl);
   const pr=p.map(q=>proj(q[0],q[1],q[2]));
   Q.push([pr,(pr[0][2]+pr[1][2]+pr[2][2]+pr[3][2])/4,(p[0][3]+p[1][3]+p[2][3]+p[3][3])/4,sh,p.map(c=>c[3])]);
  }
  Q.sort((a,b)=>b[1]-a[1]);
  for(const q of Q){
   const pr=q[0];let col;
   if(o.flat)col=C.acc;else{const t=Math.max(0,Math.min(1,(q[2]-zmin)/((zmax-zmin)||1)));col=mixC(C.acc,C.soft,Math.sqrt(t)*0.88)}
   col=col.map(c=>c*q[3]);
   ctx.beginPath();ctx.moveTo(pr[0][0],pr[0][1]);for(let k=1;k<4;k++)ctx.lineTo(pr[k][0],pr[k][1]);ctx.closePath();
   ctx.fillStyle=rgba(col,o.flat?0.32:1);ctx.fill();
   ctx.strokeStyle=o.flat?rgba(C.acc,0.5):rgba(col.map(c=>c*0.88));ctx.lineWidth=0.7;ctx.stroke();
   if(o.levels){const z=q[4];ctx.beginPath();for(const L of o.levels){const c=[];for(let k=0;k<4;k++){const a=z[k],b=z[(k+1)%4];if((a-L)*(b-L)<0){const t=(L-a)/(b-a),u=pr[k],v=pr[(k+1)%4];c.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t])}}for(let k=0;k+1<c.length;k+=2){ctx.moveTo(c[k][0],c[k][1]);ctx.lineTo(c[k+1][0],c[k+1][1])}}ctx.strokeStyle=rgba(C.ink,0.6);ctx.lineWidth=1.2;ctx.stroke()}
  }
  const tf=o.fmt||tickf;
  for(const k of [0,0.5,1]){
   const px=proj(-1+2*k,ey*1.15,-0.55);label(ctx,tf(o.xr[0]+(o.xr[1]-o.xr[0])*k),px[0],px[1]);
   if(Math.abs(-1+2*k-ey)>0.01){const py=proj(ex*1.15,-1+2*k,-0.55);label(ctx,tf(o.yr[0]+(o.yr[1]-o.yr[0])*k),py[0],py[1]);}
  }
  const lx=proj(0,ey*1.6,-0.55),ly=proj(ex*1.62,0,-0.55);
  label(ctx,o.lx,lx[0],lx[1],rgba(C.ink));label(ctx,o.ly,ly[0],ly[1],rgba(C.ink));if(upright)label(ctx,o.lz,a1[0],a1[1]-10,rgba(C.ink));
  if(o.overlay)o.overlay(ctx,P3,label);
 }
 let drag=null;
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,m:e.pointerType==='mouse'};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
 cv.addEventListener('pointermove',e=>{if(!drag)return;st.yaw+=(e.clientX-drag.x)*0.008;if(drag.m)st.pitch=Math.max(0.1,Math.min(Math.PI/2,st.pitch+(e.clientY-drag.y)*0.006));drag.x=e.clientX;drag.y=e.clientY;draw();if(o.onturn)o.onturn()});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(t,()=>{drag=null});
 cv.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowLeft')st.yaw-=0.15;else if(k==='ArrowRight')st.yaw+=0.15;else if(k==='ArrowUp')st.pitch=Math.min(Math.PI/2,st.pitch+0.1);else if(k==='ArrowDown')st.pitch=Math.max(0.1,st.pitch-0.1);else return;e.preventDefault();draw();if(o.onturn)o.onturn()});
 function to(y,p){
  const tw=2*Math.PI,dy=((st.yaw-y)%tw+tw*1.5)%tw-Math.PI;st.yaw=y+dy;
  if(reduce){st.yaw=y;st.pitch=p;draw();return}
  const y0=st.yaw,p0=st.pitch,t0=performance.now();
  const tick=now=>{const k=Math.min(1,(now-t0)/700),e=k<0.5?2*k*k:1-((-2*k+2)**2)/2;st.yaw=y0+(y-y0)*e;st.pitch=p0+(p-p0)*e;draw();if(k<1)requestAnimationFrame(tick)};
  requestAnimationFrame(tick);
 }
 const ro=new ResizeObserver(draw);ro.observe(cv);
 return{draw,to,P3};
}
const pathDraw=(ctx,P3,pts,col)=>{if(!pts.length)return;ctx.beginPath();pts.forEach((q,k)=>{const p=P3(q[0],q[1],q[2]);if(k)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1])});ctx.strokeStyle=rgba(col);ctx.lineWidth=2.2;ctx.stroke();const e=P3(...pts[pts.length-1]);ctx.beginPath();ctx.arc(e[0],e[1],6.5,0,7);ctx.fillStyle=rgba(col);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=rgba(C.panel);ctx.stroke()};
const dot=(ctx,p,col,r)=>{ctx.beginPath();ctx.arc(p[0],p[1],r||5.5,0,7);ctx.fillStyle=col;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=rgba(C.panel);ctx.stroke()};
function animate(len,setK,done){
 if(reduce){setK(len);if(done)done();return()=>{}}
 let id=0;const t0=performance.now();
 const tick=now=>{const k=Math.min(len,Math.floor((now-t0)/1000*50));setK(k);if(k<len)id=requestAnimationFrame(tick);else if(done)done()};
 id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
}

let bowl=null,hill=null,plane=null;
if($('c3bowl')){
/* Bowl: J(w,b) on the three points */
const Jb=(w,b)=>X.reduce((t,x,i)=>t+(w*x+b-Y[i])**2,0)/(2*M);
const gJb=(w,b)=>[X.reduce((t,x,i)=>t+(w*x+b-Y[i])*x,0)/M,X.reduce((t,x,i)=>t+(w*x+b-Y[i]),0)/M];
const bowlPath=[[2.6,1.6]];
{let w1=2.6,b1=1.6;for(let k=0;k<200;k++){const g=gJb(w1,b1);w1-=0.15*g[0];b1-=0.15*g[1];bowlPath.push([w1,b1])}}
const qf=t=>(14*Math.cos(t)**2+12*Math.cos(t)*Math.sin(t)+3*Math.sin(t)**2)/6;
const same=[];
for(const t of [0.25,1.2,2.2,3.3,4.3,5.4]){const r=Math.sqrt(1/qf(t)),w1=1+r*Math.cos(t),b1=r*Math.sin(t);if(w1>-1&&w1<3&&b1>-2&&b1<2&&same.length<3)same.push([w1,b1])}
let bowlK=0,stopBowl=()=>{};
bowl=View3D($('c3bowl'),{f:Jb,xr:[-1,3],yr:[-2,2],zr:[0,19.4],levels:[0.1,0.4,1,2,4,7,11,16],lx:'w',ly:'b',lz:'J(w,b)',overlay:(ctx,P3,label)=>{
 same.forEach(([w1,b1])=>dot(ctx,P3(w1,b1,Jb(w1,b1)),rgba(C.err)));
 const m0=P3(1,0,0);dot(ctx,m0,rgba(C.ink),4.5);
 pathDraw(ctx,P3,bowlPath.slice(0,bowlK+1).map(([w1,b1])=>[w1,b1,Jb(w1,b1)]),C.ink);
 if(bowlK===0){const p=P3(2.6,1.6,Jb(2.6,1.6));label(ctx,'start',p[0]+12,p[1],rgba(C.ink),'left')}
}});
const bowlRead=k=>{const[w1,b1]=bowlPath[k];$('bowlRead').textContent=k?`Step ${k}: w = ${fmt(w1)}, b = ${fmt(b1)}, J = ${Jb(w1,b1).toFixed(3)}${k===bowlPath.length-1?'. Settled at the minimum.':''}`:`Start: w = 2.60, b = 1.60, J = ${Jb(2.6,1.6).toFixed(2)}`};
bowlRead(0);
const setView=(top)=>{$('bTilt').setAttribute('aria-pressed',top?'false':'true');$('bTop').setAttribute('aria-pressed',top?'true':'false');bowl.to(top?0:-0.7,top?Math.PI/2:0.6)};
$('bTilt').addEventListener('click',()=>setView(false));
$('bTop').addEventListener('click',()=>setView(true));
$('bRoll').addEventListener('click',()=>{stopBowl();stopBowl=animate(bowlPath.length-1,k=>{bowlK=k;bowlRead(k);bowl.draw()})});

}
if($('c3hill')){
/* Hilly surface with two valleys */
const gs=(dx,dy,sg)=>Math.exp(-(dx*dx+dy*dy)/(2*sg*sg));
const Hf=(w,b)=>1.6+0.12*(w*w+b*b)-1.5*gs(w+1.0,b-0.5,0.5)-1.2*gs(w-1.05,b+0.55,0.45)+1.0*gs(w-0.05,b+0.05,0.42)+0.7*gs(w-0.4,b-1.35,0.4)+0.6*gs(w+0.7,b+1.3,0.45);
const hillRun=(w1,b1)=>{const p=[[w1,b1]];for(let k=0;k<300;k++){const e=1e-4,gw=(Hf(w1+e,b1)-Hf(w1-e,b1))/(2*e),gb=(Hf(w1,b1+e)-Hf(w1,b1-e))/(2*e);w1-=0.08*gw;b1-=0.08*gb;p.push([w1,b1])}return p};
const pA=hillRun(0.05,0.35),pB=hillRun(0.25,0.25);
let hillK=0,stopHill=()=>{};
hill=View3D($('c3hill'),{f:Hf,xr:[-2,2],yr:[-2,2],zr:[0.2,2.7],N:40,yaw:0.75,pitch:0.62,levels:[0.4,0.6,0.8,1,1.2,1.4,1.6,1.8,2,2.2,2.4],lx:'w',ly:'b',lz:'J(w,b)',overlay:(ctx,P3,label)=>{
 const A=pA.slice(0,hillK+1).map(([w1,b1])=>[w1,b1,Hf(w1,b1)]),B=pB.slice(0,hillK+1).map(([w1,b1])=>[w1,b1,Hf(w1,b1)]);
 pathDraw(ctx,P3,A,C.ink);pathDraw(ctx,P3,B,C.err);
 const a=P3(0.05,0.35,Hf(0.05,0.35)),b=P3(0.25,0.25,Hf(0.25,0.25));
 label(ctx,'A',a[0]-14,a[1]-12,rgba(C.ink));label(ctx,'B',b[0]+14,b[1]-12,rgba(C.err));
}});
const hillRead=k=>{if(k<pA.length-1){$('hillRead').textContent=k?`Step ${k} of ${pA.length-1}`:'';return}const a=pA[k],b=pB[k];$('hillRead').textContent=`A stopped at w = ${fmt(a[0])}, b = ${fmt(a[1])} with J = ${fmt(Hf(a[0],a[1]))}: the lowest valley, the global minimum. B stopped at w = ${fmt(b[0])}, b = ${fmt(b[1])} with J = ${fmt(Hf(b[0],b[1]))}: a local minimum only.`};
$('hRoll').addEventListener('click',()=>{stopHill();stopHill=animate(pA.length-1,k=>{hillK=k;hillRead(k);hill.draw()})});
$('hReset').addEventListener('click',()=>{stopHill();hillK=0;hillRead(0);hill.draw()});

}
if($('c3plane')){
/* Plane for two features */
const HS=[[2104,5,460],[1416,3,232],[1534,3,315],[852,2,178]];
const pl=(x1,x2)=>0.1103*x1+50.1867*x2-29.7574;
plane=View3D($('c3plane'),{f:pl,flat:true,N:8,xr:[700,2300],yr:[1,5],zr:[80,500],yaw:-0.55,pitch:0.42,lx:'size (sq ft)',ly:'bedrooms',lz:'price ($1000s)',fmt:v=>String(Math.round(v)),overlay:(ctx,P3)=>{
 HS.forEach(([x1,x2,y])=>{const a=P3(x1,x2,pl(x1,x2)),b=P3(x1,x2,y);ctx.beginPath();ctx.setLineDash([5,4]);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=rgba(C.ink,0.75);ctx.lineWidth=1.6;ctx.stroke();ctx.setLineDash([]);dot(ctx,b,rgba(C.err),6)});
}});

}
const views3=[bowl,hill,plane].filter(Boolean);
const refresh=()=>{readC();views3.forEach(v=>v.draw())};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',refresh);
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
}
