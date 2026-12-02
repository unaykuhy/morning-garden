import { PLANTS, plantStage, growthPercent, harvestDays, isMature } from './plants.js';
import { drawCrop } from './render.js';

const $ = id => document.getElementById(id);
const ICONS = {
  seeds:'<path d="M9 5h19l2 24H7z" fill="#e5c778" stroke="#8d733a"/><path d="M17 24v-8m0 3c-8 0-7-8-7-8s8 0 7 8m0-3c0-7 8-7 8-7s0 7-8 7" fill="#81a55a" stroke="#557a3c"/><path d="M9 8h19" stroke="#fff0b2"/>',
  water:'<path d="M8 13h16v15H7z" fill="#7fa8a5" stroke="#4b7771"/><path d="M24 18l8-7 3 3-10 12M9 13C5 2 24 2 23 13" fill="none" stroke="#4b7771" stroke-width="3"/><path d="M32 10l5 5" stroke="#99bbb1" stroke-width="4"/><path d="M10 16v9" stroke="#bfdbca" stroke-width="2"/>',
  harvest:'<path d="M6 17h27l-4 14H10z" fill="#bf9054" stroke="#8c683d"/><path d="M12 18C9 3 30 3 28 18M7 22h25M9 27h21M15 18l1 12m8-12-1 12" fill="none" stroke="#8c683d" stroke-width="2"/><circle cx="14" cy="16" r="5" fill="#91ae55"/><circle cx="25" cy="16" r="5" fill="#d88a51"/>',
  shovel:'<path d="M20 6v17" stroke="#98764b" stroke-width="5"/><path d="M15 3h10v5H15z" fill="none" stroke="#98764b" stroke-width="3"/><path d="M13 22h14v6l-7 8-7-8z" fill="#9aa89a" stroke="#657963"/><path d="M20 24v8" stroke="#c8d0b7"/>'
};
export function initUI(actions) {
  $('tools').innerHTML = [['seeds','Seeds','Plant a possibility'],['water','Watering can','A little refreshment'],['harvest','Harvest basket','Pick ripe crops'],['shovel','Shovel','Restore with compost']].map(([id,label,sub],i)=>`<button class="tool" data-tool="${id}" aria-label="${label}, hotkey ${i+1}"><svg class="tool-icon" viewBox="0 0 40 40">${ICONS[id]}</svg><span class="label">${label}<small>${sub}</small></span><kbd>${i+1}</kbd></button>`).join('');
  document.querySelectorAll('[data-tool]').forEach(el=>el.addEventListener('click',()=>actions.tool(el.dataset.tool)));
  $('seed-grid').innerHTML = Object.entries(PLANTS).map(([id,p])=>`<article class="seed-card" data-crop="${id}"><button class="seed-select" aria-label="Select ${p.name} seeds" data-seed="${id}"><canvas width="80" height="86" data-icon="${id}"></canvas><span class="seed-name">${p.name}</span><span class="seed-meta">${p.days} day${p.days>1?'s':''} · sells $${p.price}</span><span class="seed-stock">Seeds <b id="seed-${id}"></b> &nbsp; Picked <b id="picked-${id}"></b></span></button><span class="packet-label">ONE SEED</span><button class="buy-seed" data-buy="${id}" aria-label="Buy one ${p.name} seed for ${p.seedPrice} coins">$${p.seedPrice} +</button></article>`).join('');
  document.querySelectorAll('[data-seed]').forEach(el=>el.addEventListener('click',()=>actions.seed(el.dataset.seed)));
  document.querySelectorAll('[data-buy]').forEach(el=>el.addEventListener('click',()=>actions.buy(el.dataset.buy)));
  document.querySelectorAll('[data-icon]').forEach(canvas=>{const c=canvas.getContext('2d');c.scale(2,2);drawCrop(c,canvas.dataset.icon,21,39,2,canvas.dataset.icon==='sunflower'?.4:.61,0);});
  $('sell-button').addEventListener('click',actions.sell);
  $('order-button').addEventListener('click',actions.order);
  $('end-day').addEventListener('click',actions.endDay);
  $('mute-button').addEventListener('click',actions.mute);
  $('help-button').addEventListener('click',()=>showHelp(actions));
  $('modal-shade').addEventListener('click',e=>{if(e.target===$('modal-shade'))hideModal();});
}
export function updateUI(s) {
  const bed=s.beds[s.selected], p=PLANTS[bed.crop], progress=growthPercent(bed);
  $('day-label').textContent=`Day ${s.day}/7`;
  $('season-label').textContent=`Spring, Day ${s.day} of 7`;
  $('season-caption').textContent=`SPRING · DAY ${s.day} OF 7`;
  $('calendar-days').innerHTML=Array.from({length:7},(_,i)=>`<span class="${i+1===s.day?'current':i+1<s.day?'past':''}">${i+1}</span>`).join('');
  $('coins').textContent=s.coins;
  $('earned').textContent=`${s.earned} / 500`;
  $('goal-percent').textContent=`${Math.min(100,Math.floor(s.earned/5))}%`;
  $('goal-bar').style.width=`${Math.min(100,s.earned/5)}%`;
  $('water-count').textContent=`${Math.round(s.water)} / 100`;
  $('tank-bar').style.width=`${s.water}%`;
  $('weather').textContent=s.weather==='Sunny'?'☀ Sunny':'☂ Rainy';
  $('weather-effect').textContent=s.weather==='Sunny'?'Sunflowers grow faster':'All beds watered';
  const order=s.order, op=PLANTS[order.crop];
  $('order-title').textContent=`${order.quantity} ${op.name} · +$${order.bonus}`;
  $('order-customer').textContent=order.complete?`Thank you! — ${order.customer}`:`For ${order.customer} · ${Math.min(order.quantity,s.harvest[order.crop]||0)}/${order.quantity} picked`;
  $('order-button').textContent=order.complete?'Delivered ✓':'Deliver';
  $('order-button').classList.toggle('ready',!order.complete&&(s.harvest[order.crop]||0)>=order.quantity);
  document.querySelectorAll('[data-tool]').forEach(el=>{el.classList.toggle('active',el.dataset.tool===s.tool);el.setAttribute('aria-pressed',String(el.dataset.tool===s.tool));});
  $('compost-count').textContent=`${s.compost} scoops of compost`;
  $('bed-number').textContent=`${String(s.selected+1).padStart(2,'0')} / 12`;
  $('plant-name').textContent=p?p.name:'Fresh soil';
  $('plant-stage').textContent=p?`${plantStage(bed)}${isMature(bed)?' · ready to pick':bed.beeBoost?' · bee-blessed':''}`:'An empty bed of possibility';
  $('growth-value').textContent=`${progress}%`;
  $('growth-bar').style.width=`${progress}%`;
  $('moisture-value').textContent=`${Math.round(bed.moisture)}%`;
  $('moisture-bar').style.width=`${bed.moisture}%`;
  $('fertility-value').textContent=`${Math.round(bed.fertility)}%`;
  $('fertility-bar').style.width=`${bed.fertility}%`;
  $('harvest-days').textContent=p?(isMature(bed)?'Ready today':`${harvestDays(bed)} day${harvestDays(bed)!==1?'s':''}`):'—';
  $('sell-price').textContent=p?`$${p.price} each · 4 crops`:'Choose a seed';
  $('plot-tip').textContent=!p?`Plant ${PLANTS[s.seed].name.toLowerCase()} here with the Seeds tool.`:isMature(bed)?'Ready! Use your harvest basket to gather four lovely crops.':bed.moisture<35?'Thirsty roots! A drink will help this bed grow tonight.':bed.fertility<45?'The soil needs a little love. Add compost with the shovel.':bed.beeBoost?'A bee stopped by. This bed has a little extra growing magic.':'Watered roots grow overnight. Bees may lend a helping wing.';
  let count=0,value=0;
  Object.entries(PLANTS).forEach(([id,plant])=>{const n=s.harvest[id]||0;count+=n;value+=n*plant.price;$(`seed-${id}`).textContent=s.seeds[id]||0;$(`picked-${id}`).textContent=n;document.querySelector(`[data-crop="${id}"]`).classList.toggle('selected',id===s.seed);});
  $('basket-count').textContent=count;$('basket-value').textContent=`$${value}`;
  $('end-day').innerHTML=s.day===7?'Finish season <span>→</span>':'End Day <span>→</span>';
  $('mute-button').textContent=s.muted?'Sound off':'Sound on';
}
let toastTimer,bannerTimer;
export function toast(message,duration=3300){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').classList.add('show');$('status').textContent=message;toastTimer=setTimeout(()=>$('toast').classList.remove('show'),duration);}
export function dayBanner(s,ready){clearTimeout(bannerTimer);$('day-banner').innerHTML=`<div class="eyebrow">A NEW MORNING</div><h2>Spring, Day ${s.day}</h2><p>${s.weather==='Rainy'?'Soft rain. The whole garden has had a drink.':'Sunshine, birdsong, and another little beginning.'}</p><p>${ready.length?`${ready.length} bed${ready.length>1?'s are':' is'} ready to harvest.`:'Your roots grew a little deeper overnight.'}</p>`;$('day-banner').classList.add('show');bannerTimer=setTimeout(()=>$('day-banner').classList.remove('show'),2200);}
export function hideModal(){$('modal-shade').hidden=true;}
export function modalOpen(){return !$('modal-shade').hidden;}
export function showHelp(actions){$('modal').innerHTML='<div class="eyebrow">WELCOME TO YOUR LITTLE PATCH</div><h2>Every morning matters.</h2><p>Help Maya earn <b>500 coins by the end of Spring, Day 7</b>. Your garden begins on Day 3, already full of possibility.</p><ul><li>Choose a seed below, then click an empty bed to plant.</li><li>Use tools 1–4. Water beds before ending the day.</li><li>Harvest ripe beds: each gives four crops. Sell from the basket.</li><li>Save requested crops for the daily customer bonus.</li><li>Click the pond or press R to refill. Compost restores soil.</li><li>WASD / arrows to walk. Space tends the selected bed.</li><li>C switches between the side view and the view behind Maya.</li><li>Shift + shovel clears a bed. E ends the day.</li></ul><p>Rain waters every bed. Sunflowers love sunshine. A visiting bee gives a little growth boost. Water and soil carry into tomorrow.</p><button id="close-help">Back to the garden</button><button class="secondary" id="restart-help">New garden</button>';$('modal-shade').hidden=false;$('close-help').onclick=hideModal;$('restart-help').onclick=()=>{hideModal();actions.restart();};}
export function showEnding(s,restart){const won=s.earned>=500;$('modal').innerHTML=`<div class="eyebrow">THE END OF A LOVELY SPRING</div><h2>${won?'A garden to be proud of.':'Every season teaches us.'}</h2><p>${won?'You grew a thriving little garden, fed the neighbourhood, and reached your season goal.':'The bees loved your flowers, and Maya loved the mornings. Try a new season: a few more quick crops and daily orders can make all the difference.'}</p><p><b>${s.earned} / 500 coins earned</b> · ${s.ordersCompleted||0} orders delivered · ${s.totalHarvested||0} crops picked</p><button id="restart-season">Grow another garden</button><button class="secondary" id="back-season">Enjoy the garden</button>`;$('modal-shade').hidden=false;$('restart-season').onclick=()=>{hideModal();restart();};$('back-season').onclick=hideModal;}
