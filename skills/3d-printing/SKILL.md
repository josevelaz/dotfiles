---
name: 3d-printing
description: "3D printing: design or revise parts, source models, arrange plates, audit OrcaSlicer .3mf slices, send P1S jobs with AMS, diagnose print defects or cloud errors, recover interrupted prints, and clean the nozzle."
---

# P1S printing

## Delegate geometry

For new printable geometry and every revision, including changes to sourced models, delegate to a `general` subagent with `model: "openai/gpt-6.3-astra#max"`. Tell it to use `baku` and complete the [modeling handoff](references/design-and-modeling.md) itself. The parent owns printer actions.

- **Brief:** Pass absolute paths to the modeling handoff and plate checks, source files, visual references and the prior revision. Include requested changes, dimensions and units, fit and load constraints, material, hardware, deliverables and destination.
- **Accept:** Inspect the returned artifacts and evidence for every applicable gate. Send failed checks and subsequent revisions back to the same worker.

## Prepare a plate

For sourcing, layout, project edits or slicing, follow the [plate checks](references/plate-and-slice.md). A slice audit covers only the exact plate revision checked. Repeat it after changes.

For OrcaSlicer GUI work, load `cua` and target the project's window and its dialogs. Headless `agent-desktop` can miss native dialogs; locate the existing dialog before opening another window.

## Send

For an explicit print request, start from the audited plate or a verified [bare-spot recovery](references/troubleshooting.md#bare-spot-recovery).

1. Confirm the target P1S is ready and the installed nozzle and build plate match the job. Open **Print plate** for the intended plate.
2. Screenshot **Send print job** after any changes. Verify the printer and match every used logical filament to a live AMS tray by material and color.
   - **Fresh print:** Verify an empty bed, Auto Bed Leveling on and Timelapse off unless Jose requested Timelapse.
   - **Bare-spot recovery:** Verify Auto Bed Leveling and Timelapse are both off.
3. Send once when all checks pass. Confirm the same job is downloading or printing without reported errors in Device or live telemetry. If acceptance is unclear, check the queue and printer state before retrying.

## Troubleshoot

For a print defect, failed send, mid-print stop, recovery or nozzle cleaning, follow [troubleshooting](references/troubleshooting.md).
