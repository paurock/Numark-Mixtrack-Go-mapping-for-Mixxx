// Minimal declarations for the Mixxx scripting API used by this mapping.
// They are for type checking only and are not installed in Mixxx.

interface ScriptConnection {
    trigger(): void;
    disconnect(): boolean;
}

interface MixxxEngine {
    /** Undefined when the setting is missing from the mapping XML. */
    getSetting(name: string): string | number | boolean | undefined;
    getValue(group: string, key: string): number;
    setValue(group: string, key: string, value: number): void;
    getParameter(group: string, key: string): number;
    setParameter(group: string, key: string, value: number): void;
    /** Intervals below 20 ms are raised to 20 ms. */
    beginTimer(intervalMs: number, callback: () => void, oneShot?: boolean): number;
    stopTimer(timer: number): void;
    makeConnection(
        group: string, key: string, callback: (value: number, group: string, key: string) => void): ScriptConnection;
    softTakeover(group: string, key: string, enable: boolean): void;
    softTakeoverIgnoreNextValue(group: string, key: string): void;
    isScratching(deck: number): boolean;
    scratchEnable(
        deck: number, intervalsPerRev: number, rpm: number, alpha: number, beta: number, ramp?: boolean): void;
    scratchDisable(deck: number, ramp?: boolean): void;
    scratchTick(deck: number, interval: number): void;
}

declare const engine: MixxxEngine;

declare const midi: {
    sendShortMsg(status: number, control: number, value: number): void;
    sendSysexMsg(data: number[], length: number): void;
};

declare const script: {
    absoluteLin(value: number, low: number, high: number, min: number, max: number): number;
    toggleControl(group: string, key: string): void;
    triggerControl(group: string, key: string, delay?: number): void;
};

/** midi-components adds its options to the instance at runtime, so instances stay loosely typed. */
declare const components: Record<
    "Button" | "Pot" | "Deck" | "JogWheelBasic" | "ComponentContainer", {new (options?: any): any} & Function>;
