/**
 * GBFR Protocol Simulation Engine
 * Now powered by XState v5 for robust state management.
 */

import { createMachine, createActor, assign } from 'https://cdn.jsdelivr.net/npm/xstate@5.19.0/+esm';

class SimulationEngine {
    constructor(config, actionRegistry) {
        this.config = config;
        this.actionRegistry = actionRegistry || {};
        this.actor = null;
        this.history = [];
        this.initMachine();
    }

    initMachine() {
        // Prepare machine config
        const machineConfig = JSON.parse(JSON.stringify(this.config));

        // Map action strings in config to registry functions
        // XState V5 uses 'assign' for context updates
        const implementations = {
            actions: {}
        };

        // We wrap registry functions to work with XState context
        Object.keys(this.actionRegistry).forEach(key => {
            implementations.actions[key] = assign(({ context }) => {
                const newData = JSON.parse(JSON.stringify(context));
                this.actionRegistry[key](newData);
                return newData;
            });
        });

        const machine = createMachine(machineConfig, implementations);
        this.actor = createActor(machine);

        this.actor.subscribe((state) => {
            if (state.historyValue) {
                // XState history handling is different, we'll manually track high-level history for UI
            }
            this.updateHistory(state);
        });

        this.actor.start();
    }

    updateHistory(state) {
        const nodeId = typeof state.value === 'string' ? state.value : Object.keys(state.value)[0];
        const lastInHistory = this.history[this.history.length - 1];

        if (!lastInHistory || lastInHistory.state !== nodeId) {
            const meta = state.getMeta()[`${this.config.id}.${nodeId}`] || {};
            this.history.push({
                state: nodeId,
                label: meta.label || nodeId,
                data: JSON.parse(JSON.stringify(state.context))
            });
        }
    }

    reset() {
        this.history = [];
        this.actor.stop();
        this.initMachine();
    }

    send(event) {
        this.actor.send({ type: event });
    }

    next(index = 0) {
        const state = this.actor.getSnapshot();
        const events = Object.keys(state.nextEvents);
        if (events[index]) {
            this.actor.send({ type: events[index] });
            return true;
        }
        return false;
    }

    getState() {
        const state = this.actor.getSnapshot();
        const nodeId = typeof state.value === 'string' ? state.value : Object.keys(state.value)[0];
        const meta = state.getMeta()[`${this.config.id}.${nodeId}`] || {};

        // Map to UI-friendly structure
        return {
            currentStateId: nodeId,
            node: {
                label: meta.label || nodeId,
                description: state.description || "",
                options: Object.keys(state.nextEvents).map(ev => {
                    const transition = state.machine.states[nodeId].on?.[ev];
                    // Transition might be an array or object in XState
                    const transObj = Array.isArray(transition) ? transition[0] : transition;
                    return {
                        label: transObj?.meta?.label || ev,
                        event: ev
                    };
                }),
                next: Object.keys(state.nextEvents).length === 1 ? Object.keys(state.nextEvents)[0] : null
            },
            data: state.context,
            history: this.history
        };
    }
}

export { SimulationEngine };
