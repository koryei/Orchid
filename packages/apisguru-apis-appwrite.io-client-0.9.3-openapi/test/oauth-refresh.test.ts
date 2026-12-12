import { describe, expect, test } from "bun:test";
import { AppwriteClient } from "../src/client";
import { callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  headers: Headers;
}

function recordingFetch(
  responder: (call: RecordedCall, index: number) => Response | Promise<Response> = () =>
    new Response(JSON.stringify({ ok: true }), { status: 200 })
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = { url: String(input), headers: new Headers(init?.headers) };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

const tick = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("OAuth token refresh races", () => {
  test("concurrent requests share one in-flight refresh (single-flight)", async () => {
    const gate = deferred<string>();
    let refreshCount = 0;
    const { fetch, calls } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      getJwt: () => {
        refreshCount += 1;
        return gate.promise;
      },
    });
    const pending = Promise.all([client.accountGet(), client.accountGetPrefs(), client.localeGet()]);
    await tick();
    expect(refreshCount).toBe(1);
    gate.resolve("jwt-shared");
    await pending;
    expect(refreshCount).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("X-Appwrite-JWT")).toBe("jwt-shared");
    }
  });

  test("a refresh failure rejects every waiter and is not cached", async () => {
    let attempt = 0;
    const { fetch } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      getJwt: () => {
        attempt += 1;
        return attempt === 1 ? Promise.reject(new Error("refresh exploded")) : Promise.resolve("jwt-ok");
      },
    });
    const first = client.accountGet();
    const second = client.accountGetPrefs();
    const results = await Promise.all([first.catch((e: unknown) => e), second.catch((e: unknown) => e)]);
    for (const result of results) {
      expect(result).toBeInstanceOf(Error);
      expect((result as Error).message).toBe("refresh exploded");
    }
    expect(attempt).toBe(1);
    await expect(client.localeGet()).resolves.toBeDefined();
    expect(attempt).toBe(2);
  });

  test("a later request refreshes again once the first refresh settled", async () => {
    let counter = 0;
    const { fetch, calls } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      getJwt: async () => {
        counter += 1;
        await tick(1);
        return `jwt-${counter}`;
      },
    });
    await client.accountGet();
    await client.accountGet();
    expect(calls[0]?.headers.get("X-Appwrite-JWT")).toBe("jwt-1");
    expect(calls[1]?.headers.get("X-Appwrite-JWT")).toBe("jwt-2");
  });

  test("a synchronous supplier is still deduplicated across a burst", async () => {
    let counter = 0;
    const { fetch } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      getJwt: () => {
        counter += 1;
        return "jwt-sync";
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.accountGet()));
    expect(counter).toBe(1);
  });

  test("a static jwt never calls the supplier", async () => {
    let counter = 0;
    const { fetch, calls } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      jwt: "static-jwt",
      maxRetries: 0,
      getJwt: () => {
        counter += 1;
        return "dynamic";
      },
    });
    await client.accountGet();
    expect(counter).toBe(0);
    expect(calls[0]?.headers.get("X-Appwrite-JWT")).toBe("static-jwt");
  });

  test("a supplier returning undefined sends no JWT header", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new AppwriteClient({ fetch, maxRetries: 0, getJwt: () => undefined });
    await client.accountGet();
    expect(calls[0]?.headers.has("X-Appwrite-JWT")).toBe(false);
  });

  test("a refresh that resolves to a CRLF token is refused", async () => {
    const { fetch } = recordingFetch();
    const client = new AppwriteClient({ fetch, maxRetries: 0, getJwt: () => "bad\r\nX-Injected: 1" });
    await expect(client.accountGet()).rejects.toThrow("CR or LF");
  });

  test("a retried request reuses the cached token without a second refresh", async () => {
    let refreshes = 0;
    let attempts = 0;
    const impl = (async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ message: "unavailable" }), { status: 503 });
      }
      return new Response(JSON.stringify({ sum: 0, teams: [] }), { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const client = new AppwriteClient({
      fetch: impl,
      maxRetries: 1,
      baseDelayMs: 1,
      getJwt: () => {
        refreshes += 1;
        return "jwt-retry";
      },
    });
    const teams = await client.teamsList();
    expect(teams.sum).toBe(0);
    expect(attempts).toBe(2);
    expect(refreshes).toBe(1);
  });

  test("the token resolved before a retry is not re-fetched after a 429", async () => {
    let refreshes = 0;
    let attempts = 0;
    const impl = (async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ message: "limited" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return new Response(JSON.stringify({ jwt: "issued" }), { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const client = new AppwriteClient({
      fetch: impl,
      maxRetries: 1,
      getJwt: () => {
        refreshes += 1;
        return "jwt-429";
      },
    });
    const jwt = await client.accountCreateJWT();
    expect(jwt.jwt).toBe("issued");
    expect(refreshes).toBe(1);
  });

  test("a burst through the MCP layer performs exactly one refresh", async () => {
    let refreshes = 0;
    const gate = deferred<string>();
    const { fetch, calls } = recordingFetch();
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      getJwt: () => {
        refreshes += 1;
        return gate.promise;
      },
    });
    const pending = Promise.all([
      callMcpTool("account_get", {}, client),
      callMcpTool("locale_get", {}, client),
      callMcpTool("teams_list", {}, client),
    ]);
    await tick();
    gate.resolve("jwt-mcp");
    await pending;
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("X-Appwrite-JWT") === "jwt-mcp")).toBe(true);
  });
});
