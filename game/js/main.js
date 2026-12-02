import { PLANTS, isMature } from './plants.js';
import { waterBed, compostBed } from './soil.js';
import { advanceGardenDay } from './weather.js';
import { createOrder, buySeeds, sellHarvest, fulfillOrder } from './shop.js';
import { GardenAudio } from './audio.js';
import { render, PLOTS } from './render.js';
import { initUI, updateUI, toast, dayBanner, showEnding, modalOpen } from './ui.js';
import { bindInput } from './input.js';

const canvas=document.getElementById('garden'),ctx=canvas.getContext('2d',{alpha:false});
const audio=new GardenAudio();
const SAVE_KEY='morning-garden-v1';
function createGarden(){const crops=[['lettuce',1,64,82],['carrot',.85,41,76],['tomato',2,72,90],['sunflower',1.35,57,68],['strawberry',2.35,43,84],['pumpkin',3,56,72],['lettuce',.18,63,88],['carrot',1.8,58,78],[null,0,46,91],['tomato',.5,53,84],[null,0,69,86],[null,0,36,81]];return{version:1,day:3,weather:'Sunny',coins:126,earned:164,water:76,compost:6,selected:2,seed:'lettuce',tool:'water',seeds:{lettuce:8,carrot:5,tomato:5,strawberry:4,pumpkin:3,sunflower:4},harvest:{lettuce:3,carrot:2,tomato:1,strawberry:0,pumpkin:0,sunflower:0},beds:crops.map(([crop,age,moisture,fertility])=>({crop,age,moisture,fertility,beeBoost:false})),order:createOrder(3),maya:{x:669,y:532,tx:669,ty:532,moving:false,face:1},particles:[],muted:false,ordersCompleted:0,totalHarvested:0,finished:false};}
function loadGarden(){try{const saved=JSON.parse(localStorage.getItem(SAVE_KEY));if(saved?.version===1&&saved.beds?.length===12&&saved.day>=3&&saved.day<=7){return{...saved,particles:[],maya:{...saved.maya,moving:false}};}}catch{}return createGarden();}
let state=loadGarden(),dirty=true,beeTimer=0,beeTarget=7,beeCycle=0,saveTimer=0,last=performance.now(),locked=false;
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({...state,particles:[]}));}catch{}}
function changed(){dirty=true;save();}
function feedback(message,kind='plant'){audio.start();toast(message);audio.play(kind);changed();}
function seasonComplete(){if(!state.finished)return false;toast('Spring is complete. Open ? to grow a fresh garden.');return true;}
function particleBurst(index,kind){const p=PLOTS[index];for(let j=0;j<18;j++){const a=j*2.39996;state.particles.push({x:p.x+p.w/2+Math.cos(a)*22,y:p.y+p.h/2+Math.sin(a)*13,vx:Math.cos(a)*35,vy:-30-Math.sin(a)*25,life:1.1,maxLife:1.1,color:kind==='water'?'#b9e1dc':kind==='harvest'?'#ffdd79':'#e0e9ad',kind});}}
function moveToBed(index){const p=PLOTS[index];state.maya.tx=p.x+p.w/2;state.maya.ty=Math.min(548,p.y+p.h+10);}
function useTool(index,clear=false){if(locked||modalOpen())return;state.selected=index;dirty=true;if(seasonComplete())return;moveToBed(index);const b=state.beds[index];audio.start();
  if(state.tool==='seeds'){if(b.crop){toast(`${PLANTS[b.crop].name} is already growing here. Choose an empty bed.`);return;}if(!state.seeds[state.seed]){toast(`No ${PLANTS[state.seed].name.toLowerCase()} seeds left. Buy one at the seed stall.`);return;}b.crop=state.seed;b.age=0;b.beeBoost=false;state.seeds[state.seed]--;particleBurst(index,'plant');feedback(`${PLANTS[state.seed].name} planted. A little beginning!`,'plant');}
  else if(state.tool==='water'){const result=waterBed(state,index);if(result.ok)particleBurst(index,'water');feedback(result.message,result.ok?'water':'tap');}
  else if(state.tool==='harvest'){if(!b.crop){toast('Nothing to pick yet. Plant a seed in this fresh soil.');return;}if(!isMature(b)){toast(`${PLANTS[b.crop].name} needs a little more time. Water it, then end the day.`);return;}const name=PLANTS[b.crop].name;state.harvest[b.crop]=(state.harvest[b.crop]||0)+4;state.totalHarvested+=4;b.crop=null;b.age=0;b.beeBoost=false;b.fertility=Math.max(12,b.fertility-19);particleBurst(index,'harvest');feedback(`Picked 4 ${name.toLowerCase()}! Saved in your harvest basket.`,'harvest');}
  else if(state.tool==='shovel'){if(clear&&b.crop){const name=PLANTS[b.crop].name;b.crop=null;b.age=0;b.beeBoost=false;feedback(`${name} cleared. A fresh start for this bed.`,'plant');}else{const result=compostBed(state,index);if(result.ok)particleBurst(index,'plant');feedback(result.message,result.ok?'plant':'tap');}}
}
function endDay(){if(locked||modalOpen())return;audio.start();if(state.day===7){state.finished=true;changed();audio.play('nextDay');showEnding(state,restart);return;}locked=true;const result=advanceGardenDay(state);state.order=createOrder(state.day);state.compost=Math.min(12,state.compost+3);state.particles=[];beeTimer=0;dayBanner(state,result.ready||[]);audio.play('nextDay');changed();setTimeout(()=>{locked=false;if(result.ready?.length)toast(`${result.ready.length} beds are ready! Your harvest basket is calling.`,4500);},800);}
function restart(){state=createGarden();beeTimer=0;locked=false;feedback('A fresh morning. Welcome back to your little garden.','nextDay');}
const actions={
  wake(){audio.start();},
  tool(tool){audio.start();state.tool=tool;audio.play('tap');dirty=true;},
  seed(crop){audio.start();state.seed=crop;state.tool='seeds';audio.play('tap');dirty=true;toast(`${PLANTS[crop].name} selected. Click an empty bed to plant.`,2200);},
  buy(crop){if(seasonComplete())return;const r=buySeeds(state,crop);feedback(r.message,r.ok?'coin':'tap');},
  use:useTool,
  sell(){if(seasonComplete())return;const r=sellHarvest(state);feedback(r.message,r.ok?'coin':'tap');},
  order(){if(seasonComplete())return;const previous=state.order.complete;const r=fulfillOrder(state);if(r.ok&&!previous)state.ordersCompleted++;feedback(r.message,r.ok?'coin':'tap');},
  endDay,
  refill(){if(seasonComplete())return;state.water=100;state.maya.tx=934;state.maya.ty=502;feedback('Watering can refilled at the pond. Fresh water, happy roots.','water');},
  compost(){if(seasonComplete())return;state.tool='shovel';const r=compostBed(state,state.selected);if(r.ok)particleBurst(state.selected,'plant');feedback(r.message,r.ok?'plant':'tap');},
  stall(){state.tool='seeds';dirty=true;toast('Welcome to the seed stall. Choose a crop below, or + to buy a seed.');},
  move(x,y){state.maya.tx=Math.max(184,Math.min(1038,x));state.maya.ty=Math.max(185,Math.min(548,y));},
  mute(){audio.start();audio.toggleMute();state.muted=audio.muted;changed();},
  restart
};
initUI(actions);
if(state.muted&&!audio.muted)audio.toggleMute();
const input=bindInput(canvas,()=>state,actions);
function resize(){const scale=Math.min(innerWidth/1280,innerHeight/720);const stage=document.getElementById('stage');stage.style.transform=`scale(${scale})`;stage.style.left=`${(innerWidth-1280*scale)/2}px`;stage.style.top=`${(innerHeight-720*scale)/2}px`;}
addEventListener('resize',resize);resize();
addEventListener('beforeunload',save);
const readyOnArrival=state.beds.filter(isMature).length;
toast(readyOnArrival?`Good morning, Maya. ${readyOnArrival} bed${readyOnArrival===1?' is':'s are'} ready to pick.`:'Good morning, Maya. A little care goes a long way.',5500);
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;input.update(dt);audio.tick(dt);if(!modalOpen()&&!locked&&!state.finished)beeTimer+=dt;saveTimer+=dt;
  const growing=state.beds.map((b,i)=>({b,i})).filter(({b})=>b.crop&&!isMature(b));
  if(!growing.some(({i})=>i===beeTarget))beeTarget=growing.length?growing[beeCycle%growing.length].i:2;
  const target=PLOTS[beeTarget],flutter=now/1000;
  state.bees=[{x:target.x+64+Math.sin(flutter*1.7)*Math.max(0,32*(1-beeTimer/9)),y:target.y+25+Math.cos(flutter*1.5)*Math.max(1,21*(1-beeTimer/9))},...Array.from({length:2},(_,i)=>{const p=PLOTS[i*4+2];return{x:p.x+64+Math.sin(flutter*.6+i*3)*39,y:p.y-11+Math.cos(flutter*.7+i)*13};})];
  if(beeTimer>12&&!state.finished&&growing.length){beeTimer=0;const b=state.beds[beeTarget],before=isMature(b);b.age=Math.min(PLANTS[b.crop].days,b.age+.14);b.beeBoost=true;particleBurst(beeTarget,'bee');dirty=true;beeCycle++;beeTarget=growing[beeCycle%growing.length].i;if(!before&&isMature(b)){toast(`${PLANTS[b.crop].name} is ready! A bee helped it bloom.`);audio.play('harvest');}}
  for(const p of state.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=40*dt;}state.particles=state.particles.filter(p=>p.life>0);
  render(ctx,state,now/1000,dt);
  const label=document.getElementById('maya-label');label.style.left=`${state.maya.x-13}px`;label.style.top=`${state.maya.y+6}px`;
  if(dirty){updateUI(state);dirty=false;}if(saveTimer>4){saveTimer=0;save();}
  requestAnimationFrame(frame);
}
updateUI(state);requestAnimationFrame(frame);
// A read-only state snapshot makes the garden accessible to local automated playtests.
window.morningGarden={snapshot:()=>JSON.parse(JSON.stringify(state))};
