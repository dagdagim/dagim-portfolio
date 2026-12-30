# 3D room rebuild: where things stand

- Realistic Dagim: `blender/build_human.py` (MPFB 2 + MakeHuman CC0 assets, his front photo baked onto the face).
  Rebuild: `blender --background --python blender/build_human.py -- public/models --stage full --photo "<front photo>"`
  Output: `public/models/dagim_human.glb` (clips Sit, Type, Wave, Stand, Walk, Lie; morphs eyeBlink*, mouthSmile*, jawOpen).
- Other models: `blender/build_models.py` (`--only chair|bed|setup|dagim`) -> chair.glb, bed.glb, setup.glb, train, robot, desk.
- Site: `app/components/room/scene/Dagim.tsx` (routine: sit, bed at night, wakes on screen touch or morning),
  `Bed.tsx`, `Desk.tsx` (Setup: second screen, laptop, arm, light bar), drag/swipe look-around in `Room.tsx` CameraRig.
- Night is a little longer: `Sky.tsx` CYCLE 104 s, bias 0.38.
- To check next: room screenshots (day, night, bed), tune LIE_AT in Dagim.tsx if he floats or sinks into the bed.

## Motion fixes (2026-12-26)
- Root cause of the sinking, bed bobbing and head twisting: in `make_clips` each clip's NLA track was made right after
  the clip, so the Sit track leaked into the first key of every later clip (pelvis 1.4 m low, ramping in over up to 70
  frames). Tracks are now made after all clips. Verify with `node pz.mjs public/models/dagim_human.glb` style dump:
  pelvis z is 0.60 seated and ~1.05-1.07 standing from the first frame.
- Lie pose: feet relaxed (toes toward the foot end). Blanket (`build_bed` height()) refitted to his real body.
- Contact numbers (measured in Blender): chair cushion top 0.525, his seat bottom 0.48 in Sit; mattress top 0.52;
  lying, back 0.133 behind the origin line; soles 0.104 below the ankle bone, 0.032 below the ball bone.
- Site (`Dagim.tsx`): own AnimationMixer; per frame place -> pose -> settle (floor contact from the foot bones, fixed
  seat/bed heights, hips held on a path while lying down / sitting up, lift-only over the mattress). Head turn
  clamped to ±0.35 rad and applied after the clips (no accumulation). Bed routine: walk -> sit on edge -> lie back,
  and the reverse.

## Finished and checked on the production build (2026-12-29)
- Neck spin, second cause: the three.js mixer does not rewrite a bone whose value has not changed, so the added head
  turn piled up. Dagim.tsx now removes last frame's turn before `mixer.update`. Measured: never past 0.25 rad.
- Starts seated at once (mixer cleanup used to leave him in the rest pose); soles meet the floor when seated.
- Eyes were white: the eye mesh has a clear cornea, so it needs alphaTest. Iris recoloured to dark brown in the build.
- `build_human.py` writes `body_profile.json`; `build_bed()` drapes the blanket over it. Rebuild the bed after him.
- Speed: one small glass with `transmission` made three.js draw the room twice. Never use transmission in this room.
  Grass is one instanced mesh, the lamp shadow refreshes every 6th frame, pixel density drops on slow devices.
  Draw calls per frame about 1300 -> 700.
- Wall paints are lighter than Dagim's hex values so they come out as those values on screen.
- Loading poster is now a screenshot of the real room (render_poster.py still uses the old character).

## Closed room (2026-12-29)
- `app/components/room/scene/Enclosure.tsx`: right wall (map of Ethiopia in pins, sefed baskets, bench), front wall,
  ceiling with beams and painted rose, mesob pendant lamp (click to switch). Walls are one-sided so the camera can fly in.
- `Room.tsx` CameraRig: the camera stays inside BOX and widens its lens instead of leaving the room; dragging also tilts;
  past ORBIT the look pans along the map wall.

## Phone and monitor scrolling

- Browsers do not scroll HTML inside the tiny 3D layer, so `app/components/room/handScroll.ts` does it (wheel, touch, mouse pull on the phone).
- The phone shows "Scroll for more" until the end of the list, and `clear` in `positions.ts` keeps it above the bottom buttons.
