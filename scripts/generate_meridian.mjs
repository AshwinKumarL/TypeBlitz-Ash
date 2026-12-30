// Run with node scripts/generate_meridian.mjs. All coordinates are metres, Y up.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Vector3, Color } from 'three';
import { fileURLToPath } from 'node:url';

const theme = process.argv[2] || 'meridian';
if (!['meridian','ember','neon','forest'].includes(theme)) throw new Error('Unknown world theme');
const output = fileURLToPath(new URL(`../public/models/${theme}/endless/`, import.meta.url));
mkdirSync(output, { recursive: true });
const pi = Math.PI;
const v = (x,y,z) => new Vector3(x,y,z);
const json = (name,data) => writeFileSync(output+name, JSON.stringify(data));
const palette = new Map();
const themeColors = {
  forest: { '#586d6b':'#52694c','#6b8580':'#667c53','#475e69':'#405b44',
    '#677c81':'#587052','#839b84':'#77915c' },
  ember: { '#193f42':'#794932','#245655':'#a56139','#337368':'#c2844d','#478679':'#dfaa69',
    '#1c6878':'#b8793d','#277e89':'#ca904b','#2b8990':'#d79b56','#91caca':'#f2c37c',
    '#839b84':'#c18a58','#586d6b':'#a25c3d','#6b8580':'#b7754d','#475e69':'#814632','#677c81':'#b66f48' },
  neon: { '#193f42':'#30245c','#245655':'#473782','#337368':'#7152a8','#478679':'#a56acb',
    '#1c6878':'#242449','#277e89':'#353460','#2b8990':'#48417a','#91caca':'#52dce5',
    '#839b84':'#514b72','#586d6b':'#393653','#6b8580':'#50446c','#475e69':'#292a45','#677c81':'#554875' }
};
const up = v(0,1,0);
const sun = v(-.65,.75,.28).normalize();
const clamp = n => Math.min(1,Math.max(0,n));
const ease = n => clamp(n)**2 * (3-2*clamp(n));

// Batch flat-shaded triangles into a vertex-coloured, unlit glTF primitive.
// Lighting is baked per face so the coastal palette stays stable across devices.
class Mesh {
  positions = [];
  colors = [];
  face(a,b,c,hex,lit=true) {
    hex = themeColors[theme]?.[hex] || hex;
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (!palette.has(hex)) palette.set(hex,new Color(hex).toArray());
    const light = lit ? .48 + .38*Math.max(0,normal.dot(sun)) + .24*Math.max(0,normal.y) : 1;
    const rgb = palette.get(hex).map(n=>Math.round(255*clamp(n*light)));
    for (const p of [a,b,c]) {
      this.positions.push(p.x,p.y,p.z);
      this.colors.push(...rgb,255);
    }
  }
  quad(a,b,c,d,color,lit=true) {
    this.face(a,b,c,color,lit);
    this.face(a,c,d,color,lit);
  }
  box(p,w,h,d,color,yaw=0,lit=true) {
    const corners = [];
    for(const y of [0,h]) for(const [x,z] of [[-w,-d],[-w,d],[w,d],[w,-d]]) {
      corners.push(v(x/2,y,z/2).applyAxisAngle(up,yaw).add(p));
    }
    const q = (...i) => this.quad(...i.map(k=>corners[k]),color,lit);
    q(4,5,6,7);
    q(3,2,1,0);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      q(j,i,i+4,j+4);
    }
  }
  taper(p,r,t,h,color,n=10,lit=true) {
    const at = (i,r,y) => v(r*Math.cos(i*2*pi/n),y,r*Math.sin(i*2*pi/n)).add(p);
    for(let i=0;i<n;i++) {
      const a=at(i,r,0), b=at(i+1,r,0), c=at(i+1,t,h), d=at(i,t,h);
      this.face(a,d,b,color,lit);
      if(t) {
        this.face(b,d,c,color,lit);
        this.face(d,at(0,0,h),c,color,lit);
      }
    }
  }
  beam(a,b,r,color) {
    const axis=b.clone().sub(a).normalize();
    const side=axis.clone().cross(Math.abs(axis.y)>.9?v(1,0,0):up).normalize().multiplyScalar(r);
    const other=axis.clone().cross(side);
    const points=[side,other,side.clone().negate(),other.clone().negate()];
    for(let i=0;i<4;i++){
      const s=points[i],t=points[(i+1)%4];
      this.quad(a.clone().add(s),a.clone().add(t),b.clone().add(t),b.clone().add(s),color);
    }
  }
}

function exportGLB(name, parts) {
  const doc={asset:{version:'2.0',generator:'TypeBlitz Meridian'},extensionsUsed:['KHR_materials_unlit'],
    scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[],
    materials:[{name:'Meridian',doubleSided:true,extensions:{KHR_materials_unlit:{}}}]};
  const bytes=[];
  let size=0;
  function add(buf,accessor) {
    const bufferView=doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:buf.length,target:34962})-1;
    bytes.push(buf);
    size+=buf.length;
    return doc.accessors.push({bufferView,...accessor})-1;
  }
  for(const [label,m] of Object.entries(parts)) {
    const p=new Float32Array(m.positions);
    const count=p.length/3;
    const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    for(let i=0;i<p.length;i++){
      const a=i%3;
      bounds.min[a]=Math.min(bounds.min[a],p[i]);
      bounds.max[a]=Math.max(bounds.max[a],p[i]);
    }
    const POSITION=add(Buffer.from(p.buffer),{componentType:5126,type:'VEC3',count,...bounds});
    const COLOR_0=add(Buffer.from(m.colors),{componentType:5121,type:'VEC4',count,normalized:true});
    const mesh=doc.meshes.push({name:label,primitives:[{attributes:{POSITION,COLOR_0},material:0}]})-1;
    doc.scenes[0].nodes.push(doc.nodes.push({name:label,mesh})-1);
  }
  doc.buffers.push({byteLength:size});
  const header=Buffer.alloc(12);
  const content=JSON.stringify(doc);
  const data=Buffer.from(content.padEnd(Math.ceil(Buffer.byteLength(content)/4)*4,' '));
  const chunk=(length,type)=>{const b=Buffer.alloc(8);b.writeUInt32LE(length);b.write(type,4);return b;};
  header.write('glTF');
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(28+data.length+size,8);
  writeFileSync(output+name,Buffer.concat([header,chunk(data.length,'JSON'),data,chunk(size,'BIN\0'),...bytes]));
}

const steel='#607788', cream='#f9edcf', gold='#ffcf76', red='#bd4533', dark='#26384a';
const kit={};
const prop=name=>kit[name]=new Mesh();
const pine=prop('WindPine');
if (theme === 'ember') {
  pine.taper(v(0,-1,0),.65,.45,8,'#60884d',7);
  pine.beam(v(0,3,0),v(1.7,4,0),.42,'#709857');
  pine.taper(v(1.7,4,0),.42,.3,2.7,'#709857',7);
} else if (theme === 'neon') {
  pine.box(v(0,-1,0),4,10,4,'#34345b');
  pine.box(v(0,9,0),4.4,.4,4.4,'#a45bf3',0,false);
  for(let y=1;y<9;y+=2) {
    pine.box(v(0,y,0),4.05,.25,4.05,'#51dce5',0,false);
  }
} else {
  pine.taper(v(0,-1,0),.3,.2,4,'#755947',7);
  for(let i=0;i<4;i++) pine.taper(v(-i*.28,2+i*1.7,0),2.4-i*.42,0,4.2,['#193f42','#245655','#337368','#478679'][i],8);
}
const buoy=prop('Buoy');
buoy.taper(v(0,-.7,0),1.45,1,1.4,red);
buoy.taper(v(0,.7,0),.65,.45,1.5,cream);
buoy.taper(v(0,2.2,0),.38,.38,.75,gold,8,false);
const lamp=prop('Lantern');
lamp.box(v(0,-.5,0),.18,7.4,.18,steel);
lamp.box(v(0,6.5,0),2.2,.2,.25,steel);
lamp.box(v(0,6.3,0),1.9,.19,.35,gold,0,false);
const gull=prop('Gull');
for(const side of [-1,1]) {
  const tip=v(side*1.2,.34,.4);
  gull.face(v(0,0,-.25),v(side*.5,.22,-.32),tip,cream,false);
  gull.face(v(0,0,-.25),tip,v(0,0,.3),cream,false);
}
const rock=prop('Basalt');
if (theme === 'ember') {
  rock.taper(v(0,-.9,0),5,3.8,4,'#a45b38',7);
  rock.taper(v(0,3.1,0),3.8,3.6,2,'#d88a51',7);
} else {
  rock.taper(v(0,-.9,0),2.4,1.3,2.6,'#536471',7);
  rock.taper(v(0,1.7,0),1.3,.5,.7,'#839091',7);
}
const scrub=prop('CoastalScrub');
for(const [x,z,r,h] of [[0,0,1.2,1.35],[-.9,.4,.8,.9],[.8,-.5,.85,1.05]]) {
  scrub.taper(v(x,-.25,z),r,r*.55,h*.68,'#557a59',6);
  scrub.taper(v(x,h*.68-.25,z),r*.55,0,h*.4,'#729565',6);
}
const grass=prop('DuneGrass');
for(let i=0;i<9;i++){
  const a=i*2*pi/9, x=Math.cos(a), z=Math.sin(a);
  grass.face(v(x*.22,-.2,z*.22),v(x*.22+.13,-.2,z*.22),v(x*.8-.28,.7+(i%3)*.19,z*.8),i%2?'#a0a96d':'#768e58');
}
const boat=prop('Cutter');
boat.taper(v(0,-1,0),1.6,2.2,2,red,8);
boat.box(v(0,1,0),2.8,1.9,2.8,cream);
boat.box(v(0,2,0),2.9,.55,2.9,dark);
boat.box(v(0,2.9,0),.12,4,.12,steel);
boat.box(v(0,6.9,0),.42,.42,.42,gold,0,false);
const tower=prop('Beacon');
tower.taper(v(0,-2,0),6,3,26,cream,14);
for(let i=0;i<3;i++) tower.taper(v(0,3+i*8,0),5.48-i*.92,4.98-i*.92,4,red,14);
tower.taper(v(0,24,0),4.5,4.5,1,dark,14);
tower.taper(v(0,25,0),2.9,2.9,4,gold,14,false);
for(let i=0;i<12;i++) tower.box(v(2.93*Math.cos(i*pi/6),25,2.93*Math.sin(i*pi/6)),.22,4,.22,dark);
tower.taper(v(0,29,0),3.7,0,3.2,red,14);
tower.taper(v(0,32,0),.25,0,2,steel);
exportGLB('kit.glb',kit);


const sections = theme === 'ember' ? [
  ['last_signal',360,-40,16,1], ['flooded_mile',320,34,-8,2],
  ['mountain_tunnel',400,-42,12,1], ['empty_station',340,27,4,1],
  ['glass_bridge',420,38,22,1], ['other_coast',380,-46,9,2],
  ['hidden_grid',300,24,1,2], ['meridian_gate',400,44,17,1],
  ['sea_arch',340,-38,7,2], ['salt_marsh',360,30,-4,1],
] : theme === 'neon' ? [
  ['last_signal',360,24,5,2], ['flooded_mile',320,-38,-2,1],
  ['mountain_tunnel',400,28,8,2], ['empty_station',340,-36,2,1],
  ['glass_bridge',420,42,13,1], ['other_coast',380,-26,5,2],
  ['hidden_grid',300,38,2,1], ['meridian_gate',400,-42,11,2],
  ['sea_arch',340,24,3,1], ['salt_marsh',360,-34,-3,2],
] : [
  // Name, length, maximum heading, height, number of sweeps
  ['last_signal',360,32,9,1],
  ['flooded_mile',320,-23,-4,2],
  ['mountain_tunnel',400,36,11,1],
  ['empty_station',340,-18,2,1],
  ['glass_bridge',420,-30,19,1],
  ['other_coast',380,42,8,1],
  ['hidden_grid',300,-16,1,2],
  ['meridian_gate',400,-37,14,1],
  ['sea_arch',340,34,5,2],
  ['salt_marsh',360,-29,-3,1],
];
const manifest={
  name:theme === 'ember' ? 'Ember Circuit' : theme === 'neon' ? 'Neon Drift Protocol' : theme === 'forest' ? 'Redwood Forest' : 'The Meridian Run',
  theme,version:1,units:'metres',coordinateSystem:'Y up, +Z forward',
  kit:'kit.glb',maxHeadingDeg:60,minProgress:180,progressSlack:10,corridorHalfWidth:80,
  sky: theme === 'ember' ? {horizon:'#ffc18b',mid:'#b97860',top:'#684d69',fog:'#ca9b79'}
    : theme === 'neon' ? {horizon:'#aa65bd',mid:'#53467e',top:'#242343',fog:'#665683'}
    : theme === 'forest' ? {horizon:'#9bbfaf',mid:'#508171',top:'#294a42',fog:'#638a77'}
    : {horizon:'#ffceac',mid:'#638fa6',top:'#183e65',fog:'#8eacb7'},
  sunDirection:[-.65,.75,.28],sections:[]
};

function build([id,length,turn,height,cycles],index) {
  let seed=741+index*1001;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const m=new Mesh(), instances=[],samples=[];
  const center=v(0,0,0);
  const yaw=d=>turn*pi/180*Math.sin(pi*cycles*d/length)**2 * (cycles===2&&d>length/2?-1:1);
  const elevation=d=>height*Math.sin(pi*d/length)**2;
  const slope=d=>height*pi/length*Math.sin(2*pi*d/length);
  for(let d=0;d<=length;d+=2){
    if(d) center.add(v(Math.sin(yaw(d-1)),0,Math.cos(yaw(d-1))).multiplyScalar(2));
    center.y=elevation(d);
    const tangent=v(Math.sin(yaw(d)),slope(d),Math.cos(yaw(d))).normalize();
    const right=v(-Math.cos(yaw(d)),0,Math.sin(yaw(d)));
    samples.push({distance:d,position:center.toArray(),tangent:tangent.toArray(),right:right.toArray(),section:id});
  }
  const point=(d,x,y=0)=>{
    const s=samples[d/2];
    return new Vector3(...s.position).addScaledVector(new Vector3(...s.right),x).addScaledVector(up,y);
  };
  const place=(name,d,x,h,scale=1)=>instances.push([name,...point(d,x,h).toArray(),yaw(d),scale]);
  const box=(d,x,h,w,t,l,color,lit=true)=>m.box(point(d,x,h),w,t,l,color,yaw(d),lit);
  const strip=(a,b,x1,x2,y1,y2,color,lit=false)=>{
    m.quad(point(a,x1,y1),point(a,x2,y2),point(b,x2,y2),point(b,x1,y1),color,lit);
  };
  const bridge=id==='glass_bridge', wet=id==='flooded_mile'||id==='salt_marsh';
  const tunnel=id==='mountain_tunnel', harbor=id==='other_coast'||id==='empty_station';
  const oceanSide=id==='other_coast'?-1:1;
  const coast=(d,side)=>{
    const blend=ease(Math.min(d,length-d)/56);
    if(theme === 'ember') {
      const ridge = 12 + 12*Math.sin(d*.024+index+side);
      return [[9,-.3],[12,.1],[19,1+blend*2],[28,2+blend*ridge],
        [45,3+blend*(ridge+12)],[64,4+blend*(ridge+24)],[80,3+blend*14],[112,-6]];
    }
    if(theme === 'neon') {
      return [[9,-.3],[12,.1],[19,-.5],[28,-.5],[45,-.5],[64,-.5],[80,-.5],[112,-6]];
    }
    if(theme === 'forest') {
      const hill=10+9*Math.sin(d*.021+index+side);
      return [[9,-.3],[12,.1],[19,1],[28,2+blend*hill],[45,3+blend*(hill+8)],
        [64,4+blend*(hill+12)],[80,3+blend*10],[112,-6]];
    }
    const cliff=side!==oceanSide && !bridge && !wet && !harbor;
    const land=cliff ? 16+10*Math.sin(d*.027+index)+random()*6 : 0;
    const sea=-6-elevation(d);
    const shore=bridge ? sea : wet ? -.45 : harbor?-.3:cliff?1.4:sea;
    return [[9,-.3],[12,.2+blend*shore],[19,-1+blend*(shore+1)],
      [28,-3+blend*(cliff?land:shore+3)],[45,-5+blend*(cliff?land+14:sea+5)],
      [64,-6+blend*(cliff?land+23:sea+6)],[80,-6+blend*(cliff?land+35:sea+6)],
      [112,sea]];
  };
  let previous;
  for(let d=0;d<=length;d+=2){
    const sides=[-1,1].map(side=>coast(d,side));
    if(d){
      const a=d-2;
      strip(a,d,-9,9,0,0,wet?'#283f4c':'#303b4b');
      for(const x of [-3.5,0,3.5]) if(a%12<6) strip(a,d,x-.075,x+.075,.025,.025,'#e8edf0');
      for(const side of [-1,1]){
        strip(a,d,side*7,side*7.17,.025,.025,'#f5e8c8');
        strip(a,d,side*8.54,side*8.72,.8,.8,steel);
        strip(a,d,side*8.54,side*8.54,.58,.8,'#9fb7bd');
        strip(a,d,side*9,side*9,0,-.75,dark);
        strip(a,d,side*9,side*7,-.75,-.75,dark);
        const k=side===1?1:0;
        const row=sides[k],prev=previous[k];
        for(let j=1;j<row.length;j++){
          const [x,h]=row[j], [u,g]=row[j-1];
          const sea=theme==='meridian' && j>=4 && (side===oceanSide||wet||bridge||harbor);
          const color=sea ? ['#1c6878','#277e89','#2b8990'][j%3] :
            theme==='ember' ? ['#b76f48','#c18a58','#a25c3d'][j%3]
            : theme==='neon' ? ['#393653','#50446c','#292a45'][j%3]
            : j<3 ? '#839b84' : ['#586d6b','#6b8580','#475e69','#677c81'][j%4];
          const p=point(a,side*u,prev[j-1][1]), q=point(a,side*x,prev[j][1]);
          const r=point(d,side*x,h),s=point(d,side*u,g);
          if(bridge && j<4 && a>=56 && d<=length-56) continue;
          if(tunnel && j===1 && a>=62 && d<=length-64) continue;
          if(side===1) m.quad(p,q,r,s,color,!sea);
          else m.quad(q,p,s,r,color,!sea);
          if(sea && a>58 && a<length-58 && random()<.16){
            const x0=u+random()*(x-u-5);
            const y=-6-elevation(a)+.07;
            m.face(point(a,side*x0,y),point(a,side*(x0+4),y),point(d,side*(x0+1),y),'#91caca',false);
          }
        }
        if(a%8===0) {
          box(a,side*8.63,0,.18,.85,.18,steel);
          box(a,side*8.48,.63,.12,.13,.32,side===1?gold:cream,false);
        }
        if(wet && a%12===0) strip(a,d,side*7.4,side*8.1,.03,.03,'#729594');
      }
    }
    previous=sides;
    if(d<30 || d>length-30) continue;
    for(const side of [-1,1]){
      if(theme==='forest' && !tunnel && !bridge && d%8===0) {
        for(const x of [17,28,42,60]) {
          const row=sides[side===1?1:0];
          let j=1;
          while(j<row.length-1 && row[j][0]<x) j++;
          const t=(x-row[j-1][0])/(row[j][0]-row[j-1][0]);
          const h=row[j-1][1]+t*(row[j][1]-row[j-1][1]);
          place('WindPine',d,side*(x+random()*2),h,1.3+random()*1.8);
        }
      }
      if(theme==='neon' && d%16===0 && !tunnel && !bridge) {
        const x=side*(25+(d%3)*5), h=12+random()*34;
        box(d,x,-1,9,h,12,'#34345b');
        box(d,x,h-1,9.5,.7,12.5,'#a45bf3',false);
        for(let y=3;y<h-2;y+=4) box(d,x,y,9.1,.32,12.1,side===1?'#51dce5':'#bd69ef',false);
      }
      if(theme==='ember' && d%24===0 && !tunnel && !bridge) {
        place('Basalt',d,side*(27+random()*12),1,2+random()*3);
      }
      if(!bridge && !tunnel && !harbor && side!==oceanSide && d%6===0) {
        const variation = (Math.sin(d*12.9898+index*78.233)*43758.5453)%1;
        const n = Math.abs(variation);
        const x = 12.6+n*3;
        const row=sides[side===1?1:0];
        const t=(x-row[1][0])/(row[2][0]-row[1][0]);
        const h=row[1][1]+t*(row[2][1]-row[1][1]);
        place('DuneGrass',d,side*x,h,.75+n*.65);
        if(d%18===0 && !wet) {
          const bx=16+n*2;
          const bt=(bx-row[1][0])/(row[2][0]-row[1][0]);
          place('CoastalScrub',d,side*bx,row[1][1]+bt*(row[2][1]-row[1][1]),.8+n);
        }
      }
      if(d%36===0 && !tunnel && !bridge) place('Lantern',d,side*8.9,0);
      if(side!==oceanSide && !bridge && !wet && !harbor && !tunnel && d%8===0) {
        place('WindPine',d,side*(15+random()*5),sides[side===1?1:0][2][1],.55+random()*.95);
        if(d%16===0) place('Basalt',d,side*14,-.6,1+random());
      }
      if(theme==='meridian' && side===oceanSide && !tunnel && d%24===0) {
        place('Basalt',d,side*42,-6-elevation(d),1+random()*1.5);
        if(d%48===0) place('Buoy',d,side*62,-6-elevation(d));
      }
    }
    if(d%46===0&&!tunnel) place('Gull',d,random()*42-21,12+random()*8,1.2);
    if(bridge && d%24===0) box(d,0,-30,5,29.3,4,steel);
    if(wet && d%10===0) {
      for(const side of [-1,1]) {
        box(d,side*10,0,.22,1.3,.22,red);
        box(d,side*10,1.3,.32,.38,.32,gold,false);
      }
    }
    if(tunnel && d>=64 && d<=length-64) {
      const arch=(s,k,r)=>point(s,Math.cos(k*pi/12)*r,Math.sin(k*pi/12)*r+2);
      for(let k=0;k<12;k++) {
        m.quad(arch(d-2,k,12),arch(d-2,k+1,12),arch(d,k+1,12),arch(d,k,12),k%2?'#465667':'#3c4b5b',false);
        if(d%12===0) m.beam(arch(d,k,11.85),arch(d,k+1,11.85),.23,steel);
      }
      for(const side of [-1,1]){
        strip(d-2,d,side*12,side*12,-1,2,dark);
        strip(d-2,d,side*9,side*12,.04,.2,'#677b87');
        strip(d-2,d,side*9.4,side*9.4,.06,1.06,'#344455');
        strip(d-2,d,side*9.4,side*12,1.06,1.06,'#526776');
        strip(d-2,d,side*9.4,side*9.4,.95,1.01,gold);
        if(d%12===0) box(d,side*5,12.5,.7,.27,4,gold,false);
      }
    }
  }
  if(bridge){
    for(const d of [110,310]) {
      for(const side of [-1,1]) {
        box(d,side*11,-4,1.6,35,2.2,'#82aeb8');
        for(let j=1;j<=8;j++) for(const dir of [-1,1]) {
          m.beam(point(d,side*11,30-j*2),point(d+dir*j*12,side*9,0),.1,cream);
        }
      }
      box(d,0,28,23,1.5,2.2,steel);
    }
    for(let d=20;d<length-20;d+=2){
      for(const x of [-8,8]) strip(d,d+2,x-.3,x+.3,.04,.04,'#60d6d9');
      if(d%8===0) strip(d,d+2,-8,8,.012,.012,'#466478');
      if(d%8===0) for(const side of [-1,1]) box(d,side*8.7,.8,.13,1.05,.13,steel);
      for(const side of [-1,1]) strip(d,d+2,side*8.7,side*8.7,1.75,1.85,cream);
    }
  }
  if(theme==='meridian' && (id==='last_signal'||id==='meridian_gate')){
    const d=id==='last_signal'?152:230;
    const side=id==='last_signal'?1:-1;
    place('Basalt',d,side*24,-12,6);
    for(const offset of [-10,10]) place('Basalt',d+offset,side*21,-8,3.6);
    box(d,side*24,1.4,13,.6,13,steel);
    place('Beacon',d,side*24,2,.84);
    box(d+12,side*22,1,11,5,8,cream);
    box(d+12,side*22,6,12,1,9,red);
    for(const sign of [-1,1]) box(d+12,side*22+sign*2,3,1.8,1.8,8.2,gold,false);
    for(let i=0;i<5;i++) place('Cutter',d+30+i*20,side*54,-6-elevation(d+30+i*20),1.1);
  }
  if(harbor && theme==='meridian') {
    for(let d=66;d<length-60;d+=28){
      const side=id==='empty_station'?-1:1;
      const x=side*23;
      const h=id==='empty_station'?6:6+random()*7;
      box(d,x,-3,14,h+3,21,['#b67c60','#e3c799','#8ba4a8'][d%3]);
      box(d,x,h,15,.42,22,red);
      const corner=(dx,dy,dz)=>v(dx,dy,dz).applyAxisAngle(up,yaw(d)).add(point(d,x,h));
      for(const sign of [-1,1]){
        m.quad(corner(sign*7.6,.35,-11),corner(sign*7.6,.35,11),corner(0,3,11),corner(0,3,-11),red);
        m.face(corner(-7,.3,sign*10.5),corner(7,.3,sign*10.5),corner(0,3,sign*10.5),cream);
      }
      box(d,x-side*7,-.3,.4,3.7,2.4,dark);
      box(d,x-side*7,3.35,.8,.26,3,cream);
      for(const i of [-2,-1,1,2]) {
        box(d+i*4,x-side*7,1.7,.32,2.7,2.2,cream);
        box(d+i*4,x-side*7,1.9,.54,2.3,1.8,gold,false);
        box(d+i*4,x-side*7,1.9,.58,2.3,.12,dark);
        box(d+i*4,x-side*7,3,.58,.12,1.8,dark);
      }
      if(h>9) for(const i of [-2,-1,0,1,2]) {
        box(d+i*4,x-side*7,6,.38,2.6,2.1,cream);
        box(d+i*4,x-side*7,6.2,.54,2.2,1.7,dark);
        box(d+i*4,x-side*7,6.2,.6,2.2,.12,cream);
      }
      if(id==='empty_station'){
        box(d,-14,-1,7,1.5,28,steel);
        box(d,-14,6,8,.5,28,dark);
        box(d,-11,0,.25,6,.3,steel);
        for(const x of [-19,-20.5]) strip(d-14,d+14,x-.1,x+.1,.06,.06,cream);
      } else {
        box(d,-22,-6,12,6,6,'#926f4b');
        place('Cutter',d,-37,-6-elevation(d),1.4);
      }
    }
  }
  if(id==='hidden_grid'||id==='meridian_gate'){
    for(const d of [70,160,250]){
      for(const side of [-1,1]) box(d,side*10,0,1,9,1,steel);
      box(d,0,8,21,1,1,dark);
      for(let i=-3;i<=3;i++) box(d,i*2,8.25,1.3,.42,1.2,i===0?gold:'#79e6db',false);
      for(let i=-2;i<=2;i++) strip(d-4,d-2,i*2-1,i*2+1,.03,.03,cream);
    }
  }
  if(id==='sea_arch') {
    for(let i=0;i<12;i++){
      const a=i*pi/12,b=(i+1)*pi/12;
      m.beam(point(170,Math.cos(a)*18,Math.sin(a)*21),point(170,Math.cos(b)*18,Math.sin(b)*21),4,'#76858a');
    }
  }
  const entry={id,type:id,glb:id+'.glb',json:id+'.json'};
  const transform=s=>({position:s.position,tangent:s.tangent,right:s.right,yawDeg:0});
  const meta={id,type:id,version:1,length,totalLength:length,rise:0,turnDeg:0,
    laneCount:4,laneWidth:3.5,laneOffsets:[-5.25,-1.75,1.75,5.25],roadHalfWidth:9,corridorHalfWidth:80,
    entrance:transform(samples[0]),exit:transform(samples.at(-1)),bounds:{min:[-220,-35,0],max:[220,70,length]},
    instances,samples};
  exportGLB(entry.glb,{[id]:m});
  json(entry.json,meta);
  manifest.sections.push(entry);
}
sections.forEach(build);
json('manifest.json',manifest);
