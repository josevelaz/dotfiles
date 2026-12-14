# Troubleshooting, Recovery, and P1S Maintenance

## Logs and live telemetry

- **OrcaSlicer & P1S MQTT telemetry:** `~/Library/Application Support/OrcaSlicer/log/debug_*.log.*` (`gcode_state`, `layer_num`, `mc_percent`, `print_error`, `hms`, `ams_count`, `k`, temps).
- **Cloud network plugin:** `~/Library/Application Support/OrcaSlicer/obn.log` and `~/Library/Application Support/OrcaSlicer/obn.conf`.

## Cloud print send failure (`result = -26`)

- **Symptom:** Printer appears online with live AMS/temp data, yet cloud sends fail in ~110 ms with `print_job: failed, result = -26` (`BAMBU_NETWORK_SIGNED_ERROR`).
- **Cause:** P1S firmware `01.10.00.00` requires signed cloud commands; Bambu's stock `libbambu_networking_02.08.04.dylib` rejects OrcaSlicer's app signature.
- **Fix:** Verify `persano/bamboo-network-plugin` dylibs are active in `~/Library/Application Support/OrcaSlicer/plugins/` (stock `.bak` kept alongside) and `~/Library/Application Support/OrcaSlicer/orca_plugins/open_bambu_networking/`, with `obn.conf` set to `block_cloud = 0`, `client_name = BambuStudio`, `mytask_pop = auto`. Quit and reopen OrcaSlicer after plugin changes and inspect `obn.log` on failure.

## Silent mid-print cancel (MC board reboot)

- **Log signature (`debug_*.log.*`):** `ams_count: 0`, then ~2–3 s later target temps drop to `0 °C`, `layer_num`/`mc_percent`/`k` reset to `0`, real thermistors dip briefly as the filter restarts, and the P1S reconnects as `gcode_state: IDLE`, `print_error: 0`, `hms: []`.
- **Primary cause (P1S `01.10.00.00`):** Stock or nearly full microSD card stalling while writing **Timelapse** frames, triggering an MC watchdog reset (secondary: brief 24 V power dip or loose AMS 4-pin/6-pin cable).
- **Prevention:** Keep **Timelapse OFF** by default, and swap the stock microSD for a name-brand card (Samsung/SanDisk) formatted in the P1S menu.
- **Check finished parts first:** Compare failed layer height `Z` against each object's height — shorter parts on the plate may already be 100% done.

## Bare-spot resume (safe mid-print G-code recovery)

Use only while the bed is still warm and parts remain bonded to the Textured PEI plate (cooled PETG releases and shifts).

1. **Find resume layer:** Read the last completed `layer_num` and `Z` from `debug_*.log.*` and match it in the original sliced G-code.
2. **Pick a bare Z-tap spot:** Choose a bare PEI coordinate `(X, Y)` at least **`50 mm` clear** of every part, support, and prime tower on all sides (center `G28 Z` at `128, 128` crashes the toolhead shroud into parts).
3. **Splice G-code at the resume layer:** Keep only the resume layer onward and replace start G-code to:
   - Drop the bed 30 mm first for guaranteed clearance.
   - Home X/Y only (`G28 X`).
   - Hold nozzle at `140 °C` (ooze-free) while reheating bed to target (`70 °C` PETG).
   - Move to the bare spot `(X, Y)`, tap Z (`G28 Z P0 T300`), and immediately clear to `Z >= max_part_Z + 5 mm`.
   - Heat to printing temp, prime and wipe the active AMS filament over the rear chute at safe Z.
   - Restore Textured PEI offset (`G29.1 Z-0.04`), saved bed mesh (`G29.2 S1`), relative extrusion (`M83`), and the resume layer's fan speeds, then descend directly to the resume layer.
4. **Package and send:** Save as `.gcode.3mf` and send with **Auto Bed Leveling OFF** and **Timelapse OFF**. Have Jose watch the Z-tap and first resumed pass with Pause/Stop ready.

## Print defect quick triage

| Symptom | Likely cause | Fix |
|---|---|---|
| Rough/droopy angled wall only; rest of print clean | Steep unsupported overhang (e.g., ~27° at 0.20 mm = 0.39 mm step-over) | Lower layer height (`0.12 mm` / adaptive), raise overhang fan (`90%`), slow overhang (`10 mm/s`), or add local support |
| Spaghetti starting halfway up on supported parts | Skinny `tree_slim` snapped or mixed-grade PETG flushed into support feet | Use `Normal (Snug)`, disable `flush_into_support` across grades, add 4–5 mm outer brim, Gyroid + Z-hop |
| Supports welded solid to PETG part | PLA Z-gap (`0.20–0.24 mm`) or double-walled `tree_strong` without `support_critical_regions_only` | `Normal (Snug)` with `0.27–0.28 mm` top Z-gap and `0.45 mm` XY gap, or PLA interface at `0.0 mm` Z-gap |
| Melted blob fused under a tiny floating pin | `tree_slim` bottlenecked into a ~2.5 mm flexing straw in hot PETG | Replace with straight vertical `Normal (Snug)` column or PLA interface |
| Dark specks embedded in light PETG | Residual dark filament or burnt PETG on nozzle exterior | Clean nozzle exterior, purge at 250 °C, inspect rear wiper (below) |

## P1S external nozzle cleaning (dark specks)

1. Unload filament and remove the magnetic front toolhead cover while cold.
2. Heat nozzle to **`220 °C`**, then **power off and unplug** the P1S.
3. Gently remove burnt plastic from the hot nozzle exterior with fine tweezers or a small brass brush, staying clear of heater and thermistor wires.
4. Cool completely, reinstall cover, power on, load the light PETG, heat to **`250 °C`**, and extrude repeatedly until clear of dark specks.
5. Inspect the rear nozzle wiper above the poop chute for wear or stuck buildup. Skip a cold pull if extrusion is otherwise consistent.
