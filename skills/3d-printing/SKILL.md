---
name: 3d-printing
description: 3D printing workflow for Jose's Bambu Lab P1S with AMS and OrcaSlicer. Use when designing printable parts, sourcing or combining models onto a plate, tuning or auditing .3mf slices, sending prints to the P1S, or diagnosing print failures, mid-print resumes, and cloud-send or nozzle issues.
---

# 3D Printing (Bambu Lab P1S)

## Machine and toolchain

- **Printer:** Bambu Lab P1S (`01P00C682300911`), **0.4 mm nozzle**, **Textured PEI Plate**, **256 × 256 mm** build volume, **AMS**. Physical AMS trays change over time; verify live trays before sending (logical filament slots in a `.3mf` do not bind physical AMS slots).
- **Slicer:** OrcaSlicer (`/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer`). Cloud printing runs through `persano/bamboo-network-plugin` (`~/Library/Application Support/OrcaSlicer/obn.conf`, log `obn.log`).
- **Saved PETG preset:** `0.20mm PETG Easy-Support @BBL P1S` in `~/Library/Application Support/OrcaSlicer/user/default/process/`.
- **Modeling:** Load `baku` for Blender 5.3 modeling and renders. Python with `numpy` lives at `/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13` for mesh and G-code checks.
- **OrcaSlicer GUI:** Load `cua` for OrcaSlicer desktop actions. Operate inside one target window and leave unrelated open OrcaSlicer windows untouched (headless `agent-desktop` blocks macOS dialogs and spawns duplicate windows).

## Workflow

Enter at the stage matching the request and clear every gate before moving on.

### 1. Design (custom parts)

Load `baku` and read [references/design-and-modeling.md](references/design-and-modeling.md) for FDM orientation, tolerances, fit coupons, and delivery checks.

- **Done when:** every exported STL is watertight and outward-wound on `Z = 0`, clearances and motion/insertion paths pass digital checks, a **strict slice** exits 0, the saved `.blend` reopens cleanly, and deliverables (`.blend`, STLs, fit coupon when applicable, `.3mf`, renders) are saved under `~/Documents/<Project>/`.

### 2. Source and plate

- On MakerWorld, download the **material-matching `.3mf` profile** (e.g., PETG over PLA) so Process settings match the filament (**Filament-vs-Process split**).
- Clear the P1S front nozzle load line (`X = 18–240 mm`, `Y = 1.0–1.5 mm`): keep parts at **`Y >= 8 mm`** and **`>= 6–8 mm`** inside all bed edges (`X, Y <= 248 mm`).
- Minimize multi-color swaps with **`print_sequence = "by object"`** (print all parts of color 1 first, then 1 swap): requires **`>= 68 mm`** hull separation and earlier objects under **`34 mm`** rod clearance. When 100% scale cannot satisfy both safe margins and 68 mm clearance, offer two plates, `by layer`, or uniform scaling of the coupled set, and remind Jose to keep manual placement (Auto-Arrange splits `by object` plates).
- When editing `.3mf` configs programmatically, read [references/slicing-and-petg.md](references/slicing-and-petg.md) so overrides persist in OrcaSlicer GUI.
- **Done when:** plate margins, color assignments, and persisted settings are verified in the saved `.3mf`.

### 3. Slice and audit

Read [references/slicing-and-petg.md](references/slicing-and-petg.md) whenever slicing PETG, tuning supports, editing `.3mf` JSON, or auditing a multi-color, `by object`, or long (`> 2 h`) print.

- Run a standalone **strict slice** before loading or sending:
  `/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer --strict --slice 0 --outputdir <tmp> <file.3mf>`
- For uncertain PETG supports or overhangs on a multi-part plate, print a **1-part trial** (~20–35 min, ~6 g) before queuing the full batch.
- **Done when:** `--strict` exits 0, the G-code audit passes with zero unresolved overhang, adhesion, purge, or toolchange hazards, and the plate preview is visually confirmed.

### 4. Send to P1S

Drive OrcaSlicer via `cua` in the single target window.

1. Open or focus the target `.3mf`, confirm it is sliced, and click **Print plate**.
2. Screenshot the **Send print job** dialog and verify every item before clicking **Send**:
   - **Printer:** Bambu Lab P1S.
   - **AMS mapping:** every logical slot mapped to the intended physical AMS tray (`A1`–`A4`).
   - **Auto Bed Leveling:** **ON** (turn OFF only for a **bare-spot resume**).
   - **Timelapse:** **OFF** by default; enable only when Jose explicitly asks (stock SD timelapse writes trigger mid-print MC board resets).
3. Click **Send** and verify the P1S reports active download/printing (`print_error: 0`, `hms: []`) via the Device tab or OrcaSlicer debug telemetry.
- **Done when:** pre-send dialog screenshot is verified and the P1S is actively downloading or running the job with zero errors.

### 5. Diagnose, recover, and maintain

Read [references/troubleshooting.md](references/troubleshooting.md) when a print strings, sags, fuses supports, cancels silently mid-print, fails to send over cloud (`-26`), needs a **bare-spot resume**, or needs P1S nozzle cleaning.
