export type MillState = {
  seed: number;
  latency: number;
  trust: number;
  density: number;
  active: boolean[];
};

export type Point = { x: number; z: number };
export type Route = { a: number; b: number; latency: number; trust: number };

export const NODES: Point[] = [
  { x: -6.2, z: -2.8 }, { x: -3.4, z: 2.8 }, { x: -0.7, z: -1.5 },
  { x: 1.4, z: 3.1 }, { x: 3.2, z: -2.8 }, { x: 6.1, z: 1.6 }, { x: 0.4, z: 0.5 }
];

export const DEFAULT_STATE: MillState = {
  seed: 27, latency: 62, trust: 71, density: 3,
  active: [true, true, true, true, true, true, true]
};

const pairPool = [[0,2],[2,6],[6,3],[3,5],[6,4],[4,5],[0,1],[1,3],[2,4],[1,6],[0,6],[3,4]];

export function routesFor(s: MillState): Route[] {
  const count = 4 + s.density * 2;
  const shift = s.seed % pairPool.length;
  const result: Route[] = [];
  for (let i = 0; i < pairPool.length && result.length < count; i++) {
    const [a,b] = pairPool[(i + shift) % pairPool.length];
    if (!s.active[a] || !s.active[b]) continue;
    const noise = ((s.seed * 17 + a * 31 + b * 13) % 37) / 36;
    result.push({ a, b, latency: Math.min(100, s.latency * (0.72 + noise * .5)), trust: Math.min(100, s.trust * (.76 + noise * .34)) });
  }
  return result;
}

export function signature(s: MillState) {
  return `${s.seed}:${s.latency}:${s.trust}:${s.density}:${s.active.map(Boolean).map(Number).join('')}:${routesFor(s).length}`;
}

function download(name: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

export function exportJson(s: MillState) {
  download('trust-relief-recipe.json', new Blob([JSON.stringify({ version: 1, ...s, routes: routesFor(s) }, null, 2)], { type: 'application/json' }));
}

export function exportSvg(s: MillState) {
  const routes = routesFor(s);
  const lines = routes.map(r => {
    const a=NODES[r.a], b=NODES[r.b];
    const w=(1.6 + r.trust/23).toFixed(2);
    return `<path d="M ${a.x*72+600} ${a.z*62+350} L ${b.x*72+600} ${b.z*62+350}" stroke="#f0efe5" stroke-width="${w}" stroke-linecap="round" data-latency="${r.latency.toFixed(1)}"/>`;
  }).join('');
  const nodes=NODES.map((n,i)=>`<circle cx="${n.x*72+600}" cy="${n.z*62+350}" r="${s.active[i]?11:6}" fill="${s.active[i]?'#f6c900':'#657079'}"/><text x="${n.x*72+616}" y="${n.z*62+355}" font-family="monospace" font-size="13" fill="#e9f4f3">R${i+1}</text>`).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700"><rect width="1200" height="700" fill="#174d66"/><g>${lines}${nodes}</g><text x="34" y="48" fill="#f6c900" font-family="monospace" font-size="18">TRUST RELIEF / SEED ${s.seed}</text></svg>`;
  download('trust-relief-plan.svg', new Blob([svg], {type:'image/svg+xml'}));
}

function boxFacets(cx:number, cz:number, length:number, width:number, height:number, angle:number) {
  const c=Math.cos(angle), q=Math.sin(angle), pts:number[][]=[];
  for(const y of [0,height]) for(const [x,z] of [[-length/2,-width/2],[length/2,-width/2],[length/2,width/2],[-length/2,width/2]]) pts.push([cx+x*c-z*q,y+.22,cz+x*q+z*c]);
  const faces=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];
  return faces.map(f=>`facet normal 0 1 0\n outer loop\n${f.map(i=>`  vertex ${pts[i].join(' ')}`).join('\n')}\n endloop\nendfacet`).join('\n');
}

export function exportStl(s: MillState) {
  const facets=routesFor(s).map(r=>{const a=NODES[r.a],b=NODES[r.b];return boxFacets((a.x+b.x)/2,(a.z+b.z)/2,Math.hypot(b.x-a.x,b.z-a.z),.12+r.trust/150,.25+r.latency/80,Math.atan2(b.z-a.z,b.x-a.x));}).join('\n');
  download('trust-relief.stl',new Blob([`solid trust_relief\n${facets}\nendsolid trust_relief\n`],{type:'model/stl'}));
}
