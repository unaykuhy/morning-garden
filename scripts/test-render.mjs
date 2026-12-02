import assert from 'node:assert/strict';
import { render, getPlotCenter, getLandmarkPoint, plotAt, gardenPoint, toggleCamera } from '../game/js/render.js';
import { PLANTS } from '../game/js/plants.js';

// This stub exercises the shipped scene construction and camera mathematics.
// It deliberately cannot validate shader compilation or rendered appearance.
let nextConstant=1,draws=0,matrices=0,geometryBuffers=0,useInstancing=false,instances=0,singleDraws=0;
const constants=new Map(),buffers=new Map(),bound=new Map(),divisors=new Map();
const extension={
  vertexAttribDivisorANGLE:(location,value)=>divisors.set(location,value),
  drawElementsInstancedANGLE:(_,count,type,offset,amount)=>{assert.ok(amount>0);assert.ok(buffers.get(bound.get(gl.ELEMENT_ARRAY_BUFFER)).length>=count);draws++;instances+=amount;}
};
const methods={
  createProgram:()=>({}),createShader:()=>({}),createFramebuffer:()=>({}),createTexture:()=>({}),createRenderbuffer:()=>({}),
  createBuffer:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,
  getAttribLocation:(_,name)=>['aPosition','aNormal','aModel0','aModel1','aModel2','aModel3','aColor'].indexOf(name),getUniformLocation:(_,name)=>name,
  getExtension:()=>useInstancing?extension:null,getParameter:()=>16,
  checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE,
  bindBuffer:(target,buffer)=>bound.set(target,buffer),
  bufferData:(target,data)=>{if(typeof data==='number')buffers.set(bound.get(target),new Float32Array(data/4));else{assert.ok([...data].every(Number.isFinite));buffers.set(bound.get(target),data);geometryBuffers++;}},
  bufferSubData:(target,offset,data)=>{assert.equal(offset,0);assert.ok([...data].every(Number.isFinite));buffers.set(bound.get(target),data);},
  uniformMatrix4fv:(_,transpose,data)=>{assert.equal(transpose,false);assert.equal(data.length,16);assert.ok([...data].every(Number.isFinite));matrices++;},
  uniformMatrix3fv:(_,transpose,data)=>{assert.equal(transpose,false);assert.equal(data.length,9);assert.ok([...data].every(Number.isFinite));},
  uniform3fv:(_,data)=>{assert.equal(data.length,3);assert.ok([...data].every(Number.isFinite));},
  uniform1f:(_,value)=>assert.ok(Number.isFinite(value)),
  drawElements:(_,count)=>{assert.ok(count>0);assert.ok(buffers.get(bound.get(gl.ELEMENT_ARRAY_BUFFER)).length>=count);draws++;singleDraws++;}
};
const gl=new Proxy(methods,{get(target,name){if(name in target)return target[name];if(/^[A-Z_0-9]+$/.test(name)){if(!constants.has(name))constants.set(name,nextConstant++);return constants.get(name);}return()=>{};}});
const canvas={width:1280,height:720,getContext:type=>{assert.ok(['webgl','experimental-webgl'].includes(type));return gl;}};
const crops=Object.keys(PLANTS);
const state={selected:2,weather:'Sunny',tool:'water',maya:{x:669,y:532,face:1,moving:false},particles:[],bees:[],beds:[]};
const stageDraws=[];
for(const [stage,fraction] of [['Sprout',.1],['Growing',.6],['Mature',1]]) {
  state.beds=Array.from({length:12},(_,i)=>({crop:crops[i%6],age:PLANTS[crops[i%6]].days*fraction,moisture:65,fertility:80}));
  draws=0;
  const maya=render(canvas,state,2);
  assert.ok(Number.isFinite(maya.x)&&Number.isFinite(maya.y));
  stageDraws.push({stage,drawCalls:draws});
  const expectedDraws=draws;draws=0;render(canvas,state,3);
  assert.equal(draws,expectedDraws,'Unchanged stages must reuse geometry without leaking scene meshes');
}
assert.ok(stageDraws[2].drawCalls>stageDraws[0].drawCalls,'Mature crop models contain more detail than sprouts');
const projection=[];
for(let view=0;view<2;view++) {
  render(canvas,state,4);
  for(let i=0;i<12;i++) {
    const p=getPlotCenter(i);
    assert.ok(p.x>158&&p.x<1062&&p.y>99&&p.y<573,`Bed ${i} center must stay clear of the HUD`);
    assert.equal(plotAt(p.x,p.y),i,`Projected bed ${i} must pick the same bed in view ${view}`);
    const logical=gardenPoint(p.x,p.y);
    assert.ok(Number.isFinite(logical.x)&&Number.isFinite(logical.y));
  }
  const landmarks={};
  for(const id of ['pond','compost','stall']) {
    const p=getLandmarkPoint(id);landmarks[id]={x:Math.round(p.x),y:Math.round(p.y)};
    assert.ok(p.x>158&&p.x<1062&&p.y>99&&p.y<573,`${id} center must stay clear of the HUD`);
    const logical=gardenPoint(p.x,p.y);assert.ok(Number.isFinite(logical.x)&&Number.isFinite(logical.y));
    assert.equal(plotAt(p.x,p.y),-1,`${id} must not select a garden bed`);
    const hitRegions={pond:[898,1047,427,556],compost:[183,283,319,424],stall:[179,309,160,281]};
    const [left,right,top,bottom]=hitRegions[id];
    assert.ok(logical.x>left&&logical.x<right&&logical.y>top&&logical.y<bottom,`${id} projection must reach its input hit region`);
  }
  projection.push({view:view?'Back':'Side',landmarks});toggleCamera();
}
state.weather='Rainy';state.particles=[{x:600,y:400,life:.5,maxLife:1,color:'#C1E4DE',kind:'water'}];state.maya.moving=true;
render(canvas,state,5);
state.beds[0].crop=null;render(canvas,state,6);
// Load a fresh scene to exercise the instanced path with the same model stages.
useInstancing=true;state.weather='Sunny';state.particles=[];state.maya.moving=false;
const batched=await import('../game/js/render.js?test-instancing');
const instancedStageDraws=[];
for(const [stage,fraction] of [['Sprout',.1],['Growing',.6],['Mature',1]]) {
  state.beds=Array.from({length:12},(_,i)=>({crop:crops[i%6],age:PLANTS[crops[i%6]].days*fraction,moisture:65,fertility:80}));
  draws=0;instances=0;singleDraws=0;batched.render(canvas,state,2);
  instancedStageDraws.push({stage,drawCalls:draws,instances});
  assert.ok(draws<50,`Instanced ${stage} garden should batch to fewer than 50 draw calls`);
  assert.ok([...divisors.values()].every(value=>value===0),'Instance attribute divisors must reset for transparent draws');
  assert.equal(instances+singleDraws,stageDraws[instancedStageDraws.length-1].drawCalls,'Instancing must retain every mesh, including the sorted transparent draws');
}
console.log(JSON.stringify({result:'PASS',checks:'All 18 crop/stage models construct; finite geometry, matrices and colors; stable scene reuse; all 12 bed centers pick correctly in both cameras; landmark picking and HUD clearance; rain, particles and empty bed; instanced and fallback rendering paths',gpuShaderVerification:false,geometryBuffers,matrices,stageDraws,instancedStageDraws,projection},null,2));
