import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { REDACTED, TokenGate } from "../src/security";
import { SERVICE_PARAMS, TAG_CONTRACT, TAG_PARAMS } from "./fixtures";
import { jsonResponse, startMock, type MockHandle } from "./chaos-mock";

const handles: MockHandle[] = [];

afterEach(async () => {
  for (const handle of handles.splice(0)) {
    await handle.stop();
  }
});

function serve(handler: Parameters<typeof startMock>[0]): MockHandle {
  const handle = startMock(handler);
  handles.push(handle);
  return handle;
}

/** A token source that counts refreshes and yields a fresh token each time. */
function countingSource(): { source: () => Promise<string>; refreshes: () => number } {
  let refreshes = 0;
  return {
    refreshes: () => refreshes,
    source: async () => {
      refreshes += 1;
      await Promise.resolve();
      return `token-${refreshes}`;
    },
  };
}

describe("oauth: concurrent single-flight refresh", () => {
  test("a burst of parallel requests performs exactly one refresh", async () => {
    const mock = serve(() => jsonResponse(TAG_CONTRACT));
    const counter = countingSource();
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: counter.source });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.tagGet(TAG_PARAMS)));
    expect(results).toHaveLength(12);
    expect(counter.refreshes()).toBe(1);
    expect(mock.requests).toBe(12);
  });

  test("parallel requests across different endpoints share one refresh", async () => {
    const mock = serve(() => jsonResponse(TAG_CONTRACT));
    const counter = countingSource();
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: counter.source });
    await Promise.all([
      client.tagGet(TAG_PARAMS),
      client.tagGetEntityState(TAG_PARAMS),
      client.tagListByService(SERVICE_PARAMS),
      client.tagCreateOrUpdate(TAG_PARAMS, { properties: { displayName: "x" } }),
    ]);
    expect(counter.refreshes()).toBe(1);
  });

  test("a 401 invalidates the token so the next request refreshes it", async () => {
    const seen: string[] = [];
    const mock = serve((request, state) => {
      seen.push(request.headers.get("Authorization") ?? "");
      return state.requests === 1 ? jsonResponse({ code: "Unauthorized" }, 401) : jsonResponse(TAG_CONTRACT);
    });
    const counter = countingSource();
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: counter.source, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("HTTP 401");
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(counter.refreshes()).toBe(2);
  });

  test("a 401 burst does not stampede the token source", async () => {
    const mock = serve((_request, state) =>
      state.requests <= 3 ? jsonResponse({ code: "Unauthorized" }, 401) : jsonResponse(TAG_CONTRACT)
    );
    const counter = countingSource();
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: counter.source, maxRetries: 0 });
    const settled = await Promise.allSettled(Array.from({ length: 3 }, () => client.tagGet(TAG_PARAMS)));
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    const recovered = await Promise.all(Array.from({ length: 4 }, () => client.tagGet(TAG_PARAMS)));
    expect(recovered).toHaveLength(4);
    expect(counter.refreshes()).toBe(2);
  });

  test("TokenGate collapses concurrent callers and refreshes after invalidate", async () => {
    const counter = countingSource();
    const gate = new TokenGate(counter.source);
    const tokens = await Promise.all([gate.current(), gate.current(), gate.current()]);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
    expect(gate.refreshes).toBe(1);
    gate.invalidate();
    expect(await gate.current()).toBe("token-2");
    expect(gate.refreshes).toBe(2);
  });

  test("TokenGate never resurrects a token invalidated mid-refresh", async () => {
    let release: (token: string) => void = () => undefined;
    const pending = new Promise<string>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const gate = new TokenGate(() => {
      calls += 1;
      return calls === 1 ? pending : Promise.resolve("fresh-token");
    });
    const stale = gate.current();
    gate.invalidate();
    release("stale-token");
    expect(await stale).toBe("stale-token");
    expect(await gate.current()).toBe("fresh-token");
    expect(await gate.current()).toBe("fresh-token");
    expect(calls).toBe(2);
    expect(gate.refreshes).toBe(2);
  });
});

describe("oauth: token leakage", () => {
  const SECRET = "oauth-secret-token-value";

  test("a token echoed by the server never reaches the error message or body", async () => {
    const mock = serve(() => jsonResponse({ code: "Unauthorized", message: `bad token ${SECRET}` }, 403));
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(JSON.stringify(error.body).includes(SECRET)).toBe(false);
      expect(JSON.stringify(error.body).includes(REDACTED)).toBe(true);
    }
  });

  test("a token is never sent as a query parameter", async () => {
    const mock = serve((request) => {
      expect(request.url.includes(SECRET)).toBe(false);
      return jsonResponse(TAG_CONTRACT);
    });
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: SECRET });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
  });
});

describe("oauth: token resolution edge cases", () => {
  test("a token source rejection is surfaced and retried", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = () => Promise.resolve(jsonResponse(TAG_CONTRACT));
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 1,
      baseDelayMs: 1,
      accessToken: () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "token-after-retry";
      },
    });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(calls).toBe(2);
  });

  test("no token means no Authorization header", async () => {
    let authorization: string | null = "unset";
    const fetchImpl: FetchLike = (_input, init) => {
      authorization = new Headers(init?.headers).get("Authorization");
      return Promise.resolve(jsonResponse(TAG_CONTRACT));
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.tagGet(TAG_PARAMS);
    expect(authorization).toBeNull();
  });

  test("a static token is reused without any refresh", async () => {
    const mock = serve(() => jsonResponse(TAG_CONTRACT));
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: "static-token" });
    await client.tagGet(TAG_PARAMS);
    await client.tagGet(TAG_PARAMS);
    expect(mock.requests).toBe(2);
  });
});
