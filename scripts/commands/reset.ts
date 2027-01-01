import { configPath, ura, write } from "../core/index.ts";

write(configPath, "{}\n");
ura.log("config reset — next `npm start` will ask for setup");
