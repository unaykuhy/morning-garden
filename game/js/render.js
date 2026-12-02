import { GardenGL } from './webgl.js';
import { plantStage } from './plants.js';

// Keep v1's logical coordinates independent of the 3D camera and simulation.
export const PLOTS=Array.from({length:12},(_,i)=>({x:341+i%4*148,y:239+Math.floor(i/4)*91,w:128,h:70}));
const TAU=Math.PI*2,GREEN=['#4A7C3A','#669944','#82B552','#A2C86B'],WOOD='#B07A4A';
const world=(x,y)=>[(x-627)/44,0,(y-365)/32];
const logical=p=>({x:p[0]*44+627,y:p[2]*32+365});
const bedPosition=i=>world(PLOTS[i].x+64,PLOTS[i].y+35);
// The pond's entire shoreline sits beyond the bed rims, across a clear path.
// Its center stays inside the original refill region in both fixed cameras.
const landmarks={pond:world(994,492),compost:world(275,377),stall:world(247,232)};
let scene,backView=false,cameraRevision=0;
const sideCamera={eye:[7,10.7,23],target:[0,1.2,0],span:23,aspect:1280/720};
const backCamera={eye:[-23,11,8],target:[-1.5,0,0],span:24,aspect:1280/720};
const camera=()=>backView?backCamera:sideCamera;
export function toggleCamera(){backView=!backView;cameraRevision++;return backView?'Back view':'Side view';}
function random(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function groundPoint(x,y){const r=scene.gl.ray(x,y,camera()),t=(.16-r.origin[1])/r.direction[1];return r.origin.map((v,i)=>v+r.direction[i]*t);}
export function gardenPoint(x,y){return scene?logical(groundPoint(x,y)):{x,y};}
export function getPlotCenter(i){return scene?scene.gl.project(bedPosition(i).map((v,j)=>j===1?.17:v),camera()):{x:PLOTS[i].x+64,y:PLOTS[i].y+35};}
export function getLandmarkPoint(id){return scene?scene.gl.project(landmarks[id],camera()):{x:970,y:503};}
function boxDistance(ray,min,max){let near=0,far=1000;for(let i=0;i<3;i++){if(Math.abs(ray.direction[i])<1e-7){if(ray.origin[i]<min[i]||ray.origin[i]>max[i])return Infinity;continue;}let a=(min[i]-ray.origin[i])/ray.direction[i],b=(max[i]-ray.origin[i])/ray.direction[i];if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return Infinity;}return near;}
export function plotAt(x,y){
  if(!scene)return PLOTS.findIndex(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y-12&&y<=p.y+p.h);
  const ray=scene.gl.ray(x,y,camera());let distance=Infinity,index=-1;
  for(let i=0;i<12;i++){const [px,,pz]=bedPosition(i),t=boxDistance(ray,[px-1.43,.03,pz-1.06],[px+1.43,.28,pz+1.06]);if(t<distance){distance=t;index=i;}}
  if(index>=0)return index;
  // Leaf silhouettes can also be clicked. Real soil hits take priority, so a
  // tall crop never prevents tending the soil in the next row.
  for(let i=0;i<12;i++){const [px,,pz]=bedPosition(i),b=scene.beds[i];if(!b.crop)continue;const t=boxDistance(ray,[px-1.1,.2,pz-.78],[px+1.1,b.height+.2,pz+.78]);if(t<distance){distance=t;index=i;}}
  return index;
}

function buildScene(canvas){
  const gl=new GardenGL(canvas),beds=[],insects=[],particles=[],rain=[];
  const group=(p=[0,0,0],scale=[1,1,1],rotation=[0,0,0],parent)=>gl.add('group',p,scale,'#FFFFFF',{rotation,parent});
  const mesh=(type,p,s,color,parent,options={})=>gl.add(type,p,s,color,{parent,...options});
  const ball=(p,s,c,parent,options)=>mesh('sphere',p,s,c,parent,options);
  const box=(p,s,c,parent,options)=>mesh('cube',p,s,c,parent,options);
  const stem=(a,b,r,c,parent,options={})=>{const d=b.map((v,i)=>v-a[i]),h=Math.hypot(...d);return mesh('cylinder',a.map((v,i)=>(v+b[i])/2),[r,h,r],c,parent,{rotation:[Math.atan2(d[2],Math.hypot(d[0],d[1])),0,-Math.atan2(d[0],d[1])],...options});};
  const leaf=(p,length,width,angle,tilt,color,parent)=>mesh('leaf',p,[width,length,length*.58],color,parent,{rotation:[tilt,angle,0]});
  function blossom(p,r,c,parent,shadow=true){const f=group(p,[1,1,1],[.36,0,0],parent);for(let j=0;j<5;j++){const a=j*TAU/5;ball([Math.cos(a)*r*.66,Math.sin(a)*r*.66,0],[r*.56,r*.34,r*.15],c,f,{rotation:[0,0,a],shadow:false});}ball([0,0,.035],[r*.3,r*.3,r*.18],'#FFD166',f,{shadow});return f;}
  const shade=(x,z,sx,sz,alpha=.16,y=.023)=>mesh('disc',[x,y,z],[sx,1,sz],'#34462A',undefined,{surface:4,alpha,unlit:true,shadow:false});
  const inBed=(x,z,margin=.12)=>beds.some(b=>Math.abs(x-b.root.position[0])<1.51+margin&&Math.abs(z-b.root.position[2])<1.14+margin);
  const byPond=(x,z)=>((x-landmarks.pond[0])/1.4)**2+((z-landmarks.pond[2])/1.12)**2<1;
  function tuft(x,z,size,rng,y=.023,parent){
    // Keep every tuft and its palette across the same ground coverage. Consume
    // all five blades' samples so later scenery retains its exact placement;
    // only two of these subpixel ribbons need geometry at this resolution.
    const first=Math.abs(Math.floor(x*41+z*29))%5;
    for(let j=0;j<5;j++){
      const p=[x+(rng()-.5)*.13,y,z+(rng()-.5)*.13],s=[.65+rng()*.65,size*(.6+rng()*.8),.75+rng()*.5],rotation=[(rng()-.5)*.28,rng()*TAU,(rng()-.5)*.35];
      if(j===first||j===(first+2)%5)mesh('blade',p,s,['#527C38','#74994B','#91B65F','#B0C97B'][j%4],parent,{rotation,shadow:false});
    }
  }
  box([0,-.2,0],[70,.3,60],'#8AB661',undefined,{surface:1,shadow:false});
  box([0,-.025,.4],[20.8,.08,13.4],'#B99665',undefined,{surface:2,shadow:false});
  const rng=random(4487);
  // Broad mottling comes from the ground material; low overlapping hummocks
  // and separate curved blades give the lawn a silhouette and scale.
  for(let j=0;j<88;j++){
    const edge=j%4,x=edge<2?(edge?1:-1)*(8.7+rng()*3.8):(rng()-.5)*23,z=edge<2?(rng()-.5)*15:(edge===2?-5.7-rng()*2.1:5.65+rng()*2.3);
    if(byPond(x,z))continue;
    const inside=Math.abs(x)<10.4&&z>-6.3&&z<7.1,y=inside?.025:-.043;
    ball([x,y,z],[.35+rng()*.65,.022,.25+rng()*.42],['#7D9F53','#91B65F','#A1BD6B','#819E51'][j%4],undefined,{surface:1,shadow:false});
    for(let k=0;k<3;k++)tuft(x+(rng()-.5)*.7,z+(rng()-.5)*.5,.17+rng()*.28,rng,y+.016);
  }
  for(let j=0;j<90;j++){const x=(j%2?1:-1)*(10+rng()*4),z=(rng()-.5)*20;tuft(x,z,.23+rng()*.35,rng,-.04);}
  // Small meadow flowers grow in loose groups at the fence and lawn margins.
  for(let j=0;j<36;j++){
    const edge=j%3,x=edge===0?-9.5+rng()*.7:edge===1?9+rng()*.9:(rng()-.5)*19,z=edge===2?-5.65+rng()*.3:(rng()-.5)*10.5;
    if(byPond(x,z))continue;
    const h=.16+rng()*.2;stem([x,.03,z],[x+.025,h,z],.009,'#65853D',undefined,{shadow:false});
    blossom([x+.025,h,z],.055+rng()*.027,j%5===0?'#D6B2D1':j%3===0?'#F3D276':'#FFF6E0',undefined,false);
    tuft(x,z,.16,rng);
  }
  // Feathered contact shade anchors timber and foliage without hard dark ovals.
  shade(-8.55,-3.8,1.85,1.12,.21);shade(-7.8,.6,1,.85,.18);
  for(const [x,z] of [[-15.4,-6.3],[11.3,-6.4],[-5.5,-10.8],[5.6,-11.3]])shade(x,z,3.1,2.15,.18,Math.abs(x)>10.4||z<-6.3?-.042:.023);
  for(const x of [-7.5,0,7.5])shade(x,-5.8,3.65,.55,.13);
  for(const x of [-10.6,10.6])shade(x,.2,.47,5.4,.13,-.042);
  for(let j=0;j<30;j++){const x=(rng()-.5)*23,z=-6-rng()*3;ball([x,.4,z],[.65+rng()*.6,.55+rng()*.5,.7],GREEN[j%4]);for(let k=0;k<2;k++)leaf([x,.45,z],.75,.7,rng()*TAU,.6,GREEN[(j+k)%4]);}
  // Rough fence timber, golden top edges, caps, and iron nail heads.
  for(let x=-11.5;x<12;x+=1.8){box([x,.95,-6.15],[.17,1.9,.19],'#A67444');mesh('cone',[x,1.96,-6.15],[.16,.18,.16],'#C79962');for(let k=0;k<2;k++)ball([x,.65+k*.65,-6.025],[.032,.032,.016],'#625E4A',undefined,{shadow:false});}
  for(const y of [.6,1.25]){box([0,y,-6.2],[23,.16,.14],'#B98C59');box([0,y+.058,-6.11],[23,.018,.018],'#DCB382',undefined,{shadow:false});}
  for(const side of [-1,1])for(let z=-5.1;z<6;z+=1.9){box([side*10.75,.65,z],[.15,1.35,.18],WOOD);box([side*10.75,.7,z],[.13,.15,1.95],'#B98C59');}
  for(const [x,z,h] of [[-16,-7,7],[11,-7,7.2],[-6,-12,7.6],[5,-13,8.5]]){
    stem([x,0,z],[x+.3,h*.7,z],.33,'#82633F');stem([x,h*.4,z],[x-1.5,h*.8,z],.16,'#8F7049');
    for(let j=0;j<8;j++){const a=j*2.4;ball([x+Math.cos(a)*1.5,h*.75+Math.sin(a*1.4)*.75,z+Math.sin(a)*1.4],[2,1.8,1.8],GREEN[j%3]);}
  }
  // Soil nearly meets the rim. Each bed is broad and only a few inches high.
  for(let i=0;i<12;i++){
    const [x,,z]=bedPosition(i),root=group([x,0,z]);
    const soil=box([0,.09,0],[2.85,.19,2.12],'#92613B',root,{surface:3}),soilDetail=[];
    for(const s of [-1,1]){
      box([0,.155,s*1.1],[3.02,.24,.105],WOOD,root);box([s*1.46,.155,0],[.105,.24,2.27],'#B98751',root);
      box([0,.25,s*1.1],[3.02,.024,.12],'#D2A16A',root,{shadow:false});
      for(let k=0;k<3;k++)box([0,.1+k*.047,s*1.157],[2.86,.009,.009],k===1?'#CF9B63':'#90623D',root,{shadow:false});
      for(const q of [-1,1]){box([s*1.45,.15,q*1.09],[.16,.3,.16],'#BE905A',root);ball([s*1.45,.18,q*1.18],[.025,.025,.012],'#64665A',root,{shadow:false});}
    }
    const dust=random(i+85);
    for(let j=0;j<62;j++){
      const s=.025+dust()*.057,p=[(dust()-.5)*2.7,.187+dust()*.009,(dust()-.5)*1.98],stone=j%9===0;
      const scale=[s*(.8+dust()*.8),s*(.3+dust()*.35),s],rotation=[0,dust()*TAU,0];
      if(j%3!==0)continue;
      const clump=mesh('pebble',p,scale,stone?['#B5A283','#877A60'][j%2]:['#805334','#A16D43','#6F4B31','#93603C'][j%4],root,{surface:stone?0:3,rotation,shadow:false});
      if(!stone)soilDetail.push(clump);
    }
    for(let j=0;j<3;j++)soilDetail.push(box([0,.189,(j-1)*.63],[2.67,.007,.031],'#68472F',root,{surface:3,shadow:false}));
    // Tiny incidental shoots stay at the rim and never replace crop models.
    for(let j=0;j<4;j++){
      const side=j%2?1:-1,x=side*(1.26+dust()*.07),z=(dust()-.5)*1.85;
      tuft(x,z,.075+dust()*.055,dust,.19,root);
    }
    const selection=[];for(const s of [-1,1]){selection.push(box([0,.29,s*1.18],[3.14,.035,.035],'#FFD166',root,{shadow:false}));selection.push(box([s*1.55,.29,0],[.035,.035,2.38],'#FFD166',root,{shadow:false}));}
    box([1.22,.39,1.05],[.31,.27,.07],'#F5DEAA',root);const gauge=box([1.22,.4,1.092],[.23,.045,.02],'#7BAFB1',root,{shadow:false});
    beds.push({root,soil,soilDetail,selection,gauge,crop:null,stage:-1,plant:null,height:0,moisture:-1});
  }
  // Fine gravel also runs through the narrow paths between the twelve beds.
  const gravel=random(6802);
  for(let j=0;j<420;j++){
    const x=(gravel()-.5)*20.3,z=-6.05+gravel()*12.9;
    if(inBed(x,z,.035)||byPond(x,z))continue;
    const s=.018+gravel()*.055,scale=[s,.01+gravel()*.025,s*(.65+gravel()*.8)],rotation=[0,gravel()*TAU,0];
    if(j%3===0)mesh('pebble',[x,.022,z],scale,['#C6AE86','#9A896B','#D2BD95','#AB946E'][j%4],undefined,{rotation,shadow:false});
    if(j%13===0&&Math.abs(x)>7.2)tuft(x,z,.11+gravel()*.12,gravel);
  }
  function broadLeaves(parent,y,length,width,count=6){for(let j=0;j<count;j++){const a=j*TAU/count;leaf([Math.cos(a)*.05,y,Math.sin(a)*.05],length,width,a,.65+(j%2)*.3,GREEN[j%4],parent);}}
  function tomatoFruit(p,size,ripe,parent){const g=group(p,[size,size,size],[0,0,0],parent);ball([0,0,0],[1,.9,.95],ripe?'#DF4933':'#AAC35B',g);for(let j=0;j<5;j++)leaf([0,.8,0],.38,.24,j*TAU/5,1.3,'#4A7C3A',g);stem([0,.73,0],[.07,1.1,0],.06,'#527B39',g);}
  function strawberryFruit(p,size,parent){const g=group(p,[size,size,size],[0,0,.18],parent);ball([0,0,0],[.8,1,.75],'#DD3E35',g);mesh('cone',[0,-.63,0],[.55,.8,.5],'#DD3E35',g,{rotation:[Math.PI,0,0]});for(let j=0;j<12;j++){const a=j*2.4,y=.6-(j%4)*.34,d=Math.sqrt(Math.max(.15,1-y*y));ball([Math.cos(a)*d*.79,y,Math.sin(a)*d*.76],[.04,.065,.04],'#FFD783',g,{shadow:false});}for(let j=0;j<5;j++)leaf([0,.72,0],.43,.4,j*TAU/5,1.1,'#538838',g);}
  function cropModel(type,stage,parent){
    const grown=stage===2;
    if(stage===0){
      stem([0,0,0],[0,.43,0],.028,'#648F3F',parent);
      if(type==='carrot'){for(let j=0;j<5;j++){const a=j*TAU/5;stem([0,.1,0],[Math.cos(a)*.22,.68,Math.sin(a)*.22],.012,'#60913E',parent);for(let k=0;k<3;k++)leaf([Math.cos(a)*.1,.26+k*.11,Math.sin(a)*.1],.23,.17,a+k,.7,GREEN[k%4],parent);}}
      else if(type==='lettuce')broadLeaves(parent,.03,.65,.7,7);
      else if(type==='strawberry'){for(let j=0;j<3;j++)leaf([0,.25,0],.54,.67,j*TAU/3,.8,GREEN[j+1],parent);blossom([.17,.48,.12],.09,'#FFF6E0',parent);}
      else{broadLeaves(parent,.2,type==='sunflower'?.71:.6,type==='pumpkin'?.85:.57,type==='tomato'?4:2);if(type==='sunflower')leaf([0,.39,0],.45,.44,1.5,.35,GREEN[2],parent);}
      return .85;
    }
    if(type==='lettuce'){
      for(let ring=0;ring<3;ring++){const count=9-ring*2;for(let j=0;j<count;j++){const a=j*TAU/count+ring*.65,r=.2-ring*.05;leaf([Math.cos(a)*r,.02+ring*.13,Math.sin(a)*r],.95-ring*.16,1.5-ring*.18,a,1.05-ring*.34,GREEN[Math.min(3,ring+j%2)],parent);if(j%3===0)stem([Math.cos(a)*r,.08+ring*.13,Math.sin(a)*r],[Math.cos(a)*.5,.45+ring*.1,Math.sin(a)*.5],.013,'#C2D98B',parent,{shadow:false});}}
      return .95;
    }
    if(type==='carrot'){
      if(grown){mesh('cone',[0,.14,0],[.21,.67,.21],'#EF982D',parent,{rotation:[Math.PI,0,0]});ball([0,.39,0],[.22,.16,.22],'#FFAF40',parent);for(let j=0;j<3;j++)mesh('torus',[0,.23+j*.065,0],[.19-j*.02,.19-j*.02,.06],'#C97B29',parent,{rotation:[Math.PI/2,0,0],shadow:false});}
      for(let j=0;j<6;j++){const a=j*TAU/6,h=.88+j%3*.1;stem([0,.3,0],[Math.cos(a)*.3,h,Math.sin(a)*.3],.015,'#4F8437',parent);for(let k=0;k<4;k++)for(const s of [-1,1])leaf([Math.cos(a)*k*.065,.4+k*.125,Math.sin(a)*k*.065],.27,.22,a+s*.7,.7,GREEN[(j+k)%3],parent);}
      return 1.15;
    }
    if(type==='tomato'){
      stem([0,0,0],[.03,1.62,0],.045,'#56833A',parent);stem([-.08,0,.08],[-.08,1.85,.08],.022,'#B99C66',parent);
      for(let j=0;j<6;j++){const a=j*2.4,y=.3+j*.2,end=[Math.cos(a)*.49,y+.16,Math.sin(a)*.48];stem([0,y,0],end,.023,'#4A7C3A',parent);for(let k=0;k<2;k++)leaf([end[0]*(.65+k*.28),end[1],end[2]*(.65+k*.28)],.58,.69,a+k,.65,GREEN[(j+k)%4],parent);}
      for(let j=0;j<5;j++){const a=j*2.35,y=.38+j*.23,p=[Math.cos(a)*.45,y,Math.sin(a)*.45];if(grown)tomatoFruit(p,.23+j%2*.04,j!==3,parent);else if(j%2)tomatoFruit(p,.11,false,parent);else blossom(p,.12,'#FFD166',parent);}
      return 1.9;
    }
    if(type==='strawberry'){
      for(let j=0;j<5;j++){const a=j*TAU/5,p=[Math.cos(a)*.32,.35+j%2*.17,Math.sin(a)*.32];stem([0,.05,0],p,.018,'#54843A',parent);for(let k=0;k<3;k++)leaf(p,.43,.62,a+(k-1)*.62,.7,GREEN[(j+k)%4],parent);}
      for(let j=0;j<3;j++){const a=j*TAU/3,p=[Math.cos(a)*.44,.27,Math.sin(a)*.44];if(grown)strawberryFruit(p,.19,parent);else blossom([p[0],.6,p[2]],.14,'#FFF6E0',parent);}
      blossom([.22,.72,.09],.13,'#FFF6E0',parent);return .9;
    }
    if(type==='pumpkin'){
      stem([-.6,.08,-.16],[.6,.1,.18],.04,'#4A7C3A',parent);for(let j=0;j<5;j++){const a=j*TAU/5;leaf([Math.cos(a)*.35,.1,Math.sin(a)*.35],.72,.95,a,1.1,GREEN[j%4],parent);}
      if(grown){const fruit=group([.04,.42,.1],[1,1,1],[0,0,0],parent);ball([0,0,0],[.54,.43,.53],'#EE982D',fruit);for(let j=0;j<10;j++){const a=j*TAU/10;ball([Math.cos(a)*.25,0,Math.sin(a)*.25],[.31,.43,.31],j%2?'#E89027':'#F6A63C',fruit);}stem([0,.36,0],[.08,.68,0],.07,'#66813D',fruit);leaf([.06,.55,0],.35,.4,1,.9,'#5A8437',fruit);}
      else blossom([.08,.4,.25],.22,'#FFD166',parent);return grown?1.1:.9;
    }
    if(type==='sunflower'){
      const h=grown?2.45:1.47;stem([0,0,0],[.035,h,0],.047,'#618D3D',parent);for(let j=0;j<4;j++)leaf([0,.3+j*.36,0],.82,.81,j*2.6,.65,GREEN[(j+1)%4],parent);
      const flower=group([.035,h,0],[1,1,1],[.08,.22,0],parent);
      if(grown){for(let layer=0;layer<2;layer++)for(let j=0;j<18;j++){const a=j*TAU/18+layer*.09;ball([Math.sin(a)*.38,Math.cos(a)*.38,.02-layer*.04],[.1,.31,.055],j%2?'#FFD166':'#F9BB36',flower,{rotation:[0,0,-a],shadow:false});}ball([0,0,.07],[.29,.29,.12],'#76502D',flower);for(let j=0;j<28;j++){const a=j*2.39996,r=Math.sqrt(j/28)*.25;ball([Math.cos(a)*r,Math.sin(a)*r,.17],[.022,.025,.016],j%2?'#C69A4A':'#A27B3D',flower,{shadow:false});}}
      else{ball([0,0,0],[.19,.25,.18],'#648D3E',flower);for(let j=0;j<5;j++)leaf([0,-.15,0],.28,.3,j*TAU/5,.4,GREEN[j%4],flower);}
      return h+.65;
    }
  }
  function populateBed(i,bed,stage){
    const b=beds[i];if(b.plant)gl.remove(b.plant);b.plant=group([0,.2,0],[1,1,1],[0,0,0],b.root);b.crop=bed.crop;b.stage=stage;b.height=0;if(!bed.crop)return;
    const count=bed.crop==='sunflower'?3:bed.crop==='pumpkin'?2:4;
    for(let j=0;j<count;j++){const x=count===2?(j-.5)*1.18:count===3?(j-1)*.88:(j%2-.5)*1.3,z=count<4?(j%2-.5)*.65:(Math.floor(j/2)-.5)*.96,s=stage===1?.83:1,angle=bed.crop==='sunflower'?.12*(j-1):(j*1.9+i)*.37,g=group([x,0,z],[s,s,s],[0,angle,0],b.plant);b.height=Math.max(b.height,cropModel(bed.crop,stage,g)*s);}
  }
  // Cloth awning, individual packets, crates, shelves, and timber stall frame.
  const stall=group(landmarks.stall);
  for(const x of [-1.15,1.15])for(const z of [-.55,.55])box([x,1.1,z],[.11,2.2,.11],'#A57946',stall);
  box([0,.75,0],[2.65,.15,1.45],'#C79A61',stall);box([0,.4,.05],[2.4,.7,.14],'#927046',stall);
  for(let j=0;j<9;j++){box([j*.3-1.2,2.22,0],[.3,.08,1.85],j%2?'#8A9A65':'#FFF0CB',stall,{rotation:[.08,0,0]});ball([j*.3-1.2,2.12,.94],[.15,.14,.045],j%2?'#8A9A65':'#FFF0CB',stall);}
  box([0,2.52,-.12],[1.5,.42,.1],'#835E39',stall);
  for(let j=0;j<6;j++){const p=group([j*.36-.91,.9,.16],[1,1,1],[0,0,(j%2-.5)*.1],stall);box([0,.19,0],[.28,.39,.08],'#FFF0C6',p);leaf([0,.1,.052],.22,.2,.1,.03,GREEN[j%4],p);ball([0,.1,.075],[.06,.065,.028],['#88AE4D','#EE9E37','#DD5642','#D7463B','#F3AC38','#FFD166'][j],p,{shadow:false});}
  for(const x of [-.7,.65]){box([x,.2,.73],[.62,.42,.55],'#BA8A50',stall);for(let j=0;j<3;j++)box([x,.12+j*.13,1.015],[.65,.09,.06],'#CEA168',stall);}
  const compost=group(landmarks.compost);box([0,.34,0],[1.28,.68,1.14],'#51422B',compost);
  for(let j=0;j<4;j++)for(const s of [-1,1]){box([0,.13+j*.21,s*.63],[1.5,.16,.1],'#A27A4A',compost);box([s*.7,.13+j*.21,0],[.1,.16,1.34],'#8D683D',compost);}
  for(const x of [-.7,.7])for(const z of [-.61,.61])box([x,.45,z],[.14,1,.14],'#B28B52',compost);
  ball([0,.73,0],[.67,.23,.57],'#59452A',compost);for(let j=0;j<9;j++)leaf([(rng()-.5),.85,(rng()-.5)*.8],.35,.43,j*2.4,1.2,GREEN[j%4],compost);
  const pond=group(landmarks.pond),shore=random(3721);
  // A compact, irregular shore keeps a >.58-world-unit path beside the beds.
  ball([0,-.009,0],[1.12,.074,.86],'#7C8759',pond,{surface:1,shadow:false});
  ball([0,.053,0],[.99,.036,.73],'#58969A',pond);
  ball([-.13,.078,-.11],[.65,.012,.44],'#4B878C',pond,{shadow:false});
  for(let j=0;j<23;j++){
    const a=j*TAU/23,r=1+Math.sin(a*3)*.025+Math.cos(a*5)*.022,s=.105+shore()*.04;
    mesh('pebble',[Math.cos(a)*.96*r,.085+shore()*.025,Math.sin(a)*.72*r],[s,.075+shore()*.055,s*(.8+shore()*.2)],['#A3A58B','#B5B49A','#909A83','#C5BDA0'][j%4],pond,{rotation:[shore()*.15,a,shore()*.2],shadow:false});
    if(j%4===0)mesh('pebble',[Math.cos(a)*1.045,.043,Math.sin(a)*.79],[.065,.023,.065],'#72844D',pond,{shadow:false});
  }
  for(const [x,z,s] of [[-.51,-.16,.2],[.39,.22,.24],[.13,-.36,.15]]){
    mesh('disc',[x,.097,z],[s,1,s*.84],'#648E50',pond,{shadow:false});
    stem([x,.101,z],[x+s*.78,.101,z-.025],.006,'#A3B56D',pond,{shadow:false});
    if(s>.18)blossom([x+.03,.15,z],.09,'#FFF6E0',pond,false);
  }
  for(let j=0;j<13;j++){
    const a=j<8?-1.2+j*.13:.25+(j-8)*.12,x=Math.cos(a)*1.01,z=Math.sin(a)*.76,h=.37+shore()*.35;
    stem([x,.055,z],[x+.025,h,z],.012,'#6F8E42',pond,{shadow:false});
    if(j%3===0)mesh('cylinder',[x+.025,h-.045,z],[.03,.14,.03],'#826B40',pond);
    for(let k=0;k<2;k++)mesh('blade',[x,.055,z],[.65,h*.9,.8],'#7B9F50',pond,{rotation:[.14,a+k*.7,-.18+k*.25],shadow:false});
  }
  const scare=group([6.7,0,-5.5]);box([0,.9,0],[.12,1.8,.12],'#A57B45',scare);stem([-.7,1.45,0],[.7,1.45,0],.055,'#9C7547',scare);ball([0,1.35,0],[.34,.42,.2],'#B5855B',scare);ball([0,1.98,0],[.25,.3,.24],'#E1BC7E',scare);ball([0,2.18,0],[.53,.07,.4],'#DAB671',scare);mesh('cylinder',[0,2.31,0],[.28,.29,.25],'#DAB671',scare);for(const x of [-.09,.09])ball([x,2,.23],[.025,.028,.015],'#554632',scare);box([0,1.67,.22],[.38,.12,.05],'#7A935C',scare);
  for(let j=0;j<5;j++)for(const s of [-1,1])stem([s*.66,1.42,0],[s*(.76+j*.035),1.29-j*.035,0],.014,'#EACD88',scare);
  // Maya's face points along +X: an actual side profile, with a carried can.
  const maya=group(),boots=[],arms=[];
  for(const z of [-.13,.13]){const leg=group([0,.46,z],[1,1,1],[0,0,0],maya);mesh('cylinder',[0,-.05,0],[.105,.62,.105],'#577B59',leg);ball([.07,-.32,0],[.22,.14,.14],'#71563A',leg);box([.01,-.26,0],[.26,.21,.26],'#795D40',leg);boots.push(leg);}
  ball([0,1.1,0],[.32,.47,.29],'#F2E4BC',maya);mesh('cone',[.08,.96,0],[.4,.88,.37],'#4D7F51',maya);
  box([.337,1.13,0],[.06,.54,.46],'#71945B',maya);box([.376,1.04,0],[.025,.2,.23],'#8BA46C',maya);box([.395,1.12,0],[.014,.014,.23],'#C1CCA0',maya,{shadow:false});
  for(const z of [-.2,.2])stem([.1,1.41,z],[.28,1.16,z],.035,'#72995D',maya);
  mesh('cylinder',[0,1.55,0],[.12,.2,.12],'#DDA578',maya);ball([-.025,1.86,0],[.31,.36,.28],'#704C30',maya);ball([.1,1.84,0],[.255,.3,.245],'#EDBC8B',maya);
  ball([.345,1.83,0],[.09,.065,.07],'#E9B380',maya);for(const z of [-.197,.197])ball([.24,1.9,z],[.03,.045,.025],'#3F4030',maya);ball([.23,1.75,.214],[.065,.035,.012],'#D99474',maya);
  ball([-.31,1.59,0],[.15,.29,.18],'#795034',maya,{rotation:[0,0,-.3]});ball([-.32,1.76,0],[.14,.12,.15],'#5B7441',maya);
  ball([0,2.11,0],[.59,.07,.5],'#E0BC75',maya);mesh('cylinder',[-.025,2.27,0],[.32,.32,.29],'#EBCB86',maya);mesh('cylinder',[-.025,2.15,0],[.331,.065,.302],'#7A7047',maya);
  for(let j=0;j<5;j++)mesh('torus',[-.025,2.17+j*.042,0],[.323-j*.004,.293-j*.004,.043],'#D3AF67',maya,{rotation:[Math.PI/2,0,0],shadow:false});
  for(const z of [-.31,.31]){const arm=group([.035,1.37,z],[1,1,1],[0,0,-.25],maya),hand=z>0?[.58,-.1,0]:[.27,-.4,0];ball([.02,-.12,0],[.13,.22,.13],'#EADCB5',arm);stem([.02,-.2,0],hand,.078,'#E8B283',arm);ball(hand,[.1,.1,.1],'#6D8652',arm);arms.push(arm);}
  const can=group([.55,.63,.36],[1,1,1],[0,0,-.08],maya);
  mesh('cylinder',[0,0,0],[.26,.42,.26],'#7CA4A3',can);mesh('torus',[0,.23,0],[.25,.25,.055],'#C0CAC0',can,{rotation:[Math.PI/2,0,0]});mesh('torus',[0,.31,0],[.21,.24,.13],'#A7BDB3',can);stem([.18,-.04,0],[.65,.2,0],.068,'#91AEAB',can);mesh('cylinder',[.68,.22,0],[.12,.08,.12],'#C6CCC0',can,{rotation:[0,0,-.95]});
  for(let j=0;j<3;j++){const bee=group(),wings=[];ball([0,0,0],[.16,.115,.1],'#FFD166',bee);ball([.16,.01,0],[.09,.09,.09],'#504B30',bee);for(const x of [-.075,.04])mesh('torus',[x,0,0],[.108,.105,.16],'#514931',bee,{rotation:[0,Math.PI/2,0],shadow:false});for(const s of [-1,1])for(const x of [-.06,.06])wings.push(ball([x,.13,s*.11],[.1,.035,.15],'#FFF6E0',bee,{alpha:.76,shadow:false}));insects.push({root:bee,wings});}
  for(let j=0;j<2;j++){const root=group(),wings=[];for(const s of [-1,1])wings.push(ball([s*.11,0,0],[.15,.22,.025],j?'#F7D593':'#D7A5B5',root,{shadow:false}));stem([0,-.16,0],[0,.18,0],.025,'#585D38',root);insects.push({root,wings,butterfly:true});}
  for(let j=0;j<60;j++){const p=ball([0,-2,0],[.03,.03,.03],'#C1E4DE',undefined,{shadow:false});p.visible=false;particles.push(p);}
  for(let j=0;j<240;j++){const drop=mesh('cylinder',[(rng()-.5)*22,rng()*9,(rng()-.5)*13],[.014,.72,.014],'#A9D5D8',undefined,{alpha:.84,shadow:false});drop.visible=false;rain.push(drop);}
  const ripples=[];for(let j=0;j<3;j++)ripples.push(mesh('torus',[landmarks.pond[0],.106,landmarks.pond[2]],[.4,.28,.016],'#ACD4C1',undefined,{rotation:[Math.PI/2,0,0],alpha:.42,shadow:false}));
  return {gl,beds,insects,particles,rain,ripples,maya,boots,arms,can,populateBed};
}

export function render(canvas,state,time,options={}){
  // All time-based poses share the same four-Hz visual clock, including draws
  // requested between ticks by actions or Maya's unquantized world movement.
  time=Math.floor(time*4)/4;
  if(!scene)scene=buildScene(canvas);
  let staticChanged=false;
  for(let i=0;i<12;i++){
    const bed=state.beds[i],visual=scene.beds[i],stage=bed.crop?['Sprout','Growing','Mature'].indexOf(plantStage(bed)):-1;
    if(visual.crop!==bed.crop||visual.stage!==stage){scene.populateBed(i,bed,stage);staticChanged=true;}
    visual.selection.forEach(m=>{m.visible=i===state.selected;});visual.gauge.scale[0]=.23*bed.moisture/100;
    if(visual.moisture!==bed.moisture){
      const wetness=Math.max(0,Math.min(1,bed.moisture/100));
      visual.soil.wetness=wetness;visual.soilDetail.forEach(m=>{m.wetness=wetness;});visual.moisture=bed.moisture;
    }
    if(visual.plant){visual.plant.rotation[2]=Math.sin(time*1.3+i*1.7)*.014;visual.plant.rotation[0]=Math.sin(time*.9+i)*.009;}
  }
  const m=state.maya,step=m.moving?Math.sin(time*12):0;
  const mayaPosition=world(m.x,m.y),previousMaya=scene.lastMaya;
  if(!previousMaya||previousMaya[0]!==mayaPosition[0]||previousMaya[2]!==mayaPosition[2]||previousMaya[3]!==m.face){staticChanged=true;}
  scene.lastMaya=[mayaPosition[0],mayaPosition[1],mayaPosition[2],m.face];
  scene.maya.position=mayaPosition;scene.maya.rotation[1]=m.face<0?Math.PI:0;
  scene.boots.forEach((leg,i)=>{leg.rotation[2]=step*(i?-.35:.35);});
  scene.can.rotation[2]=state.tool==='water'&&state.particles.some(p=>p.kind==='water')?-.42:-.08;
  scene.arms.forEach((arm,i)=>{arm.rotation[2]=-.25+(m.moving?step*(i?-.1:.1):0);});
  // Bee positions come from the unchanged simulation. Sample them once per
  // visual step so a dirty draw cannot resume full-rate bee flight.
  if(scene.animationTime!==time){
    scene.insects.forEach((bug,i)=>{const bee=state.bees?.[i],p=bee?world(bee.x,bee.y):[Math.sin(time*.5+i*2)*6,0,Math.cos(time*.4+i)*3];bug.root.position=[p[0],(bug.butterfly?1.7:2.15)+Math.sin(time*2+i)*.12,p[2]];bug.root.rotation[1]=Math.sin(time*.6+i)*.7;bug.wings.forEach((w,j)=>{w.rotation[bug.butterfly?1:0]=Math.sin(time*(bug.butterfly?8:42)+j)*.65;});});
    scene.animationTime=time;
  }
  scene.particles.forEach((mesh,i)=>{const p=state.particles[i];mesh.visible=!!p;if(p){const point=world(p.x,p.y);mesh.position=[point[0],.4+(1-p.life/p.maxLife)*1.6,point[2]];mesh.color=p.color;const s=.025+p.life*.02;mesh.scale=[s,s,s];}});
  scene.rain.forEach((drop,i)=>{drop.visible=state.weather==='Rainy';drop.position[1]=9-((time*8+i*1.117)%9);});scene.ripples.forEach((r,i)=>{const phase=(time*.22+i*.33)%1,s=.14+phase*.68;r.scale=[s,s*.68,.012];r.alpha=.42*(1-phase);});
  if(staticChanged)scene.gl.shadowDirty=true;
  if(options.quality)scene.gl.setQuality(options.quality);
  scene.gl.draw(camera(),state.weather,time,{cacheShadow:options.cacheShadow===true});
  const label=typeof document!=='undefined'?document.querySelector('.stall-label'):null;if(label){const p=getLandmarkPoint('stall');label.style.left=`${p.x-59}px`;label.style.top=`${p.y+14}px`;}
  return scene.gl.project(scene.maya.position,camera());
}

// main.js reads this property without importing another symbol, which keeps
// the small deterministic main-loop test harness compatible with this module.
render.cameraRevision=()=>cameraRevision;
render.performanceStats=()=>scene?{...scene.gl.performanceStats}:null;
render.setQuality=quality=>{if(scene)scene.gl.setQuality(quality);};

// Canvas2D is used only for the existing six tiny seed-shop thumbnails.
export function drawCrop(c,type,x,y,stage=2,scale=1){
  c.save();c.translate(x,y);c.scale(scale,scale);c.lineCap='round';
  const oval=(x,y,rx,ry,color,angle=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=color;c.fill();};
  const leaf=(x,y,a,l,w,color='#80A94F')=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-w,-l*.4,-w*.7,-l,0,-l);c.bezierCurveTo(w*.7,-l,w,-l*.4,0,0);c.fillStyle=color;c.fill();c.restore();};
  const line=(x,y,a,b,color,width)=>{c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  if(type==='lettuce'){for(let r=0;r<3;r++)for(let j=0;j<8-r*2;j++){const a=j*TAU/(8-r*2);oval(Math.cos(a)*(12-r*4),-9-r*4+Math.sin(a)*5,10-r,8-r,GREEN[Math.min(3,r+j%2)],a*.2);}}
  if(type==='carrot'){c.beginPath();c.moveTo(-8,-5);c.lineTo(8,-5);c.lineTo(0,16);c.fillStyle='#F3A13C';c.fill();for(let j=0;j<7;j++){const a=(j-3)*.25;line(0,-4,Math.sin(a)*24,-31,'#578438',1.5);for(let k=1;k<4;k++){leaf(Math.sin(a)*24*k/4,-4-k*7,a-.8,9,3);leaf(Math.sin(a)*24*k/4,-4-k*7,a+.8,9,3);}}}
  if(type==='tomato'){line(0,1,0,-50,'#53843B',3);for(let j=0;j<6;j++)leaf(0,-8-j*6,j%2?1:-1,22,8,GREEN[j%4]);for(const [a,b] of [[-13,-21],[13,-13],[10,-38],[-9,-43]]){oval(a,b,8,8,'#DF5740');leaf(a,b-6,-.8,6,3);leaf(a,b-6,.8,6,3);}}
  if(type==='strawberry'){for(let j=0;j<7;j++)leaf(0,0,(j-3)*.55,28,11,GREEN[j%4]);for(const [a,b] of [[-13,-6],[12,-10],[0,-18]]){oval(a,b,7,8,'#DF4E43');for(let j=0;j<4;j++)oval(a+(j%2?2:-2),b-3+Math.floor(j/2)*5,.7,1,'#FFD783');leaf(a,b-5,.8,7,3);}}
  if(type==='pumpkin'){for(let j=0;j<4;j++)leaf(0,0,(j-1.5)*.8,29,14,GREEN[j%4]);oval(1,-8,24,19,'#EEA03C');for(let j=-1;j<=1;j++)oval(1+j*10,-8,8,18,j%2?'#E89330':'#F8B34D');line(1,-25,5,-34,'#5A7E3A',4);}
  if(type==='sunflower'){line(0,0,0,-62,'#5A853B',3);leaf(0,-13,-1,28,11);leaf(0,-30,1,26,10);for(let j=0;j<16;j++){const a=j*TAU/16;oval(Math.cos(a)*14,-62+Math.sin(a)*14,10,4,j%2?'#FFD166':'#F2BD43',a);}oval(0,-62,10,10,'#805A31');}
  c.restore();
}
