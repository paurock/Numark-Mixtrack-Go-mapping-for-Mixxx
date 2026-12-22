"use strict";
// Minimal Mixxx engine simulation: controls, connections, timers and a virtual clock.
// It checks mapping logic only; it does not replace testing in Mixxx with the hardware.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const LEFT = "[Channel1]";
const RIGHT = "[Channel2]";

// Use the defaults declared in the XML, as Mixxx does.
function xmlDefaults() {
    const xml = fs.readFileSync(path.join(root, "Numark-Mixtrack-Go.midi.xml"), "utf8");
    const parse = (type, raw) => type === "boolean" ? raw === "true" : Number(raw);
    const result = {};
    for (const [, attributes, body] of xml.matchAll(/<option ([^>]*)>([\s\S]*?)<\/option>/g)) {
        const attribute = name => (attributes.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
        const enumDefault = (body.match(/<value [^>]*default="true"[^>]*>([^<]*)</) || [])[1];
        result[attribute("variable")] = parse(attribute("type"), attribute("default") || enumDefault);
    }
    return result;
}

/**
 * The mapping's own behaviors, which are off by default so the controller starts as a DDJ-FLX4.
 * Tests of these features turn them on; tests of the defaults pass {standard: true}.
 */
const ENHANCED_SETTINGS = {
    fadeFxEnabled: true,
    autoPflAtCrossfaderEdges: true,
    monitorDeckDoubleTapRewind: true,
    padModeNeedsOppositeShift: true,
    resetPadModeOnDeckChange: true,
    hotcueDoublePressOnStoppedDeck: true,
    smartSyncEnabledByDefault: true,
    syncButtonsSmart: true,
    focusLibrarySidebarOnStart: true,
    playFadeDurationSeconds: 1.5,
};

function createMapping({settings = {}, crossfader = -1, reverse = false, init = true, standard = false} = {}) {
    const values = new Map();
    const connections = [];
    const timers = new Map();
    const triggers = [];
    let nextTimer = 1;
    let time = 0;
    const id = (group, key) => `${group},${key}`;
    const get = (group, key) => values.get(id(group, key)) || 0;
    const other = group => group === LEFT ? RIGHT : LEFT;
    const set = (group, key, raw) => {
        const value = Number(raw);
        if (Number.isNaN(value)) throw new Error(`NaN written to ${id(group, key)}`);
        const changed = get(group, key) !== value;
        values.set(id(group, key), value);
        // Like Mixxx, react only when the control changes to a non-zero value.
        if (changed && value !== 0 && key.startsWith("beatsync")) {
            triggers.push({time, group, key, otherPlaying: get(other(group), "play") === 1});
            if (key === "beatsync_tempo") {
                const ratio = get(other(group), "bpm") / get(group, "file_bpm");
                set(group, "rate", (ratio - 1) / 0.08);
                set(group, "bpm", get(other(group), "bpm"));
            }
        }
        if (changed) connections.filter(c => c.group === group && c.key === key).forEach(c => c.trigger());
    };
    const options = {...xmlDefaults(), ...(standard ? {} : ENHANCED_SETTINGS), ...settings};
    const engine = {
        getSetting: name => options[name],
        getValue: get, setValue: set, getParameter: get, setParameter: set,
        beginTimer: (interval, callback, oneShot = false) => {
            if (!Number.isFinite(interval)) throw new Error("invalid timer interval");
            const ms = Math.max(20, interval);
            timers.set(nextTimer, {ms, callback, oneShot, due: time + ms});
            return nextTimer++;
        },
        stopTimer: timer => timers.delete(timer),
        makeConnection: (group, key, callback) => {
            const connection = {
                group, key,
                trigger: () => callback(get(group, key), group, key),
                // As in Mixxx: a disconnected callback is no longer called.
                disconnect: () => {
                    const index = connections.indexOf(connection);
                    if (index >= 0) connections.splice(index, 1);
                    return index >= 0;
                },
            };
            connections.push(connection);
            return connection;
        },
        softTakeover: () => {}, softTakeoverIgnoreNextValue: () => {},
        isScratching: () => false, scratchEnable: () => {}, scratchDisable: () => {}, scratchTick: () => {},
    };
    const script = {
        triggerControl: (group, key) => {
            set(group, key, 1);
            engine.beginTimer(200, () => set(group, key, 0), true);
        },
        toggleControl: (group, key) => set(group, key, get(group, key) ? 0 : 1),
        absoluteLin: (value, low, high, min, max) => low + (high - low) * (value - min) / (max - min),
    };
    const Component = function(config) { Object.assign(this, config); };
    const components = {
        Button: Component, Pot: Component, JogWheelBasic: Component,
        ComponentContainer: function() {}, Deck: function() {},
    };
    const leds = new Map();
    const context = {
        engine, script, components,
        midi: {sendShortMsg: (status, control, value) => leds.set(`${status},${control}`, value), sendSysexMsg: () => {}},
        console: {log: () => {}, warn: () => {}},
        Date: {now: () => time},
    };
    vm.createContext(context);
    const file = path.join(root, "Numark-Mixtrack-Go.scripts.js");
    vm.runInContext(fs.readFileSync(file, "utf8"), context, {filename: file});

    set("[Master]", "crossfader", crossfader);
    set("[Mixer Profile]", "xFaderReverse", reverse ? 1 : 0);
    [[LEFT, 0, 120], [RIGHT, 2, 123]].forEach(([group, orientation, bpm]) => {
        Object.entries({
            orientation, bpm, file_bpm: bpm, volume: 1, track_loaded: 1,
            duration: 200 + orientation, track_samples: 1000 + orientation, track_color: 0x112233,
        }).forEach(([key, value]) => set(group, key, value));
    });

    const mapping = context.NumarkMixtrackGo;
    // Top-level constants and functions are visible only inside the script context.
    const evaluate = expression => vm.runInContext(expression, context);
    const api = {
        mapping, evaluate, get, set, triggers, timers, connect: engine.makeConnection,
        /** Last value sent to an LED, by its LED_ADDRESSES name. */
        led: (name, deckIndex = 0) => {
            const address = evaluate(`LED_ADDRESSES[${JSON.stringify(name)}]`);
            const [status, control] = Array.isArray(address[0]) ? address[deckIndex] : address;
            return leds.get(`${status},${control}`);
        },
        synced: key => triggers.filter(t => t.key === key).map(t => t.group),
        advance: ms => {
            const end = time + ms;
            for (;;) {
                const next = [...timers].filter(([, t]) => t.due <= end).sort((a, b) => a[1].due - b[1].due)[0];
                if (!next) break;
                const [timer, entry] = next;
                time = entry.due;
                if (entry.oneShot) timers.delete(timer);
                else entry.due += entry.ms;
                entry.callback();
            }
            time = end;
        },
        fade: (from, to) => {
            const step = from < to ? 1 : -1;
            for (let value = from; value !== to + step; value += step) {
                mapping.crossFader.input(0, 0x08, value, 0xBF);
                api.advance(20);
            }
        },
        pressPlay: deck => {
            deck.playFadeButton.input(0, 0, 127, 0x90);
            deck.playFadeButton.input(0, 0, 0, 0x80);
        },
    };
    if (init) {
        mapping.init();
        api.advance(1500);
        triggers.length = 0;
    }
    return api;
}

/** Load the pure functions without starting the mapping. */
const loadRules = () => createMapping({init: false}).evaluate(`({
    readSettings, percentToPosition, nextActiveSide, crossedActivationSide, isTempoCompatible,
    tempoFaderRate, fadeFxValues, isAcapellaMix, isInstrumentalMix, modeTapJumpBeats,
})`);

module.exports = {createMapping, loadRules, xmlDefaults, ENHANCED_SETTINGS, LEFT, RIGHT};
