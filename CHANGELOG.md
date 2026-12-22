# Changelog — Enhanced mapping

Changes relative to the [original mapping](https://github.com/josefveiga/Numark-Mixtrack-Go-mapping-for-Mixxx) by josefveiga. This is a community version, not an official Mixxx release. See the [enhanced guide](ENHANCED_README.md) for every control and option.

## 2026-12-22

### Defaults
- With every option unchecked, the controls follow the Pioneer DDJ-FLX4 in Rekordbox where the hardware allows it. Each checkbox turns on one of this mapping's own behaviors.
- Off by default: Smart Sync, Auto-play, Auto Next, Fade FX, Hard Active Deck Lock, Vinyl Start/Stop, automatic headphone cue, and the pad mode and Hot Cue protections. Play/Pause Fade is 0 s, so PLAY acts at once.

### Hot Cues and CUE
- On a playing deck a pad jumps to its Hot Cue and playback continues. On a stopped deck holding the pad plays from the Hot Cue, and the release returns to it and stops.
- Options: seek without playing; delete by holding the pad (0.5 to 2 s); double press to set a Hot Cue on a playing deck, placed at the first press; double press to set or move a Hot Cue on a stopped deck.
- Optional MODE tap in Hot Cue mode on a stopped deck: jumps back 8, 16 or 32 bars, or to the track start when it is closer.
- Main CUE uses the standard Mixxx CUE behavior.
- Shift + CUE returns to the track start and sets the cue point there. It no longer loads the previous track.

### Sync and transitions
- SYNC: press for Beat Sync, hold for Sync Lock of that deck, press again to turn it off.
- Smart Sync: matches tempo and beat phase while the crossfader moves, then returns the new active deck to its own tempo over 30 seconds. Holding both SYNC buttons for one second turns it on or off.
- Option **SYNC buttons work as Smart Sync**: hold one SYNC for Sync Lock on both decks; with Smart Sync, three quick presses reset the monitor deck's tempo.
- Auto-play starts the incoming deck as the crossfader moves toward it, optionally from Hot Cue 1. Start points of Auto-play and Smart Sync are configurable.
- The monitor deck can stop at the crossfader edge after a configurable delay (0 to 5 s).
- Hard Active Deck Lock protects the playing active deck from PLAY, CUE, the jog wheel and the tempo fader. Hold PLAY for 1 second to stop it.
- Configurable crossfader thresholds for the active deck.
- Auto Next per deck: when a track ends, loads and plays the next one from the library after 0 to 30 s, optionally from Hot Cue 1. It is skipped while the other deck is playing.

### Library
- Browse encoder: press moves between the library tree and the track list; Shift + press starts or stops Preview; rotating while Preview plays seeks in it; Shift + rotate moves three entries per step.
- Optional focus on the folder tree at startup.

### Pads
- Loop size presets, including 1, 1/2, 1/4, 1/8 bar and 1, 1/2, 1/8, 1/16 bar. Pads 1 to 4 follow the order shown in the list.
- Sampler pads restart a sample with one-shot Beat Sync; holding stops it. Both decks share slots 1–4, or use eight slots with an option. The gain of each slot is configurable.
- Shift + SYNC toggles continuous sync for all eight samplers.
- Options: switch the pad mode only while the other deck's MODE is held; reset pads to Hot Cue on deck change and track load; switch pad modes with INSTRU (next) and ACAPEL (previous).

### Mixer and transport
- Optional headphone cue on the silent deck at the crossfader ends, and on both decks in a configurable center zone (default 40–60%).
- Optional Play/Pause volume fade (0 to 10 s) and Vinyl Start/Stop, with an option to ignore both when starting from a cue.
- LOAD: short press loads, double press clones the other deck, holding for 1 second ejects. Shift + PFL no longer ejects.
- Shift + jog seeks fast through the track.
- Pitch Bend Sharpness changes the jog wheel pitch bend.

### Internal
- Settings are validated in one place, decision rules are pure functions, and every timer is stopped on shutdown.
- Automated logic tests (`node --test tests/*.test.js`) and JSDoc type checking.

## Compatibility and validation
- Install `Numark-Mixtrack-Go.scripts.js` and `Numark-Mixtrack-Go.midi.xml` **together**, from the same version.
- Tried on a Mixtrack Go by the maintainer of this fork. Not every option has been tested on hardware or across Mixxx versions and operating systems.
- The `alpha` branch of the original author contains other updates that are not included here.
- The licensing situation should be confirmed with the original author before treating this fork as an official or independently licensed distribution.
