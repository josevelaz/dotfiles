import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";

export const Website = Cloudflare.Website.EffectUI("Website", {
  main: "./src/worker.ts",
  assets: {
    runWorkerFirst: ["/api/*"],
  },
});

export type WorkerEnv = Cloudflare.InferEnv<typeof Website>;

export default Alchemy.Stack(
  "<StackName>",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const website = yield* Website;

    return {
      url: website.url,
    };
  }),
);
