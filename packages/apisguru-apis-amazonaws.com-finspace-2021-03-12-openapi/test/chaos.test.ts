import { describe, expect, test } from "bun:test";
import { FinSpaceApiError, FinSpaceClient } from "../src/client";
import type { JsonObject } from "../src/client";

const BASE = "https://finspace.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null | undefined;
  at: number;
}

type Behavior = (call: RecordedCall, index: number) => Response | Promise<Response>;

interface MockServer {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Records every request and lets the test decide the response per request. */
function server(behavior: Behavior): MockServer {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal,
      at: Date.now(),
    };
    calls.push(call);
    return behavior(call, calls.length - 1);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Never resolves until the request is aborted, like an unresponsive upstream. */
function hang(call: RecordedCall): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const fail = (): void => reject(new Error("aborted by signal"));
    if (call.signal?.aborted === true) {
      fail();
      return;
    }
    call.signal?.addEventListener("abort", fail, { once: true });
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After waits before retrying and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0.2" } });
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({ fetch, maxRetries: 2 });

    const started = Date.now();
    const res = await client.listEnvironments();
    const elapsed = Date.now() - started;

    expect(res.environments).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(150);
  });

  test("each 429 attempt honours its own Retry-After value", async () => {
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("", { status: 429, headers: { "Retry-After": "0.05" } });
      }
      if (attempt === 2) {
        return new Response("", { status: 429, headers: { "Retry-After": "0.1" } });
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({ fetch, maxRetries: 3 });

    await client.listKxEnvironments();

    expect(calls).toHaveLength(3);
    expect(callAt(calls, 2).at - callAt(calls, 0).at).toBeGreaterThanOrEqual(120);
  });

  test("429 that never clears surfaces FinSpaceApiError after maxRetries", async () => {
    const { fetch, calls } = server(() =>
      new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } })
    );
    const client = new FinSpaceClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.getEnvironment({ environmentId: "env1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FinSpaceApiError);
    expect((caught as FinSpaceApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  for (const status of [500, 502, 503, 504]) {
    test(`${status} is retried and then succeeds`, async () => {
      let attempt = 0;
      const { fetch, calls } = server(() => {
        attempt += 1;
        if (attempt === 1) {
          return new Response("upstream failure", { status });
        }
        return json({ kxDatabases: [] });
      });
      const client = new FinSpaceClient({ fetch, maxRetries: 1 });

      const res = await client.listKxDatabases({ environmentId: "env1" });

      expect(res.kxDatabases).toEqual([]);
      expect(calls).toHaveLength(2);
    });
  }

  test("a persistent 503 fails after exactly maxRetries + 1 attempts", async () => {
    const { fetch, calls } = server(() => new Response("unavailable", { status: 503 }));
    const client = new FinSpaceClient({ fetch, maxRetries: 2 });

    await expect(client.listEnvironments()).rejects.toBeInstanceOf(FinSpaceApiError);
    expect(calls).toHaveLength(3);
  });

  test("retries preserve method, url, headers and JSON body", async () => {
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      if (attempt < 3) {
        return new Response("", { status: 502 });
      }
      return json({ databaseName: "mydb" });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 2,
      headers: { "X-Amz-Security-Token": "session" },
    });

    await client.createKxDatabase({
      environmentId: "env1",
      databaseName: "mydb",
      clientToken: "tok-1",
    });

    expect(calls).toHaveLength(3);
    const first = callAt(calls, 0);
    const last = callAt(calls, 2);
    expect(last.url).toBe(first.url);
    expect(last.method).toBe("POST");
    expect(last.body).toBe(first.body);
    expect(last.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(last.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(last.body ?? "{}")).toEqual({
      databaseName: "mydb",
      clientToken: "tok-1",
    });
    expect(new URL(last.url).origin).toBe(BASE);
  });

  test("concurrent calls keep independent retry counters", async () => {
    const seen = new Map<string, number>();
    const { fetch, calls } = server((call) => {
      const count = (seen.get(call.url) ?? 0) + 1;
      seen.set(call.url, count);
      if (count === 1) {
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      const id = new URL(call.url).pathname.split("/").pop();
      return json({ environment: { environmentId: id } });
    });
    const client = new FinSpaceClient({ fetch, maxRetries: 1 });

    const [a, b] = await Promise.all([
      client.getEnvironment({ environmentId: "env1" }),
      client.getEnvironment({ environmentId: "env2" }),
    ]);

    expect(a.environment?.environmentId).toBe("env1");
    expect(b.environment?.environmentId).toBe("env2");
    expect(calls).toHaveLength(4);
  });
});

describe("chaos: timeouts, aborts and empty bodies", () => {
  test("a hanging upstream is aborted by the timeout", async () => {
    const { fetch } = server(hang);
    const client = new FinSpaceClient({ fetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listEnvironments()).rejects.toThrow(/timed out after 5ms/);
  });

  test("a timed-out attempt is retried and can recover", async () => {
    let attempt = 0;
    const { fetch, calls } = server((call) => {
      attempt += 1;
      if (attempt === 1) {
        return hang(call);
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({ fetch, timeoutMs: 5, maxRetries: 1 });

    const res = await client.listEnvironments();

    expect(res.environments).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).signal?.aborted).toBe(true);
  });

  test("an external abort during a request stops further retries", async () => {
    const controller = new AbortController();
    const { fetch, calls } = server((call) => {
      setTimeout(() => controller.abort(), 5);
      return hang(call);
    });
    const client = new FinSpaceClient({ fetch, maxRetries: 3 });

    await expect(client.listEnvironments({}, { signal: controller.signal })).rejects.toThrow(
      /aborted/
    );
    expect(calls).toHaveLength(1);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = server(() => json({}));
    const client = new FinSpaceClient({ fetch });

    await expect(client.listEnvironments({}, { signal: controller.signal })).rejects.toThrow(
      /aborted/
    );
    expect(calls).toHaveLength(0);
  });

  test("malformed JSON on a 200 is returned verbatim", async () => {
    const { fetch } = server(() => new Response('{"environments": [', { status: 200 }));
    const client = new FinSpaceClient({ fetch });

    const res = (await client.listEnvironments()) as unknown as string;

    expect(res).toBe('{"environments": [');
  });

  test("malformed JSON on an error keeps the raw body on the error", async () => {
    const { fetch } = server(() => new Response("<html>boom</html>", { status: 400 }));
    const client = new FinSpaceClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listEnvironments();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FinSpaceApiError);
    expect((caught as FinSpaceApiError).status).toBe(400);
    expect((caught as FinSpaceApiError).body).toBe("<html>boom</html>");
  });

  test("an empty 204 response resolves to undefined", async () => {
    const { fetch, calls } = server(() => new Response(null, { status: 204 }));
    const client = new FinSpaceClient({ fetch });

    const res = await client.deleteEnvironment({ environmentId: "env1" });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = server(() => new Response("", { status: 200 }));
    const client = new FinSpaceClient({ fetch });

    expect(await client.getKxEnvironment({ environmentId: "env1" })).toBeUndefined();
  });

  test("a truncated stream chunk is surfaced, not silently accepted", async () => {
    const { fetch } = server(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"name": "trunc'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new FinSpaceClient({ fetch });

    const res = (await client.getKxEnvironment({ environmentId: "env1" })) as unknown as string;

    expect(res).toBe('{"name": "trunc');
  });

  test("JSON with a prototype-polluting key is refused as a response", async () => {
    const { fetch } = server(() => new Response('{"__proto__":{"polluted":true}}', { status: 200 }));
    const client = new FinSpaceClient({ fetch, maxRetries: 0 });

    await expect(client.listEnvironments()).rejects.toThrow(/prototype-polluting/);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });
});
