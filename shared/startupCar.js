// A fresh session gets a new car, avoiding the previous startup when possible.
export function chooseStartupCar(cars, paints, previousId, random = Math.random) {
  const alternatives = cars.filter(car => car.id !== previousId);
  const pool = alternatives.length ? alternatives : cars;
  const car = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  if (!car) throw new Error('The car catalog is empty');
  const paint = paints[Math.min(paints.length - 1, Math.floor(random() * paints.length))];
  return { carId: car.id, paintHex: car.fixedAppearance ? car.defaultColor : (paint?.hex ?? car.defaultColor) };
}
