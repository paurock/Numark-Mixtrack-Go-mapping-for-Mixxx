# Numark Mixtrack Go — Enhanced mapping

Community enhancements to the [original Numark Mixtrack Go mapping](https://github.com/josefveiga/Numark-Mixtrack-Go-mapping-for-Mixxx) by **josefveiga** for Mixxx.

> **Review candidate, not an official Mixxx release.** Features below reflect the current mapping source. Full hardware regression testing and compatibility with the upstream `alpha` branch have not been confirmed. Do not rely on this experimental mapping for a live performance without testing.

## Install

1. Back up your existing Mixxx controller files and settings.
2. Download both files **from the same `enhanced` branch**:
   - [Numark-Mixtrack-Go.midi.xml](https://raw.githubusercontent.com/paurock/Numark-Mixtrack-Go-mapping-for-Mixxx/enhanced/Numark-Mixtrack-Go.midi.xml)
   - [Numark-Mixtrack-Go.scripts.js](https://raw.githubusercontent.com/paurock/Numark-Mixtrack-Go-mapping-for-Mixxx/enhanced/Numark-Mixtrack-Go.scripts.js)
3. In Mixxx, go to **Preferences → Library → Setting Directory → Open Mixxx Settings Folder** and copy both files into `controllers`.
4. Restart Mixxx, select **Numark Mixtrack Go**, and configure **Preferences → Controllers → Mapping Settings**.

Do not mix a JavaScript file from `enhanced` with the XML from `main` or upstream `alpha`.

## Controller changes

### Browser and preview

| Control | Action |
| --- | --- |
| Browse encoder rotate (Preview stopped) | Move through library entries |
| Browse encoder push (library tree) | Open the selected entry: a playlist or crate moves the focus to its track list, a folder expands or collapses |
| Browse encoder push (track list) | Return the focus to the library tree |
| Shift + browse encoder push | Start or stop Preview of the selected track |
| Browse encoder rotate (Preview playing) | Seek Preview by ~8% per tick |
| Shift + browse encoder rotate | Navigate three entries per tick, in the folder tree and the track list |

### Decks and mixer

| Control | Action |
| --- | --- |
| Main Play/Pause, either deck | Optional fade-in and fade-out (0 s by default, so PLAY acts at once) |
| Play/Pause pressed again mid-fade | Reverse fade direction |
| Shift + jog | Fast seek approximately 0.75 s per tick. The left Shift also works for the right deck's jog while that deck is stopped |
| LOAD short press | Load selected track about 0.3 s after the button is released |
| LOAD double press | Clone the track from the opposite deck |
| LOAD hold ≥1 s | Eject the loaded track. A playing deck is ejected only if it is on the less favored crossfader side and **Allow Eject Playing Hidden Deck** is enabled |
| SYNC short press | One-shot Beat Sync; with Sync Lock on, turns it off |
| SYNC hold ≥1 s | Sync Lock on for this deck, as on the DDJ-FLX4 |
| With **SYNC buttons work as Smart Sync**: SYNC hold ≥1 s | Toggle Sync Lock on both decks; no effect while Smart Sync is enabled |
| With **SYNC buttons work as Smart Sync**: three quick presses | With Smart Sync enabled, reset the monitor deck to the original tempo of its track |
| Both SYNC buttons hold ≥1 s | Toggle Smart Sync, whatever **SYNC buttons work as Smart Sync** is set to |
| Shift + CUE | Return to the track start. The cue point stays where it is, unless **Shift + CUE also sets the cue point at the track start** is enabled |
| Channel headphone/PFL | Standard headphone monitoring; no Shift+PFL eject |
| Shift + LOAD 1 | Toggle the two Filter/Low knobs between Quick Effect and Low EQ |
| Shift + LOAD 2 | Toggle jog vinyl mode |

**Fade duration:** In **Preferences → Controllers → Numark Mixtrack Go → Mapping Settings → Play/Pause Fade**, set **Play/Pause Fade Duration (seconds)** from **0.0 to 10.0** in **0.1 s** increments; default **0 s** (no fade), shared by both decks. A value of **0.0** disables the transition. Reload the controller mapping after changing the value.

**Fade limitation:** The fade automates the deck's software `volume`. Avoid moving the physical channel volume fader during a fade. After fade-out, software volume is restored for subsequent playback.

### Performance pads

| Mode | Pads |
| --- | --- |
| Hotcue | Set or jump to four independent hotcues; Shift + pad clears a hotcue |
| Loops | Toggle loop lengths selected under **Mapping Settings → Loops** |
| FX | Pad 1 Echo; Pad 2 Flanger; Pad 3 Reverb; Pad 4 one-beat Beat Roll. These effects are **momentary**: hold to use, release to disable |
| Sampler | Pads 1–4 of both decks trigger Samplers 1–4. With **Use eight sampler slots** enabled, the right deck's pads trigger Samplers 5–8 instead. Short press/release restarts the sample and applies one-shot Beat Sync; hold for ≥1 s or press Shift + pad to stop playback without unloading. With **Sampler pads work as Play/Stop** enabled, a press starts the sample and the next press stops it |
| Stems | Toggle mute for Drums, Bass, Synths, Vocals; Shift + pad plays that stem alone (requires a compatible stems track and Mixxx 2.6+) |

FX Pads 1–3 load their default effects when the corresponding effect slot is empty; an effect already loaded in that slot is reused. The Beat Roll pad is not a fourth configurable effect slot.

**Sampler Sync:** Shift + SYNC on either deck toggles continuous synchronization for **all eight** samplers. Ordinary SYNC keeps the deck's usual behavior. Sampler tracks must be loaded in the Mixxx UI; ensure eight sampler slots are available in your Mixxx layout.

### Loop pad presets

Select one of the following in **Preferences → Controllers → Numark Mixtrack Go → Mapping Settings → Loops**. Values below are shown in **beats**, in Pad 1–4 order:

| Preset | Pad 1 | Pad 2 | Pad 3 | Pad 4 |
| --- | ---: | ---: | ---: | ---: |
| Original / default | 1 | 2 | 4 | 8 |
| Short | 0.5 | 1 | 2 | 4 |
| Shorter | 0.25 | 0.5 | 1 | 2 |
| Long | 4 | 8 | 16 | 32 |
| 1/4 → 1/32 bar (4/4) | 1 | 0.5 | 0.25 | 0.125 |
| 1, 1/2, 1/8, 1/16 bar (4/4) | 4 | 2 | 0.5 | 0.25 |
| 1/2 → 1/16 bar (4/4) | 2 | 1 | 0.5 | 0.25 |
| 1, 1/2, 1/4, 1/8 bar (4/4) | 4 | 2 | 1 | 0.5 |

For a 4/4 time signature, one bar equals four beats. These are regular beatloop toggles, **not** slip-style loop rolls.

### Other controls retained

Main Cue and Hotcue semantics, independent pad modes per deck, Acapella/Instrumental stem shortcuts, Filter/Low, crossfader/Fade FX, and standard deck synchronization remain available. Shift + FADE FX advances both Quick Effect chain presets.

## Options for changed controls

With every box unchecked, the controller works as a Pioneer DDJ-FLX4 in Rekordbox. Each box turns on one of this mapping's own behaviors, which then applies from the moment the controller is loaded. Vinyl Mode and the FILTER mode of the Filter/Low knob are the hardware's standard behavior and stay on. Play/Pause Fade is 0 s by default, so PLAY acts at once.

| Option | Default | When enabled |
| --- | --- | --- |
| Switch pad mode only while the other MODE (Shift) is held | Off | Protects against a change by a single MODE press. Off: a single MODE press switches the pad mode, as in the original mapping |
| Reset pads to Hot Cue on deck change and track load | Off | Pad modes, loops and FX pads return to Hot Cue. Off: they stay as they are |
| Headphones follow the silent deck at crossfader ends | Off | PFL switches to the silent deck at either crossfader end |
| Headphones play both decks in the crossfader center | Off | Entering the center zone (40–60% by default, configurable) turns PFL on for both decks |
| Double press to set or move a Hot Cue on a stopped deck | Off | On a stopped deck a double press sets or moves a Hot Cue. Off: a single press on an empty pad sets it |
| SYNC buttons work as Smart Sync | Off | Press for Beat Sync, hold one SYNC to toggle Sync Lock on both decks, three quick presses reset the monitor deck's tempo. Off: as on the DDJ-FLX4, press for Beat Sync, hold for Sync Lock of this deck, press again to turn it off. Holding both SYNC buttons toggles Smart Sync either way |
| Enable Smart Sync at startup | Off | Smart Sync is on when the controller is loaded |
| Enable Fade FX | Off | Fade FX is on when the controller is loaded |
| Double-tap PLAY to stop and rewind monitor deck | Off | A second PLAY press within 300 ms stops and rewinds the monitor deck |
| Focus the library folder tree at startup | Off | Moves the keyboard focus from the search field to the folder tree after Mixxx starts |
| Empty sampler pad loads the selected track; Shift + pad unloads | Off | When enabled, works as in the original mapping |
| Ignore Vinyl Start and Play/Pause fade when starting from a cue | Off | When enabled, PLAY and Auto-play start a deck that stands on the CUE point or a Hot Cue at once and at full volume, and so does Auto-play from Hot Cue 1. Stopping keeps the fade or ramp |
| Shift + CUE also sets the cue point at the track start | Off | When enabled, Shift + CUE moves the cue point to the track start, as in the original mapping. Off: the cue point stays where it is |
| Pitch Bend Sharpness | Normal | How far one jog wheel step bends the tempo; Normal keeps the previous feel |

## Active deck, Smart Sync and transport options

All options are in **Mapping Settings**. Reload the mapping after changing them.

**Active and monitor deck.** The right deck becomes active when the crossfader reaches 60% and the left deck at 40% (both configurable). Between the thresholds the current deck stays active. The other deck is the monitor deck. All functions use this definition. LOAD can replace a playing monitor deck only when the crossfader is at least 5% of its travel past the center, toward the active deck. A deck change clears loops and pad effects on both decks.

**Smart Sync** (off by default; turn it on with **Enable Smart Sync at startup**, or by holding both SYNC buttons for one second; SYNC LEDs blink):

1. When the crossfader leaves the active deck's side and passes the **Smart Sync start point** (30% of the travel from that side by default), the monitor deck's tempo and beat phase are matched to the active deck. Both decks must be playing and their BPM must differ by no more than **Maximum tempo deviation**. With Auto-play enabled, a loaded, stopped monitor deck receives the tempo here and the phase when it starts. Both tracks need a correct beatgrid.
2. Both decks keep the same tempo during the transition. The new active deck returns to its previous tempo over 30 seconds, starting when the other deck stops or the crossfader has been at the edge for the **Monitor deck stop delay**. Moving the tempo fader, pressing SYNC, loading a track or disabling Smart Sync cancels the return.
3. When the active deck starts playing, its beat phase is aligned to the other deck, and again 0.3 seconds later. With Vinyl Start, it is aligned again when the platter reaches full speed.
4. A monitor deck started after the crossfader has passed this point is matched when it starts. This replaces a tempo set by hand.

Smart Sync and Sync Lock are mutually exclusive.

| Option | Default | Behavior |
| --- | --- | --- |
| Auto-play the incoming deck | Off | Start a loaded, stopped deck at full volume when the crossfader moves toward it and passes the start point. With Vinyl Start/Stop, it starts with the vinyl ramp |
| Auto-play start point | 60% | Counted from the deck being left. Lower values start the deck earlier. Keep it at or above the Smart Sync start point for a start in tempo |
| Auto-play from Hot Cue 1 | Off | Auto-play starts the incoming deck from Hot Cue 1; a track without it starts from its current position. Smart Sync then aligns the beat phase, which can move the start by less than one beat |
| Smart Sync start point | 30% | Counted from the active deck's side. Lower values match tempo and phase earlier |
| Stop monitor deck at crossfader edge | Off | Stop the silent deck after the crossfader reaches the edge (the last 3 of 127 steps, because faders often stop short of the end) and the delay ends, then reset it to the original tempo of its track. Leaving the edge earlier cancels the stop |
| Monitor deck stop delay | 2 s | 0 to 5 seconds. With 0, Smart Sync may be unable to align the beats after a very fast movement |
| Hard Active Deck Lock | Off | Block PLAY/Pause, CUE and normal jog movement on the active playing deck. Protection moves to the new active deck at the activation thresholds. Hold PLAY for 1 s to stop the deck. Shift + jog still seeks. The tempo fader is ignored on the active playing deck; the monitor deck stays free. After a transition, the new active deck returns to the original tempo of its track within 30 seconds, also after a manual tempo change |
| Double-tap PLAY to stop and rewind monitor deck | Off | The first press acts immediately; a second press within 300 ms stops and rewinds |
| Vinyl Start/Stop | Off | Ramp the speed on Play/Pause instead of fading the volume |
| ACAPEL and INSTRU switch the pad mode | Off | On each deck, INSTRU selects the next pad mode and ACAPEL the previous one (Hot Cue, Loops, FX, Sampler, Stems). Their stem mix functions are then not available |
| Hot Cue press does not start playback | Off | Off, as on the DDJ-FLX4: on a playing deck a press jumps to the Hot Cue; on a stopped deck holding the pad plays from the Hot Cue and the release returns to it and stops. When enabled, Hot Cue pads only seek and a stopped deck stays stopped |
| Double press to set a Hot Cue on a playing deck | Off | Protects against accidental Hot Cues. On a playing deck, an empty pad sets a Hot Cue only by a double press, at the position of the first press (with Quantize, at the closest beat). Off, as on the DDJ-FLX4: a single press sets it |
| MODE tap jumps back on a stopped deck in Hot Cue mode | Off | In Hot Cue mode, a short MODE press on a stopped deck jumps back by **MODE tap jump (bars)**: 2, 4, 8, 16 (default) or 32 bars, or to the track start when it is closer. Holding MODE as Shift does not jump. A short MODE press then does not switch the pad mode in Hot Cue mode; use the other deck's MODE as Shift |
| Hold a Hot Cue pad to delete the Hot Cue | Off | Holding the pad of an existing Hot Cue deletes it. The press itself still jumps to the Hot Cue and plays, so holding no longer previews on a stopped deck. Shift + pad always deletes immediately |
| Hot Cue delete hold time | 1 s | 0.5 to 2 seconds in 0.1 s steps |
| Hot Cue double-press time | 0.4 s | On a playing deck, a single press on an empty pad sets a Hot Cue. On a stopped deck, this needs a double press; a double press on an existing Hot Cue moves it to the position before the first press. Saved loops are not moved. Longest time between the presses: 0.2 to 1 second in 0.1 s steps |
| Sampler pads work as Play/Stop: press to start, press again to stop | Off | When enabled, the pad acts at once when pressed: it starts the sample from the beginning with one-shot Beat Sync, or stops it if it is playing. Holding the pad does nothing more. When off, each press restarts the sample and holding the pad stops it |
| Turn off automatic sync of the sample on pad press (always original speed) | Off | When enabled, a pad plays its sample at the original speed and pitch; it also turns off Sampler Sync (Shift + SYNC) for that slot. When off, the sample is matched to the tempo of the playing track |
| Use eight sampler slots | Off | Left pads play slots 1–4 and right pads slots 5–8. Both decks enter Sampler mode together, from either MODE button; when one deck leaves it, the other goes to Hot Cue mode. A deck change or track load does not reset Sampler mode. When off, both decks share slots 1–4 |
| Focus the library folder tree at startup | Off | Moves the keyboard focus from the search field to the folder tree after Mixxx starts, unless another library widget is already focused |
| Slot 1 to Slot 8 gain | -6 dB for slots 1 and 5, -11 dB for the others | Set when the mapping starts and whenever a sample is loaded into the slot. It is the gain knob shown on the sampler in Mixxx; 0 dB is the normal level. Slots 5–8 are used only with eight slots |
| Use color to highlight the playing track | Off | Temporarily changes the track color **in your library**. The original color is lost if the track is unloaded outside the controller while highlighted, or if Mixxx crashes |

With **Headphones follow the silent deck at crossfader ends**, headphone cue (PFL) switches to the silent deck at either crossfader edge, including when the crossfader is reversed in Mixxx.

## Optional Auto Next (Decks 1 and 2)

Under **Preferences → Controllers → Numark Mixtrack Go → Mapping Settings → Auto Next**, enable **Enable Auto Next on Deck 1** and/or **Enable Auto Next on Deck 2** independently. **Both are disabled by default.** **Auto Next Delay (seconds)** is shared by both decks and accepts whole numbers from **0 to 30**; default is **3 seconds**. Changes are read when the mapping starts, so reload/restart the mapping after applying settings.

When an enabled deck reaches the **actual end** of the file, the mapping waits for the **configured delay**, advances the highlighted selection by one row using `[Playlist],SelectNextTrack`, and sends `[Channel1],LoadSelectedTrackAndPlay` or `[Channel2],LoadSelectedTrackAndPlay` to the deck that finished. The other deck remains untouched. **At the end of the delay, if the opposite deck has a loaded track and is playing, Auto Next skips loading and playback**. Auto DJ is **not** used.

- A manual Play/Pause command from the controller suppresses this action; the timer is also cancelled when playback resumes, the track is replaced or the playback position moves away from the end.
- **Start Auto Next tracks from Hot Cue 1** (off by default) starts each automatically loaded track from Hot Cue 1. A track without Hot Cue 1 starts as usual. The mapping then loads the track first and starts it when it is ready, so there is a short extra pause. Tracks loaded by hand are not affected.
- The next item is relative to the **currently highlighted row** in the active library track list. Both decks share that library selection, even though their Auto Next timers are independent. If both decks finish near the same time, each advances this shared selection, so unexpected tracks may load.
- This is a sequential fallback, not a beat-matched crossfade. Actual silence can be longer than the configured delay because of track loading.
- If there is no next valid row, Mixxx may not start a new track. There is no loop or playlist-wrap guarantee.
- End-of-track handling varies between Mixxx versions and playback settings; **test with short tracks before relying on it during a show**. Auto Next identifies an automatic stop only when the playhead was within approximately 1.5 seconds of the end while playing. A stop from the Mixxx graphical interface extremely close to the end may be indistinguishable from a natural stop.
- If it does not advance, inspect the Mixxx log for `Mixtrack Go Auto Next: enabled`, `track ended; waiting 3 seconds`, and `selecting and loading next library track`. These messages help distinguish a disabled setting, end-detection failure, or library selection/loading issue.

## Known limitations and verification

- Hardware testing has **not been independently verified** for every interaction, including press/release timing, MIDI LED feedback, fast repeated play/pause presses, Shift combinations, sampler Sync, and loop sizes.
- Effect defaults use indexed positions in Mixxx's effect list; upstream reorderings could select a different effect.
- Stems require compatible track data; standard MP3 files are not automatically separated by this mapping.
- Confirm behavior on the specific Mixxx version you use. The upstream repository's `alpha` branch contains additional work which has not been merged into `enhanced`.

Mapping logic has automated tests that simulate the Mixxx engine. They need Node.js 18 or later and no packages: `node --test tests/*.test.js`. Types are checked with `npx -p typescript tsc -p jsconfig.json`. Only the XML and the script are installed in Mixxx; `tests`, `types` and `jsconfig.json` are for development. The tests do not replace testing in Mixxx with the controller.

Suggested regression checklist: each deck's Play/Pause transitions; LOAD click/hold while playing/stopped; PFL; all loop presets; FX press/release; sampler retrigger/hold/Sync; library preview & browse; stems; LED feedback.

## Upstream contribution and attribution

This work is based on [josefveiga's original mapping](https://github.com/josefveiga/Numark-Mixtrack-Go-mapping-for-Mixxx). See [CHANGELOG.md](CHANGELOG.md) for changes made in this fork.

The upstream repository has no top-level LICENSE file at the time of preparation. Retain original attribution and coordinate any relicensing or distribution decisions with the original author. A pull request requests review; it does not imply official endorsement or acceptance.
