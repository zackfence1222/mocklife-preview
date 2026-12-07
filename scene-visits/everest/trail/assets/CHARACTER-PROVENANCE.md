# Character replacement input

Generated with the built-in image-generation tool on 2026-09-12.
Input reference: ../../dist/assets/cinematic-crossing-v1.png
Output: climber-a-pose-v1.png
This is a modeling input, not a runtime sprite or finished 3D asset.

Prompt: Create a photorealistic character asset reference for image-to-3D reconstruction. Input is a visual reference for the climber's clothing, realistic anatomy and equipment quality, not an environment to retain. One single full-body adult expedition mountaineer, front three-quarter view, neutral A pose, arms held 35 degrees away from torso, hands and legs clearly separated, feet flat and shoulder width apart. Matching deep red technical mountaineering jacket AND red trousers, articulated natural textile wrinkles at knees and elbows, black knee reinforcement and gaiters, correctly sized yellow-black double mountaineering boots with compact crampons, fitted black gloves, white vented climbing helmet, red hood lowered around neck, climbing harness with a few close-attached carabiners, close-fitting black technical backpack with real fabric seams and straps. Realistic expedition clothing volume, not an inflated padded toy; detailed nylon, scuffed hard shell, metal and rubber. Neutral light-gray empty studio background, diffuse even lighting, head to toe fully visible with margins, no cast environmental shadows, no ladder, no snow, no rope extending off body, no weapons, no text or logo. Exactly one person, not a multi-view sheet. Preserve reference's convincing photographic material detail. Useful input for a skinnable 3D character.

## Verified routes

- Meshy: https://docs.meshy.ai/en/webapp/getting-started — image generation to textured mesh, remesh, rig, GLB export. Download entitlement must be checked: https://help.meshy.ai/en/articles/10421033-why-can-t-i-download-my-model
- Tripo: https://www.tripo3d.ai/blog/full-pipeline-rig-ready — high detail, remesh and rig workflow. Weight painting may need correction.
- Authored fallback: https://www.fab.com/listings/205b7bf7-ef04-4961-ad5b-3d6794cf406a — Male Hiker, rigged, separate equipment and materials, FBX/Blender. Not purchased.

## Acceptance before integration

Review front, back and side geometry; reject fused arms, melted gear and painted shadows.
Inspect shoulder and elbow deformation in walking and balancing poses.
Keep helmet and backpack rigidly attached to appropriate bones.
Normalize character height, inspect boot sole height and retarget foot contacts.
Use original 3D textures and suitable lighting in the browser, then compare with the reference at the same on-screen size.
Do not claim parity with the reference until the moving result is visually inspected.

## Free generation progress (2026-09-12)

- Meshy generated a textured reference model, but GLB export required a paid plan. No purchase, subscription, or protected-preview extraction was performed.
- Official https://huggingface.co/spaces/tencent/Hunyuan3D-2.1 successfully generated and exported `hunyuan-climber-untextured.glb` for free. Download verified locally: 1,342,252 bytes, 37,252 vertices, 74,528 triangles. It contains geometry only: no UVs, images, materials, or skeleton. It is NOT yet the replacement character.
- The same Space's textured generation failed twice with a generic error. The 2.0 Space explicitly reports texture generation unavailable.
- The already signed-in https://3d.hunyuan.tencent.com/ official workbench successfully generated a V3.1 textured model using one free credit (20 → 19), 500k setting. GLB downloaded through the official Download menu, without a payment prompt. Saved as `hunyuan-climber-textured.glb`: 55,180,596 bytes, 499,396 triangles, base-color / normal / metallic-roughness PNG maps, UVs, no bones or animation.
- Blender reduced a separate preview copy to 100,000 triangles and 2048px maps: `../../dist/assets/hunyuan-climber-preview.glb`, 17,038,304 bytes. `../../dist/asset-study.html` provides drag-to-orbit, wheel zoom, a live Three.js rendering. Front and rear inspected in the local browser; it is not a sprite or slideshow. Helmet material still appears too metallic; moving deformation remains untested.
- Automatic rigging completed in the same vendor's Studio `https://3d.hunyuan.tencent.com/studio/creation/rs`. One free Studio credit consumed (30 → 29). Official FBX download saved as `hunyuan-climber-rigged.fbx`; Blender conversion produced `../../dist/assets/hunyuan-climber-rigged.glb` (18,204,612 bytes, 100k triangles, 28 joints, embedded PBR maps).
- `character-generated.js` now drives this skeleton using the original challenge state. Default demo/character-preview use the new character, `?legacyclimber` preserves the old. Local animated preview and ladder rendering checked; generated rig passes 731 foot-target poses. Full physical collision and automatic weight quality are not guaranteed. No money spent.
