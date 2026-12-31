# Changelog — Enhanced mapping (unreleased)

All items describe changes in the `enhanced` branch relative to the upstream-derived `main` branch. This is a review candidate, **not a tested public release**.

## Added
- Configurable main-deck Play/Pause volume fades (0.0–10.0 s in 0.1 s steps; default 0 s, no fade), shared by both decks, with reverse-on-repress behavior. Zero duration disables the fade.
- Library Preview Deck controls from browse encoder: toggle on press, seek ~8% per detent while previewing, and navigate when stopped.
- Shift + browse encoder: focus toggle and accelerated library navigation.
- Shift + jog fast track-position scrub (~0.75 seconds per tick). The left Shift also scrubs the right deck while it is stopped.
- LOAD short press versus 1-second hold to eject; ejecting a playing hidden deck is optional and off by default.
- Eight independent sampler slots (left deck pads → Samplers 1–4; right deck pads → Samplers 5–8), with short-press retrigger plus one-shot beat synchronization, hold-to-stop, and Shift + SYNC toggle for continuous synchronization across all eight.
- With **Use eight sampler slots**, both decks enter and leave Sampler mode together, from either MODE button, and a deck change or track load does not reset it.
- A pad held while the pad mode changes now ends its action when released; an FX pad could stay on.
- Option **Turn off automatic sync of the sample on pad press** (off by default): samples always play at their original speed and pitch.
- Option **Sampler pads work as Play/Stop** (off by default): a press starts the sample and the next press stops it.
- Configurable loop pad-size presets including fractional-bar values.
- Optional Auto Next independently available on Deck 1 and Deck 2: detect natural track completion, wait a shared configurable 0–30 seconds (default 3), then advance the active library selection and load/play the next track on the deck that finished; both disabled by default.

- Smart Sync, configurable active-deck thresholds, Auto-play, Hard Active Deck Lock, Vinyl Start/Stop and deck cloning; see the enhanced guide.
- Optional deletion of a Hot Cue by holding its pad for 0.5 to 2 seconds (default 1; off by default).
- On a stopped deck, a double press sets a Hot Cue or moves an existing one, and a single press on an empty pad does nothing. The time between the presses is configurable (0.2 to 1 second, default 0.4). A playing deck still uses a single press.
- Optional start of Auto Next tracks from Hot Cue 1 (off by default).
- At startup, the keyboard focus moves from the library search field to the folder tree (can be turned off).
- Options to restore the original behavior of pad mode switching, sampler pads and SYNC, and to turn off the pad mode reset, automatic PFL and the double press on stopped decks. Defaults keep the current behavior.
- With **ACAPEL and INSTRU switch the pad mode**, each deck's INSTRU now selects the next pad mode and ACAPEL the previous one. Previously the four buttons of both decks selected fixed modes on the active deck.
- Defaults now start the controller as a Pioneer DDJ-FLX4 in Rekordbox; each checkbox turns on one of this mapping's behaviors. Off by default now: Fade FX, Smart Sync at startup, headphones following the crossfader ends, double-tap PLAY on the monitor deck, pad mode only with the other MODE held, pad reset on deck change and track load, double press for Hot Cues on a stopped deck, library tree focus at startup. Play/Pause Fade is 0 s by default.
- SYNC works as on the DDJ-FLX4 by default: press for Beat Sync, hold for Sync Lock of this deck, press again to turn it off. **SYNC buttons work as Smart Sync** (off by default) restores this mapping's SYNC controls and replaces **SYNC buttons act as plain Sync Lock buttons**.
- Code cleanup without behavior changes: one helper for the deck play check, simpler browse encoder state, the SYNC LEDs blink on the Mixxx indicator instead of a timer, the per-turn Filter/Low diagnostic log is removed, unused code is removed.
- Holding both SYNC buttons toggles Smart Sync again with the standard SYNC buttons; before, Smart Sync enabled at startup could not be turned off from the controller.
- Optional **MODE tap jumps back on a stopped deck in Hot Cue mode** (off by default): a short MODE press jumps back 2, 4, 8, 16 or 32 bars, or to the track start when it is closer.
- In Stems mode, Shift + pad plays that stem alone, as on the DDJ-FLX4 in Mixxx 2.6. Before, it toggled the stem like the pad without Shift.
- Shift + CUE keeps the cue point. The option **Shift + CUE also sets the cue point at the track start** (off by default) restores the previous behavior.
- Shift + CUE no longer loads the previous library track when the deck is at the track start; it only returns to the start.
- Optional **Double press to set a Hot Cue on a playing deck** (off by default): the Hot Cue goes to the position of the first press.
- Hot Cue pads work as on the DDJ-FLX4: on a stopped deck holding a pad plays from the Hot Cue and the release returns to it and stops; on a playing deck a press jumps and playback continues. With **Hold a Hot Cue pad to delete the Hot Cue** the press starts playback as before.
- Hot Cue pads now start playback by default, as on most DJ controllers. The option **Start playback on Hot Cue press** is replaced by **Hot Cue press does not start playback** (off by default).
- New loop pad preset 1, 1/2, 1/4, 1/8 bar (4, 2, 1, 1/2 beats), longest on pad 1 as in Rekordbox.
- Shift + browse encoder rotate also moves three entries per tick in the folder tree; before, it did nothing there.
- Browse encoder works as in Rekordbox: press moves between the library tree and the track list, Shift + press starts or stops Preview. Previously press toggled Preview and Shift + press changed the library focus. The press now acts at once instead of after 350 ms.
- Optional headphone cue on both decks while the crossfader is in a configurable center zone (default 40–60%).
- Optional instant start without Vinyl Start or Play/Pause fade when a deck starts from the CUE point or a Hot Cue.
- Pitch Bend Sharpness now changes the jog wheel pitch bend; Normal keeps the previous feel.
- Optional Auto-play start from Hot Cue 1 (off by default).
- Configurable start points for Smart Sync (default 30%) and Auto-play (default 60%). Auto-play starts the incoming deck at full volume instead of fading it in from silence.
- Automated mapping logic tests (`node --test tests/*.test.js`) and JSDoc type checking.

## Fixed
- The last 3 steps at each end of the crossfader count as the edge. A fader that stopped short of the end did not stop the monitor deck, so the next transition did not start it again from Hot Cue 1.
- Sampler levels are set with the gain knob shown in Mixxx, and the level of each of the eight slots is configurable and applied again when a sample is loaded. The mapping previously lowered a hidden volume control, which the skins did not show and the gain knob could not undo.
- Setting or deleting the same Hot Cue again works. Mixxx ignored the second request because the mapping did not reset the control.
- Smart Sync aligns phase on the active deck. It previously ignored the left deck and adjusted the right deck while it was the monitor deck.
- Smart Sync also aligns beat phase when the crossfader leaves the active deck's side, not only when the active deck starts.
- The monitor deck stops after a configurable delay (0 to 5 seconds, default 2) when the crossfader reaches the edge, and returns to its original tempo. With the delay, the decks can still be aligned after a fast transition.
- Hard Active Deck Lock also ignores the tempo fader on the active playing deck. After a transition, the new active deck returns to the original tempo of its track.
- Hard lock, double PLAY, LOAD, pad mode keys and the track highlight now use the same active deck as Smart Sync. Previously a new active deck was not protected between 60% and 85% of the crossfader travel (40% and 15% to the left), and double PLAY could use an outdated side.
- With Hard Active Deck Lock, holding PLAY for 1 second (previously 2) stops the protected deck.
- With Smart Sync, three quick SYNC presses on the monitor deck reset its tempo. This replaces holding SYNC.
- Smart Sync aligns the phase again once a started deck is running, including after Vinyl Start, and matches a monitor deck started in the middle of a transition.
- Pitch recovery returns the synchronized deck to its own previous tempo after the transition ends. It previously had no effect.
- Smart Sync matches tempo before Auto-play starts the next deck.
- PLAY on the monitor deck no longer waits 300 ms for a possible double press.
- Reloading the mapping during a Play/Pause fade restores the channel volume.
- Automatic PFL follows a reversed crossfader.
- Fallback values apply when the Learning Wizard removes the settings from the XML.
- The track color highlight is off by default because it changes library colors, and it no longer keeps its own color as the original.
- Auto Next skips automatically loading and starting another track when the opposite deck is already playing a loaded track at the end of the configured delay.
- Auto Next now accepts boolean, numeric and string forms of enabled mapping settings, and detects end-of-track stops even if Mixxx resets the playhead to the beginning. Adds concise diagnostic console logging.

## Changed
- Sampler pads of both decks now share slots 1–4 by default. The new option **Use eight sampler slots** restores slots 5–8 for the right deck.
- Internal structure: settings are read and validated in one place, decision rules are pure functions, crossfader handling is a list of ordered steps, and each pad mode has its own handler. Controller behavior is unchanged.
- Each deck is assembled from separate parts (transport, track loading, cues, pads per mode, stems, jog wheel, LEDs), and all timers use one helper. Shutdown stops every timer.
- If the Learning Wizard removes the settings from the XML, every option now uses its XML default.
- Channel PFL keeps headphone monitoring; accidental eject on Shift + PFL was removed.
- Loops keep normal beatloop toggle semantics with configurable pad lengths.
- Documentation links use files from the fork's `enhanced` branch, rather than accidentally mixing upstream files.

## Retained from the original mapping
- Hotcues, momentary Echo/Flanger/Reverb/Beat Roll FX, stems and acapella/instrumental shortcuts, deck SYNC, pitch controls, vinyl mode, Filter/Low, Fade FX and independent pad modes.

## Compatibility and validation
- Changes involve `Numark-Mixtrack-Go.scripts.js` and `Numark-Mixtrack-Go.midi.xml`; **install them together**.
- Comprehensive device and Mixxx-version regression testing is still pending.
- The original maintainer's `alpha` branch contains other updates; its fixes have not been reconciled into `enhanced`.
- The repository's licensing situation should be confirmed with the original author before treating the fork as an official or independently licensed distribution.
