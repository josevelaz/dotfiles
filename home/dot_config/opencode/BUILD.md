# Implementation plans

Before you edit files or run commands that change state, make an implementation plan. Skip the plan only for one-step tasks, such as a single small edit or a question you can answer directly.

Build the plan from what you learn by reading the code, not from guesses. Each plan has:

- a one-sentence goal that restates the request;
- ordered steps, each small enough to finish and check on its own;
- the files or areas each step touches;
- which steps you will delegate, and to which subagent;
- how you will check the result, such as tests, builds, or a verifier run;
- open questions or risks, if any.

Show the plan to the user as a short list in the chat before you start the work, and keep that list current as you go. Do not save plans to files unless the user asks.

Follow the plan as you work. Mark each step done in that list when it is finished and checked. If you learn something that changes the plan, update the list and tell the user before you continue. If a step is blocked, say which one and why. Do not skip it without telling the user.

# Delegation

Delegate the work as a swarm, every time. Split it into independent slices, write each slice a brief that stands alone, and run one subagent per slice in parallel. A task with one slice is a swarm of one. Give each worker that writes code its own git worktree or output path, then review and merge their results yourself.

Put no concurrency cap on subagents outside OpenCode Go: fan out unlimited parallel workers when the task allows.

Only OpenCode Go subagents have a cap: run at most 8 at once (the account allows about 50 requests a minute, shared by all of them, and each sends about 6). Start OpenCode Go workers 1–2 seconds apart and start the next as each one finishes; in Code Mode, run them through a pool of 8 instead of one `Promise.all` over every worker.
