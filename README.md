# TravnrClockRelay
Isolated Travnr external clock relay


### UV020 target compatibility proposal — W078/H078

This staged independent wake sender is a successor to relay #42, not an active executable. It passes `parent_child_custody=INDEPENDENT_WAKE_NO_ROLLING_CONSUMER` only to the grouped SOURCE/POST parent, whose new optional input is implemented by target UV020 commit ba8bab106892be84a39012f7205fbdf23c1e18ed. Old rolling-session callers retain required artifact custody. Adopt the compatible reviewed target first, verify its exact executable, and only then adopt this relay successor with the existing executable and target-main pins. Do not point this sender at UV019 or assume that a failed artifact upload means a paid child failed. A rejected dispatch is never retried or automatically replayed. No new lane, scheduler, rights, paid authority or runtime toggle; exact successor CI and compatible adoption remain required.
