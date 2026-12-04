# Issue #58: unpublished version recovery

Issue: https://github.com/link-assistant/claude-profiles/issues/58
Pull request: https://github.com/link-assistant/claude-profiles/pull/59

## Evidence and scope

The complete issue has no comments or required sub-issues. PR #59 initially has no conversation comments, inline comments, or reviews. The latest related merged PR is #54, which introduced the release infrastructure.

On 2026-12-04, `npm view @link-assistant/claude-profiles versions --json` returns only `1.2.3`, while main's commit `5c386e24558a665e10606188085b8baff557480d` declares `1.3.0`. A GitHub release for `v1.3.0` was created on 2025-12-21, so the absence of retained historical Actions runs does not establish that the original workflow never executed. Its original failure cannot be reconstructed from available logs.

The reproducible code defects are an npm lookup for the unrelated `test-anywhere` package, success outputs without registry verification, publishing gated on version-step outputs even after changesets are consumed, a manual changeset targeting the wrong package, and a release formatting step invoking a nonexistent file. The lockfile also still declared `1.2.3` after the `1.3.0` version commit.

The first live recovery attempt, [run 47421143808](https://github.com/link-assistant/claude-profiles/actions/runs/47421143808), stopped before publishing: npm 10 rejected the lockfile's hoisted `@types/node@12.20.55`, which conflicts with an optional peer requiring Node types >=18. The same defect failed [PR run 47420321648](https://github.com/link-assistant/claude-profiles/actions/runs/47420321648), log lines 202–206. npm 12 had accepted this lockfile locally. Regenerating only the lockfile with CI's npm 10.8.2 preserves the old dependency under `@manypkg/find-root` and installs compatible peer types at the root.

At commit `a29a26c`, [PR release checks](https://github.com/link-assistant/claude-profiles/actions/runs/47423941545) and [standalone checks](https://github.com/link-assistant/claude-profiles/actions/runs/47423941502) pass. The [OIDC-only retry](https://github.com/link-assistant/claude-profiles/actions/runs/47423956212) passes all tests on Node 18/20/22/24, then its actual publish step fails with `ENEEDAUTH` on all three attempts (downloaded log lines 1290–1292, 1318–1320 and 1346–1348). The publish step's `NODE_AUTH_TOKEN` is empty (line 1264); Node 24 and npm 11.21.3 are installed. This proves live OIDC authentication is not yet working, but the normal npm log does not explain the failed token exchange. Optional `debug=true` enables npm's verbose diagnostics and credential-presence booleans; default runs remain quiet.

At commit `8257c36`, both PR workflows pass. The [bootstrap attempt](https://github.com/link-assistant/claude-profiles/actions/runs/47425814262), with the existing secret and diagnostics enabled, passes all tests before failing publication. Its downloaded log confirms GitHub Actions OIDC and a bootstrap credential are available (line 1300). GitHub issues the OIDC identity, but npm rejects its exchange with HTTP 404, `OIDC token exchange error - package not found` (lines 1334–1335). The package metadata lookup succeeds (line 1336), while publication with the fallback credential receives HTTP 404 (lines 1340, 1352–1355). All three attempts fail. This identifies an npm authorization/configuration problem rather than a missing GitHub OIDC identity.

At commit `cc275ad`, the [trusted-publisher registration attempt](https://github.com/link-assistant/claude-profiles/actions/runs/47427169785) passes all 20 tests on Node 18/20/22/24, then fails at the npm administration step. The secret is present and masked (downloaded log line 1297); npm correctly infers this package and the requested workflow/repository (lines 1305–1308). npm states that two-factor authentication is required (line 1303), then rejects registration with `E401`, `401 Unauthorized`, and `You must be logged in to publish packages.` (lines 1315–1316). Publication and GitHub release steps are skipped. The available secret cannot authorize publication or trusted-publisher administration; there is no remaining authenticated administration route in this environment.

The npm warning that a bin script name was "invalid and removed" refers to normalizing the leading `./`; inspecting the npm 11 tarball confirms the `claude-profiles` bin mapping and executable script remain present.

## Requirements and verification

| Requirement | Implementation | Evidence / status |
| --- | --- | --- |
| Recover the missing release, with a manual patch bump or existing version | `release.yml` supports main-only `instant` releases and `publish-existing` recovery from the selected branch, after checks | Workflow regression tests pass; live publication blocked by npm authorization |
| Continue publication after bot version commits, including retries without changesets | Automatic publishing checks the committed package version on every main push | Two workflow regression tests fail against main's original workflow and pass against the changed workflow |
| Authenticate the first OIDC release or bootstrap with a granular token | Node 24, npm 11, `id-token: write`; manual opt-in `use_npm_token` and `configure_trusted_publisher`, default false; README trust configuration | Offline workflow checks pass; live OIDC exchange, bootstrap publication, and trusted-publisher registration fail at npm authorization |
| Remove the temporary token and verify OIDC-only publication | README gives exact secret removal, new-version dispatch, and provenance verification commands; automatic releases never receive NPM_TOKEN | Not executed: no successful bootstrap/OIDC publication has occurred; existing secret is preserved |
| Prevent false release success | Correct package lookup, explicit command exit checks, post-publish verification, nonzero failures and no success outputs on error | Publisher unit and CLI tests, including auth/network failures and eventual registry propagation |
| Preserve existing release features | Automatic changesets, manual instant releases and changeset PRs, changelog-based GitHub releases | Manual changeset test, real Changesets integration test, and create/update GitHub release CLI tests |
| Prepare the next release | Patch changeset, synchronized npm lock metadata | Changeset validator passes; real Changesets test verifies `1.3.0` → `1.3.1` |

## Reproduction

Run `npm ci` then `npm test` for the focused offline regression suite. It uses mocked npm/GitHub commands and a real local Changesets version operation; it never publishes or pushes.

Run `node experiments/reproduce-release58.mjs` to compare the original publish helper at the fixed historical commit with the corrected helper, using offline registry fixtures. The original incorrectly reports `published=true` if an unrelated package has the version; the corrected helper checks, publishes, and verifies this package.

Run `node experiments/reproduce-lockfile58.mjs` to reproduce npm 10's clean-install failure against the rejected lockfile and verify that the repaired lockfile passes. It uses disposable dry-run fixtures; npm 10.8.2 is downloaded through npx if it is not already cached. CI's `npm ci` on Node 18/20/22 and the Node 24 release checkout continue checking this compatibility.

To reproduce the original workflow failures without changing the working tree:

```bash
git show 5c386e24558a665e10606188085b8baff557480d:.github/workflows/release.yml > /tmp/claude-release-before.yml
RELEASE_WORKFLOW_FILE=/tmp/claude-release-before.yml node --test --test-name-pattern=workflow examples/test-release.mjs
```

Expected: two failed assertions, for the version-output publishing gate and missing recovery mode. With the changed workflow, both pass.

## Live recovery — blocked by npm administrator authentication

The local environment has no npm credential or GitHub Actions OIDC identity. `npm whoami` returns `ENEEDAUTH`; `npm trust list @link-assistant/claude-profiles` returns `E401`, “Bearer token authorization is required”. This is evidence that local credential-based administration is unavailable, not proof that the package lacks a trusted publisher. The repository has an `NPM_TOKEN` secret last updated in 2025. It was tested only inside Actions and could not authorize publication; its value has never been retrieved or printed.

The requested branch restriction permits pushes only to `issue-58-e8fcf84514d1`, and the PR remains unmerged. Manual `publish-existing` recovery checks out the selected ref and skips the version-commit step, allowing real publication attempts from this branch without writing main. OIDC-only publication, existing-token publication, and registration using the existing secret have all failed. A fresh registry check after these attempts still lists only `1.2.3`.

An authenticated npm package administrator must configure the trusted publisher with the README command (including two-factor authentication), or provide a currently authorized bootstrap credential. No such session or credential is available here. The exact unfinished criteria are publication of the missing/new version, successful trust configuration, removal of the bootstrap secret after successful migration, and a new OIDC-only publication with registry/provenance evidence. The secret is preserved because migration has not succeeded. Passing mocked tests or PR checks does not satisfy those operational criteria, and the issue remains unresolved.
