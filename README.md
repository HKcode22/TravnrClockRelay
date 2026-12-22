# TravnrClockRelay

Isolated Travnr external clock relay. The original `main` retention route remains independent.

## UV022 reviewed cutover extension (S065)
The external workflow has **no new timer**. On a deliberately reviewed existing `ROLLING_ROOT` wake, optional GitHub Actions variables `TRAVNR_UV022_CUTOVER_ENABLED=1`, `TRAVNR_UV022_APPROVED_BRANCH_SHA=<40-char exact clean-branch SHA>`, and `TRAVNR_UV022_LEGACY_ROUTES_PAUSED=1` replace the legacy main paid/SOURCE/PREPARE/PRE schedule fanout with **one** branch-owned `UV022_BRANCH_ONE_WAKE_NO_PROVIDER` dispatch. Main `PRIMARY_RETENTION` remains independently dispatched using the existing main SHA, reviewed role and expiry guard. The relay never has provider or SQL credentials.

This routing is **inactive** without all three verified inputs. It checks the actual current branch SHA and prevents new branch dispatch on mismatch; a branch hold does not veto the existing main retention lane. A dispatch ACK proves neither SOURCE nor PRE nor collection. Do not declare the legacy scheduler paused merely by setting a flag: the owner cutover must independently check that other paid main routes are actually disabled, no relevant paid run is active/unknown, existing signed scope/code/STOP/budget/role review is current, and the target branch protected runtime is commissioned. The relay `main` commit pin `P6_RELAY_APPROVED_EXECUTABLE_SHA` must be updated **atomically by the owner alongside release promotion**; do not merge this branch alone and inadvertently stop the current retention relay.

Current release candidate and operator prerequisites are documented on Travnr's sole UV022 clean branch under timestamped checkpoints.
