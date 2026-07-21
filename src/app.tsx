import { useEffect, useRef, useState } from 'preact/hooks';
import { MillRenderer } from './mill-renderer';
import { DEFAULT_STATE, exportJson, exportStl, exportSvg, routesFor, signature, type MillState } from './model';

const STORE='trust-relief-mill:v1';
function load():MillState{try{const d=JSON.parse(localStorage.getItem(STORE)||'null');if(d&&Array.isArray(d.active))return {...DEFAULT_STATE,...d};}catch{}return DEFAULT_STATE;}
function saveBlob(name:string,b:Blob){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);}

export function App(){
  const [state,setState]=useState<MillState>(load);
  const canvas=useRef<HTMLCanvasElement>(null);const mill=useRef<MillRenderer>();
  const update=(patch:Partial<MillState>)=>setState(s=>({...s,...patch}));
  const toggle=(i:number)=>setState(s=>({...s,active:s.active.map((v,n)=>n===i?!v:v)}));
  useEffect(()=>{if(!canvas.current)return;mill.current=new MillRenderer(canvas.current,state,toggle);return()=>mill.current?.destroy();},[]);
  useEffect(()=>{localStorage.setItem(STORE,JSON.stringify(state));mill.current?.rebuild(state);},[state]);
  const png=async()=>saveBlob('trust-relief-proof.png',await mill.current!.png());
  const routes=routesFor(state), mean=routes.length?Math.round(routes.reduce((a,r)=>a+r.latency,0)/routes.length):0;
  return <main class="mill" data-geometry-signature={signature(state)}>
    <canvas ref={canvas} class="mill-canvas" aria-label="Three-dimensional trust route relief milling bed" />

    <header class="maker-plate">
      <span class="serial">TRM / 07-21</span><strong>TRUST RELIEF MILL</strong><span>SYNTHETIC CIRCUITS · LOCAL ONLY</span>
    </header>

    <section class="readout" aria-live="polite">
      <span><b>{routes.length.toString().padStart(2,'0')}</b> CUTS</span>
      <span><b>{mean}</b> ms RELIEF</span>
      <span class="live"><i/> MILL ARMED</span>
    </section>

    <section class="pendant" aria-label="Mill geometry controls">
      <label class="hardware seed-control"><span>INDEX DRUM <output>{state.seed.toString().padStart(2,'0')}</output></span><input aria-label="Seed index" data-control="seed" type="range" min="0" max="99" value={state.seed} onInput={e=>update({seed:+e.currentTarget.value})}/></label>
      <label class="hardware"><span>RELIEF LIFT <output>{state.latency} mmu</output></span><input aria-label="Latency relief" data-control="latency" type="range" min="20" max="100" value={state.latency} onInput={e=>update({latency:+e.currentTarget.value})}/></label>
      <label class="hardware"><span>TRUST PRESS <output>{state.trust}%</output></span><input aria-label="Trust compression" data-control="trust" type="range" min="20" max="100" value={state.trust} onInput={e=>update({trust:+e.currentTarget.value})}/></label>
      <label class="hardware density"><span>ROUTE COMB <output>{state.density+1}/5</output></span><select aria-label="Route density" data-control="density" value={state.density} onChange={e=>update({density:+e.currentTarget.value})}>{[0,1,2,3,4].map(v=><option value={v}>{v+1} / 5</option>)}</select></label>
    </section>

    <nav class="relay-bank" aria-label="Relay clamp toggles">
      {state.active.map((on,i)=><button key={i} aria-pressed={on} aria-label={`Relay ${i+1} ${on?'engaged':'released'}`} onClick={()=>toggle(i)}><i/>{i+1}</button>)}
    </nav>

    <section class="export-magazine" aria-label="Export current relief">
      <span class="mag-label">EJECT DRAWING</span>
      <button onClick={()=>exportStl(state)}>STL</button><button onClick={()=>exportSvg(state)}>SVG</button><button onClick={png}>PNG</button><button onClick={()=>exportJson(state)}>JSON</button>
    </section>

    <p class="instruction">tap yellow relay clamps or use the numbered clamp bank · raised width = trust · height = latency</p>
  </main>;
}
