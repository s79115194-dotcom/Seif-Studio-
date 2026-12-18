# Hero identity sheet — the explorer

No reference image arrived with the brief (the message named `input/hero.png`, but no file was
attached and none was readable). Working from the brief's fallback instruction — "complete the
outfit as a 1920s Egyptian tomb explorer" — the hero is built to this identity sheet. When the
real picture arrives, only the face/outfit block in `src/chars/hero.js` needs to change.

- **Face**: lean, long-jawed, warm brown skin (#b07a52), dark eyes, straight nose, stubble-shadowed
  jaw. Read at gameplay distance as a silhouette more than a portrait.
- **Hair**: dark brown, short, under a pale linen head wrap knotted at the back of the skull; the
  wrap sits high and stops above the collar so it never covers the shoulders (rig-safe).
- **Build**: 1.84 m, wiry rather than bulky, wide shoulders, long limbs — a runner, not a soldier.
- **Outfit**: cream linen shirt (#d9cdb2) under a dark leather shoulder strap and belt (#4a3323),
  leather bracers on both forearms, sand-coloured trousers with leather boots. A rust-red scarf
  (#8c3a2a) at the throat, simulated as verlet cloth so it swings with movement.
- **Kit**: straight double-edged steel sword in the right hand (gold guard and pommel, dark grip),
  burning torch in the left. The torch is a real point light with shadow casting on high quality.
- **Hands**: relaxed, fingers gently curled around a handle — the rig has no finger bones, so this
  hand shape is the hand shape for the whole game.
- **Palette**: warm sand, cream, oxblood leather, gold metal. Everything sits against the tomb's
  ochre/turquoise so the hero reads clearly in silhouette.

## Swapping in the real character

1. Put the reference image in `input/hero.png`.
2. Adjust `skin`, `hair`, `linen`, `leather`, `gold` in the `new Rig({...})` call in
   `src/chars/hero.js`, and the face block (`skull`, `jaw`, eyes) if the head shape differs.
3. Proportions: `height` and `bulk` on the same call.
