/* Runs the handbook's Python code blocks with Pyodide, in a module worker. */
const PREP=String.raw`import sys, io, base64, traceback, linecache, warnings
from pyodide.code import eval_code_async

def _grab():
    if 'matplotlib.pyplot' not in sys.modules:
        return
    import matplotlib.pyplot as plt
    from _page import fig
    for n in plt.get_fignums():
        buf = io.BytesIO()
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            plt.figure(n).savefig(buf, format='png', dpi=110, bbox_inches='tight')
        fig(base64.b64encode(buf.getvalue()).decode())
    plt.close('all')

def _mpl_setup():
    import os
    os.environ['MPLBACKEND'] = 'AGG'
    import matplotlib
    matplotlib.use('AGG')
    import matplotlib.pyplot as plt
    plt.show = lambda *a, **k: _grab()

async def _run_cell(src):
    linecache.cache['<cell>'] = (len(src), None, src.splitlines(True), '<cell>')
    try:
        r = await eval_code_async(src, globals(), filename='<cell>')
    except BaseException as e:
        tb = e.__traceback__
        while tb is not None and tb.tb_frame.f_code.co_filename != '<cell>':
            tb = tb.tb_next
        sys.stderr.write(''.join(traceback.format_exception(type(e), e, tb)))
        _grab()
        return [False, None]
    _grab()
    if r is None:
        return [True, None]
    if type(r).__module__ == 'numpy' and getattr(r, 'shape', None) == ():
        return [True, str(r)]
    return [True, repr(r)]
`;
let py=null,mpl=false,cur=0;
const say=(t,s)=>postMessage({id:cur,t,s});
self.addEventListener('securitypolicyviolation',e=>{if(e.effectiveDirective==='connect-src')say('blocked',e.blockedURI)});
self.onmessage=async e=>{
 const d=e.data;
 cur=d.id;
 try{
  if(!py){
   say('stage','Downloading Python…');
   const {loadPyodide}=await import(d.base+'pyodide.mjs');
   py=await loadPyodide({indexURL:d.base});
   py.setStdout({batched:s=>say('out',s+'\n')});
   py.setStderr({batched:s=>say('err',s+'\n')});
   py.registerJsModule('_page',{fig:s=>say('fig',s)});
   py.runPython(PREP);
  }
  say('stage','Loading libraries…');
  await py.loadPackagesFromImports(d.code,{messageCallback:m=>say('stage',m),errorCallback:m=>say('stage',m)});
  if(!mpl&&/matplotlib/.test(d.code)){say('stage','Setting up plotting…');py.runPython('_mpl_setup()');mpl=true}
  say('stage','Running…');
  const p=await py.globals.get('_run_cell')(d.code);
  const r=p.toJs();p.destroy();
  say('done',r);
 }catch(err){say('fail',String(err&&err.message||err))}
};
