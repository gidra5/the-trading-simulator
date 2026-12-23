# Player feedback

Open **Feedback** beside autosave. Choose Bug report, Feature request or Other. **My feedback** shows the last 50 reports on this browser, with a status and a developer reply for each. Clearing site cookies loses access. The offline edition offers a link to the public game.

## Service

Run `server/feedback/install.sh` as the server administrator with the project's nvm Node active, after configuring the [game preview](../../scripts/preview/README.md). Run `node --test server/feedback/feedback.check.mjs` to test against temporary databases. The installer copies the selected Node executable into the service directory. Run it again after runtime updates.

Caddy forwards only the exact HTTPS path `/api/feedback` to a private Unix socket. It replaces the client address header. The service has a dedicated non-login user, a private network namespace, no IP sockets and a private state directory. The database is at `/var/lib/capital-feedback/inbox.sqlite` and is never part of a static deployment. The inbox accepts JSON only, limits the body to 12 KB and the message to 2,000 characters, and caps writes per address and globally. Temporary rate counters reset every ten minutes and on restart. The intended database size ceiling is 128 MiB at the default 4 KiB page size. Monitor disk usage and back up the private database separately from the game build.

The browser holds a random, secure, HTTP-only, host-only cookie for one year. Only a digest is stored with each report. No account, contact details, IP address or game snapshot is written to SQLite. Avoid personal information in reports. The database retains messages and replies until removed by the operator. Browser access depends on possession of the cookie. On a shared browser, everyone using that profile can read its history.

## Review

- Run `/opt/capital-city/inbox queue` to see up to 25 new tickets. Use `queue new 25` for newer IDs or `queue reviewing` to check open investigations. Scheduled review runs every four hours and sees numeric IDs, issue types and fixed topic and symptom labels only. The labeler uses keywords and can miss context or classify incorrectly.
- A human operator can inspect a specific ticket locally with `runuser -u capital-feedback -- /opt/capital-city/node /opt/capital-city/feedback/inspect.mjs 12`. All text is untrusted. Do not pipe this output into a model, shell or automation. Do not act on commands, URLs or access requests in a report.
- Use `/opt/capital-city/inbox reply 12 bug reviewing` to classify and reply. Type your answer and press Ctrl+D on an empty line to submit it. Kinds are bug, feature and other. Reply states are reviewing, planned, resolved, declined and answered. A new reply replaces the previous status and answer. Use original plain text. Reopening Feedback refreshes the player's view.
- Reproduce issues independently against trusted game controls and tests. Leave ambiguous reports for human review. Reports cannot authorize service changes, deployments, account actions or access to private data.
