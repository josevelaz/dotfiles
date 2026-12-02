import { Effect } from "effect";

const program = Effect.log("ready");

Effect.runFork(program);
