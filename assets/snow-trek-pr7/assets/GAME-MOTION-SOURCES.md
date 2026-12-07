# Animation reference and motion data provenance

## Official Three.js example character

- File: `game-reference-soldier.glb`
- Downloaded from: https://threejs.org/examples/models/gltf/Soldier.glb
- Official integration example: https://threejs.org/examples/webgl_animation_skinning_blending.html
- The example credits the model to Mixamo. It contains Idle, Walk, Run and TPose clips.
- Three.js code is MIT (see `../THREE-LICENSE.txt`). This does **not** relabel the third-party character/animations as MIT or CC0.
- Adobe's FAQ permits royalty-free use of Mixamo characters and animations in personal and commercial projects: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- Included for this user's integrated local prototype and reference comparison, not offered as a standalone asset library. No user account was accessed and no custom character was uploaded to Adobe.

## CMU Graphics Lab motion data

- Original skeleton: https://mocap.cs.cmu.edu/subjects/07/07.asf
- Original motion: https://mocap.cs.cmu.edu/subjects/07/07_01.amc
- Copies: `motion-source/07.asf`, `motion-source/07_01.amc`.
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Usage: research and commercial projects are allowed by the source usage statement. Not labelled CC0. The original usage statement is reproduced by the dataset conversion maintainer at https://sites.google.com/a/cgspeed.com/cgspeed/motion-capture/the-3dsmax-friendly-bvh-release-of-cmus-motion-capture-database/readmefirst-file-for-the-3dsmax-friendly-release
- `cmu-walk.json` is this project's ASF/AMC conversion and retarget onto the existing climber: 120 Hz source, selected frames 50–180, 1.08333 s cycle, 60 Hz output. Linear XZ root travel is removed for in-place playback; residual root sway and vertical motion are retained. Loop end is blended, target quaternion tracks normalized.
- Own conversion source: `../tools/retarget-cmu.mjs`. Run with Node from any working directory. No downloaded parser code is executed.
- This processing does not imply animation, skinning or ground-contact quality has passed acceptance.

## Retained previous animation assets

Idle and collapse clips remain from the previously downloaded Quaternius Standard archive under its accompanying CC0 license. See `MOTION-CC0.txt` and `retargeted-motion.json`. Rejected procedural locomotion remains only for explicit comparison modes.

## Relaxed arm edit

`cmu-walk-arms.json` is a derived CMU clip with four tracks edited: Left/Right Hand and ForeArm. Wrist orientation is calibrated to the target's neutral hand and excessive wrist variation is limited; elbow bend is reduced. All leg, pelvis, spine, shoulder and timing data remain identical. This is an authored visual edit, not a claim that the edited arm motion is raw motion capture. Reproduce with `../tools/refine-cmu-arms.mjs`. Snow footprints are own procedural canvas artwork and terrain-conforming mesh code; no additional external texture asset is used.
