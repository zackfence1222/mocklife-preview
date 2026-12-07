// Signed metres per second across the uphill track. Positive follows its
// (cos(yaw), -sin(yaw)) normal in the world's east/south frame.
export function routeCrosswindMps(seconds, stationM, localWindMps) {
  return Math.sin(seconds * .29 + stationM * .075) * localWindMps;
}

export function crosswindAtWalker(route, seconds, position, localWindMps) {
  const {stationM} = route.nearest(position[0], position[2]);
  const {yaw} = route.at(stationM);
  const signedMps = routeCrosswindMps(seconds, stationM, localWindMps);
  return {stationM, signedMps, x:Math.cos(yaw)*signedMps, z:-Math.sin(yaw)*signedMps};
}
