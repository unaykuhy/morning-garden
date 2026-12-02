// Moisture and fertility are properties of a bed, and survive every day change.
export function waterBed(state, index) {
  const bed = state.beds[index];
  if (!bed) return { ok: false, message: 'Choose a garden bed first.' };
  if (bed.moisture >= 96) return { ok: false, message: 'This bed is already beautifully watered.' };
  if (state.water < 12) return { ok: false, message: 'Your can is empty. Click the pond to refill.' };
  state.water -= 12;
  bed.moisture = Math.min(100, bed.moisture + 58);
  return { ok: true, message: 'A little water, a lot of possibility.' };
}

export function compostBed(state, index) {
  const bed = state.beds[index];
  if (!bed) return { ok: false, message: 'Choose a garden bed first.' };
  if (bed.fertility >= 96) return { ok: false, message: 'This soil is already rich and healthy.' };
  if (!(state.compost > 0)) return { ok: false, message: 'No compost left. Three fresh scoops arrive with tomorrow’s dawn.' };
  state.compost -= 1;
  bed.fertility = Math.min(100, bed.fertility + 38);
  return { ok: true, message: 'Compost worked in. The soil is smiling.' };
}

// Return tonight's growth multiplier, then evaporate a little existing moisture.
// Dry soil pauses growth; worn-out soil slows it. Neither resets at dawn.
export function prepareSoilForNight(bed, weather) {
  const wetness = bed.moisture >= 25 ? 1 : bed.moisture >= 10 ? 0.4 : 0;
  const richness = bed.fertility >= 40 ? 1 : bed.fertility >= 20 ? 0.75 : 0.5;
  bed.moisture = Math.max(0, bed.moisture - (weather === 'Rainy' ? 12 : 26));
  return wetness * richness;
}
