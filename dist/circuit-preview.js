// Top-down 2D preview of a custom circuit document: a geometry model, an SVG thumbnail,
// and a readable description. Uses the same coordinates as the 3D builder (x/z plane).
import {PARTS,UNO_PINS,DRIVER_MODES,allBoards,gridSpec,holePosition,componentHoles,endpointList} from './circuit-model.js?v=4ed158d159';
import {COLORS} from './simulation.js?v=4ed158d159';

const VIEW_PAD=4,BOARD_PAD=2.6,PART_PAD=1.3,UNO_PAD_X=6,UNO_PAD_Z=4.5;
const RAIL_ROWS=['P','N','P2','N2'];
const PART_FILL={resistor:'#b98a52',button:'#3d4a5a',knob:'#3b5f8f',rgb:'#c7b3e3',servo:'#3f6fb0',buzzer:'#2c2f33',sensor:'#3f78a8'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>Number(v.toFixed(1));
const xz=p=>[p[0],p[2]];

function bounds(points,padX,padZ=padX){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 const x=Math.min(...xs)-padX,z=Math.min(...zs)-padZ;
 return {x,z,w:Math.max(...xs)+padX-x,h:Math.max(...zs)+padZ-z};
}
function boardRect(board){
 const spec=gridSpec(board),rows=[...spec.rows,...(board.type==='breadboard'?RAIL_ROWS:[])],points=[];
 for(const row of rows)for(const col of [1,spec.columns])points.push(xz(holePosition(board,row,col)));
 const strips=rows.map(row=>({rail:RAIL_ROWS.includes(row)?row:null,from:xz(holePosition(board,row,1)),to:xz(holePosition(board,row,spec.columns))}));
 return {id:board.id,type:board.type,pitch:spec.pitch,strips,...bounds(points,BOARD_PAD)};
}
function partColor(part){
 if(part.type==='led')return COLORS[part.properties.color]||COLORS.red;
 return PART_FILL[part.type]||'#8a8578';
}

export function previewModel(doc){
 const positions=new Map(endpointList(doc).map(e=>[e.id,xz(e.position)]));
 const uno=bounds(UNO_PINS.map(p=>xz(p.position)),UNO_PAD_X,UNO_PAD_Z);
 const boards=allBoards(doc).map(boardRect);
 const parts=doc.components.map(p=>({id:p.id,type:p.type,color:partColor(p),points:componentHoles(doc,p).map(h=>positions.get(h.id)).filter(Boolean)})).filter(p=>p.points.length);
 const wires=doc.wires.map(w=>({id:w.id,color:w.color,from:positions.get(w.from),to:positions.get(w.to)})).filter(w=>w.from&&w.to);
 const corners=[uno,...boards].flatMap(r=>[[r.x,r.z],[r.x+r.w,r.z+r.h]]);
 const all=bounds([...corners,...parts.flatMap(p=>p.points),...wires.flatMap(w=>[w.from,w.to])],VIEW_PAD);
 return {viewBox:[all.x,all.z,all.w,all.h].map(n),uno,boards,shield:doc.shield===true,parts,wires};
}

function rect(r,cls,extra=''){return `<rect class="${cls}" x="${n(r.x)}" y="${n(r.z)}" width="${n(r.w)}" height="${n(r.h)}" ${extra}/>`;}
const HOLE=.9,RAIL_COLOR={P:'#d66a5a',P2:'#d66a5a',N:'#5a7fb0',N2:'#5a7fb0'};
// A dashed line whose dash period equals the grid pitch draws one dot per hole.
function holeStrip(s,pitch,color){
 return `<line x1="${n(s.from[0]-HOLE/2)}" y1="${n(s.from[1])}" x2="${n(s.to[0]+HOLE/2)}" y2="${n(s.to[1])}" stroke="${color}" stroke-width="${HOLE}" stroke-dasharray="${HOLE} ${n(pitch-HOLE)}"/>`;
}
function boardSVG(b){
 if(b.type==='proto')return rect(b,'pv-proto','rx="1.5" fill="#4f8a5e" stroke="#2f5d3b" stroke-width=".4" opacity=".92"')+b.strips.map(s=>holeStrip(s,b.pitch,'#c9a54a')).join('');
 const mid=b.z+b.h/2;
 const rails=b.strips.filter(s=>s.rail).map(s=>`<line x1="${n(s.from[0])}" y1="${n(s.from[1]+(s.rail.startsWith('P')?-1.1:1.1))}" x2="${n(s.to[0])}" y2="${n(s.to[1]+(s.rail.startsWith('P')?-1.1:1.1))}" stroke="${RAIL_COLOR[s.rail]}" stroke-width=".35" opacity=".7"/>`).join('');
 return rect(b,'pv-board','rx="1.8" fill="#f4eee2" stroke="#cbbfa9" stroke-width=".5"')+`<line x1="${n(b.x+2)}" y1="${n(mid)}" x2="${n(b.x+b.w-2)}" y2="${n(mid)}" stroke="#ddd2bf" stroke-width="1.6"/>`+rails+b.strips.map(s=>holeStrip(s,b.pitch,'#cbbfa8')).join('');
}
function partSVG(p){
 const cls=`pv-part pv-${p.type}`;
 if(p.type==='led'||p.type==='rgb'){
  const cx=p.points.reduce((s,q)=>s+q[0],0)/p.points.length,cz=p.points.reduce((s,q)=>s+q[1],0)/p.points.length;
  return `<circle class="${cls}" cx="${n(cx)}" cy="${n(cz)}" r="2.6" fill="${p.color}" stroke="#00000033" stroke-width=".4"/>`;
 }
 return rect(bounds(p.points,PART_PAD),cls,`rx="1" fill="${p.color}" stroke="#00000033" stroke-width=".4"`);
}

export function previewSVG(doc,{title='Custom circuit'}={}){
 const m=previewModel(doc),u=m.uno;
 const headers=[u.z+UNO_PAD_Z-1,u.z+u.h-UNO_PAD_Z-1].map(z=>`<rect x="${n(u.x+UNO_PAD_X-1.5)}" y="${n(z)}" width="${n(u.w-2*UNO_PAD_X+3)}" height="2" rx=".4" fill="#1d2b36"/>`).join('');
 const body=[
  rect(u,'pv-uno','rx="2.5" fill="#2f7088"')+headers,
  ...m.boards.map(boardSVG),
  ...m.parts.map(partSVG),
  ...m.wires.map(w=>`<line class="pv-wire" x1="${n(w.from[0])}" y1="${n(w.from[1])}" x2="${n(w.to[0])}" y2="${n(w.to[1])}" stroke="${esc(w.color)}" stroke-width="1.1" stroke-linecap="round"/>`),
  ...m.wires.flatMap(w=>[w.from,w.to]).map(([x,z])=>`<circle cx="${n(x)}" cy="${n(z)}" r=".7" fill="#26354d"/>`)
 ].join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.viewBox.join(' ')}" role="img" aria-label="${esc(title)}" preserveAspectRatio="xMidYMid meet"><title>${esc(title)}</title>${body}</svg>`;
}

function formatOhms(ohms){return ohms>=1000?`${n(ohms/1000)} kΩ`:`${ohms} Ω`;}
function partDetails(part){
 const v=part.properties||{},out=[];
 if(v.ohms!==undefined)out.push(formatOhms(v.ohms));
 if(v.color)out.push(String(v.color));
 if(v.value!==undefined&&part.type==='knob')out.push(`${v.value}%`);
 if(v.angle!==undefined)out.push(`${v.angle}°`);
 if(v.distance!==undefined)out.push(`${v.distance} cm`);
 return out.join(' · ');
}
function driverText([pin,{mode,value}]){
 const unit={blink:` ${value} ms`,pwm:` ${value}/255`,servo:` ${value}°`,tone:` ${value} Hz`}[mode]??'';
 return `${pin} · ${DRIVER_MODES[mode]??mode}${unit}`;
}

export function describeCircuit(doc){
 const names=new Map(endpointList(doc).map(e=>[e.id,e.name]));
 const place=p=>`${p.board==='proto'?'Shield':p.board.toUpperCase()} ${p.row}${p.col}`;
 return {
  parts:doc.components.map(p=>({id:p.id,type:p.type,name:PARTS[p.type]?.name??p.type,place:place(p),details:partDetails(p)})),
  wires:doc.wires.map(w=>({id:w.id,color:w.color,from:names.get(w.from)??w.from,to:names.get(w.to)??w.to})),
  drivers:Object.entries(doc.drivers||{}).map(driverText)
 };
}
