import { task } from "hardhat/config";
import * as path from "path";
import { loadScenario, saveScenario, parseArgs, captureActorSnapshot } from "../scripts/actors/actor-utils";

task("actor", "Runs an actor action")
    .addPositionalParam("actor", "The actor name (e.g., borrower)")
    .addPositionalParam("action", "The action name (e.g., open-vault)")
    .addOptionalVariadicPositionalParam("args", "Extra arguments for the action", [])
    .addOptionalParam("scenario", "Path to scenario JSON", "")
    .setAction(async (taskArgs) => {
        let { actor: actorName, action: actionName, args, scenario: scenarioPath } = taskArgs;

        // If scenario is not set via --scenario, try to find it in variadic args
        if (!scenarioPath) {
            const scenarioIdx = args.indexOf("scenario");
            if (scenarioIdx !== -1 && args[scenarioIdx + 1]) {
                scenarioPath = args[scenarioIdx + 1];
            }
        }

        // Ensure scenario is in args for actor-internal parsing
        const finalArgs = scenarioPath && !args.includes("scenario") ? [...args, "scenario", scenarioPath] : args;

        // Use process.cwd() to ensure we are looking in the project root
        const actorFilePath = path.join(process.cwd(), "scripts", "actors", `${actorName}`);

        let preState = {};
        try {
            const actorModule = await import(actorFilePath);
            const action = actorModule.actions[actionName];

            if (!action) {
                console.error(`[ERROR] Action ${actionName} not found for actor ${actorName}`);
                console.info(`Available actions: ${Object.keys(actorModule.actions).join(", ")}`);
                return;
            }

            console.log(`[INFO] Running ${actorName}:${actionName}...`);

            // Capture Pre-State
            if (scenarioPath) {
                const params = parseArgs(args);
                const targetActor = params.actor || (actorName !== "system" ? actorName : null);
                if (targetActor) {
                    preState = await captureActorSnapshot(scenarioPath, targetActor);
                }
            }

            const result = await action(finalArgs);

            // Record Success
            if (scenarioPath) {
                const params = parseArgs(args);
                const targetActor = params.actor || (actorName !== "system" ? actorName : null);
                const postState = targetActor ? await captureActorSnapshot(scenarioPath, targetActor) : {};

                // Merge action result into postState
                const finalPostState = { ...postState, ...(result || {}) };
                recordSequence(scenarioPath, actorName, actionName, args, "success", preState, finalPostState);
            }

            console.log(`[SUCCESS] Done!`);
        } catch (err: any) {
            console.error(`[ERROR] Failed to run actor ${actorName}: ${err.message}`);

            // Record Failure
            if (scenarioPath) {
                const params = parseArgs(args);
                const targetActor = params.actor || (actorName !== "system" ? actorName : null);
                const postState = targetActor ? await captureActorSnapshot(scenarioPath, targetActor) : {};

                recordSequence(scenarioPath, actorName, actionName, args, "failed", preState, postState, err.message);
            }
        }
    });

function recordSequence(
    scenarioPath: string,
    actorName: string,
    actionName: string,
    args: string[],
    status: string,
    preState: any,
    postState: any,
    error?: string
) {
    try {
        const scenario = loadScenario(scenarioPath);
        const params = parseArgs(args);

        scenario.sequence = scenario.sequence || [];
        scenario.sequence.push({
            timestamp: new Date().toISOString(),
            actor: actorName === "system" ? "system" : (params.actor || "Default"),
            action: actionName,
            parameters: params,
            status,
            preState,
            postState,
            ...(error && { error })
        } as any);

        saveScenario(scenarioPath, scenario);
        console.log(`[INFO] Action recorded in scenario sequence (${status}).`);
    } catch (err: any) {
        console.warn(`[WARNING] Failed to record sequence: ${err.message}`);
    }
}
