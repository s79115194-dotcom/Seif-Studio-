# What still needs doing

State: boots clean, title → intro → fight all run with zero console errors (build b195522).

1. **Lighting balance.** The braziers/torch were toned down after they blew out the hero; now the
   floor and the aisles are too dark. Targets: brazier point lights ~8 with distance 16, torch ~12,
   oculus spot ~70, ambient 0.35, and raise `scene.environmentIntensity` to ~0.5 so metal reads.
2. **Camera.** Add collision so the camera never ends up beside/behind the Keeper (raycast from the
   focus point to the desired position, pull in on hit). Lock-on distance and pitch need a pass.
3. **Characters.** Both are still coarse primitives. Highest-value work: better head/face on the
   hero, sharper mask silhouette and shoulder line on the Keeper, and a proper sword blade profile.
4. **Untested:** phone viewport (390x844) with touch controls, film mode, F1 overlay, phase 2
   cutscene, ending cutscene, the finishing-blow sequence, and a full fight to the result.
5. **Audio** starts only after a user gesture — confirm the first tap starts the score on iOS.
6. **Assets.** `assets/tex-granite.png`, `tex-sandstone.png`, `tex-mural.png` are still missing, so
   procedural fallbacks are in use. Generate them (image tool times out on 2K smart; try fast/1K).
