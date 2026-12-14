# Troubleshooting

## Cloud send fails

`print_job: failed, result = -26` means `BAMBU_NETWORK_SIGNED_ERROR`. Live telemetry can still work.

Match the failed send's timestamp in OrcaSlicer's debug logs and, for the open Bambu network plugin, `obn.log`. Verify which plugin loaded and check compatibility with the running slicer and printer firmware. Confirm the previous job was rejected before retrying.

## Silent stop

In OrcaSlicer's `log/debug_*.log.*`, look for `RUNNING` followed by lost progress, cleared heater targets and a return to `IDLE` without a finish event. Check `print_error` and `hms` around the interruption.

This is consistent with a motion-controller (MC) reset. Correlate printer history, power events and microSD activity before attributing it to Timelapse.

Match the last confirmed deposited paths to the original G-code. Check which objects finished; a reported layer can be incomplete. Prefer the printer's own recovery when available and the parts remain registered.

## Bare-spot recovery

Consider a custom resume only with the original toolpath, a known restart point, a still-warm bed and firmly bonded, unmoved parts.

- Prove the full head and gantry clear every part, support and tower through homing, a Z touch on exposed plate, priming, travel and descent. Include moves the firmware adds.
- Verify coordinates, bed compensation, active filament, extrusion mode and thermal state against the original job at the restart point. Inspect the recovery toolpath before handoff.
- If any condition is uncertain, recommend reprinting only the unfinished objects. Otherwise use the parent's Send gate with Jose watching the touch and first resumed pass, ready to stop.

## Print defects

- **Sagging or welded supports:** Find the first bad layer. Compare the failing surface with the preview for unsupported edges, fused interfaces or trapped supports.
- **Spaghetti or a knocked part:** Trace back to the first lost contact, failed support or travel collision. Check whether purge material weakened support feet.
- **Stringing:** Compare travel paths and material condition. A dry-spool comparison can isolate moisture.
- **Dark specks:** Check the actual color transition, then inspect the nozzle exterior and rear wiper.

## Nozzle cleaning

Have Jose follow [Bambu's P1 maintenance guide](https://wiki.bambulab.com/en/p1/maintenance/p1p-maintenance) for the nozzle and wiper. Protect heater and sensor wires. After reassembly, confirm steady, clean extrusion. Persistent under-extrusion calls for the guide's internal clog procedure.
