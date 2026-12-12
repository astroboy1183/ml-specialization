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
const NBFILE=NB?'../lab/files/'+location.pathname.match(/(c\dw\d)\.html$/)[1]+'.ipynb':'';
document.querySelectorAll('pre').forEach(p=>{const code=p.querySelector('code');if(!code)return;
 if(p.dataset.run==='colab'){const bar=document.createElement('div');bar.className='run';bar.innerHTML='<span class="st">TensorFlow doesn’t run in the browser. Copy this into <a href="https://colab.research.google.com/" target="_blank" rel="noopener">Google Colab</a>, which has it installed, or download the notebook.</span>';if(NB){const a=document.createElement('a');a.className='nb';a.href=NBFILE;a.download='';a.textContent='Download notebook';bar.appendChild(a)}p.after(bar);return}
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

/* Interactive figures: each page describes them in JSON (data-fig), assets/figures.js draws them. */
if(document.querySelector('[data-fig]')){const sc=document.createElement('script');sc.src=new URL('figures.js',SCRIPT_URL).href;document.body.appendChild(sc)}
}
