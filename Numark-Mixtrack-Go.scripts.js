//TEMP SETTINGS

// Value suggestions: 0.1, 0.2, 0.6, 0.8, 1 (any value up to 2 i think is fine)
const pitchBendSharpnessSettingTemp = 0.6;

// any integer above 1. above 10 might be too fast
const stripSearchSpeedSettingTemp = 1;

// Value must be true or false
const isVinylModeInitiallyActivatedTemp = true;

// any integer larger than 1
const initialLEDSettingDelayTemp = 1;


//TEMP SETTINGS END

// eslint-disable-next-line no-var
var NumarkMixtrackGo = {};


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

/**
 * Holds all the led midi information and functions to operate leds.
 */
NumarkMixtrackGo.led = {

    // [status, ctrl] are the pair of codes that identify the midi signals that need to be sent
    // to the controller to set a led
    // [[status, ctrl], [status, ctrl]] holds the left side's pair of codes on the first position and
    // the right side's pair of codes on the second position.

    // unused - there are others but didn't take notes
    // [0xB0, 0x1F, 0x00] - value from 0 to 5 lights the mode lights and play cumulatively

    // values
    "off": 0x00,
    "dim": 0x01,
    "bright": 0x7F,

    "all": [0x9E, 0x7F],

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

    // maintaining some led states so the controller doesn't get spammed with useless messages
    fadefxState: this.off,
    fadefxShiftState: this.off,
    pad1State: [this.off, this.off],
    pad2State: [this.off, this.off],
    pad3State: [this.off, this.off],
    pad4State: [this.off, this.off],

    // below are the functions that switch the leds.
    setAllOff: function() {
        midi.sendShortMsg(this.all[0], this.all[1], this.off);
    },
    setAllBright: function() {
        midi.sendShortMsg(this.all[0], this.all[1], this.bright);
    },

    // There is probably some code for this but i didn' find it.
    // Would need to be pressing the mode button while scanning for codes.
    // This will do.
    setAllShiftOff: function() {
        for (let i = 0; i <= 1; i++) {
            this.setPlayShiftOff(i);
            this.setCueShiftOff(i);
            this.setSyncShiftOff(i);
            this.setLoadShiftOff(i);
            this.setAllPadsShiftOff(i);
            this.setPflShiftOff(i);
        }
        this.setFadefxShiftOff();
    },

    setModeHotcueOff: function(deckIndex) {
        midi.sendShortMsg(this.mode_hotcue[deckIndex][0], this.mode_hotcue[deckIndex][1], this.off);
    },
    setModeHotcueDim: function(deckIndex) {
        midi.sendShortMsg(this.mode_hotcue[deckIndex][0], this.mode_hotcue[deckIndex][1], this.dim);
    },
    setModeHotcueBright: function(deckIndex) {
        midi.sendShortMsg(this.mode_hotcue[deckIndex][0], this.mode_hotcue[deckIndex][1], this.bright);
    },

    setModeLoopsOff: function(deckIndex) {
        midi.sendShortMsg(this.mode_loops[deckIndex][0], this.mode_loops[deckIndex][1], this.off);
    },
    setModeLoopsDim: function(deckIndex) {
        midi.sendShortMsg(this.mode_loops[deckIndex][0], this.mode_loops[deckIndex][1], this.dim);
    },
    setModeLoopsBright: function(deckIndex) {
        midi.sendShortMsg(this.mode_loops[deckIndex][0], this.mode_loops[deckIndex][1], this.bright);
    },

    setModeSamplerOff: function(deckIndex) {
        midi.sendShortMsg(this.mode_sampler[deckIndex][0], this.mode_sampler[deckIndex][1], this.off);
    },
    setModeSamplerDim: function(deckIndex) {
        midi.sendShortMsg(this.mode_sampler[deckIndex][0], this.mode_sampler[deckIndex][1], this.dim);
    },
    setModeSamplerBright: function(deckIndex) {
        midi.sendShortMsg(this.mode_sampler[deckIndex][0], this.mode_sampler[deckIndex][1], this.bright);
    },

    setModeStemsOff: function(deckIndex) {
        midi.sendShortMsg(this.mode_stems[deckIndex][0], this.mode_stems[deckIndex][1], this.off);
    },
    setModeStemsDim: function(deckIndex) {
        midi.sendShortMsg(this.mode_stems[deckIndex][0], this.mode_stems[deckIndex][1], this.dim);
    },
    setModeStemsBright: function(deckIndex) {
        midi.sendShortMsg(this.mode_stems[deckIndex][0], this.mode_stems[deckIndex][1], this.bright);
    },


    setPlayOff: function(deckIndex) {
        midi.sendShortMsg(this.play[deckIndex][0], this.play[deckIndex][1], this.off);
    },
    setPlayDim: function(deckIndex) {
        midi.sendShortMsg(this.play[deckIndex][0], this.play[deckIndex][1], this.dim);
    },
    setPlayBright: function(deckIndex) {
        midi.sendShortMsg(this.play[deckIndex][0], this.play[deckIndex][1], this.bright);
    },

    setPlayShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.play_shift[deckIndex][0], this.play_shift[deckIndex][1], this.off);
    },
    setPlayShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.play_shift[deckIndex][0], this.play_shift[deckIndex][1], this.dim);
    },
    setPlayShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.play_shift[deckIndex][0], this.play_shift[deckIndex][1], this.bright);
    },


    setCueOff: function(deckIndex) {
        midi.sendShortMsg(this.cue[deckIndex][0], this.cue[deckIndex][1], this.off);
    },
    setCueDim: function(deckIndex) {
        midi.sendShortMsg(this.cue[deckIndex][0], this.cue[deckIndex][1], this.dim);
    },
    setCueBright: function(deckIndex) {
        midi.sendShortMsg(this.cue[deckIndex][0], this.cue[deckIndex][1], this.bright);
    },

    setCueShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.cue_shift[deckIndex][0], this.cue_shift[deckIndex][1], this.off);
    },
    setCueShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.cue_shift[deckIndex][0], this.cue_shift[deckIndex][1], this.dim);
    },
    setCueShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.cue_shift[deckIndex][0], this.cue_shift[deckIndex][1], this.bright);
    },


    setSyncOff: function(deckIndex) {
        midi.sendShortMsg(this.sync[deckIndex][0], this.sync[deckIndex][1], this.off);
    },
    setSyncDim: function(deckIndex) {
        midi.sendShortMsg(this.sync[deckIndex][0], this.sync[deckIndex][1], this.dim);
    },
    setSyncBright: function(deckIndex) {
        midi.sendShortMsg(this.sync[deckIndex][0], this.sync[deckIndex][1], this.bright);
    },

    setSyncShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.sync_shift[deckIndex][0], this.sync_shift[deckIndex][1], this.off);
    },
    setSyncShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.sync_shift[deckIndex][0], this.sync_shift[deckIndex][1], this.dim);
    },
    setSyncShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.sync_shift[deckIndex][0], this.sync_shift[deckIndex][1], this.bright);
    },


    setAcapelOff: function(deckIndex) {
        midi.sendShortMsg(this.acapel[deckIndex][0], this.acapel[deckIndex][1], this.off);
    },
    setAcapelDim: function(deckIndex) {
        midi.sendShortMsg(this.acapel[deckIndex][0], this.acapel[deckIndex][1], this.dim);
    },
    setAcapelBright: function(deckIndex) {
        midi.sendShortMsg(this.acapel[deckIndex][0], this.acapel[deckIndex][1], this.bright);
    },

    setInstruOff: function(deckIndex) {
        midi.sendShortMsg(this.instru[deckIndex][0], this.instru[deckIndex][1], this.off);
    },
    setInstruDim: function(deckIndex) {
        midi.sendShortMsg(this.instru[deckIndex][0], this.instru[deckIndex][1], this.dim);
    },
    setInstruBright: function(deckIndex) {
        midi.sendShortMsg(this.instru[deckIndex][0], this.instru[deckIndex][1], this.bright);
    },


    setFadefxOff: function() {
        if (this.fadefxState !== this.off) {
            midi.sendShortMsg(this.fadefx[0], this.fadefx[1], this.off);
            this.fadefxState = this.off;
        }

    },
    setFadefxDim: function() {
        if (this.fadefxState !== this.dim) {
            midi.sendShortMsg(this.fadefx[0], this.fadefx[1], this.dim);
            this.fadefxState = this.dim;
        }
    },
    setFadefxBright: function() {
        if (this.fadefxState !== this.bright) {
            midi.sendShortMsg(this.fadefx[0], this.fadefx[1], this.bright);
            this.fadefxState = this.bright;
        }
    },

    setFadefxShiftOff: function() {
        if (this.fadefxShiftState !== this.off) {
            midi.sendShortMsg(this.fadefx_shift[0], this.fadefx_shift[1], this.off);
            this.fadefxShiftState = this.off;
        }

    },
    setFadefxShiftDim: function() {
        if (this.fadefxShiftState !== this.dim) {
            midi.sendShortMsg(this.fadefx_shift[0], this.fadefx_shift[1], this.dim);
            this.fadefxShiftState = this.dim;
        }

    },
    setFadefxShiftBright: function() {
        if (this.fadefxShiftState !== this.bright) {
            midi.sendShortMsg(this.fadefx_shift[0], this.fadefx_shift[1], this.bright);
            this.fadefxShiftState = this.bright;
        }
    },


    setLoadOff: function(deckIndex) {
        midi.sendShortMsg(this.load[deckIndex][0], this.load[deckIndex][1], this.off);
    },
    setLoadDim: function(deckIndex) {
        midi.sendShortMsg(this.load[deckIndex][0], this.load[deckIndex][1], this.dim);
    },
    setLoadBright: function(deckIndex) {
        midi.sendShortMsg(this.load[deckIndex][0], this.load[deckIndex][1], this.bright);
    },

    setLoadShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.load_shift[deckIndex][0], this.load_shift[deckIndex][1], this.off);
    },
    setLoadShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.load_shift[deckIndex][0], this.load_shift[deckIndex][1], this.dim);
    },
    setLoadShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.load_shift[deckIndex][0], this.load_shift[deckIndex][1], this.bright);
    },


    setPflOff: function(deckIndex) {
        midi.sendShortMsg(this.pfl[deckIndex][0], this.pfl[deckIndex][1], this.off);
    },
    setPflDim: function(deckIndex) {
        midi.sendShortMsg(this.pfl[deckIndex][0], this.pfl[deckIndex][1], this.dim);
    },
    setPflBright: function(deckIndex) {
        midi.sendShortMsg(this.pfl[deckIndex][0], this.pfl[deckIndex][1], this.bright);
    },

    setPflShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.pfl_shift[deckIndex][0], this.pfl_shift[deckIndex][1], this.off);
    },
    setPflShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.pfl_shift[deckIndex][0], this.pfl_shift[deckIndex][1], this.dim);
    },
    setPflShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.pfl_shift[deckIndex][0], this.pfl_shift[deckIndex][1], this.bright);
    },


    setAllPadsOff: function(deckIndex) {
        for (let i = 1; i <= 4; i++) {
            this.setPadOff(i, deckIndex);
        }
    },
    setAllPadsDim: function(deckIndex) {
        for (let i = 1; i <= 4; i++) {
            this.setPadDim(i, deckIndex);
        }
    },
    setAllPadsShiftOff: function(deckIndex) {
        for (let i = 1; i <= 4; i++) {
            this.setPadShiftOff(i, deckIndex);
        }
    },

    setPadOff: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1Off(deckIndex);
            break;
        case 2:
            this.setPad2Off(deckIndex);
            break;
        case 3:
            this.setPad3Off(deckIndex);
            break;
        case 4:
            this.setPad4Off(deckIndex);
            break;
        }
    },

    setPadDim: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1Dim(deckIndex);
            break;
        case 2:
            this.setPad2Dim(deckIndex);
            break;
        case 3:
            this.setPad3Dim(deckIndex);
            break;
        case 4:
            this.setPad4Dim(deckIndex);
            break;
        }
    },
    setPadBright: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1Bright(deckIndex);
            break;
        case 2:
            this.setPad2Bright(deckIndex);
            break;
        case 3:
            this.setPad3Bright(deckIndex);
            break;
        case 4:
            this.setPad4Bright(deckIndex);
            break;
        }
    },

    setPadShiftOff: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1ShiftOff(deckIndex);
            break;
        case 2:
            this.setPad2ShiftOff(deckIndex);
            break;
        case 3:
            this.setPad3ShiftOff(deckIndex);
            break;
        case 4:
            this.setPad4ShiftOff(deckIndex);
            break;
        }
    },


    setPadShiftDim: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1ShiftDim(deckIndex);
            break;
        case 2:
            this.setPad2ShiftDim(deckIndex);
            break;
        case 3:
            this.setPad3ShiftDim(deckIndex);
            break;
        case 4:
            this.setPad4ShiftDim(deckIndex);
            break;
        }
    },
    setPadShiftBright: function(padNumber, deckIndex) {
        switch (padNumber) {
        case 1:
            this.setPad1ShiftBright(deckIndex);
            break;
        case 2:
            this.setPad2ShiftBright(deckIndex);
            break;
        case 3:
            this.setPad3ShiftBright(deckIndex);
            break;
        case 4:
            this.setPad4ShiftBright(deckIndex);
            break;
        }
    },


    setPad1Off: function(deckIndex) {
        if (this.pad1State[deckIndex] !== this.off) {
            midi.sendShortMsg(this.pad1[deckIndex][0], this.pad1[deckIndex][1], this.off);
            this.pad1State[deckIndex] = this.off;
        }
    },
    setPad1Dim: function(deckIndex) {
        if (this.pad1State[deckIndex] !== this.dim) {
            midi.sendShortMsg(this.pad1[deckIndex][0], this.pad1[deckIndex][1], this.dim);
            this.pad1State[deckIndex] = this.dim;
        }
    },

    setPad1Bright: function(deckIndex) {
        if (this.pad1State[deckIndex] !== this.bright) {
            midi.sendShortMsg(this.pad1[deckIndex][0], this.pad1[deckIndex][1], this.bright);
            this.pad1State[deckIndex] = this.bright;
        }
    },

    setPad1ShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.pad1_shift[deckIndex][0], this.pad1_shift[deckIndex][1], this.off);
    },
    setPad1ShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.pad1_shift[deckIndex][0], this.pad1_shift[deckIndex][1], this.dim);
    },
    setPad1ShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.pad1_shift[deckIndex][0], this.pad1_shift[deckIndex][1], this.bright);
    },


    setPad2Off: function(deckIndex) {
        if (this.pad2State[deckIndex] !== this.off) {
            midi.sendShortMsg(this.pad2[deckIndex][0], this.pad2[deckIndex][1], this.off);
            this.pad2State[deckIndex] = this.off;
        }
    },
    setPad2Dim: function(deckIndex) {
        if (this.pad2State[deckIndex] !== this.dim) {
            midi.sendShortMsg(this.pad2[deckIndex][0], this.pad2[deckIndex][1], this.dim);
            this.pad2State[deckIndex] = this.dim;
        }
    },
    setPad2Bright: function(deckIndex) {
        if (this.pad2State[deckIndex] !== this.bright) {
            midi.sendShortMsg(this.pad2[deckIndex][0], this.pad2[deckIndex][1], this.bright);
            this.pad2State[deckIndex] = this.bright;
        }

    },

    setPad2ShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.pad2_shift[deckIndex][0], this.pad2_shift[deckIndex][1], this.off);
    },
    setPad2ShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.pad2_shift[deckIndex][0], this.pad2_shift[deckIndex][1], this.dim);
    },
    setPad2ShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.pad2_shift[deckIndex][0], this.pad2_shift[deckIndex][1], this.bright);
    },

    setPad3Off: function(deckIndex) {
        if (this.pad3State[deckIndex] !== this.off) {
            midi.sendShortMsg(this.pad3[deckIndex][0], this.pad3[deckIndex][1], this.off);
            this.pad3State[deckIndex] = this.off;
        }
    },
    setPad3Dim: function(deckIndex) {
        if (this.pad3State[deckIndex] !== this.dim) {
            midi.sendShortMsg(this.pad3[deckIndex][0], this.pad3[deckIndex][1], this.dim);
            this.pad3State[deckIndex] = this.dim;
        }
    },
    setPad3Bright: function(deckIndex) {
        if (this.pad3State[deckIndex] !== this.bright) {
            midi.sendShortMsg(this.pad3[deckIndex][0], this.pad3[deckIndex][1], this.bright);
            this.pad3State[deckIndex] = this.bright;
        }
    },

    setPad3ShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.pad3_shift[deckIndex][0], this.pad3_shift[deckIndex][1], this.off);
    },
    setPad3ShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.pad3_shift[deckIndex][0], this.pad3_shift[deckIndex][1], this.dim);
    },
    setPad3ShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.pad3_shift[deckIndex][0], this.pad3_shift[deckIndex][1], this.bright);
    },


    setPad4Off: function(deckIndex) {
        if (this.pad4State[deckIndex] !== this.off) {
            midi.sendShortMsg(this.pad4[deckIndex][0], this.pad4[deckIndex][1], this.off);
            this.pad4State[deckIndex] = this.off;
        }
    },
    setPad4Dim: function(deckIndex) {
        if (this.pad4State[deckIndex] !== this.dim) {
            midi.sendShortMsg(this.pad4[deckIndex][0], this.pad4[deckIndex][1], this.dim);
            this.pad4State[deckIndex] = this.dim;
        }
    },
    setPad4Bright: function(deckIndex) {
        if (this.pad4State[deckIndex] !== this.bright) {
            midi.sendShortMsg(this.pad4[deckIndex][0], this.pad4[deckIndex][1], this.bright);
            this.pad4State[deckIndex] = this.bright;
        }
    },

    setPad4ShiftOff: function(deckIndex) {
        midi.sendShortMsg(this.pad4_shift[deckIndex][0], this.pad4_shift[deckIndex][1], this.off);
    },
    setPad4ShiftDim: function(deckIndex) {
        midi.sendShortMsg(this.pad4_shift[deckIndex][0], this.pad4_shift[deckIndex][1], this.dim);
    },
    setPad4ShiftBright: function(deckIndex) {
        midi.sendShortMsg(this.pad4_shift[deckIndex][0], this.pad4_shift[deckIndex][1], this.bright);
    },
};

// Effect indexes
// if mixxx devs change the order of the effects, these indexes needs to be updated.
// if they ever implement methods to set effects by name or some id, a more robust solution should be implemented.
const reverbEffectIndex = 2;
const flangerEffectIndex = 12;
const echoEffectIndex = 14;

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
const beatloopPadSizes = beatloopPadSizePresets[engine.getSetting("loopPadSizesPreset")] || beatloopPadSizePresets[0];

// Shift + platter fast scrub: how many seconds of the track each jog tick moves
const fastScrubSecondsPerTick = 0.75;

// Mapping settings are persisted by Mixxx and restored when the controller is loaded.
const settingEnabled = value => [true, 1, "true", "1"].includes(value);
let isFadeFxOn = settingEnabled(engine.getSetting("fadeFxEnabled"));
const stopMonitorDeckOnActivation = settingEnabled(engine.getSetting("stopMonitorDeckOnActivation"));
const filterModeByDefault = settingEnabled(engine.getSetting("filterModeByDefault"));
const readThreshold = (name, fallback) => {
    const value = Number(engine.getSetting(name));
    return Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback;
};
const activeDeckLeftThreshold = readThreshold("activeDeckLeftThreshold", 40);
const activeDeckRightThreshold = readThreshold("activeDeckRightThreshold", 60);
const activeDeckThresholdsValid = activeDeckLeftThreshold < activeDeckRightThreshold;

// only used for it's length
const padModes = ["hotcue", "loops", "fx", "sampler", "stems"];

// 0 for filter, 1 for low
let filterLowSwitch = filterModeByDefault ? 0 : 1;

// to disable the lights demo, from npredella@mixxxforums
const IdentityRequestSysex = [0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7];

// to retrieve controller state
// https://github.com/mixxxdj/mixxx/wiki/Serato%20sysex
const ControllerStatusSysex = [0xF0, 0x00, 0x20, 0x7F, 0x03, 0x01, 0xF7];

//settings
var pitchBendSharpnessSetting = engine.getSetting("pitchBendSharpness");
var stripSearchSpeedSetting = engine.getSetting("stripSearchSpeed");
var isVinylModeInitiallyActivated = engine.getSetting("vinylModeDefaultStateOn");
var initialLEDSettingDelay = engine.getSetting("initialLEDSettingDelay");
var smartSyncEnabledByDefault = engine.getSetting("smartSyncEnabledByDefault") !== false;

// Keep the Fade FX indicator steady in both normal and Shift layers.
function refreshFadeFxLed() {
    const led = NumarkMixtrackGo.led;
    if (isFadeFxOn) {
        led.setFadefxBright();
        led.setFadefxShiftBright();
    } else {
        led.setFadefxDim();
        led.setFadefxShiftDim();
    }
}

/**
 * Required function.
 * Sets the leds, instantiates the 2 deck objects and sets Mixxx with the controls values of the controller.
 */
// Shared Play/Pause fade time (both decks), configured in Mapping Settings.
const configuredFade = engine.getSetting("playFadeDurationSeconds");
const fadeSeconds = configuredFade === null || configuredFade === undefined ||
    configuredFade === "" ? NaN : Number(configuredFade);
NumarkMixtrackGo.playFadeDurationMs =
    (Number.isFinite(fadeSeconds) ? Math.max(0, Math.min(10, fadeSeconds)) : 1.5) * 1000;

function createMainTrackHighlight(engine, enabled = true, now = Date.now) {
    const groups = ["[Channel1]", "[Channel2]"];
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
            const reverse = get("[Mixer Profile]", "xFaderReverse") === 1;
            const position = get("[Master]", "crossfader") * (reverse ? -1 : 1);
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
                const original = mark && current === mark.applied ? mark.original : current;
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

const playingTrackColorHighlight = settingEnabled(engine.getSetting("playingTrackColorHighlight"));
NumarkMixtrackGo.mainTrackHighlight = createMainTrackHighlight(engine, playingTrackColorHighlight);

const hardActiveDeckLock = [true, 1, "true", "1"].includes(engine.getSetting("hardActiveDeckLock"));
const monitorDeckDoubleTapRewind = [true, 1, "true", "1"].includes(engine.getSetting("monitorDeckDoubleTapRewind"));
const monitorDeckSyncHoldResetTempo = settingEnabled(engine.getSetting("monitorDeckSyncHoldResetTempo"));
const autoPlayOnActiveDeckSwitch = [true, 1, "true", "1"].includes(engine.getSetting("autoPlayOnActiveDeckSwitch"));
const stemsButtonsAsModeKeys = settingEnabled(engine.getSetting("stemsButtonsAsModeKeys"));
const hotcueStartsPlayback = [true, 1, "true", "1"].includes(engine.getSetting("hotcueStartsPlayback"));
const ejectHiddenSetting = engine.getSetting("allowEjectPlayingHiddenDeck");
const allowEjectPlayingHiddenDeck = [true, 1, "true", "1"].includes(ejectHiddenSetting);
const vinylEnabledSetting = engine.getSetting("vinylTransportEnabled");
const vinylTransportEnabled = vinylEnabledSetting === true || vinylEnabledSetting === 1 ||
    vinylEnabledSetting === "true" || vinylEnabledSetting === "1";
const vinylSecondsSetting = engine.getSetting("vinylTransportSeconds");
const vinylSeconds = vinylSecondsSetting === null || vinylSecondsSetting === undefined ||
    vinylSecondsSetting === "" ? NaN : Number(vinylSecondsSetting);
const vinylTransportMs = (Number.isFinite(vinylSeconds)
    ? Math.max(0, Math.min(10, vinylSeconds)) : 1.5) * 1000;

function createVinylTransport(engine, group, durationMs, now = Date.now) {
    const get = control => engine.getValue(group, control);
    const set = (control, value) => engine.setValue(group, control, value);
    const normalRate = () => {
        const ratio = get("rate_ratio");
        return (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) *
            (get("reverse") === 1 ? -1 : 1);
    };
    return {
        timer: 0,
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
                if (progress === 1) this.cancel(!starting);
            });
        }
    };
}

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
    if (smartSyncEnabledByDefault && !NumarkMixtrackGo.tempoRecovery.enabled) NumarkMixtrackGo.tempoRecovery.toggle();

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
    engine.beginTimer(initialLEDSettingDelay * 1000, () => {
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

    //TEMP
    if (typeof pitchBendSharpnessSetting === 'undefined') {
        console.log("pitchBendSharpnessSetting is undefined");
        pitchBendSharpnessSetting = pitchBendSharpnessSettingTemp;
    }
    if (typeof stripSearchSpeedSetting === 'undefined') {
        console.log("stripSearchSpeedSetting is undefined");
        stripSearchSpeedSetting = stripSearchSpeedSettingTemp;
    }
    if (typeof isVinylModeInitiallyActivated === 'undefined') {
        console.log("isVinylModeInitiallyActivated is undefined");
        isVinylModeInitiallyActivated = isVinylModeInitiallyActivatedTemp;
    }
    if (typeof initialLEDSettingDelay === 'undefined') {
        console.log("initialLEDSettingDelay is undefined");
        initialLEDSettingDelay = initialLEDSettingDelayTemp;
    }
    // TEMP
};

/**
 * Required function.
 */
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
        const delaySetting = engine.getSetting("autoNextDelaySeconds");
        const configuredDelay = delaySetting === null || delaySetting === undefined ||
            delaySetting === "" ? NaN : Number(delaySetting);
        const delaySeconds = Number.isFinite(configuredDelay) ?
            Math.max(0, Math.min(30, configuredDelay)) : 3;
        const delayMs = delaySeconds * 1000;

        [1, 2].forEach(function(deckNumber) {
            const setting = engine.getSetting(
                deckNumber === 1 ? "autoNextLeftDeck" : "autoNextRightDeck");
            const enabled = setting === true || setting === 1 ||
                setting === "true" || setting === "1";
            console.log("Mixtrack Go Auto Next: deck " + deckNumber + " " +
                (enabled ? "enabled" : "disabled") + " (setting=" + setting +
                ", delay=" + delaySeconds + "s)");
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

NumarkMixtrackGo.shutdown = function() {
    NumarkMixtrackGo.mainTrackHighlight.stop();
    if (isFadeFxOn) resetFadeFxFilters();
    NumarkMixtrackGo.tempoRecovery.stop();
    [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck].forEach(deck => {
        if (!deck) return;
        deck.modeLedRefresh.stop();
        if (deck.playFadeButton.tapTimer) engine.stopTimer(deck.playFadeButton.tapTimer);
        if (deck.playFadeButton.holdTimer) engine.stopTimer(deck.playFadeButton.holdTimer);
        deck.playFadeButton.tapTimer = 0;
        deck.playFadeButton.holdTimer = 0;
        deck.playFadeButton.playHeld = false;
        deck.loadButton.stop();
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

function modeLedStates(mode) {
    // FX uses the same two illuminated indicators as in the original mapping.
    return [mode === 0, mode === 1 || mode === 2, mode === 2 || mode === 3, mode === 4];
}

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

function smartSyncTarget(reference, native, limit) {
    if (![reference, native, limit].every(Number.isFinite) || reference <= 0 || native <= 0 || limit < 0) return null;
    const target = [reference, reference / 2, reference * 2].reduce((best, bpm) =>
        Math.abs(bpm - native) < Math.abs(best - native) ? bpm : best);
    return Math.abs(target / native - 1) <= limit + 1e-9 ? target : null;
}

function createTempoRecovery(engine, led, trigger, chooseTarget, now = Date.now) {
    const groups = ["[Channel1]", "[Channel2]"];
    const get = (group, key) => engine.getValue(group, key);
    const set = (group, key, value) => engine.setValue(group, key, value);
    const trackKey = group => get(group, "track_loaded") === 1 && get(group, "file_bpm") > 0
        ? [get(group, "file_bpm"), get(group, "duration"), get(group, "track_samples")].join(":") : null;
    const setting = engine.getSetting("smartSyncMaxPercent");
    const limit = setting === undefined || setting === null || setting === "" ||
        !Number.isFinite(Number(setting)) ? 0.08 : Math.max(0, Math.min(8, Number(setting))) / 100;
    const activeMain = () => {
        const index = NumarkMixtrackGo.crossFader.activePadDeck;
        return index === 0 || index === 1 ? groups[index] : null;
    };
    const otherOf = group => groups[group === groups[0] ? 1 : 0];
    const locked = () => groups.some(group => get(group, "sync_mode") > 0);
    const rateFor = (group, bpm, native) => {
        const range = get(group, "rateRange");
        const dir = get(group, "rate_dir");
        if (!(range > 0) || Math.abs(dir) !== 1) return null;
        const rate = (bpm / native - 1) / (range * dir);
        return Math.abs(rate) <= 1 + 1e-9 ? Math.max(-1, Math.min(1, rate)) : null;
    };
    return {
        enabled: false, timer: 0, holdTimer: 0, down: [false, false],
        pressedAt: [0, 0], chord: false, position: null, edge: null,
        prepared: null, phasePending: null, recovery: null, main: null, manual: {}, blink: true,

        refreshLed: function(index) {
            if (this.enabled) {
                if (this.blink) led.setSyncBright(index);
                else led.setSyncOff(index);
            } else if (get(groups[index], "sync_enabled")) led.setSyncBright(index);
            else led.setSyncDim(index);
        },

        refreshLeds: function() {
            groups.forEach((_group, index) => this.refreshLed(index));
        },

        stop: function() {
            if (this.timer) engine.stopTimer(this.timer);
            if (this.holdTimer) engine.stopTimer(this.holdTimer);
            this.timer = 0;
            this.holdTimer = 0;
            this.enabled = false;
            this.prepared = null;
            this.phasePending = null;
            this.recovery = null;
            this.down = [false, false];
            this.chord = false;
        },

        toggle: function() {
            if (this.enabled) {
                if (this.timer) engine.stopTimer(this.timer);
                this.timer = 0;
                this.enabled = false;
                this.prepared = null;
                this.phasePending = null;
                this.recovery = null;
                this.manual = {};
                this.refreshLeds();
                return;
            }
            // Prevent stale Sync Locks from changing incompatible tracks.
            groups.forEach(group => {
                if (get(group, "sync_mode") > 0) set(group, "sync_mode", 0);
            });
            this.enabled = true;
            this.manual = {};
            this.prepared = null;
            this.phasePending = null;
            this.recovery = null;
            if (this.position === null) this.position = Math.round((get("[Master]", "crossfader") + 1) * 127 / 2);
            this.main = activeMain();
            this.blink = true;
            this.refreshLeds();
            this.timer = engine.beginTimer(250, () => {
                this.blink = get("[App]", "indicator_500ms") !== 0;
                this.refreshLeds();
                this.tick();
            });
            this.tick();
        },

        input: function(index, pressed) {
            if (this.down[index] === pressed) return;
            this.down[index] = pressed;
            if (pressed) {
                this.pressedAt[index] = now();
                if (this.down.every(Boolean) && !this.chord) {
                    this.chord = true;
                    this.holdTimer = engine.beginTimer(1000, () => {
                        this.holdTimer = 0;
                        if (this.down.every(Boolean)) this.toggle();
                    }, true);
                }
                return;
            }
            if (this.chord) {
                if (this.holdTimer) engine.stopTimer(this.holdTimer);
                this.holdTimer = 0;
                if (!this.down.some(Boolean)) this.chord = false;
                return;
            }
            const group = groups[index];
            this.cancelManual(group);
            // Defer native action until release to distinguish a two-button chord.
            if (now() - this.pressedAt[index] >= 1000) {
                const activeDeck = NumarkMixtrackGo.crossFader.activePadDeck;
                if (this.enabled && monitorDeckSyncHoldResetTempo &&
                    activeDeck !== null && activeDeck !== index) {
                    this.cancelManual(group);
                    set(group, "rate", 0);
                } else {
                    set(group, "sync_mode", get(group, "sync_mode") > 0 ? 0 : 1);
                }
            } else {
                set(group, "sync_enabled", 1);
                set(group, "sync_enabled", 0);
            }
        },

        cancelManual: function(group) {
            if (!this.enabled) return;
            this.manual[group] = true;
            if (this.recovery && this.recovery.group === group) this.recovery = null;
            if (this.prepared && this.prepared.group === group) this.prepared = null;
            if (this.phasePending && this.phasePending.group === group) this.phasePending = null;
        },

        trackChanged: function(group) {
            delete this.manual[group];
            if (this.recovery && this.recovery.group === group) this.recovery = null;
            if (this.prepared && this.prepared.group === group) this.prepared = null;
            if (this.phasePending && this.phasePending.group === group) this.phasePending = null;
        },

        setPosition: function(value) {
            if (this.position === value) return;
            this.position = value;
            if (!this.enabled) return;
            const main = activeMain();
            if (!main) return;
            if (this.main !== main) {
                const previousMain = this.main;
                // A fast fader move can cross both thresholds between timer ticks.
                // Prepare against the outgoing deck before discarding the handoff state.
                if (previousMain && (!this.prepared || this.prepared.group !== main))
                    this.prepare(previousMain, main);

                const prepared = this.prepared;
                this.recovery = null;
                this.phasePending = null;
                if (prepared && prepared.group === main &&
                    prepared.key === trackKey(main) && !this.manual[main] &&
                    !locked() && Math.abs(get(main, "rate") - prepared.rate) < 0.002) {
                    this.recovery = {group: main, key: prepared.key, started: false};
                    if (!prepared.playing) {
                        this.phasePending = {group: main, key: prepared.key, rate: prepared.rate};
                    }
                }
                this.main = main;
                this.prepared = null;
                delete this.manual[otherOf(main)];
            }
            this.tick();
        },

        tick: function() {
            if (!this.enabled) return;
            const main = this.main || activeMain();
            if (!main) return;
            if (locked()) {
                this.recovery = null;
                this.prepared = null;
                this.phasePending = null;
                return;
            }
            this.checkPendingPhase();
            this.recover(main);
            this.prepare(main, otherOf(main));
        },

        checkPendingPhase: function() {
            const pending = this.phasePending;
            if (!pending) return;
            if (pending.key !== trackKey(pending.group) || this.manual[pending.group]) {
                this.phasePending = null;
                return;
            }
            const current = get(pending.group, "rate");
            if (!Number.isFinite(current) || Math.abs(current - pending.rate) > 0.002) {
                this.phasePending = null;
                return;
            }
            if (get(pending.group, "play")) {
                trigger(pending.group, "beatsync_phase");
                this.phasePending = null;
            }
        },

        restorePrepared: function() {
            const prepared = this.prepared;
            if (!prepared) return;
            const current = get(prepared.group, "rate");
            if (Number.isFinite(current) && Math.abs(current - prepared.rate) <= 0.002 &&
                Number.isFinite(prepared.originalRate)) {
                set(prepared.group, "rate", prepared.originalRate);
            }
            this.prepared = null;
        },

        prepare: function(main, other) {
            const mainOrientation = get(main, "orientation");
            const effective = (this.position / 127 * 2 - 1) *
                (get("[Mixer Profile]", "xFaderReverse") === 1 ? -1 : 1);
            const leftBoundary = (activeDeckThresholdsValid ? activeDeckLeftThreshold : 40) / 50 - 1;
            const rightBoundary = (activeDeckThresholdsValid ? activeDeckRightThreshold : 60) / 50 - 1;
            const inHandoffZone = mainOrientation === 0 ? effective >= leftBoundary
                : mainOrientation === 2 ? effective <= rightBoundary : false;
            if (!inHandoffZone) {
                if (this.prepared && this.prepared.group === other) this.restorePrepared();
                return;
            }

            const key = trackKey(other);
            if (!trackKey(main) || !key || !get(main, "play") || this.manual[other]) return;
            const native = get(other, "file_bpm");
            const target = chooseTarget(get(main, "bpm"), native, limit);
            const desired = target === null ? null : rateFor(other, target, native);
            const current = get(other, "rate");
            const old = this.prepared && this.prepared.group === other && this.prepared.key === key ? this.prepared : null;
            if (!Number.isFinite(current)) return;
            if (old && Math.abs(current - old.rate) > 0.002) {
                this.cancelManual(other);
                return;
            }
            if (desired === null) {
                if (old) this.restorePrepared();
                return;
            }
            const originalRate = old ? old.originalRate : current;
            if (Math.abs(current - desired) > 0.00001) set(other, "rate", desired);
            const playing = !!get(other, "play");
            if (playing && (!old || !old.playing)) trigger(other, "beatsync_phase");
            this.prepared = {group: other, key, rate: desired, originalRate, playing};
        },

        recover: function(main) {
            const state = this.recovery;
            if (!state || state.group !== main) return;
            if (state.key !== trackKey(main) || this.manual[main]) {
                this.recovery = null;
                return;
            }
            if (!get(main, "play")) {
                if (state.started) state.lastPosition = get(main, "playposition");
                return;
            }
            const rate = get(main, "rate");
            const position = get(main, "playposition");
            const duration = get(main, "duration");
            const range = get(main, "rateRange");
            const dir = get(main, "rate_dir");
            if (![rate, position, duration, range, dir].every(Number.isFinite) ||
                duration <= 0 || range <= 0 || Math.abs(dir) !== 1) {
                this.recovery = null;
                return;
            }
            if (!state.started) {
                if (Math.abs(rate) < 0.00001) {
                    this.recovery = null;
                    return;
                }
                state.started = true;
                state.initialRate = rate;
                state.lastRate = rate;
                state.lastPosition = position;
                state.range = range;
                state.dir = dir;
                state.progress = 0;
                state.distance = Math.max(0.5 - position, 30 / duration);
                return;
            }
            if (range !== state.range || dir !== state.dir || Math.abs(rate - state.lastRate) > 0.002) {
                this.recovery = null;
                return;
            }
            const delta = position - state.lastPosition;
            state.lastPosition = position;
            if (delta <= 0 || delta * duration > 2) return;
            const progress = state.progress + delta / state.distance;
            state.progress = progress >= 1 - 1e-9 ? 1 : progress;
            const p = state.progress;
            const target = state.initialRate * (1 - p * p * (3 - 2 * p));
            const maxStep = 0.00025 / range;
            const next = Math.abs(target - rate) <= maxStep ? target : rate + Math.sign(target - rate) * maxStep;
            set(main, "rate", next);
            state.lastRate = next;
            if (p === 1 && Math.abs(next) < 0.00001) {
                set(main, "rate", 0);
                this.recovery = null;
            }
        }
    };
}

NumarkMixtrackGo.tempoRecovery = createTempoRecovery(
    engine, NumarkMixtrackGo.led, (group, control) => script.triggerControl(group, control), smartSyncTarget
);

NumarkMixtrackGo.syncButtons = {
    input: function(_channel, _control, value, status, group) {
        const index = group === "[Channel1]" ? 0 : 1;
        NumarkMixtrackGo.tempoRecovery.input(index, (status & 0xF0) === 0x90 && value > 0);
    }
};

// Resolve the main deck without changing transport or the opposite pad bank.
// Hard lock uses its own hysteresis, independent of the Hot Cue reset at endpoints.
function hardLockFavoredSide(previous, position) {
    if (position <= -0.7) return 0;
    if (position >= 0.7) return 2;
    return previous === null ? (position > 0 ? 2 : 0) : previous;
}
function isHardLockMonitor(group) {
    const position = engine.getValue("[Master]", "crossfader") *
        (engine.getValue("[Mixer Profile]", "xFaderReverse") === 1 ? -1 : 1);
    const side = engine.getValue(group, "orientation");
    const fader = NumarkMixtrackGo.crossFader;
    fader.hardLockSide = hardLockFavoredSide(fader.hardLockSide, position);
    return (side === 0 || side === 2) && side !== fader.hardLockSide;
}

function modeKeyTargetDeck() {
    const groups = ["[Channel1]", "[Channel2]"];
    const position = engine.getValue("[Master]", "crossfader") *
        (engine.getValue("[Mixer Profile]", "xFaderReverse") === 1 ? -1 : 1);
    const playing = groups.map(group => engine.getValue(group, "track_loaded") === 1 &&
        engine.getValue(group, "play") === 1);
    const preferredSide = position > 0 ? 2 : 0;
    const preferred = groups.findIndex(group => engine.getValue(group, "orientation") === preferredSide);
    if (playing[0] !== playing[1]) return playing[0] ? 0 : 1;
    if (position === 0 && NumarkMixtrackGo.crossFader.activePadDeck !== null)
        return NumarkMixtrackGo.crossFader.activePadDeck;
    return preferred < 0 ? 0 : preferred;
}

function selectModeKey(mode) {
    const index = modeKeyTargetDeck();
    const deck = index === 0 ? NumarkMixtrackGo.leftDeck : NumarkMixtrackGo.rightDeck;
    if (deck) deck.selectPadMode(mode);
}

NumarkMixtrackGo.crossFader = new components.Pot({
    lastPosition: null,
    activePadDeck: null,
    hardLockSide: null,
    updateActivePadDeck: function(position, allowAutoPlay = false) {
        const effective = position * (engine.getValue("[Mixer Profile]", "xFaderReverse") === 1 ? -1 : 1);
        const leftThreshold = activeDeckThresholdsValid ? activeDeckLeftThreshold : 40;
        const rightThreshold = activeDeckThresholdsValid ? activeDeckRightThreshold : 60;
        const leftBoundary = leftThreshold / 50 - 1;
        const rightBoundary = rightThreshold / 50 - 1;
        const groups = ["[Channel1]", "[Channel2]"];
        const currentOrientation = this.activePadDeck === null ? null
            : engine.getValue(groups[this.activePadDeck], "orientation");
        let side = null;

        // Keep the current deck through the dead zone. Switch to the
        // right deck at its threshold, and to the left deck at its threshold.
        if (currentOrientation === 0) {
            if (effective >= rightBoundary) side = 2;
        } else if (currentOrientation === 2) {
            if (effective <= leftBoundary) side = 0;
        } else {
            side = effective <= leftBoundary ? 0
                : effective >= rightBoundary ? 2 : null;
        }

        if (side === null) return;
        const next = groups.findIndex(group => engine.getValue(group, "orientation") === side);
        if (next < 0 || next === this.activePadDeck) return;
        const previous = this.activePadDeck;
        this.activePadDeck = next;
        const decks = [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck];
        if (previous !== null) {
            decks.forEach(deck => { if (deck) deck.clearDeckPadEffects(); });
        }
        if (decks[next]) decks[next].resetPadMode();
    },
    input: function(_channel, _control, value) {
        const previous = this.lastPosition === null
            ? Math.round((engine.getValue("[Master]", "crossfader") + 1) * 127 / 2)
            : this.lastPosition;
        const enteredEdge = this.lastPosition !== value && (value === 0 || value === 127);
        this.lastPosition = value;
        const position = script.absoluteLin(value, -1.0, 1.0, 0, 127);
        const previousPosition = script.absoluteLin(previous, -1.0, 1.0, 0, 127);
        const reverse = engine.getValue("[Mixer Profile]", "xFaderReverse") === 1;
        const effective = position * (reverse ? -1 : 1);
        const previousEffective = previousPosition * (reverse ? -1 : 1);
        engine.setValue("[Master]", "crossfader", position);

        this.updateActivePadDeck(position, false);

        // Start playback later than the active-deck/Smart Sync handoff:
        // right deck at its original 60% threshold, left deck at 40%.
        if (autoPlayOnActiveDeckSwitch) {
            const leftThreshold = activeDeckThresholdsValid ? activeDeckLeftThreshold : 40;
            const rightThreshold = activeDeckThresholdsValid ? activeDeckRightThreshold : 60;
            const leftBoundary = leftThreshold / 50 - 1;
            const rightBoundary = rightThreshold / 50 - 1;
            const groups = ["[Channel1]", "[Channel2]"];
            const decks = [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck];
            const rightReached = previousEffective < rightBoundary && effective >= rightBoundary;
            const leftReached = previousEffective > leftBoundary && effective <= leftBoundary;
            const next = rightReached ? groups.findIndex(group => engine.getValue(group, "orientation") === 2)
                : leftReached ? groups.findIndex(group => engine.getValue(group, "orientation") === 0) : -1;
            if (next >= 0 && this.activePadDeck === next &&
                engine.getValue(groups[next], "track_loaded") === 1 &&
                engine.getValue(groups[next], "play") === 0 && decks[next]) {
                decks[next].playFadeButton.togglePlayback();
            }
        }

        NumarkMixtrackGo.tempoRecovery.setPosition(value);
        if (hardActiveDeckLock) [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck].forEach(deck => { if (deck) deck.enforceHardLock(); });

        if (enteredEdge) {
            engine.setValue("[Channel1]", "pfl", value === 127 ? 1 : 0);
            engine.setValue("[Channel2]", "pfl", value === 0 ? 1 : 0);
            // PFL remains automatic regardless of Smart Sync.

            // Stop the monitor deck only after the crossfader reaches the matching
            // physical edge. Active-deck switching remains governed by 40/60 thresholds.
            if (stopMonitorDeckOnActivation && this.activePadDeck !== null) {
                const monitorDeck = this.activePadDeck === 0 ? 1 : 0;
                const decks = [NumarkMixtrackGo.leftDeck, NumarkMixtrackGo.rightDeck];
                if (decks[monitorDeck]) decks[monitorDeck].stopForMonitor();
            }
        }

        // Ignore duplicate MIDI reports: a stationary crossfader must not erase
        // a manual filter adjustment, even at an edge.
        if (!isFadeFxOn || value === previous) return;
        if (value === 0 || value === 127 || !fadeFxBothPlaying()) {
            resetFadeFxFilters();
            return;
        }

        setFadeFxFilters(fadeFxValues(value, value < previous));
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

function cancelPendingDeckLoad(engine, fadeButton) {
    if (fadeButton.loadWaitTimer) engine.stopTimer(fadeButton.loadWaitTimer);
    fadeButton.loadWaitTimer = 0;
}

function loadSelectedForDeck(engine, trigger, group, fadeButton, autoNextDeck,
    {control = "LoadSelectedTrack", allowPlaying = true, cancelTransport = () => {}, log = () => {}} = {}) {
    cancelPendingDeckLoad(engine, fadeButton);
    const other = group === "[Channel1]" ? "[Channel2]" : "[Channel1]";
    const isHidden = () => {
        if (hardActiveDeckLock) return isHardLockMonitor(group);
        const position = engine.getValue("[Master]", "crossfader");
        const reverse = engine.getValue("[Mixer Profile]", "xFaderReverse") === 1;
        const effective = reverse ? -position : position;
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
        if (!autoNextDeck) return;
        autoNextDeck.cancelPending();
        autoNextDeck.inhibitManualStop = true;
        autoNextDeck.nearEndWhilePlaying = false;
        autoNextDeck.wasPlaying = false;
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

NumarkMixtrackGo.Deck = function(deckIndex, deckNumber) {
    components.Deck.call(this, deckNumber);
    const group = `[Channel${deckNumber}]`;

    const padModesNumber = padModes.length;
    let currentPadMode = 0;

    const refreshModeLeds = () => {
        const led = NumarkMixtrackGo.led;
        const controls = ["mode_hotcue", "mode_loops", "mode_sampler", "mode_stems"];
        modeLedStates(currentPadMode).forEach((active, index) => {
            const [status, note] = led[controls[index]][deckIndex];
            midi.sendShortMsg(status, note, active ? led.bright : led.dim);
        });
    };
    const resetPadMode = () => {
        if (currentPadMode === 3) {
            (this.pads || []).forEach(pad => {
                if (pad.samplerHoldTimer) engine.stopTimer(pad.samplerHoldTimer);
                pad.samplerHoldTimer = 0;
                pad.samplerPadHeld = false;
                pad.samplerHoldHandled = false;
            });
        }
        currentPadMode = 0;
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

    const vinylTransport = createVinylTransport(engine, group, vinylTransportMs);
    this.vinylTransport = vinylTransport;
    const protectedPlaying = () => hardActiveDeckLock && !isHardLockMonitor(group) &&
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
    const stopAndRewind = button => {
        if (!isHardLockMonitor(group) || engine.getValue(group, "track_loaded") !== 1) return;
        cancelPendingDeckLoad(engine, button);
        const autoNext = NumarkMixtrackGo.autoNext.decks[deckNumber];
        if (autoNext) {
            autoNext.cancelPending();
            autoNext.inhibitManualStop = true;
            autoNext.wasPlaying = false;
            autoNext.nearEndWhilePlaying = false;
        }
        vinylTransport.cancel();
        cancelFade(button);
        if (engine.isScratching(deckNumber)) engine.scratchDisable(deckNumber, false);
        engine.setValue(group, "play", 0);
        engine.setValue(group, "playposition", 0);
    };
    this.enforceHardLock = () => {
        if (!hardActiveDeckLock || isHardLockMonitor(group)) return;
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
        cancelPendingDeckLoad(engine, button);

        const autoNext = NumarkMixtrackGo.autoNext.decks[deckNumber];
        if (autoNext) {
            autoNext.cancelPending();
            autoNext.inhibitManualStop = true;
            autoNext.wasPlaying = false;
            autoNext.nearEndWhilePlaying = false;
        }

        vinylTransport.cancel();
        engine.setValue(group, "scratch2_enable", 0);
        engine.setValue(group, "scratch2", 0);
        cancelFade(button);
        if (engine.isScratching(deckNumber)) engine.scratchDisable(deckNumber, false);
        engine.setValue(group, "play", 0);
    };

    // Configurable fade on the main deck Play/Pause buttons.
    // The volume fader is temporarily automated; after Pause its prior value
    // is restored for the next Play (the physical fader is not motorized).
    this.playFadeButton = new components.Button({
        fadeDurationMs: NumarkMixtrackGo.playFadeDurationMs,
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
                        cancelPendingDeckLoad(engine, this);
                        const autoNext = NumarkMixtrackGo.autoNext.decks[deckNumber];
                        if (autoNext) {
                            autoNext.cancelPending();
                            autoNext.inhibitManualStop = true;
                            autoNext.wasPlaying = false;
                            autoNext.nearEndWhilePlaying = false;
                        }
                        vinylTransport.cancel();
                        cancelFade(this);
                        if (engine.isScratching(deckNumber)) engine.scratchDisable(deckNumber, false);
                        engine.setValue(group, "play", 0);
                    }, true);
                    return;
                }

                if (monitorDeckDoubleTapRewind && isHardLockMonitor(group)) {
                    if (this.tapTimer) {
                        cancelPlayTap(this);
                        stopAndRewind(this);
                    } else {
                        this.tapTimer = engine.beginTimer(300, () => {
                            this.tapTimer = 0;
                            if (isHardLockMonitor(group)) this.togglePlayback();
                        }, true);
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
            if (vinylTransportEnabled) {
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
            const playing = engine.getValue(group, "play") === 1;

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
                if (button.fadeDirection === "out") {
                    engine.setValue(group, "play", 0);
                    engine.setValue(group, "volume", button.normalVolume);
                } else {
                    engine.setValue(group, "volume", button.normalVolume);
                }
                button.fadeDirection = null;
                button.normalVolume = null;
            });
        }
    });

    // pfl status led control
    const pflConnection = engine.makeConnection(group, "pfl", function() {
        if (engine.getValue(group, "pfl") === 1) {
            NumarkMixtrackGo.led.setPflBright(deckIndex);
        } else {
            NumarkMixtrackGo.led.setPflDim(deckIndex);
        }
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
        NumarkMixtrackGo.tempoRecovery.trackChanged(group);
        isStemsTrackLoaded = false;
        if (engine.getValue(group, "track_loaded") === 1) {
            try { // stemsStateConnection is undefined in mixxx < 2.6
                stemsStateConnection.trigger(); // to evaluate if its a stems track
            } catch (error) {
                console.log(error);
            }

            resetPadMode();
            NumarkMixtrackGo.led.setLoadBright(deckIndex);
        } else {
            NumarkMixtrackGo.led.setLoadDim(deckIndex);
        }
    });

    // hotcue status led controls
    this.hotcueConnections = [];
    for (let i = 1; i <= 4; i++) {
        const hotcueStatusControl = `hotcue_${i}_status`;
        this.hotcueConnections[i] = engine.makeConnection(group, hotcueStatusControl, function() {
            if (currentPadMode === 0) {
                const hotCueStatus = engine.getValue(group, hotcueStatusControl);
                if (hotCueStatus === 0) {
                    NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftOff(i, deckIndex);
                } else { //status = 1 or 2
                    NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftBright(i, deckIndex);
                }
            }
        });
    }

    // pads beat loop led control
    for (let i = 1; i <= 4; i++) {
        engine.makeConnection("[App]", "indicator_500ms", function() {
            if (currentPadMode === 1) {
                if (engine.getValue(group, `beatloop_${beatloopPadSizes[i-1]}_enabled`) === 1) {
                    if (engine.getValue("[App]", "indicator_500ms") === 1) {
                        NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    } else {
                        NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                    }
                } else {
                    NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                }
            }
        });
    }

    // pads [1-3] fx mode led control
    for (let i = 1; i <= 3; i++) {
        const effectRackEffectUnitGroup = `[EffectRack1_EffectUnit${i}]`;
        const effectEnableControl = `group_${group}_enable`;
        engine.makeConnection(effectRackEffectUnitGroup, effectEnableControl, function() {
            if (currentPadMode !== 2) return;
            if (engine.getValue(effectRackEffectUnitGroup, effectEnableControl) === 1) {
                NumarkMixtrackGo.led.setPadBright(i, deckIndex);
            } else {
                NumarkMixtrackGo.led.setPadDim(i, deckIndex);
            }
        });
    }
    // pad 4 fx mode led control
    engine.makeConnection(group, beatloopRollControl, function() {
        if (currentPadMode !== 2) return;
        if (engine.getValue(group, beatloopRollControl) === 1) {
            NumarkMixtrackGo.led.setPadBright(4, deckIndex);
        } else {
            NumarkMixtrackGo.led.setPadDim(4, deckIndex);
        }
    });

    // Sampler LEDs follow slots 1–4 on the left and 5–8 on the right.
    for (let i = 1; i <= 4; i++) {
        const samplerGroup = `[Sampler${deckIndex * 4 + i}]`;
        engine.makeConnection(samplerGroup, "track_loaded", function() {
            if (currentPadMode === 3) {
                if (engine.getValue(samplerGroup, "track_loaded") === 1) {
                    NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftBright(i, deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftOff(i, deckIndex);
                }
            }
        });
        engine.makeConnection("[App]", "indicator_500ms", function() {
            if (currentPadMode === 3) {
                if (engine.getValue(samplerGroup, "track_loaded") === 1) {
                    if (engine.getValue(samplerGroup, "play_indicator") === 1) {
                        if (engine.getValue("[App]", "indicator_500ms") === 1) {
                            NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                        } else {
                            NumarkMixtrackGo.led.setPadDim(i, deckIndex);
                        }
                    } else {
                        NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    }
                }
            }
        });
    }

    // sync led control
    const syncConnection = engine.makeConnection(group, "sync_enabled", function() {
        NumarkMixtrackGo.tempoRecovery.refreshLed(deckIndex);
    });

    // cue led control
    const cueConnection = engine.makeConnection(group, "cue_indicator", function() {
        const cueIndicatorState = engine.getValue(group, "cue_indicator");
        if (cueIndicatorState === 0) {
            NumarkMixtrackGo.led.setCueDim(deckIndex);
            NumarkMixtrackGo.led.setCueShiftDim(deckIndex);
        } else if (cueIndicatorState === 1 || cueIndicatorState === 2) {
            NumarkMixtrackGo.led.setCueBright(deckIndex);
            NumarkMixtrackGo.led.setCueShiftBright(deckIndex);
        }
    });

    // play led control
    const playIndicatorConnection = engine.makeConnection(group, "play_indicator", function() {
        if (engine.getValue(group, "play_indicator") === 1) {
            NumarkMixtrackGo.led.setPlayBright(deckIndex);
        } else {
            NumarkMixtrackGo.led.setPlayDim(deckIndex);
        }
    });

    // set play led default state
    const playConnection = engine.makeConnection(group, "play", function() {
        if (engine.getValue(group, "play")=== 0) {
            NumarkMixtrackGo.led.setPlayDim(deckIndex);
            //if play stops and fade fx is on, the effects need to be reset (same on serato)
            if (isFadeFxOn) {
                resetFadeFxFilters();
            }
        }
    });

    const playAndCueShiftTrackLoadedConnection = engine.makeConnection(group, "track_loaded", function() {
        const loadedState = engine.getValue(group, "track_loaded");
        if (loadedState === 0) {
            NumarkMixtrackGo.led.setCueShiftDim(deckIndex);
            NumarkMixtrackGo.led.setPlayShiftDim(deckIndex);
        } else if (loadedState === 1) {
            NumarkMixtrackGo.led.setCueShiftBright(deckIndex);
            NumarkMixtrackGo.led.setPlayShiftBright(deckIndex);
        }
    });

    const drumsStemGroup = `[Channel${deckNumber}_Stem1]`;
    const bassStemGroup = `[Channel${deckNumber}_Stem2]`;
    const synthsStemGroup = `[Channel${deckNumber}_Stem3]`;
    const voiceStemGroup = `[Channel${deckNumber}_Stem4]`;

    // sets all stem pad leds according to their associated stem part mute state
    // should only be called when a stem track is loaded
    const setAllStemPadLeds = function() {
        if (currentPadMode === 4) {
            if (engine.getValue(drumsStemGroup, "mute") === 1) {
                NumarkMixtrackGo.led.setPad1Off(deckIndex);
            } else {
                NumarkMixtrackGo.led.setPad1Bright(deckIndex);
            }
            if (engine.getValue(bassStemGroup, "mute") === 1) {
                NumarkMixtrackGo.led.setPad2Off(deckIndex);
            } else {
                NumarkMixtrackGo.led.setPad2Bright(deckIndex);
            }
            if (engine.getValue(synthsStemGroup, "mute") === 1) {
                NumarkMixtrackGo.led.setPad3Off(deckIndex);
            } else {
                NumarkMixtrackGo.led.setPad3Bright(deckIndex);
            }
            if (engine.getValue(voiceStemGroup, "mute") === 1) {
                NumarkMixtrackGo.led.setPad4Off(deckIndex);
            } else {
                NumarkMixtrackGo.led.setPad4Bright(deckIndex);
            }
        }
    };

    const stemsStateConnection = engine.makeConnection(group, "stem_count", function() {
        if (engine.getValue(group, "stem_count") > 0) {
            isStemsTrackLoaded = true;
            setAllStemPadLeds();
        } else {
            isStemsTrackLoaded = false;
            if (currentPadMode === 4) {
                NumarkMixtrackGo.led.setAllPadsOff(deckIndex);
            }
        }
        setAcapelAndInstruLed();
    });

    // stem led coordination
    const setAcapelAndInstruLed = function() {
        if (stemsButtonsAsModeKeys) {
            NumarkMixtrackGo.led.setAcapelDim(deckIndex);
            NumarkMixtrackGo.led.setInstruDim(deckIndex);
            return;
        }
        const isDrumStemMuted = engine.getValue(drumsStemGroup, "mute") === 1;
        const isBassStemMuted = engine.getValue(bassStemGroup, "mute") === 1;
        const isSynthsStemMuted = engine.getValue(synthsStemGroup, "mute") === 1;
        const isVoiceStemMuted = engine.getValue(voiceStemGroup, "mute") === 1;

        if (isStemsTrackLoaded) {
            if (isDrumStemMuted && isBassStemMuted && isSynthsStemMuted && !isVoiceStemMuted) {
                NumarkMixtrackGo.led.setAcapelBright(deckIndex);
                NumarkMixtrackGo.led.setInstruDim(deckIndex);
            } else if (!isDrumStemMuted && !isBassStemMuted && !isSynthsStemMuted && isVoiceStemMuted) {
                NumarkMixtrackGo.led.setAcapelDim(deckIndex);
                NumarkMixtrackGo.led.setInstruBright(deckIndex);
            } else {
                NumarkMixtrackGo.led.setAcapelDim(deckIndex);
                NumarkMixtrackGo.led.setInstruDim(deckIndex);
            }
        } else {
            NumarkMixtrackGo.led.setAcapelOff(deckIndex);
            NumarkMixtrackGo.led.setInstruOff(deckIndex);
        }
    };

    // these next 4 makeConnections set each their corresponding pad led
    // and refresh the state of the acapel and instru leds
    engine.makeConnection(drumsStemGroup, "mute", function() {
        if (isStemsTrackLoaded) {
            if (currentPadMode === 4) {
                if (engine.getValue(drumsStemGroup, "mute") === 1) {
                    NumarkMixtrackGo.led.setPad1Off(deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPad1Bright(deckIndex);
                }
            }
            setAcapelAndInstruLed();
        }
    });
    engine.makeConnection(bassStemGroup, "mute", function() {
        if (isStemsTrackLoaded) {
            if (currentPadMode === 4) {
                if (engine.getValue(bassStemGroup, "mute") === 1) {
                    NumarkMixtrackGo.led.setPad2Off(deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPad2Bright(deckIndex);
                }
            }
            setAcapelAndInstruLed();
        }
    });
    engine.makeConnection(synthsStemGroup, "mute", function() {
        if (isStemsTrackLoaded) {
            if (currentPadMode === 4) {
                if (engine.getValue(synthsStemGroup, "mute") === 1) {
                    NumarkMixtrackGo.led.setPad3Off(deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPad3Bright(deckIndex);
                }
            }
            setAcapelAndInstruLed();
        }
    });
    engine.makeConnection(voiceStemGroup, "mute", function() {
        if (isStemsTrackLoaded) {
            if (currentPadMode === 4) {
                if (engine.getValue(voiceStemGroup, "mute") === 1) {
                    NumarkMixtrackGo.led.setPad4Off(deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPad4Bright(deckIndex);
                }
            }
            setAcapelAndInstruLed();
        }
    });

    this.setDeckStartLeds = function() {
        pflConnection.trigger();
        NumarkMixtrackGo.led.setPflShiftDim(deckIndex); // shift pfl is always dim

        loadConnection.trigger();
        NumarkMixtrackGo.led.setLoadShiftBright(deckIndex); // shift load is always bright

        // hotcues - controller is always started at hotcue mode so only hotcue leds need to be set
        for (let i = 1; i <= 4; i++) {
            this.hotcueConnections[i].trigger();
        }
        syncConnection.trigger();
        NumarkMixtrackGo.led.setSyncShiftDim(deckIndex); //shift sync is always dim (different than serato on purpose)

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

            const forteenBitValue = (this.msb << 7) | this.lsb;// Construct the 14-bit number

            // Range is 0x0000..0x3FFF center @ 0x2000, i.e. 0..16383 center @ 8192
            const rate = (forteenBitValue - 8192) / 8191;

            // on this specific controller the resulting value needs to be inverted
            // (the midi learning tool invert was failing and this is why i needed to implement the control in js)
            const invertedRate = rate * -1;

            NumarkMixtrackGo.tempoRecovery.cancelManual(group);
            engine.setValue(group, "rate", invertedRate);
        }
    });
    // Direct mode selection and the existing two-SHIFT cycle share one renderer.
    this.selectPadMode = mode => {
        if (mode === 0) {
            resetPadMode();
            return;
        }
        if (currentPadMode === 3 && mode !== 3) {
            (this.pads || []).forEach(pad => {
                if (pad.samplerHoldTimer) engine.stopTimer(pad.samplerHoldTimer);
                pad.samplerHoldTimer = 0;
                pad.samplerPadHeld = false;
                pad.samplerHoldHandled = false;
            });
        }
        currentPadMode = mode;
        switch (currentPadMode) {
        case 0: // hotcue
            resetPadMode();
            break;
        case 1: // loops

            NumarkMixtrackGo.led.setAllPadsOff(deckIndex);
            NumarkMixtrackGo.led.setAllPadsShiftOff(deckIndex);
            break;
        case 2: // fx

            NumarkMixtrackGo.led.setAllPadsDim(deckIndex);
            NumarkMixtrackGo.led.setAllPadsShiftOff(deckIndex);
            break;
        case 3: // sampler
            NumarkMixtrackGo.led.setAllPadsOff(deckIndex);

            for (let i = 1; i <= 4; i++) {
                if (engine.getValue(`[Sampler${deckIndex * 4 + i}]`, "track_loaded") === 1) {
                    NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftBright(i, deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                    NumarkMixtrackGo.led.setPadShiftOff(i, deckIndex);
                }
            }
            break;
        case 4: // stems

            NumarkMixtrackGo.led.setAllPadsOff(deckIndex);
            NumarkMixtrackGo.led.setAllPadsShiftOff(deckIndex);

            if (engine.getValue(group, "stem_count") > 0) {
                isStemsTrackLoaded = true;
                for (let i = 1; i <= 4; i++) {
                    if (engine.getValue(`[Channel${deckNumber}_Stem${i}]`, "mute") === 0) {
                        NumarkMixtrackGo.led.setPadBright(i, deckIndex);
                    } else {
                        NumarkMixtrackGo.led.setPadOff(i, deckIndex);
                    }
                }
            }
            break;
        }
        refreshModeLeds();
    };
    // Change pad mode only while the opposite deck's Shift is held.
    this.mode = new components.Button({
        input: (_channel, _control, value, status) => {
            if ((status & 0xF0) === 0x90 && value === 127 &&
                NumarkMixtrackGo.modeShiftHeld[1 - deckIndex]) {
                this.selectPadMode((currentPadMode + 1) % padModesNumber);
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
        vinylMode: isVinylModeInitiallyActivated,
        //Overriding inputWheel to tune values according to user settings
        inputWheel: function(_channel, _control, value, _status, _group) {
            if (hardActiveDeckLock && !isHardLockMonitor(group)) return;
            if (!this.deck) {
                return;
            }

            let pitchBendValue;
            let scratchValue;
            if (value === 127) {
                if (engine.getValue(group, "play") === 0) {
                    scratchValue = -1 * stripSearchSpeedSetting;
                } else {
                    scratchValue = -1;
                }
                pitchBendValue = -1;
            } else { // value === 0x01
                if (engine.getValue(group, "play") === 0) {
                    scratchValue = 1 * stripSearchSpeedSetting;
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
                if (hardActiveDeckLock && !isHardLockMonitor(group)) return;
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
                allowPlaying: allowEjectPlayingHiddenDeck,
                cancelTransport: () => vinylTransport.cancel(),
                log: logLoad
            });
        }
    }));

    this.pflButton = new components.Button({
        input: function(_channel, _control, value, _status, group) {
            if (value === 127) {
                script.toggleControl(group, "pfl");
                if (engine.getValue(group, "pfl") === 1) {
                    NumarkMixtrackGo.led.setPflBright(deckIndex);
                } else {
                    NumarkMixtrackGo.led.setPflDim(deckIndex);
                }
            }
        }
    });

    this.acapelButton = new components.Button({
        input: function(_channel, _control, value) {
            if (value === 127) {
                if (stemsButtonsAsModeKeys) {
                    selectModeKey(deckIndex * 2 + 0);
                    return;
                }
                if (isStemsTrackLoaded) {
                    if (engine.getValue(drumsStemGroup, "mute") === 1 &&
                    engine.getValue(bassStemGroup, "mute") === 1 &&
                    engine.getValue(synthsStemGroup, "mute") === 1 &&
                    engine.getValue(voiceStemGroup, "mute") === 0) {

                        engine.setValue(drumsStemGroup, "mute", 0);
                        engine.setValue(bassStemGroup, "mute", 0);
                        engine.setValue(synthsStemGroup, "mute", 0);
                    } else {
                        engine.setValue(drumsStemGroup, "mute", 1);
                        engine.setValue(bassStemGroup, "mute", 1);
                        engine.setValue(synthsStemGroup, "mute", 1);
                        engine.setValue(voiceStemGroup, "mute", 0);
                    }
                }
            }
        }
    });

    this.instruButton = new components.Button({
        input: function(_channel, _control, value) {
            if (value === 127) {
                if (stemsButtonsAsModeKeys) {
                    selectModeKey(deckIndex * 2 + 1);
                    return;
                }
                if (isStemsTrackLoaded) {
                    if (engine.getValue(drumsStemGroup, "mute") === 0 &&
                    engine.getValue(bassStemGroup, "mute") === 0 &&
                    engine.getValue(synthsStemGroup, "mute") === 0 &&
                    engine.getValue(voiceStemGroup, "mute") === 1) {
                        engine.setValue(voiceStemGroup, "mute", 0);
                    } else {
                        engine.setValue(drumsStemGroup, "mute", 0);
                        engine.setValue(bassStemGroup, "mute", 0);
                        engine.setValue(synthsStemGroup, "mute", 0);
                        engine.setValue(voiceStemGroup, "mute", 1);
                    }
                }
            }
        }
    });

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
    this.pads = [];
    for (let i = 0; i < 4; i++) {
        this.pads[i] = new components.Button({
            padNumber: i+1,
            hotcueStatusControl: `hotcue_${(i+1)}_status`,
            hotcueSetControl: `hotcue_${(i+1)}_set`,
            hotcueGotoControl: `hotcue_${(i+1)}_${hotcueStartsPlayback ? "gotoandplay" : "goto"}`,
            hotcueClearControl: `hotcue_${(i+1)}_clear`,
            effectUnitGroup: `[EffectRack1_EffectUnit${(i+1)}]`,
            effectUnitEffect1Group: `[EffectRack1_EffectUnit${(i+1)}_Effect1]`,
            effectEnableControl: `group_${group}_enable`,
            samplerGroup: `[Sampler${deckIndex * 4 + i + 1}]`,
            samplerPadHeld: false,
            samplerHoldHandled: false,
            samplerHoldTimer: 0,
            fxLoadTimer: 0,
            stemGroup: `[Channel${deckNumber}_Stem${(i+1)}]`,

            input: function(_channel, control, value) {
                switch (currentPadMode) {
                case 0: // hotcue
                    if (value === 127) {
                        if (control === 0x14 || control === 0x15 || control === 0x16 || control === 0x17) {
                            if (engine.getValue(group, this.hotcueStatusControl) === 0) {
                                engine.setValue(group, this.hotcueSetControl, 1);
                            } else if (engine.getValue(group, this.hotcueStatusControl) === 1) {
                                script.triggerControl(group, this.hotcueGotoControl);
                            } else { //status = 2
                                //Hotcue X is active (saved loop is enabled or hotcue is previewing)
                                console.log("ignoring hotcue status 2");
                            }
                        } else { //control = 0x1C or 0x1D or 0x1E or 0x1F
                            engine.setValue(group, this.hotcueClearControl, 1);
                        }
                    }
                    break;
                case 1: // loops
                    if (value === 127) {
                        engine.setValue(group, `beatloop_${beatloopPadSizes[this.padNumber - 1]}_toggle`, 1);
                        // to speed up the feedback from cliking the button since engine.connection may take up to 500ms
                        NumarkMixtrackGo.led.setAllPadsOff(deckIndex);
                        if (engine.getValue(group, `beatloop_${beatloopPadSizes[this.padNumber - 1]}_enabled`) === 1) {
                            NumarkMixtrackGo.led.setPadBright(this.padNumber, deckIndex);
                        } else {
                            NumarkMixtrackGo.led.setPadOff(this.padNumber, deckIndex);
                        }
                    }
                    break;
                case 2: // fx - if effect unit not loaded sets some fx and waits 200ms to set params on some
                    if (value === 127) {
                        if (this.padNumber < 4) {
                            if (engine.getValue(this.effectUnitEffect1Group, "loaded") === 0) {
                                if (this.padNumber === 1) {
                                    for (let i = 0; i <= echoEffectIndex; i++) {
                                        engine.setValue(this.effectUnitEffect1Group, "next_effect", 1);
                                    }
                                    this.fxLoadTimer = engine.beginTimer(200, () => {
                                        this.fxLoadTimer = 0;
                                        engine.setValue(this.effectUnitEffect1Group, "meta", 0.5);
                                        engine.setValue(this.effectUnitGroup, "mix", 0.5);
                                        engine.setValue(this.effectUnitEffect1Group, "enabled", 1);
                                        engine.setValue(this.effectUnitGroup, this.effectEnableControl, 1);
                                    }, true);
                                } else if (this.padNumber === 2) {
                                    for (let i = 0; i <= flangerEffectIndex; i++) {
                                        engine.setValue(this.effectUnitEffect1Group, "next_effect", 1);
                                    }
                                    this.fxLoadTimer = engine.beginTimer(200, () => {
                                        this.fxLoadTimer = 0;
                                        engine.setValue(this.effectUnitEffect1Group, "meta", 1.0);
                                        engine.setValue(this.effectUnitGroup, "mix", 0.75);
                                        engine.setValue(this.effectUnitEffect1Group, "enabled", 1);
                                        engine.setValue(this.effectUnitGroup, this.effectEnableControl, 1);
                                    }, true);
                                } else { // padnumber = 3
                                    for (let i = 0; i <= reverbEffectIndex; i++) {
                                        engine.setValue(this.effectUnitEffect1Group, "next_effect", 1);
                                    }
                                    this.fxLoadTimer = engine.beginTimer(200, () => {
                                        this.fxLoadTimer = 0;
                                        engine.setValue(this.effectUnitEffect1Group, "meta", 0.7);
                                        engine.setValue(this.effectUnitGroup, "mix", 0.5);
                                        engine.setValue(this.effectUnitEffect1Group, "enabled", 1);
                                        engine.setValue(this.effectUnitGroup, this.effectEnableControl, 1);
                                    }, true);
                                }
                            } else { // the effect unit was loaded
                                engine.setValue(this.effectUnitEffect1Group, "enabled", 1);
                                engine.setValue(this.effectUnitGroup, this.effectEnableControl, 1);
                            }
                        } else { // pad 4 action
                            engine.setValue(group, beatloopRollControl, 1);
                        }
                    } else { // pad released
                        if (this.fxLoadTimer) engine.stopTimer(this.fxLoadTimer);
                        this.fxLoadTimer = 0;
                        if (this.padNumber < 4) {
                            engine.setValue(this.effectUnitGroup, this.effectEnableControl, 0);
                        } else {
                            engine.setValue(group, beatloopRollControl, 0);
                        }
                    }
                    break;
                case 3: // sampler: short Pad retriggers + Beat Sync; long Pad or Shift + Pad stops
                    {
                        const normalPad = control === (0x14 + this.padNumber - 1);
                        if (!normalPad) {
                            if (value === 127) {
                                if (this.samplerHoldTimer) engine.stopTimer(this.samplerHoldTimer);
                                this.samplerHoldTimer = 0;
                                this.samplerPadHeld = false;
                                this.samplerHoldHandled = false;
                                script.triggerControl(this.samplerGroup, "stop");
                            }
                            break;
                        }

                        if (value === 127) {
                            if (this.samplerPadHeld) {
                                break;
                            }
                            this.samplerPadHeld = true;
                            this.samplerHoldHandled = false;
                            const button = this;
                            this.samplerHoldTimer = engine.beginTimer(1000, function() {
                                button.samplerHoldTimer = 0;
                                if (!button.samplerPadHeld || currentPadMode !== 3) {
                                    return;
                                }
                                button.samplerHoldHandled = true;
                                if (engine.getValue(button.samplerGroup, "play") === 1) {
                                    script.triggerControl(button.samplerGroup, "stop");
                                }
                            }, true);
                            break;
                        }

                        if (!this.samplerPadHeld) {
                            break;
                        }
                        const heldLongEnough = this.samplerHoldHandled;
                        this.samplerPadHeld = false;
                        this.samplerHoldHandled = false;
                        if (this.samplerHoldTimer) {
                            engine.stopTimer(this.samplerHoldTimer);
                            this.samplerHoldTimer = 0;
                        }
                        if (!heldLongEnough &&
                            engine.getValue(this.samplerGroup, "track_loaded") === 1) {
                            engine.setValue(this.samplerGroup, "start_play", 1);
                            script.triggerControl(this.samplerGroup, "beatsync");
                        }
                    }
                    break;
                case 4: // stems
                    if (value === 127) {
                        if (isStemsTrackLoaded) {
                            script.toggleControl(this.stemGroup, "mute");
                        }
                    }
                    break;
                }
            }
        });
    }// pads end
};