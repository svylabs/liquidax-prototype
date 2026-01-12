import { task } from "hardhat/config";
import * as path from "path";

task("actor", "Runs an actor action")
    .addPositionalParam("actor", "The actor name (e.g., borrower)")
    .addPositionalParam("action", "The action name (e.g., open-vault)")
    .addOptionalVariadicPositionalParam("args", "Extra arguments for the action", [])
    .setAction(async (taskArgs) => {
        const { actor: actorName, action: actionName, args } = taskArgs;

        // Use process.cwd() to ensure we are looking in the project root
        const actorFilePath = path.join(process.cwd(), "scripts", "actors", `${actorName}`);

        try {
            const actorModule = await import(actorFilePath);
            const action = actorModule.actions[actionName];

            if (!action) {
                console.error(`[ERROR] Action ${actionName} not found for actor ${actorName}`);
                console.info(`Available actions: ${Object.keys(actorModule.actions).join(", ")}`);
                return;
            }

            console.log(`[INFO] Running ${actorName}:${actionName}...`);
            await action(args);
            console.log(`[SUCCESS] Done!`);
        } catch (err: any) {
            console.error(`[ERROR] Failed to run actor ${actorName}: ${err.message}`);
            // console.error(err);
        }
    });
