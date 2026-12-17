# Emblem vector library
The emblem editor stores each layer using the existing integer artwork ID,
color and transform properties. IDs below 300 keep their original renderer
so previously saved profiles and existing PNGs are not reinterpreted. IDs
300–335 are the canonical outlines and 400–435 are their filled equivalents.
Do not reassign IDs.

Each canonical symbol uses a single SVG silhouette with a 24-unit view box,
2-unit stroke, and round joins/caps. Filled variants paint the same silhouette
with an even-odd path so underlying layers remain visible through internal
details. Multi-layer emblems retain a bottom-to-top order and use the same
renderer in the editor and publication raster. Publication artwork excludes
the controls drawn around the selection.

Verification: all 36 pairs were rendered and visually inspected at large
toolbar and small profile sizes. A composited color check confirmed the two
ghost eyes display the lower shape rather than the emblem background.

## Editor behavior

- The profile editing flow keeps its existing draft boundary: **Use Emblem**
  applies the full design to the profile draft, and **Save Profile** publishes it.
  Cancel or Escape closes the emblem editor without applying draft edits.
- Preview guides, invisible touch targets and controls are editor-only and
  are excluded from the 160×160 public PNG. The private settings, photo
  restoration, and public avatar field still use the existing storage paths.
- Legacy symbols retain their original renderers. Original built-in icons
  that never had a filled version remain outline-only. The exact-geometry
  outline/filled guarantee is for the 36 canonical pairs. Existing named
  legacy pairs retain their historical look; nothing is migrated or silently
  substituted. A cached pre-V7.2 editor should refresh before editing a
  four-shape design.
- The shared picker retains all existing presets, adds pure black and white,
  and keeps the selected label and preview visible with the palette closed.
  Gestures do not write to Firebase.
- The editor control artwork uses [Lucide](https://lucide.dev/) under the
  accompanying [license](LICENSE-LUCIDE.txt).

## Release validation

Build and type check passed, startup-size gate passed (1,562,003 raw bytes),
453 app tests passed with 26 emulator-only tests skipped in that run, and
all 26 Firestore emulator tests passed separately. Signed-in Chromium
covered mobile and wide layouts in dark and light mode, a mouse drag,
resize and rotation, a two-finger scale-only gesture, layer ordering and
deletion, independent colors, cancellation, saving and reopening four
shapes, preserving the previous photo, and the once-per-version popup.
A separate signed-out browser displayed the published emblem image.
No physical devices, production account edits, or rule changes.

## Editor refinement compatibility

- A selected layer keeps manipulation priority even when an overlapping layer is
  above it. An empty-canvas tap deselects it.
- Custom ring thickness is optional; existing emblems without it keep their
  original rendering. When set, its 1–14% relative width is applied in the
  editor, the owner's avatar, and the existing public PNG projection.
- Confirming deletion clears the saved emblem from the profile draft, not the
  user's saved photo. The draft uses the active or saved photo, or the default
  ghost. Save Profile commits the draft; Cancel keeps the original profile.
- New library selections use the vendored Lucide 0.468.0 outline geometry,
  with IDs 500–535 / 600–635 for new variants and the original trophy pair in
  its existing position. Artwork IDs previously stored remain unchanged.
  Filled interiors use the same drawing elements and transparent luminance
  masks where marks would otherwise disappear. Stroke-only marks stay strokes.
- Move opens optional precision controls using the same live shape transform
  as direct gestures. Close collapses the panel without reverting edits; Reset
  changes only the selected shape’s position, scale and rotation.
