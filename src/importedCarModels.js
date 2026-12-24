// Separate chunks keep imported models off the startup path.
export const importedCarLoaders = {
  'skyline-r32': () => import('./assets/importedCars/skyline-r32.js'),
  'sannis-180rs': () => import('./assets/importedCars/sannis-180rs.js'),
  'fanzero-utilitario': () => import('./assets/importedCars/fanzero-utilitario.js'),
  'fanzero-berlina': () => import('./assets/importedCars/fanzero-berlina.js'),
  'fanzero-furgoneta': () => import('./assets/importedCars/fanzero-furgoneta.js'),
  'fanzero-pickup': () => import('./assets/importedCars/fanzero-pickup.js'),
  'fanzero-todoterreno': () => import('./assets/importedCars/fanzero-todoterreno.js'),
};
