import type { WorkerEnv } from "../alchemy.run.ts";
import { createApp } from "./api/app.ts";

export interface RuntimeEnv {
  readonly ASSETS: Pick<WorkerEnv["ASSETS"], "fetch">;
}

const app = createApp();

export default {
  fetch: (request: Request, env: RuntimeEnv, ctx?: ExecutionContext) => {
    const pathname = new URL(request.url).pathname;

    if (pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};
