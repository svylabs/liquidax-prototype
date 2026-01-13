import { task } from "hardhat/config";
import * as fs from "fs";
import * as path from "path";

task("scenario:init", "Initializes a new scenario JSON file")
    .addParam("name", "The name of the scenario")
    .setAction(async (taskArgs) => {
        const { name } = taskArgs;
        const filename = `scenario-${name}.json`;
        const dirPath = path.join(process.cwd(), "scenarios");
        const filePath = path.join(dirPath, filename);

        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }

        if (fs.existsSync(filePath)) {
            console.error(`[ERROR] Scenario file ${filename} already exists in scenarios/.`);
            return;
        }

        const scenario = {
            name,
            actors: [],
            parameters: {},
            sequence: []
        };

        fs.writeFileSync(filePath, JSON.stringify(scenario, null, 2));
        console.log(`[SUCCESS] Initialized scenario file: scenarios/${filename}`);
    });
