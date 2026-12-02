import { PLANTS, isMature } from './plants.js';
import { prepareSoilForNight } from './soil.js';

const SPRING_WEATHER = ['Sunny', 'Rainy', 'Sunny', 'Rainy', 'Sunny', 'Sunny', 'Rainy'];

export function weatherForDay(day) {
  return SPRING_WEATHER[Math.max(0, Math.min(6, day - 1))];
}

export function advanceGardenDay(state) {
  if (state.day >= 7) return { ready: [], ended: true, message: 'The last evening of spring has arrived.' };
  const ready = [];
  const outgoingWeather = state.weather;
  state.beds.forEach((bed, index) => {
    const wasReady = isMature(bed);
    const growth = prepareSoilForNight(bed, outgoingWeather);
    if (bed.crop && PLANTS[bed.crop]) {
      const sunshine = bed.crop === 'sunflower' && outgoingWeather === 'Sunny' ? 0.4 : 0;
      const pollination = bed.beeBoost ? 0.24 : 0;
      bed.age = Math.min(PLANTS[bed.crop].days, bed.age + growth * (1 + sunshine) + pollination);
      if (!wasReady && isMature(bed)) ready.push(index);
    }
    bed.beeBoost = false;
  });
  state.day += 1;
  state.weather = weatherForDay(state.day);
  if (state.weather === 'Rainy') state.beds.forEach(bed => { bed.moisture = 100; });
  return {
    ready,
    message: state.weather === 'Rainy'
      ? 'A rainy morning! Every bed has been watered.'
      : 'Good morning, Maya. A sunny new day is yours.',
  };
}
