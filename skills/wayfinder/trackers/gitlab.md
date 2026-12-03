# Issue tracker: GitLab

Issues for this repo live in its GitLab Issues. Use the `glab` CLI for every operation; it infers the repo from `git remote -v`. GitLab calls comments "notes".

## Wayfinding operations

- **Map**: one issue labelled `wayfinder:map`. `glab issue create --label wayfinder:map --title "..." --description "..."`, with a heredoc for the description.
- **Child ticket**: an issue with `Part of #<map>` at the top of its description, linked to the map, labelled `wayfinder:<type>`. `glab issue create --linked-issues <map> --link-type relates_to --label wayfinder:<type> ...`.
- **Read**: `glab issue view <n> --comments`, or `-F json` for machine-readable output.
- **Blocking**: native blocking links, posted as a quick action: `glab issue note <child> --message "/blocked_by #<blocker>"`. They need Premium or Ultimate; elsewhere, put `Blocked by: #<n>, #<n>` at the top of the description.
- **Frontier**: list the map's links with `glab api projects/:id/issues/<map>/links`, keep open issues labelled `wayfinder:<type>`, and drop any with an assignee or an open blocker (a `blocked_by` link from `glab api projects/:id/issues/<child-iid>/links`, or an open issue in the `Blocked by` line). Map order wins.
- **Claim**: `glab issue update <n> --assignee @me`.
- **Comment**: `glab issue note <n> --message "..."`.
- **Resolve**: comment the resolution, then `glab issue close <n>`; `close` takes no comment.
- **Unclaim**: `glab issue update <n> --unassign`.