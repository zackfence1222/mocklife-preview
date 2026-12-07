// Metres and seconds in the survey's Z-up coordinates. The capillary ripples
// are shaded separately; this gravity spectrum drives the surface and caustics.
// h(x,y,t) = sum(amplitude * sin(kx*x + ky*y - omega*t + phase)).
export const OCEAN_WAVES = [
  {"kx":0.95218,"ky":0.71752,"amplitude":0.042,"omega":3.14159265359,"phase":1.21},
  {"kx":1.78784,"ky":-0.44576,"amplitude":0.03,"omega":4.398229715026,"phase":2.86},
  {"kx":-0.24058,"ky":2.28893,"amplitude":0.021,"omega":5.026548245744,"phase":4.7},
  {"kx":1.50057,"ky":2.70709,"amplitude":0.013,"omega":5.654866776462,"phase":-1.86},
  {"kx":3.01904,"ky":-2.35873,"amplitude":0.011,"omega":6.28318530718,"phase":3.21},
  {"kx":4.77881,"ky":1.28048,"amplitude":0.0075,"omega":6.911503837898,"phase":-0.73},
  {"kx":-3.76853,"ky":5.18694,"amplitude":0.0058,"omega":8.168140899333,"phase":2.12},
  {"kx":2.32535,"ky":7.60587,"amplitude":0.0033,"omega":8.796459430051,"phase":5.41},
  {"kx":9.79007,"ky":-1.903,"amplitude":0.002,"omega":10.053096491487,"phase":-2.73}
];

const terms = OCEAN_WAVES.map(({kx, ky, amplitude, omega, phase}) =>
  `{vec2 k=vec2(${kx},${ky}); float a=dot(k,xy)-${omega}*t+(${phase});
    h+=${amplitude}*sin(a); slope+=k*${amplitude}*cos(a);}`).join('\n');
export const OCEAN_WAVES_GLSL = `void oceanWaves(vec2 xy,float t,out float h,out vec2 slope){
  h=0.;slope=vec2(0.);${terms}
}`;
