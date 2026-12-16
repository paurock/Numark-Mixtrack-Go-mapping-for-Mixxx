// eslint-disable-next-line no-var
var NumarkMixtrackGo = {};

/**
 * @typedef {"[Channel1]" | "[Channel2]"} DeckGroup
 * @typedef {0 | 1} DeckIndex Zero-based deck index: 0 is left, 1 is right.
 * @typedef {0 | 1 | 2} Orientation Mixxx crossfader side: left, center, right.
 * @typedef {"off" | "dim" | "bright"} LedLevel
 * @typedef {[number, number]} MidiAddress MIDI status and control number.
 */

/** @type {DeckGroup[]} */
const DECK_GROUPS = ["[Channel1]", "[Channel2]"];
const MIDI_MAX = 127;

const PadMode = Object.freeze({HOTCUE: 0, LOOPS: 1, FX: 2, SAMPLER: 3, STEMS: 4});
const PAD_MODE_COUNT = Object.keys(PadMode).length;

// ---------------------------------------------------------------------------
// Mapping settings
// ---------------------------------------------------------------------------

/**
 * Limit a number to a range.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * The Learning Wizard can drop the settings from the XML. Mixxx then returns undefined.
 * @param {unknown} value
 * @returns {boolean}
 */
const isMissing = value => value === undefined || value === null || value === "";

/**
 * Create a boolean parser. Mixxx versions return booleans, numbers or strings.
 * @param {boolean} fallback
 * @returns {(value: unknown) => boolean}
 */
const booleanSetting = fallback => value =>
    isMissing(value) ? fallback : value === true || value === 1 || value === "true" || value === "1";

/**
 * Create a number parser that limits the value to a range.
 * @param {number} fallback
 * @param {number} min
 * @param {number} max
 * @returns {(value: unknown) => number}
 */
const numberSetting = (fallback, min, max) => value => {
    const number = isMissing(value) ? NaN : Number(value);
    return Number.isFinite(number) ? clamp(number, min, max) : fallback;
};

// Fallbacks match the defaults in Numark-Mixtrack-Go.midi.xml.
const SETTING_PARSERS = {
    stripSearchSpeed: numberSetting(1, 1, 10),
    vinylModeDefaultStateOn: booleanSetting(true),
    filterModeByDefault: booleanSetting(true),
    fadeFxEnabled: booleanSetting(true),
    hardActiveDeckLock: booleanSetting(false),
    monitorDeckDoubleTapRewind: booleanSetting(true),
    playingTrackColorHighlight: booleanSetting(false),
    activeDeckLeftThreshold: numberSetting(40, 0, 100),
    activeDeckRightThreshold: numberSetting(60, 0, 100),
    autoPlayOnActiveDeckSwitch: booleanSetting(false),
    stopMonitorDeckOnActivation: booleanSetting(false),
    monitorStopDelaySeconds: numberSetting(2, 0, 5),
    stemsButtonsAsModeKeys: booleanSetting(false),
    hotcueStartsPlayback: booleanSetting(false),
    loopPadSizesPreset: numberSetting(0, 0, 6),
    playFadeDurationSeconds: numberSetting(1.5, 0, 10),
    vinylTransportEnabled: booleanSetting(false),
    vinylTransportSeconds: numberSetting(1.5, 0, 10),
    allowEjectPlayingHiddenDeck: booleanSetting(false),
    smartSyncEnabledByDefault: booleanSetting(true),
    smartSyncMaxPercent: numberSetting(8, 0, 8),
    autoNextLeftDeck: booleanSetting(false),
    autoNextRightDeck: booleanSetting(false),
    autoNextDelaySeconds: numberSetting(3, 0, 30),
    initialLEDSettingDelay: numberSetting(1, 1, 5),
};

/**
 * Read and validate every mapping setting once.
 * @param {(name: string) => unknown} read
 * @returns {Readonly<{[K in keyof typeof SETTING_PARSERS]: ReturnType<(typeof SETTING_PARSERS)[K]>}>}
 */
function readSettings(read) {
    const result = /** @type {any} */ ({});
    Object.entries(SETTING_PARSERS).forEach(([name, parse]) => {
        result[name] = parse(read(name));
    });
    // Overlapping thresholds have no dead zone, so return to the defaults.
    if (result.activeDeckLeftThreshold >= result.activeDeckRightThreshold) {
        result.activeDeckLeftThreshold = 40;
        result.activeDeckRightThreshold = 60;
    }
    return Object.freeze(result);
}

const settings = readSettings(name => engine.getSetting(name));

// ---------------------------------------------------------------------------
// Pure mapping rules: no engine access, no state
// ---------------------------------------------------------------------------

/**
 * Convert a crossfader percentage (0 to 100) to the Mixxx range (-1 to 1).
 * @param {number} percent
 * @returns {number}
 */
const percentToPosition = percent => percent / 50 - 1;

/**
 * Crossfader position as heard: the sign is swapped when Mixxx reverses the crossfader.
 * @param {number} position
 * @param {boolean} reversed
 * @returns {number}
 */
const toEffectivePosition = (position, reversed) => position * (reversed ? -1 : 1);

/**
 * Find the side that becomes active. Between the boundaries the current side is kept.
 * @param {number} effective
 * @param {number | null} currentSide
 * @param {{left: number, right: number}} boundaries
 * @returns {0 | 2 | null} The new side, or null when nothing changes.
 */
function nextActiveSide(effective, currentSide, boundaries) {
    if (currentSide !== 0 && effective <= boundaries.left) return 0;
    if (currentSide !== 2 && effective >= boundaries.right) return 2;
    return null;
}

/**
 * Find the side whose activation boundary was crossed by one movement.
 * @param {number} before
 * @param {number} after
 * @param {{left: number, right: number}} boundaries
 * @returns {0 | 2 | null}
 */
function crossedActivationSide(before, after, boundaries) {
    if (before < boundaries.right && after >= boundaries.right) return 2;
    if (before > boundaries.left && after <= boundaries.left) return 0;
    return null;
}

// Presses of one SYNC button closer together than this count as one series.
const SYNC_SERIES_MS = 500;
const SYNC_RESET_PRESSES = 3;
// Align the phase again when a started deck has been running for a moment.
const PHASE_CONFIRM_MS = 300;

// Smart Sync matches the tempo after the crossfader leaves this part of the active side.
const SMART_SYNC_POSITION = 0.4;

/**
 * Check whether the crossfader has left the active deck's side.
 * @param {number | null} orientation
 * @param {number} effective
 * @returns {boolean}
 */
const hasLeftSide = (orientation, effective) =>
    (orientation === 0 && effective > -SMART_SYNC_POSITION) ||
    (orientation === 2 && effective < SMART_SYNC_POSITION);

/**
 * Check whether two tempos are close enough for automatic synchronization.
 * @param {number} reference
 * @param {number} candidate
 * @param {number} maxPercent
 * @returns {boolean}
 */
const isTempoCompatible = (reference, candidate, maxPercent) =>
    Number.isFinite(reference) && Number.isFinite(candidate) && reference > 0 && candidate > 0 &&
    Math.abs(reference / candidate - 1) <= maxPercent / 100;

/**
 * Smooth progress curve with a slow start and end.
 * @param {number} progress 0 to 1
 * @returns {number}
 */
const smoothstep = progress => progress * progress * (3 - 2 * progress);

/**
 * Combine the two 7-bit tempo fader values. The controller's direction is inverted.
 * @param {number} msb
 * @param {number} lsb
 * @returns {number}
 */
const tempoFaderRate = (msb, lsb) => (((msb << 7) | lsb) - 8192) / 8191 * -1;

/**
 * Hard lock uses its own hysteresis, independent of the Hot Cue reset at endpoints.
 * @param {number | null} previous
 * @param {number} position
 * @returns {number}
 */
function hardLockFavoredSide(previous, position) {
    if (position <= -0.7) return 0;
    if (position >= 0.7) return 2;
    return previous === null ? (position > 0 ? 2 : 0) : previous;
}

/**
 * Only the vocals are audible. Order: drums, bass, synths, vocals.
 * @param {boolean[]} muted
 * @returns {boolean}
 */
const isAcapellaMix = ([drums, bass, synths, vocals]) => drums && bass && synths && !vocals;

/**
 * Only the vocals are muted. Order: drums, bass, synths, vocals.
 * @param {boolean[]} muted
 * @returns {boolean}
 */
const isInstrumentalMix = ([drums, bass, synths, vocals]) => !drums && !bass && !synths && vocals;

const activationBoundaries = Object.freeze({
    left: percentToPosition(settings.activeDeckLeftThreshold),
    right: percentToPosition(settings.activeDeckRightThreshold),
});

// ---------------------------------------------------------------------------
// Engine queries
// ---------------------------------------------------------------------------

const isCrossfaderReversed = () => engine.getValue("[Mixer Profile]", "xFaderReverse") === 1;
const effectiveCrossfader = () =>
    toEffectivePosition(engine.getValue("[Master]", "crossfader"), isCrossfaderReversed());
/**
 * @param {number} side
 * @returns {number} Deck index, or -1 when no deck is assigned to the side.
 */
const deckIndexForSide = side =>
    DECK_GROUPS.findIndex(group => engine.getValue(group, "orientation") === side);
/** @returns {any[]} Both decks; a deck is undefined until init() creates it. */
const getDecks = () => [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck];


/**
 * Holds all the used midi signals sent by the controller.
 */
NumarkMixtrackGo.controls = {

    // [status, ctrl] are the pair of codes that identify the midi signals sent from the controller
    // [[status, ctrl], [status, ctrl]] holds the left control on the first position and the right
    // control on the second position.

    // [Master]
    "main_level": [0xBF, 0x0A],
    "cue_level": [0xBF, 0x0C],
    "crossfader": [0xBF, 0x08],
    "fadefx": [0x9F, 0x46],
    "fadefx_shift": [0x9F, 0x47], // currently free

    // [Library]
    "browse_encoder_rotate": [0xBF, 0x00],
    "browse_encoder_rotate_shift": [0xBF, 0x01], // currently free
    "browse_encoder_push_on": [0x9F, 0x07],
    "browse_encoder_push_shift": [0x9F, 0x06],
    "load": [[0x9F, 0x02], [0x9F, 0x03]],
    "load_shift": [[0x9F, 0x48], [0x9F, 0x49]],

    // Mixer area
    "level": [[0xB0, 0x16], [0xB1, 0x16]],
    "filter_low": [[0xB0, 0x1A], [0xB1, 0x1A]],
    "pfl": [[0x90, 0x1B], [0x91, 0x1B]],
    "pfl_shift": [[0x90, 0x54], [0x91, 0x54]], // currently free

    // Decks
    "rate_lsb": [[0xB0, 0x29], [0xB1, 0x29]],
    "rate_msb": [[0xB0, 0x09], [0xB1, 0x09]],
    "mode": [[0x94, 0x00], [0x91, 0x50]],
    "mode_long_press": [[0x90, 0x20], [0x91, 0x20]],

    "jog_touch_press": [[0x90, 0x50], [0x91, 0x50]],
    "jog_touch_release": [[0x80, 0x50], [0x81, 0x50]],
    "jog_turn": [[0xB0, 0x06], [0xB1, 0x06]],
    "jog_turn_shift": [[0xB0, 0x2B], [0xB1, 0x2B]], // not used atm

    "acapel": [[0x90, 0x46], [0x91, 0x46]],
    "acapel_shift": [[0x90, 0x47], [0x91, 0x47]],
    "instru": [[0x90, 0x48], [0x91, 0x48]],
    "instru_shift": [[0x90, 0x49], [0x91, 0x49]],
    "sync": [[0x90, 0x02], [0x91, 0x02]],
    "sync_shift": [[0x90, 0x03], [0x91, 0x03]],
    "cue": [[0x90, 0x01], [0x91, 0x01]],
    "cue_shift": [[0x90, 0x05], [0x91, 0x05]],
    "play": [[0x90, 0x00], [0x091, 0x00]],
    "play_shift": [[0x90, 0x04], [0x91, 0x04]],
    "tempo_fader": [[0xB0, 0x00], [0xB1, 0x00]],

    // Pads
    "pad1": [[0x94, 0x14], [0x95, 0x14]],
    "pad1_shift": [[0x94, 0x1C], [0x95, 0x1C]],

    "pad2": [[0x94, 0x15], [0x95, 0x15]],
    "pad2_shift": [[0x94, 0x1D], [0x95, 0x1D]],

    "pad3": [[0x94, 0x16], [0x95, 0x16]],
    "pad3_shift": [[0x94, 0x1E], [0x95, 0x1E]],

    "pad4": [[0x94, 0x17], [0x95, 0x17]],
    "pad4_shift": [[0x94, 0x1F], [0x95, 0x1F]],
};

/** @type {Record<LedLevel, number>} */
const LED_VALUES = {off: 0x00, dim: 0x01, bright: 0x7F};
/** @type {MidiAddress} */
const ALL_LEDS = [0x9E, 0x7F];

/**
 * LED addresses: one pair for a shared LED, or the left and right deck's pairs.
 * @type {Record<string, MidiAddress | MidiAddress[]>}
 */
const LED_ADDRESSES = {
    "mode_hotcue": [[0x94, 0x01], [0x95, 0x01]],
    "mode_loops": [[0x94, 0x02], [0x95, 0x02]],
    "mode_sampler": [[0x94, 0x03], [0x95, 0x03]],
    "mode_stems": [[0x94, 0x04], [0x95, 0x04]],

    "play": [[0x90, 0x00], [0x91, 0x00]],
    "play_shift": [[0x90, 0x04], [0x91, 0x04]],
    "cue": [[0x90, 0x01], [0x91, 0x01]],
    "cue_shift": [[0x90, 0x05], [0x91, 0x05]],
    "sync": [[0x90, 0x02], [0x91, 0x02]],
    "sync_shift": [[0x90, 0x03], [0x91, 0x03]],
    "acapel": [[0x90, 0x46], [0x91, 0x46]],
    "instru": [[0x90, 0x48], [0x91, 0x48]],
    "fadefx": [0x9F, 0x46],
    "fadefx_shift": [0x9F, 0x47],
    "load": [[0x9F, 0x02], [0x9F, 0x03]],
    "load_shift": [[0x9F, 0x48], [0x9F, 0x49]],
    "pfl": [[0x80, 0x1B], [0x81, 0x1B]],
    "pfl_shift": [[0x90, 0x54], [0x91, 0x54]],

    "pad1": [[0x94, 0x14], [0x95, 0x14]],
    "pad1_shift": [[0x94, 0x1C], [0x95, 0x1C]],
    "pad2": [[0x94, 0x15], [0x95, 0x15]],
    "pad2_shift": [[0x94, 0x1D], [0x95, 0x1D]],
    "pad3": [[0x94, 0x16], [0x95, 0x16]],
    "pad3_shift": [[0x94, 0x1E], [0x95, 0x1E]],
    "pad4": [[0x94, 0x17], [0x95, 0x17]],
    "pad4_shift": [[0x94, 0x1F], [0x95, 0x1F]],
};

// These LEDs are refreshed often, so unchanged states are not sent again.
const CACHED_LEDS = ["fadefx", "fadefx_shift", "pad1", "pad2", "pad3", "pad4"];
// There is probably a single message that turns off the Shift layer, but it is unknown.
const DECK_SHIFT_LEDS = ["play_shift", "cue_shift", "sync_shift", "load_shift",
    "pad1_shift", "pad2_shift", "pad3_shift", "pad4_shift", "pfl_shift"];
const PAD_NUMBERS = [1, 2, 3, 4];

/**
 * Create the only object that writes controller LEDs.
 * @param {(status: number, control: number, value: number) => void} send
 */
function createLeds(send) {
    /** @type {Record<string, LedLevel>} */
    const sent = {};
    return {
        /**
         * @param {string} name Key of LED_ADDRESSES.
         * @param {LedLevel} level
         * @param {number} [deckIndex] Not used by shared LEDs.
         */
        set: function(name, level, deckIndex = 0) {
            const address = LED_ADDRESSES[name];
            const [status, control] = /** @type {MidiAddress} */ (
                Array.isArray(address[0]) ? address[deckIndex] : address);
            if (CACHED_LEDS.includes(name)) {
                const key = `${name}:${deckIndex}`;
                if (sent[key] === level) return;
                sent[key] = level;
            }
            send(status, control, LED_VALUES[level]);
        },
        /**
         * @param {number} padNumber 1 to 4
         * @param {LedLevel} level
         * @param {number} deckIndex
         */
        setPad: function(padNumber, level, deckIndex) {
            this.set(`pad${padNumber}`, level, deckIndex);
        },
        /**
         * @param {number} padNumber 1 to 4
         * @param {LedLevel} level
         * @param {number} deckIndex
         */
        setPadShift: function(padNumber, level, deckIndex) {
            this.set(`pad${padNumber}_shift`, level, deckIndex);
        },
        /**
         * @param {LedLevel} level
         * @param {number} deckIndex
         */
        setAllPads: function(level, deckIndex) {
            PAD_NUMBERS.forEach(pad => this.setPad(pad, level, deckIndex));
        },
        /**
         * @param {LedLevel} level
         * @param {number} deckIndex
         */
        setAllPadsShift: function(level, deckIndex) {
            PAD_NUMBERS.forEach(pad => this.setPadShift(pad, level, deckIndex));
        },
        setAllOff: function() {
            send(ALL_LEDS[0], ALL_LEDS[1], LED_VALUES.off);
        },
        setAllShiftOff: function() {
            [0, 1].forEach(deckIndex =>
                DECK_SHIFT_LEDS.forEach(name => this.set(name, "off", deckIndex)));
            this.set("fadefx_shift", "off");
        },
    };
}

NumarkMixtrackGo.led = createLeds((status, control, value) => midi.sendShortMsg(status, control, value));

// Effects for FX pads 1 to 3: position in Mixxx's effect list, meta knob and mix.
// If Mixxx changes the order of the effects, these indexes need to be updated. A more
// robust solution needs a Mixxx method that selects effects by name or ID.
const FX_PAD_PRESETS = [
    {effectIndex: 14, meta: 0.5, mix: 0.5}, // Echo
    {effectIndex: 12, meta: 1.0, mix: 0.75}, // Flanger
    {effectIndex: 2, meta: 0.7, mix: 0.5}, // Reverb
];
const STEM_NUMBERS = [1, 2, 3, 4];

const beatloopRollControl = "beatlooproll_1_activate";
// Beat loop sizes of the 4 pads in loops mode, selectable in the controller settings (index 0 = original sizes)
const beatloopPadSizePresets = [
    [1, 2, 4, 8],
    [0.5, 1, 2, 4],
    [0.25, 0.5, 1, 2],
    [4, 8, 16, 32],
    [1, 0.5, 0.25, 0.125], // 1/4, 1/8, 1/16, 1/32 bar in 4/4
    [4, 2, 0.5, 0.25], // 1, 1/2, 1/8, 1/16 bar in 4/4
    [2, 1, 0.5, 0.25], // 1/2, 1/4, 1/8, 1/16 bar in 4/4
];
const beatloopPadSizes = beatloopPadSizePresets[settings.loopPadSizesPreset] || beatloopPadSizePresets[0];

// Shift + platter fast scrub: how many seconds of the track each jog tick moves
const fastScrubSecondsPerTick = 0.75;

// Runtime state: the buttons can change both values after startup.
let isFadeFxOn = settings.fadeFxEnabled;
// 0 for filter, 1 for low
let filterLowSwitch = settings.filterModeByDefault ? 0 : 1;

// to disable the lights demo, from npredella@mixxxforums
const IdentityRequestSysex = [0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7];

// to retrieve controller state
// https://github.com/mixxxdj/mixxx/wiki/Serato%20sysex
const ControllerStatusSysex = [0xF0, 0x00, 0x20, 0x7F, 0x03, 0x01, 0xF7];

// Keep the Fade FX indicator steady in both normal and Shift layers.
function refreshFadeFxLed() {
    const level = isFadeFxOn ? "bright" : "dim";
    NumarkMixtrackGo.led.set("fadefx", level);
    NumarkMixtrackGo.led.set("fadefx_shift", level);
}

/**
 * Temporarily color the audible track in the library.
 * @param {MixxxEngine} engine
 * @param {boolean} enabled
 * @param {() => number} now
 */
function createMainTrackHighlight(engine, enabled = true, now = Date.now) {
    const groups = DECK_GROUPS;
    const mainColor = 0x800020;
    const get = (group, control) => engine.getValue(group, control);
    const key = group => get(group, "track_loaded") === 1
        ? [get(group, "track_samples"), get(group, "track_samplerate"), get(group, "duration")].join(":")
        : null;
    const audible = group => key(group) !== null &&
        get(group, "play") === 1 && get(group, "mute") === 0 &&
        get(group, "volume") > 0;
    const validColor = color => Number.isInteger(color) && color >= -1 && color <= 0xFFFFFF;
    const set = (group, color) => engine.setValue(group, "track_color", color);
    return {
        timer: 0,
        marks: new Map(),
        blockedUntil: {},
        start: function() {
            if (this.timer) return;
            // Clear a highlight left behind by an interrupted previous session.
            // The highlight color is reserved by this mapping.
            groups.forEach(group => {
                if (key(group) !== null && get(group, "track_color") === mainColor) {
                    set(group, -1);
                }
            });
            if (!enabled) return;
            this.timer = engine.beginTimer(250, () => this.tick());
            this.tick();
        },
        restore: function(track) {
            const mark = this.marks.get(track);
            if (!mark) return;
            this.marks.delete(track);
            const group = groups.find(g => key(g) === track && get(g, "track_color") === mark.applied);
            // Never restore a color onto a replacement track or overwrite a manual edit.
            if (group && mark.original !== mark.applied) set(group, mark.original);
        },
        beforeReplace: function(group) {
            const track = key(group);
            if (!groups.some(g => g !== group && key(g) === track)) this.restore(track);
            this.blockedUntil[group] = now() + 1500;
        },
        unloaded: function(group) {
            // A shared track may still be accessible through the opposite deck.
            for (const track of this.marks.keys()) {
                if (!groups.some(g => g !== group && key(g) === track)) {
                    if (key(group) !== track) this.marks.delete(track);
                }
            }
        },
        tick: function() {
            const position = effectiveCrossfader();
            const loaded = groups.filter(g => key(g) !== null && now() >= (this.blockedUntil[g] || 0));
            const candidates = loaded.filter(group => {
                if (!audible(group)) return false;
                const side = get(group, "orientation");
                return !(side === 0 && position >= 1 || side === 2 && position <= -1);
            });
            const preferredSide = position > 0 ? 2 : 0;
            const main = candidates.find(g => get(g, "orientation") === preferredSide) || candidates[0];
            const desired = new Map();
            // Only the track playing in MAIN receives a temporary color.
            // A cloned track still has just one color in the library.
            if (main) desired.set(key(main), {group: main, color: mainColor});
            for (const track of this.marks.keys()) {
                if (!desired.has(track)) this.restore(track);
            }
            for (const [track, target] of desired) {
                const current = get(target.group, "track_color");
                if (!validColor(current)) continue;
                const mark = this.marks.get(track);
                if (mark && mark.applied === target.color) continue;
                // Preserve the original color for restoration after playback.
                // An unmarked track that already has the highlight color kept it after being
                // unloaded while highlighted. Its real color is unknown, so clear it afterwards.
                const original = mark && current === mark.applied ? mark.original
                    : current === mainColor ? -1 : current;
                this.marks.set(track, {original, applied: target.color});
                if (current !== target.color) set(target.group, target.color);
            }
        },
        stop: function() {
            if (this.timer) engine.stopTimer(this.timer);
            this.timer = 0;
            for (const track of this.marks.keys()) this.restore(track);
            this.blockedUntil = {};
        }
    };
}

NumarkMixtrackGo.mainTrackHighlight = createMainTrackHighlight(engine, settings.playingTrackColorHighlight);

/**
 * Ramp the playback speed on Play/Pause like a turntable motor.
 * @param {MixxxEngine} engine
 * @param {DeckGroup} group
 * @param {number} durationMs
 * @param {() => void} onStarted Called when the deck has reached its normal speed.
 * @param {() => number} now
 */
function createVinylTransport(engine, group, durationMs, onStarted, now = Date.now) {
    const get = control => engine.getValue(group, control);
    const set = (control, value) => engine.setValue(group, control, value);
    const normalRate = () => {
        const ratio = get("rate_ratio");
        return (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) *
            (get("reverse") === 1 ? -1 : 1);
    };
    return {
        timer: 0,
        /** @type {"in" | "out" | null} */
        direction: null,
        speed: 0,
        cancel: function(stop = false) {
            if (!this.direction) return;
            if (this.timer) engine.stopTimer(this.timer);
            this.timer = 0;
            this.direction = null;
            if (stop) set("play", 0);
            set("scratch2_enable", 0);
            set("scratch2", 0);
        },
        toggle: function() {
            if (get("track_loaded") !== 1) {
                this.cancel();
                return;
            }
            // Do not take over a platter being manually scratched.
            if (!this.direction && get("scratch2_enable") === 1) return;
            const playing = get("play") === 1;
            const starting = this.direction ? this.direction === "out" : !playing;
            const from = this.direction ? this.speed : (playing ? normalRate() : 0);
            if (this.timer) engine.stopTimer(this.timer);
            this.timer = 0;
            this.direction = starting ? "in" : "out";
            this.speed = from;
            if (durationMs === 0) {
                set("play", starting ? 1 : 0);
                this.cancel();
                return;
            }
            set("scratch2", from);
            set("scratch2_enable", 1);
            if (starting && !playing) set("play", 1);
            const started = now();
            this.timer = engine.beginTimer(10, () => {
                if (get("track_loaded") !== 1 || get("play") !== 1 ||
                    get("scratch2_enable") !== 1) {
                    this.cancel();
                    return;
                }
                const progress = Math.min(1, Math.max(0, (now() - started) / durationMs));
                const target = starting ? normalRate() : 0;
                this.speed = from + (target - from) * progress;
                set("scratch2", this.speed);
                if (progress === 1) {
                    this.cancel(!starting);
                    if (starting) onStarted();
                }
            });
        }
    };
}

/**
 * Required function.
 * Sets the leds, instantiates the 2 deck objects and sets Mixxx with the controls values of the controller.
 */
NumarkMixtrackGo.init = function() {

    // to disable the lights demo, from npredella@mixxxforums
    midi.sendSysexMsg(IdentityRequestSysex, IdentityRequestSysex.length);

    this.deck = new components.ComponentContainer();
    NumarkMixtrackGo.leftDeck = new NumarkMixtrackGo.Deck(0, 1);
    NumarkMixtrackGo.rightDeck = new NumarkMixtrackGo.Deck(1, 2);
    NumarkMixtrackGo.crossFader.activePadDeck = null;
    NumarkMixtrackGo.crossFader.hardLockSide = null;
    NumarkMixtrackGo.crossFader.updateActivePadDeck(engine.getValue("[Master]", "crossfader"));
    // Initialize sampler volume by normalized knob position.
    for (let i = 1; i <= 8; i++) {
        engine.setParameter(`[Sampler${i}]`, "volume", i === 1 || i === 5 ? 0.7 : 0.4);
    }
    NumarkMixtrackGo.autoNext.init();
    NumarkMixtrackGo.mainTrackHighlight.start();
    // Smart Sync startup state is configurable; the two-SYNC hold still toggles it.
    if (settings.smartSyncEnabledByDefault && !NumarkMixtrackGo.smartSync.enabled) NumarkMixtrackGo.smartSync.toggle();

    // https://github.com/mixxxdj/mixxx/wiki/Serato%20sysex
    midi.sendSysexMsg(ControllerStatusSysex, ControllerStatusSysex.length);

    // The initial LED setting needs to be started after the end of the lights demo
    // stopping event in the controller or that event will turn off LEDs that were already set.
    // I very rarely see this and i can't currently find a way to consistently
    // reproduce it.
    // As far as i know, there is no way to listen for the end of that event so
    // we go for a lazy start of the led setting routine  with a generous 2000ms delay.
    // A user setting is added for further tuning in the odd chance this
    // is happening with device unit specific variation or an unforeseen use case.
    engine.beginTimer(settings.initialLEDSettingDelay * 1000, () => {
        NumarkMixtrackGo.leftDeck.setDeckStartLeds();
        NumarkMixtrackGo.rightDeck.setDeckStartLeds();
        refreshFadeFxLed();
    }, true);

    // Fade FX and the manual Filter knobs share super1; keep it writable without pickup.
    // LOW retains its original soft takeover behavior.
    engine.softTakeover("[QuickEffectRack1_[Channel1]]", "super1", false);
    engine.softTakeover("[QuickEffectRack1_[Channel2]]", "super1", false);
    engine.softTakeover("[EqualizerRack1_[Channel1]_Effect1]", "parameter1", true);
    engine.softTakeover("[EqualizerRack1_[Channel2]_Effect1]", "parameter1", true);
};

// Optional fallback player: starts the next library track on Deck 1 after
// three seconds of silence following the natural end of a track.
// Auto Next follows the highlighted library row, not the currently loaded song.
// Both decks share the library selection, but have independent end-of-track timers.
NumarkMixtrackGo.autoNext = {
    decks: {},

    makeDeck: function(deckNumber, delayMs) {
        return {
            group: "[Channel" + deckNumber + "]",
            deckNumber: deckNumber,
            delayMs: delayMs,
            pollMs: 200,
            endToleranceSeconds: 1.5,
            monitorTimer: 0,
            pendingTimer: 0,
            inhibitManualStop: false,
            wasPlaying: false,
            nearEndWhilePlaying: false,
            pendingDuration: 0,

            cancelPending: function() {
                if (this.pendingTimer) {
                    engine.stopTimer(this.pendingTimer);
                    this.pendingTimer = 0;
                }
            },

            // A deliberate stop near the end of a track must not start the next one.
            suppress: function() {
                this.cancelPending();
                this.inhibitManualStop = true;
                this.wasPlaying = false;
                this.nearEndWhilePlaying = false;
            },

            init: function() {
                const deck = this;
                this.monitorTimer = engine.beginTimer(this.pollMs, function() {
                    deck.check();
                });
            },

            shutdown: function() {
                this.cancelPending();
                if (this.monitorTimer) {
                    engine.stopTimer(this.monitorTimer);
                    this.monitorTimer = 0;
                }
            },

            schedule: function(duration) {
                if (this.pendingTimer) {
                    return;
                }
                this.pendingDuration = duration;
                this.nearEndWhilePlaying = false;
                const deck = this;
                console.log("Mixtrack Go Auto Next: deck " + this.deckNumber +
                    " ended; waiting " + (this.delayMs / 1000) + " seconds");
                this.pendingTimer = engine.beginTimer(this.delayMs, function() {
                    deck.pendingTimer = 0;
                    if (deck.inhibitManualStop ||
                        engine.getValue(deck.group, "track_loaded") !== 1 ||
                        engine.getValue(deck.group, "play") !== 0 ||
                        engine.getValue(deck.group, "duration") !== deck.pendingDuration) {
                        console.log("Mixtrack Go Auto Next: deck " + deck.deckNumber +
                            " cancelled due to state change");
                        return;
                    }
                    const otherGroup = deck.deckNumber === 1 ?
                        "[Channel2]" : "[Channel1]";
                    if (engine.getValue(otherGroup, "track_loaded") === 1 &&
                        engine.getValue(otherGroup, "play") === 1) {
                        console.log("Mixtrack Go Auto Next: deck " + deck.deckNumber +
                            " skipped because the other deck is playing");
                        deck.wasPlaying = false;
                        return;
                    }

                    deck.wasPlaying = false;
                    console.log("Mixtrack Go Auto Next: loading next library track on deck " +
                        deck.deckNumber);
                    script.triggerControl("[Playlist]", "SelectNextTrack");
                    NumarkMixtrackGo.mainTrackHighlight.beforeReplace(deck.group);
                    script.triggerControl(deck.group, "LoadSelectedTrackAndPlay");
                }, true);
            },

            check: function() {
                const loaded = engine.getValue(this.group, "track_loaded") === 1;
                const playing = engine.getValue(this.group, "play") === 1;
                const position = engine.getValue(this.group, "playposition");
                const duration = engine.getValue(this.group, "duration");

                // The playhead may reset as soon as the track finishes.
                if (this.wasPlaying && !playing && this.nearEndWhilePlaying &&
                    !this.inhibitManualStop && loaded && duration > 0) {
                    this.schedule(duration);
                }

                if (this.pendingTimer) {
                    if (playing || !loaded || duration !== this.pendingDuration) {
                        this.cancelPending();
                    }
                    this.wasPlaying = playing;
                    return;
                }

                if (!loaded || duration <= 0) {
                    this.nearEndWhilePlaying = false;
                    this.inhibitManualStop = false;
                    this.wasPlaying = false;
                    return;
                }

                if (playing) {
                    this.inhibitManualStop = false;
                    const secondsLeft = duration * (1 -
                        Math.min(1, Math.max(0, position)));
                    this.nearEndWhilePlaying = secondsLeft <= this.endToleranceSeconds;
                } else if (!this.wasPlaying) {
                    this.nearEndWhilePlaying = false;
                }

                this.wasPlaying = playing;
            }
        };
    },

    init: function() {
        const delaySeconds = settings.autoNextDelaySeconds;
        const delayMs = delaySeconds * 1000;

        [1, 2].forEach(function(deckNumber) {
            const enabled = deckNumber === 1 ? settings.autoNextLeftDeck : settings.autoNextRightDeck;
            console.log("Mixtrack Go Auto Next: deck " + deckNumber + " " +
                (enabled ? "enabled" : "disabled") + " (delay=" + delaySeconds + "s)");
            if (enabled) {
                const deck = NumarkMixtrackGo.autoNext.makeDeck(deckNumber, delayMs);
                NumarkMixtrackGo.autoNext.decks[deckNumber] = deck;
                deck.init();
            }
        });
    },

    shutdown: function() {
        Object.keys(this.decks).forEach(function(deckNumber) {
            NumarkMixtrackGo.autoNext.decks[deckNumber].shutdown();
        });
        this.decks = {};
    }
};

/**
 * Required function.
 * Stops every timer, restores temporary values and turns off the LEDs.
 */
NumarkMixtrackGo.shutdown = function() {
    NumarkMixtrackGo.mainTrackHighlight.stop();
    if (isFadeFxOn) resetFadeFxFilters();
    NumarkMixtrackGo.smartSync.stop();
    NumarkMixtrackGo.syncButtons.stop();
    NumarkMixtrackGo.handoff.cancel();
    NumarkMixtrackGo.pitchRecovery.stop();
    [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck].forEach(deck => {
        if (!deck) return;
        deck.modeLedRefresh.stop();
        if (deck.playFadeButton.tapTimer) engine.stopTimer(deck.playFadeButton.tapTimer);
        if (deck.playFadeButton.holdTimer) engine.stopTimer(deck.playFadeButton.holdTimer);
        deck.playFadeButton.tapTimer = 0;
        deck.playFadeButton.holdTimer = 0;
        deck.playFadeButton.playHeld = false;
        deck.loadButton.stop();
        // Restore the channel volume if a Play/Pause fade is still running.
        deck.cancelPlayFade();
        deck.cancelPhaseConfirm();
        cancelPendingDeckLoad(engine, deck.playFadeButton);
        deck.vinylTransport.cancel();
    });
    NumarkMixtrackGo.autoNext.shutdown();
    NumarkMixtrackGo.led.setAllOff();
    NumarkMixtrackGo.led.setAllShiftOff();
};

// Browse encoder: context-sensitive library navigation and Preview controls.
// Left MODE/SHIFT + encoder press changes the focused library panel.
const libraryFocusSidebar = 2;
const libraryFocusTracks = 3;
const previewDeckGroup = "[PreviewDeck1]";
const previewSeekStep = 0.08;

NumarkMixtrackGo.browseEncoder = {
    leftShiftHeld: false,
    pressed: false,
    normalPushHeld: false,
    shiftedPushHeld: false,
    shiftPressHandled: false,
    shiftedBrowseFraction: 0,
    pendingPushTimer: 0,

    cancelPendingPush: function() {
        if (this.pendingPushTimer !== 0) {
            engine.stopTimer(this.pendingPushTimer);
            this.pendingPushTimer = 0;
        }
    },

    switchLibraryFocus: function() {
        if (this.shiftPressHandled) {
            return;
        }
        this.shiftPressHandled = true;
        this.cancelPendingPush();
        const focused = engine.getValue("[Library]", "focused_widget");
        engine.setValue("[Library]", "focused_widget",
            focused === libraryFocusSidebar ? libraryFocusTracks : libraryFocusSidebar);
    },

    input: function(_channel, control, value, status) {
        const controls = NumarkMixtrackGo.controls;
        const isRotate = status === controls.browse_encoder_rotate[0] &&
            (control === controls.browse_encoder_rotate[1] ||
             control === controls.browse_encoder_rotate_shift[1]);

        if (isRotate) {
            const direction = value === 127 ? -1 : 1;
            const shifted = this.leftShiftHeld ||
                control === controls.browse_encoder_rotate_shift[1];
            if (this.shiftedPushHeld || this.shiftPressHandled) {
                return;
            }
            if (engine.getValue(previewDeckGroup, "play") === 1) {
                if (shifted) {
                    return;
                }
                const position = engine.getValue(previewDeckGroup, "playposition");
                engine.setValue(previewDeckGroup, "playposition",
                    Math.max(0, Math.min(1, position + direction * previewSeekStep)));
            } else if (shifted &&
                       engine.getValue("[Library]", "focused_widget") === libraryFocusTracks) {
                for (let i = 0; i < 3; i++) {
                    engine.setValue("[Library]", "MoveVertical", direction);
                }
            } else if (!shifted) {
                this.shiftedBrowseFraction = 0;
                engine.setValue("[Library]", "MoveVertical", direction);
            }
            return;
        }

        const isPress = (status & 0xF0) === 0x90 && value > 0;
        if (control === controls.browse_encoder_push_shift[1]) {
            this.shiftedPushHeld = isPress;
            this.pressed = this.normalPushHeld || this.shiftedPushHeld;
            if (isPress) {
                this.switchLibraryFocus();
            } else if (!this.normalPushHeld) {
                this.shiftPressHandled = false;
            }
            return;
        }
        if (control !== controls.browse_encoder_push_on[1]) {
            return;
        }

        this.normalPushHeld = isPress;
        this.pressed = this.normalPushHeld || this.shiftedPushHeld;
        if (!isPress) {
            if (!this.shiftedPushHeld) {
                this.shiftPressHandled = false;
            }
            return;
        }

        if (this.leftShiftHeld || this.shiftedPushHeld) {
            this.switchLibraryFocus();
            return;
        }
        if (this.shiftPressHandled) {
            return;
        }

        this.cancelPendingPush();
        const self = this;
        this.pendingPushTimer = engine.beginTimer(350, function() {
            self.pendingPushTimer = 0;
            if (self.shiftPressHandled || self.leftShiftHeld || self.shiftedPushHeld) {
                return;
            }
            if (engine.getValue("[Library]", "focused_widget") === libraryFocusSidebar) {
                script.triggerControl("[Library]", "GoToItem");
            } else {
                script.triggerControl(previewDeckGroup, "LoadSelectedTrackAndPlay");
            }
        }, true);
    },
};

// Long-held MODE emits a separate Shift note on each deck.
// Only the opposite deck's held Shift permits a pad mode change.
NumarkMixtrackGo.modeShiftHeld = [false, false];

/**
 * Mode LED states in the order Hot Cue, Loops, Sampler, Stems.
 * FX uses the Loops and Sampler LEDs, as in the original mapping.
 * @param {number} mode
 * @returns {boolean[]}
 */
const modeLedStates = mode => [
    mode === PadMode.HOTCUE,
    mode === PadMode.LOOPS || mode === PadMode.FX,
    mode === PadMode.FX || mode === PadMode.SAMPLER,
    mode === PadMode.STEMS,
];

/**
 * Redraw the mode LEDs after the controller firmware has changed them.
 * @param {MixxxEngine} engine
 * @param {() => void} render
 */
function createModeLedRefresh(engine, render) {
    return {
        timer: 0,
        stop: function() {
            if (this.timer) engine.stopTimer(this.timer);
            this.timer = 0;
        },
        shift: function(held) {
            this.stop();
            render();
            // Firmware may restore its own LED state just after the MIDI event.
            if (held) {
                this.timer = engine.beginTimer(100, render);
            } else {
                this.timer = engine.beginTimer(50, () => {
                    this.timer = 0;
                    render();
                }, true);
            }
        }
    };
}

NumarkMixtrackGo.rightShift = {
    input: function(_channel, _control, value, status) {
        NumarkMixtrackGo.modeShiftHeld[1] = (status & 0xF0) === 0x90 && value > 0;
        if (NumarkMixtrackGo.rightDeck) {
            NumarkMixtrackGo.rightDeck.modeLedRefresh.shift(NumarkMixtrackGo.modeShiftHeld[1]);
        }
    },
};

// Preserve the left Shift's existing library encoder behavior.
NumarkMixtrackGo.leftShift = {
    input: function(_channel, _control, value, status) {
        const encoder = NumarkMixtrackGo.browseEncoder;
        encoder.leftShiftHeld = (status & 0xF0) === 0x90 && value > 0;
        NumarkMixtrackGo.modeShiftHeld[0] = encoder.leftShiftHeld;
        if (NumarkMixtrackGo.leftDeck) {
            NumarkMixtrackGo.leftDeck.modeLedRefresh.shift(encoder.leftShiftHeld);
        }
        if (encoder.leftShiftHeld &&
            (encoder.normalPushHeld || encoder.pendingPushTimer !== 0)) {
            encoder.switchLibraryFocus();
        } else if (!encoder.leftShiftHeld && !encoder.pressed) {
            encoder.shiftPressHandled = false;
        }
    },
};

// Shift + SYNC on either deck controls all eight Mixxx sampler slots.
NumarkMixtrackGo.samplerSyncAll = new components.Button({
    input: function(_channel, _control, value) {
        if (value !== 127) {
            return;
        }
        const enable = engine.getValue("[Sampler1]", "sync_mode") === 0 ? 1 : 0;
        for (let i = 1; i <= 8; i++) {
            engine.setValue(`[Sampler${i}]`, "sync_mode", enable);
        }
    },
});

// Shift + Fade FX: changes the Fade FX effect (the Quick Effect chain preset of both channels)
NumarkMixtrackGo.fadeFxShift = new components.Button({
    input: function(_channel, _control, value) {
        if (value === 127) {
            script.triggerControl("[QuickEffectRack1_[Channel1]]", "next_chain_preset");
            script.triggerControl("[QuickEffectRack1_[Channel2]]", "next_chain_preset");
        }
    },
});
const fadeFxGroups = ["[QuickEffectRack1_[Channel1]]", "[QuickEffectRack1_[Channel2]]"];

const setFadeFxFilters = (values) => {
    fadeFxGroups.forEach((group, index) => engine.setValue(group, "super1", values[index]));
};

const resetFadeFxFilters = () => setFadeFxFilters([0.5, 0.5]);

// The Quick Effect must be active and fully wet for the manual filter to be audible.
const enableManualQuickEffect = (group) => {
    const slot = group.slice(0, -1) + "_Effect1]";
    if (engine.getValue(group, "enabled") !== 1) engine.setValue(group, "enabled", 1);
    if (engine.getValue(group, "mix") !== 1) engine.setValue(group, "mix", 1);
    if (engine.getValue(slot, "loaded") && !engine.getValue(slot, "enabled")) {
        engine.setValue(slot, "enabled", 1);
    }
};

const logManualQuickEffect = (group, value) => {
    const slot = group.slice(0, -1) + "_Effect1]";
    console.log("Mixtrack Go Filter/Low: " + group +
        " MIDI=" + value +
        " super1=" + engine.getValue(group, "super1") +
        " enabled=" + engine.getValue(group, "enabled") +
        " mix=" + engine.getValue(group, "mix") +
        " preset=" + engine.getValue(group, "loaded_chain_preset") +
        " slotLoaded=" + engine.getValue(slot, "loaded") +
        " slotEnabled=" + engine.getValue(slot, "enabled"));
};

const fadeFxBothPlaying = () =>
    engine.getValue("[Channel1]", "play") !== 0 &&
    engine.getValue("[Channel2]", "play") !== 0;

/**
 * Opposite filter positions for the two decks.
 * @param {number} position MIDI value, 0 to 127
 * @param {boolean} movingLeft
 * @returns {[number, number]}
 */
function fadeFxValues(position, movingLeft) {
    // Gentle at both edges, strongest near the midpoint.
    const progress = position / 127;
    const maxDepth = 0.7;
    const depth = maxDepth * Math.pow(Math.sin(Math.PI * progress), 2);
    const low = 0.5 - depth * 0.5;
    const high = 0.5 + depth * 0.5;
    return movingLeft ? [low, high] : [high, low];
}

NumarkMixtrackGo.fadeFx = new components.Button({
    input: function(_channel, control, value) {
        if (control !== NumarkMixtrackGo.controls.fadefx[1] || value !== 127) return;

        isFadeFxOn = !isFadeFxOn;
        resetFadeFxFilters();
        refreshFadeFxLed();
    },
});

/**
 * Return a tempo-synced deck to its previous rate after it becomes the active deck.
 * @param {MixxxEngine} engine
 * @param {() => number} now
 */
function createPitchRecovery(engine, now = Date.now) {
    const groups = DECK_GROUPS;
    /**
     * @typedef {{targetRate: number, startRate: number | null, startedAt: number, timer: number}} RecoveryState
     * @type {(RecoveryState | null)[]}
     */
    const states = [null, null];
    // Rates to return to once a tempo-synced monitor deck becomes the active deck.
    /** @type {(number | null)[]} */
    const prepared = [null, null];
    const get = (group, key) => engine.getValue(group, key);
    const set = (group, key, value) => engine.setValue(group, key, value);
    const cancel = group => {
        const index = groups.indexOf(group);
        if (index < 0) return;
        prepared[index] = null;
        const state = states[index];
        if (!state) return;
        engine.stopTimer(state.timer);
        states[index] = null;
    };
    return {
        start: function(group, originalRate) {
            const index = groups.indexOf(group);
            if (index < 0 || NumarkMixtrackGo.crossFader.activePadDeck !== index ||
                !Number.isFinite(originalRate)) return;
            cancel(group);
            /** @type {RecoveryState} */
            const state = {targetRate: originalRate, startRate: null, startedAt: 0, timer: 0};
            states[index] = state;
            state.timer = engine.beginTimer(20, () => {
                if (states[index] !== state) return;
                const currentRate = get(group, "rate");
                if (!Number.isFinite(currentRate)) {
                    cancel(group);
                    return;
                }
                if (state.startRate === null) {
                    state.startRate = currentRate;
                    state.startedAt = now();
                    if (Math.abs(currentRate - state.targetRate) < 0.00001) {
                        set(group, "rate", state.targetRate);
                        cancel(group);
                        return;
                    }
                }
                const progress = Math.min(1, (now() - state.startedAt) / 30000);
                set(group, "rate",
                    state.startRate + (state.targetRate - state.startRate) * smoothstep(progress));
                if (progress >= 1) {
                    set(group, "rate", state.targetRate);
                    cancel(group);
                }
            });
        },
        prepare: function(group, originalRate) {
            const index = groups.indexOf(group);
            if (index < 0 || !Number.isFinite(originalRate)) return;
            // Repeated syncs before the handoff must keep the first, unsynced rate.
            if (prepared[index] === null) prepared[index] = originalRate;
        },
        activate: function(group) {
            const index = groups.indexOf(group);
            const rate = prepared[index];
            if (index < 0 || rate === null) return;
            this.start(group, rate);
        },
        /**
         * @param {DeckGroup} group
         * @returns {boolean} The deck was tempo-synced and waits for the handoff.
         */
        isPrepared: group => prepared[groups.indexOf(group)] !== null,
        // Keep the tempo steady while both decks are audible; activate() continues later.
        hold: function(group) {
            const index = groups.indexOf(group);
            const state = index < 0 ? null : states[index];
            if (!state) return;
            cancel(group);
            prepared[index] = state.targetRate;
        },
        cancel,
        stop: function() {
            groups.forEach(cancel);
        }
    };
}

/**
 * Return a deck to the original tempo of its track.
 * @param {MixxxEngine} engine
 * @param {ReturnType<typeof createPitchRecovery>} pitchRecovery
 * @param {DeckGroup} group
 */
function resetDeckTempo(engine, pitchRecovery, group) {
    // With Sync Lock, this change would also move the tempo of the other deck.
    if (engine.getValue(group, "sync_mode") > 0) return;
    pitchRecovery.cancel(group);
    engine.setValue(group, "rate", 0);
}

/**
 * Finish a handoff after the crossfader has rested at an edge. Until then both decks play at
 * the same tempo, because Mixxx cannot match the phase to a stopped deck. Then the silent deck
 * stops at its original tempo and the active deck returns to its own tempo.
 * @param {MixxxEngine} engine
 * @param {ReturnType<typeof createPitchRecovery>} pitchRecovery
 * @param {(deckIndex: number) => void} stopDeck
 * @param {number} delayMs
 */
function createHandoff(engine, pitchRecovery, stopDeck, delayMs) {
    let timer = 0;
    /** @type {number | null} Deck that was playing when the edge was reached */
    let deckToStop = null;
    const cancel = () => {
        if (timer) engine.stopTimer(timer);
        timer = 0;
        deckToStop = null;
    };
    return {
        cancel,
        /** @param {number} activeIndex */
        edgeReached: function(activeIndex) {
            cancel();
            const monitorIndex = 1 - activeIndex;
            if (settings.stopMonitorDeckOnActivation &&
                engine.getValue(DECK_GROUPS[monitorIndex], "play") === 1) deckToStop = monitorIndex;
            const finish = () => {
                timer = 0;
                const index = deckToStop;
                deckToStop = null;
                if (index !== null) {
                    stopDeck(index);
                    resetDeckTempo(engine, pitchRecovery, DECK_GROUPS[index]);
                }
                pitchRecovery.activate(DECK_GROUPS[activeIndex]);
            };
            if (delayMs === 0) finish();
            else timer = engine.beginTimer(delayMs, finish, true);
        },
        /**
         * @param {number} deckIndex
         * @param {number | null} activeIndex
         */
        deckStopped: function(deckIndex, activeIndex) {
            // If this deck is started again before the delay ends, do not stop it.
            if (deckToStop === deckIndex) deckToStop = null;
            if (activeIndex !== null && activeIndex !== deckIndex) {
                pitchRecovery.activate(DECK_GROUPS[activeIndex]);
            }
        },
    };
}

/**
 * Match the monitor deck's tempo to the active deck before a crossfader handoff.
 * @param {MixxxEngine} engine
 * @param {ReturnType<typeof createLeds>} led
 * @param {(group: string, control: string) => void} trigger
 * @param {ReturnType<typeof createPitchRecovery>} pitchRecovery
 */
function createSmartSync(engine, led, trigger, pitchRecovery) {
    const groups = DECK_GROUPS;
    const get = (group, key) => engine.getValue(group, key);
    const set = (group, key, value) => engine.setValue(group, key, value);
    const activeGroup = () => {
        const index = NumarkMixtrackGo.crossFader.activePadDeck;
        return index === 0 || index === 1 ? groups[index] : null;
    };
    const activeOrientation = () => {
        const group = activeGroup();
        return group ? get(group, "orientation") : null;
    };
    const effectivePosition = value =>
        toEffectivePosition(value / MIDI_MAX * 2 - 1, isCrossfaderReversed());
    return {
        enabled: false,
        timer: 0,
        /** @type {number | null} */
        position: null,
        blink: true,
        refreshLed: function(index) {
            const group = groups[index];
            if (this.enabled) {
                if (this.blink) led.set("sync", "bright", index);
                else led.set("sync", "off", index);
            } else if (get(group, "sync_mode") > 0 || get(group, "sync_enabled")) {
                led.set("sync", "bright", index);
            } else {
                led.set("sync", "dim", index);
            }
        },
        refreshLeds: function() {
            groups.forEach((_group, index) => this.refreshLed(index));
        },
        stop: function() {
            if (this.timer) engine.stopTimer(this.timer);
            this.timer = 0;
            this.enabled = false;
            pitchRecovery.stop();
            this.refreshLeds();
        },
        toggle: function() {
            if (this.enabled) {
                this.stop();
                return;
            }
            groups.forEach(group => {
                if (get(group, "sync_mode") > 0) set(group, "sync_mode", 0);
            });
            this.enabled = true;
            if (this.position === null) {
                this.position = Math.round((get("[Master]", "crossfader") + 1) * 127 / 2);
            }
            this.blink = true;
            this.refreshLeds();
            this.timer = engine.beginTimer(250, () => {
                this.blink = get("[App]", "indicator_500ms") !== 0;
                this.refreshLeds();
            });
            this.checkCurrentPosition();
        },
        sync: function() {
            const main = activeGroup();
            if (!main) return;
            const monitor = groups[main === groups[0] ? 1 : 0];
            if (get(main, "play") !== 1) return;
            // Auto-play starts the monitor deck only at the handoff, after this threshold,
            // so a loaded, stopped deck has to receive the tempo in advance.
            if (get(monitor, "play") !== 1 &&
                !(settings.autoPlayOnActiveDeckSwitch && get(monitor, "track_loaded") === 1)) return;
            const referenceBpm = get(main, "bpm");
            const monitorBpm = get(monitor, "bpm");
            if (!isTempoCompatible(referenceBpm, monitorBpm, settings.smartSyncMaxPercent)) return;
            const originalRate = get(monitor, "rate");
            if (!Number.isFinite(originalRate)) return;
            pitchRecovery.hold(main);
            trigger(monitor, "beatsync_tempo");
            // Align beats while the monitor deck is still quiet. Mixxx ignores phase requests
            // for a stopped deck; with Auto-play its phase is aligned when it starts.
            if (get(monitor, "play") === 1) trigger(monitor, "beatsync_phase");
            pitchRecovery.prepare(monitor, originalRate);
        },
        checkCurrentPosition: function() {
            if (hasLeftSide(activeOrientation(), effectivePosition(this.position))) this.sync();
        },
        /**
         * @param {number} index
         * @returns {boolean} This deck was matched for a transition that is still in progress.
         */
        controlsTempo: function(index) {
            return this.enabled && pitchRecovery.isPrepared(groups[index]) &&
                hasLeftSide(activeOrientation(), effectivePosition(this.position));
        },
        /** @param {number} index Deck that has just started */
        deckStarted: function(index) {
            if (!this.enabled) return;
            if (NumarkMixtrackGo.crossFader.activePadDeck === index) trigger(groups[index], "beatsync_phase");
            // A monitor deck started in the middle of a transition missed the threshold.
            else this.checkCurrentPosition();
        },
        /** @param {number} index Started deck that now runs at its normal speed */
        confirmPhase: function(index) {
            if (!this.enabled || !groups.every(group => get(group, "play") === 1) ||
                engine.isScratching(index + 1)) return;
            if (NumarkMixtrackGo.crossFader.activePadDeck === index ||
                hasLeftSide(activeOrientation(), effectivePosition(this.position))) {
                trigger(groups[index], "beatsync_phase");
            }
        },
        setPosition: function(value, activeDeck = NumarkMixtrackGo.crossFader.activePadDeck) {
            const previous = this.position;
            this.position = value;
            if (!this.enabled || previous === null || previous === value ||
                (activeDeck !== 0 && activeDeck !== 1)) return;
            const group = groups[activeDeck];
            const orientation = get(group, "orientation");
            if (!hasLeftSide(orientation, effectivePosition(previous)) &&
                hasLeftSide(orientation, effectivePosition(value))) this.sync();
        }
    };
}
/**
 * SYNC buttons: press for Beat Sync, hold one for Sync Lock, hold both for Smart Sync.
 * With Smart Sync, three quick presses on the monitor deck reset its tempo.
 * @param {MixxxEngine} engine
 * @param {(group: string, control: string) => void} trigger
 * @param {ReturnType<typeof createSmartSync>} smartSync
 * @param {ReturnType<typeof createPitchRecovery>} pitchRecovery
 * @param {() => number} now
 */
function createSyncButtons(engine, trigger, smartSync, pitchRecovery, now = Date.now) {
    const groups = DECK_GROUPS;
    const down = [false, false];
    const pressedAt = [0, 0];
    const releasedAt = [0, 0];
    const pressCount = [0, 0];
    let chord = false;
    let holdTimer = 0;
    const setSyncLock = enabled => {
        if (enabled) smartSync.stop();
        const activeDeck = NumarkMixtrackGo.crossFader.activePadDeck;
        const leader = activeDeck === 0 || activeDeck === 1 ? activeDeck : 0;
        groups.forEach((group, index) => {
            const mode = !enabled ? 0 : index === leader ? 2 : 1;
            engine.setValue(group, "sync_mode", mode);
        });
        smartSync.refreshLeds();
    };
    const updateLeader = () => {
        if (!groups.some(group => engine.getValue(group, "sync_mode") > 0)) return;
        const leader = NumarkMixtrackGo.crossFader.activePadDeck;
        if (leader !== 0 && leader !== 1) return;
        groups.forEach((group, index) => {
            engine.setValue(group, "sync_mode", index === leader ? 2 : 1);
        });
        smartSync.refreshLeds();
    };
    return {
        stop: function() {
            if (holdTimer) engine.stopTimer(holdTimer);
            holdTimer = 0;
            down[0] = false;
            down[1] = false;
            chord = false;
        },
        updateLeader,
        input: function(_channel, _control, value, status, deckGroup) {
            const index = groups.indexOf(deckGroup);
            const pressed = (status & 0xF0) === 0x90 && value > 0;
            if (index < 0 || down[index] === pressed) return;
            down[index] = pressed;
            if (pressed) {
                pressedAt[index] = now();
                if (now() - releasedAt[index] > SYNC_SERIES_MS) pressCount[index] = 0;
                if (down.every(Boolean) && !chord) {
                    chord = true;
                    pressCount.fill(0);
                    holdTimer = engine.beginTimer(1000, () => {
                        holdTimer = 0;
                        if (down.every(Boolean)) smartSync.toggle();
                    }, true);
                }
                return;
            }
            if (chord) {
                if (holdTimer) engine.stopTimer(holdTimer);
                holdTimer = 0;
                if (!down.some(Boolean)) chord = false;
                return;
            }
            const group = groups[index];
            if (now() - pressedAt[index] >= 1000) {
                pressCount[index] = 0;
                // Smart Sync and Sync Lock are mutually exclusive.
                if (!smartSync.enabled) {
                    setSyncLock(!groups.every(item => engine.getValue(item, "sync_mode") > 0));
                }
                return;
            }
            releasedAt[index] = now();
            pressCount[index]++;
            if (pressCount[index] >= SYNC_RESET_PRESSES) {
                pressCount[index] = 0;
                if (smartSync.enabled && index !== NumarkMixtrackGo.crossFader.activePadDeck) {
                    resetDeckTempo(engine, pitchRecovery, group);
                    return;
                }
            }
            pitchRecovery.cancel(group);
            trigger(group, "beatsync");
        }
    };
}

NumarkMixtrackGo.pitchRecovery = createPitchRecovery(engine);
NumarkMixtrackGo.smartSync = createSmartSync(
    engine, NumarkMixtrackGo.led,
    // script.triggerControl keeps the control at 1 for 200 ms, and Mixxx ignores
    // another trigger during that time. Reset it at once so no request is lost.
    (group, control) => {
        engine.setValue(group, control, 1);
        engine.setValue(group, control, 0);
    },
    NumarkMixtrackGo.pitchRecovery
);
NumarkMixtrackGo.handoff = createHandoff(engine, NumarkMixtrackGo.pitchRecovery, index => {
    const deck = getDecks()[index];
    if (deck) deck.stopForMonitor();
}, settings.monitorStopDelaySeconds * 1000);
NumarkMixtrackGo.syncButtons = createSyncButtons(
    engine,
    (group, control) => script.triggerControl(group, control),
    NumarkMixtrackGo.smartSync,
    NumarkMixtrackGo.pitchRecovery
);

/**
 * Check whether a deck is on the less favored side. Updates the hysteresis state.
 * @param {DeckGroup} group
 * @returns {boolean}
 */
function isHardLockMonitor(group) {
    const position = effectiveCrossfader();
    const side = engine.getValue(group, "orientation");
    const fader = NumarkMixtrackGo.crossFader;
    fader.hardLockSide = hardLockFavoredSide(fader.hardLockSide, position);
    return (side === 0 || side === 2) && side !== fader.hardLockSide;
}

/**
 * Resolve the main deck without changing transport or the opposite pad bank.
 * @returns {number} Deck index
 */
function modeKeyTargetDeck() {
    const groups = DECK_GROUPS;
    const position = effectiveCrossfader();
    const playing = groups.map(group => engine.getValue(group, "track_loaded") === 1 &&
        engine.getValue(group, "play") === 1);
    const preferred = deckIndexForSide(position > 0 ? 2 : 0);
    if (playing[0] !== playing[1]) return playing[0] ? 0 : 1;
    if (position === 0 && NumarkMixtrackGo.crossFader.activePadDeck !== null)
        return NumarkMixtrackGo.crossFader.activePadDeck;
    return preferred < 0 ? 0 : preferred;
}

function selectModeKey(mode) {
    const deck = getDecks()[modeKeyTargetDeck()];
    if (deck) deck.selectPadMode(mode);
}

/**
 * One crossfader movement, described before any control changes.
 * @typedef {object} CrossfaderMove
 * @property {number} value MIDI value, 0 to 127
 * @property {number} previous Previous MIDI value
 * @property {number} position Mixxx crossfader position, -1 to 1
 * @property {number} effective Position after applying the Mixxx reverse option
 * @property {number} previousEffective
 * @property {boolean} reversed
 * @property {boolean} enteredEdge The fader has just reached a physical end
 */

/**
 * @param {number} value
 * @param {number} previous
 * @param {number | null} lastPosition Last received value, or null before the first message
 * @param {boolean} reversed
 * @returns {CrossfaderMove}
 */
function describeCrossfaderMove(value, previous, lastPosition, reversed) {
    const position = script.absoluteLin(value, -1.0, 1.0, 0, MIDI_MAX);
    const previousPosition = script.absoluteLin(previous, -1.0, 1.0, 0, MIDI_MAX);
    return {
        value, previous, position, reversed,
        effective: toEffectivePosition(position, reversed),
        previousEffective: toEffectivePosition(previousPosition, reversed),
        enteredEdge: lastPosition !== value && (value === 0 || value === MIDI_MAX),
    };
}

/**
 * Steps that run for every crossfader message. The order matters: Smart Sync needs the
 * outgoing active deck, and Auto-play needs the new one.
 * @type {((move: CrossfaderMove) => void)[]}
 */
const crossfaderPipeline = [
    function applyPosition(move) {
        engine.setValue("[Master]", "crossfader", move.position);
    },
    function matchTempo(move) {
        NumarkMixtrackGo.smartSync.setPosition(move.value, NumarkMixtrackGo.crossFader.activePadDeck);
    },
    function switchActiveDeck(move) {
        NumarkMixtrackGo.crossFader.updateActivePadDeck(move.position);
    },
    function autoPlayActiveDeck(move) {
        if (!settings.autoPlayOnActiveDeckSwitch) return;
        const side = crossedActivationSide(move.previousEffective, move.effective, activationBoundaries);
        if (side === null) return;
        const next = deckIndexForSide(side);
        const deck = getDecks()[next];
        if (deck && NumarkMixtrackGo.crossFader.activePadDeck === next &&
            engine.getValue(DECK_GROUPS[next], "track_loaded") === 1 &&
            engine.getValue(DECK_GROUPS[next], "play") === 0) {
            deck.playFadeButton.togglePlayback();
        }
    },
    function enforceHardLock() {
        if (!settings.hardActiveDeckLock) return;
        getDecks().forEach(deck => { if (deck) deck.enforceHardLock(); });
    },
    function cueSilentDeck(move) {
        if (!move.enteredEdge) return;
        // With a reversed crossfader the audible side is swapped.
        const rightAudible = (move.value === MIDI_MAX) !== move.reversed;
        engine.setValue("[Channel1]", "pfl", rightAudible ? 1 : 0);
        engine.setValue("[Channel2]", "pfl", rightAudible ? 0 : 1);
    },
    function finishHandoff(move) {
        const active = NumarkMixtrackGo.crossFader.activePadDeck;
        if (move.value !== 0 && move.value !== MIDI_MAX) NumarkMixtrackGo.handoff.cancel();
        else if (move.enteredEdge && active !== null) NumarkMixtrackGo.handoff.edgeReached(active);
    },
    function applyFadeFx(move) {
        // Ignore duplicate MIDI reports: a stationary crossfader must not erase
        // a manual filter adjustment, even at an edge.
        if (!isFadeFxOn || move.value === move.previous) return;
        if (move.value === 0 || move.value === MIDI_MAX || !fadeFxBothPlaying()) {
            resetFadeFxFilters();
            return;
        }
        setFadeFxFilters(fadeFxValues(move.value, move.value < move.previous));
    },
];

NumarkMixtrackGo.crossFader = new components.Pot({
    /** @type {number | null} */
    lastPosition: null,
    /** @type {number | null} */
    activePadDeck: null,
    /** @type {number | null} */
    hardLockSide: null,
    /** @param {number} position Mixxx crossfader position, -1 to 1 */
    updateActivePadDeck: function(position) {
        const previous = this.activePadDeck;
        const currentSide = previous === null ? null : engine.getValue(DECK_GROUPS[previous], "orientation");
        const side = nextActiveSide(
            toEffectivePosition(position, isCrossfaderReversed()), currentSide, activationBoundaries);
        if (side === null) return;
        const next = deckIndexForSide(side);
        if (next < 0 || next === previous) return;

        this.activePadDeck = next;
        if (previous !== null) NumarkMixtrackGo.pitchRecovery.cancel(DECK_GROUPS[previous]);
        // While the previous deck is playing, both must keep the same tempo.
        if (previous !== null && engine.getValue(DECK_GROUPS[previous], "play") !== 1) {
            NumarkMixtrackGo.pitchRecovery.activate(DECK_GROUPS[next]);
        }
        NumarkMixtrackGo.syncButtons.updateLeader();
        const decks = getDecks();
        if (previous !== null) {
            decks.forEach(deck => { if (deck) deck.clearDeckPadEffects(); });
        }
        if (decks[next]) decks[next].resetPadMode();
    },
    input: function(_channel, _control, value) {
        const previous = this.lastPosition === null
            ? Math.round((engine.getValue("[Master]", "crossfader") + 1) * MIDI_MAX / 2)
            : this.lastPosition;
        const move = describeCrossfaderMove(value, previous, this.lastPosition, isCrossfaderReversed());
        this.lastPosition = value;
        crossfaderPipeline.forEach(step => step(move));
    }
});

// toggles the filter/low knob function between controlling the channels quick effect
// and the low EQ
// 0 for filter, 1 for low
NumarkMixtrackGo.filterLowSwitcher = new components.Button({
    input: function(_channel, _control, value) {
        if (value === 127) {
            if (filterLowSwitch === 0) {
                filterLowSwitch = 1;
                // without this the softTakeover calls in init() dont work
                engine.softTakeoverIgnoreNextValue("[EqualizerRack1_[Channel1]_Effect1]", "parameter1");
                engine.softTakeoverIgnoreNextValue("[EqualizerRack1_[Channel2]_Effect1]", "parameter1");
            } else {
                filterLowSwitch = 0;
                fadeFxGroups.forEach(enableManualQuickEffect);
            }
            console.log("Mixtrack Go Filter/Low: mode=" + (filterLowSwitch === 0 ? "FILTER" : "LOW"));
        }
    },
});

// toggles the availability of the scratch function on the jog-wheels
NumarkMixtrackGo.vinylModeSwitcher = new components.Button({
    input: function(_channel, _control, _value) {
        NumarkMixtrackGo.leftDeck.jogWheel.vinylMode = !NumarkMixtrackGo.leftDeck.jogWheel.vinylMode;
        NumarkMixtrackGo.rightDeck.jogWheel.vinylMode = !NumarkMixtrackGo.rightDeck.jogWheel.vinylMode;
    },
});

/**
 * @param {MixxxEngine} engine
 * @param {any} fadeButton
 */
function cancelPendingDeckLoad(engine, fadeButton) {
    if (fadeButton.loadWaitTimer) engine.stopTimer(fadeButton.loadWaitTimer);
    fadeButton.loadWaitTimer = 0;
}

/**
 * Load, clone or eject. A playing deck is stopped first, and only if it is hidden.
 * @param {MixxxEngine} engine
 * @param {(group: DeckGroup, control: string) => void} trigger
 * @param {DeckGroup} group
 * @param {any} fadeButton
 * @param {any} autoNextDeck
 * @param {object} [options]
 * @param {string} [options.control]
 * @param {boolean} [options.allowPlaying]
 * @param {() => void} [options.cancelTransport]
 * @param {(message: string) => void} [options.log]
 */
function loadSelectedForDeck(engine, trigger, group, fadeButton, autoNextDeck,
    {control = "LoadSelectedTrack", allowPlaying = true, cancelTransport = () => {}, log = () => {}} = {}) {
    cancelPendingDeckLoad(engine, fadeButton);
    const other = group === "[Channel1]" ? "[Channel2]" : "[Channel1]";
    const isHidden = () => {
        if (settings.hardActiveDeckLock) return isHardLockMonitor(group);
        const effective = effectiveCrossfader();
        // 10% of the distance from the center to either edge.
        // This is a LOAD gesture policy, not a guarantee of acoustic silence.
        const inactiveThreshold = 0.1;
        const hiddenSide = effective <= -inactiveThreshold ? 2
            : effective >= inactiveThreshold ? 0 : null;
        return hiddenSide !== null &&
            engine.getValue(group, "orientation") === hiddenSide &&
            engine.getValue(other, "orientation") === 2 - hiddenSide;
    };
    const suppressAutoNext = () => {
        if (autoNextDeck) autoNextDeck.suppress();
    };
    if (engine.getValue(group, "play") === 0) {
        trigger(group, control);
        return;
    }
    if (!allowPlaying || !isHidden()) {
        log(`${control} blocked: play=${engine.getValue(group, "play")}, crossfader=${engine.getValue("[Master]", "crossfader")}, orientation=${engine.getValue(group, "orientation")}, otherOrientation=${engine.getValue(other, "orientation")}`);
        return;
    }
    suppressAutoNext();
    if (fadeButton.fadeTimer) engine.stopTimer(fadeButton.fadeTimer);
    fadeButton.fadeTimer = 0;
    cancelTransport();
    engine.setValue(group, "play", 0);
    if (fadeButton.normalVolume !== null) {
        engine.setValue(group, "volume", fadeButton.normalVolume);
    }
    fadeButton.fadeDirection = null;
    fadeButton.normalVolume = null;

    // The library rejects loads into playing decks. Always allow the
    // asynchronous stop to reach the engine before triggering a replacement.
    // Abort if the deck is no longer classified as inactive or does not stop within 500 ms.
    let attempts = 0;
    const waitForStop = () => {
        fadeButton.loadWaitTimer = engine.beginTimer(50, () => {
            fadeButton.loadWaitTimer = 0;
            if (!isHidden()) {
                log(`${control} cancelled: crossfader moved`);
                return;
            }
            suppressAutoNext();
            if (engine.getValue(group, "play") === 0) {
                log(`${control}: inactive deck stopped, executing`);
                trigger(group, control);
                return;
            }
            if (++attempts < 10) waitForStop();
            else log(`${control} cancelled: deck did not stop`);
        }, true);
    };
    waitForStop();
}

/**
 * LOAD gestures: single press loads, double press clones, long press ejects.
 * @param {MixxxEngine} engine
 * @param {{cancelAutoNext: () => void, load: () => void, clone: () => void, eject: () => void}} actions
 */
function createLoadGesture(engine, actions) {
    return {
        loadHeld: false,
        longPressHandled: false,
        doubleTap: false,
        holdTimer: 0,
        tapTimer: 0,

        stop: function() {
            if (this.holdTimer) engine.stopTimer(this.holdTimer);
            if (this.tapTimer) engine.stopTimer(this.tapTimer);
            this.holdTimer = 0;
            this.tapTimer = 0;
            this.loadHeld = false;
            this.doubleTap = false;
            this.longPressHandled = false;
        },

        input: function(_channel, _control, value, status) {
            const pressed = (status & 0xF0) === 0x90 && value > 0;
            if (pressed) {
                if (this.loadHeld) return;
                actions.cancelAutoNext();
                this.loadHeld = true;
                this.longPressHandled = false;
                this.doubleTap = this.tapTimer !== 0;
                if (this.tapTimer) {
                    engine.stopTimer(this.tapTimer);
                    this.tapTimer = 0;
                }
                this.holdTimer = engine.beginTimer(1000, () => {
                    this.holdTimer = 0;
                    if (!this.loadHeld) return;
                    this.longPressHandled = true;
                    actions.eject();
                }, true);
                return;
            }
            if (!this.loadHeld) return;
            this.loadHeld = false;
            if (this.holdTimer) {
                engine.stopTimer(this.holdTimer);
                this.holdTimer = 0;
            }
            if (!this.longPressHandled) {
                if (this.doubleTap) {
                    actions.clone();
                } else {
                    this.tapTimer = engine.beginTimer(300, () => {
                        this.tapTimer = 0;
                        actions.load();
                    }, true);
                }
            }
            this.doubleTap = false;
            this.longPressHandled = false;
        }
    };
}

/**
 * Controls and LEDs of one deck.
 * @param {DeckIndex} deckIndex
 * @param {number} deckNumber Mixxx deck number, 1 or 2
 */
NumarkMixtrackGo.Deck = function(deckIndex, deckNumber) {
    components.Deck.call(this, deckNumber);
    const group = DECK_GROUPS[deckIndex];

    /** @type {number} */
    let currentPadMode = PadMode.HOTCUE;

    const refreshModeLeds = () => {
        const led = NumarkMixtrackGo.led;
        const controls = ["mode_hotcue", "mode_loops", "mode_sampler", "mode_stems"];
        modeLedStates(currentPadMode).forEach((active, index) => {
            led.set(controls[index], active ? "bright" : "dim", deckIndex);
        });
    };
    const releaseSamplerPad = pad => {
        if (pad.samplerHoldTimer) engine.stopTimer(pad.samplerHoldTimer);
        pad.samplerHoldTimer = 0;
        pad.samplerPadHeld = false;
        pad.samplerHoldHandled = false;
    };
    const resetPadMode = () => {
        if (currentPadMode === PadMode.SAMPLER) {
            (this.pads || []).forEach(releaseSamplerPad);
        }
        currentPadMode = PadMode.HOTCUE;
        (this.hotcueConnections || []).forEach(connection => connection.trigger());
        refreshModeLeds();
    };
    this.clearDeckPadEffects = () => {
        (this.pads || []).forEach(pad => {
            if (pad.fxLoadTimer) engine.stopTimer(pad.fxLoadTimer);
            pad.fxLoadTimer = 0;
        });
        for (let i = 1; i <= 4; i++) {
            engine.setValue(`[EffectRack1_EffectUnit${i}]`, `group_${group}_enable`, 0);
        }
        engine.setValue(group, beatloopRollControl, 0);
        if (engine.getValue(group, "loop_enabled")) engine.setValue(group, "loop_enabled", 0);
    };
    this.resetPadMode = resetPadMode;
    this.modeLedRefresh = createModeLedRefresh(engine, refreshModeLeds);
    let isStemsTrackLoaded = false;

    // Only a deck that joins a playing deck may be moved; the deck already heard must not jump.
    let startedIntoMix = false;
    const vinylTransport = createVinylTransport(engine, group, settings.vinylTransportSeconds * 1000,
        () => { if (startedIntoMix) NumarkMixtrackGo.smartSync.confirmPhase(deckIndex); });
    this.vinylTransport = vinylTransport;
    const protectedPlaying = () => settings.hardActiveDeckLock && !isHardLockMonitor(group) &&
        engine.getValue(group, "play") === 1;
    const cancelPlayTap = button => {
        if (button.tapTimer) engine.stopTimer(button.tapTimer);
        button.tapTimer = 0;
    };
    const cancelFade = button => {
        if (button.fadeTimer) engine.stopTimer(button.fadeTimer);
        button.fadeTimer = 0;
        if (button.normalVolume !== null) engine.setValue(group, "volume", button.normalVolume);
        button.normalVolume = null;
        button.fadeDirection = null;
    };
    // Stop immediately and end every transition that could restart or mute the deck.
    const stopTransport = button => {
        cancelPendingDeckLoad(engine, button);
        const autoNext = NumarkMixtrackGo.autoNext.decks[deckNumber];
        if (autoNext) autoNext.suppress();
        vinylTransport.cancel();
        cancelFade(button);
        if (engine.isScratching(deckNumber)) engine.scratchDisable(deckNumber, false);
        engine.setValue(group, "play", 0);
    };
    const stopAndRewind = button => {
        if (!isHardLockMonitor(group) || engine.getValue(group, "track_loaded") !== 1) return;
        stopTransport(button);
        engine.setValue(group, "playposition", 0);
    };
    this.enforceHardLock = () => {
        if (!settings.hardActiveDeckLock || isHardLockMonitor(group)) return;
        const button = this.playFadeButton;
        cancelPlayTap(button);
        if (engine.isScratching(deckNumber)) engine.scratchDisable(deckNumber, false);
        if (protectedPlaying()) {
            if (button.fadeDirection === "out") cancelFade(button);
            if (vinylTransport.direction === "out") vinylTransport.cancel();
        }
    };

    this.stopForMonitor = () => {
        if (engine.getValue(group, "track_loaded") !== 1 ||
            engine.getValue(group, "play") !== 1) return;

        const button = this.playFadeButton;
        cancelPlayTap(button);
        vinylTransport.cancel();
        engine.setValue(group, "scratch2_enable", 0);
        engine.setValue(group, "scratch2", 0);
        stopTransport(button);
    };

    // Configurable fade on the main deck Play/Pause buttons.
    // The volume fader is temporarily automated; after Pause its prior value
    // is restored for the next Play (the physical fader is not motorized).
    this.playFadeButton = new components.Button({
        fadeDurationMs: settings.playFadeDurationSeconds * 1000,
        fadeIntervalMs: 25,
        fadeTimer: 0,
        loadWaitTimer: 0,
        fadeStep: 0,
        fadeFrom: 0,
        fadeTo: 0,
        fadeDirection: null,
        normalVolume: null,
        tapTimer: 0,
        holdTimer: 0,
        playHeld: false,
        longHoldHandled: false,

        input: function(_channel, _control, value) {
            if (value === 127) {
                if (this.playHeld) return;
                this.playHeld = true;
                this.longHoldHandled = false;

                if (protectedPlaying()) {
                    this.holdTimer = engine.beginTimer(2000, () => {
                        this.holdTimer = 0;
                        if (!this.playHeld || !protectedPlaying()) return;

                        this.longHoldHandled = true;
                        stopTransport(this);
                    }, true);
                    return;
                }

                if (settings.monitorDeckDoubleTapRewind && isHardLockMonitor(group)) {
                    if (this.tapTimer) {
                        cancelPlayTap(this);
                        stopAndRewind(this);
                    } else {
                        // Act on the first press immediately; the timer only keeps
                        // the double-press window open.
                        this.tapTimer = engine.beginTimer(300, () => {
                            this.tapTimer = 0;
                        }, true);
                        this.togglePlayback();
                    }
                    return;
                }
                this.togglePlayback();
                return;
            }

            if (this.playHeld) {
                this.playHeld = false;
                if (this.holdTimer) engine.stopTimer(this.holdTimer);
                this.holdTimer = 0;
                if (this.longHoldHandled) {
                    this.longHoldHandled = false;
                    return;
                }
            }
        },
        togglePlayback: function() {
            if (protectedPlaying()) return;
            cancelPendingDeckLoad(engine, this);
            const playing = engine.getValue(group, "play") === 1;
            if (settings.vinylTransportEnabled) {
                const autoNextDeck = NumarkMixtrackGo.autoNext.decks[deckNumber];
                if (autoNextDeck) {
                    autoNextDeck.cancelPending();
                    autoNextDeck.inhibitManualStop = vinylTransport.direction
                        ? vinylTransport.direction === "in"
                        : engine.getValue(group, "play") === 1;
                }
                vinylTransport.toggle();
                return;
            }

            const wasFading = this.fadeDirection !== null;
            const wasFadingOut = this.fadeDirection === "out";

            if (this.fadeTimer) {
                engine.stopTimer(this.fadeTimer);
                this.fadeTimer = 0;
            }

            // A second press reverses a fade rather than causing an abrupt cut.
            const fadeIn = wasFading ? wasFadingOut : !playing;
            const autoNextDeck = NumarkMixtrackGo.autoNext.decks[deckNumber];
            if (autoNextDeck) {
                autoNextDeck.cancelPending();
                autoNextDeck.inhibitManualStop = !fadeIn;
            }
            const currentVolume = engine.getValue(group, "volume");
            if (!wasFading || this.normalVolume === null) {
                this.normalVolume = currentVolume;
            }

            this.fadeDirection = fadeIn ? "in" : "out";
            this.fadeStep = 0;
            this.fadeFrom = fadeIn && !playing ? 0 : currentVolume;
            this.fadeTo = fadeIn ? this.normalVolume : 0;

            if (fadeIn && !playing) {
                engine.setValue(group, "volume", 0);
                engine.setValue(group, "play", 1);
            }

            if (this.fadeDurationMs === 0) {
                if (!fadeIn) {
                    engine.setValue(group, "play", 0);
                }
                engine.setValue(group, "volume", this.normalVolume);
                this.fadeDirection = null;
                this.normalVolume = null;
                return;
            }

            const button = this;
            const steps = Math.ceil(this.fadeDurationMs / this.fadeIntervalMs);
            this.fadeTimer = engine.beginTimer(this.fadeIntervalMs, function() {
                button.fadeStep++;
                const progress = Math.min(1, button.fadeStep / steps);
                const volume = button.fadeFrom +
                    (button.fadeTo - button.fadeFrom) * progress;
                engine.setValue(group, "volume", volume);

                if (progress < 1) {
                    return;
                }

                engine.stopTimer(button.fadeTimer);
                button.fadeTimer = 0;
                if (button.fadeDirection === "out") engine.setValue(group, "play", 0);
                engine.setValue(group, "volume", button.normalVolume);
                button.fadeDirection = null;
                button.normalVolume = null;
            });
        }
    });

    this.cancelPlayFade = () => cancelFade(this.playFadeButton);

    // pfl status led control
    const pflConnection = engine.makeConnection(group, "pfl", function() {
        NumarkMixtrackGo.led.set("pfl", engine.getValue(group, "pfl") === 1 ? "bright" : "dim", deckIndex);
    });

    const deckPlayFadeButtonForLoad = this.playFadeButton;
    // load status led control
    const loadConnection = engine.makeConnection(group, "track_loaded", function() {
        cancelPlayTap(deckPlayFadeButtonForLoad);
        cancelPendingDeckLoad(engine, deckPlayFadeButtonForLoad);
        if (engine.getValue(group, "track_loaded") === 0) {
            vinylTransport.cancel();
            NumarkMixtrackGo.mainTrackHighlight.unloaded(group);
        }
        NumarkMixtrackGo.pitchRecovery.cancel(group);
        isStemsTrackLoaded = false;
        if (engine.getValue(group, "track_loaded") === 1) {
            try { // stemsStateConnection is undefined in mixxx < 2.6
                stemsStateConnection.trigger(); // to evaluate if its a stems track
            } catch (error) {
                console.log(error);
            }

            resetPadMode();
            NumarkMixtrackGo.led.set("load", "bright", deckIndex);
        } else {
            NumarkMixtrackGo.led.set("load", "dim", deckIndex);
        }
    });

    // hotcue status led controls
    this.hotcueConnections = [];
    for (let i = 1; i <= 4; i++) {
        const hotcueStatusControl = `hotcue_${i}_status`;
        this.hotcueConnections[i] = engine.makeConnection(group, hotcueStatusControl, function() {
            if (currentPadMode === PadMode.HOTCUE) {
                const hotCueStatus = engine.getValue(group, hotcueStatusControl);
                const level = hotCueStatus === 0 ? "off" : "bright";
                NumarkMixtrackGo.led.setPad(i, level, deckIndex);
                NumarkMixtrackGo.led.setPadShift(i, level, deckIndex);
            }
        });
    }

    // pads beat loop led control
    for (let i = 1; i <= 4; i++) {
        engine.makeConnection("[App]", "indicator_500ms", function() {
            if (currentPadMode === PadMode.LOOPS) {
                if (engine.getValue(group, `beatloop_${beatloopPadSizes[i-1]}_enabled`) === 1) {
                    NumarkMixtrackGo.led.setPad(i, engine.getValue("[App]", "indicator_500ms") === 1 ? "bright" : "off", deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPad(i, "off", deckIndex);
                }
            }
        });
    }

    // pads [1-3] fx mode led control
    for (let i = 1; i <= 3; i++) {
        const effectRackEffectUnitGroup = `[EffectRack1_EffectUnit${i}]`;
        const effectEnableControl = `group_${group}_enable`;
        engine.makeConnection(effectRackEffectUnitGroup, effectEnableControl, function() {
            if (currentPadMode !== PadMode.FX) return;
            NumarkMixtrackGo.led.setPad(i, engine.getValue(effectRackEffectUnitGroup, effectEnableControl) === 1 ? "bright" : "dim", deckIndex);
        });
    }
    // pad 4 fx mode led control
    engine.makeConnection(group, beatloopRollControl, function() {
        if (currentPadMode !== PadMode.FX) return;
        NumarkMixtrackGo.led.setPad(4, engine.getValue(group, beatloopRollControl) === 1 ? "bright" : "dim", deckIndex);
    });

    // Sampler LEDs follow slots 1–4 on the left and 5–8 on the right.
    for (let i = 1; i <= 4; i++) {
        const samplerGroup = `[Sampler${deckIndex * 4 + i}]`;
        engine.makeConnection(samplerGroup, "track_loaded", function() {
            if (currentPadMode === PadMode.SAMPLER) {
                const level = engine.getValue(samplerGroup, "track_loaded") === 1 ? "bright" : "off";
                NumarkMixtrackGo.led.setPad(i, level, deckIndex);
                NumarkMixtrackGo.led.setPadShift(i, level, deckIndex);
            }
        });
        engine.makeConnection("[App]", "indicator_500ms", function() {
            if (currentPadMode === PadMode.SAMPLER) {
                if (engine.getValue(samplerGroup, "track_loaded") === 1) {
                    if (engine.getValue(samplerGroup, "play_indicator") === 1) {
                        NumarkMixtrackGo.led.setPad(i, engine.getValue("[App]", "indicator_500ms") === 1 ? "bright" : "dim", deckIndex);
                    } else {
                        NumarkMixtrackGo.led.setPad(i, "bright", deckIndex);
                    }
                }
            }
        });
    }

    // sync led control
    const syncConnection = engine.makeConnection(group, "sync_enabled", function() {
        NumarkMixtrackGo.smartSync.refreshLed(deckIndex);
    });

    // cue led control
    const cueConnection = engine.makeConnection(group, "cue_indicator", function() {
        const cueIndicatorState = engine.getValue(group, "cue_indicator");
        if (cueIndicatorState === 0) {
            NumarkMixtrackGo.led.set("cue", "dim", deckIndex);
            NumarkMixtrackGo.led.set("cue_shift", "dim", deckIndex);
        } else if (cueIndicatorState === 1 || cueIndicatorState === 2) {
            NumarkMixtrackGo.led.set("cue", "bright", deckIndex);
            NumarkMixtrackGo.led.set("cue_shift", "bright", deckIndex);
        }
    });

    // play led control
    const playIndicatorConnection = engine.makeConnection(group, "play_indicator", function() {
        NumarkMixtrackGo.led.set("play", engine.getValue(group, "play_indicator") === 1 ? "bright" : "dim", deckIndex);
    });

    // set play led default state
    let previousPlayState = engine.getValue(group, "play");
    let phaseConfirmTimer = 0;
    this.cancelPhaseConfirm = () => {
        if (phaseConfirmTimer) engine.stopTimer(phaseConfirmTimer);
        phaseConfirmTimer = 0;
    };
    const playConnection = engine.makeConnection(group, "play", () => {
        const playing = engine.getValue(group, "play");
        if (playing !== previousPlayState) {
            previousPlayState = playing;
            this.cancelPhaseConfirm();
            startedIntoMix = playing === 1 && engine.getValue(DECK_GROUPS[1 - deckIndex], "play") === 1;
            if (playing === 1) {
                NumarkMixtrackGo.smartSync.deckStarted(deckIndex);
                if (startedIntoMix) phaseConfirmTimer = engine.beginTimer(PHASE_CONFIRM_MS, () => {
                    phaseConfirmTimer = 0;
                    // Vinyl Start confirms the phase itself when the ramp ends.
                    if (vinylTransport.direction !== "in") NumarkMixtrackGo.smartSync.confirmPhase(deckIndex);
                }, true);
            } else {
                NumarkMixtrackGo.handoff.deckStopped(deckIndex, NumarkMixtrackGo.crossFader.activePadDeck);
            }
        }
        if (playing !== 1) {
            NumarkMixtrackGo.led.set("play", "dim", deckIndex);
            //if play stops and fade fx is on, the effects need to be reset (same on serato)
            if (isFadeFxOn) {
                resetFadeFxFilters();
            }
        }
    });

    const playAndCueShiftTrackLoadedConnection = engine.makeConnection(group, "track_loaded", function() {
        const loadedState = engine.getValue(group, "track_loaded");
        if (loadedState === 0) {
            NumarkMixtrackGo.led.set("cue_shift", "dim", deckIndex);
            NumarkMixtrackGo.led.set("play_shift", "dim", deckIndex);
        } else if (loadedState === 1) {
            NumarkMixtrackGo.led.set("cue_shift", "bright", deckIndex);
            NumarkMixtrackGo.led.set("play_shift", "bright", deckIndex);
        }
    });

    // Mixxx stem order: drums, bass, synths, vocals.
    const stemGroups = STEM_NUMBERS.map(stem => `[Channel${deckNumber}_Stem${stem}]`);
    const isStemMuted = stem => engine.getValue(stemGroups[stem - 1], "mute") === 1;
    const setStemMute = (stem, muted) => engine.setValue(stemGroups[stem - 1], "mute", muted ? 1 : 0);
    const refreshStemPad = stem =>
        NumarkMixtrackGo.led.setPad(stem, isStemMuted(stem) ? "off" : "bright", deckIndex);
    const isAcapella = () => isAcapellaMix(STEM_NUMBERS.map(isStemMuted));
    const isInstrumental = () => isInstrumentalMix(STEM_NUMBERS.map(isStemMuted));

    const stemsStateConnection = engine.makeConnection(group, "stem_count", function() {
        isStemsTrackLoaded = engine.getValue(group, "stem_count") > 0;
        if (currentPadMode === PadMode.STEMS) {
            if (isStemsTrackLoaded) STEM_NUMBERS.forEach(refreshStemPad);
            else NumarkMixtrackGo.led.setAllPads("off", deckIndex);
        }
        refreshStemButtonLeds();
    });

    const refreshStemButtonLeds = function() {
        const led = NumarkMixtrackGo.led;
        let acapella = /** @type {LedLevel} */ ("dim");
        let instrumental = /** @type {LedLevel} */ ("dim");
        if (!settings.stemsButtonsAsModeKeys) {
            if (!isStemsTrackLoaded) {
                acapella = "off";
                instrumental = "off";
            } else if (isAcapella()) {
                acapella = "bright";
            } else if (isInstrumental()) {
                instrumental = "bright";
            }
        }
        led.set("acapel", acapella, deckIndex);
        led.set("instru", instrumental, deckIndex);
    };

    STEM_NUMBERS.forEach(stem => {
        engine.makeConnection(stemGroups[stem - 1], "mute", function() {
            if (!isStemsTrackLoaded) return;
            if (currentPadMode === PadMode.STEMS) refreshStemPad(stem);
            refreshStemButtonLeds();
        });
    });

    this.setDeckStartLeds = function() {
        pflConnection.trigger();
        NumarkMixtrackGo.led.set("pfl_shift", "dim", deckIndex); // shift pfl is always dim

        loadConnection.trigger();
        NumarkMixtrackGo.led.set("load_shift", "bright", deckIndex); // shift load is always bright

        // hotcues - controller is always started at hotcue mode so only hotcue leds need to be set
        for (let i = 1; i <= 4; i++) {
            this.hotcueConnections[i].trigger();
        }
        syncConnection.trigger();
        NumarkMixtrackGo.led.set("sync_shift", "dim", deckIndex); //shift sync is always dim (different than serato on purpose)

        cueConnection.trigger();
        playConnection.trigger();
        playIndicatorConnection.trigger();
        playAndCueShiftTrackLoadedConnection.trigger();

        try { // stemsStateConnection is undefined in mixxx < 2.6
            stemsStateConnection.trigger();
        } catch (error) {
            console.log(error);
        }

        refreshModeLeds();
    };

    // had to implement this because the midi learning tool's reverse wasn't working
    // Hard lock protects the active deck and the deck that Smart Sync matched for a transition.
    const isTempoFaderLocked = () => settings.hardActiveDeckLock && (
        protectedPlaying() ||
        (NumarkMixtrackGo.crossFader.activePadDeck === deckIndex && engine.getValue(group, "play") === 1) ||
        NumarkMixtrackGo.smartSync.controlsTempo(deckIndex));
    this.tempoFader = new components.Pot({
        msb: 0,
        lsb: 0,
        input: function(_channel, control, value) {
            if (control === 0x09) { // midi control received for the msb value
                this.msb = value;
            }
            if (control === 0x29) { // midi control received for the lsb value
                this.lsb = value;
            }

            if (isTempoFaderLocked()) return;
            NumarkMixtrackGo.pitchRecovery.cancel(group);
            engine.setValue(group, "rate", tempoFaderRate(this.msb, this.lsb));
        }
    });
    // Direct mode selection and the existing two-SHIFT cycle share one renderer.
    const led = NumarkMixtrackGo.led;
    const padModeRenderers = {
        [PadMode.LOOPS]: () => {
            led.setAllPads("off", deckIndex);
            led.setAllPadsShift("off", deckIndex);
        },
        [PadMode.FX]: () => {
            led.setAllPads("dim", deckIndex);
            led.setAllPadsShift("off", deckIndex);
        },
        [PadMode.SAMPLER]: () => {
            led.setAllPads("off", deckIndex);
            PAD_NUMBERS.forEach(pad => {
                const loaded = engine.getValue(`[Sampler${deckIndex * 4 + pad}]`, "track_loaded") === 1;
                led.setPad(pad, loaded ? "bright" : "off", deckIndex);
                led.setPadShift(pad, loaded ? "bright" : "off", deckIndex);
            });
        },
        [PadMode.STEMS]: () => {
            led.setAllPads("off", deckIndex);
            led.setAllPadsShift("off", deckIndex);
            if (engine.getValue(group, "stem_count") > 0) {
                isStemsTrackLoaded = true;
                STEM_NUMBERS.forEach(refreshStemPad);
            }
        },
    };
    this.selectPadMode = mode => {
        if (mode === PadMode.HOTCUE) {
            resetPadMode();
            return;
        }
        if (currentPadMode === PadMode.SAMPLER && mode !== PadMode.SAMPLER) {
            (this.pads || []).forEach(releaseSamplerPad);
        }
        currentPadMode = mode;
        padModeRenderers[mode]();
        refreshModeLeds();
    };
    // Change pad mode only while the opposite deck's Shift is held.
    this.mode = new components.Button({
        input: (_channel, _control, value, status) => {
            if ((status & 0xF0) === 0x90 && value === 127 &&
                NumarkMixtrackGo.modeShiftHeld[1 - deckIndex]) {
                this.selectPadMode((currentPadMode + 1) % PAD_MODE_COUNT);
            }
            // Reassert the actual mode even if this press was only used as Shift.
            refreshModeLeds();
        }
    });//mode end

    this.jogWheel = new components.JogWheelBasic({
        wheelResolution: 242, // ticks per full revolution (Mixtrack Go has 242 approximately)
        alpha: 1/8, // default
        beta: this.alpha/32, // optional, default as is, here for further tuning if necessary
        rpm: 33 + 1/3, //optional, default as is, here for further tuning if necessary
        group: group,
        deck: deckNumber, // required by JogWheelBasic (scratchEnable/scratchTick use the deck number)
        vinylMode: settings.vinylModeDefaultStateOn,
        //Overriding inputWheel to tune values according to user settings
        inputWheel: function(_channel, _control, value, _status, _group) {
            if (settings.hardActiveDeckLock && !isHardLockMonitor(group)) return;
            if (!this.deck) {
                return;
            }

            let pitchBendValue;
            let scratchValue;
            if (value === 127) {
                if (engine.getValue(group, "play") === 0) {
                    scratchValue = -1 * settings.stripSearchSpeed;
                } else {
                    scratchValue = -1;
                }
                pitchBendValue = -1;
            } else { // value === 0x01
                if (engine.getValue(group, "play") === 0) {
                    scratchValue = 1 * settings.stripSearchSpeed;
                } else {
                    scratchValue = 1;
                }
                pitchBendValue = 1;
            }

            if (engine.isScratching(this.deck)) {
                engine.scratchTick(this.deck, scratchValue);
            } else {
                this.inSetValue(pitchBendValue);

            }
        },
        // Overriding inputTouch because we don't want to have scratching disabled
        // in the engine when a track is not playing, regardless of the state of this.vinylMode.
        // The reason is a clear input latency while moving the playhead throughout the waveform
        // with the jogwheel when the track is not playing, caused by this.inSetValue which is
        // adequate for pitch bending but not as responsive as with scratchEnable
        inputTouch: function(channel, control, value, status, _group) {
            if (!this.deck) {
                return;
            }

            if (this.isPress(channel, control, value, status)) {
                if (settings.hardActiveDeckLock && !isHardLockMonitor(group)) return;
                // Touching the platter must not cancel an in-progress Vinyl Stop.
                // Complete the stop immediately; otherwise cancel() would leave playback running.
                if (vinylTransport.direction === "out") {
                    vinylTransport.cancel(true);
                } else {
                    vinylTransport.cancel();
                }
                if (engine.getValue(group, "play") === 0 || this.vinylMode) {
                    engine.scratchEnable(this.deck,
                        this.wheelResolution,
                        this.rpm,
                        this.alpha,
                        this.beta);
                }
            } else {
                engine.scratchDisable(this.deck);
            }
        },
    });

    // Shift + platter: fast scrub through the track
    this.jogShiftScrub = new components.Button({
        input: function(_channel, _control, value) {
            const duration = engine.getValue(group, "duration");
            if (duration <= 0) {
                return;
            }
            // signed tick count: 0x01.. = clockwise, 0x7F.. = counterclockwise
            const ticks = value < 0x40 ? value : value - 0x80;
            const position = engine.getValue(group, "playposition");
            const newPosition = Math.min(1, Math.max(0, position + ticks * fastScrubSecondsPerTick / duration));
            engine.setValue(group, "playposition", newPosition);
        }
    });
    this.filterLowPot = new components.Pot({
        lastDiagnosticBucket: -1,
        input: function(_channel, _control, value) {
            const newValue = Math.round(script.absoluteLin(value, 0, 1, 0, 127) * 100) / 100;

            if (filterLowSwitch === 0) {
                const effectGroup = `[QuickEffectRack1_[Channel${deckNumber}]]`;
                enableManualQuickEffect(effectGroup);
                engine.setValue(effectGroup, "super1", newValue);
                const bucket = value === 127 ? 5 : value === 0 ? 0 : 1 + Math.floor(value / 32);
                if (bucket !== this.lastDiagnosticBucket) {
                    this.lastDiagnosticBucket = bucket;
                    logManualQuickEffect(effectGroup, value);
                }
            } else {
                this.lastDiagnosticBucket = -1;
                // Low
                // warning [Main] "EffectParameter(Low)" WARNING: Value was outside of limits, clamped.
                // getting this warning when script.absoluteLin returns 1
                engine.setParameter(`[EqualizerRack1_[Channel${deckNumber}]_Effect1]`, "parameter1", newValue);
            }
        },
    });

    const deckPlayFadeButton = this.playFadeButton;
    const logLoad = message => console.log("Mixtrack Go LOAD " + group + ": " + message);

    // LOAD: single tap loads, double tap clones the opposite deck, long hold ejects.
    const getAutoNextDeck = () => NumarkMixtrackGo.autoNext.decks[deckNumber];
    const otherDeckNumber = deckNumber === 1 ? 2 : 1;
    const otherDeckGroup = `[Channel${otherDeckNumber}]`;
    this.loadButton = new components.Button(createLoadGesture(engine, {
        cancelAutoNext: () => {
            cancelPendingDeckLoad(engine, deckPlayFadeButton);
            const autoNextDeck = getAutoNextDeck();
            if (autoNextDeck) autoNextDeck.cancelPending();
        },
        load: () => loadSelectedForDeck(
            engine, (deck, control) => {
                vinylTransport.cancel();
                NumarkMixtrackGo.mainTrackHighlight.beforeReplace(deck);
                script.triggerControl(deck, control);
            },
            group, deckPlayFadeButton, getAutoNextDeck(), {
                cancelTransport: () => vinylTransport.cancel(),
                log: logLoad
            }
        ),
        clone: () => {
            if (engine.getValue(otherDeckGroup, "track_loaded") !== 1) return;
            // Reuse LOAD's protection for playing decks; the native clone command
            // takes the source deck number, not a generic button value.
            loadSelectedForDeck(engine, deck => {
                if (engine.getValue(otherDeckGroup, "track_loaded") !== 1) return;
                vinylTransport.cancel();
                NumarkMixtrackGo.mainTrackHighlight.beforeReplace(deck);
                engine.setValue(deck, "CloneFromDeck", otherDeckNumber);
            }, group, deckPlayFadeButton, getAutoNextDeck(), {
                cancelTransport: () => vinylTransport.cancel(),
                log: logLoad
            });
        },
        eject: () => {
            if (engine.getValue(group, "track_loaded") !== 1) return;
            loadSelectedForDeck(engine, (deck, control) => {
                if (engine.getValue(deck, "track_loaded") !== 1) return;
                vinylTransport.cancel();
                NumarkMixtrackGo.mainTrackHighlight.beforeReplace(deck);
                script.triggerControl(deck, control);
            }, group, deckPlayFadeButton, getAutoNextDeck(), {
                control: "eject",
                allowPlaying: settings.allowEjectPlayingHiddenDeck,
                cancelTransport: () => vinylTransport.cancel(),
                log: logLoad
            });
        }
    }));

    this.pflButton = new components.Button({
        input: function(_channel, _control, value, _status, group) {
            if (value === 127) {
                script.toggleControl(group, "pfl");
                NumarkMixtrackGo.led.set("pfl", engine.getValue(group, "pfl") === 1 ? "bright" : "dim", deckIndex);
            }
        }
    });

    // Each stem button applies its mix, or unmutes all stems if that mix is already active.
    const createStemMixButton = (modeKey, isActive, mutedStems) => new components.Button({
        input: function(_channel, _control, value) {
            if (value !== MIDI_MAX) return;
            if (settings.stemsButtonsAsModeKeys) {
                selectModeKey(modeKey);
                return;
            }
            if (!isStemsTrackLoaded) return;
            if (isActive()) mutedStems.forEach(stem => setStemMute(stem, false));
            else STEM_NUMBERS.forEach(stem => setStemMute(stem, mutedStems.includes(stem)));
        }
    });
    this.acapelButton = createStemMixButton(deckIndex * 2, isAcapella, [1, 2, 3]);
    this.instruButton = createStemMixButton(deckIndex * 2 + 1, isInstrumental, [4]);

    // Shift + Cue (per Numark/Serato docs): returns the track to its beginning (and moves the cue point there).
    // If the play head is already at the start of the track, loads the previous track from the list.
    this.cueGoToAndPlayDoubleTapButton = new components.Button({
        input: function(_channel, _control, value) {
            if (protectedPlaying()) return;
            if (value === 127) {
                resetPadMode();
                if (engine.getValue(group, "playposition") <= 0.001) {
                    engine.setValue("[Playlist]", "SelectTrackKnob", -1);
                    vinylTransport.cancel();
                    NumarkMixtrackGo.mainTrackHighlight.beforeReplace(group);
                    script.triggerControl(group, "LoadSelectedTrack");
                } else {
                    engine.setValue(group, "start", 1);
                    engine.setValue(group, "start", 0);
                    // the seek needs a moment to be applied before the cue can be set at the new position
                    engine.beginTimer(50, () => {
                        engine.setValue(group, "cue_set", 1);
                        engine.setValue(group, "cue_set", 0);
                    }, true);
                }
            }
        }
    });
    this.playCueGoToAndPlayButton = new components.Button({
        input: function(_channel, _control, value) {
            if (protectedPlaying()) return;
            if (value === 127) {
                script.triggerControl(group, "cue_gotoandplay");
            }
        }
    });

    this.guardedCue = new components.Button({
        input: function(_channel, _control, value) {
            if (value > 0 && protectedPlaying()) return;
            engine.setValue(group, "cue_default", value > 0 ? 1 : 0);
        }
    });

    const padHandlers = {
        [PadMode.HOTCUE]: (pad, pressed, shifted) => {
            if (!pressed) return;
            const hotcue = `hotcue_${pad.padNumber}`;
            if (shifted) {
                engine.setValue(group, `${hotcue}_clear`, 1);
                return;
            }
            const status = engine.getValue(group, `${hotcue}_status`);
            if (status === 0) {
                engine.setValue(group, `${hotcue}_set`, 1);
            } else if (status === 1) {
                script.triggerControl(group,
                    `${hotcue}_${settings.hotcueStartsPlayback ? "gotoandplay" : "goto"}`);
            }
            // Status 2 means that a saved loop is enabled or the hotcue is previewing.
        },

        [PadMode.LOOPS]: (pad, pressed) => {
            if (!pressed) return;
            const loop = `beatloop_${beatloopPadSizes[pad.padNumber - 1]}`;
            engine.setValue(group, `${loop}_toggle`, 1);
            // Show the result now: the blink connection can take up to 500 ms.
            led.setAllPads("off", deckIndex);
            led.setPad(pad.padNumber, engine.getValue(group, `${loop}_enabled`) === 1 ? "bright" : "off", deckIndex);
        },

        // Effects are active only while the pad is held.
        [PadMode.FX]: (pad, pressed) => {
            if (!pressed) {
                if (pad.fxLoadTimer) engine.stopTimer(pad.fxLoadTimer);
                pad.fxLoadTimer = 0;
            }
            const preset = FX_PAD_PRESETS[pad.padNumber - 1];
            if (!preset) {
                engine.setValue(group, beatloopRollControl, pressed ? 1 : 0);
                return;
            }
            const unit = `[EffectRack1_EffectUnit${pad.padNumber}]`;
            const effect = `[EffectRack1_EffectUnit${pad.padNumber}_Effect1]`;
            const enable = () => {
                engine.setValue(effect, "enabled", 1);
                engine.setValue(unit, `group_${group}_enable`, 1);
            };
            if (!pressed) {
                engine.setValue(unit, `group_${group}_enable`, 0);
            } else if (engine.getValue(effect, "loaded") !== 0) {
                enable();
            } else {
                for (let i = 0; i <= preset.effectIndex; i++) {
                    engine.setValue(effect, "next_effect", 1);
                }
                // The effect needs time to load before its parameters can be set.
                pad.fxLoadTimer = engine.beginTimer(200, () => {
                    pad.fxLoadTimer = 0;
                    engine.setValue(effect, "meta", preset.meta);
                    engine.setValue(unit, "mix", preset.mix);
                    enable();
                }, true);
            }
        },

        // A short press retriggers the sample with Beat Sync. A long press or Shift stops it.
        [PadMode.SAMPLER]: (pad, pressed, shifted) => {
            const sampler = `[Sampler${deckIndex * 4 + pad.padNumber}]`;
            if (shifted) {
                if (!pressed) return;
                releaseSamplerPad(pad);
                script.triggerControl(sampler, "stop");
                return;
            }
            if (pressed) {
                if (pad.samplerPadHeld) return;
                pad.samplerPadHeld = true;
                pad.samplerHoldHandled = false;
                pad.samplerHoldTimer = engine.beginTimer(1000, () => {
                    pad.samplerHoldTimer = 0;
                    if (!pad.samplerPadHeld || currentPadMode !== PadMode.SAMPLER) return;
                    pad.samplerHoldHandled = true;
                    if (engine.getValue(sampler, "play") === 1) script.triggerControl(sampler, "stop");
                }, true);
                return;
            }
            if (!pad.samplerPadHeld) return;
            const heldLongEnough = pad.samplerHoldHandled;
            releaseSamplerPad(pad);
            if (!heldLongEnough && engine.getValue(sampler, "track_loaded") === 1) {
                engine.setValue(sampler, "start_play", 1);
                script.triggerControl(sampler, "beatsync");
            }
        },

        [PadMode.STEMS]: (pad, pressed) => {
            if (pressed && isStemsTrackLoaded) script.toggleControl(stemGroups[pad.padNumber - 1], "mute");
        },
    };

    this.pads = PAD_NUMBERS.map(padNumber => new components.Button({
        padNumber,
        samplerPadHeld: false,
        samplerHoldHandled: false,
        samplerHoldTimer: 0,
        fxLoadTimer: 0,
        input: function(_channel, control, value) {
            const shifted = control !== NumarkMixtrackGo.controls[`pad${padNumber}`][deckIndex][1];
            padHandlers[currentPadMode](this, value === MIDI_MAX, shifted);
        }
    }));
};
