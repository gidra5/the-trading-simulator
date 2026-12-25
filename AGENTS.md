use node version installed with nvm

do not replace reports, but prepend to them with a date

always measure the impact of optimizations

we are working together, so dont revert what i changed, but fix the errors that occure due to it.

currently we dont need back-compat, so dont waste time on it.

keep interfaces minimal, including exports from modules. If an export is never used outside of the module, it should be private. Also keep related items close to each other (same file, same module, same object, same folder, etc.)

when creating new ui components, use the ui kit
when there is no suitable ui kit component, create a new one and display it in the ui kit route
defer optional parameters as high as possible in hierarchy
if there is already a suitable utility function, use it

You don't need to be extremely defensive. Choose simple implementations that are easy to understand instead of fool-proof solutions, we don't need it to be perfect. This will be eventually rewritten, so it should just have a clear intent.
For example, don't write conditions like `Number.isFinite(priceSpan) && priceSpan > 0` just to validate data. Instead assume it is always passed valid, and use `assert` if you need to validate the data, instead of conditionals. 
Dont make parameters optional, like `priceRange?: [min: number, max: number];`, unless you absolutely need to. Try to make the parameters required and update the calls to the function.

For finite enum/union values that map directly to labels, add translation keys for every value and derive the key from the value instead of writing a label switch. Example: use `t(``progression.status.${state}``)` for a typed `ProgressionNodeStatus`, with matching `progression.status.*` entries in the dictionary.
Only derive translation keys from closed, typed values controlled by the app. Do not interpolate arbitrary user input into translation keys.

## Milestone workflow

Finish each milestone before starting the next one.

1. **Verify and commit.** Run `pnpm check`, `pnpm test` and the relevant gameplay checks. Review the diff, stage only the milestone's changes and commit with the milestone number and a short description.
2. **Deploy.** Build the committed game with `pnpm build`. If multiplayer or shared simulation code changed, run `server/partners/install.sh` first. Publish the web build with `scripts/preview/publish.sh dist HEAD`. Verify that the live `/version.json` revision matches `git rev-parse --short HEAD`, smoke-test `/game` and check `/api/partners` when affected.
3. **Push.** Push the current branch to GitHub with `git push -u origin HEAD` and verify that the remote branch points to the local commit. If SSH authentication fails, use HTTPS with the existing `gh auth git-credential` helper when available.
4. **Report.** Include the commit, checks, live URL and push status. If a step fails, fix and retry it or report the blocker and what remains.

For documentation-only changes, review the diff, commit and push. Skip the game build and deployment.
