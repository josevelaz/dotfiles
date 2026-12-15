import type { WorkerEnv } from "../alchemy.run.ts";
import { createApp } from "./api/app.ts";

const app = createApp();

export default {
  fetch: (request: Request, env: WorkerEnv, ctx?: ExecutionContext) =>
    app.fetch(request, env, ctx),
};
