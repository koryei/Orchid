import { afterEach, describe, expect, test } from "bun:test";
import { HealthIdClient } from "../src/client";
import { json, startMock, type MockHandle, type ReplyFn } from "./mock-server";

let handle: MockHandle | null = null;

function serve(reply: ReplyFn): MockHandle {
  const mock = startMock(reply);
  handle = mock;
  return mock;
}

function tokenSource(counter: { n: number }, delayMs = 0): () => Promise<string> {
  return async () => {
    counter.n += 1;
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    return `token-${counter.n}`;
  };
}

afterEach(() => {
  handle?.stop();
  handle = null;
});

describe("single-flight OAuth token refresh", () => {
  test("concurrent requests share exactly one token fetch", async () => {
    const mock = serve(() => json({ ok: true }));
    const counter = { n: 0 };
    const client = new HealthIdClient({ baseUrl: mock.baseUrl, getToken: tokenSource(counter, 5) });
    const results = await Promise.all([client.getCert(), client.getCert(), client.getCert(), client.getCert()]);
    expect(results).toHaveLength(4);
    expect(counter.n).toBe(1);
    expect(mock.calls.every((call) => call.headers.get("X-Token") === "token-1")).toBe(true);
  });

  test("the token is cached for later requests", async () => {
    const mock = serve(() => json({ ok: true }));
    const counter = { n: 0 };
    const client = new HealthIdClient({ baseUrl: mock.baseUrl, getToken: tokenSource(counter) });
    await client.getCert();
    await client.getCert();
    expect(counter.n).toBe(1);
    expect(mock.calls).toHaveLength(2);
  });

  test("a 401 invalidates the cached token and refreshes once", async () => {
    let served = 0;
    const mock = serve(() => {
      served += 1;
      return served === 1 ? json({ message: "expired" }, 401) : json({ name: "Asha" });
    });
    const counter = { n: 0 };
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      getToken: tokenSource(counter),
    });
    const account = await client.getAccount();
    expect(account.name).toBe("Asha");
    expect(counter.n).toBe(2);
    expect(mock.calls[1]?.headers.get("X-Token")).toBe("token-2");
  });

  test("concurrent 401s trigger a single shared refresh", async () => {
    const mock = serve((call) => (call.headers.get("X-Token") === "token-1" ? json({}, 401) : json({ ok: true })));
    const counter = { n: 0 };
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      getToken: tokenSource(counter, 2),
    });
    await Promise.all([client.getCert(), client.getCert(), client.getCert()]);
    expect(counter.n).toBe(2);
  });

  test("a stale 401 does not evict a token refreshed by another request", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let served = 0;
    const mock = serve(async () => {
      served += 1;
      if (served === 1) {
        await gate;
        return json({}, 401);
      }
      return served === 2 ? json({}, 401) : json({ ok: true });
    });
    const counter = { n: 0 };
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      getToken: tokenSource(counter),
    });
    const slow = client.getCert();
    const fast = client.getCert();
    await fast;
    release();
    await slow;
    expect(counter.n).toBe(2);
  });

  test("a failing token source rejects and is not cached", async () => {
    const mock = serve(() => json("recovered-cert"));
    let attempts = 0;
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint down");
        }
        return "recovered";
      },
    });
    await expect(client.getCert()).rejects.toThrow("token endpoint down");
    await expect(client.getCert()).resolves.toBe("recovered-cert");
    expect(attempts).toBe(2);
    expect(mock.calls[0]?.headers.get("X-Token")).toBe("recovered");
  });

  test("an explicit per-call token bypasses the token source", async () => {
    const mock = serve(() => json({ ok: true }));
    const counter = { n: 0 };
    const client = new HealthIdClient({ baseUrl: mock.baseUrl, getToken: tokenSource(counter) });
    await client.getCert({ token: "explicit" });
    expect(counter.n).toBe(0);
    expect(mock.calls[0]?.headers.get("X-Token")).toBe("explicit");
  });

  test("no token source means no X-Token header", async () => {
    const mock = serve(() => json({ ok: true }));
    const client = new HealthIdClient({ baseUrl: mock.baseUrl });
    await client.getCert();
    expect(mock.calls[0]?.headers.get("X-Token")).toBeNull();
  });
});
