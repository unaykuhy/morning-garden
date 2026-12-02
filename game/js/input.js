import { plotAt, gardenPoint, toggleCamera } from './render.js';
import { modalOpen, hideModal } from './ui.js';

export function bindInput(canvas,getState,actions) {
  const keys=new Set();
  const tools=['seeds','water','harvest','shovel'];
  function position(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*1280/r.width,y:(e.clientY-r.top)*720/r.height};}
  canvas.addEventListener('pointerdown',e=>{actions.wake();if(modalOpen())return;const p=position(e),i=plotAt(p.x,p.y);if(i>=0){actions.use(i,e.shiftKey);return;}const g=gardenPoint(p.x,p.y);if(g.x>898&&g.x<1047&&g.y>427&&g.y<556){actions.refill();return;}if(g.x>183&&g.x<283&&g.y>319&&g.y<424){actions.compost();return;}if(g.x>179&&g.x<309&&g.y>160&&g.y<281){actions.stall();return;}actions.move(g.x,g.y);});
  canvas.addEventListener('pointermove',e=>{const p=position(e),g=gardenPoint(p.x,p.y);canvas.style.cursor=plotAt(p.x,p.y)>=0?'pointer':g.x>900&&g.y>420?'pointer':'default';});
  document.addEventListener('keydown',e=>{if(e.repeat&&['1','2','3','4','e','E','r','R','c','C',' '].includes(e.key))return;actions.wake();if(e.key==='Escape'){hideModal();return;}if(modalOpen())return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());if(/^[1-4]$/.test(e.key))actions.tool(tools[Number(e.key)-1]);if(e.key===' ')actions.use(getState().selected,e.shiftKey);if(e.key.toLowerCase()==='e')actions.endDay();if(e.key.toLowerCase()==='r')actions.refill();if(e.key.toLowerCase()==='c')toggleCamera();});
  document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  return {update(dt){if(modalOpen())return;const s=getState(),m=s.maya;let dx=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),dy=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));if(dx||dy){const n=Math.hypot(dx,dy);m.x=Math.max(180,Math.min(1040,m.x+dx/n*175*dt));m.y=Math.max(183,Math.min(548,m.y+dy/n*175*dt));m.tx=m.x;m.ty=m.y;m.moving=true;if(dx)m.face=dx>0?1:-1;}else{const x=m.tx-m.x,y=m.ty-m.y,d=Math.hypot(x,y);m.moving=d>2;if(d>2){const step=Math.min(d,175*dt);m.x+=x/d*step;m.y+=y/d*step;if(Math.abs(x)>2)m.face=x>0?1:-1;}}}};
}
