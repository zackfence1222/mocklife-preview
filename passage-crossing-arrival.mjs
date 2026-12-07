// Face the crossing from the incoming route. Used only when a tester requests a
// jump. During an ordinary journey the player's view stays under their control.
const positions = {
  bridge: {pitch: .43, distance: 7.2, shoulder: -.025},
  wall:   {pitch: -.23, distance: 5.4, shoulder: .08},
  ridge:  {pitch: .27, distance: 7.2, shoulder: .015},
};

export function arrivalCamera(site, playerPosition, cameraBasis) {
  const shot = positions[site.kind];
  const lip = site.entryPose.position;
  const facing = Math.atan2(lip[0]-playerPosition[0],lip[2]-playerPosition[2]);
  return {
    lookYaw: facing - cameraBasis.forwardHeading + shot.shoulder,
    lookPitch: shot.pitch,
    cameraDistance: shot.distance,
  };
}
