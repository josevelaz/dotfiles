import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";
import "../app.css";
import { App } from "./App.ts";

const container = document.getElementById("app");

if (container !== null) {
  Layer.launch(BrowserHost.mount(App, {}, container)).pipe(Effect.runFork);
}
