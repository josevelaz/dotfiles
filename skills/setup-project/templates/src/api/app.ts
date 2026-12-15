import { Effect } from "effect";
import { Hono } from "hono";
import { z } from "zod";

const EchoInput = z.object({
  message: z.string().min(1),
});

const normalizeMessage = (message: string): Effect.Effect<string> =>
  Effect.succeed(message.trim());

export const createApp = () => {
  const app = new Hono();

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.post("/api/echo", async (c) => {
    const raw: unknown = await c.req.json();
    const parsed = EchoInput.safeParse(raw);

    if (!parsed.success) {
      return c.json({ error: "invalid_input" }, 400);
    }

    const message = await Effect.runPromise(
      normalizeMessage(parsed.data.message),
    );

    return c.json({ message });
  });

  return app;
};
