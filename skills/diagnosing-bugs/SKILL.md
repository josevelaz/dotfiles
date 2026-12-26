---
name: diagnosing-bugs
description: Diagnosis loop for hard bugs and slowdowns. Use when a bug is intermittent, a performance regression, or still unexplained after a first look, or when the user says "diagnose".
---

# Diagnosing bugs

Redact secrets in every command, output and captured artifact you show.

1. **Get a failing command.** Before changing code, get one command that fails with the exact symptom the user reported: a test, an HTTP or CLI call, a browser script or a replayed trace. Keep to that symptom: when you find another error nearby, check whether it happens in the same failing cases, and until it does, leave it as a separate bug to report. For an intermittent bug, repeat or stress the trigger until it fails often enough to compare runs. For a slowdown, the command is a measurement, and its baseline comes first. Done when you have run it and seen the reported symptom.
2. **Shrink the case.** Remove inputs, config, data and steps one at a time, rerunning after each. Done when removing anything that is left makes the failure disappear.
3. **Find the cause.** When the shrunk case does not show it, rank a few theories, each with a prediction that could prove it wrong, then show the user the list and carry on. Change one thing at a time, and tag temporary logs with a unique prefix such as `[DEBUG-a4f2]`. Done when a prediction that only the real cause explains has held.
4. **Fix it.** The global test rules decide whether to add a regression test. When one is called for, write it first and watch it fail, at a level that exercises the real failing path. If no such level exists, say so.
5. **Confirm and clean up.** Rerun the command from step 1 on the original, unshrunk case. Remove the tagged logs and throwaway code, and state the cause in the commit message. Done when the original case passes and a search for the debug prefix finds nothing.

When you cannot reproduce the bug, stop before theorising. Say what you tried and ask for what is missing: access to where it happens, a redacted artifact such as a log or HAR file, or permission to add temporary logging in production.
