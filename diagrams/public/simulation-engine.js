/**
 * GBFR Protocol Simulation Engine
 * Now powered by XState v5 for robust state management.
 */

import { createMachine, createActor, assign } from 'https://cdn.jsdelivr.net/npm/xstate@5.19.0/+esm';
import { createBrowserInspector } from 'https://cdn.jsdelivr.net/npm/@stately/inspect@0.3.1/+esm';

const inspector = createBrowserInspector();

class SimulationEngine {
    constructor(config, actionRegistry) {
        this.config = config;
        this.actionRegistry = actionRegistry || {};
        this.actor = null;
        this.history = [];
        this.initMachine();
    }

    initMachine() {
        console.log("Initializing XState Machine:", this.config.id);
        const machineConfig = JSON.parse(JSON.stringify(this.config));

        const implementations = {
            actions: {}
        };

        // Wrap registry functions for XState v5 assign
        Object.keys(this.actionRegistry).forEach(key => {
            implementations.actions[key] = assign(({ context }) => {
                const newData = JSON.parse(JSON.stringify(context));
                this.actionRegistry[key](newData);
                return newData;
            });
        });

        // XState V5: createMachine(config).provide(implementations)
        const machine = createMachine(machineConfig).provide(implementations);

        // Setup inspector options
        const inspectOptions = {};
        const iframe = document.getElementById('xstate-inspector-iframe');
        if (iframe) {
            inspectOptions.iframe = iframe;
        }

        this.actor = createActor(machine, {
            inspect: { client: inspector.inspect, ...inspectOptions }
        });

        // Bridge for debugging
        window._simActor = this.actor;

        this.actor.subscribe((state) => {
            this.updateHistory(state);
        });

        this.actor.start();
    }

    updateHistory(state) {
        const nodeId = typeof state.value === 'string' ? state.value : Object.keys(state.value)[0];
        const lastInHistory = this.history[this.history.length - 1];

        if (!lastInHistory || lastInHistory.state !== nodeId) {
            const allMeta = state.getMeta();
            const key = `${this.config.id}.${nodeId}`;
            const meta = allMeta[key] || {};

            this.history.push({
                state: nodeId,
                label: meta.label || nodeId,
                data: JSON.parse(JSON.stringify(state.context))
            });
        }
    }

    reset() {
        console.log("Resetting Simulation");
        this.history = [];
        this.actor?.stop();
        this.initMachine();
    }

    getAvailableEvents(state) {
        // In XState v5, we can look at the machine's state node transitions
        // For simplicity in this engine, we assume top-level states
        const nodeId = typeof state.value === 'string' ? state.value : Object.keys(state.value)[0];
        const stateNode = state.machine.states[nodeId];
        return stateNode && stateNode.on ? Object.keys(stateNode.on) : [];
    }

    next(index = 0) {
        const state = this.actor.getSnapshot();
        const events = this.getAvailableEvents(state);
        if (events[index]) {
            console.log("Sending event:", events[index]);
            this.actor.send({ type: events[index] });
            return true;
        }
        return false;
    }

    getState() {
        const state = this.actor.getSnapshot();
        const nodeId = typeof state.value === 'string' ? state.value : Object.keys(state.value)[0];
        const allMeta = state.getMeta();
        const meta = allMeta[`${this.config.id}.${nodeId}`] || {};
        const availableEvents = this.getAvailableEvents(state);

        const stateNode = state.machine.states[nodeId];

        // Map to UI-friendly structure
        return {
            currentStateId: nodeId,
            node: {
                label: meta.label || nodeId,
                description: stateNode?.description || "",
                options: availableEvents.map(ev => {
                    const transitions = stateNode.on[ev];
                    const transObj = Array.isArray(transitions) ? transitions[0] : transitions;
                    return {
                        label: transObj?.meta?.label || ev,
                        event: ev
                    };
                }),
                next: availableEvents.length === 1 ? availableEvents[0] : null
            },
            data: state.context,
            history: this.history
        };
    }
}

export { SimulationEngine };
