# Slicing, PETG Settings, and `.3mf` Auditing

## Filament-vs-Process split

Switching a filament slot from PLA to PETG in OrcaSlicer (or Bambu Studio) changes only temperatures, max volumetric flow, and basic fan curves; **Process** settings (support style, Z-gaps, `support_critical_regions_only`, brims, overhang speeds) stay at the profile's original defaults.

- Start from the designer's **PETG `.3mf`** on MakerWorld whenever available.
- Otherwise select `0.20mm PETG Easy-Support @BBL P1S` (`~/Library/Application Support/OrcaSlicer/user/default/process/0.20mm PETG Easy-Support @BBL P1S.json`).

## PETG support recipes

PETG welds far harder to same-material supports than PLA and curls upward on hot overhangs.

- **Same-material PETG default — `Normal (Snug)`:** Straight vertical snug columns stay rigid where `tree_slim` necks down to a ~2.5 mm straw that flexes and melts into a fused blob, and peel cleanly where double-walled `tree_strong` at `0.24 mm` without `support_critical_regions_only` welds shut.
  - `support_type = "normal(auto)"`, `support_style = "snug"`
  - `support_top_z_distance = "0.28"` (0.27–0.28 mm), `support_bottom_z_distance = "0.26"`
  - `support_object_xy_distance = "0.45"`
  - `support_interface_pattern = "rectilinear"`, `support_interface_spacing = "0.5"`, `support_interface_top_layers = "2"`, `support_interface_bottom_layers = "2"` (for leaner support weight: `support_base_pattern_spacing = "4.5"`, `support_interface_bottom_layers = "1"`)
  - `support_speed = "100"`, `support_interface_speed = "60"`
  - When using tree supports on open undersides, enable `support_critical_regions_only = "1"` so supports touch overhang tips only.
- **Zero-effort peel (AMS multi-material):** When any PLA spool is loaded in the AMS, print the part in 100% PETG and assign PLA to **support interface layers only** at **`0.0 mm` Z-gap**. PLA and PETG do not bond, leaving sharp undersides and hand-peel removal.
- **Mixed-grade PETG feet:** Disable `flush_into_support` when mixing different PETG grades (e.g., PETG Matte into PETG Basic) on early layers; mixed-grade support feet lose Textured PEI grip and break loose mid-print.

## PETG overhangs, stringing, and knock prevention

- **Overhang step-over physics:** `step = layer_height / tan(angle_from_horizontal)`. On a 0.42 mm outer wall, a 27° overhang at 0.20 mm layers steps out `0.39 mm` (~7% overlap) and sags badly in PETG even when OrcaSlicer reports zero warnings. Fix with finer layer height (`0.12 mm` or adaptive layers), higher overhang fan, slower overhang speed, or local support.
- **Small overhanging features / multi-fork stringing:** Stock `Bambu PETG Basic` (`255 °C`, high flow, `50%` overhang fan) works on chunky parts but strings and curls on small forks. Tune to **`245 °C` nozzle**, **`8 mm³/s` max volumetric flow**, **`90%` overhang fan**, and slow overhangs (`overhang_3_4_speed = 30`, `overhang_4_4_speed = 10`, `overhang_totally_speed = 10`).
- **Prevent nozzle knocks:** Use **`sparse_infill_pattern = "gyroid"`** (non-crossing), **`reduce_crossing_wall = "1"`**, and **Z-hop (`0.4–0.6 mm`)**. Add a `4–5 mm` outer brim (`brim_object_gap = 0.15`) on tall or narrow PETG parts.
- **Moisture:** Persistent fine stringing after tuning temperature, retraction (`0.8 mm` with wipe), and cooling points to wet PETG (absorbs moisture even inside an AMS at ~33% RH).

## `.3mf` JSON edit traps

- **`different_settings_to_system`:** In `Metadata/project_settings.config`, append every overridden key to the semicolon-delimited `different_settings_to_system` array; omitted keys silently revert to system defaults when opened in OrcaSlicer GUI.
- **`flush_volumes_matrix` direction:** Confirm the high flush (`350–623 mm³`) sits on the actual **dark → light** swap (e.g., Black → Beige or Lime Green), not the unused reverse direction.
- **Thin text and inlays:** Set `wall_generator = "arachne"` and slower first layers (`initial_layer_speed = 25`, `initial_layer_infill_speed = 35`) for small lettering or split pegs; `classic` splits narrow strokes into disconnected islands.

## Pre-print G-code audit

Run `OrcaSlicer --strict --slice 0` and verify inside the generated `plate_1.gcode`:

1. **Bed bounds:** Extruded XY coordinates clear the front load line (`Y = 1.0–1.5 mm`, accounting for extruder offset) by `>= 6–8 mm` and stay inside `256 × 256 mm` margins.
2. **By-object toolchange:** Trace `M620`/`T` blocks — confirm the nozzle lifts above `Z_max` of finished object 1 (e.g., `Z_max + 3 mm`) before crossing its XY footprint, stays elevated through purge/wipe, and descends clear of it.
3. **First layer and joint gaps:** Confirm small letters/pegs slice as continuous strokes with sufficient contact area, and articulated joints retain `>= 0.38 mm` same-layer extrusion-edge gap with retraction + Z-hop on cross-shell travels.
4. **Filament order:** Record logical slot order so physical AMS tray mapping can be verified in the Send dialog.
