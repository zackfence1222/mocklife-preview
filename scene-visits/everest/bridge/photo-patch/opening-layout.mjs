export const openingFov = 56;
export const openingEye = [-0.63, 2.35, 2.85];
export const openingFocus = [0.20, 0.942, 1.42];
export const nearRail = 1.54;
export const farRail = -1.54;
export const approachTransfers = 4;
export const crossingTransfers = 20;
export const exitTransfers = 4;
export const journeyTransfers = approachTransfers + crossingTransfers + exitTransfers;

export const footholds = {
  Left: [1.96, 1.68, 1.40],
  Right: [2.24, 1.74, 1.40],
};

for (const route of Object.values(footholds)) {
  for (let step = 1; step <= (crossingTransfers + exitTransfers) / 2; step++) {
    route.push((5 - step) * 0.28);
  }
}
