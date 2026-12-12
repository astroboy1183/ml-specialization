/* Declarative figures for the handbook. A page describes a figure in JSON and this script
   draws it, so new figures need no JavaScript. See FIGURES.md for the spec.

   <div class="pane f3" data-fig="3d|2d|net">
   <script type="application/json">{ ...spec... }</script>
   <small>Caption.</small>
   </div>

   Formulas in a spec ("f": "(w*x+b-y)^2") are parsed by the small compiler below, which only
   knows numbers, + - * / ^, brackets, the spec's own names and a fixed list of maths
   functions. Anything else is an error shown in the figure, never code that runs. */
(()=>{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- formulas ---------- */
const FN={exp:Math.exp,log:Math.log,ln:Math.log,log10:Math.log10,sqrt:Math.sqrt,abs:Math.abs,sin:Math.sin,cos:Math.cos,tan:Math.tan,tanh:Math.tanh,min:Math.min,max:Math.max,pow:Math.pow,floor:Math.floor,round:Math.round,sign:Math.sign,
 sigmoid:z=>1/(1+Math.exp(-z)),relu:z=>Math.max(0,z),clip:(v,a,b)=>Math.min(b,Math.max(a,v)),step:z=>z>=0?1:0};
const CONST={pi:Math.PI,e:Math.E};
function compile(src,names,data){
 src=String(src);const toks=[],re=/\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|(\*\*|[-+*/^(),]))/y;
 let at=0;while(true){re.lastIndex=at;if(/^\s*$/.test(src.slice(at)))break;const m=re.exec(src);if(!m)throw Error(`can't read “${src}” at “${src.slice(at,at+12)}”`);at=re.lastIndex;toks.push(m[1]!=null?{n:m[1]}:m[2]!=null?{id:m[2]}:{op:m[3]==='**'?'^':m[3]})}
 let i=0,inSum=false;const cols=data?Object.keys(data):[];
 const peek=()=>toks[i],eat=op=>{if(toks[i]&&toks[i].op===op){i++;return true}return false};
 const need=op=>{if(!eat(op))throw Error(`expected “${op}” in “${src}”`)};
 function expr(){let a=term();for(;;){if(eat('+'))a=`(${a}+${term()})`;else if(eat('-'))a=`(${a}-${term()})`;else return a}}
 function term(){let a=unary();for(;;){if(eat('*'))a=`(${a}*${unary()})`;else if(eat('/'))a=`(${a}/${unary()})`;else return a}}
 function unary(){if(eat('-'))return`(-${unary()})`;if(eat('+'))return unary();return power()}
 function power(){const a=atom();if(eat('^'))return`Math.pow(${a},${unary()})`;return a}
 function atom(){const t=toks[i++];if(!t)throw Error(`“${src}” ends too early`);
  if(t.n!=null)return`(${t.n})`;
  if(t.op==='('){const a=expr();need(')');return a}
  if(t.id!=null){const id=t.id;
   if(peek()&&peek().op==='('){i++;
    if(id==='sum'||id==='mean'){if(!data)throw Error(`${id}() needs "data" in the spec`);if(inSum)throw Error(`${id}() can't be nested`);inSum=true;const a=expr();inSum=false;need(')');return`${id==='sum'?'S':'A'}(v,function(v){return ${a}})`}
    if(!(id in FN))throw Error(`unknown function ${id}() in “${src}”`);
    const args=[];if(!eat(')')){do args.push(expr());while(eat(','));need(')')}return`F.${id}(${args.join(',')})`}
   if(names.has(id))return`v[${JSON.stringify(id)}]`;
   if(inSum&&cols.includes(id))return`v[${JSON.stringify(id)}]`;
   if(id in CONST)return`(${CONST[id]})`;
   if(cols.includes(id))throw Error(`data column ${id} can only be used inside sum() or mean()`);
   throw Error(`unknown name “${id}” in “${src}”`)}
  throw Error(`unexpected “${t.op}” in “${src}”`)}
 const js=expr();if(i<toks.length)throw Error(`unexpected “${toks[i].op||toks[i].id||toks[i].n}” in “${src}”`);
 const n=data?data[cols[0]].length:0;
 const S=(v,g)=>{let t=0;const w=Object.create(v);for(let r=0;r<n;r++){for(const c of cols)w[c]=data[c][r];t+=g(w)}return t};
 const A=(v,g)=>S(v,g)/n;
 const f=new Function('v','F','S','A',`return ${js};`);
 return v=>f(v,FN,S,A);
}

/* ---------- shared bits ---------- */
const h=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=(v,d=2)=>{if(v===Infinity)return'∞';if(v===-Infinity)return'−∞';if(!isFinite(v))return'–';const r=Math.abs(v)<0.5*10**-d?0:v;return(r<0?'−':'')+Math.abs(r).toFixed(d)};
const tickf=v=>{const a=Math.abs(v);const s=a>=1000?String(Math.round(v)):a>=10?String(+v.toFixed(1)):String(+v.toFixed(2));return s.replace('-','−')};
function ticks(a,b,n=5){const span=b-a;if(!(span>0))return[a];const s0=span/n,mag=10**Math.floor(Math.log10(s0)),e=s0/mag,st=(e>=7.5?10:e>=3.5?5:e>=1.5?2:1)*mag,t=[];for(let v=Math.ceil(a/st-1e-9)*st;v<=b+1e-9*span;v+=st)t.push(+v.toFixed(10));return t}
/* Step-through pages (.steps in handbook.js) drive a figure through pane.figSet(state). */
function glide(from,to,setK,done){if(!isFinite(from)||from>to||reduce){done();return()=>{}}const t0=performance.now(),dur=Math.min(1600,50*(to-from));let id=0;const tick=now=>{const e=dur>0?Math.min(1,(now-t0)/dur):1;setK(Math.round(from+(to-from)*e));if(e<1)id=requestAnimationFrame(tick);else done()};id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)}
function setParams(o,P,parts){let ch=false;for(const k in o)if(k in P){P[k]=+o[k];const c=parts.inputs[k];if(c){c.r.value=o[k];c.out.textContent=fmt(P[k],c.d)}ch=true}return ch}
const probes={};
for(const k of ['acc','err','ink','muted','panel','soft','alt','rule','bg']){const sp=h('span');sp.style.cssText=`color:var(--${k});display:none`;document.body.appendChild(sp);probes[k]=sp}
const C={};
const toRGB=str=>{const n=(str.match(/-?[\d.]+/g)||['0','0','0']).slice(0,3).map(Number);return str.startsWith('color(')?n.map(v=>v*255):n};
const readC=()=>{for(const k in probes)C[k]=toRGB(getComputedStyle(probes[k]).color)};readC();
const rgba=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const mixC=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const col=(name,fallback='acc')=>C[name]||C[fallback];
function animate(len,setK,done){if(reduce||len<=0){setK(len);if(done)done();return()=>{}}let id=0;const t0=performance.now();const tick=now=>{const k=Math.min(len,Math.floor((now-t0)/1000*50));setK(k);if(k<len)id=requestAnimationFrame(tick);else if(done)done()};id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)}
/* Marching squares: segments where a grid of values crosses level L, in grid coordinates. */
function iso(V,nx,ny,L){const seg=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const q=[[i,j,V[i][j]],[i+1,j,V[i+1][j]],[i+1,j+1,V[i+1][j+1]],[i,j+1,V[i][j+1]]],c=[];for(let k=0;k<4;k++){const a=q[k],b=q[(k+1)%4];if(!isFinite(a[2])||!isFinite(b[2]))continue;if((a[2]>=L)!==(b[2]>=L)){const t=(L-a[2])/(b[2]-a[2]);c.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}for(let k=0;k+1<c.length;k+=2)seg.push([c[k],c[k+1]])}return seg}
/* Gradient descent on f(x, y) with numerical derivatives. */
function descend(f,v,xv,yv,from,alpha,steps,xr,yr){const p=[[from[0],from[1]]];let x=from[0],y=from[1];const ex=(xr[1]-xr[0])*1e-5,ey=(yr[1]-yr[0])*1e-5;for(let k=0;k<steps;k++){const at=(a,b)=>{v[xv]=a;v[yv]=b;return f(v)};const gx=(at(x+ex,y)-at(x-ex,y))/(2*ex),gy=(at(x,y+ey)-at(x,y-ey))/(2*ey);x-=alpha*gx;y-=alpha*gy;if(!isFinite(x)||!isFinite(y)||Math.abs(x)>1e6||Math.abs(y)>1e6)break;p.push([x,y])}return p}

/* Sliders, buttons, readouts and the status line under a figure. */
function controls(pane,spec,names,data,redraw){
 const P={};for(const p of spec.params||[]){P[p.name]=p.value??p.min;names.add(p.name)}
 const parts={bar:h('div','bar'),ctl:h('div','ctl'),read:h('div','read'),st:h('p','small'),inputs:{}};
 parts.st.setAttribute('aria-live','polite');
 for(const p of spec.params||[]){const lab=h('label');const sp=h('span',null,p.label||p.name);const r=h('input');r.type='range';r.min=p.min;r.max=p.max;r.step=p.step??(p.max-p.min)/100;r.value=P[p.name];const out=h('output',null,fmt(P[p.name],p.digits??2));lab.append(sp,r,out);parts.ctl.append(lab);parts.inputs[p.name]={r,out,d:p.digits??2};
  r.addEventListener('input',()=>{P[p.name]=+r.value;out.textContent=fmt(P[p.name],p.digits??2);redraw(true)})}
 const reads=(spec.readout||[]).map(r=>{const d=h('div');const b=h('b');d.append(document.createTextNode(r.label),b);parts.read.append(d);return{fn:compile(r.f,names,data),b,dg:r.digits??2}});
 parts.update=v=>{for(const r of reads){let x;try{x=r.fn(v)}catch(e){x=NaN}r.b.textContent=fmt(x,r.dg)}};
 return{P,parts};
}
function place(pane,nodes){const cap=pane.querySelector(':scope > small');for(const n of nodes){if(!n)continue;if(n.classList&&(n.classList.contains('bar')||n.classList.contains('ctl')||n.classList.contains('read'))&&!n.childNodes.length)continue;cap?pane.insertBefore(n,cap):pane.append(n)}}

/* ---------- 3D surfaces ---------- */
function fig3d(pane,spec){const stepped=!!pane.closest('.steps');
 const xa=spec.x||{},ya=spec.y||{},za=spec.z||{},xv=xa.var||'x',yv=ya.var||'y',xr=xa.range||[-1,1],yr=ya.range||[-1,1];
 const data=spec.data||null,names=new Set([xv,yv,'m']);
 const box=h('div','fig3'),cv=h('canvas');cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label',(spec.alt||'Interactive 3D plot')+'. Drag or use the arrow keys to turn it.');box.append(cv);
 let redraw=()=>{};const {P,parts}=controls(pane,spec,names,data,(again)=>redraw(again));
 const v={...P,m:data?data[Object.keys(data)[0]].length:0};
 const surfaces=(spec.surfaces||[{f:spec.f}]).map(s=>({...s,fn:compile(s.f,names,data)}));
 const N=spec.N||36;
 let zr=za.range,G=[];
 const st={yaw:spec.view?.yaw??-0.7,pitch:spec.view?.pitch??0.6};
 const nx=x=>(x-xr[0])/(xr[1]-xr[0])*2-1,ny=y=>(y-yr[0])/(yr[1]-yr[0])*2-1,nz=z=>(Math.min(Math.max(z,zr[0]),zr[1])-zr[0])/(zr[1]-zr[0])*1.1-0.55;
 const grid=()=>{Object.assign(v,P);let lo=Infinity,hi=-Infinity;G=surfaces.map(s=>{const g=[];for(let i=0;i<=N;i++){g[i]=[];for(let j=0;j<=N;j++){const x=xr[0]+(xr[1]-xr[0])*i/N,y=yr[0]+(yr[1]-yr[0])*j/N;v[xv]=x;v[yv]=y;let z;try{z=s.fn(v)}catch(e){z=NaN}g[i][j]=z;if(isFinite(z)){lo=Math.min(lo,z);hi=Math.max(hi,z)}}}return g});if(!zr)zr=[lo,hi>lo?hi:lo+1]};
 const at=(k,x,y)=>{v[xv]=x;v[yv]=y;try{return surfaces[k].fn(v)}catch(e){return NaN}};
 const paths=[];const desc=(Array.isArray(spec.descent)?spec.descent:spec.descent?[spec.descent]:[]);
 const runPaths=()=>{paths.length=0;for(const d of desc){const k=d.surface||0;paths.push({d,k,p:descend(surfaces[k].fn,{...v},xv,yv,d.from,d.alpha??0.1,d.steps??200,xr,yr)})}};
 let K=desc.length?0:Infinity,stopA=()=>{};
 let s=1,cx=0,cy=0;
 const proj=(X,Y,Z)=>{const ca=Math.cos(st.yaw),sa=Math.sin(st.yaw),ce=Math.cos(st.pitch),se=Math.sin(st.pitch),X1=X*ca-Y*sa,Y1=X*sa+Y*ca;return[cx+s*X1,cy-s*(Z*ce+Y1*se),Y1*ce-Z*se]};
 const P3=(x,y,z)=>proj(nx(x),ny(y),nz(z));
 const LT=[-0.35,-0.45,0.82];
 const label=(ctx,t,x,y,c,al)=>{ctx.textAlign=al||'center';const tw=ctx.measureText(t).width,Wc=cv.clientWidth;x=al==='left'?Math.min(x,Wc-tw-4):al==='right'?Math.max(x,tw+4):Math.max(tw/2+4,Math.min(Wc-tw/2-4,x));ctx.lineWidth=4;ctx.strokeStyle=rgba(C.panel);ctx.strokeText(t,x,y);ctx.fillStyle=c||rgba(C.muted);ctx.fillText(t,x,y)};
 const dot=(ctx,p,c,r)=>{ctx.beginPath();ctx.arc(p[0],p[1],r||5.5,0,7);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=rgba(C.panel);ctx.stroke()};
 const line=(ctx,pts,c,w,dash)=>{if(pts.length<2)return;ctx.beginPath();pts.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.setLineDash(dash?[5,4]:[]);ctx.strokeStyle=c;ctx.lineWidth=w||2;ctx.stroke();ctx.setLineDash([])};
 const curves=(spec.curves||[]).map(c=>{const nm=new Set([...names,'t']);return{...c,fx:compile(c.x,nm,data),fy:compile(c.y,nm,data),fz:c.z&&c.z!=='surface'&&c.z!=='floor'?compile(c.z,nm,data):null}});
 const ptsSpec=spec.points?(Array.isArray(spec.points)?spec.points:[spec.points]):[];
 function draw(){
  const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
  const d=window.devicePixelRatio||1;if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
  const ctx=cv.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
  const pc=Math.cos(st.pitch),ps=Math.sin(st.pitch),top=0.62*pc+1.55*ps,bot=0.55*pc+1.6*ps;s=Math.min((W-16)/3.2,(H-34)/(top+bot));cx=W/2;cy=24+s*top+((H-34)-s*(top+bot))/2;
  ctx.font="13px 'IBM Plex Sans', sans-serif";ctx.textBaseline='middle';
  const fl=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([X,Y])=>proj(X,Y,-0.55));
  ctx.beginPath();fl.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=rgba(C.ink,0.035);ctx.fill();ctx.strokeStyle=rgba(C.muted,0.7);ctx.lineWidth=1;ctx.stroke();
  if(spec.floor&&surfaces[0].levels){ctx.beginPath();for(const L of surfaces[0].levels)for(const [a,b] of iso(G[0],N,N,L)){const p=proj(a[0]/N*2-1,a[1]/N*2-1,-0.55),q=proj(b[0]/N*2-1,b[1]/N*2-1,-0.55);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1])}ctx.strokeStyle=rgba(C.acc,0.55);ctx.lineWidth=1.1;ctx.stroke()}
  const ey=Math.cos(st.yaw)>=0?-1:1,ex=Math.sin(st.yaw)>0?-1:1,a0=proj(-ex,-ey,-0.55),a1=proj(-ex,-ey,0.62);
  const upright=st.pitch<1.35;if(upright)line(ctx,[a0,a1],rgba(C.muted,0.7),1);
  for(const c of curves.filter(c=>c.z==='floor'))drawCurve(ctx,c);
  const Q=[];
  surfaces.forEach((sf,k)=>{const g=G[k];let lo=Infinity,hi=-Infinity;for(const r of g)for(const z of r)if(isFinite(z)){lo=Math.min(lo,z);hi=Math.max(hi,z)}
   for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const zs=[g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]];if(zs.some(z=>!isFinite(z)))continue;
    const ij=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b],q)=>[a/N*2-1,b/N*2-1,nz(zs[q])]);
    const u=[ij[1][0]-ij[0][0],ij[1][1]-ij[0][1],ij[1][2]-ij[0][2]],w=[ij[3][0]-ij[0][0],ij[3][1]-ij[0][1],ij[3][2]-ij[0][2]];
    const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],nl=Math.hypot(...n)||1;
    const sh=0.72+0.28*Math.max(0,(n[0]*LT[0]+n[1]*LT[1]+n[2]*LT[2])/nl);
    const pr=ij.map(q=>proj(q[0],q[1],q[2]));
    Q.push({pr,dz:(pr[0][2]+pr[1][2]+pr[2][2]+pr[3][2])/4,z:(zs[0]+zs[1]+zs[2]+zs[3])/4,zs,sh,sf,lo,hi})}});
  Q.sort((a,b)=>b.dz-a.dz);
  for(const q of Q){const sf=q.sf,base=col(sf.color||'acc');let c,al=sf.opacity??1;
   if(sf.style==='flat'){c=base;al=sf.opacity??0.32}else{const t=Math.max(0,Math.min(1,(q.z-q.lo)/((q.hi-q.lo)||1)));c=mixC(base,C.soft,Math.sqrt(t)*0.88)}
   c=c.map(x=>x*q.sh);const pr=q.pr;
   ctx.beginPath();ctx.moveTo(pr[0][0],pr[0][1]);for(let k=1;k<4;k++)ctx.lineTo(pr[k][0],pr[k][1]);ctx.closePath();
   ctx.fillStyle=rgba(c,al);ctx.fill();ctx.strokeStyle=sf.style==='flat'?rgba(base,0.5):rgba(c.map(x=>x*0.88),al);ctx.lineWidth=0.7;ctx.stroke();
   if(sf.levels){ctx.beginPath();for(const L of sf.levels){const cc=[];for(let k=0;k<4;k++){const a=q.zs[k],b=q.zs[(k+1)%4];if((a>=L)!==(b>=L)){const t=(L-a)/(b-a),u=pr[k],w=pr[(k+1)%4];cc.push([u[0]+(w[0]-u[0])*t,u[1]+(w[1]-u[1])*t])}}for(let k=0;k+1<cc.length;k+=2){ctx.moveTo(cc[k][0],cc[k][1]);ctx.lineTo(cc[k+1][0],cc[k+1][1])}}ctx.strokeStyle=rgba(C.ink,0.55);ctx.lineWidth=1.1;ctx.stroke()}}
  /* curves, points and paths on top */
  for(const c of curves.filter(c=>c.z!=='floor'))drawCurve(ctx,c);
  function drawCurve(ctx,c){const n=c.n||120,t0=c.t?.[0]??0,t1=c.t?.[1]??1,pts=[];const w={...v};for(let k=0;k<=n;k++){w.t=t0+(t1-t0)*k/n;let x,y,z;try{x=c.fx(w);y=c.fy(w);z=c.fz?c.fz(w):c.z==='floor'?zr[0]:at(0,x,y)}catch(e){continue}if(isFinite(x)&&isFinite(y)&&isFinite(z)&&x>=xr[0]&&x<=xr[1]&&y>=yr[0]&&y<=yr[1])pts.push(P3(x,y,z));else if(pts.length){line(ctx,pts,rgba(col(c.color||'ink')),c.width||2.2,c.dash);pts.length=0}}line(ctx,pts,rgba(col(c.color||'ink')),c.width||2.2,c.dash);if(c.label&&pts.length){const e=pts[pts.length-1];label(ctx,c.label,e[0]+8,e[1]-10,rgba(col(c.color||'ink')),'left')}}
  for(const ps of ptsSpec){const list=[];
   if(ps.data){const m=ps.data,n=data[m.x].length;for(let r=0;r<n;r++)list.push({x:data[m.x][r],y:data[m.y][r],z:m.z?data[m.z][r]:undefined})}else list.push(ps);
   for(const p of list){const z=p.z??at(0,p.x,p.y),c=rgba(col(p.color||ps.color||'err'));const top3=P3(p.x,p.y,z);
    const stem=p.stem||ps.stem;if(stem){const z2=stem==='floor'?zr[0]:at(0,p.x,p.y);line(ctx,[top3,P3(p.x,p.y,z2)],rgba(C.ink,0.75),1.6,true)}
    dot(ctx,top3,c,p.r||ps.r||5.5);if(p.label)label(ctx,p.label,top3[0]+10,top3[1]-10,rgba(C.ink),'left')}}
  for(const pa of paths){const n=Math.min(K,pa.p.length-1),pts=pa.p.slice(0,n+1).map(([x,y])=>P3(x,y,at(pa.k,x,y)));const c=rgba(col(pa.d.color||'ink'));line(ctx,pts,c,2.2);if(pts.length){const e=pts[pts.length-1];dot(ctx,e,c,6.5)}if(pa.d.label){const s0=P3(pa.d.from[0],pa.d.from[1],at(pa.k,pa.d.from[0],pa.d.from[1]));label(ctx,pa.d.label,s0[0]+12,s0[1]-12,c,'left')}}
  const tf=v=>tickf(v);
  for(const k of [0,0.5,1]){const px=proj(-1+2*k,ey*1.15,-0.55);label(ctx,tf(xr[0]+(xr[1]-xr[0])*k),px[0],px[1]);if(Math.abs(-1+2*k-ey)>0.01){const py=proj(ex*1.15,-1+2*k,-0.55);label(ctx,tf(yr[0]+(yr[1]-yr[0])*k),py[0],py[1])}}
  const lx=proj(0,ey*1.6,-0.55),ly=proj(ex*1.62,0,-0.55);label(ctx,xa.label||xv,lx[0],lx[1],rgba(C.ink));label(ctx,ya.label||yv,ly[0],ly[1],rgba(C.ink));if(upright)label(ctx,za.label||'z',a1[0],a1[1]-10,rgba(C.ink));
 }
 const status=()=>{if(!paths.length)return;if(K===0){parts.st.textContent=stepped?'Before the first step.':'Press Roll downhill to run gradient descent.';return}if(K<Infinity&&paths.some(pa=>K<pa.p.length-1)){parts.st.textContent=`Step ${K}`;return}
  parts.st.textContent=paths.map(pa=>{const e=pa.p[pa.p.length-1],z=at(pa.k,e[0],e[1]);return`${pa.d.label?pa.d.label+': ':''}after ${pa.p.length-1} steps, ${xa.label||xv} = ${fmt(e[0])}, ${ya.label||yv} = ${fmt(e[1])}, ${za.label||'z'} = ${fmt(z,3)}.`}).join(' ')};
 redraw=(again)=>{grid();if(again&&desc.length){stopA();runPaths();K=desc.length?0:K}parts.update(v);status();draw()};
 grid();runPaths();
 if(desc.length&&!stepped){const go=h('button','primary',spec.descentLabel||'Roll downhill');go.type='button';const rs=h('button',null,'Reset');rs.type='button';parts.bar.append(go,rs);
  go.addEventListener('click',()=>{stopA();const len=Math.max(...paths.map(pa=>pa.p.length-1));stopA=animate(len,k=>{K=k;status();draw()},()=>{K=Infinity;status()})});
  rs.addEventListener('click',()=>{stopA();K=0;status();draw()})}
 if(spec.views!==false){const a=h('button',null,'Tilted view'),b=h('button',null,'View from above');a.type=b.type='button';a.setAttribute('aria-pressed','true');b.setAttribute('aria-pressed','false');
  const to=(y,p)=>{const tw=2*Math.PI;st.yaw=y+(((st.yaw-y)%tw+tw*1.5)%tw-Math.PI);if(reduce){st.yaw=y;st.pitch=p;draw();return}const y0=st.yaw,p0=st.pitch,t0=performance.now();const tick=now=>{const k=Math.min(1,(now-t0)/700),e=k<0.5?2*k*k:1-((-2*k+2)**2)/2;st.yaw=y0+(y-y0)*e;st.pitch=p0+(p-p0)*e;draw();if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)};
  const y0=st.yaw,p0=st.pitch;
  a.addEventListener('click',()=>{a.setAttribute('aria-pressed','true');b.setAttribute('aria-pressed','false');to(y0,p0)});
  b.addEventListener('click',()=>{a.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');to(0,Math.PI/2)});
  parts.bar.append(a,b)}
 let drag=null;
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,m:e.pointerType==='mouse'};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
 cv.addEventListener('pointermove',e=>{if(!drag)return;st.yaw+=(e.clientX-drag.x)*0.008;if(drag.m)st.pitch=Math.max(0.1,Math.min(Math.PI/2,st.pitch+(e.clientY-drag.y)*0.006));drag.x=e.clientX;drag.y=e.clientY;draw()});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(t,()=>{drag=null});
 cv.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowLeft')st.yaw-=0.15;else if(k==='ArrowRight')st.yaw+=0.15;else if(k==='ArrowUp')st.pitch=Math.min(Math.PI/2,st.pitch+0.1);else if(k==='ArrowDown')st.pitch=Math.max(0.1,st.pitch-0.1);else return;e.preventDefault();draw()});
 place(pane,[box,parts.bar,parts.ctl,parts.read,paths.length?parts.st:null]);
 parts.update(v);status();
 pane.figSet=o=>{if(setParams(o,P,parts))redraw(true);
  if('k' in o&&paths.length){const len=Math.max(...paths.map(pa=>pa.p.length-1)),all=o.k==='all',to=all?len:Math.min(len,+o.k||0);stopA();stopA=glide(K,to,k=>{K=k;status();draw()},()=>{K=all?Infinity:to;status();draw()})}};
 pane.dispatchEvent(new Event('fig:ready'));
 new ResizeObserver(draw).observe(cv);
 return draw;
}

/* ---------- 2D plots ---------- */
function fig2d(pane,spec){const stepped=!!pane.closest('.steps');
 const xa=spec.x||{},ya=spec.y||{},xv=xa.var||'x',yv=ya.var||'y',xr=xa.range||[0,1],yr=ya.range||[0,1];
 const data=spec.data||null,names=new Set([xv,'m']);
 const box=h('div','fig'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('role','img');svg.setAttribute('aria-label',spec.alt||'Interactive plot');box.append(svg);
 if(spec.height)box.style.minHeight=spec.height+'px';
 let redraw=()=>{};const {P,parts}=controls(pane,spec,names,data,()=>redraw());
 const v={...P,m:data?data[Object.keys(data)[0]].length:0};
 const plane=new Set([...names,yv]);
 const curves=(spec.curves||[]).map(c=>c.t?{...c,fx:compile(c.x,new Set([...names,'t']),data),fy:compile(c.y,new Set([...names,'t']),data)}:{...c,fn:compile(c.f,names,data)});
 const field=spec.field?{...spec.field,fn:compile(spec.field.f,plane,data)}:null;
 const contours=spec.contours?{...spec.contours,fn:compile(spec.contours.f,plane,data)}:null;
 const lines=(spec.lines||[]).map(l=>({...l,fv:l.x!=null?compile(l.x,names,data):null,fh:l.y!=null?compile(l.y,names,data):null}));
 const ptsSpec=spec.points?(Array.isArray(spec.points)?spec.points:[spec.points]):[];
 const desc=(Array.isArray(spec.descent)?spec.descent:spec.descent?[spec.descent]:[]);
 let paths=[],K=Infinity,stopA=()=>{};
 const runPaths=()=>{paths=contours?desc.map(d=>({d,p:descend(contours.fn,{...v},xv,yv,d.from,d.alpha??0.1,d.steps??100,xr,yr)})):[]};
 function draw(){
  Object.assign(v,P);
  const W=box.clientWidth;if(!W)return;
  const l=44,r=14,t=12,b=34;
  if(spec.equal){const want=Math.round((W-l-r)*(yr[1]-yr[0])/(xr[1]-xr[0])+t+b);const hh=Math.min(want,Math.round(innerHeight*0.8));if(Math.abs(box.clientHeight-hh)>1)box.style.height=hh+'px'}
  const H=box.clientHeight;if(!H)return;const sx=x=>l+(x-xr[0])/(xr[1]-xr[0])*(W-l-r),sy=y=>t+(yr[1]-y)/(yr[1]-yr[0])*(H-t-b);
  const id='c'+Math.random().toString(36).slice(2,8);
  let s=`<defs><clipPath id="${id}"><rect x="${l}" y="${t}" width="${W-l-r}" height="${H-t-b}"/></clipPath></defs>`;
  if(field){const pw=W-l-r,ph=H-t-b,nx=Math.max(24,Math.min(160,Math.round(pw/5))),ny=Math.max(24,Math.min(160,Math.round(ph/5))),cw=pw/nx,chh=ph/ny,thr=field.threshold??(field.mode==='prob'?0.5:0),V=[];
   for(let i=0;i<=nx;i++){V[i]=[];for(let j=0;j<=ny;j++){v[xv]=xr[0]+(xr[1]-xr[0])*i/nx;v[yv]=yr[0]+(yr[1]-yr[0])*j/ny;let z;try{z=field.fn(v)}catch(e){z=NaN}V[i][j]=z}}
   const cvs=document.createElement('canvas');cvs.width=nx;cvs.height=ny;const g2=cvs.getContext('2d'),img=g2.createImageData(nx,ny);
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const z=(V[i][j]+V[i+1][j]+V[i][j+1]+V[i+1][j+1])/4;let c=C.panel,a=0;if(isFinite(z)){if(field.mode==='prob'){const pp=Math.max(0,Math.min(1,z));c=mixC(C.acc,C.err,pp);a=0.10+0.28*Math.abs(pp-0.5)*2}else{c=z>=thr?C.err:C.acc;a=0.13}}
    const m=mixC(C.panel,c,a),o=((ny-1-j)*nx+i)*4;img.data[o]=m[0];img.data[o+1]=m[1];img.data[o+2]=m[2];img.data[o+3]=255}
   g2.putImageData(img,0,0);
   let d='';for(const [p,q] of iso(V,nx,ny,thr))d+=`M${(l+p[0]*cw).toFixed(1)} ${(t+(ny-p[1])*chh).toFixed(1)}L${(l+q[0]*cw).toFixed(1)} ${(t+(ny-q[1])*chh).toFixed(1)}`;
   s+=`<image href="${cvs.toDataURL()}" x="${l}" y="${t}" width="${pw}" height="${ph}" preserveAspectRatio="none"/><g clip-path="url(#${id})"><path d="${d}" fill="none" stroke="${rgba(C.ink)}" stroke-width="2.4" stroke-linecap="round"/></g>`}
  if(contours){const nx=Math.max(40,Math.min(180,Math.round((W-l-r)/4))),ny=Math.max(30,Math.min(180,Math.round((H-t-b)/4))),cw=(W-l-r)/nx,chh=(H-t-b)/ny,V=[];for(let i=0;i<=nx;i++){V[i]=[];for(let j=0;j<=ny;j++){v[xv]=xr[0]+(xr[1]-xr[0])*i/nx;v[yv]=yr[0]+(yr[1]-yr[0])*j/ny;let z;try{z=contours.fn(v)}catch(e){z=NaN}V[i][j]=z}}
   let d='';for(const L of contours.levels||[])for(const [p,q] of iso(V,nx,ny,L))d+=`M${(l+p[0]*cw).toFixed(1)} ${(t+(ny-p[1])*chh).toFixed(1)}L${(l+q[0]*cw).toFixed(1)} ${(t+(ny-q[1])*chh).toFixed(1)}`;
   s+=`<g clip-path="url(#${id})"><path d="${d}" fill="none" stroke="${rgba(C.acc,0.7)}" stroke-width="1.3"/></g>`}
  for(const tv of ticks(yr[0],yr[1],spec.yTicks||5))s+=`<line x1="${l}" x2="${W-r}" y1="${sy(tv)}" y2="${sy(tv)}" stroke="var(--rule)"/><text x="${l-8}" y="${sy(tv)+4}" text-anchor="end">${tickf(tv)}</text>`;
  for(const tv of ticks(xr[0],xr[1],W<420?4:spec.xTicks||6))s+=`<text x="${sx(tv)}" y="${H-10}" text-anchor="middle">${tickf(tv)}</text>`;
  if(xr[0]<0&&xr[1]>0)s+=`<line x1="${sx(0)}" x2="${sx(0)}" y1="${t}" y2="${H-b}" stroke="var(--muted)"/>`;
  if(yr[0]<0&&yr[1]>0)s+=`<line x1="${l}" x2="${W-r}" y1="${sy(0)}" y2="${sy(0)}" stroke="var(--muted)"/>`;
  s+=`<text x="${W-r}" y="${H-b-6}" text-anchor="end">${esc(xa.label||xv)}</text><text x="${l+6}" y="${t+12}">${esc(ya.label||yv)}</text>`;
  s+=`<g clip-path="url(#${id})">`;
  for(const ln of lines){const c=rgba(col(ln.color||'muted'));if(ln.fv){let x;try{x=ln.fv(v)}catch(e){x=NaN}if(isFinite(x))s+=`<line x1="${sx(x)}" x2="${sx(x)}" y1="${t}" y2="${H-b}" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 4"/>`+(ln.label?`<text x="${sx(x)+6}" y="${t+14}">${esc(ln.label)}</text>`:'')}if(ln.fh){let y;try{y=ln.fh(v)}catch(e){y=NaN}if(isFinite(y))s+=`<line x1="${l}" x2="${W-r}" y1="${sy(y)}" y2="${sy(y)}" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 4"/>`+(ln.label?`<text x="${W-r-4}" y="${sy(y)-6}" text-anchor="end">${esc(ln.label)}</text>`:'')}}
  const list=[];for(const ps of ptsSpec){if(ps.data){const m=ps.data,n=data[m.x].length;for(let k=0;k<n;k++){const cls=ps.classBy!=null?data[ps.classBy][k]:null;list.push({x:data[m.x][k],y:data[m.y][k],cls,ps})}}else list.push({...ps,ps})}
  if(spec.residuals!=null){const c=curves[spec.residuals];if(c&&c.fn)for(const p of list){v[xv]=p.x;let y;try{y=c.fn(v)}catch(e){y=NaN}if(isFinite(y))s+=`<line x1="${sx(p.x)}" x2="${sx(p.x)}" y1="${sy(p.y)}" y2="${sy(y)}" stroke="var(--err)" stroke-width="1.8" stroke-dasharray="5 4"/>`}}
  curves.forEach(c=>{let d='',on=false;const n=c.n||(c.t?160:240),cc=rgba(col(c.color||'acc'));for(let k=0;k<=n;k++){let x,y;if(c.t){v.t=c.t[0]+(c.t[1]-c.t[0])*k/n;try{x=c.fx(v);y=c.fy(v)}catch(e){x=y=NaN}}else{x=xr[0]+(xr[1]-xr[0])*k/n;v[xv]=x;try{y=c.fn(v)}catch(e){y=NaN}}
   const ok=isFinite(x)&&isFinite(y)&&y>yr[0]-(yr[1]-yr[0])*2&&y<yr[1]+(yr[1]-yr[0])*2;if(ok){d+=(on?'L':'M')+sx(x).toFixed(1)+' '+sy(y).toFixed(1);on=true}else on=false}
   s+=`<path d="${d}" fill="none" stroke="${cc}" stroke-width="${c.width||3}"${c.dash?' stroke-dasharray="7 5"':''}/>`});
  for(const pa of paths){const n=Math.min(K,pa.p.length-1),pts=pa.p.slice(0,n+1),c=rgba(col(pa.d.color||'ink'));s+=`<path d="${pts.map(([x,y],k)=>(k?'L':'M')+sx(x).toFixed(1)+' '+sy(y).toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-width="2"/>`;pts.forEach(([x,y],k)=>{if(k%Math.max(1,Math.ceil(pts.length/40))===0||k===pts.length-1)s+=`<circle cx="${sx(x)}" cy="${sy(y)}" r="${k===pts.length-1?5.5:3}" fill="${c}"/>`});if(pa.d.label){const [x,y]=pa.d.from;s+=`<text x="${sx(x)+8}" y="${sy(y)-8}" style="fill:${c}">${esc(pa.d.label)}</text>`}}
  s+='</g>';
  for(const p of list){const x=sx(p.x),y=sy(p.y);if(!isFinite(x)||!isFinite(y))continue;const pos=p.cls!=null?(+p.cls===1):(p.marker||p.ps.marker)==='x';const c=rgba(col(p.color||p.ps.color||(pos?'err':p.cls!=null?'acc':'ink')));
   if(pos)s+=`<path d="M${x-6} ${y-6}L${x+6} ${y+6}M${x-6} ${y+6}L${x+6} ${y-6}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;else s+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${p.cls!=null?rgba(C.panel):c}" stroke="${c}" stroke-width="2.2"/>`;
   if(p.label)s+=`<text x="${x+9}" y="${y-8}">${esc(p.label)}</text>`}
  svg.innerHTML=s;parts.update(v);
 }
 const status=()=>{if(!paths.length)return;if(K===0){parts.st.textContent=stepped?'Before the first step.':'Press Run gradient descent.';return}if(paths.some(pa=>K<pa.p.length-1)){parts.st.textContent=`Step ${K}`;return}
  parts.st.textContent=paths.map(pa=>{const e=pa.p[pa.p.length-1];return`${pa.d.label?pa.d.label+': ':''}after ${pa.p.length-1} steps, ${xa.label||xv} = ${fmt(e[0])}, ${ya.label||yv} = ${fmt(e[1])}.`}).join(' ')};
 redraw=()=>{if(desc.length){stopA();runPaths();K=0}status();draw()};
 runPaths();if(desc.length)K=0;if(desc.length&&!stepped){const go=h('button','primary',spec.descentLabel||'Run gradient descent');go.type='button';const rs=h('button',null,'Reset');rs.type='button';parts.bar.append(go,rs);
  go.addEventListener('click',()=>{stopA();const len=Math.max(...paths.map(pa=>pa.p.length-1));stopA=animate(len,k=>{K=k;status();draw()},()=>{K=Infinity;status()})});
  rs.addEventListener('click',()=>{stopA();K=0;status();draw()})}
 const legend=curves.filter(c=>c.label);let lg=null;if(legend.length){lg=h('div','legend');for(const c of legend){const sp=h('span');sp.innerHTML=`<i style="background:var(--${esc(c.color||'acc')})"></i>${esc(c.label)}`;lg.append(sp)}}
 place(pane,[box,lg,parts.bar,parts.ctl,parts.read,paths.length?parts.st:null]);status();
 pane.figSet=o=>{if(setParams(o,P,parts))redraw();
  if('k' in o&&paths.length){const len=Math.max(...paths.map(pa=>pa.p.length-1)),all=o.k==='all',to=all?len:Math.min(len,+o.k||0);stopA();stopA=glide(K,to,k=>{K=k;status();draw()},()=>{K=all?Infinity:to;status();draw()})}};
 pane.dispatchEvent(new Event('fig:ready'));
 new ResizeObserver(draw).observe(box);
 return draw;
}

/* ---------- neural network diagrams ---------- */
const mctx=document.createElement('canvas').getContext('2d');
function figNet(pane,spec){const stepped=!!pane.closest('.steps');
 const L=spec.layers||[],box=h('div','fig net'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('role','img');svg.setAttribute('aria-label',spec.alt||'Neural network diagram');box.append(svg);
 if(spec.height)box.style.minHeight=spec.height+'px';
 const act={sigmoid:z=>1/(1+Math.exp(-z)),relu:z=>Math.max(0,z),linear:z=>z};
 const W=spec.weights||null;const parts={bar:h('div','bar'),ctl:h('div','ctl'),st:h('p','small')};parts.st.setAttribute('aria-live','polite');
 const X=(L[0]?.values||Array(L[0]?.units||0).fill(0)).slice();
 if(W)(L[0].names||[]).forEach((nm,k)=>{const p=(spec.inputs||[])[k]||{};const lab=h('label'),sp=h('span',null,nm),r=h('input'),out=h('output');r.type='range';r.min=p.min??0;r.max=p.max??1;r.step=p.step??0.01;r.value=X[k];out.textContent=fmt(X[k]);lab.append(sp,r,out);parts.ctl.append(lab);r.addEventListener('input',()=>{X[k]=+r.value;out.textContent=fmt(X[k]);stage=Infinity;draw();say()})});
 const forward=()=>{const A=[X.slice()];const Z=[null];if(!W)return{A,Z};for(let l=1;l<L.length;l++){const {W:w,b}=W[l-1],g=act[L[l].act||'sigmoid'],z=w.map((row,j)=>row.reduce((t,wi,i)=>t+wi*A[l-1][i],b[j]));Z.push(z);A.push(z.map(g))}return{A,Z}};
 let stage=Infinity,stopA=()=>{};
 function draw(){
  const Wd=box.clientWidth,H=box.clientHeight;if(!Wd||!H)return;
  const {A}=forward(),nL=L.length,maxU=Math.max(...L.map(l=>l.units)),top=26,bot=46;
  const tw=t=>{mctx.font="13.5px 'IBM Plex Sans', sans-serif";return mctx.measureText(t).width};
  const longest=l=>Math.max(0,...(L[l]?.names||[]).map(tw));
  const gap=Math.min(70,(H-top-bot)/Math.max(1,maxU)),R=Math.min(22,gap*0.36);
  let padL=Math.max(R+10,R+18+longest(0)),padR=nL>1?Math.max(R+10,R+18+longest(nL-1)):padL;
  const above=padL+padR>Wd*0.5;if(above){padL=Math.max(R+10,longest(0)/2+6);padR=Math.max(R+10,longest(nL-1)/2+6)}
  const xs=L.map((_,l)=>nL===1?Wd/2:padL+(Wd-padL-padR)*l/(nL-1));
  const ys=L.map(l=>Array.from({length:l.units},(_,k)=>top+(H-top-bot)/2+(k-(l.units-1)/2)*gap));
  let s='';
  for(let l=1;l<nL;l++)for(let j=0;j<L[l].units;j++)for(let i=0;i<L[l-1].units;i++){const w=W?W[l-1].W[j][i]:null,on=stage>=l;const c=w==null?rgba(C.muted,on?0.55:0.3):rgba(w>=0?C.acc:C.err,on?Math.min(0.9,0.25+Math.abs(w)/4):0.18);s+=`<line x1="${xs[l-1]+R}" y1="${ys[l-1][i]}" x2="${xs[l]-R}" y2="${ys[l][j]}" stroke="${c}" stroke-width="${w==null?1.4:Math.min(4,0.8+Math.abs(w)*0.6)}"/>`}
  L.forEach((ly,l)=>{ly.units&&ys[l].forEach((y,k)=>{const known=stage>=l||!W,a=A[l]?.[k];const fill=W&&known&&isFinite(a)?rgba(mixC(C.panel,C.acc,Math.max(0,Math.min(1,a))),1):rgba(C.panel);
   s+=`<circle cx="${xs[l]}" cy="${y}" r="${R}" fill="${fill}" stroke="${rgba(l===0?C.ink:l===nL-1?C.err:C.acc)}" stroke-width="2.2"/>`;
   if(W&&known&&isFinite(a))s+=`<text x="${xs[l]}" y="${y+4.5}" text-anchor="middle" style="fill:${a>0.55?rgba(C.bg):rgba(C.ink)};stroke:none;font-weight:600;font-size:12.5px">${fmt(a)}</text>`;
   const nm=ly.names?.[k];if(nm){const left=l===0&&!above,right=l===nL-1&&nL>1&&!above;s+=`<text x="${left?xs[l]-R-8:right?xs[l]+R+8:xs[l]}" y="${left||right?y+4.5:y-R-7}" text-anchor="${left?'end':right?'start':'middle'}">${esc(nm)}</text>`}});
   s+=`<text x="${xs[l]}" y="${H-24}" text-anchor="middle" style="fill:${rgba(C.ink)};font-weight:600">${esc(ly.label||'')}</text><text x="${xs[l]}" y="${H-7}" text-anchor="middle">${esc(ly.caption||(l===0?'input':l===nL-1?'output':'hidden'))}</text>`});
  svg.innerHTML=s;
 }
 const say=()=>{if(!W){parts.st.textContent='';return}const {A,Z}=forward(),nL=L.length;if(stage===Infinity||stage>=nL-1){const out=A[nL-1];parts.st.textContent=`Output: ${out.map(a=>fmt(a,3)).join(', ')}${L[nL-1].units===1&&spec.threshold!==false?(out[0]>=0.5?' ≥ 0.5, so the prediction is 1.':' < 0.5, so the prediction is 0.'):''}`;return}if(stage===0){parts.st.textContent=stepped?'Layer 0 is the input x. Nothing has been computed yet.':'Layer 0 is the input x. Press Next layer to compute the next layer.';return}
  const l=stage,g=L[l].act||'sigmoid';parts.st.textContent=`Layer ${l}: each unit j computes ${g}(w·a + b) from layer ${l-1}. `+Z[l].map((z,j)=>`unit ${j+1}: ${g}(${fmt(z)}) = ${fmt(A[l][j])}`).join('; ')+'.'};
 if(W&&!stepped){const nx=h('button','primary','Next layer'),rs=h('button',null,'Start again');nx.type=rs.type='button';parts.bar.append(nx,rs);
  nx.addEventListener('click',()=>{stage=stage===Infinity||stage>=L.length-1?0:stage+1;draw();say()});rs.addEventListener('click',()=>{stage=0;draw();say()})}
 place(pane,[box,parts.bar,parts.ctl,W?parts.st:null]);say();
 pane.figSet=o=>{if('layer' in o){stage=o.layer==='all'?Infinity:Math.max(0,Math.min(L.length-1,+o.layer||0));draw();say()}};
 pane.dispatchEvent(new Event('fig:ready'));
 new ResizeObserver(draw).observe(box);
 return draw;
}

/* ---------- start every figure on the page ---------- */
const drawers=[];
for(const pane of document.querySelectorAll('[data-fig]')){
 const kind=pane.dataset.fig;
 try{const sc=pane.querySelector('script[type="application/json"]');if(!sc)throw Error('no <script type="application/json"> spec inside');const spec=JSON.parse(sc.textContent);
  const d=kind==='3d'?fig3d(pane,spec):kind==='2d'?fig2d(pane,spec):kind==='net'?figNet(pane,spec):null;if(!d)throw Error(`unknown figure type “${kind}”`);drawers.push(d)}
 catch(e){const p=h('p','warn','This figure could not be drawn: '+e.message);pane.prepend(p);console.error('figure:',e)}}
const refresh=()=>{readC();drawers.forEach(d=>d())};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',refresh);
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.__figures={compile,count:()=>drawers.length};
})();
