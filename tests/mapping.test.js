"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {createMapping, xmlDefaults, LEFT, RIGHT} = require("./harness");

const near = (actual, expected, message) =>
    assert.ok(Math.abs(actual - expected) < 1e-6, `${message || "value"}: ${actual} != ${expected}`);

for (const [name, crossfader, active, monitor] of [
    ["left", -1, LEFT, RIGHT],
    ["right", 1, RIGHT, LEFT],
]) {
    test(`Smart Sync aligns phase only when the active ${name} deck starts`, () => {
        const m = createMapping({crossfader});
        m.set(monitor, "play", 1);
        assert.deepEqual(m.synced("beatsync_phase"), []);
        m.set(active, "play", 1);
        assert.deepEqual(m.synced("beatsync_phase"), [active]);
    });
}

for (const [name, crossfader, main, monitor, from, held, to] of [
    ["left to right", -1, LEFT, RIGHT, 0, 60, 127],
    ["right to left", 1, RIGHT, LEFT, 127, 67, 0],
]) {
    test(`synced deck recovers its own rate after the handoff, ${name}`, () => {
        const m = createMapping({crossfader});
        m.set(main, "play", 1);
        m.set(monitor, "play", 1);
        m.set(main, "rate", 0.3);
        m.set(monitor, "rate", 0.1);
        m.fade(from, held);
        assert.deepEqual(m.synced("beatsync_tempo"), [monitor]);
        const synced = m.get(monitor, "rate");
        assert.ok(Math.abs(synced - 0.1) > 0.01);
        m.advance(31000);
        near(m.get(monitor, "rate"), synced, "no recovery before the handoff");
        m.fade(held, to);
        m.advance(33000);
        near(m.get(monitor, "rate"), 0.1, "recovered rate");
        near(m.get(main, "rate"), 0.3, "outgoing deck rate");
    });
}

for (const [name, crossfader, main, monitor, from, before, after] of [
    ["left to right", -1, LEFT, RIGHT, 0, 38, 39],
    ["right to left", 1, RIGHT, LEFT, 127, 89, 88],
]) {
    test(`turning the crossfader matches tempo, then phase, ${name}`, () => {
        const m = createMapping({crossfader});
        m.set(main, "play", 1);
        m.set(monitor, "play", 1);
        m.triggers.length = 0;
        m.fade(from, before);
        assert.deepEqual(m.triggers, []);
        m.fade(before, after);
        assert.deepEqual(m.triggers.map(t => [t.group, t.key]),
            [[monitor, "beatsync_tempo"], [monitor, "beatsync_phase"]]);
    });
}

test("phase is not changed when the tempo difference exceeds the limit", () => {
    const m = createMapping();
    m.set(RIGHT, "bpm", 140);
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.triggers.length = 0;
    m.fade(0, 127);
    assert.deepEqual(m.triggers, []);
});

test("a deck that is already heard is not moved when the other deck starts", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.advance(50);
    m.triggers.length = 0;
    m.set(RIGHT, "play", 1);
    m.advance(1000);
    assert.deepEqual(m.triggers, []);
});

test("both decks keep the same tempo until the transition ends", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.set(RIGHT, "rate", 0.1);
    m.fade(0, 90);
    const synced = m.get(RIGHT, "rate");
    m.advance(20000);
    near(m.get(RIGHT, "rate"), synced, "rate while both decks are audible");
    m.set(LEFT, "play", 0);
    m.advance(31000);
    near(m.get(RIGHT, "rate"), 0.1, "rate after the other deck stopped");
});

test("leaving the edge holds a running recovery and keeps its target", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.set(RIGHT, "rate", 0.1);
    m.fade(0, 127);
    m.advance(12000);
    m.fade(127, 70);
    const held = m.get(RIGHT, "rate");
    m.advance(5000);
    near(m.get(RIGHT, "rate"), held);
    m.fade(70, 127);
    m.advance(33000);
    near(m.get(RIGHT, "rate"), 0.1);
});

const stopping = {stopMonitorDeckOnActivation: true, autoPlayOnActiveDeckSwitch: true};

test("the monitor deck stops 2 seconds after the edge is reached", () => {
    const m = createMapping({settings: stopping});
    m.set(LEFT, "play", 1);
    m.fade(0, 120);
    m.advance(5000);
    assert.equal(m.get(LEFT, "play"), 1);
    m.mapping.crossFader.input(0, 0x08, 127, 0xBF);
    m.advance(1900);
    assert.equal(m.get(LEFT, "play"), 1);
    m.advance(200);
    assert.equal(m.get(LEFT, "play"), 0);
    assert.equal(m.get(RIGHT, "play"), 1);
});

for (const delay of [0, 1, 5]) {
    test(`the stopped monitor deck returns to its original tempo (delay=${delay})`, () => {
        const m = createMapping({settings: {...stopping, monitorStopDelaySeconds: delay}});
        m.set(LEFT, "play", 1);
        m.set(LEFT, "rate", 0.3);
        m.mapping.crossFader.input(0, 0x08, 127, 0xBF);
        if (delay > 0) {
            m.advance(delay * 1000 - 50);
            assert.equal(m.get(LEFT, "play"), 1);
            near(m.get(LEFT, "rate"), 0.3);
            m.advance(100);
        }
        assert.equal(m.get(LEFT, "play"), 0);
        assert.equal(m.get(LEFT, "rate"), 0);
        assert.equal(m.get(RIGHT, "play"), 1);
    });
}

test("a prepared, stopped monitor deck keeps its tempo at the edge", () => {
    const m = createMapping({settings: {stopMonitorDeckOnActivation: true}});
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "rate", 0.2);
    m.fade(0, 10);
    m.fade(10, 0);
    m.advance(5000);
    near(m.get(RIGHT, "rate"), 0.2);
});

test("with Sync Lock the stopped deck does not change the shared tempo", () => {
    const m = createMapping({settings: {...stopping, smartSyncEnabledByDefault: false}});
    m.set(LEFT, "play", 1);
    m.set(LEFT, "rate", 0.3);
    m.set(LEFT, "sync_mode", 1);
    m.set(RIGHT, "sync_mode", 2);
    m.fade(0, 127);
    m.advance(3000);
    assert.equal(m.get(LEFT, "play"), 0);
    near(m.get(LEFT, "rate"), 0.3);
});

const moveTempo = (m, deck, value) => {
    m.mapping[deck].tempoFader.input(0, 0x09, value);
    m.mapping[deck].tempoFader.input(0, 0x29, 0);
};

test("hard lock ignores the tempo fader on the active deck, not on the monitor deck", () => {
    const m = createMapping({settings: {hardActiveDeckLock: true}});
    m.set(LEFT, "play", 1);
    moveTempo(m, "leftDeck", 100);
    assert.equal(m.get(LEFT, "rate"), 0);
    moveTempo(m, "rightDeck", 100);
    assert.notEqual(m.get(RIGHT, "rate"), 0);
    m.set(LEFT, "play", 0);
    moveTempo(m, "leftDeck", 100);
    assert.notEqual(m.get(LEFT, "rate"), 0);
});

for (const [name, changeAt] of [["before", 0], ["after", 45]]) {
    test(`hard lock: a manual tempo set ${name} Smart Sync returns to the original tempo`, () => {
        const m = createMapping({settings: {hardActiveDeckLock: true}});
        m.set(LEFT, "play", 1);
        m.set(RIGHT, "play", 1);
        if (changeAt === 0) moveTempo(m, "rightDeck", 100);
        m.fade(0, 45);
        if (changeAt === 45) moveTempo(m, "rightDeck", 100);
        const start = m.get(RIGHT, "rate");
        assert.notEqual(start, 0);
        m.fade(45, 80);
        moveTempo(m, "rightDeck", 10);
        near(m.get(RIGHT, "rate"), start, "rate during the transition");
        m.fade(80, 127);
        m.advance(17000);
        const middle = m.get(RIGHT, "rate") / start;
        assert.ok(middle > 0.3 && middle < 0.7, `gradual return: ${middle}`);
        moveTempo(m, "rightDeck", 10);
        near(m.get(RIGHT, "rate") / start, middle, "locked fader");
        m.advance(16000);
        assert.equal(m.get(RIGHT, "rate"), 0);
    });
}

test("hard lock: a second stop event does not restart the return", () => {
    const m = createMapping({settings: {hardActiveDeckLock: true}});
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.fade(0, 127);
    m.advance(17000);
    m.set(LEFT, "play", 0);
    m.advance(16000);
    assert.equal(m.get(RIGHT, "rate"), 0);
});

test("hard lock with Sync Lock keeps the shared tempo", () => {
    const m = createMapping({settings: {hardActiveDeckLock: true, smartSyncEnabledByDefault: false}});
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.set(RIGHT, "rate", 0.2);
    m.set(LEFT, "sync_mode", 2);
    m.set(RIGHT, "sync_mode", 1);
    m.fade(0, 127);
    m.advance(40000);
    near(m.get(RIGHT, "rate"), 0.2);
});

test("without hard lock the tempo fader controls the active deck", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    moveTempo(m, "leftDeck", 100);
    assert.notEqual(m.get(LEFT, "rate"), 0);
});

test("hard lock: holding PLAY for 1 second stops the active deck, a shorter press does not", () => {
    const m = createMapping({settings: {hardActiveDeckLock: true}});
    const button = m.mapping.leftDeck.playFadeButton;
    m.set(LEFT, "play", 1);
    button.input(0, 0, 127, 0x90);
    m.advance(900);
    button.input(0, 0, 0, 0x80);
    m.advance(1000);
    assert.equal(m.get(LEFT, "play"), 1);
    button.input(0, 0, 127, 0x90);
    m.advance(1050);
    assert.equal(m.get(LEFT, "play"), 0);
});

for (const [name, crossfader, oldDeck, newDeck, from, to] of [
    ["left to right", -1, "leftDeck", "rightDeck", 0, 78],
    ["right to left", 1, "rightDeck", "leftDeck", 127, 49],
]) {
    test(`hard lock moves to the new active deck at the activation threshold, ${name}`, () => {
        const m = createMapping({crossfader, settings: {hardActiveDeckLock: true}});
        const group = {leftDeck: LEFT, rightDeck: RIGHT};
        m.set(LEFT, "play", 1);
        m.set(RIGHT, "play", 1);
        m.fade(from, to);
        m.pressPlay(m.mapping[newDeck]);
        m.advance(2500);
        assert.equal(m.get(group[newDeck], "play"), 1, "new active deck is protected");
        m.pressPlay(m.mapping[oldDeck]);
        m.advance(2500);
        assert.equal(m.get(group[oldDeck], "play"), 0, "old deck is free");
    });
}

test("double PLAY uses the current active deck after the crossfader returns", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.set(LEFT, "playposition", 0.5);
    m.set(RIGHT, "playposition", 0.5);
    m.pressPlay(m.mapping.leftDeck);
    m.pressPlay(m.mapping.leftDeck);
    m.advance(3000);
    m.fade(0, 127);
    m.fade(127, 70);
    for (const deck of [m.mapping.rightDeck, m.mapping.leftDeck]) {
        m.pressPlay(deck);
        m.advance(100);
        m.pressPlay(deck);
        m.advance(3000);
    }
    assert.equal(m.get(RIGHT, "playposition"), 0.5);
    assert.equal(m.get(LEFT, "playposition"), 0);
});

for (const hardActiveDeckLock of [false, true]) {
    test(`LOAD replaces a playing deck only away from the center (hard lock=${hardActiveDeckLock})`, () => {
        const m = createMapping({settings: {hardActiveDeckLock}});
        const load = () => {
            m.mapping.rightDeck.loadButton.input(1, 0, 127, 0x91);
            m.advance(50);
            m.mapping.rightDeck.loadButton.input(1, 0, 0, 0x81);
            m.advance(1000);
        };
        m.set(LEFT, "play", 1);
        m.set(RIGHT, "play", 1);
        m.fade(0, 64);
        load();
        assert.equal(m.get(RIGHT, "play"), 1);
        m.fade(64, 20);
        load();
        assert.equal(m.get(RIGHT, "play"), 0);
    });
}

const pressSync = (m, group, {times = 1, hold = 50, gap = 150} = {}) => {
    const channel = group === LEFT ? 0 : 1;
    for (let i = 0; i < times; i++) {
        m.mapping.syncButtons.input(channel, 0x02, 127, 0x90 + channel, group);
        m.advance(hold);
        m.mapping.syncButtons.input(channel, 0x02, 0, 0x80 + channel, group);
        m.advance(gap);
    }
};

test("three quick SYNC presses reset only the monitor deck's tempo", () => {
    const m = createMapping();
    m.set(LEFT, "rate", 0.3);
    m.set(RIGHT, "rate", 0.2);
    pressSync(m, RIGHT, {times: 2});
    assert.notEqual(m.get(RIGHT, "rate"), 0);
    pressSync(m, RIGHT);
    assert.equal(m.get(RIGHT, "rate"), 0);
    pressSync(m, LEFT, {times: 3});
    near(m.get(LEFT, "rate"), 0.3);
});

test("slow SYNC presses and holding SYNC do not reset the tempo", () => {
    const m = createMapping();
    m.set(RIGHT, "rate", 0.2);
    pressSync(m, RIGHT, {times: 4, gap: 800});
    near(m.get(RIGHT, "rate"), 0.2);
    pressSync(m, RIGHT, {hold: 1200});
    near(m.get(RIGHT, "rate"), 0.2);
    assert.equal(m.get(RIGHT, "sync_mode"), 0);
});

test("without Smart Sync, holding SYNC still toggles Sync Lock", () => {
    const m = createMapping({settings: {smartSyncEnabledByDefault: false}});
    pressSync(m, RIGHT, {hold: 1200});
    assert.ok(m.get(LEFT, "sync_mode") > 0 && m.get(RIGHT, "sync_mode") > 0);
});

test("a crossfader that stops a few steps short of the end still counts as the edge", () => {
    for (const [end, other] of [[124, 3], [125, 2]]) {
        const m = createMapping({settings: {...stopping, autoPlayFromFirstHotcue: true}});
        const jumped = {count: 0};
        m.connect(LEFT, "hotcue_1_goto", v => { if (v) jumped.count++; });
        m.set(LEFT, "hotcue_1_status", 1);
        m.set(RIGHT, "hotcue_1_status", 1);
        m.set(LEFT, "play", 1);
        m.fade(0, end);
        m.advance(3000);
        assert.equal(m.get(LEFT, "play"), 0, `stopped at ${end}`);
        assert.equal(m.get(RIGHT, "pfl"), 0);
        assert.equal(m.get(LEFT, "pfl"), 1);
        m.fade(end, other);
        m.advance(3000);
        assert.deepEqual([m.get(LEFT, "play"), m.get(RIGHT, "play"), jumped.count], [1, 0, 1]);
    }
});

test("leaving the edge within 2 seconds cancels the stop", () => {
    const m = createMapping({settings: stopping});
    m.set(LEFT, "play", 1);
    m.fade(0, 127);
    m.advance(1000);
    m.fade(127, 120);
    m.advance(5000);
    assert.equal(m.get(LEFT, "play"), 1);
});

test("a deck restarted during the delay is not stopped", () => {
    const m = createMapping({settings: stopping});
    m.set(LEFT, "play", 1);
    m.fade(0, 127);
    m.set(LEFT, "play", 0);
    m.set(LEFT, "play", 1);
    m.advance(5000);
    assert.equal(m.get(LEFT, "play"), 1);
});

test("after one fast movement the phase is aligned while both decks play", () => {
    const m = createMapping({settings: stopping});
    m.set(LEFT, "play", 1);
    m.triggers.length = 0;
    m.mapping.crossFader.input(0, 0x08, 127, 0xBF);
    m.advance(1000);
    const phases = m.triggers.filter(t => t.key === "beatsync_phase");
    assert.equal(phases.length, 2);
    assert.ok(phases.every(t => t.group === RIGHT && t.otherPlaying));
    assert.equal(m.synced("beatsync_tempo").length, 1);
});

test("with Vinyl Start the phase is aligned after the ramp", () => {
    const m = createMapping({settings: {...stopping, vinylTransportEnabled: true, vinylTransportSeconds: 1.5}});
    m.set(LEFT, "play", 1);
    m.advance(1000);
    m.triggers.length = 0;
    m.mapping.crossFader.input(0, 0x08, 127, 0xBF);
    m.advance(1400);
    const before = m.synced("beatsync_phase").length;
    m.advance(200);
    assert.equal(m.get(RIGHT, "scratch2_enable"), 0);
    assert.equal(m.synced("beatsync_phase").length, before + 1);
    assert.equal(m.triggers.at(-1).otherPlaying, true);
});

test("a monitor deck started in the middle of a transition is matched", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.fade(0, 64);
    m.triggers.length = 0;
    m.set(RIGHT, "play", 1);
    assert.deepEqual(m.triggers.map(t => [t.group, t.key]),
        [[RIGHT, "beatsync_tempo"], [RIGHT, "beatsync_phase"]]);
});

test("crossing the sync threshold repeatedly keeps the first original rate", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.set(RIGHT, "rate", 0.1);
    m.fade(0, 50);
    m.fade(50, 10);
    m.fade(10, 127);
    assert.equal(m.synced("beatsync_tempo").length, 2);
    m.advance(33000);
    near(m.get(RIGHT, "rate"), 0.1);
});

test("a manual tempo change cancels the pending recovery", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.fade(0, 50);
    m.mapping.rightDeck.tempoFader.input(0, 0x09, 80);
    const manual = m.get(RIGHT, "rate");
    m.fade(50, 127);
    m.advance(31000);
    near(m.get(RIGHT, "rate"), manual);
});

test("disabling Smart Sync stops a running recovery", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.set(RIGHT, "play", 1);
    m.fade(0, 127);
    m.advance(5000);
    m.mapping.smartSync.toggle();
    const rate = m.get(RIGHT, "rate");
    m.advance(31000);
    near(m.get(RIGHT, "rate"), rate);
});

test("auto-play deck receives tempo before it starts and phase when it starts", () => {
    const m = createMapping({settings: {autoPlayOnActiveDeckSwitch: true}});
    m.set(LEFT, "play", 1);
    m.triggers.length = 0;
    m.fade(0, 127);
    assert.equal(m.get(RIGHT, "play"), 1);
    assert.deepEqual(m.triggers.map(t => [t.group, t.key]),
        [[RIGHT, "beatsync_tempo"], [RIGHT, "beatsync_phase"], [RIGHT, "beatsync_phase"]]);
});

test("auto-play starts the incoming deck at full volume", () => {
    const m = createMapping({settings: {autoPlayOnActiveDeckSwitch: true, playFadeDurationSeconds: 1.5}});
    m.set(LEFT, "play", 1);
    m.fade(0, 80);
    assert.equal(m.get(RIGHT, "play"), 1);
    assert.equal(m.get(RIGHT, "volume"), 1);
});

for (const [name, crossfader, from, to, incoming] of [
    ["left to right", -1, 0, 127, RIGHT],
    ["right to left", 1, 127, 0, LEFT],
]) {
    test(`auto-play and Smart Sync use their configured start points, ${name}`, () => {
        const m = createMapping({crossfader, settings: {
            autoPlayOnActiveDeckSwitch: true, autoPlayStartPercent: 40, smartSyncStartPercent: 20,
        }});
        const leaving = incoming === RIGHT ? LEFT : RIGHT;
        const percentAt = value => (incoming === RIGHT ? value : 127 - value) / 127 * 100;
        m.set(leaving, "play", 1);
        m.triggers.length = 0;
        let syncedAt = null;
        let startedAt = null;
        const step = from < to ? 1 : -1;
        for (let value = from; value !== to + step; value += step) {
            m.mapping.crossFader.input(0, 0x08, value, 0xBF);
            m.advance(20);
            if (syncedAt === null && m.synced("beatsync_tempo").length) syncedAt = percentAt(value);
            if (startedAt === null && m.get(incoming, "play") === 1) startedAt = percentAt(value);
        }
        assert.ok(syncedAt >= 20 && syncedAt < 21, `sync at ${syncedAt}%`);
        assert.ok(startedAt >= 40 && startedAt < 41, `start at ${startedAt}%`);
        assert.equal(m.mapping.crossFader.activePadDeck, incoming === RIGHT ? 1 : 0);
    });
}

for (const [hotcue, vinylTransportEnabled] of [[1, false], [1, true], [0, false]]) {
    test(`auto-play from Hot Cue 1 (exists=${hotcue}, vinyl=${vinylTransportEnabled})`, () => {
        const m = createMapping({settings: {
            autoPlayOnActiveDeckSwitch: true, autoPlayFromFirstHotcue: true, vinylTransportEnabled,
        }});
        const events = [];
        m.connect(RIGHT, "hotcue_1_goto", v => { if (v) events.push("goto"); });
        m.connect(RIGHT, "play", v => { if (v) events.push("play"); });
        m.connect(RIGHT, "scratch2_enable", v => { if (v) events.push("ramp"); });
        m.set(RIGHT, "hotcue_1_status", hotcue);
        m.set(LEFT, "play", 1);
        m.fade(0, 100);
        const start = vinylTransportEnabled ? "ramp" : "play";
        assert.deepEqual(events.filter(e => e !== "play" || !vinylTransportEnabled).slice(0, 2),
            hotcue ? ["goto", start] : [start]);
    });
}

test("without the Hot Cue option auto-play starts from the current position", () => {
    const m = createMapping({settings: {autoPlayOnActiveDeckSwitch: true}});
    const jumped = countRequests(m, "hotcue_1_goto");
    m.set(RIGHT, "hotcue_1_status", 1);
    m.set(LEFT, "play", 1);
    m.fade(0, 100);
    assert.deepEqual([jumped.count, m.get(RIGHT, "play")], [0, 1]);
});

test("without auto-play a stopped monitor deck is not synced", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.fade(0, 127);
    assert.deepEqual(m.synced("beatsync_tempo"), []);
});

test("PLAY on the monitor deck acts immediately", () => {
    const m = createMapping();
    m.pressPlay(m.mapping.rightDeck);
    assert.equal(m.get(RIGHT, "play"), 1);
    m.advance(2000);
    assert.equal(m.get(RIGHT, "play"), 1);
    assert.equal(m.get(RIGHT, "volume"), 1);
});

for (const playing of [0, 1]) {
    test(`double PLAY stops and rewinds the monitor deck (initial play=${playing})`, () => {
        const m = createMapping();
        m.set(RIGHT, "play", playing);
        m.set(RIGHT, "playposition", 0.5);
        m.pressPlay(m.mapping.rightDeck);
        m.advance(150);
        m.pressPlay(m.mapping.rightDeck);
        m.advance(3000);
        assert.equal(m.get(RIGHT, "play"), 0);
        assert.equal(m.get(RIGHT, "playposition"), 0);
        assert.equal(m.get(RIGHT, "volume"), 1);
    });
}

test("shutdown during a fade restores volume and leaves no timers", () => {
    const m = createMapping();
    m.pressPlay(m.mapping.leftDeck);
    m.advance(300);
    assert.ok(m.get(LEFT, "volume") < 1);
    m.mapping.shutdown();
    assert.equal(m.get(LEFT, "volume"), 1);
    assert.equal(m.timers.size, 0);
});

test("shutdown stops the timers of held pads, PLAY and LOAD", () => {
    const m = createMapping({settings: {hardActiveDeckLock: true}});
    const {leftDeck, rightDeck, controls} = m.mapping;
    const pressPad = (deck, index) => deck.pads[0].input(index, controls.pad1[index][1], 127);
    leftDeck.selectPadMode(3);
    pressPad(leftDeck, 0);
    rightDeck.selectPadMode(2);
    pressPad(rightDeck, 1);
    m.set(LEFT, "play", 1);
    leftDeck.playFadeButton.input(0, 0, 127, 0x90);
    leftDeck.loadButton.input(0, 0, 127, 0x90);
    m.mapping.shutdown();
    assert.equal(m.timers.size, 0);
});

const holdToDelete = {hotcueHoldToDelete: true, hotcueDeleteHoldSeconds: 1};
const padInput = (m, value, {pad = 1, shifted = false} = {}) => {
    const note = m.mapping.controls[`pad${pad}`][0][1];
    m.mapping.leftDeck.pads[pad - 1].input(0, shifted ? note + 8 : note, value);
};
// Count requests like Mixxx: only a change to a non-zero value is a request.
const countRequests = (m, key) => {
    const counter = {count: 0};
    m.connect(LEFT, key, value => { if (value) counter.count++; });
    return counter;
};

const loadTrackOn = (m, group) => {
    m.set(group, "track_samples", -1);
    m.set(group, "duration", m.get(group, "duration") + 10);
    m.set(group, "track_samples", 20000000);
    m.set(group, "track_loaded", 0);
    m.set(group, "track_loaded", 1);
};

// Replace the track like Mixxx: track_loaded stays 1, and track_samples is reset and set again.
const loadTrack = (m, {hotcue = 0} = {}) => {
    m.set(LEFT, "track_samples", -1);
    m.set(LEFT, "hotcue_1_status", hotcue);
    m.set(LEFT, "duration", m.get(LEFT, "duration") + 10);
    m.set(LEFT, "track_samples", 20000000);
};

for (const seconds of [0.5, 1, 2]) {
    test(`holding a Hot Cue pad for ${seconds} s deletes the Hot Cue once`, () => {
        const m = createMapping({settings: {hotcueHoldToDelete: true, hotcueDeleteHoldSeconds: seconds}});
        const cleared = countRequests(m, "hotcue_1_clear");
        const jumped = countRequests(m, "hotcue_1_gotoandplay");
        m.set(LEFT, "hotcue_1_status", 1);
        padInput(m, 127);
        assert.equal(jumped.count, 1);
        m.advance(seconds * 1000 - 50);
        assert.equal(cleared.count, 0);
        m.advance(3000);
        padInput(m, 0);
        assert.equal(cleared.count, 1);
    });
}

test("a short press, a new Hot Cue and the disabled option do not delete", () => {
    for (const [settings, status, hold] of [[holdToDelete, 1, 900], [holdToDelete, 0, 3000], [{}, 1, 3000]]) {
        const m = createMapping({settings});
        const cleared = countRequests(m, "hotcue_1_clear");
        m.set(LEFT, "hotcue_1_status", status);
        padInput(m, 127);
        if (status === 0) m.set(LEFT, "hotcue_1_status", 1);
        m.advance(hold);
        padInput(m, 0);
        m.advance(3000);
        assert.equal(cleared.count, 0);
    }
});

test("a load, a mode change or a release with Shift cancels the deletion", () => {
    for (const interrupt of [
        m => loadTrack(m),
        m => m.mapping.leftDeck.selectPadMode(1),
        m => padInput(m, 0, {shifted: true}),
    ]) {
        const m = createMapping({settings: holdToDelete});
        const cleared = countRequests(m, "hotcue_1_clear");
        m.set(LEFT, "hotcue_1_status", 1);
        padInput(m, 127);
        m.advance(500);
        interrupt(m);
        m.advance(3000);
        assert.equal(cleared.count, 0);
    }
});

const tapPad = (m, options) => {
    padInput(m, 127, options);
    m.advance(50);
    padInput(m, 0, options);
};

test("on a stopped deck only a quick double press sets a Hot Cue", () => {
    const m = createMapping();
    const set = countRequests(m, "hotcue_1_set");
    const setSecondPad = countRequests(m, "hotcue_2_set");
    tapPad(m);
    m.advance(500);
    assert.equal(set.count, 0, "single press");
    tapPad(m);
    m.advance(500);
    assert.equal(set.count, 0, "slow second press");
    tapPad(m, {pad: 2});
    assert.deepEqual([set.count, setSecondPad.count], [0, 0], "another pad");
    m.advance(500);
    tapPad(m);
    m.advance(200);
    tapPad(m);
    assert.equal(set.count, 1, "double press");
});

test("on a playing deck a single press sets a Hot Cue and the next press recalls it", () => {
    const m = createMapping();
    const set = countRequests(m, "hotcue_1_set");
    const jumped = countRequests(m, "hotcue_1_activate");
    m.set(LEFT, "play", 1);
    tapPad(m);
    assert.equal(set.count, 1);
    m.set(LEFT, "hotcue_1_status", 1);
    m.set(LEFT, "hotcue_1_position", 1000000);
    tapPad(m);
    assert.deepEqual([set.count, jumped.count], [1, 1]);
    assert.equal(m.get(LEFT, "hotcue_1_position"), 1000000);
});

for (const play of [0, 1]) {
    test(`an existing Hot Cue is recalled by a single press (play=${play})`, () => {
        const m = createMapping();
        const set = countRequests(m, "hotcue_1_set");
        const jumped = countRequests(m, "hotcue_1_activate");
        m.set(LEFT, "play", play);
        m.set(LEFT, "hotcue_1_status", 1);
        tapPad(m);
        assert.deepEqual([set.count, jumped.count, m.get(LEFT, "play")], [0, 1, play]);
    });
}

const deckAt = (m, position, play = 0) => {
    for (const [key, value] of Object.entries({
        track_samples: 20000000, play, playposition: position, hotcue_1_status: 1, hotcue_1_position: 1000000,
    })) m.set(LEFT, key, value);
    // Simulate the jump made by Mixxx.
    for (const key of ["hotcue_1_gotoandplay", "hotcue_1_activate"]) {
        m.connect(LEFT, key, value => {
            if (value) m.set(LEFT, "playposition", m.get(LEFT, "hotcue_1_position") / 20000000);
        });
    }
};

test("double press on a stopped deck moves the Hot Cue and returns to the new position", () => {
    const m = createMapping({settings: holdToDelete});
    const cleared = countRequests(m, "hotcue_1_clear");
    deckAt(m, 0.5);
    tapPad(m);
    near(m.get(LEFT, "playposition"), 0.05, "the first press jumps");
    assert.equal(m.get(LEFT, "hotcue_1_position"), 1000000);
    m.advance(150);
    padInput(m, 127);
    m.advance(3000);
    padInput(m, 0);
    assert.equal(m.get(LEFT, "hotcue_1_position"), 10000000);
    near(m.get(LEFT, "playposition"), 0.5);
    assert.equal(cleared.count, 0, "holding the second press does not delete");
});

test("with Quantize the Hot Cue moves to the closest beat", () => {
    const m = createMapping();
    deckAt(m, 0.5);
    m.set(LEFT, "quantize", 1);
    m.set(LEFT, "beat_closest", 10004000);
    tapPad(m);
    m.set(LEFT, "beat_closest", 1000000);
    tapPad(m);
    assert.equal(m.get(LEFT, "hotcue_1_position"), 10004000);
});

for (const [name, {play = 0, type = 1, between = () => {}}] of Object.entries({
    "a playing deck": {play: 1},
    "a saved loop": {type: 4},
    "slow presses": {between: m => m.advance(500)},
    "another pad in between": {between: m => tapPad(m, {pad: 2})},
})) {
    test(`double press does not move a Hot Cue: ${name}`, () => {
        const m = createMapping();
        deckAt(m, 0.5, play);
        m.set(LEFT, "hotcue_1_type", type);
        tapPad(m);
        between(m);
        tapPad(m);
        assert.equal(m.get(LEFT, "hotcue_1_position"), 1000000);
    });
}

test("Hot Cue pads work as on the DDJ-FLX4, and the options keep the previous requests", () => {
    for (const [settings, expected] of [
        [{}, {activate: 1, play: 0, seek: 0}],
        [{hotcueSeekOnly: true}, {activate: 0, play: 0, seek: 1}],
        [{hotcueHoldToDelete: true}, {activate: 0, play: 1, seek: 0}],
    ]) {
        const m = createMapping({settings});
        const counts = {
            activate: countRequests(m, "hotcue_1_activate"),
            play: countRequests(m, "hotcue_1_gotoandplay"),
            seek: countRequests(m, "hotcue_1_goto"),
        };
        m.set(LEFT, "hotcue_1_status", 1);
        padInput(m, 127);
        const pressed = m.get(LEFT, "hotcue_1_activate");
        padInput(m, 0);
        const name = JSON.stringify(settings);
        assert.deepEqual(Object.fromEntries(Object.entries(counts).map(([key, c]) => [key, c.count])), expected, name);
        // Mixxx previews while hotcue_1_activate is 1, so the release must set it back to 0.
        assert.deepEqual([pressed, m.get(LEFT, "hotcue_1_activate")], [expected.activate, 0], name);
    }
});

test("leaving Hot Cue mode while a pad is held ends the preview", () => {
    const m = createMapping();
    m.set(LEFT, "hotcue_1_status", 1);
    padInput(m, 127);
    assert.equal(m.get(LEFT, "hotcue_1_activate"), 1);
    m.mapping.leftDeck.selectPadMode(1);
    assert.equal(m.get(LEFT, "hotcue_1_activate"), 0);
});

test("moving a Hot Cue undoes playback started by the first press", () => {
    const m = createMapping();
    deckAt(m, 0);
    m.connect(LEFT, "hotcue_1_activate", value => { if (value) m.set(LEFT, "play", 1); });
    tapPad(m);
    assert.equal(m.get(LEFT, "play"), 1);
    tapPad(m);
    assert.equal(m.get(LEFT, "play"), 0);
    assert.equal(m.get(LEFT, "hotcue_1_position"), 2, "track start");
});

for (const quantize of [0, 1]) {
    test(`on a playing deck the double press sets the Hot Cue at the first press (quantize=${quantize})`, () => {
        const m = createMapping({settings: {hotcueDoublePressOnPlayingDeck: true}});
        const set = countRequests(m, "hotcue_1_set");
        for (const [key, value] of Object.entries({
            track_samples: 20000000, play: 1, quantize, playposition: 0.25, beat_closest: 4990000,
        })) m.set(LEFT, key, value);
        // Mixxx sets the hotcue at the current position.
        m.connect(LEFT, "hotcue_1_set", value => {
            if (!value) return;
            m.set(LEFT, "hotcue_1_status", 1);
            m.set(LEFT, "hotcue_1_position", m.get(LEFT, "playposition") * 20000000);
        });
        tapPad(m);
        assert.equal(set.count, 0, "a single press sets nothing");
        // The deck plays on before the second press.
        m.set(LEFT, "playposition", 0.26);
        m.set(LEFT, "beat_closest", 5200000);
        m.advance(150);
        tapPad(m);
        assert.equal(set.count, 1);
        assert.equal(m.get(LEFT, "hotcue_1_position"), quantize ? 4990000 : 5000000);
        tapPad(m);
        assert.equal(set.count, 1, "the new Hot Cue is recalled by a single press");
    });
}

test("without the option a single press sets a Hot Cue on a playing deck, as on the DDJ-FLX4", () => {
    const m = createMapping({standard: true});
    const set = countRequests(m, "hotcue_1_set");
    m.set(LEFT, "play", 1);
    tapPad(m);
    assert.equal(set.count, 1);
});

test("a load between the presses cancels the double press", () => {
    const m = createMapping();
    const set = countRequests(m, "hotcue_1_set");
    tapPad(m);
    loadTrack(m);
    tapPad(m);
    assert.equal(set.count, 0);
});

test("double press to set and hold to delete work together", () => {
    const m = createMapping({settings: holdToDelete});
    const set = countRequests(m, "hotcue_1_set");
    const cleared = countRequests(m, "hotcue_1_clear");
    tapPad(m);
    padInput(m, 127);
    m.set(LEFT, "hotcue_1_status", 1);
    m.advance(3000);
    padInput(m, 0);
    assert.deepEqual([set.count, cleared.count], [1, 0]);
    padInput(m, 127);
    m.advance(1100);
    padInput(m, 0);
    assert.equal(cleared.count, 1);
});

test("the same Hot Cue can be set and deleted repeatedly", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    const set = countRequests(m, "hotcue_1_set");
    const cleared = countRequests(m, "hotcue_1_clear");
    for (let i = 0; i < 3; i++) {
        m.set(LEFT, "hotcue_1_status", 0);
        padInput(m, 127);
        padInput(m, 0);
        m.set(LEFT, "hotcue_1_status", 1);
        padInput(m, 127, {shifted: true});
        padInput(m, 0, {shifted: true});
    }
    assert.deepEqual([set.count, cleared.count], [3, 3]);
});

const endTrack = (m, {delay = 3} = {}) => {
    m.set(LEFT, "play", 1);
    m.set(LEFT, "playposition", 0.999);
    m.advance(500);
    m.set(LEFT, "play", 0);
    m.advance(delay * 1000 + 300);
};
const autoNext = {autoNextLeftDeck: true, autoNextFromFirstHotcue: true};
const countStarts = m => ({
    load: countRequests(m, "LoadSelectedTrack"),
    loadAndPlay: countRequests(m, "LoadSelectedTrackAndPlay"),
    fromHotcue: countRequests(m, "hotcue_1_gotoandplay"),
});
const counts = starts => Object.values(starts).map(counter => counter.count);

for (const hotcue of [1, 0]) {
    test(`Auto Next starts from Hot Cue 1 if it exists (exists=${hotcue})`, () => {
        const m = createMapping({settings: autoNext});
        const starts = countStarts(m);
        m.set(LEFT, "hotcue_1_status", 1 - hotcue); // the old track must not decide
        endTrack(m);
        assert.deepEqual(counts(starts), [1, 0, 0], "loads without playing");
        m.advance(2000);
        assert.deepEqual([starts.fromHotcue.count, m.get(LEFT, "play")], [0, 0], "waits for the track");
        loadTrack(m, {hotcue});
        m.advance(300);
        assert.equal(starts.fromHotcue.count, hotcue);
        assert.equal(m.get(LEFT, "play"), 1 - hotcue, "without the hotcue, plays as usual");
    });
}

test("Auto Next without the Hot Cue option loads and plays as before", () => {
    const m = createMapping({settings: {autoNextLeftDeck: true}});
    const starts = countStarts(m);
    endTrack(m);
    loadTrack(m, {hotcue: 1});
    m.advance(1000);
    assert.deepEqual(counts(starts), [0, 1, 0]);
});

test("Auto Next does not start a track loaded by hand, too late or over another deck", () => {
    for (const before of [
        m => m.mapping.leftDeck.loadButton.input(0, 0, 127, 0x90),
        m => m.advance(11000),
        m => m.set(RIGHT, "play", 1),
    ]) {
        const m = createMapping({settings: autoNext});
        const starts = countStarts(m);
        endTrack(m);
        before(m);
        loadTrack(m, {hotcue: 1});
        m.advance(500);
        assert.deepEqual([starts.fromHotcue.count, m.get(LEFT, "play")], [0, 0]);
    }
    const m = createMapping({settings: autoNext});
    const starts = countStarts(m);
    loadTrack(m, {hotcue: 1});
    m.advance(500);
    assert.deepEqual(counts(starts), [0, 0, 0]);
});

test("each sampler slot gets its configured visible gain, also after a load", () => {
    const gains = [0, -6, 6, -11, -3, 3, -9, 0];
    const m = createMapping({settings: Object.fromEntries(gains.map((db, i) => [`samplerPad${i + 1}GainDb`, db]))});
    for (let i = 1; i <= 8; i++) {
        const group = `[Sampler${i}]`;
        const expected = (gains[i - 1] + 12) / 24;
        assert.equal(m.get(group, "volume"), 1);
        near(m.get(group, "pregain"), expected, group);
        m.set(group, "pregain", 0.9); // changed by hand or reset by Mixxx
        m.set(group, "track_loaded", 0);
        m.set(group, "track_loaded", 1);
        near(m.get(group, "pregain"), expected, `${group} after a load`);
    }
});

for (const eightSlots of [false, true]) {
    test(`right deck sampler pads use slots ${eightSlots ? "5-8" : "1-4"} (eight slots=${eightSlots})`, () => {
        const m = createMapping({settings: {samplerEightSlots: eightSlots}});
        const deck = m.mapping.rightDeck;
        deck.selectPadMode(3);
        for (let i = 1; i <= 8; i++) m.set(`[Sampler${i}]`, "track_loaded", 1);
        const started = [];
        for (let i = 1; i <= 8; i++) m.connect(`[Sampler${i}]`, "start_play", v => { if (v) started.push(i); });
        for (let pad = 1; pad <= 4; pad++) {
            const note = m.mapping.controls[`pad${pad}`][1][1];
            deck.pads[pad - 1].input(1, note, 127);
            m.advance(50);
            deck.pads[pad - 1].input(1, note, 0);
            m.set(`[Sampler${started.at(-1)}]`, "start_play", 0);
        }
        assert.deepEqual(started, eightSlots ? [5, 6, 7, 8] : [1, 2, 3, 4]);
    });
}

test("startup moves the library focus from the search field to the folder tree", () => {
    for (const [enabled, initial, expected] of [[true, 1, 2], [true, 0, 2], [true, 3, 3], [false, 1, 1]]) {
        const m = createMapping({init: false, settings: {focusLibrarySidebarOnStart: enabled}});
        m.set("[Library]", "focused_widget", initial);
        m.mapping.init();
        m.advance(6000);
        assert.equal(m.get("[Library]", "focused_widget"), expected, `enabled=${enabled}, initial=${initial}`);
    }
});

test("options: a single MODE press switches the pad mode only when allowed", () => {
    for (const [padModeNeedsOppositeShift, expected] of [[true, 0], [false, 1]]) {
        const m = createMapping({settings: {padModeNeedsOppositeShift}});
        const modeLoops = [];
        m.mapping.leftDeck.mode.input(0, 0x20, 127, 0x90);
        m.mapping.leftDeck.pads[0].input(0, m.mapping.controls.pad1[0][1], 127);
        modeLoops.push(m.get(LEFT, "beatloop_1_toggle"));
        assert.equal(modeLoops[0] === 1 ? 1 : 0, expected, `needs shift=${padModeNeedsOppositeShift}`);
    }
});

test("options: the pad mode reset on deck change and track load can be turned off", () => {
    for (const [resetPadModeOnDeckChange, expectedLoop] of [[true, 0], [false, 1]]) {
        const m = createMapping({settings: {resetPadModeOnDeckChange}});
        m.set(LEFT, "play", 1);
        m.set(RIGHT, "play", 1);
        m.mapping.rightDeck.selectPadMode(1);
        m.set(RIGHT, "loop_enabled", 1);
        m.fade(0, 127);
        loadTrackOn(m, RIGHT);
        m.mapping.rightDeck.pads[0].input(1, m.mapping.controls.pad1[1][1], 127);
        assert.equal(m.get(RIGHT, "beatloop_1_toggle"), expectedLoop, `reset=${resetPadModeOnDeckChange}`);
        assert.equal(m.get(RIGHT, "loop_enabled"), expectedLoop);
    }
});

test("options: automatic PFL at the crossfader ends can be turned off", () => {
    const m = createMapping({settings: {autoPflAtCrossfaderEdges: false}});
    m.fade(0, 127);
    assert.deepEqual([m.get(LEFT, "pfl"), m.get(RIGHT, "pfl")], [0, 0]);
});

test("standard SYNC as on the DDJ-FLX4: press syncs once, hold locks this deck, press unlocks", () => {
    const m = createMapping({standard: true});
    const press = group => m.mapping.syncButtons.input(1, 0x02, 127, 0x91, group);
    const release = group => m.mapping.syncButtons.input(1, 0x02, 0, 0x81, group);
    press(RIGHT);
    release(RIGHT);
    assert.equal(m.synced("beatsync").length, 1, "a press syncs once");
    assert.equal(m.get(RIGHT, "sync_enabled"), 0);
    press(RIGHT);
    m.advance(1000);
    assert.deepEqual([m.get(LEFT, "sync_enabled"), m.get(RIGHT, "sync_enabled")], [0, 1], "lock while held");
    release(RIGHT);
    assert.equal(m.synced("beatsync").length, 1, "releasing a hold does not sync again");
    press(RIGHT);
    release(RIGHT);
    assert.equal(m.get(RIGHT, "sync_enabled"), 0, "a press turns the lock off");
    assert.equal(m.synced("beatsync").length, 1);
});

test("with standard SYNC buttons both SYNC buttons still toggle Smart Sync, without syncing or locking", () => {
    const m = createMapping({standard: true, settings: {smartSyncEnabledByDefault: true}});
    const press = group => m.mapping.syncButtons.input(1, 0x02, 127, 0x91, group);
    const release = group => m.mapping.syncButtons.input(1, 0x02, 0, 0x81, group);
    assert.equal(m.mapping.smartSync.enabled, true, "enabled at startup");
    const chord = () => {
        press(LEFT);
        press(RIGHT);
        m.advance(1000);
        release(LEFT);
        release(RIGHT);
    };
    chord();
    assert.equal(m.mapping.smartSync.enabled, false, "turned off");
    assert.equal(m.synced("beatsync").length, 0, "the chord does not sync");
    assert.deepEqual([m.get(LEFT, "sync_enabled"), m.get(RIGHT, "sync_enabled")], [0, 0], "nor lock");
    chord();
    assert.equal(m.mapping.smartSync.enabled, true, "turned on again");
    press(LEFT);
    release(LEFT);
    assert.equal(m.synced("beatsync").length, 1, "a single press still syncs");
});

test("the SYNC LEDs blink with the Mixxx indicator while Smart Sync is on, and stop after", () => {
    const m = createMapping({standard: true});
    m.mapping.smartSync.toggle();
    m.set("[App]", "indicator_500ms", 1);
    assert.deepEqual([m.led("sync", 0), m.led("sync", 1)], [0x7F, 0x7F], "on");
    m.set("[App]", "indicator_500ms", 0);
    assert.deepEqual([m.led("sync", 0), m.led("sync", 1)], [0x00, 0x00], "off");
    m.mapping.smartSync.toggle();
    const dim = m.led("sync", 0);
    m.set("[App]", "indicator_500ms", 0);
    m.set("[App]", "indicator_500ms", 1);
    assert.equal(m.led("sync", 0), dim, "no blinking after Smart Sync is off");
});

test("defaults start the controller as a DDJ-FLX4: the mapping's own behaviors are off", () => {
    const defaults = xmlDefaults();
    const enabled = Object.keys(defaults).filter(name => defaults[name] === true);
    // Vinyl Mode and the FILTER knob mode are the standard behavior of the hardware.
    assert.deepEqual(enabled.sort(), ["filterModeByDefault", "vinylModeDefaultStateOn"]);
    assert.equal(defaults.playFadeDurationSeconds, 0);
    const m = createMapping({standard: true});
    assert.equal(m.mapping.smartSync.enabled, false, "Smart Sync is off");
    m.fade(0, 127);
    assert.deepEqual([m.get(LEFT, "pfl"), m.get(RIGHT, "pfl")], [0, 0], "headphones are not switched");
});

test("options: original sampler pads load an empty slot and unload with Shift", () => {
    const m = createMapping({settings: {samplerPadsLoadAndEject: true}});
    const deck = m.mapping.leftDeck;
    const note = m.mapping.controls.pad1[0][1];
    const requests = {load: 0, eject: 0, start: 0};
    m.connect("[Sampler1]", "LoadSelectedTrack", v => { if (v) requests.load++; });
    m.connect("[Sampler1]", "eject", v => { if (v) requests.eject++; });
    m.connect("[Sampler1]", "start_play", v => { if (v) requests.start++; });
    deck.selectPadMode(3);
    m.set("[Sampler1]", "track_loaded", 0);
    deck.pads[0].input(0, note, 127);
    deck.pads[0].input(0, note, 0);
    m.set("[Sampler1]", "track_loaded", 1);
    deck.pads[0].input(0, note + 8, 127);
    deck.pads[0].input(0, note + 8, 0);
    assert.deepEqual(requests, {load: 1, eject: 1, start: 0});
});

test("eight sampler slots: both decks enter and leave Sampler mode together", () => {
    const create = settings => {
        const m = createMapping({settings: {samplerEightSlots: true, ...settings}});
        const decks = [m.mapping.leftDeck, m.mapping.rightDeck];
        // The mode shown by the mode LEDs.
        const modes = () => [0, 1].map(i => ["mode_hotcue", "mode_loops", "mode_sampler", "mode_stems"]
            .filter(control => m.led(control, i) === 0x7F).join("+").replaceAll("mode_", ""));
        return {m, decks, modes};
    };
    for (const first of [0, 1]) {
        const {decks, modes} = create({});
        const other = 1 - first;
        const expect = (own, others) => {
            const both = [];
            both[first] = own;
            both[other] = others;
            assert.deepEqual(modes(), both);
        };
        decks[other].selectPadMode(1);
        expect("hotcue", "loops");
        decks[first].selectPadMode(3);
        expect("sampler", "sampler");
        decks[first].selectPadMode(4);
        expect("stems", "hotcue");
        decks[first].selectPadMode(1);
        expect("loops", "hotcue");
    }

    const reset = create({resetPadModeOnDeckChange: true});
    reset.decks[0].selectPadMode(3);
    reset.m.fade(0, 127);
    loadTrackOn(reset.m, RIGHT);
    assert.deepEqual(reset.modes(), ["sampler", "sampler"], "a deck change and a load keep the eight pads");

    const four = create({samplerEightSlots: false});
    four.decks[1].selectPadMode(1);
    four.decks[0].selectPadMode(3);
    assert.deepEqual(four.modes(), ["sampler", "loops"], "with four slots the decks stay independent");
});

test("an FX pad held while the mode changes turns its effect off on release", () => {
    const m = createMapping({settings: {samplerEightSlots: true}});
    const {leftDeck, rightDeck} = m.mapping;
    const note = m.mapping.controls.pad4[1][1];
    rightDeck.selectPadMode(2);
    rightDeck.pads[3].input(1, note, 127);
    const roll = "beatlooproll_1_activate";
    assert.equal(m.get(RIGHT, roll), 1);
    leftDeck.selectPadMode(3);
    rightDeck.pads[3].input(1, note, 0);
    assert.equal(m.get(RIGHT, roll), 0);
});

test("options: sampler pads without automatic sync play at the original speed", () => {
    for (const samplerPadsPlayStop of [false, true]) {
        for (const samplerPadsNoSync of [false, true]) {
            const m = createMapping({settings: {samplerPadsNoSync, samplerPadsPlayStop}});
            const deck = m.mapping.leftDeck;
            const note = m.mapping.controls.pad1[0][1];
            const log = [];
            for (const key of ["beatsync", "play", "sync_mode", "rate", "start_play"]) {
                m.connect("[Sampler1]", key, v => { if (key !== "beatsync" || v) log.push(key); });
            }
            deck.selectPadMode(3);
            m.set("[Sampler1]", "track_loaded", 1);
            m.set("[Sampler1]", "sync_mode", 1);
            m.set("[Sampler1]", "rate", 0.4);
            // With Play/Stop, a press on a playing sample only stops it.
            m.set("[Sampler1]", "play", samplerPadsPlayStop ? 0 : 1);
            log.length = 0;
            deck.pads[0].input(0, note, 127);
            deck.pads[0].input(0, note, 0);
            m.advance(300);
            assert.deepEqual(log, samplerPadsNoSync
                ? [...(samplerPadsPlayStop ? [] : ["play"]), "sync_mode", "rate", "start_play"]
                : ["start_play", "beatsync"]);
            assert.equal(m.get("[Sampler1]", "rate"), samplerPadsNoSync ? 0 : 0.4);
        }
    }
});

test("options: sampler pads work as Play/Stop", () => {
    const create = settings => {
        const m = createMapping({settings});
        const calls = [];
        m.connect("[Sampler1]", "start_play", v => {
            if (!v) return;
            calls.push("start");
            m.set("[Sampler1]", "play", 1);
            m.set("[Sampler1]", "start_play", 0);
        });
        m.connect("[Sampler1]", "stop", v => {
            if (!v) return;
            calls.push("stop");
            m.set("[Sampler1]", "play", 0);
        });
        const deck = m.mapping.leftDeck;
        const note = m.mapping.controls.pad1[0][1];
        deck.selectPadMode(3);
        m.set("[Sampler1]", "track_loaded", 1);
        const press = () => deck.pads[0].input(0, note, 127);
        const release = () => { deck.pads[0].input(0, note, 0); m.advance(300); };
        return {m, calls, press, release};
    };

    const on = create({samplerPadsPlayStop: true});
    on.press();
    assert.deepEqual(on.calls, ["start"], "starts on the press, not on the release");
    on.m.advance(1500);
    on.release();
    assert.deepEqual(on.calls, ["start"], "holding the pad does not stop the sample");
    on.press();
    on.release();
    assert.deepEqual(on.calls, ["start", "stop"]);
    on.press();
    on.release();
    on.m.set("[Sampler1]", "play", 0);
    on.press();
    on.release();
    assert.deepEqual(on.calls, ["start", "stop", "start", "start"], "a sample that ended starts again");
    on.m.set("[Sampler1]", "play", 0);
    on.m.set("[Sampler1]", "track_loaded", 0);
    on.press();
    on.release();
    assert.equal(on.calls.length, 4, "an empty slot does nothing");

    const off = create({});
    off.press();
    assert.deepEqual(off.calls, []);
    off.release();
    off.press();
    off.release();
    assert.deepEqual(off.calls, ["start", "start"], "off: each press restarts the sample");
});

test("options: without the stopped-deck double press, a single press sets a Hot Cue", () => {
    const m = createMapping({settings: {hotcueDoublePressOnStoppedDeck: false}});
    const set = countRequests(m, "hotcue_1_set");
    tapPad(m);
    assert.equal(set.count, 1);
});

for (const [sharpness, expected] of [[0.6, 1], [0.1, 0.1 / 0.6], [1, 1 / 0.6]]) {
    test(`Pitch Bend Sharpness ${sharpness} scales the jog bend`, () => {
        const m = createMapping({settings: {pitchBendSharpness: sharpness}});
        const wheel = m.mapping.leftDeck.jogWheel;
        const values = [];
        wheel.inSetValue = value => values.push(value);
        wheel.inputWheel(0, 0x06, 1, 0xB0);
        near(values[0], expected);
    });
}

const standOnCue = (m, group, {cue = -1, hotcue = -1, position}) => {
    for (const [key, value] of Object.entries({
        track_samples: 20000000, track_samplerate: 44100, cue_point: cue,
        hotcue_2_status: hotcue >= 0 ? 1 : 0, hotcue_2_position: hotcue, playposition: position,
    })) m.set(group, key, value);
};

for (const [name, vinylTransportEnabled] of [["fade", false], ["vinyl", true]]) {
    test(`instant start from a cue skips the ${name} on PLAY`, () => {
        for (const [enabled, spot, instant] of [
            [true, {cue: 4000000, position: 0.2}, true],
            [true, {hotcue: 4000000, position: 0.2001}, true],
            [true, {cue: 4000000, position: 0.3}, false],
            [false, {cue: 4000000, position: 0.2}, false],
        ]) {
            const m = createMapping({settings: {instantStartFromCue: enabled, vinylTransportEnabled}});
            standOnCue(m, LEFT, spot);
            m.pressPlay(m.mapping.leftDeck);
            const ramping = m.get(LEFT, "scratch2_enable") === 1 || m.get(LEFT, "volume") < 1;
            assert.deepEqual([m.get(LEFT, "play"), !ramping], [1, instant], JSON.stringify({enabled, spot}));
            m.advance(3000);
            assert.equal(m.get(LEFT, "volume"), 1);
        }
    });
}

test("instant start from a cue keeps the fade when stopping", () => {
    const m = createMapping({settings: {instantStartFromCue: true}});
    standOnCue(m, LEFT, {cue: 4000000, position: 0.2});
    m.set(LEFT, "play", 1);
    m.pressPlay(m.mapping.leftDeck);
    m.advance(100);
    assert.equal(m.get(LEFT, "play"), 1, "still fading out");
    assert.ok(m.get(LEFT, "volume") < 1);
});

test("Auto-play from Hot Cue 1 skips Vinyl Start with the instant option", () => {
    for (const [instantStartFromCue, ramp] of [[true, 0], [false, 1]]) {
        const m = createMapping({settings: {
            autoPlayOnActiveDeckSwitch: true, autoPlayFromFirstHotcue: true, vinylTransportEnabled: true, instantStartFromCue,
        }});
        m.set(RIGHT, "hotcue_1_status", 1);
        m.set(LEFT, "play", 1);
        m.fade(0, 100);
        assert.equal(m.get(RIGHT, "play"), 1);
        assert.equal(m.get(RIGHT, "scratch2_enable"), ramp, `instant=${instantStartFromCue}`);
    }
});

test("ACAPEL and INSTRU step through the pad modes of their own deck", () => {
    const m = createMapping({settings: {stemsButtonsAsModeKeys: true}});
    const press = (deck, button) => m.mapping[deck][button].input(0, 0, 127, 0x90);
    const modeOf = deck => {
        // The mode LEDs show Hot Cue, Loops, Sampler and Stems; FX lights Loops and Sampler.
        const lit = ["mode_hotcue", "mode_loops", "mode_sampler", "mode_stems"]
            .map(name => m.led(name, deck === "leftDeck" ? 0 : 1) === 0x7F);
        return ["1000", "0100", "0110", "0010", "0001"].indexOf(lit.map(Number).join(""));
    };
    const steps = [];
    for (const button of ["instruButton", "instruButton", "instruButton", "instruButton", "instruButton",
        "acapelButton", "acapelButton"]) {
        press("leftDeck", button);
        steps.push(modeOf("leftDeck"));
    }
    assert.deepEqual(steps, [1, 2, 3, 4, 0, 4, 3]);
    assert.equal(modeOf("rightDeck"), 0, "the other deck is unchanged");
    press("rightDeck", "acapelButton");
    assert.deepEqual([modeOf("rightDeck"), modeOf("leftDeck")], [4, 3]);
});

test("without the option ACAPEL controls the stems and not the pad mode", () => {
    const m = createMapping();
    m.set(LEFT, "stem_count", 4);
    m.mapping.leftDeck.acapelButton.input(0, 0, 127, 0x90);
    assert.deepEqual([1, 2, 3, 4].map(stem => m.get(`[Channel1_Stem${stem}]`, "mute")), [1, 1, 1, 0]);
});

test("in Stems mode a pad toggles its stem and Shift + pad plays it alone", () => {
    const m = createMapping({standard: true});
    const deck = m.mapping.rightDeck;
    const mutes = () => [1, 2, 3, 4].map(stem => m.get(`[Channel2_Stem${stem}]`, "mute"));
    const press = (pad, shift) => {
        const control = m.mapping.controls[`pad${pad}`][1][shift ? 2 : 1];
        deck.pads[pad - 1].input(0, control, 127, 0x95);
        deck.pads[pad - 1].input(0, control, 0, 0x85);
    };
    deck.selectPadMode(4);
    press(2, true);
    assert.deepEqual(mutes(), [0, 0, 0, 0], "no stems in the track");
    m.set(RIGHT, "stem_count", 4);
    press(2, false);
    assert.deepEqual(mutes(), [0, 1, 0, 0]);
    press(2, true);
    assert.deepEqual(mutes(), [1, 0, 1, 1]);
    press(4, true);
    assert.deepEqual(mutes(), [1, 1, 1, 0]);
    press(4, true);
    assert.deepEqual(mutes(), [1, 1, 1, 0], "a repeated press keeps the solo");
    m.set(RIGHT, "stem_count", 2);
    press(3, true);
    assert.deepEqual(mutes(), [1, 1, 1, 0], "a missing stem is ignored");
    assert.equal(m.get("[Channel1_Stem1]", "mute"), 0, "the other deck is unchanged");
});

test("Shift + CUE keeps the cue point unless the option is on", () => {
    for (const shiftCueSetsCuePoint of [false, true]) {
        const m = createMapping({standard: true, settings: {shiftCueSetsCuePoint}});
        const starts = countRequests(m, "start");
        const cueSets = countRequests(m, "cue_set");
        m.mapping.leftDeck.returnToStartButton.input(0, 0x05, 127, 0x90);
        m.mapping.leftDeck.returnToStartButton.input(0, 0x05, 0, 0x80);
        m.advance(200);
        assert.deepEqual([starts.count, cueSets.count], [1, shiftCueSetsCuePoint ? 1 : 0]);
    }
});

test("encoder press moves between the tree and the track list, Shift + press toggles Preview", () => {
    const m = createMapping();
    const {browseEncoder, controls, leftShift} = m.mapping;
    const [status, push] = controls.browse_encoder_push_on;
    const shiftPush = controls.browse_encoder_push_shift[1];
    const count = (group, key) => {
        const counter = {count: 0};
        m.connect(group, key, value => { if (value) counter.count++; });
        return counter;
    };
    const timersBefore = m.timers.size;
    const goTo = count("[Library]", "GoToItem");
    const preview = count("[PreviewDeck1]", "LoadSelectedTrackAndPlay");
    const press = control => {
        browseEncoder.input(0, control, 127, status);
        browseEncoder.input(0, control, 0, 0x80 | (status & 0x0F));
        m.advance(300);
    };
    m.set("[Library]", "focused_widget", 2);
    press(push);
    assert.equal(goTo.count, 1, "tree: open the entry at once");
    m.set("[Library]", "focused_widget", 3);
    press(push);
    assert.equal(m.get("[Library]", "focused_widget"), 2, "track list: back to the tree");
    assert.equal(preview.count, 0);
    press(shiftPush);
    assert.equal(preview.count, 1, "firmware Shift note");
    leftShift.input(0, 0, 127, 0x90);
    press(push);
    leftShift.input(0, 0, 0, 0x80);
    assert.equal(preview.count, 2, "left Shift held");
    assert.equal(goTo.count, 1);
    assert.ok(m.timers.size <= timersBefore, "the press waits for no timer");
});

test("loop pads follow the order of the selected preset", () => {
    const m = createMapping({settings: {loopPadSizesPreset: 7}});
    m.mapping.leftDeck.selectPadMode(1);
    ["4", "2", "1", "0.5"].forEach((size, index) => {
        const note = m.mapping.controls[`pad${index + 1}`][0][1];
        m.mapping.leftDeck.pads[index].input(0, note, 127);
        m.mapping.leftDeck.pads[index].input(0, note, 0);
        assert.equal(m.get(LEFT, `beatloop_${size}_toggle`), 1, `pad ${index + 1}`);
    });
});

test("Shift + rotate moves three entries in the folder tree and in the track list", () => {
    for (const focus of [2, 3]) {
        const m = createMapping();
        const {browseEncoder, controls} = m.mapping;
        const [status, rotate] = controls.browse_encoder_rotate;
        const rotateShift = controls.browse_encoder_rotate_shift[1];
        m.evaluate(`(() => {
            const setValue = engine.setValue;
            globalThis.moves = 0;
            engine.setValue = (group, key, value) => {
                if (key === "MoveVertical") globalThis.moves++;
                return setValue(group, key, value);
            };
        })()`);
        const moves = () => m.evaluate("globalThis.moves");
        m.set("[Library]", "focused_widget", focus);
        browseEncoder.input(0, rotateShift, 1, status);
        assert.equal(moves(), 3, `Shift, focus=${focus}`);
        browseEncoder.input(0, rotate, 1, status);
        assert.equal(moves(), 4, `no Shift, focus=${focus}`);
    }
});

test("Shift + CUE returns to the track start and never loads the previous track", () => {
    const m = createMapping();
    const loads = countRequests(m, "LoadSelectedTrack");
    let moves = 0;
    m.connect("[Playlist]", "SelectTrackKnob", () => { moves++; });
    const press = () => {
        m.mapping.leftDeck.returnToStartButton.input(0, 0x05, 127, 0x90);
        m.mapping.leftDeck.returnToStartButton.input(0, 0x05, 0, 0x80);
        m.advance(100);
    };
    m.set(LEFT, "playposition", 0.5);
    let starts = 0;
    m.connect(LEFT, "start", value => { if (value) { starts++; m.set(LEFT, "playposition", 0); } });
    press();
    press();
    assert.equal(starts, 2);
    assert.deepEqual([loads.count, moves], [0, 0]);
});

/**
 * @param {object} settings
 * @param {object} deckState Values for the left deck
 */
const modeTapMapping = (settings, deckState = {}) => {
    const m = createMapping({standard: true, settings: {modeTapBeatJump: true, ...settings}});
    // 3 minutes at 120 BPM, at the middle: 180 beats before the position.
    for (const [key, value] of Object.entries({
        track_loaded: 1, duration: 180, file_bpm: 120, playposition: 0.5, play: 0, ...deckState,
    })) m.set(LEFT, key, value);
    const requests = {jumps: [], starts: 0};
    m.connect(LEFT, "beatjump", value => { if (value) requests.jumps.push(value); });
    m.connect(LEFT, "start", value => { if (value) requests.starts++; });
    const mode = pressed => m.mapping.leftDeck.mode.input(0, 0x00, pressed ? 127 : 0, pressed ? 0x94 : 0x84);
    const shift = held => m.mapping.leftShift.input(0, 0x20, held ? 127 : 0, held ? 0x90 : 0x80);
    const rightShift = held => m.mapping.rightShift.input(1, 0x20, held ? 127 : 0, held ? 0x91 : 0x81);
    const tap = () => {
        mode(true);
        mode(false);
        m.set(LEFT, "beatjump", 0);
    };
    return {m, requests, mode, shift, rightShift, tap};
};

test("a MODE tap on a stopped deck in Hot Cue mode jumps back 16 bars on release", () => {
    const {m, requests, mode, tap} = modeTapMapping({});
    mode(true);
    assert.deepEqual(requests.jumps, [], "nothing on the press");
    mode(false);
    assert.deepEqual(requests.jumps, [-64]);
    m.set(LEFT, "beatjump", 0);
    tap();
    assert.deepEqual(requests.jumps, [-64, -64], "a tap does not leave Hot Cue mode");
});

test("the MODE tap uses the configured bars", () => {
    for (const bars of [2, 4, 8, 16, 32]) {
        const {requests, tap} = modeTapMapping({modeTapBeatJumpBars: bars});
        tap();
        assert.deepEqual(requests.jumps, [-bars * 4]);
    }
});

test("closer to the track start than the jump, the MODE tap goes to the start", () => {
    // 60 s at 120 BPM, at 0.1: 12 beats before the position.
    const {requests, tap} = modeTapMapping({}, {duration: 60, playposition: 0.1});
    tap();
    assert.deepEqual([requests.jumps, requests.starts], [[], 1]);
});

test("the MODE tap does nothing on a playing deck, as Shift, or with the option off", () => {
    const playing = modeTapMapping({}, {play: 1});
    playing.tap();
    assert.deepEqual(playing.requests.jumps, [], "playing deck");
    const held = modeTapMapping({});
    held.mode(true);
    held.shift(true);
    held.mode(false);
    held.shift(false);
    assert.deepEqual(held.requests.jumps, [], "MODE held as Shift");
    const off = modeTapMapping({modeTapBeatJump: false});
    off.tap();
    assert.deepEqual(off.requests.jumps, [], "option off");
});

test("with the MODE tap the other deck's Shift still switches the pad mode", () => {
    const {m, requests, mode, rightShift, tap} = modeTapMapping({padModeNeedsOppositeShift: true});
    rightShift(true);
    mode(true);
    rightShift(false);
    mode(false);
    assert.deepEqual(requests.jumps, [], "a mode change is not a tap");
    // Loops mode now: a tap neither jumps nor switches the mode.
    tap();
    assert.deepEqual(requests.jumps, []);
    const note = m.mapping.controls.pad1[0][1];
    m.mapping.leftDeck.pads[0].input(0, note, 127);
    assert.equal(m.get(LEFT, "beatloop_1_toggle"), 1, "pads are in Loops mode");
});

test("headphones play both decks in the center zone and follow the silent deck at the ends", () => {
    const m = createMapping({settings: {autoPflBothInCenter: true}});
    const pfl = () => [m.get(LEFT, "pfl"), m.get(RIGHT, "pfl")];
    m.fade(0, 127);
    assert.deepEqual(pfl(), [1, 0], "right end");
    m.fade(127, 85);
    assert.deepEqual(pfl(), [1, 0], "outside the zone");
    m.fade(85, 64);
    assert.deepEqual(pfl(), [1, 1], "center");
    m.set(RIGHT, "pfl", 0);
    m.fade(64, 60);
    assert.deepEqual(pfl(), [1, 0], "a manual change inside the zone stays");
    m.fade(60, 0);
    assert.deepEqual(pfl(), [0, 1], "left end");
});

test("the left Shift scrubs both decks, but never a playing right deck", () => {
    const m = createMapping({standard: true});
    const {leftDeck, rightDeck, leftShift, rightShift} = m.mapping;
    const engine = m.evaluate("engine");
    let scratches = 0;
    let scratching = false;
    engine.scratchEnable = () => { scratches++; scratching = true; };
    engine.scratchDisable = () => { scratching = false; };
    engine.isScratching = () => scratching;
    for (const group of ["[Channel1]", "[Channel2]"]) {
        m.set(group, "duration", 100);
        m.set(group, "playposition", 0.5);
        m.set(group, "play", 0);
    }
    for (const deck of [leftDeck, rightDeck]) {
        deck.jogWheel.isPress = (_channel, _control, value, status) => (status & 0xF0) === 0x90 && value > 0;
        deck.jogWheel.inSetValue = () => {};
    }
    const position = channel => Number(m.get(`[Channel${channel}]`, "playposition").toFixed(4));
    const touch = deck => deck.jogWheel.inputTouch(1, 0x50, 127, 0x91);

    rightDeck.jogWheel.inputWheel(1, 0x06, 1, 0xB1);
    assert.equal(position(2), 0.5, "no Shift: no scrub");

    touch(rightDeck);
    assert.equal(scratches, 1);
    leftShift.input(0, 0x20, 127, 0x90);
    rightDeck.jogWheel.inputWheel(1, 0x06, 1, 0xB1);
    assert.equal(position(2), 0.5075);
    assert.equal(scratching, false, "a touch from before Shift stops scratching");
    touch(rightDeck);
    assert.equal(scratches, 1, "a touch with Shift does not scratch");
    rightDeck.jogWheel.inputWheel(1, 0x06, 0x7F, 0xB1);
    assert.equal(position(2), 0.5);
    leftDeck.jogShiftScrub.input(0, 0x2B, 1, 0xB0);
    assert.equal(position(1), 0.5075, "its own deck scrubs as before");

    m.set("[Channel2]", "play", 1);
    rightDeck.jogWheel.inputWheel(1, 0x06, 1, 0xB1);
    assert.equal(position(2), 0.5, "a playing deck does not jump");
    m.set("[Channel2]", "play", 0);
    leftShift.input(0, 0x20, 0, 0x80);
    rightDeck.jogWheel.inputWheel(1, 0x06, 1, 0xB1);
    assert.equal(position(2), 0.5, "releasing Shift ends the scrub");

    rightShift.input(1, 0x20, 127, 0x91);
    leftDeck.jogWheel.inputWheel(0, 0x06, 1, 0xB0);
    assert.equal(position(1), 0.5075, "the right Shift does not scrub the left deck");
});

test("the center zone uses the configured range and is off by default", () => {
    const m = createMapping({settings: {autoPflBothInCenter: true, autoPflCenterLeftPercent: 20, autoPflCenterRightPercent: 30}});
    m.fade(0, 20);
    assert.deepEqual([m.get(LEFT, "pfl"), m.get(RIGHT, "pfl")], [0, 1]);
    m.fade(20, 30);
    assert.deepEqual([m.get(LEFT, "pfl"), m.get(RIGHT, "pfl")], [1, 1]);
    const off = createMapping();
    off.fade(0, 64);
    assert.deepEqual([off.get(LEFT, "pfl"), off.get(RIGHT, "pfl")], [0, 1]);
});

test("track highlight is off by default", () => {
    const m = createMapping();
    m.set(LEFT, "play", 1);
    m.advance(1000);
    assert.equal(m.get(LEFT, "track_color"), 0x112233);
});

test("enabled highlight restores the color and never keeps its own", () => {
    const m = createMapping({settings: {playingTrackColorHighlight: true}});
    const play = () => {
        m.set(LEFT, "play", 1);
        m.advance(500);
        assert.equal(m.get(LEFT, "track_color"), 0x800020);
        m.set(LEFT, "play", 0);
        m.advance(500);
    };
    play();
    assert.equal(m.get(LEFT, "track_color"), 0x112233);
    m.set(LEFT, "track_color", 0x800020); // left behind by an unload in the Mixxx GUI
    play();
    assert.equal(m.get(LEFT, "track_color"), -1);
});

for (const reverse of [false, true]) {
    for (const value of [0, 127]) {
        test(`PFL cues the silent deck (reverse=${reverse}, fader=${value})`, () => {
            const m = createMapping({reverse, crossfader: 0});
            m.mapping.crossFader.input(0, 0x08, value, 0xBF);
            const rightAudible = (value === 127) !== reverse;
            assert.equal(m.get(LEFT, "pfl"), rightAudible ? 1 : 0);
            assert.equal(m.get(RIGHT, "pfl"), rightAudible ? 0 : 1);
        });
    }
}

test("missing settings fall back before they are used", () => {
    const m = createMapping({settings: {
        vinylModeDefaultStateOn: undefined, initialLEDSettingDelay: undefined,
        stripSearchSpeed: undefined, pitchBendSharpness: undefined,
    }});
    assert.equal(m.mapping.leftDeck.jogWheel.vinylMode, true);
});
