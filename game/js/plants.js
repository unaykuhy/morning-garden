// The six crops of Maya's little spring garden. Prices are per harvested item.
export const PLANTS = {
  lettuce: { name: 'Lettuce', days: 1, price: 4, seedPrice: 1, color: '#7DA84A', description: 'A quick, leafy return. Ready after one well-watered night.' },
  carrot: { name: 'Carrot', days: 2, price: 7, seedPrice: 2, color: '#E98E3E', description: 'Crunchy roots reward two days of patient care.' },
  tomato: { name: 'Tomato', days: 2, price: 9, seedPrice: 3, color: '#DF654B', description: 'Bright summer-red fruit, even in spring.' },
  strawberry: { name: 'Strawberry', days: 3, price: 12, seedPrice: 4, color: '#DC6572', description: 'Sweet berries, beloved by the garden bees.' },
  pumpkin: { name: 'Pumpkin', days: 3, price: 15, seedPrice: 5, color: '#E8A044', description: 'A generous harvest from a sprawling little vine.' },
  sunflower: { name: 'Sunflower', days: 3, price: 14, seedPrice: 4, color: '#FFD166', description: 'Golden blooms grow faster on sunny days.' },
};

export function isMature(bed) {
  return Boolean(bed?.crop && PLANTS[bed.crop] && bed.age >= PLANTS[bed.crop].days - 0.001);
}

export function growthPercent(bed) {
  return bed?.crop && PLANTS[bed.crop]
    ? Math.min(100, Math.max(0, Math.round(bed.age / PLANTS[bed.crop].days * 100))) : 0;
}

export function plantStage(bed) {
  if (!bed?.crop || !PLANTS[bed.crop]) return 'Empty';
  if (isMature(bed)) return 'Mature';
  return growthPercent(bed) < 34 ? 'Sprout' : 'Growing';
}

export function harvestDays(bed) {
  if (!bed?.crop || !PLANTS[bed.crop]) return 0;
  return Math.max(0, Math.ceil(PLANTS[bed.crop].days - bed.age - 0.001));
}
