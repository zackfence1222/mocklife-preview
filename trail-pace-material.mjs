// A surface describes how the foot bears weight. These are gameplay presets, not clinical measurements.
// The common body model still computes sustainable speed from strength, endurance, gradient and fatigue.
const firm=Object.freeze({ground:'soil',stride:1,work:1});
const surfaces={
 sand:{ground:'soil',stride:.83,work:1.22},gravel:{ground:'scree',stride:.96,work:1.05},
 boardwalk:{ground:'paving',stride:1,work:1},paving:{ground:'paving',stride:1,work:1},
 scree:{ground:'scree',stride:1,work:1},soil:firm,rock:{ground:'scree',stride:.98,work:1.04}
};
export function trailMaterial(surface){return Object.hasOwn(surfaces,surface)?surfaces[surface]:firm;}
