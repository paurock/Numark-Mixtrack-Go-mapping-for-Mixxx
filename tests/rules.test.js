"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {loadRules, xmlDefaults} = require("./harness");

const rules = loadRules();
const boundaries = {left: rules.percentToPosition(40), right: rules.percentToPosition(60)};

test("fallbacks match the defaults in the XML", () => {
    const expected = xmlDefaults();
    assert.deepEqual({...rules.readSettings(() => undefined)}, expected);
});

test("settings accept the value types returned by different Mixxx versions", () => {
    for (const value of [true, 1, "true", "1"]) {
        assert.equal(rules.readSettings(() => value).hardActiveDeckLock, true);
    }
    for (const value of [false, 0, "false", "0"]) {
        assert.equal(rules.readSettings(() => value).vinylModeDefaultStateOn, false);
    }
    assert.equal(rules.readSettings(() => 999).playFadeDurationSeconds, 10);
    assert.equal(rules.readSettings(() => "broken").playFadeDurationSeconds, 0);
});

test("overlapping deck thresholds return to the defaults", () => {
    const result = rules.readSettings(name =>
        ({activeDeckLeftThreshold: 70, activeDeckRightThreshold: 30})[name]);
    assert.equal(result.activeDeckLeftThreshold, 40);
    assert.equal(result.activeDeckRightThreshold, 60);
});

test("the active side is kept inside the dead zone", () => {
    assert.equal(rules.nextActiveSide(0, 0, boundaries), null);
    assert.equal(rules.nextActiveSide(0, 2, boundaries), null);
    assert.equal(rules.nextActiveSide(0.2, 0, boundaries), 2);
    assert.equal(rules.nextActiveSide(-0.2, 2, boundaries), 0);
    assert.equal(rules.nextActiveSide(1, 2, boundaries), null);
});

test("an activation side is reported only on the crossing movement", () => {
    assert.equal(rules.crossedActivationSide(-1, 1, boundaries), 2);
    assert.equal(rules.crossedActivationSide(1, -1, boundaries), 0);
    assert.equal(rules.crossedActivationSide(0.5, 1, boundaries), null);
});

test("tempo compatibility uses the configured limit", () => {
    assert.equal(rules.isTempoCompatible(120, 123, 8), true);
    assert.equal(rules.isTempoCompatible(120, 140, 8), false);
    assert.equal(rules.isTempoCompatible(120, 0, 8), false);
    assert.equal(rules.isTempoCompatible(NaN, 120, 8), false);
});

test("the tempo fader is centered and inverted", () => {
    assert.equal(Math.abs(rules.tempoFaderRate(0x40, 0)), 0);
    assert.equal(rules.tempoFaderRate(0x7F, 0x7F), -1);
    assert.ok(rules.tempoFaderRate(0, 0) >= 1);
});

test("Fade FX is neutral at the edges and mirrored between decks", () => {
    for (const position of [0, 127]) {
        rules.fadeFxValues(position, false).forEach(value => assert.ok(Math.abs(value - 0.5) < 1e-9));
    }
    const right = rules.fadeFxValues(64, false);
    assert.deepEqual([...rules.fadeFxValues(64, true)], [...right].reverse());
});

test("stem mixes are recognized", () => {
    assert.equal(rules.isAcapellaMix([true, true, true, false]), true);
    assert.equal(rules.isInstrumentalMix([false, false, false, true]), true);
    assert.equal(rules.isAcapellaMix([true, true, true, true]), false);
    assert.equal(rules.isInstrumentalMix([false, false, false, false]), false);
});

test("the Shift tap jump never passes the track start and stays in 4-bar steps", () => {
    assert.equal(rules.shiftTapJumpBeats(64, 200), 64);
    assert.equal(rules.shiftTapJumpBeats(64, 64), 64);
    assert.equal(rules.shiftTapJumpBeats(64, 40), 32);
    assert.equal(rules.shiftTapJumpBeats(64, 15), 0);
    assert.equal(rules.shiftTapJumpBeats(64, 0), 0);
    assert.equal(rules.shiftTapJumpBeats(64, NaN), 0);
});
