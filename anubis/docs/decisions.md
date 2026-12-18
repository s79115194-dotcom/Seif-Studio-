# Decisions

Choices made while the brief left the answer open, or where a named tool does not exist here.

## Tools
- **No Higgsfield MCP, no `models_explore`, no image-to-3D.** Those calls are not available in this
  environment, so every character, statue, prop and piece of architecture is built procedurally in
  Three.js from primitives, lathes and capsules. The result is stylised-realistic, not a scanned
  model; it is lit and animated to carry weight instead of relying on sculpt detail.
- **Image generation is used where images beat code**: the painted hieroglyph wall texture
  (`assets/tex-hieroglyph.jpg`, generated at 2K and downscaled to 1024 for phone bandwidth).
  Granite, sandstone and the painted frieze fall back to canvas-drawn textures if a generated one
  is missing, so the build never depends on a network call.
- **Arabic display type is shipped locally** (Amiri 700 for the title and dialogue, Cairo 700 for
  UI) instead of asking an image model to draw Arabic calligraphy — generated Arabic letterforms
  are frequently wrong, and the brief asks for an elegant Arabic display font shipped locally.

## Hero
- **No reference image was supplied.** The hero is the default 1920s Egyptian tomb explorer
  described in `docs/hero.md`. Swapping in the real character is a small, documented edit.

## Technology
- **Three.js r160 vendored** in `vendor/three.module.js`, ES modules with an import map, no
  bundler, no build step. Every file in `src/` is the file that ships.
- **Post-processing written by hand** (`src/gfx/post.js`): bright-pass bloom, depth of field from
  the depth buffer, ACES curve, per-phase grade, chromatic aberration, vignette and grain. No
  EffectComposer dependency, so there is nothing to vendor that could break.
- **Planar floor reflection** is a mirror camera into a render target, sampled by a thin additive
  plane with fresnel falloff — cheaper than a second full-scene pass at full resolution, and it can
  be switched off entirely on low quality.
- **All audio is synthesised** in WebAudio (`src/audio/audio.js`): a Hijaz-mode score with frame
  drums, ney and drone for phase 1, a colder detuned movement for phase 2, and every impact sound
  generated from oscillators and filtered noise. No audio files to download, and the score can
  change with the fight.
- **Quality presets** scale pixel ratio, shadow map size, post-processing, reflection resolution and
  particle counts. Phones start on low, desktops on high.
- **Fixed 60 Hz simulation** with a seeded RNG (`src/core/rng.js`); rendering only reads simulation
  state. `?seed=N` reproduces a run.

## Gameplay
- **The player cannot lose**, as the brief asks: at zero health he falls, the ankh light descends,
  and he rises with half health. There is no death screen.
- **Two-hit light combo** rather than a single swing, so the light attack has a rhythm; heavy is a
  single committed overhead slam that can interrupt the Keeper's windup.
- **Phase 2 at 50% health** triggers a cutscene, a turquoise wall wave, scarabs and the grade flip.
- **Film mode** (`?film` or the menu button) runs a bot duel with cinematic cameras and no HUD, from
  the same seed as a normal run.
- **F1** shows the behind-the-scenes overlay: AI state, hit volumes, particle counts, frame time.
