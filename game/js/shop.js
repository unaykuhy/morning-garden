import { PLANTS } from './plants.js';

const CUSTOMERS = ['Robin the baker', 'Elin from the mill', 'Theo the cook', 'June the florist', 'Nora next door', 'Finn the carpenter', 'Ada at the cafe'];
const ORDER_CROPS = ['lettuce', 'carrot', 'tomato', 'strawberry', 'carrot', 'pumpkin', 'sunflower'];

export function createOrder(day) {
  const i = Math.max(0, Math.min(6, day - 1));
  return { crop: ORDER_CROPS[i], quantity: 3, bonus: 24 + i * 3, customer: CUSTOMERS[i], complete: false };
}

export function buySeeds(state, crop) {
  const plant = PLANTS[crop];
  if (!plant) return { ok: false, message: 'Choose a seed packet.' };
  if (state.coins < plant.seedPrice) return { ok: false, message: 'Sell a harvest to buy more seeds.' };
  state.coins -= plant.seedPrice;
  state.seeds[crop] = (state.seeds[crop] || 0) + 1;
  return { ok: true, message: `${plant.name} seed added to your seed tin.` };
}

export function sellHarvest(state) {
  let total = 0;
  let count = 0;
  for (const [crop, plant] of Object.entries(PLANTS)) {
    const quantity = state.harvest[crop] || 0;
    total += quantity * plant.price;
    count += quantity;
  }
  if (!count) return { ok: false, message: 'Your harvest basket is empty. Pick a mature crop first.' };
  for (const crop of Object.keys(PLANTS)) state.harvest[crop] = 0;
  state.coins += total;
  state.earned += total;
  return { ok: true, amount: total, count, message: `Market sale! ${count} fresh picks earned $${total}.` };
}

export function fulfillOrder(state) {
  const order = state.order;
  if (!order || order.complete) return { ok: false, message: 'Today’s order is already delivered. Thank you!' };
  if ((state.harvest[order.crop] || 0) < order.quantity) {
    return { ok: false, message: `Pick ${order.quantity} ${PLANTS[order.crop].name.toLowerCase()} for ${order.customer}.` };
  }
  state.harvest[order.crop] -= order.quantity;
  const amount = order.quantity * PLANTS[order.crop].price + order.bonus;
  state.coins += amount;
  state.earned += amount;
  order.complete = true;
  return { ok: true, amount, message: `Order delivered! $${amount} earned, including your $${order.bonus} bonus.` };
}
