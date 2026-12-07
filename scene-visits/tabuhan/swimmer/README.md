# Reef diver

`reef-diver.glb` includes a rigged body, a two-lens mask, hood, regulator, tank, BCD, hoses, wrist computer and flexible split fins. The 19-joint rig carries six 3-second looping clips named `Hover`, `Cruise`, `TurnLeft`, `TurnRight`, `Ascend` and `Descend`. Coordinates inside the GLB are Y-up and the neutral standing character faces +Z. `swimmer.js` places it in the survey's Z-up metre coordinates.

```js
import { createSwimmer } from './swimmer/swimmer.js';
const swimmer = await createSwimmer(THREE, { GLTFLoader });
scene.add(swimmer.root);
swimmer.update(dt, { eye, forward, speed, verticalSpeed, turnRate, firstPerson, camera });
// On unloading the scene:
swimmer.dispose();
```

`eye` and `forward` are world-space THREE.Vector3 values, with +Z as up. Pass elapsed seconds in `dt`, speed and signed vertical speed in m/s, and yaw rate in rad/s (positive toward +Y from +X). Third-person cameras are positioned by the host. First-person rendering keeps only the articulated arms and uses the host camera for peripheral wrist targets. Looking aside while stationary leaves the head free to turn; the torso catches up gradually. Speed, steering, and vertical movement blend at a shared animation phase. The kick is driven at the hips, followed by knee flexion, ankle extension and a delayed fin tip.

## Source and licence

The original skinned body, source skin weights and joint placement are **Cesium Man, © 2017 Cesium**, licensed under Creative Commons Attribution 4.0 International. MockLife reshaped the body, replaced the original head, removed its texture and logo, and authored the diving materials, equipment, skeleton transforms and swimming animations. The original unmodified asset and its official notice are retained in `source/` for reproduction. The original Cesium logo carries a separate trademark notice. [Original model and credits](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

To rebuild the runtime GLB, run `python source/build_diver.py` from this directory with NumPy, SciPy and Pillow installed. The runtime loads the resulting local GLB and the host's Three.js and GLTFLoader. The clips use hand-authored kinematics. The browser controller supplies the overall prone orientation and blends the movement according to speed and direction.

The [six still poses](source/review.png) and [six-second video](source/motion.mp4) were rendered with desktop Edge and the project's local Three.js. The video shows the same movement from the side and through the mask, including the slower and faster portions of the fin stroke. Run `node source/verify.cjs` to reproduce the pose check on Windows. For video capture, set `SWIMMER_QA_MOTION=1` and point `SWIMMER_QA_PYTHON` at a Python installation with PyAV and Pillow.

Set `SWIMMER_QA_LIGHT=1` to run the [caustic comparison](source/caustics.png). It holds fish, diver and camera still, changes the shared reef light field, measures [pixel differences](source/caustics.json), and then checks the integrated page in the same isolated browser. With only ambient light, the caustic toggle produces zero pixel change in all tested materials.
