# Design and Modeling for FDM (P1S 0.4 mm Nozzle)

Load `baku` for Blender mechanics. Apply these printability rules when building and validating custom parts.

## Orientation and load paths

- **Bend and flex in XY:** Orient cantilever brackets, desk clamps, and flexing snap-clips flat on their side so continuous perimeter loops follow the load path. Turning a flexing C-clip 90° puts layer lines across the flexing arm and snaps it in use.
- **Print threads upright:** When a bracket prints flat on its side and needs a printed screw or threaded bore, separate the threaded insert into a removable part so its threads print upright cleanly.
- **Bed-face edges:** Use a 45° chamfer (or steep transition) on `Z = 0` edges; a full round fillet tangent to the bed creates an unprintable low-angle overhang on the first layers.
- **First-layer contact:** Keep solid flat `Z = 0` contact on small parts. Orienting snap-fit pieces split-peg-down leaves tiny isolated pads (e.g., two ~4 mm² pads separate for 40 layers) that knock loose easily — reorient or add support/brim whenever pad area is marginal.

## Clearances and tolerances (0.4 mm nozzle, 0.20 mm layers)

- **Print-in-place articulated joints:** Hold `>= 0.40 mm` minimum shell-to-shell clearance on the bed (aim 0.43–0.46 mm at 100% scale so scaling down to ~91% still holds ~0.39–0.40 mm). Verify both mesh clearance and sliced same-layer extrusion-edge gap.
- **Snap-fit pegs:** Check the **full insertion sweep**, not only the seated pose — deflected peg shoulders can still catch socket walls mid-insertion. Round the split root to reduce stress cracks.
- **Recessed inlays and engravings:** Recess text into the `Z = 0` underside so the host body stays flat on the bed. Size glue-in letter inlays with `~0.17 mm` radial edge clearance and `>= 0.60 mm` thickness (3 layers at 0.20 mm), and verify connected strokes under `wall_generator = arachne`.
- **Padded/cushioned slots:** Account for real protrusions on the mating object (e.g., laptop rubber feet sitting 1.5–2 mm proud near corners) and compressible foam thickness. Target `~0.7–0.9 mm/side` net clearance after foam to prevent lean, and add a lead-in chamfer at the slot mouth.
- **Fit coupon:** Include a small 3–6 g test coupon (matching socket, slot, or thread geometry) whenever physical fit depends on snap-fits, threads, or foam padding.

## Verification gate before delivery

Run checks in a temp folder under `/private/var/folders/00/kg4g6rwj56df8m493xpgm7s00000gn/T/opencode` before saving final deliverables:

1. **Mesh topology:** Every exported STL is watertight (0 boundary, 0 non-manifold, 0 inconsistent windings), positive volume, exact expected disconnected-shell count, flat `Z = 0` contact, and fits within `256 × 256 mm` with `>= 8 mm` margin.
2. **Mechanical review:** For load-bearing, clamping, or multi-part assemblies, run a read-only mechanical sanity check (moments, clamp slip/rotation, thread shear, protrusions, slot clearance).
3. **Motion / insertion:** For articulated or snap-fit parts, verify zero collisions across full joint travel or insertion sweep.
4. **Strict slice:** Run `OrcaSlicer --strict` on every STL/3MF and confirm zero warnings, intended support state, and intact thin walls/letters.
5. **Reopen `.blend`:** Reopen the saved `.blend` headlessly to confirm save integrity, and inspect renders (hero, detail close-up, assembly/exploded view, and side-by-side comparison on revisions).

## Deliverables

Save under `~/Documents/<Project>/` (place revisions in `V2/`, `V3/`, `V4/` so earlier versions stay intact):

- Editable `.blend` with separate display/posed and print-layout scenes sharing the same meshes.
- Individual binary STLs in print orientation plus the **fit coupon** STL when applicable.
- Ready-to-slice `.3mf` configured for Bambu Lab P1S (0.4 mm nozzle, Textured PEI Plate).
- Preview renders (plus assembly/fit diagram for multi-part prints).
