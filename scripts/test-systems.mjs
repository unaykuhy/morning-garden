import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { PLANTS, isMature, plantStage, growthPercent, harvestDays } from '../game/js/plants.js';
import { waterBed, compostBed, prepareSoilForNight } from '../game/js/soil.js';
import { advanceGardenDay, weatherForDay } from '../game/js/weather.js';
import { createOrder, buySeeds, sellHarvest, fulfillOrder } from '../game/js/shop.js';
import { GardenAudio } from '../game/js/audio.js';
import { bindInput } from '../game/js/input.js';
import { PLOTS, plotAt, getPlotCenter, getLandmarkPoint } from '../game/js/render.js';

assert.deepEqual(Object.values(PLANTS).map(p => [p.days, p.price]), [[1,4],[2,7],[2,9],[3,12],[3,15],[3,14]]);
for (const [crop, plant] of Object.entries(PLANTS)) {
  assert.equal(plantStage({crop,age:0}), 'Sprout');
  assert.equal(plantStage({crop,age:plant.days / 2}), 'Growing');
  assert.equal(plantStage({crop,age:plant.days}), 'Mature');
  assert.equal(growthPercent({crop,age:plant.days / 2}), 50);
  assert.equal(harvestDays({crop,age:plant.days}), 0);
}
const soilState = {water:12,compost:1,beds:[{crop:'carrot',age:0,moisture:0,fertility:30}]};
assert.equal(waterBed(soilState,0).ok,true);
assert.equal(soilState.water,0);
assert.equal(soilState.beds[0].moisture,58);
assert.equal(waterBed(soilState,0).ok,false);
assert.equal(compostBed(soilState,0).ok,true);
assert.equal(soilState.beds[0].fertility,68);
assert.equal(compostBed(soilState,0).ok,false);
assert.equal(prepareSoilForNight(soilState.beds[0],'Sunny'),1);
assert.equal(soilState.beds[0].moisture,32);
const dry={crop:'lettuce',age:0,moisture:0,fertility:80};
assert.equal(prepareSoilForNight(dry,'Sunny'),0);
assert.equal(dry.moisture,0);
const growth={day:4,weather:'Rainy',beds:[{crop:'carrot',age:0,moisture:80,fertility:80,beeBoost:false},{crop:'sunflower',age:0,moisture:80,fertility:80,beeBoost:true}]};
advanceGardenDay(growth);
assert.equal(growth.day,5);
assert.equal(growth.beds[0].moisture,68);
assert.equal(growth.beds[0].age,1);
assert.equal(growth.beds[1].age,1.24);
advanceGardenDay(growth);
assert.equal(growth.beds[0].moisture,42);
assert.equal(growth.beds[0].age,2);
assert.ok(Math.abs(growth.beds[1].age-2.64)<1e-9);
advanceGardenDay(growth);
assert.equal(growth.weather,'Rainy');
assert.equal(growth.beds[0].moisture,100);
const final=structuredClone(growth);
assert.equal(advanceGardenDay(growth).ended,true);
assert.deepEqual(growth,final);

// Run the actual main.js action handlers in a minimal browser shell. Rendering
// and scheduling are omitted; all gameplay imports above are the shipped files.
const source=readFileSync(new URL('../game/js/main.js',import.meta.url),'utf8');
function openGarden() {
  let modal=false;
  const storage=new Map();
  const element={style:{},getContext:()=>({})};
  const sandbox={
    PLANTS,isMature,waterBed,compostBed,advanceGardenDay,createOrder,buySeeds,sellHarvest,fulfillOrder,GardenAudio,
    PLOTS:Array.from({length:12},(_,i)=>({x:341+i%4*148,y:239+Math.floor(i/4)*91,w:128,h:70})),
    render(){},getPlotCenter,getLandmarkPoint,initUI(){},updateUI(){},toast(){},dayBanner(){},
    showEnding(){modal=true;},modalOpen:()=>modal,
    bindInput:()=>({update(){}}),
    document:{getElementById:()=>element},
    window:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    performance:{now:()=>0},innerWidth:1280,innerHeight:720,
    addEventListener(){},requestAnimationFrame(){},setTimeout:f=>{f();return 0;},console,
  };
  vm.createContext(sandbox);
  vm.runInContext(source.replace(/^import .*?;\n/gm,'')+'\nglobalThis.testActions=actions;',sandbox,{filename:'main.js'});
  return {actions:sandbox.testActions,snapshot:sandbox.window.morningGarden.snapshot,closeModal:()=>{modal=false;}};
}
const integration=openGarden();
let state=integration.snapshot();
assert.equal(state.day,3);
assert.equal(state.beds.length,12);
assert.equal(state.beds.every(b=>b.crop),true,'All twelve opening beds contain crops');
state.coins=99999;
assert.equal(integration.snapshot().coins,126,'Public snapshots must not mutate the actual game');
integration.actions.tool('water');
integration.actions.use(2);
state=integration.snapshot();
assert.equal(state.water,64);
assert.equal(state.beds[2].moisture,100);
integration.actions.tool('harvest');
integration.actions.use(2);
state=integration.snapshot();
assert.equal(state.harvest.tomato,5);
assert.equal(state.beds[2].crop,null);
assert.equal(state.beds[2].fertility,71);
integration.actions.order();
assert.equal(integration.snapshot().order.complete,true);
assert.equal(integration.snapshot().earned,221);
// The 3D opening garden is full; use the existing clear action before planting.
integration.actions.tool('shovel');
integration.actions.use(8,true);
assert.equal(integration.snapshot().beds[8].crop,null);
integration.actions.seed('lettuce');
integration.actions.use(8);
state=integration.snapshot();
assert.equal(state.beds[8].crop,'lettuce');
assert.equal(state.seeds.lettuce,7);
integration.actions.tool('shovel');
integration.actions.use(2);
assert.equal(integration.snapshot().beds[2].fertility,100);
assert.equal(integration.snapshot().compost,5);
const stock=integration.snapshot().seeds.carrot;
integration.actions.buy('carrot');
assert.equal(integration.snapshot().seeds.carrot,stock+1);
integration.actions.refill();
assert.equal(integration.snapshot().water,100);
integration.actions.endDay();
assert.equal(integration.snapshot().day,4);
assert.equal(integration.snapshot().weather,'Rainy');
assert.equal(integration.snapshot().beds.every(b=>b.moisture===100),true);

// A simple, repeatable player strategy: pick what is ripe, deliver before
// selling, plant quick lettuce in spare beds, keep roots watered, and compost
// exhausted soil. No bee waiting, state injection, or unearned money is used.
const game=openGarden();
const history=[];
for (let day=3;day<=7;day++) {
  game.actions.tool('harvest');
  game.snapshot().beds.forEach((bed,index)=>{if(isMature(bed))game.actions.use(index);});
  state=game.snapshot();
  if ((state.harvest[state.order.crop]||0)>=state.order.quantity) game.actions.order();
  game.actions.sell();
  if(day<7) {
    for(let i=0;i<12;i++) {
      state=game.snapshot();
      if(!state.beds[i].crop) {
        if(!state.seeds.lettuce)game.actions.buy('lettuce');
        game.actions.seed('lettuce');
        game.actions.use(i);
      }
      state=game.snapshot();
      if(state.beds[i].fertility<40) {
        game.actions.tool('shovel');
        game.actions.use(i);
      }
      state=game.snapshot();
      if(state.beds[i].moisture<50) {
        if(state.water<12)game.actions.refill();
        game.actions.tool('water');
        game.actions.use(i);
      }
    }
  }
  state=game.snapshot();
  history.push({day:state.day,earned:state.earned,coins:state.coins,harvested:state.totalHarvested});
  game.actions.endDay();
}
state=game.snapshot();
assert.equal(state.day,7);
assert.equal(state.finished,true);
assert.ok(state.earned>=500,`Season goal must be attainable, earned ${state.earned}`);
assert.ok(state.ordersCompleted>=1);
game.closeModal();
const completedCoins=state.coins,completedSeeds=state.seeds.lettuce;
game.actions.buy('lettuce');game.actions.sell();game.actions.order();
game.actions.seed('lettuce');game.actions.use(0);
assert.equal(game.snapshot().coins,completedCoins);
assert.equal(game.snapshot().seeds.lettuce,completedSeeds);

// Exercise the actual keyboard and pointer routing, including movement in a
// scaled screen. This checks controls separately from the action simulation.
assert.equal(PLOTS.length,12);
assert.equal(new Set(PLOTS.map(p=>p.x)).size,4);
assert.equal(new Set(PLOTS.map(p=>p.y)).size,3);
PLOTS.forEach((p,i)=>assert.equal(plotAt(p.x+64,p.y+35),i));
assert.equal(plotAt(100,100),-1);
const handlers={},canvasHandlers={},calls=[];
const previousDocument=globalThis.document,previousWindow=globalThis.window;
globalThis.document={getElementById:()=>({hidden:true}),addEventListener:(name,fn)=>{handlers[name]=fn;}};
globalThis.window={addEventListener(){}};
const inputState={selected:2,maya:{x:600,y:530,tx:600,ty:530,face:1,moving:false}};
const canvas={style:{},getBoundingClientRect:()=>({left:0,top:0,width:640,height:360}),addEventListener:(name,fn)=>{canvasHandlers[name]=fn;}};
const inputActions=Object.fromEntries(['wake','tool','use','endDay','refill','compost','stall','move'].map(name=>[name,(...args)=>calls.push([name,...args])]));
const input=bindInput(canvas,()=>inputState,inputActions);
const key=(value)=>handlers.keydown({key:value,repeat:false,shiftKey:false,preventDefault(){}});
key('2');assert.ok(calls.some(([name,tool])=>name==='tool'&&tool==='water'));
key(' ');assert.ok(calls.some(([name,index])=>name==='use'&&index===2));
key('e');assert.ok(calls.some(([name])=>name==='endDay'));
key('r');assert.ok(calls.some(([name])=>name==='refill'));
canvasHandlers.pointerdown({clientX:(PLOTS[8].x+64)/2,clientY:(PLOTS[8].y+35)/2,shiftKey:false});
assert.ok(calls.some(([name,index])=>name==='use'&&index===8));
key('d');input.update(.1);handlers.keyup({key:'d'});
assert.equal(inputState.maya.x,617.5);
canvasHandlers.pointerdown({clientX:484,clientY:246,shiftKey:false});
assert.equal(calls.at(-1)[0],'refill');
globalThis.document=previousDocument;globalThis.window=previousWindow;
console.log(JSON.stringify({result:'PASS',checks:'crop stages and exact prices; persistent soil; rain, sun and bee growth; shipped main actions; planting, water, compost, harvest, orders, shop, refill, day transitions, season ending and finished-state protection; actual input routing and scaled pointer coordinates',browserPlaytest:false,goal:500,earned:state.earned,history},null,2));
