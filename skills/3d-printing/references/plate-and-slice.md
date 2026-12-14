# Plate checks

## Source and arrange

- **Filament vs Process:** Prefer a MakerWorld project for the intended material. Changing a Filament slot can leave the original Process and object overrides in effect. Check both against the actual material, nozzle and plate.
- **Footprint:** The nominal P1S bed is 256 × 256 mm. Use the active printer profile for exclusions and height. Preserve mating scale and assignments when combining models. Include supports, brims and the prime tower in the footprint.
- **By object:** Group objects by color to reduce swaps. Check the proposed order against the current toolhead, rod and lid clearances. Recheck order after auto-arrange. If clearance fails, split plates or print by layer while preserving scale.

## Project edits

For direct edits to inherited presets in `Metadata/project_settings.config`, record each changed key in the owning `different_settings_to_system` entry.

The array holds semicolon-delimited key lists in order: Process, each Filament slot, then Printer. Preserve other keys and empty positions. Unlisted changes can revert on load.

Reopen the saved project in OrcaSlicer and compare effective values, placement and assignments with the intended edits.

## Slice gate

Run a strict OrcaSlicer slice of every requested plate into fresh output. Require a successful exit and matching G-code for each. Inspect the preview and generated paths:

- **Contact:** Trace the front nozzle-load line in start G-code. Check that all first-layer footprints clear it and the excluded zones. Look for isolated pads, broken lettering and fragile support feet.
- **Geometry:** Check overlap on shallow overhangs, support access and removal, thin features and gaps between actual extrusion edges at moving joints.
- **Tool changes:** Trace the real filament order, purge direction and wipe route. Check dark-to-light transitions in `flush_volumes_matrix` in the direction used. For sequential prints, verify the entire head and gantry clear finished objects through travel, tool changes and descent.

Return the plate identifier, output path, used filament order and evidence for applicable checks. Resolve hazards before marking the plate ready. If support release or adhesion remains uncertain, propose a representative trial before the batch.
