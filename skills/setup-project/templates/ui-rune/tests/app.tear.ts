import { strict as assert } from "node:assert";
import { cloudflare } from "@anomaly/tear-cloudflare";
import { choice, expect, host, test } from "@anomaly/tear/mbt";
import worker, { type RuntimeEnv } from "../src/worker.ts";

const edge = cloudflare({
  wrangler: new URL("./worker.toml", import.meta.url),
});

interface Session {
  readonly request: (
    path: string,
    body?: Readonly<Record<string, string>>,
  ) => Promise<Response>;
  lastStatus: number;
}

const buildInit = (body?: Readonly<Record<string, string>>): RequestInit =>
  body === undefined
    ? { method: "GET" }
    : {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      };

const stubEnv: RuntimeEnv = {
  ASSETS: {
    fetch: () => Promise.resolve(new Response("not found", { status: 404 })),
  },
};

const app = host({
  open(): Session {
    assert.ok(edge.adapter.wrangler.main.endsWith("src/worker.ts"));

    return {
      lastStatus: 0,
      request: (path, body) =>
        Promise.resolve(
          worker.fetch(
            new Request(`https://app.test${path}`, buildInit(body)),
            stubEnv,
          ),
        ),
    };
  },
  async act(session: Session, action: string) {
    if (action === "health") {
      const response = await session.request("/api/health");
      session.lastStatus = response.status;
      assert.deepEqual(await response.json(), { ok: true });

      return;
    }

    const response = await session.request("/api/echo", {
      message: "  hello  ",
    });

    session.lastStatus = response.status;
    assert.deepEqual(await response.json(), { message: "hello" });
  },
  observe: (session: Session) => session.lastStatus,
  close() {},
});

export default test<string, boolean, { app: typeof app }>({
  id: "api",
  maxSteps: 4,
  hosts: { app },
  state: () => false,
  choices: () => [choice("health"), choice("echo")],
  act(world, action) {
    world.state = true;
    world.hosts.app.send(action);
  },
  check(world) {
    if (world.state) {
      expect(world.snapshots.app, "route returned HTTP 200").toEqual(200);
    }
  },
});
