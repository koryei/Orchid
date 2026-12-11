import { afterEach, describe, expect, test } from "bun:test";
import { IvsClient, type TokenProvider } from "../src/client";
import { jsonResponse, requestAt, startMockServer, waitFor, type MockServer } from "./mock-server";

const CHANNEL_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

interface CountingProvider extends TokenProvider {
  readonly refreshes: () => number;
  readonly issued: () => string[];
}

/** Provider whose refresh resolves after `delayMs`, mimicking a token endpoint. */
function countingProvider(delayMs = 10, expireEvery = 1): CountingProvider {
  let token: string | undefined;
  let counter = 0;
  const issued: string[] = [];
  let sinceRefresh = 0;
  return {
    current: () => {
      sinceRefresh += 1;
      if (token !== undefined && sinceRefresh > expireEvery) {
        return undefined;
      }
      return token;
    },
    refresh: async () => {
      counter += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      token = `token-${counter}`;
      issued.push(token);
      sinceRefresh = 0;
      return token;
    },
    invalidate: () => {
      token = undefined;
    },
    refreshes: () => counter,
    issued: () => issued,
  };
}

describe("OAuth token refresh races", () => {
  test("concurrent cold-start requests share a single refresh", async () => {
    const mock = startMockServer(() => jsonResponse({ channel: { arn: CHANNEL_ARN } }));
    server = mock;
    const auth = countingProvider(15);
    const client = new IvsClient({ baseUrl: mock.origin, auth, maxRetries: 1 });

    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.getChannel({ arn: CHANNEL_ARN }))
    );

    expect(results).toHaveLength(8);
    expect(auth.refreshes()).toBe(1);
    for (let i = 0; i < 8; i += 1) {
      expect(requestAt(mock.requests, i).headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a second wave refreshes again only once the token is gone", async () => {
    const mock = startMockServer(() => jsonResponse({}));
    server = mock;
    const auth = countingProvider(5, 100);
    const client = new IvsClient({ baseUrl: mock.origin, auth });

    await client.listStreams({});
    await client.listStreams({});
    expect(auth.refreshes()).toBe(1);

    await Promise.all([client.listStreams({}), client.listStreams({})]);
    expect(auth.refreshes()).toBe(1);
  });

  test("a 401 invalidates the token and retries with a fresh one exactly once", async () => {
    const mock = startMockServer((request, index) =>
      index === 0 && request.headers.get("Authorization") === "Bearer token-1"
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ channel: { arn: CHANNEL_ARN } })
    );
    server = mock;
    const auth = countingProvider(5);
    const client = new IvsClient({ baseUrl: mock.origin, auth, maxRetries: 2 });

    const res = await client.getChannel({ arn: CHANNEL_ARN });

    expect(res.channel?.arn).toBe(CHANNEL_ARN);
    expect(auth.refreshes()).toBe(2);
    expect(requestAt(mock.requests, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("concurrent 401s still collapse into one refresh", async () => {
    const mock = startMockServer((request) =>
      request.headers.get("Authorization") === "Bearer token-1"
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ streams: [] })
    );
    server = mock;
    const auth = countingProvider(10);
    const client = new IvsClient({ baseUrl: mock.origin, auth, maxRetries: 2 });

    await Promise.all([
      client.listStreams({}),
      client.listStreams({}),
      client.listStreams({}),
      client.listStreams({}),
    ]);

    expect(auth.issued()).toEqual(["token-1", "token-2"]);
  });

  test("a failing refresh rejects every waiter and the next call retries", async () => {
    const mock = startMockServer(() => jsonResponse({}));
    server = mock;
    let failures = 1;
    let refreshes = 0;
    const auth: TokenProvider = {
      current: () => undefined,
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (failures > 0) {
          failures -= 1;
          throw new Error("token endpoint unavailable");
        }
        return "token-ok";
      },
    };
    const client = new IvsClient({ baseUrl: mock.origin, auth, maxRetries: 0 });

    const settled = await Promise.allSettled([client.listStreams({}), client.listStreams({})]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);

    await client.listStreams({});
    expect(refreshes).toBe(2);
    expect(requestAt(mock.requests, 0).headers.get("Authorization")).toBe("Bearer token-ok");
  });

  test("no Authorization header is sent without a provider", async () => {
    const mock = startMockServer(() => jsonResponse({}));
    server = mock;

    await new IvsClient({ baseUrl: mock.origin }).listStreams({});

    expect(requestAt(mock.requests, 0).headers.get("Authorization")).toBeNull();
  });

  test("a slow refresh keeps the request pending rather than sending an empty token", async () => {
    const mock = startMockServer(() => jsonResponse({}));
    server = mock;
    const auth = countingProvider(20);
    const client = new IvsClient({ baseUrl: mock.origin, auth });

    const pending = client.listStreams({});
    await waitFor(() => mock.requests.length === 0);
    await pending;

    expect(mock.requests).toHaveLength(1);
    expect(requestAt(mock.requests, 0).headers.get("Authorization")).toBe("Bearer token-1");
  });
});
