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
    pitchBendSharpness: numberSetting(0.6, 0.1, 1),
    padModeNeedsOppositeShift: booleanSetting(false),
    resetPadModeOnDeckChange: booleanSetting(false),
    samplerPadsLoadAndEject: booleanSetting(false),
    samplerPadsPlayStop: booleanSetting(false),
    samplerPadsNoSync: booleanSetting(false),
    autoPflAtCrossfaderEdges: booleanSetting(false),
    autoPflBothInCenter: booleanSetting(false),
    autoPflCenterLeftPercent: numberSetting(40, 0, 100),
    autoPflCenterRightPercent: numberSetting(60, 0, 100),
    syncButtonsSmart: booleanSetting(false),
    hotcueDoublePressOnStoppedDeck: booleanSetting(false),
    vinylModeDefaultStateOn: booleanSetting(true),
    filterModeByDefault: booleanSetting(true),
    fadeFxEnabled: booleanSetting(false),
    hardActiveDeckLock: booleanSetting(false),
    monitorDeckDoubleTapRewind: booleanSetting(false),
    playingTrackColorHighlight: booleanSetting(false),
    activeDeckLeftThreshold: numberSetting(40, 0, 100),
    activeDeckRightThreshold: numberSetting(60, 0, 100),
    autoPlayOnActiveDeckSwitch: booleanSetting(false),
    autoPlayStartPercent: numberSetting(60, 5, 95),
    autoPlayFromFirstHotcue: booleanSetting(false),
    stopMonitorDeckOnActivation: booleanSetting(false),
    monitorStopDelaySeconds: numberSetting(2, 0, 5),
    stemsButtonsAsModeKeys: booleanSetting(false),
    shiftCueSetsCuePoint: booleanSetting(false),
    hotcueSeekOnly: booleanSetting(false),
    hotcueDoublePressOnPlayingDeck: booleanSetting(false),
    modeTapBeatJump: booleanSetting(false),
    modeTapBeatJumpBars: numberSetting(16, 2, 32),
    hotcueHoldToDelete: booleanSetting(false),
    hotcueDeleteHoldSeconds: numberSetting(1, 0.5, 2),
    hotcueDoublePressSeconds: numberSetting(0.4, 0.2, 1),
    loopPadSizesPreset: numberSetting(0, 0, 7),
    playFadeDurationSeconds: numberSetting(0, 0, 10),
    vinylTransportEnabled: booleanSetting(false),
    vinylTransportSeconds: numberSetting(1.5, 0, 10),
    instantStartFromCue: booleanSetting(false),
    allowEjectPlayingHiddenDeck: booleanSetting(false),
    smartSyncEnabledByDefault: booleanSetting(false),
    smartSyncMaxPercent: numberSetting(8, 0, 8),
    smartSyncStartPercent: numberSetting(30, 5, 50),
    autoNextLeftDeck: booleanSetting(false),
    autoNextRightDeck: booleanSetting(false),
    autoNextDelaySeconds: numberSetting(3, 0, 30),
    autoNextFromFirstHotcue: booleanSetting(false),
    initialLEDSettingDelay: numberSetting(1, 1, 5),
    focusLibrarySidebarOnStart: booleanSetting(false),
    samplerEightSlots: booleanSetting(false),
    samplerPad1GainDb: numberSetting(-6, -11, 6),
    samplerPad2GainDb: numberSetting(-11, -11, 6),
    samplerPad3GainDb: numberSetting(-11, -11, 6),
    samplerPad4GainDb: numberSetting(-11, -11, 6),
    samplerPad5GainDb: numberSetting(-6, -11, 6),
    samplerPad6GainDb: numberSetting(-11, -11, 6),
    samplerPad7GainDb: numberSetting(-11, -11, 6),
    samplerPad8GainDb: numberSetting(-11, -11, 6),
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
    if (result.autoPflCenterLeftPercent >= result.autoPflCenterRightPercent) {
        result.autoPflCenterLeftPercent = 40;
        result.autoPflCenterRightPercent = 60;
    }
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

// With hard lock, holding PLAY this long stops the active deck.
const PLAY_HOLD_STOP_MS = 1000;

// Presses of one SYNC button closer together than this count as one series.
const SYNC_SERIES_MS = 500;
const SYNC_RESET_PRESSES = 3;
// Holding SYNC this long turns on Sync Lock.
const SYNC_LOCK_HOLD_MS = 1000;
// Auto Next gives up starting a track that has not loaded within this time.
const AUTO_NEXT_LOAD_TIMEOUT_MS = 10000;
// Mixxx loads the hotcues of a track just after it reports the track length.
const HOTCUES_LOADED_MS = 150;
// Align the phase again when a started deck has been running for a moment.
const PHASE_CONFIRM_MS = 300;


/**
 * Check whether the crossfader has left the active deck's side.
 * @param {number | null} orientation
 * @param {number} effective
 * @returns {boolean}
 */
const hasLeftSide = (orientation, effective) =>
    (orientation === 0 && effective > smartSyncPosition) ||
    (orientation === 2 && effective < -smartSyncPosition);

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

/**
 * Positions that a movement crosses toward each side, for a point measured in percent of the
 * crossfader travel from the side of the deck being left.
 * @param {number} percent
 * @returns {{left: number, right: number}}
 */
const pointFromLeavingSide = percent => Object.freeze({
    left: percentToPosition(100 - percent),
    right: percentToPosition(percent),
});

// Smart Sync matches the tempo after the crossfader leaves this part of the active side.
const smartSyncPosition = percentToPosition(settings.smartSyncStartPercent);
// Auto-play starts the other deck when the crossfader passes this point.
const autoPlayBoundaries = pointFromLeavingSide(settings.autoPlayStartPercent);

/**
 * Knob position of a Mixxx gain control (-12 to +12 dB, center 0 dB) for a gain in dB.
 * @param {number} db
 * @returns {number}
 */
const gainKnobPosition = db => clamp((db + 12) / 24, 0, 1);

/**
 * Gain set for a sampler slot.
 * @param {number} sampler 1 to 8
 * @returns {number} dB
 */
const samplerGainDb = sampler => settings[`samplerPad${sampler}GainDb`];

/**
 * Sampler slot of a pad. With eight slots, the right deck uses slots 5 to 8; otherwise both
 * decks share slots 1 to 4.
 * @param {number} deckIndex
 * @param {number} pad 1 to 4
 * @param {boolean} eightSlots
 * @returns {number}
 */
const samplerSlot = (deckIndex, pad, eightSlots) => (eightSlots ? deckIndex * 4 : 0) + pad;

const activationBoundaries = Object.freeze({
    left: percentToPosition(settings.activeDeckLeftThreshold),
    right: percentToPosition(settings.activeDeckRightThreshold),
});

/** @param {number} status MIDI status byte */
const isNoteOn = status => (status & 0xF0) === 0x90;

// ---------------------------------------------------------------------------
// Engine helpers
// ---------------------------------------------------------------------------

/**
 * Timer that can run only once at a time and knows whether it is running.
 * @param {MixxxEngine} engine
 */
function createTimer(engine) {
    let id = 0;
    const stop = () => {
        if (id) engine.stopTimer(id);
        id = 0;
    };
    return {
        stop,
        isRunning: () => id !== 0,
        /**
         * @param {number} ms
         * @param {() => void} callback
         */
        once: (ms, callback) => {
            stop();
            id = engine.beginTimer(ms, () => {
                id = 0;
                callback();
            }, true);
        },
        /**
         * @param {number} ms
         * @param {() => void} callback
         */
        every: (ms, callback) => {
            stop();
            id = engine.beginTimer(ms, callback);
        },
    };
}

/**
 * Trigger a control and reset it at once. script.triggerControl keeps the control at 1 for
 * 200 ms, and Mixxx ignores another trigger during that time.
 * @param {string} group
 * @param {string} control
 */
const pulseControl = (group, control) => {
    engine.setValue(group, control, 1);
    engine.setValue(group, control, 0);
};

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
/**
 * The only definition of the active deck: the one selected by the activation thresholds.
 * Before the crossfader first reaches a threshold, the side it leans to decides.
 * @returns {number} Deck index, or -1 when no deck is assigned to the side.
 */
const activeDeckIndex = () => {
    const active = NumarkMixtrackGo.crossFader.activePadDeck;
    return active !== null ? active : deckIndexForSide(effectiveCrossfader() > 0 ? 2 : 0);
};
/**
 * A deck without a crossfader side is always audible, so it is never a monitor deck.
 * @param {DeckGroup} group
 * @returns {boolean}
 */
const isMonitorDeck = group =>
    engine.getValue(group, "orientation") !== 1 && DECK_GROUPS[activeDeckIndex()] !== group;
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
// Beat loop sizes of pads 1 to 4 in loops mode, in the order shown in the controller settings (index 0 = original sizes)
const beatloopPadSizePresets = [
    [1, 2, 4, 8],
    [0.5, 1, 2, 4],
    [0.25, 0.5, 1, 2],
    [4, 8, 16, 32],
    [1, 0.5, 0.25, 0.125], // 1/4, 1/8, 1/16, 1/32 bar in 4/4
    [4, 2, 0.5, 0.25], // 1, 1/2, 1/8, 1/16 bar in 4/4
    [2, 1, 0.5, 0.25], // 1/2, 1/4, 1/8, 1/16 bar in 4/4
    [4, 2, 1, 0.5], // 1, 1/2, 1/4, 1/8 bar in 4/4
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
    const timer = createTimer(engine);
    return {
        marks: new Map(),
        blockedUntil: {},
        start: function() {
            if (timer.isRunning()) return;
            // Clear a highlight left behind by an interrupted previous session.
            // The highlight color is reserved by this mapping.
            groups.forEach(group => {
                if (key(group) !== null && get(group, "track_color") === mainColor) {
                    set(group, -1);
                }
            });
            if (!enabled) return;
            timer.every(250, () => this.tick());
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
            const active = groups[activeDeckIndex()];
            const main = candidates.find(group => group === active) || candidates[0];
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
            timer.stop();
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
    const timer = createTimer(engine);
    return {
        /** @type {"in" | "out" | null} */
        direction: null,
        speed: 0,
        cancel: function(stop = false) {
            if (!this.direction) return;
            timer.stop();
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
            timer.stop();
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
            timer.every(10, () => {
                if (get("track_loaded") !== 1 || get("play") !== 1 ||
                    get("scratch2_enable") !== 1) {
                    this.cancel();
                    return;
                }
                const progress = clamp((now() - started) / durationMs, 0, 1);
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

    NumarkMixtrackGo.leftDeck = new NumarkMixtrackGo.Deck(0);
    NumarkMixtrackGo.rightDeck = new NumarkMixtrackGo.Deck(1);
    NumarkMixtrackGo.crossFader.activePadDeck = null;
    NumarkMixtrackGo.crossFader.updateActivePadDeck(engine.getValue("[Master]", "crossfader"));
    // Set the sampler gain that the Mixxx skins show, and leave the hidden volume at full.
    // The gain is set again whenever a sample is loaded into the slot.
    for (let i = 1; i <= 8; i++) {
        const group = `[Sampler${i}]`;
        const applyGain = () => engine.setParameter(group, "pregain", gainKnobPosition(samplerGainDb(i)));
        engine.setValue(group, "volume", 1);
        applyGain();
        engine.makeConnection(group, "track_loaded", loaded => { if (loaded === 1) applyGain(); });
    }
    NumarkMixtrackGo.autoNext.init();
    if (settings.focusLibrarySidebarOnStart) focusLibrarySidebarOnStart();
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
    // we go for a lazy start of the led setting routine  with a configurable delay.
    // A user setting is added for further tuning in the odd chance this
    // is happening with device unit specific variation or an unforeseen use case.
    engine.beginTimer(settings.initialLEDSettingDelay * 1000, () => {
        NumarkMixtrackGo.leftDeck.setDeckStartLeds();
        NumarkMixtrackGo.rightDeck.setDeckStartLeds();
        refreshFadeFxLed();
    }, true);

    // Fade FX and the manual Filter knobs share super1; keep it writable without pickup.
    // LOW retains its original soft takeover behavior.
    fadeFxGroups.forEach(group => engine.softTakeover(group, "super1", false));
    lowEqGroups.forEach(group => engine.softTakeover(group, "parameter1", true));
};

// Optional fallback player: starts the next library track on a deck after
// a configurable silence following the natural end of a track.
// Auto Next follows the highlighted library row, not the currently loaded song.
// Both decks share the library selection, but have independent end-of-track timers.
NumarkMixtrackGo.autoNext = {
    decks: {},

    makeDeck: function(deckNumber, delayMs) {
        return {
            group: `[Channel${deckNumber}]`,
            deckNumber: deckNumber,
            delayMs: delayMs,
            pollMs: 200,
            endToleranceSeconds: 1.5,
            monitorTimer: createTimer(engine),
            pendingTimer: createTimer(engine),
            // Runs while a track loaded by Auto Next waits to be started.
            startTimer: createTimer(engine),
            inhibitManualStop: false,
            wasPlaying: false,
            nearEndWhilePlaying: false,
            pendingDuration: 0,

            cancelPending: function() {
                this.pendingTimer.stop();
                this.startTimer.stop();
            },

            // A deliberate stop near the end of a track must not start the next one.
            suppress: function() {
                this.cancelPending();
                this.inhibitManualStop = true;
                this.wasPlaying = false;
                this.nearEndWhilePlaying = false;
            },

            init: function() {
                this.monitorTimer.every(this.pollMs, () => this.check());
                // track_loaded does not change when a loaded track is replaced. track_samples
                // is always reset first and set again when the new track is ready.
                engine.makeConnection(this.group, "track_samples", samples => {
                    if (samples > 0 && this.startTimer.isRunning()) {
                        this.startTimer.once(HOTCUES_LOADED_MS, () => this.startLoadedTrack());
                    }
                });
            },

            shutdown: function() {
                this.cancelPending();
                this.monitorTimer.stop();
            },

            isOtherDeckPlaying: function() {
                const otherGroup = DECK_GROUPS[2 - this.deckNumber];
                return engine.getValue(otherGroup, "track_loaded") === 1 &&
                    isPlaying(otherGroup);
            },

            startLoadedTrack: function() {
                if (engine.getValue(this.group, "track_loaded") !== 1 ||
                    engine.getValue(this.group, "play") !== 0 || this.isOtherDeckPlaying()) return;
                if (engine.getValue(this.group, "hotcue_1_status") !== 0) {
                    pulseControl(this.group, "hotcue_1_gotoandplay");
                } else {
                    engine.setValue(this.group, "play", 1);
                }
            },

            loadNext: function() {
                script.triggerControl("[Playlist]", "SelectNextTrack");
                NumarkMixtrackGo.mainTrackHighlight.beforeReplace(this.group);
                if (settings.autoNextFromFirstHotcue) {
                    this.startTimer.once(AUTO_NEXT_LOAD_TIMEOUT_MS, () => {
                        console.log(`Mixtrack Go Auto Next: deck ${this.deckNumber} track did not load`);
                    });
                    script.triggerControl(this.group, "LoadSelectedTrack");
                } else {
                    script.triggerControl(this.group, "LoadSelectedTrackAndPlay");
                }
            },

            schedule: function(duration) {
                if (this.pendingTimer.isRunning()) {
                    return;
                }
                this.pendingDuration = duration;
                this.nearEndWhilePlaying = false;
                const deck = this;
                console.log(`Mixtrack Go Auto Next: deck ${this.deckNumber} ended; waiting ${this.delayMs / 1000} s`);
                this.pendingTimer.once(this.delayMs, function() {
                    if (deck.inhibitManualStop ||
                        engine.getValue(deck.group, "track_loaded") !== 1 ||
                        engine.getValue(deck.group, "play") !== 0 ||
                        engine.getValue(deck.group, "duration") !== deck.pendingDuration) {
                        console.log(`Mixtrack Go Auto Next: deck ${deck.deckNumber} cancelled: state changed`);
                        return;
                    }
                    if (deck.isOtherDeckPlaying()) {
                        console.log(`Mixtrack Go Auto Next: deck ${deck.deckNumber} skipped: the other deck plays`);
                        deck.wasPlaying = false;
                        return;
                    }

                    deck.wasPlaying = false;
                    console.log(`Mixtrack Go Auto Next: loading the next track on deck ${deck.deckNumber}`);
                    deck.loadNext();
                });
            },

            check: function() {
                const loaded = engine.getValue(this.group, "track_loaded") === 1;
                const playing = isPlaying(this.group);
                const position = engine.getValue(this.group, "playposition");
                const duration = engine.getValue(this.group, "duration");

                // The playhead may reset as soon as the track finishes.
                if (this.wasPlaying && !playing && this.nearEndWhilePlaying &&
                    !this.inhibitManualStop && loaded && duration > 0) {
                    this.schedule(duration);
                }

                if (this.pendingTimer.isRunning()) {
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
                    const secondsLeft = duration * (1 - clamp(position, 0, 1));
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
            const state = enabled ? "on" : "off";
            console.log(`Mixtrack Go Auto Next: deck ${deckNumber} ${state} (delay ${delaySeconds} s)`);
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
    libraryFocusTimers.forEach(timer => timer.stop());
    getDecks().forEach(deck => { if (deck) deck.shutdown(); });
    NumarkMixtrackGo.autoNext.shutdown();
    NumarkMixtrackGo.led.setAllOff();
    NumarkMixtrackGo.led.setAllShiftOff();
};

// Browse encoder: context-sensitive library navigation and Preview controls.
const libraryFocusSidebar = 2;
const libraryFocusNone = 0;
const libraryFocusSearch = 1;
// Mixxx focuses the search field when its window appears, which can happen after the mapping
// starts. Move the focus a few times, but never away from a widget that the user chose.
const LIBRARY_FOCUS_ATTEMPTS_MS = [1000, 2500, 5000];

const libraryFocusTimers = LIBRARY_FOCUS_ATTEMPTS_MS.map(() => createTimer(engine));

function focusLibrarySidebarOnStart() {
    LIBRARY_FOCUS_ATTEMPTS_MS.forEach((ms, i) => libraryFocusTimers[i].once(ms, () => {
        const focused = engine.getValue("[Library]", "focused_widget");
        if (focused === libraryFocusNone || focused === libraryFocusSearch) {
            engine.setValue("[Library]", "focused_widget", libraryFocusSidebar);
        }
    }));
}
const previewDeckGroup = "[PreviewDeck1]";
const previewSeekStep = 0.08;

// As in Rekordbox, the encoder press moves between the library tree and the track list,
// and Shift + press starts or stops Preview of the selected track.
NumarkMixtrackGo.browseEncoder = {
    leftShiftHeld: false,
    normalPushHeld: false,
    shiftedPushHeld: false,
    // The current press toggled Preview: rotation is ignored until the encoder is released.
    previewPressHeld: false,

    /** Shift + press: toggle Preview once per press. */
    togglePreview: function() {
        if (this.previewPressHeld) return;
        this.previewPressHeld = true;
        script.triggerControl(previewDeckGroup, "LoadSelectedTrackAndPlay");
    },

    /** Press: open the selected tree entry, or return from the track list to the tree. */
    moveBetweenTreeAndTracks: function() {
        if (engine.getValue("[Library]", "focused_widget") === libraryFocusSidebar) {
            script.triggerControl("[Library]", "GoToItem");
        } else {
            engine.setValue("[Library]", "focused_widget", libraryFocusSidebar);
        }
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
            if (this.shiftedPushHeld || this.previewPressHeld) return;
            if (isPlaying(previewDeckGroup)) {
                if (shifted) {
                    return;
                }
                const position = engine.getValue(previewDeckGroup, "playposition");
                engine.setValue(previewDeckGroup, "playposition",
                    clamp(position + direction * previewSeekStep, 0, 1));
            } else {
                // Shift moves three entries per step, in the folder tree and in the track list.
                const steps = shifted ? 3 : 1;
                for (let i = 0; i < steps; i++) {
                    engine.setValue("[Library]", "MoveVertical", direction);
                }
            }
            return;
        }

        const isPress = isNoteOn(status) && value > 0;
        if (control === controls.browse_encoder_push_shift[1]) {
            this.shiftedPushHeld = isPress;
        } else if (control === controls.browse_encoder_push_on[1]) {
            this.normalPushHeld = isPress;
        } else {
            return;
        }
        if (!isPress) {
            if (!this.normalPushHeld && !this.shiftedPushHeld) this.previewPressHeld = false;
            return;
        }
        if (this.shiftedPushHeld || this.leftShiftHeld) {
            this.togglePreview();
        } else {
            this.moveBetweenTreeAndTracks();
        }
    },
};

// Long-held MODE emits a separate Shift note on each deck.
// Only the opposite deck's held Shift permits a pad mode change.
NumarkMixtrackGo.modeShiftHeld = [false, false];
// Shift engaged during the current MODE press, so its release is not a MODE tap.
NumarkMixtrackGo.modeShiftEngaged = [false, false];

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
    const timer = createTimer(engine);
    return {
        stop: timer.stop,
        shift: function(held) {
            timer.stop();
            render();
            // Firmware may restore its own LED state just after the MIDI event.
            if (held) timer.every(100, render);
            else timer.once(50, render);
        }
    };
}

/**
 * Beats to jump back from the current position, or null to go to the track start instead
 * because the start is closer than the wanted jump.
 * @param {number} wanted Beats to jump back
 * @param {number} beatsBefore Beats between the track start and the current position
 * @returns {number | null}
 */
const modeTapJumpBeats = (wanted, beatsBefore) => beatsBefore + 0.01 >= wanted ? wanted : null;

/**
 * MODE tap in Hot Cue mode on a stopped deck: jump back by the configured bars (4 beats each),
 * or to the track start when it is closer.
 * @param {DeckGroup} group
 */
function modeTapBeatJump(group) {
    if (engine.getValue(group, "track_loaded") !== 1 || isPlaying(group)) return;
    const beatsBefore = engine.getValue(group, "playposition") * engine.getValue(group, "duration") *
        engine.getValue(group, "file_bpm") / 60;
    const beats = modeTapJumpBeats(settings.modeTapBeatJumpBars * 4, beatsBefore);
    if (beats === null) pulseControl(group, "start");
    else engine.setValue(group, "beatjump", -beats);
}

NumarkMixtrackGo.rightShift = {
    input: function(_channel, _control, value, status) {
        NumarkMixtrackGo.modeShiftHeld[1] = isNoteOn(status) && value > 0;
        if (NumarkMixtrackGo.modeShiftHeld[1]) NumarkMixtrackGo.modeShiftEngaged[1] = true;
        if (NumarkMixtrackGo.rightDeck) {
            NumarkMixtrackGo.rightDeck.modeLedRefresh.shift(NumarkMixtrackGo.modeShiftHeld[1]);
        }
    },
};

// Preserve the left Shift's existing library encoder behavior.
NumarkMixtrackGo.leftShift = {
    input: function(_channel, _control, value, status) {
        const encoder = NumarkMixtrackGo.browseEncoder;
        encoder.leftShiftHeld = isNoteOn(status) && value > 0;
        NumarkMixtrackGo.modeShiftHeld[0] = encoder.leftShiftHeld;
        if (encoder.leftShiftHeld) NumarkMixtrackGo.modeShiftEngaged[0] = true;
        if (NumarkMixtrackGo.leftDeck) {
            NumarkMixtrackGo.leftDeck.modeLedRefresh.shift(encoder.leftShiftHeld);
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
            fadeFxGroups.forEach(group => script.triggerControl(group, "next_chain_preset"));
        }
    },
});
const fadeFxGroups = DECK_GROUPS.map(group => `[QuickEffectRack1_${group}]`);
const lowEqGroups = DECK_GROUPS.map(group => `[EqualizerRack1_${group}_Effect1]`);

const setFadeFxFilters = (values) => {
    fadeFxGroups.forEach((group, index) => engine.setValue(group, "super1", values[index]));
};

const resetFadeFxFilters = () => setFadeFxFilters([0.5, 0.5]);

/**
 * @param {string} group
 * @returns {boolean}
 */
const isPlaying = group => engine.getValue(group, "play") === 1;

// The Quick Effect must be active and fully wet for the manual filter to be audible.
const enableManualQuickEffect = (group) => {
    const slot = `${group.slice(0, -1)}_Effect1]`;
    if (engine.getValue(group, "enabled") !== 1) engine.setValue(group, "enabled", 1);
    if (engine.getValue(group, "mix") !== 1) engine.setValue(group, "mix", 1);
    if (engine.getValue(slot, "loaded") && !engine.getValue(slot, "enabled")) {
        engine.setValue(slot, "enabled", 1);
    }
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
     * @typedef {{targetRate: number, startRate: number | null, startedAt: number}} RecoveryState
     * @type {(RecoveryState | null)[]}
     */
    const states = [null, null];
    const timers = groups.map(() => createTimer(engine));
    // Rates to return to once a tempo-synced monitor deck becomes the active deck.
    /** @type {(number | null)[]} */
    const prepared = [null, null];
    const get = (group, key) => engine.getValue(group, key);
    const set = (group, key, value) => engine.setValue(group, key, value);
    const cancel = group => {
        const index = groups.indexOf(group);
        if (index < 0) return;
        prepared[index] = null;
        timers[index].stop();
        states[index] = null;
    };
    return {
        start: function(group, originalRate) {
            const index = groups.indexOf(group);
            if (index < 0 || NumarkMixtrackGo.crossFader.activePadDeck !== index ||
                !Number.isFinite(originalRate)) return;
            cancel(group);
            /** @type {RecoveryState} */
            const state = {targetRate: originalRate, startRate: null, startedAt: 0};
            states[index] = state;
            timers[index].every(20, () => {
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
            if (index < 0) return;
            let rate = prepared[index];
            if (settings.hardActiveDeckLock) {
                // The locked deck always returns to the original tempo of its track, whether it was
                // changed by sync or by hand. With Sync Lock, the tempo belongs to both decks.
                if (states[index] || get(group, "sync_mode") > 0) return;
                rate = 0;
            }
            if (rate === null) return;
            this.start(group, rate);
        },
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
    const timer = createTimer(engine);
    /** @type {number | null} Deck that was playing when the edge was reached */
    let deckToStop = null;
    const cancel = () => {
        timer.stop();
        deckToStop = null;
    };
    return {
        cancel,
        /** @param {number} activeIndex */
        edgeReached: function(activeIndex) {
            cancel();
            const monitorIndex = 1 - activeIndex;
            if (settings.stopMonitorDeckOnActivation &&
                isPlaying(DECK_GROUPS[monitorIndex])) deckToStop = monitorIndex;
            const finish = () => {
                const index = deckToStop;
                deckToStop = null;
                if (index !== null) {
                    stopDeck(index);
                    resetDeckTempo(engine, pitchRecovery, DECK_GROUPS[index]);
                }
                pitchRecovery.activate(DECK_GROUPS[activeIndex]);
            };
            if (delayMs === 0) finish();
            else timer.once(delayMs, finish);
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
    /** @type {ScriptConnection | null} Blinks the SYNC LEDs while Smart Sync is enabled */
    let blinkConnection = null;
    return {
        enabled: false,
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
            if (blinkConnection) blinkConnection.disconnect();
            blinkConnection = null;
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
            blinkConnection = engine.makeConnection("[App]", "indicator_500ms", value => {
                this.blink = value !== 0;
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
 * SYNC buttons. As on the DDJ-FLX4: press for Beat Sync, hold for Sync Lock of this deck,
 * press again to turn Sync Lock off. With "SYNC buttons work as Smart Sync": press for Beat Sync,
 * hold one for Sync Lock of both decks, hold both for Smart Sync, and with Smart Sync
 * three quick presses on the monitor deck reset its tempo.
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
    const hold = createTimer(engine);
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
    // DDJ-FLX4 behavior: Sync Lock turns on while the button is held, so a release only syncs once.
    let lockedByHold = false;
    const standardInput = (index, pressed) => {
        const group = groups[index];
        if (pressed) {
            lockedByHold = false;
            if (engine.getValue(group, "sync_enabled") === 1) {
                engine.setValue(group, "sync_enabled", 0);
                lockedByHold = true;
                return;
            }
            hold.once(SYNC_LOCK_HOLD_MS, () => {
                if (!down[index] || smartSync.enabled) return;
                lockedByHold = true;
                engine.setValue(group, "sync_enabled", 1);
            });
            return;
        }
        hold.stop();
        if (lockedByHold) return;
        pitchRecovery.cancel(group);
        trigger(group, "beatsync");
    };
    return {
        stop: function() {
            hold.stop();
            down[0] = false;
            down[1] = false;
            chord = false;
        },
        updateLeader,
        input: function(_channel, _control, value, status, deckGroup) {
            const index = groups.indexOf(deckGroup);
            const pressed = isNoteOn(status) && value > 0;
            if (index < 0 || down[index] === pressed) return;
            down[index] = pressed;
            // Both SYNC buttons held for a second toggle Smart Sync, in either SYNC mode,
            // so Smart Sync enabled at startup can always be turned off.
            if (pressed && down.every(Boolean) && !chord) {
                chord = true;
                pressCount.fill(0);
                hold.once(1000, () => {
                    if (down.every(Boolean)) smartSync.toggle();
                });
                return;
            }
            if (chord) {
                if (pressed) return;
                hold.stop();
                if (!down.some(Boolean)) chord = false;
                return;
            }
            if (!settings.syncButtonsSmart) {
                standardInput(index, pressed);
                return;
            }
            if (pressed) {
                pressedAt[index] = now();
                if (now() - releasedAt[index] > SYNC_SERIES_MS) pressCount[index] = 0;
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
    pulseControl,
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
 * One crossfader movement, described before any control changes.
 * @typedef {object} CrossfaderMove
 * @property {number} value MIDI value, 0 to 127
 * @property {number} previous Previous MIDI value
 * @property {number} position Mixxx crossfader position, -1 to 1
 * @property {number} effective Position after applying the Mixxx reverse option
 * @property {number} previousEffective
 * @property {boolean} reversed
 * @property {boolean} atEdge The fader is at a physical end
 * @property {boolean} enteredEdge The fader has just reached a physical end
 */

/**
 * @param {number} value
 * @param {number} previous
 * @param {number | null} lastPosition Last received value, or null before the first message
 * @param {boolean} reversed
 * @returns {CrossfaderMove}
 */
// Physical crossfaders do not always reach 0 or 127, so a few steps count as the end.
const CROSSFADER_EDGE_STEPS = 3;

/**
 * Physical end of the crossfader: 0 for the left end, 2 for the right end.
 * @param {number | null} value MIDI value
 * @returns {0 | 2 | null}
 */
const crossfaderEdge = value => value === null ? null
    : value <= CROSSFADER_EDGE_STEPS ? 0 : value >= MIDI_MAX - CROSSFADER_EDGE_STEPS ? 2 : null;

function describeCrossfaderMove(value, previous, lastPosition, reversed) {
    const position = script.absoluteLin(value, -1.0, 1.0, 0, MIDI_MAX);
    const previousPosition = script.absoluteLin(previous, -1.0, 1.0, 0, MIDI_MAX);
    return {
        value, previous, position, reversed,
        effective: toEffectivePosition(position, reversed),
        previousEffective: toEffectivePosition(previousPosition, reversed),
        atEdge: crossfaderEdge(value) !== null,
        enteredEdge: crossfaderEdge(value) !== null && crossfaderEdge(value) !== crossfaderEdge(lastPosition),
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
    function autoPlayIncomingDeck(move) {
        if (!settings.autoPlayOnActiveDeckSwitch) return;
        const side = crossedActivationSide(move.previousEffective, move.effective, autoPlayBoundaries);
        if (side === null) return;
        const next = deckIndexForSide(side);
        const deck = getDecks()[next];
        if (deck && engine.getValue(DECK_GROUPS[next], "track_loaded") === 1 &&
            engine.getValue(DECK_GROUPS[next], "play") === 0) {
            deck.autoStart();
        }
    },
    function enforceHardLock() {
        if (!settings.hardActiveDeckLock) return;
        getDecks().forEach(deck => { if (deck) deck.enforceHardLock(); });
    },
    function cueSilentDeck(move) {
        if (!settings.autoPflAtCrossfaderEdges || !move.enteredEdge) return;
        // With a reversed crossfader the audible side is swapped.
        const rightAudible = (crossfaderEdge(move.value) === 2) !== move.reversed;
        engine.setValue("[Channel1]", "pfl", rightAudible ? 1 : 0);
        engine.setValue("[Channel2]", "pfl", rightAudible ? 0 : 1);
    },
    function cueBothDecksInCenter(move) {
        if (!settings.autoPflBothInCenter) return;
        const percent = value => value / MIDI_MAX * 100;
        const inCenter = value => percent(value) >= settings.autoPflCenterLeftPercent &&
            percent(value) <= settings.autoPflCenterRightPercent;
        // Only on entering the zone, so PFL can still be changed by hand inside it.
        if (!inCenter(move.value) || inCenter(move.previous)) return;
        DECK_GROUPS.forEach(group => engine.setValue(group, "pfl", 1));
    },
    function finishHandoff(move) {
        const active = NumarkMixtrackGo.crossFader.activePadDeck;
        if (!move.atEdge) NumarkMixtrackGo.handoff.cancel();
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
        if (!settings.resetPadModeOnDeckChange) return;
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
                lowEqGroups.forEach(group => engine.softTakeoverIgnoreNextValue(group, "parameter1"));
            } else {
                filterLowSwitch = 0;
                fadeFxGroups.forEach(enableManualQuickEffect);
            }
            console.log(`Mixtrack Go Filter/Low: mode=${filterLowSwitch === 0 ? "FILTER" : "LOW"}`);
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
 * LOAD gestures: single press loads, double press clones, long press ejects.
 * @param {MixxxEngine} engine
 * @param {{cancelAutoNext: () => void, load: () => void, clone: () => void, eject: () => void}} actions
 */
function createLoadGesture(engine, actions) {
    const hold = createTimer(engine);
    const tap = createTimer(engine);
    let held = false;
    let longPress = false;
    let doublePress = false;
    return {
        stop: function() {
            hold.stop();
            tap.stop();
            held = false;
        },
        input: function(_channel, _control, value, status) {
            const pressed = isNoteOn(status) && value > 0;
            if (pressed === held) return;
            held = pressed;
            if (pressed) {
                actions.cancelAutoNext();
                longPress = false;
                doublePress = tap.isRunning();
                tap.stop();
                hold.once(1000, () => {
                    longPress = true;
                    actions.eject();
                });
                return;
            }
            hold.stop();
            if (longPress) return;
            if (doublePress) actions.clone();
            else tap.once(300, actions.load);
        }
    };
}

// ---------------------------------------------------------------------------
// Deck parts: each factory owns one responsibility and its own state
// ---------------------------------------------------------------------------

/**
 * Identity of one deck, shared by its parts.
 * @typedef {object} DeckContext
 * @property {DeckIndex} index
 * @property {number} number Mixxx deck number, 1 or 2
 * @property {DeckGroup} group
 * @property {number} otherNumber
 * @property {DeckGroup} otherGroup
 */

/**
 * @param {DeckIndex} index
 * @returns {DeckContext}
 */
const createDeckContext = index => ({
    index, number: index + 1, group: DECK_GROUPS[index],
    otherNumber: 2 - index, otherGroup: DECK_GROUPS[1 - index],
});

/**
 * Button that acts only when pressed.
 * @param {() => void} action
 */
const createPressButton = action => new components.Button({
    input: function(_channel, _control, value) {
        if (value === MIDI_MAX) action();
    }
});

/**
 * Fade the channel volume on Play/Pause. The volume fader is automated temporarily. Its prior
 * value is restored after the fade, because the physical fader is not motorized.
 * @param {MixxxEngine} engine
 * @param {DeckGroup} group
 * @param {number} durationMs
 */
function createVolumeFade(engine, group, durationMs) {
    const intervalMs = 25;
    const steps = Math.ceil(durationMs / intervalMs);
    const timer = createTimer(engine);
    /** @type {number | null} */
    let normalVolume = null;
    return {
        /** @type {"in" | "out" | null} */
        direction: null,
        pause: timer.stop,
        cancel: function() {
            timer.stop();
            if (normalVolume !== null) engine.setValue(group, "volume", normalVolume);
            normalVolume = null;
            this.direction = null;
        },
        // A second press reverses a fade rather than causing an abrupt cut.
        toggle: function() {
            const playing = isPlaying(group);
            const starting = this.direction ? this.direction === "out" : !playing;
            const volume = engine.getValue(group, "volume");
            timer.stop();
            if (normalVolume === null) normalVolume = volume;
            this.direction = starting ? "in" : "out";
            const from = starting && !playing ? 0 : volume;
            const to = starting ? normalVolume : 0;
            if (starting && !playing) {
                engine.setValue(group, "volume", 0);
                engine.setValue(group, "play", 1);
            }
            const finish = () => {
                timer.stop();
                if (!starting) engine.setValue(group, "play", 0);
                this.cancel();
            };
            if (durationMs === 0) {
                finish();
                return;
            }
            let step = 0;
            timer.every(intervalMs, () => {
                const progress = Math.min(1, ++step / steps);
                engine.setValue(group, "volume", from + (to - from) * progress);
                if (progress === 1) finish();
            });
        },
    };
}

/**
 * Start, stop and protect one deck.
 * @param {DeckContext} deck
 */
function createTransport(deck) {
    const {group, number} = deck;
    const loadWait = createTimer(engine);
    const phaseConfirm = createTimer(engine);
    // Only a deck that joins a playing deck may be moved; the deck already heard must not jump.
    let startedIntoMix = false;
    let previousPlayState = engine.getValue(group, "play");

    const fade = createVolumeFade(engine, group, settings.playFadeDurationSeconds * 1000);
    const vinyl = createVinylTransport(engine, group, settings.vinylTransportSeconds * 1000,
        () => { if (startedIntoMix) NumarkMixtrackGo.smartSync.confirmPhase(deck.index); });
    const motion = settings.vinylTransportEnabled ? vinyl : fade;

    const isDeckPlaying = () => isPlaying(group);
    // The deck stands on the CUE point or a hotcue, within 50 ms.
    const isAtCue = () => {
        const samples = engine.getValue(group, "track_samples");
        if (samples <= 0) return false;
        const position = engine.getValue(group, "playposition") * samples;
        const tolerance = 0.05 * 2 * engine.getValue(group, "track_samplerate");
        const cues = [engine.getValue(group, "cue_point"), ...PAD_NUMBERS
            .filter(pad => engine.getValue(group, `hotcue_${pad}_status`) !== 0)
            .map(pad => engine.getValue(group, `hotcue_${pad}_position`))];
        return cues.some(cue => cue >= 0 && Math.abs(position - cue) <= tolerance);
    };
    const startsInstantly = () => settings.instantStartFromCue && isAtCue();
    const isProtected = () => settings.hardActiveDeckLock && !isMonitorDeck(group) && isDeckPlaying();
    const autoNext = () => NumarkMixtrackGo.autoNext.decks[number];
    const suppressAutoNext = () => {
        if (autoNext()) autoNext().suppress();
    };
    const stopScratch = () => {
        if (engine.isScratching(number)) engine.scratchDisable(number, false);
    };
    // Stop immediately and end every transition that could restart or mute the deck.
    const stop = () => {
        loadWait.stop();
        suppressAutoNext();
        vinyl.cancel();
        fade.cancel();
        stopScratch();
        engine.setValue(group, "play", 0);
    };

    const playConnection = engine.makeConnection(group, "play", () => {
        const playing = engine.getValue(group, "play");
        if (playing !== previousPlayState) {
            previousPlayState = playing;
            phaseConfirm.stop();
            startedIntoMix = playing === 1 && isPlaying(deck.otherGroup);
            if (playing === 1) {
                NumarkMixtrackGo.smartSync.deckStarted(deck.index);
                if (startedIntoMix) phaseConfirm.once(PHASE_CONFIRM_MS, () => {
                    // Vinyl Start confirms the phase itself when the ramp ends.
                    if (vinyl.direction !== "in") NumarkMixtrackGo.smartSync.confirmPhase(deck.index);
                });
            } else {
                NumarkMixtrackGo.handoff.deckStopped(deck.index, NumarkMixtrackGo.crossFader.activePadDeck);
            }
        }
        if (playing !== 1) {
            NumarkMixtrackGo.led.set("play", "dim", deck.index);
            // If play stops and Fade FX is on, the effects need to be reset (same on Serato).
            if (isFadeFxOn) resetFadeFxFilters();
        }
    });

    return {
        loadWait, isPlaying: isDeckPlaying, isProtected, stop, suppressAutoNext,
        refreshLed: () => playConnection.trigger(),
        cancelVinyl: () => vinyl.cancel(),
        cancelAutoNext: () => {
            if (autoNext()) autoNext().cancelPending();
        },
        // The crossfader already fades the deck in, so start at full volume.
        autoStart: () => {
            if (isDeckPlaying()) return;
            loadWait.stop();
            if (autoNext()) {
                autoNext().cancelPending();
                autoNext().inhibitManualStop = false;
            }
            // Seek before starting, so that Vinyl Start ramps up from Hot Cue 1 too.
            const fromHotcue = settings.autoPlayFromFirstHotcue && engine.getValue(group, "hotcue_1_status") !== 0;
            if (fromHotcue) pulseControl(group, "hotcue_1_goto");
            const instant = settings.instantStartFromCue && (fromHotcue || isAtCue());
            if (settings.vinylTransportEnabled && !instant) vinyl.toggle();
            else engine.setValue(group, "play", 1);
        },
        toggle: () => {
            if (isProtected()) return;
            loadWait.stop();
            const starting = motion.direction ? motion.direction === "out" : !isDeckPlaying();
            if (autoNext()) {
                autoNext().cancelPending();
                autoNext().inhibitManualStop = !starting;
            }
            if (starting && !motion.direction && startsInstantly()) {
                engine.setValue(group, "play", 1);
                return;
            }
            motion.toggle();
        },
        stopAndRewind: () => {
            if (!isMonitorDeck(group) || engine.getValue(group, "track_loaded") !== 1) return;
            stop();
            engine.setValue(group, "playposition", 0);
        },
        stopForMonitor: () => {
            if (engine.getValue(group, "track_loaded") !== 1 || !isDeckPlaying()) return;
            vinyl.cancel();
            engine.setValue(group, "scratch2_enable", 0);
            engine.setValue(group, "scratch2", 0);
            stop();
        },
        // Restore the volume only after the deck has stopped, so that it is not heard again.
        stopForLoad: () => {
            fade.pause();
            vinyl.cancel();
            engine.setValue(group, "play", 0);
            fade.cancel();
        },
        protect: () => {
            stopScratch();
            if (!isProtected()) return;
            if (fade.direction === "out") fade.cancel();
            if (vinyl.direction === "out") vinyl.cancel();
        },
        // Touching the platter must not cancel an in-progress Vinyl Stop.
        // Complete the stop immediately; otherwise cancel() would leave playback running.
        platterTouched: () => vinyl.cancel(vinyl.direction === "out"),
        shutdown: () => {
            fade.cancel();
            phaseConfirm.stop();
            loadWait.stop();
            vinyl.cancel();
        },
    };
}

/**
 * PLAY gestures: press toggles, double press rewinds the monitor deck, and a long press
 * stops a protected deck.
 * @param {DeckContext} deck
 * @param {ReturnType<typeof createTransport>} transport
 */
function createPlayButton(deck, transport) {
    const tap = createTimer(engine);
    const hold = createTimer(engine);
    let held = false;
    return new components.Button({
        cancelTap: tap.stop,
        togglePlayback: transport.toggle,
        stop: () => {
            tap.stop();
            hold.stop();
            held = false;
        },
        input: function(_channel, _control, value) {
            if (value !== MIDI_MAX) {
                held = false;
                hold.stop();
                return;
            }
            if (held) return;
            held = true;
            if (transport.isProtected()) {
                hold.once(PLAY_HOLD_STOP_MS, () => {
                    if (held && transport.isProtected()) transport.stop();
                });
                return;
            }
            if (settings.monitorDeckDoubleTapRewind && isMonitorDeck(deck.group)) {
                if (tap.isRunning()) {
                    tap.stop();
                    transport.stopAndRewind();
                    return;
                }
                // Act on the first press immediately; the timer only keeps
                // the double-press window open.
                tap.once(300, () => {});
            }
            transport.toggle();
        },
    });
}

/**
 * Load, clone or eject a track. A playing deck is stopped first, and only if it is hidden.
 * @param {DeckContext} deck
 * @param {ReturnType<typeof createTransport>} transport
 */
function createTrackLoader(deck, transport) {
    const {group, otherGroup} = deck;
    const log = message => console.log(`Mixtrack Go LOAD ${group}: ${message}`);
    const isLoaded = deckGroup => engine.getValue(deckGroup, "track_loaded") === 1;

    // This is a LOAD gesture policy, not a guarantee of acoustic silence: the crossfader must
    // be at least 10% of the distance from the center to the edge on the other deck's side.
    const isHidden = () => {
        const effective = effectiveCrossfader();
        const hiddenSide = effective <= -0.1 ? 2 : effective >= 0.1 ? 0 : null;
        return isMonitorDeck(group) && hiddenSide !== null &&
            engine.getValue(group, "orientation") === hiddenSide &&
            engine.getValue(otherGroup, "orientation") === 2 - hiddenSide;
    };

    /** @param {() => void} action Replaces the track; the deck must be stopped. */
    const replaceTrack = action => {
        transport.cancelVinyl();
        NumarkMixtrackGo.mainTrackHighlight.beforeReplace(group);
        action();
    };

    /**
     * @param {string} name Used in the log
     * @param {() => void} action
     * @param {{canRun?: () => boolean, allowPlaying?: boolean}} [options]
     */
    const request = (name, action, {canRun = () => true, allowPlaying = true} = {}) => {
        if (!canRun()) return;
        const run = () => {
            if (canRun()) replaceTrack(action);
        };
        transport.loadWait.stop();
        if (engine.getValue(group, "play") === 0) {
            run();
            return;
        }
        if (!allowPlaying || !isHidden()) {
            log(`${name} blocked: the deck is playing, crossfader=${engine.getValue("[Master]", "crossfader")}`);
            return;
        }
        transport.suppressAutoNext();
        transport.stopForLoad();

        // The library rejects loads into playing decks. Always allow the
        // asynchronous stop to reach the engine before triggering a replacement.
        // Abort if the deck is no longer classified as inactive or does not stop within 500 ms.
        const waitForStop = attemptsLeft => transport.loadWait.once(50, () => {
            if (!isHidden()) {
                log(`${name} cancelled: crossfader moved`);
                return;
            }
            transport.suppressAutoNext();
            if (engine.getValue(group, "play") === 0) {
                log(`${name}: inactive deck stopped, executing`);
                run();
            } else if (attemptsLeft > 1) {
                waitForStop(attemptsLeft - 1);
            } else {
                log(`${name} cancelled: deck did not stop`);
            }
        });
        waitForStop(10);
    };

    return {
        replaceTrack,
        load: () => request("load", () => script.triggerControl(group, "LoadSelectedTrack")),
        // The native clone command takes the source deck number, not a generic button value.
        clone: () => request("clone", () => engine.setValue(group, "CloneFromDeck", deck.otherNumber),
            {canRun: () => isLoaded(otherGroup)}),
        eject: () => request("eject", () => script.triggerControl(group, "eject"),
            {canRun: () => isLoaded(group), allowPlaying: settings.allowEjectPlayingHiddenDeck}),
    };
}

/**
 * Cue buttons of one deck.
 * @param {DeckContext} deck
 * @param {ReturnType<typeof createTransport>} transport
 */
function createCueButtons(deck, transport) {
    const {group} = deck;
    const cueSet = createTimer(engine);
    return {
        stop: cueSet.stop,
        // Shift + Cue returns the track to its beginning, as on the DDJ-FLX4. With the option it
        // also moves the cue point there (per Numark/Serato docs).
        returnToStart: createPressButton(() => {
            if (transport.isProtected()) return;
            pulseControl(group, "start");
            if (!settings.shiftCueSetsCuePoint) return;
            // The seek needs a moment to be applied before the cue can be set at the new position.
            cueSet.once(50, () => pulseControl(group, "cue_set"));
        }),
        playFromCue: createPressButton(() => {
            if (!transport.isProtected()) script.triggerControl(group, "cue_gotoandplay");
        }),
        cue: new components.Button({
            input: function(_channel, _control, value) {
                if (value > 0 && transport.isProtected()) return;
                engine.setValue(group, "cue_default", value > 0 ? 1 : 0);
            }
        }),
    };
}

/**
 * Stem state, mute controls and the ACAPEL/INSTRU buttons.
 * @param {DeckContext} deck
 * @param {() => boolean} arePadsShowingStems
 * @param {(step: number) => void} stepPadMode Select the next (1) or previous (-1) pad mode
 */
function createStems(deck, arePadsShowingStems, stepPadMode) {
    const {group, index} = deck;
    const led = NumarkMixtrackGo.led;
    // Mixxx stem order: drums, bass, synths, vocals.
    const stemGroups = STEM_NUMBERS.map(stem => `[Channel${deck.number}_Stem${stem}]`);
    let loaded = false;

    const isMuted = stem => engine.getValue(stemGroups[stem - 1], "mute") === 1;
    const setMuted = (stem, muted) => engine.setValue(stemGroups[stem - 1], "mute", muted ? 1 : 0);
    const refreshPad = stem => led.setPad(stem, isMuted(stem) ? "off" : "bright", index);
    const isAcapella = () => isAcapellaMix(STEM_NUMBERS.map(isMuted));
    const isInstrumental = () => isInstrumentalMix(STEM_NUMBERS.map(isMuted));

    const refreshButtons = () => {
        /** @type {(active: boolean) => LedLevel} */
        const level = active => settings.stemsButtonsAsModeKeys ? "dim"
            : !loaded ? "off" : active ? "bright" : "dim";
        led.set("acapel", level(isAcapella()), index);
        led.set("instru", level(isInstrumental()), index);
    };

    // Undefined in Mixxx before 2.6.
    const countConnection = engine.makeConnection(group, "stem_count", () => {
        loaded = engine.getValue(group, "stem_count") > 0;
        if (arePadsShowingStems()) {
            if (loaded) STEM_NUMBERS.forEach(refreshPad);
            else led.setAllPads("off", index);
        }
        refreshButtons();
    });
    STEM_NUMBERS.forEach(stem => {
        engine.makeConnection(stemGroups[stem - 1], "mute", () => {
            if (!loaded) return;
            if (arePadsShowingStems()) refreshPad(stem);
            refreshButtons();
        });
    });

    // Each button applies its mix, or unmutes the stems if that mix is already active.
    // As mode keys, INSTRU selects this deck's next pad mode and ACAPEL the previous one.
    const createMixButton = (modeStep, isActive, mutedStems) => createPressButton(() => {
        if (settings.stemsButtonsAsModeKeys) {
            stepPadMode(modeStep);
            return;
        }
        if (!loaded) return;
        if (isActive()) mutedStems.forEach(stem => setMuted(stem, false));
        else STEM_NUMBERS.forEach(stem => setMuted(stem, mutedStems.includes(stem)));
    });

    const refresh = () => {
        if (countConnection) countConnection.trigger();
    };
    return {
        refresh,
        /** @param {boolean} trackLoaded */
        trackChanged: trackLoaded => {
            loaded = false;
            if (trackLoaded) refresh();
        },
        renderPads: () => {
            if (engine.getValue(group, "stem_count") <= 0) return;
            loaded = true;
            STEM_NUMBERS.forEach(refreshPad);
        },
        /** @param {number} stem */
        toggle: stem => {
            if (loaded) script.toggleControl(stemGroups[stem - 1], "mute");
        },
        /**
         * Play one stem alone, as Shift + pad does on the DDJ-FLX4.
         * @param {number} stem
         */
        solo: stem => {
            // Without this stem in the track, muting the others would silence the deck.
            if (!loaded || stem > engine.getValue(group, "stem_count")) return;
            STEM_NUMBERS.forEach(other => setMuted(other, other !== stem));
        },
        acapelButton: createMixButton(-1, isAcapella, [1, 2, 3]),
        instruButton: createMixButton(1, isInstrumental, [4]),
    };
}

/**
 * @typedef {object} PadBehavior
 * @property {(padNumber: number, pressed: boolean, shifted: boolean) => void} input
 * @property {() => void} render Draw all pads when the mode is selected
 * @property {() => void} [release] End actions that still run when the mode is left
 */

// Value of hotcue_X_type for saved loops. Moving only their start would change the length.
const HOTCUE_TYPE_LOOP = 4;

/**
 * Position for a new hotcue at this moment: the closest beat with Quantize, else the play position.
 * @param {DeckGroup} group
 * @returns {number} Position in engine samples
 */
function hotcuePositionNow(group) {
    const beat = engine.getValue(group, "beat_closest");
    return engine.getValue(group, "quantize") === 1 && beat >= 0 ? beat
        : engine.getValue(group, "playposition") * engine.getValue(group, "track_samples");
}

/**
 * Move a hotcue that exists to a position. Mixxx rejects the very start of the track,
 * so the first frame becomes the next one.
 * @param {DeckGroup} group
 * @param {string} hotcue Control prefix, for example hotcue_1
 * @param {number} position Position in engine samples
 */
function placeHotcue(group, hotcue, position) {
    engine.setValue(group, `${hotcue}_position`, Math.max(2, position));
}

/**
 * Move an existing hotcue to the position of a stopped deck on a double press. The first press
 * has already jumped to the hotcue, so the position before that jump is remembered.
 * @param {DeckGroup} group
 */
function createHotcueMover(group) {
    /** @type {number | null} Position in engine samples */
    let target = null;
    return {
        /** @param {string} hotcue Control prefix, for example hotcue_1 */
        remember: hotcue => {
            target = null;
            if (isPlaying(group) ||
                engine.getValue(group, `${hotcue}_type`) === HOTCUE_TYPE_LOOP) return;
            target = hotcuePositionNow(group);
        },
        /**
         * @param {string} hotcue
         * @returns {boolean} False when the first press did not find a movable hotcue
         */
        move: hotcue => {
            if (target === null) return false;
            placeHotcue(group, hotcue, target);
            // The first press may have started playback.
            if (isPlaying(group)) engine.setValue(group, "play", 0);
            engine.setValue(group, "playposition",
                clamp(target / engine.getValue(group, "track_samples"), 0, 1));
            target = null;
            return true;
        },
        forget: () => { target = null; },
    };
}

/**
 * Hot Cue mode, as on the DDJ-FLX4: an empty pad sets a hotcue, Shift + pad deletes it.
 * On a playing deck a press jumps to the hotcue. On a stopped deck holding the pad plays
 * from the hotcue, and the release returns to it and stops (Mixxx hotcue_X_activate).
 * Options: seek only, delete by a long press (then the press starts playback as before),
 * and a double press on a stopped deck to set or move a hotcue.
 * @param {DeckContext} deck
 * @param {() => boolean} isSelected
 * @returns {PadBehavior & {release: () => void}}
 */
function createHotcuePads(deck, isSelected) {
    const {group, index} = deck;
    const connections = PAD_NUMBERS.map(pad => {
        const control = `hotcue_${pad}_status`;
        return engine.makeConnection(group, control, () => {
            if (!isSelected()) return;
            const level = engine.getValue(group, control) === 0 ? "off" : "bright";
            NumarkMixtrackGo.led.setPad(pad, level, index);
            NumarkMixtrackGo.led.setPadShift(pad, level, index);
        });
    });
    const holdTimers = PAD_NUMBERS.map(() => createTimer(engine));
    const doublePressTimers = PAD_NUMBERS.map(() => createTimer(engine));
    const mover = createHotcueMover(group);
    /** @type {(number | null)[]} Position of a playing deck at the first press on an empty pad */
    const firstPressPositions = PAD_NUMBERS.map(() => null);
    const placeTimers = PAD_NUMBERS.map(() => createTimer(engine));
    // Pads whose hotcue_X_activate is held, so the release ends a preview.
    const activated = PAD_NUMBERS.map(() => false);
    /** @param {number} pad */
    const deactivate = pad => {
        if (!activated[pad - 1]) return;
        activated[pad - 1] = false;
        engine.setValue(group, `hotcue_${pad}_activate`, 0);
    };
    /**
     * @param {number} pad
     * @returns {boolean} This is the second of two quick presses on the same pad
     */
    const isDoublePress = pad => {
        const timer = doublePressTimers[pad - 1];
        const second = timer.isRunning();
        doublePressTimers.forEach(other => other.stop());
        if (!second) timer.once(settings.hotcueDoublePressSeconds * 1000, () => {});
        return second;
    };
    return {
        render: () => connections.forEach(connection => connection.trigger()),
        release: () => {
            [...holdTimers, ...doublePressTimers, ...placeTimers].forEach(timer => timer.stop());
            PAD_NUMBERS.forEach(deactivate);
        },
        input: (pad, pressed, shifted) => {
            const hold = holdTimers[pad - 1];
            hold.stop();
            if (!pressed) {
                deactivate(pad);
                return;
            }
            const hotcue = `hotcue_${pad}`;
            const clear = () => pulseControl(group, `${hotcue}_clear`);
            if (shifted) {
                doublePressTimers[pad - 1].stop();
                clear();
                return;
            }
            const status = engine.getValue(group, `${hotcue}_status`);
            const second = isDoublePress(pad);
            if (status === 0) {
                mover.forget();
                const playing = isPlaying(group);
                const needsDoublePress = playing ? settings.hotcueDoublePressOnPlayingDeck
                    : settings.hotcueDoublePressOnStoppedDeck;
                if (needsDoublePress && !second) {
                    firstPressPositions[pad - 1] = playing ? hotcuePositionNow(group) : null;
                    return;
                }
                // Holding the pad after this must not delete the new hotcue.
                pulseControl(group, `${hotcue}_set`);
                const target = needsDoublePress ? firstPressPositions[pad - 1] : null;
                firstPressPositions[pad - 1] = null;
                // The playing deck has moved on since the first press, so return the hotcue there.
                if (target !== null) {
                    const place = () => {
                        if (engine.getValue(group, `${hotcue}_status`) !== 0) placeHotcue(group, hotcue, target);
                    };
                    place();
                    placeTimers[pad - 1].once(50, place);
                }
                return;
            }
            if (settings.hotcueDoublePressOnStoppedDeck) {
                if (second && mover.move(hotcue)) return;
                mover.remember(hotcue);
            }
            if (settings.hotcueHoldToDelete) hold.once(settings.hotcueDeleteHoldSeconds * 1000, clear);
            if (!settings.hotcueSeekOnly && !settings.hotcueHoldToDelete) {
                // Mixxx jumps on a playing deck and previews on a stopped one.
                activated[pad - 1] = true;
                engine.setValue(group, `${hotcue}_activate`, 1);
                return;
            }
            // Status 2 means that a saved loop is enabled or the hotcue is previewing.
            if (status === 1) {
                script.triggerControl(group,
                    `${hotcue}_${settings.hotcueSeekOnly ? "goto" : "gotoandplay"}`);
            }
        },
    };
}

/**
 * Loops mode: press toggles a beat loop. The active loop blinks.
 * @param {DeckContext} deck
 * @param {() => boolean} isSelected
 * @returns {PadBehavior}
 */
function createLoopPads(deck, isSelected) {
    const {group, index} = deck;
    const led = NumarkMixtrackGo.led;
    const loopOf = pad => `beatloop_${beatloopPadSizes[pad - 1]}`;
    const isEnabled = pad => engine.getValue(group, `${loopOf(pad)}_enabled`) === 1;
    PAD_NUMBERS.forEach(pad => {
        engine.makeConnection("[App]", "indicator_500ms", () => {
            if (!isSelected()) return;
            const lit = isEnabled(pad) && engine.getValue("[App]", "indicator_500ms") === 1;
            led.setPad(pad, lit ? "bright" : "off", index);
        });
    });
    return {
        render: () => {
            led.setAllPads("off", index);
            led.setAllPadsShift("off", index);
        },
        input: (pad, pressed) => {
            if (!pressed) return;
            engine.setValue(group, `${loopOf(pad)}_toggle`, 1);
            // Show the result now: the blink connection can take up to 500 ms.
            led.setAllPads("off", index);
            led.setPad(pad, isEnabled(pad) ? "bright" : "off", index);
        },
    };
}

/**
 * FX mode: effects (pads 1 to 3) and the beat loop roll (pad 4) work while a pad is held.
 * @param {DeckContext} deck
 * @param {() => boolean} isSelected
 * @returns {PadBehavior & {release: () => void}}
 */
function createFxPads(deck, isSelected) {
    const {group, index} = deck;
    const led = NumarkMixtrackGo.led;
    const enableControl = `group_${group}_enable`;
    const unitOf = pad => `[EffectRack1_EffectUnit${pad}]`;
    const loadTimers = PAD_NUMBERS.map(() => createTimer(engine));

    const followControl = (pad, controlGroup, control) =>
        engine.makeConnection(controlGroup, control, () => {
            if (!isSelected()) return;
            led.setPad(pad, engine.getValue(controlGroup, control) === 1 ? "bright" : "dim", index);
        });
    FX_PAD_PRESETS.forEach((_preset, i) => followControl(i + 1, unitOf(i + 1), enableControl));
    followControl(4, group, beatloopRollControl);

    return {
        render: () => {
            led.setAllPads("dim", index);
            led.setAllPadsShift("off", index);
        },
        release: () => loadTimers.forEach(timer => timer.stop()),
        input: (pad, pressed) => {
            const loadTimer = loadTimers[pad - 1];
            if (!pressed) loadTimer.stop();
            const preset = FX_PAD_PRESETS[pad - 1];
            if (!preset) {
                engine.setValue(group, beatloopRollControl, pressed ? 1 : 0);
                return;
            }
            const unit = unitOf(pad);
            const effect = `[EffectRack1_EffectUnit${pad}_Effect1]`;
            const enable = () => {
                engine.setValue(effect, "enabled", 1);
                engine.setValue(unit, enableControl, 1);
            };
            if (!pressed) {
                engine.setValue(unit, enableControl, 0);
            } else if (engine.getValue(effect, "loaded") !== 0) {
                enable();
            } else {
                for (let i = 0; i <= preset.effectIndex; i++) {
                    engine.setValue(effect, "next_effect", 1);
                }
                // The effect needs time to load before its parameters can be set.
                loadTimer.once(200, () => {
                    engine.setValue(effect, "meta", preset.meta);
                    engine.setValue(unit, "mix", preset.mix);
                    enable();
                });
            }
        },
    };
}

/**
 * Sampler mode: a short press retriggers the sample with Beat Sync. A long press or Shift
 * stops it. With samplerPadsPlayStop, a press starts the sample and the next press stops it.
 * With samplerPadsNoSync, samples always play at their original speed.
 * The left deck uses samplers 1 to 4 and the right deck 5 to 8.
 * @param {DeckContext} deck
 * @param {() => boolean} isSelected
 * @returns {PadBehavior & {release: () => void}}
 */
function createSamplerPads(deck, isSelected) {
    const {index} = deck;
    const led = NumarkMixtrackGo.led;
    const samplerOf = pad => `[Sampler${samplerSlot(index, pad, settings.samplerEightSlots)}]`;
    const isLoaded = pad => engine.getValue(samplerOf(pad), "track_loaded") === 1;
    const presses = PAD_NUMBERS.map(() => ({held: false, longPress: false, timer: createTimer(engine)}));

    /** @param {string} sampler */
    const startSample = sampler => {
        if (settings.samplerPadsNoSync) {
            // Original speed and pitch, even if the sample was synced before. Sync goes off first:
            // a rate change on a synced sampler would also change the tempo of the decks. Mixxx
            // turns sync off at once only while the sampler is stopped.
            if (engine.getValue(sampler, "sync_mode") !== 0) {
                engine.setValue(sampler, "play", 0);
                engine.setValue(sampler, "sync_mode", 0);
            }
            engine.setValue(sampler, "rate", 0);
            engine.setValue(sampler, "start_play", 1);
            return;
        }
        engine.setValue(sampler, "start_play", 1);
        script.triggerControl(sampler, "beatsync");
    };
    const releasePress = press => {
        press.timer.stop();
        press.held = false;
        press.longPress = false;
    };
    const refreshPad = pad => {
        const level = isLoaded(pad) ? "bright" : "off";
        led.setPad(pad, level, index);
        led.setPadShift(pad, level, index);
    };
    PAD_NUMBERS.forEach(pad => {
        engine.makeConnection(samplerOf(pad), "track_loaded", () => {
            if (isSelected()) refreshPad(pad);
        });
        engine.makeConnection("[App]", "indicator_500ms", () => {
            if (!isSelected() || !isLoaded(pad)) return;
            const blinkedOff = engine.getValue(samplerOf(pad), "play_indicator") === 1 &&
                engine.getValue("[App]", "indicator_500ms") !== 1;
            led.setPad(pad, blinkedOff ? "dim" : "bright", index);
        });
    });

    return {
        render: () => {
            led.setAllPads("off", index);
            PAD_NUMBERS.forEach(refreshPad);
        },
        release: () => presses.forEach(releasePress),
        input: (pad, pressed, shifted) => {
            const sampler = samplerOf(pad);
            const press = presses[pad - 1];
            if (shifted) {
                if (!pressed) return;
                releasePress(press);
                // The original mapping unloaded the sample; this mapping stops it by default.
                if (settings.samplerPadsLoadAndEject) pulseControl(sampler, "eject");
                else script.triggerControl(sampler, "stop");
                return;
            }
            if (pressed && settings.samplerPadsLoadAndEject && !isLoaded(pad)) {
                pulseControl(sampler, "LoadSelectedTrack");
                return;
            }
            if (settings.samplerPadsPlayStop) {
                // No long press to wait for, so the pad acts at once instead of on release.
                if (!pressed || !isLoaded(pad)) return;
                if (isPlaying(sampler)) script.triggerControl(sampler, "stop");
                else startSample(sampler);
                return;
            }
            if (pressed) {
                if (press.held) return;
                press.held = true;
                press.timer.once(1000, () => {
                    press.longPress = true;
                    if (isPlaying(sampler)) script.triggerControl(sampler, "stop");
                });
                return;
            }
            if (!press.held) return;
            const wasLongPress = press.longPress;
            releasePress(press);
            if (!wasLongPress && isLoaded(pad)) startSample(sampler);
        },
    };
}

/**
 * Performance pads: selects the mode and passes each press to its behavior.
 * @param {DeckContext} deck
 */
function createPadBank(deck) {
    const {group, index} = deck;
    const led = NumarkMixtrackGo.led;
    /** @type {number} */
    let mode = PadMode.HOTCUE;
    const isMode = candidate => () => mode === candidate;

    const refreshModeLeds = () => {
        const controls = ["mode_hotcue", "mode_loops", "mode_sampler", "mode_stems"];
        modeLedStates(mode).forEach((active, i) => led.set(controls[i], active ? "bright" : "dim", index));
    };
    const stems = createStems(deck, isMode(PadMode.STEMS),
        step => select((mode + step + PAD_MODE_COUNT) % PAD_MODE_COUNT));
    const fx = createFxPads(deck, isMode(PadMode.FX));
    const hotcues = createHotcuePads(deck, isMode(PadMode.HOTCUE));
    /** @type {Record<number, PadBehavior>} */
    const behaviors = {
        [PadMode.HOTCUE]: hotcues,
        [PadMode.LOOPS]: createLoopPads(deck, isMode(PadMode.LOOPS)),
        [PadMode.FX]: fx,
        [PadMode.SAMPLER]: createSamplerPads(deck, isMode(PadMode.SAMPLER)),
        [PadMode.STEMS]: {
            render: () => {
                led.setAllPads("off", index);
                led.setAllPadsShift("off", index);
                stems.renderPads();
            },
            input: (pad, pressed, shifted) => {
                if (!pressed) return;
                if (shifted) stems.solo(pad);
                else stems.toggle(pad);
            },
        },
    };
    const modeLedRefresh = createModeLedRefresh(engine, refreshModeLeds);
    // The current MODE press may be a tap that jumps back in Hot Cue mode.
    let modeTap = false;
    // The behavior that got each pad's press also gets its release, even if the mode has changed.
    /** @type {(PadBehavior | null)[]} */
    const pressedIn = PAD_NUMBERS.map(() => null);

    const show = next => {
        const previous = behaviors[mode];
        // A pending effect must still finish loading if only the mode changes.
        if (next !== mode && previous !== fx && previous.release) previous.release();
        mode = next;
        behaviors[mode].render();
        refreshModeLeds();
    };
    const select = next => {
        const wasSampler = mode === PadMode.SAMPLER;
        show(next);
        // With eight slots, the pads of both decks form one sampler: they enter and leave it together.
        const otherDeck = getDecks()[1 - index];
        if (!settings.samplerEightSlots || !otherDeck) return;
        if (mode === PadMode.SAMPLER) otherDeck.showPadMode(PadMode.SAMPLER);
        else if (wasSampler) otherDeck.showPadMode(PadMode.HOTCUE);
    };

    return {
        stems, select, show, refreshModeLeds, modeLedRefresh,
        reset: () => {
            // The eight sampler pads belong together: a deck change must not take half of them away.
            if (settings.samplerEightSlots && mode === PadMode.SAMPLER) return;
            select(PadMode.HOTCUE);
        },
        refreshHotcues: hotcues.render,
        releaseHotcues: hotcues.release,
        clearEffects: () => {
            fx.release();
            PAD_NUMBERS.forEach(unit =>
                engine.setValue(`[EffectRack1_EffectUnit${unit}]`, `group_${group}_enable`, 0));
            engine.setValue(group, beatloopRollControl, 0);
            if (engine.getValue(group, "loop_enabled")) engine.setValue(group, "loop_enabled", 0);
        },
        shutdown: () => {
            modeLedRefresh.stop();
            Object.values(behaviors).forEach(behavior => {
                if (behavior.release) behavior.release();
            });
        },
        modeButton: new components.Button({
            input: (_channel, _control, value, status) => {
                const pressed = isNoteOn(status) && value > 0;
                const otherShiftHeld = NumarkMixtrackGo.modeShiftHeld[1 - index];
                if (pressed) {
                    NumarkMixtrackGo.modeShiftEngaged[index] = false;
                    // With the option, a tap in Hot Cue mode is a beat jump, not a mode change.
                    modeTap = settings.modeTapBeatJump && mode === PadMode.HOTCUE && !otherShiftHeld;
                    if (!modeTap && value === MIDI_MAX &&
                        (!settings.padModeNeedsOppositeShift || otherShiftHeld)) {
                        select((mode + 1) % PAD_MODE_COUNT);
                    }
                } else if (modeTap) {
                    modeTap = false;
                    // A hold that became Shift is not a tap.
                    if (!NumarkMixtrackGo.modeShiftEngaged[index]) modeTapBeatJump(group);
                }
                // Reassert the actual mode even if this press was only used as Shift.
                refreshModeLeds();
            }
        }),
        pads: PAD_NUMBERS.map(pad => new components.Button({
            input: function(_channel, control, value) {
                const shifted = control !== NumarkMixtrackGo.controls[`pad${pad}`][index][1];
                const pressed = value === MIDI_MAX;
                const behavior = (!pressed && pressedIn[pad - 1]) || behaviors[mode];
                pressedIn[pad - 1] = pressed ? behavior : null;
                behavior.input(pad, pressed, shifted);
            }
        })),
    };
}

/**
 * Jog wheel: scratching, pitch bend and fast scrub.
 * @param {DeckContext} deck
 * @param {ReturnType<typeof createTransport>} transport
 */
function createJog(deck, transport) {
    const {group, number} = deck;
    const isLocked = () => settings.hardActiveDeckLock && !isMonitorDeck(group);
    /** @param {number} value Signed tick count: 0x01.. = clockwise, 0x7F.. = counterclockwise */
    const scrub = value => {
        const duration = engine.getValue(group, "duration");
        if (duration <= 0) return;
        const ticks = value < 0x40 ? value : value - 0x80;
        const position = engine.getValue(group, "playposition");
        engine.setValue(group, "playposition",
            clamp(position + ticks * fastScrubSecondsPerTick / duration, 0, 1));
    };
    // The controller sends the Shift + jog message only for the deck's own Shift. The left Shift
    // also scrubs the right deck, but only while it is stopped, so that a pitch bend on
    // a playing deck cannot turn into a seek.
    const isLeftShiftScrub = () => number === 2 && NumarkMixtrackGo.modeShiftHeld[0] && !isPlaying(group);
    return {
        wheel: new components.JogWheelBasic({
            wheelResolution: 242, // ticks per full revolution (Mixtrack Go has 242 approximately)
            alpha: 1 / 8, // default; beta defaults to alpha / 32
            rpm: 33 + 1 / 3,
            group: group,
            deck: number, // required by JogWheelBasic (scratchEnable/scratchTick use the deck number)
            vinylMode: settings.vinylModeDefaultStateOn,
            // Overridden to apply the seek speed setting while the deck is stopped.
            inputWheel: function(_channel, _control, value) {
                if (isLeftShiftScrub()) {
                    // The platter may have been touched before Shift was held.
                    if (engine.isScratching(number)) engine.scratchDisable(number, false);
                    scrub(value);
                    return;
                }
                if (isLocked()) return;
                const direction = value === MIDI_MAX ? -1 : 1;
                if (engine.isScratching(number)) {
                    const stopped = engine.getValue(group, "play") === 0;
                    engine.scratchTick(number, direction * (stopped ? settings.stripSearchSpeed : 1));
                } else {
                    // 0.6 is the default sharpness, which keeps the jog wheel's original feel.
                    this.inSetValue(direction * settings.pitchBendSharpness / 0.6);
                }
            },
            // Overridden to keep scratching enabled on a stopped deck, whatever vinylMode is.
            // Moving the playhead with inSetValue has a clear input latency: it is adequate
            // for pitch bending, but not as responsive as scratchEnable.
            inputTouch: function(channel, control, value, status) {
                if (!this.isPress(channel, control, value, status)) {
                    engine.scratchDisable(number);
                    return;
                }
                if (isLocked()) return;
                transport.platterTouched();
                if (isLeftShiftScrub()) return;
                if (engine.getValue(group, "play") === 0 || this.vinylMode) {
                    engine.scratchEnable(number, this.wheelResolution, this.rpm, this.alpha, this.beta);
                }
            },
        }),
        // Shift + platter: fast scrub through the track
        shiftScrub: new components.Button({
            input: (_channel, _control, value) => scrub(value),
        }),
    };
}

/**
 * Tempo fader. Implemented here because the MIDI learning tool could not reverse it.
 * @param {DeckContext} deck
 * @param {ReturnType<typeof createTransport>} transport
 */
const createTempoFader = (deck, transport) => new components.Pot({
    msb: 0,
    lsb: 0,
    input: function(_channel, control, value) {
        if (control === 0x09) this.msb = value;
        if (control === 0x29) this.lsb = value;
        // Hard lock protects the active deck. The monitor deck stays free for preparation.
        if (transport.isProtected()) return;
        NumarkMixtrackGo.pitchRecovery.cancel(deck.group);
        engine.setValue(deck.group, "rate", tempoFaderRate(this.msb, this.lsb));
    }
});

/**
 * FILTER knob: controls the Quick Effect or the low EQ.
 * @param {DeckContext} deck
 */
const createFilterPot = deck => new components.Pot({
    input: function(_channel, _control, value) {
        const newValue = Math.round(script.absoluteLin(value, 0, 1, 0, MIDI_MAX) * 100) / 100;
        if (filterLowSwitch !== 0) {
            // Mixxx logs "Value was outside of limits, clamped" when the value is 1.
            engine.setParameter(lowEqGroups[deck.index], "parameter1", newValue);
            return;
        }
        const effectGroup = fadeFxGroups[deck.index];
        enableManualQuickEffect(effectGroup);
        engine.setValue(effectGroup, "super1", newValue);
    },
});

/**
 * LEDs that follow one Mixxx control each.
 * @param {DeckContext} deck
 */
function createDeckLeds(deck) {
    const {group, index} = deck;
    const led = NumarkMixtrackGo.led;
    const follow = (control, render) => {
        const connection = engine.makeConnection(group, control, () => render(engine.getValue(group, control)));
        return () => connection.trigger();
    };
    const renderPfl = value => led.set("pfl", value === 1 ? "bright" : "dim", index);
    return {
        refreshPfl: follow("pfl", renderPfl),
        refreshSync: follow("sync_enabled", () => NumarkMixtrackGo.smartSync.refreshLed(index)),
        refreshCue: follow("cue_indicator", value => {
            const level = value === 0 ? "dim" : "bright";
            led.set("cue", level, index);
            led.set("cue_shift", level, index);
        }),
        refreshPlay: follow("play_indicator", value => led.set("play", value === 1 ? "bright" : "dim", index)),
        refreshShiftLayer: follow("track_loaded", value => {
            const level = value === 1 ? "bright" : "dim";
            led.set("cue_shift", level, index);
            led.set("play_shift", level, index);
        }),
        pflButton: createPressButton(() => {
            script.toggleControl(group, "pfl");
            renderPfl(engine.getValue(group, "pfl"));
        }),
    };
}

/**
 * Controls and LEDs of one deck. Only connects the parts; the names are used by the XML.
 * @param {DeckIndex} deckIndex
 */
NumarkMixtrackGo.Deck = function(deckIndex) {
    const deck = createDeckContext(deckIndex);
    const {group} = deck;
    const led = NumarkMixtrackGo.led;
    components.Deck.call(this, deck.number);

    const transport = createTransport(deck);
    const padBank = createPadBank(deck);
    const loader = createTrackLoader(deck, transport);
    const cues = createCueButtons(deck, transport);
    const jog = createJog(deck, transport);

    this.playFadeButton = createPlayButton(deck, transport);
    this.loadButton = new components.Button(createLoadGesture(engine, {
        cancelAutoNext: () => {
            transport.loadWait.stop();
            transport.cancelAutoNext();
        },
        load: loader.load,
        clone: loader.clone,
        eject: loader.eject,
    }));
    this.guardedCue = cues.cue;
    this.playCueGoToAndPlayButton = cues.playFromCue;
    this.returnToStartButton = cues.returnToStart;
    this.jogWheel = jog.wheel;
    this.jogShiftScrub = jog.shiftScrub;
    this.tempoFader = createTempoFader(deck, transport);
    this.filterLowPot = createFilterPot(deck);
    this.acapelButton = padBank.stems.acapelButton;
    this.instruButton = padBank.stems.instruButton;
    this.mode = padBank.modeButton;
    this.pads = padBank.pads;

    this.modeLedRefresh = padBank.modeLedRefresh;
    this.selectPadMode = padBank.select;
    this.showPadMode = padBank.show;
    this.resetPadMode = padBank.reset;
    this.clearDeckPadEffects = padBank.clearEffects;

    const trackConnection = engine.makeConnection(group, "track_loaded", () => {
        const loaded = engine.getValue(group, "track_loaded") === 1;
        this.playFadeButton.cancelTap();
        transport.loadWait.stop();
        if (!loaded) {
            transport.cancelVinyl();
            NumarkMixtrackGo.mainTrackHighlight.unloaded(group);
        }
        NumarkMixtrackGo.pitchRecovery.cancel(group);
        padBank.stems.trackChanged(loaded);
        if (loaded && settings.resetPadModeOnDeckChange) padBank.reset();
        led.set("load", loaded ? "bright" : "dim", deckIndex);
    });
    // A pad held during a load must not delete a hotcue of the new track. Unlike track_loaded,
    // track_samples also changes when a loaded track is replaced.
    engine.makeConnection(group, "track_samples", padBank.releaseHotcues);
    const leds = createDeckLeds(deck);
    this.pflButton = leds.pflButton;

    this.autoStart = transport.autoStart;
    this.stopForMonitor = () => {
        this.playFadeButton.cancelTap();
        transport.stopForMonitor();
    };
    this.enforceHardLock = () => {
        if (!settings.hardActiveDeckLock || isMonitorDeck(group)) return;
        this.playFadeButton.cancelTap();
        transport.protect();
    };
    this.setDeckStartLeds = () => {
        leds.refreshPfl();
        led.set("pfl_shift", "dim", deckIndex); // always dim
        trackConnection.trigger();
        led.set("load_shift", "bright", deckIndex); // always bright
        padBank.refreshHotcues(); // the hotcue mode is always selected at startup
        leds.refreshSync();
        led.set("sync_shift", "dim", deckIndex); // always dim (different than Serato on purpose)
        leds.refreshCue();
        transport.refreshLed();
        leds.refreshPlay();
        leds.refreshShiftLayer();
        padBank.stems.refresh();
        padBank.refreshModeLeds();
    };
    this.shutdown = () => {
        padBank.shutdown();
        this.playFadeButton.stop();
        this.loadButton.stop();
        cues.stop();
        transport.shutdown();
    };
};
