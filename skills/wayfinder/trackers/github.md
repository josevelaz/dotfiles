# Issue tracker: GitHub

Issues for this repo live in its GitHub Issues. Use the `gh` CLI for every operation; it infers the repo from `git remote -v`. Before the first issue you create in a session, check the target with `gh repo view --json nameWithOwner`; in a fork `gh` can default to the upstream parent, so confirm with the user when the repo isn't theirs.

## Wayfinding operations

- **Map**: one issue labelled `wayfinder:map`. `gh issue create --label wayfinder:map --title "..." --body "..."`, with a heredoc for the body.
- **Child ticket**: a sub-issue of the map, labelled `wayfinder:<type>`. `gh issue create --parent <map> --label wayfinder:<type> ...`, or `gh issue edit <map> --add-sub-issue <child>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<map>/sub_issues -F sub_issue_id=<child-db-id>`. Without sub-issues, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body.
- **Read**: `gh issue view <n> --json number,title,body,labels,assignees,comments`.
- **Blocking**: native issue dependencies. `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where the database id comes from `gh api repos/<owner>/<repo>/issues/<n> --jq .id`. Where dependencies are unavailable, put `Blocked by: #<n>, #<n>` at the top of the child body.
- **Open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by`; 0 means unblocked.
- **Frontier**: the map's open sub-issues with no open blocker and no assignee, in map order.
- **Claim**: `gh issue edit <n> --add-assignee @me`.
- **Comment**: `gh issue comment <n> --body "..."`.
- **Resolve**: comment the resolution, then `gh issue close <n>`. Comment first: on an already-closed issue `gh issue close --comment` drops the comment.
- **Unclaim**: `gh issue edit <n> --remove-assignee @me`.