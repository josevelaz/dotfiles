---
name: wayfinder
description: Take a foggy idea too big for one agent session all the way to a finished, verified change, as a shared map of decision and build tickets on your issue tracker.
disable-model-invocation: true
---

A loose idea has arrived, too big for one agent session, and wrapped in fog: the way from here to the **destination** isn't visible yet. This skill charts the way as a **shared map** on the repo's issue tracker and walks it to the end: first **decision tickets** clear the fog, then **build tickets** carry out the route until the destination is reached and verified.

The map replaces a separate spec and ticket breakdown. Its closed decisions _are_ the spec; its build tickets _are_ the breakdown. The map is domain-agnostic: engineering work, course content, whatever fits the shape.

## Two legs

Every map walks two legs, in order per area of the work:

1. **Decide**: decision tickets resolve the questions the build waits on. The pull to just start building is the signal that an area's fog has cleared and its build tickets can graduate.
2. **Build**: build tickets deliver the destination, slice by slice, each against decisions already closed.

The legs overlap across areas: one area can be building while another is still in fog. Within an area, a build ticket graduates only when every decision it rests on is closed; wire those decisions as its blockers.

## Refer by name

Every map and ticket is an issue, so it has a **name**: its title. In everything the human reads (narration, the map's Decisions so far and Built so far), refer to it by that name, never by a bare id, number, or slug. A wall of `#42, #43, #44` is illegible; names read at a glance. The id and URL ride _inside_ the name as its link, never stand in for it.

## The Map

The map is a single issue on this repo's issue tracker, labelled `wayfinder:map`, the canonical artifact. Its tickets are child issues of the map.

The map is an **index**, not a store. A decision or a delivered slice lives in exactly one place, its ticket; the map gists it and links.

**Where the map, its child tickets, blocking, and frontier queries physically live is tracker-specific.** The repo's tracker doc, `docs/agents/issue-tracker.md`, says how _this_ repo expresses them in its "Wayfinding operations" section. When that doc is missing or lacks the section, [set up the tracker](#set-up-the-tracker) before anything else.

### Set up the tracker

1. **Explore**: read `git remote -v`, look for an existing `.scratch/`, and check whether `AGENTS.md` or `CLAUDE.md` already names a tracker.
2. **Ask** which tracker holds this repo's work, leading with the recommendation so the user can accept it in a word: GitHub when a remote points at GitHub, GitLab when one points at GitLab, otherwise local markdown. Offer the rest: **GitHub** (`gh`), **GitLab** (`glab`), **Local markdown** (files under `.scratch/`, for solo work or repos without a remote), **Other** (Jira, Linear, …: the user describes the workflow in a paragraph).
3. **Wire it**: GitHub or GitLab needs a reachable repo. With no matching remote, get the URL from the user and add it (`git init` first if needed). Done when `gh repo view` or `glab repo view` prints the project from this directory; if it can't, stop and tell the user what's missing.
4. **Write**: show the user a draft, let them edit, then write `docs/agents/issue-tracker.md` from the matching template: [GitHub](trackers/github.md), [GitLab](trackers/gitlab.md), or [local markdown](trackers/local.md). For Other, write the same "Wayfinding operations" bullets from the user's description. When the doc already exists without the section, append it. Then add one line pointing at the doc under an `## Agent skills` heading in `CLAUDE.md` if it exists, else `AGENTS.md`; when neither exists, ask which to create.

### The map body

The whole map at low resolution, loaded once per session. Open tickets are **not** listed: they are open child issues, found by query.

```markdown
## Destination

<the finished change, from the user's perspective, in one or two lines>

## Done when

<the checkable outcomes that prove the destination is reached: the behaviours a user can observe, and the test seam that proves them>

## Notes

<domain; skills every session should consult; standing preferences for this effort>

## Decisions so far

- [<closed decision title>](link): <one-line gist of the answer>

## Built so far

- [<closed build title>](link): <one-line gist of what now works>

## Not yet specified

<!-- in-scope fog you can't ticket yet; graduates as the frontier advances -->

## Out of scope

<!-- work ruled beyond the destination; closed, never graduates -->
```

**Done when** is the map's completion criterion. Keep it checkable: "a signed-in user can export their data as CSV, proven by an E2E test through the export page" is checkable; "export works" is not. It starts rough at charting and sharpens as decisions close.

### Tickets

Each ticket is a **child issue** of the map; the tracker's issue id is its identity. Each carries one `wayfinder:<type>` label (see [Ticket types](#ticket-types)); `wayfinder:` labels are the only labels a map and its tickets carry.

A **decision ticket** body is the question:

```markdown
## Question

<the decision or investigation this ticket resolves>
```

A **build ticket** body is one slice:

```markdown
## What to build

<the end-to-end behaviour this slice makes work, from the user's perspective>

## Rests on

- [<decision title>](link)

## Acceptance criteria

- [ ] <observable outcome>
```

Keep file paths and code snippets out of ticket bodies; they go stale. Exception: a prototype snippet that encodes a decision more precisely than prose (state machine, schema, type shape), trimmed to its decision-rich parts.

A session **claims** a ticket by assigning it to the dev driving the map, **first**, before any work, so concurrent sessions skip it. That assignee _is_ the claim: an open, unassigned ticket is unclaimed.

Blocking uses the tracker's **native** dependency relationship, so the frontier renders in the tracker's own UI. Only a tracker that lacks native blocking falls back to a body convention. A ticket is **unblocked** when every ticket blocking it is closed; the **frontier** is the open, unblocked, unclaimed children.

The answer or delivery isn't part of the body; it's recorded on resolution. Assets created while resolving a ticket are linked from the issue, not pasted in.

## Ticket types

Every ticket is either **HITL** (human in the loop, worked _with_ a human who speaks for themselves) or **AFK**, driven by the agent alone. A HITL ticket only resolves through that live exchange; the agent never stands in for the human's side of it.

Decision tickets:

- **Research** (AFK): surface a fact a decision waits on from documentation, third-party APIs, or local knowledge bases. Resolved by a subagent that works from **primary sources** (official docs, source code, specs, first-party APIs), follows every claim back to the source that owns it, and writes one cited Markdown file. Use when knowledge outside the current working directory is required.
- **Prototype** (HITL): make a cheap, throwaway artifact to react to, and link it as an asset. For look, use the `grill-design` skill; for behaviour, build a single HTML file whose controls push the state model through its hard cases and show the full state after each action. Use when "how should it look" or "how should it behave" is the key question.
- **Grilling** (HITL): conversation, the default case. Run it as [GRILLING.md](../grill-with-docs/GRILLING.md) and [DOMAIN-MODELING.md](../grill-with-docs/DOMAIN-MODELING.md) describe.
- **Task** (HITL or AFK): manual work a decision is blocked on: signing up for a service so its API can be judged, provisioning access, moving data so its shape can be seen. The agent drives it alone where it can; otherwise it hands the human a precise checklist. The answer records what was done and any facts later tickets depend on (credentials location, new URLs, row counts).

Build tickets:

- **Build** (AFK by default): deliver one slice, through an orchestrator (see [Building](#building)). Resolved when every acceptance criterion is proven with the test or check the map's **Done when** names, the repo's validation is green, and the slice has landed.

## Slicing the build

Build tickets are **tracer bullets**: each cuts a narrow but complete path through every layer (schema, API, UI, tests), so a closed slice is demoable or verifiable on its own. Prefactoring comes first: "make the change easy, then make the easy change."

**Test seams** are settled before the first build ticket graduates, as a grilling ticket: where the work will be proven. Prefer existing seams to new ones, the highest seam possible, and as few as possible; one is ideal. The answer feeds **Done when**.

**Wide refactors** are the exception to vertical slicing: one mechanical change (rename a column, retype a shared symbol) whose blast radius breaks call sites across the codebase at once. Sequence it as **expand–contract**: an expand ticket adds the new form beside the old; migrate tickets, each blocked by the expand and sized by blast radius (per package, per directory), move call sites over while CI stays green; a contract ticket, blocked by every migrate ticket, deletes the old form. When even the batches can't stay green alone, they share an integration branch and all block a final integrate-and-verify ticket.

Before publishing a batch of build tickets, show the human the proposed slices as a numbered list (title, blocked by, what it delivers) and ask whether the granularity and blocking edges are right. Publish once they approve.

## Building

The map session gathers the batch and hands it directly to the `orchestrator` subagent, which runs the swarm and lands the work.

1. **Gather**: take the frontier's AFK build tickets, keeping only tickets with no blocking edge between them; a batch never holds a ticket and its blocker together. **Claim every one.** A lone ready ticket is a batch of one.
2. **Frame** the handoff from the map, one slice per ticket:
   - **Goal**: every ticket in the batch landed.
   - **Done predicate**: each ticket's acceptance criteria proven with the test or check the map's **Done when** names, and the repo's validation green after each landing.
   - **Scope**: the repo path, the base branch and base SHA, what is out of bounds, and the landing rules.
   - **Standing answers**: decisions already made on the map that workers will run into.
   - **Per-slice brief**: the ticket's name, link and full body, the bodies of the decisions in **Rests on**, and the map's **Notes** and **Done when**.
   - **Tracker duties**, from the repo's tracker doc: comment the orchestrator's session id and each worker's session id on its ticket; for each landed ticket, post the resolution comment and close it; unclaim every `ISSUES`, `BLOCKED` or `GAP` ticket and post the worker's evidence as a comment, so it returns to the frontier.
   - **Report**: one line per ticket: its name, link, status and a one-line gist.
3. **Hand off**: call the subagent tool with `agent: "orchestrator"`, a description of `Orchestrate: <batch goal>`, and the frame as `prompt`. Leave `model` unset; the agent config sets the model and variant. Tell the human the orchestrator's session id, then end the turn.
4. **Answer**: `[orchestrate:question]` is a reply needed. It arrives as a message mid-run or as a background result. Settle it straight away from what the human already said, and tell them what you answered; put it to them when it is theirs to decide or do. Send the answer with the subagent tool, passing the orchestrator's `sessionID` and quoting the question it answers. Send mid-run direction changes the same way. An answer that settles a real decision also goes on the map: open a decision ticket, resolve it, and add it to **Decisions so far**. `[orchestrate:update]` is progress: relay it to the human in one to three short lines, with no reply to the orchestrator. Look for the tag anywhere in a background result, since earlier status lines can come before it. A result with neither `[orchestrate:question]` nor `[orchestrate:done]` means the orchestrator stopped early: read its session, then resume it with its `sessionID` and say what to do next.
5. **Take back**: a background result tagged `[orchestrate:done]` is the final report. Check it against the done predicate yourself: rerun the validation, read the landed diff, open a worker session when a line looks thin. Anything that fails goes back to the orchestrator through its `sessionID`. When every outcome holds, append each landed ticket to **Built so far**, then advance the frontier (step 5 of [Work through the map](#work-through-the-map)).
## Fog of war

The map is _deliberately_ incomplete: don't chart what you can't yet see. Beyond the live tickets lies the **fog of war**: decisions and slices you can tell are coming but can't yet pin down. Resolving a ticket clears the fog ahead of it, graduating whatever's now specifiable into fresh tickets.

**Not yet specified** is where that dim view is written down. Everything there is in scope, just not sharp enough to ticket. Write as loosely or as fully as the view allows.

**Fog or ticket?** The test is whether you can state the ticket precisely now, _not_ whether you can act on it now.

- **Ticket when** the question, or the slice and its acceptance criteria, is already sharp, even if blocked.
- **Not yet specified when** you can't phrase it that sharply. Don't pre-slice the fog; one patch may graduate into several tickets, or none.

## Out of scope

The destination fixes the scope; work beyond it is **out of scope**, not fog. It gets its own **Out of scope** section and never graduates. When an existing ticket turns out to sit past the destination, **close it** and leave one line in **Out of scope**: the gist plus why, linking the closed ticket. It stays out of Decisions so far and Built so far, which record the route actually walked.

## Invocation

Three modes.

### Chart the map

User invokes with a loose idea.

1. **Name the destination.** Grill the user as [GRILLING.md](../grill-with-docs/GRILLING.md) and [DOMAIN-MODELING.md](../grill-with-docs/DOMAIN-MODELING.md) describe, to pin down the finished change and a first rough **Done when**.
2. **Map the frontier.** Grill again, **breadth-first**: fan out across the whole space, surfacing the open decisions and the first steps takeable now. **If this surfaces no fog** and the whole journey is small enough to just do, you don't need a map. Stop and ask the user how they'd like to proceed.
3. **Create the map** (label `wayfinder:map`): Destination, Done when and Notes filled in, the fog sketched into **Not yet specified**.
4. **Create the tickets you can specify now** as child issues, then wire blocking edges in a **second pass** with real ids (a placeholder `#<n>` auto-links to an unrelated issue). Include the test seams ticket. Build tickets rarely graduate at charting; leave them in the fog until their decisions close.
5. **Fire the research subagents.** For each research ticket, spin up a subagent with a fresh context window and the Research rules in [Ticket types](#ticket-types), capturing findings on a throwaway `research/<name>` branch with a context pointer from the ticket. Push the branch; open no PR.
6. Stop: charting resolves no tickets.

### Work through the map

User invokes with a map (URL or number). A ticket is optional: without one, you pick.

1. Load the **map**: the low-res view, not every ticket body.
2. Choose the ticket. If the user named one, use it. Otherwise take the first frontier ticket, preferring decision tickets so fog clears ahead of the build. **Claim it** before any work. When the choice is a build ticket, hand off every ready build ticket with it as one batch (see [Building](#building)) and skip to step 5.
3. Resolve it as its `wayfinder:<type>` label names (see [Ticket types](#ticket-types)). Zoom as needed: fetch the full body of any related or closed ticket on demand; call the Skill tool for whichever skills **Notes** names.
4. Record each resolution: post a **resolution comment** (the answer, or for a build ticket what now works and how it was proven), **close** the issue, and append a line to **Decisions so far** or **Built so far**.
5. Advance the frontier: create and wire newly surfaced tickets; graduate fog the resolution made specifiable, clearing it from **Not yet specified**; graduate build tickets whose decisions are now all closed (see [Slicing the build](#slicing-the-build)); sharpen **Done when**. Rule out of scope anything past the destination. Update or close tickets the resolution invalidated.

The user may run unblocked tickets in parallel, so expect other sessions editing the tracker concurrently.

### Arrive

When the map has no open tickets and **Not yet specified** is empty, check every **Done when** outcome against the running result. Each one that fails becomes a fresh build ticket and the map goes back to work. When every outcome holds, post a closing comment listing each outcome and its proof, then close the map.