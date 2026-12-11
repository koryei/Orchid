import { describe, expect, test } from "bun:test";
import { FinSpaceApiError, FinSpaceClient } from "../src/client";

interface RecordedCall {
  url: string;
  headers: Headers;
}

interface MockServer {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function server(behavior: (call: RecordedCall, index: number) => Response): MockServer {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = { url, headers: new Headers(init?.headers) };
    calls.push(call);
    return behavior(call, calls.length - 1);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent 401s performs exactly one refresh", async () => {
    let refreshes = 0;
    let generation = 0;
    const { fetch, calls } = server(() =>
      generation === 0 ? json({ message: "expired" }, 401) : json({ environments: [] })
    );
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 1,
      headers: { Authorization: "Bearer stale-token-value" },
      refreshCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        generation = 1;
        return { Authorization: "Bearer fresh-token-value" };
      },
    });

    const results = await Promise.all([
      client.listEnvironments(),
      client.listEnvironments(),
      client.listEnvironments(),
      client.listEnvironments(),
      client.listEnvironments(),
    ]);

    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    const retried = calls.filter(
      (c) => c.headers.get("Authorization") === "Bearer fresh-token-value"
    );
    expect(retried).toHaveLength(5);
  });

  test("the single-flight lock is released so a later wave refreshes again", async () => {
    let refreshes = 0;
    let generation = 0;
    const { fetch } = server(() =>
      generation === 0 ? json({ message: "expired" }, 401) : json({ environments: [] })
    );
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 1,
      refreshCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        generation = 1;
        return { Authorization: `Bearer token-${refreshes}` };
      },
    });

    await client.listEnvironments();
    expect(refreshes).toBe(1);

    generation = 0;
    await client.listEnvironments();
    expect(refreshes).toBe(2);
  });

  test("403 triggers the refresh path and the retried call carries the new header", async () => {
    let refreshes = 0;
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      return attempt === 1 ? json({ message: "denied" }, 403) : json({ environments: [] });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 2,
      refreshCredentials: async () => {
        refreshes += 1;
        return { Authorization: "Bearer refreshed" };
      },
    });

    const res = await client.listKxEnvironments();

    expect(res.environments).toEqual([]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer refreshed");
  });

  test("a second auth rejection after a refresh is not refreshed twice", async () => {
    let refreshes = 0;
    const { fetch, calls } = server(() => json({ message: "still denied" }, 403));
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 2,
      refreshCredentials: async () => {
        refreshes += 1;
        return { Authorization: "Bearer refreshed" };
      },
    });

    await expect(client.listKxEnvironments()).rejects.toBeInstanceOf(FinSpaceApiError);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("a refresher returning undefined keeps the existing headers", async () => {
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      return attempt === 1 ? json({}, 401) : json({ environments: [] });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 1,
      headers: { Authorization: "Bearer unchanged" },
      refreshCredentials: async () => undefined as unknown as Record<string, string>,
    });

    await client.listEnvironments();

    expect(calls).toHaveLength(2);
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer unchanged");
  });

  test("refreshed headers merge with the ones already configured", async () => {
    let attempt = 0;
    const { fetch, calls } = server(() => {
      attempt += 1;
      return attempt === 1 ? json({}, 401) : json({ environments: [] });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 1,
      headers: { Authorization: "Bearer stale", "X-Amz-Security-Token": "session" },
      refreshCredentials: async () => ({ Authorization: "Bearer fresh" }),
    });

    await client.listEnvironments();

    const last = callAt(calls, 1);
    expect(last.headers.get("Authorization")).toBe("Bearer fresh");
    expect(last.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(last.headers.get("Accept")).toBe("application/json");
  });

  test("a rejected refresh surfaces an error without leaking the token", async () => {
    const { fetch } = server(() => json({ message: "denied" }, 401));
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer leaked-token-value" },
      refreshCredentials: async () => {
        throw new Error("refresh failed for Bearer leaked-token-value");
      },
    });

    let caught: unknown;
    try {
      await client.listEnvironments();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain("leaked-token-value");
  });

  test("a rejected refresh does not wedge the lock for later calls", async () => {
    let refreshes = 0;
    const { fetch } = server(() => json({}, 401));
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async () => {
        refreshes += 1;
        throw new Error("idp unavailable");
      },
    });

    await expect(client.listEnvironments()).rejects.toThrow();
    await expect(client.listEnvironments()).rejects.toThrow();

    expect(refreshes).toBe(2);
  });

  test("a 401 without a refresher is not retried", async () => {
    const { fetch, calls } = server(() => json({ message: "expired" }, 401));
    const client = new FinSpaceClient({ fetch, maxRetries: 3 });

    await expect(client.listEnvironments()).rejects.toBeInstanceOf(FinSpaceApiError);
    expect(calls).toHaveLength(1);
  });

  test("a 429 followed by a 401 on the same request retries then refreshes once", async () => {
    let call = 0;
    let refreshes = 0;
    const { fetch, calls } = server(() => {
      call += 1;
      if (call === 1) {
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (call === 2) {
        return json({ message: "expired" }, 401);
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 3,
      refreshCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return { Authorization: "Bearer fresh" };
      },
    });

    const res = await client.listEnvironments();

    expect(res.environments).toEqual([]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(callAt(calls, 2).headers.get("Authorization")).toBe("Bearer fresh");
  });
});
