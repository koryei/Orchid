import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  url: string;
  authorization: string | null;
}

function recordingFetch(handler?: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      authorization: new Headers(init?.headers).get("Authorization"),
    });
    return handler ? handler(calls.length) : new Response(JSON.stringify({ value: [] }), { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("OAuth refresh races", () => {
  test("many concurrent callers share exactly one exchange", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    let exchanges = 0;
    const exchange = async (): Promise<string> => {
      exchanges += 1;
      await delay(10);
      return `token-${exchanges}`;
    };
    const results = await Promise.all(Array.from({ length: 16 }, () => client.refreshAccessToken(exchange)));
    expect(exchanges).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe("token-1");
  });

  test("the refreshed token is applied to subsequent requests", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "stale" });
    await client.refreshAccessToken(async () => "fresh");
    await client.operationsList();
    expect(calls[0]?.authorization).toBe("Bearer fresh");
  });

  test("callers arriving after completion trigger a new exchange", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    let exchanges = 0;
    const exchange = async (): Promise<string> => {
      exchanges += 1;
      return `token-${exchanges}`;
    };
    expect(await client.refreshAccessToken(exchange)).toBe("token-1");
    expect(await client.refreshAccessToken(exchange)).toBe("token-2");
    expect(exchanges).toBe(2);
  });

  test("a failed exchange releases the single-flight lock", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    let attempts = 0;
    const exchange = async (): Promise<string> => {
      attempts += 1;
      await delay(5);
      if (attempts === 1) {
        throw new Error("refresh denied");
      }
      return "recovered";
    };
    const failing = client.refreshAccessToken(exchange);
    const sibling = client.refreshAccessToken(exchange);
    const settled = await Promise.all([failing.catch((err: unknown) => err), sibling.catch((err: unknown) => err)]);
    expect(settled.map((entry) => String((entry as Error).message))).toEqual(["refresh denied", "refresh denied"]);
    expect(attempts).toBe(1);
    expect(await client.refreshAccessToken(exchange)).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("a late caller after a failure starts a fresh exchange", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    let attempts = 0;
    const exchange = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("network down");
      }
      return "second-attempt";
    };
    await expect(client.refreshAccessToken(exchange)).rejects.toThrow("network down");
    expect(await client.refreshAccessToken(exchange)).toBe("second-attempt");
    expect(attempts).toBe(2);
  });

  test("a refresh racing with in-flight requests does not corrupt them", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "old" });
    const requests = [client.operationsList(), client.operationsList()];
    const refresh = client.refreshAccessToken(async () => {
      await delay(2);
      return "new";
    });
    await Promise.all([...requests, refresh]);
    await client.operationsList();
    expect(calls.slice(-1)[0]?.authorization).toBe("Bearer new");
    expect(calls).toHaveLength(3);
  });

  test("setAccessToken during a refresh is overridden by the exchange result", async () => {
    const seen: (string | null)[] = [];
    const client = new OrchidClient({
      accessToken: "initial",
      fetch: async (_input, init) => {
        seen.push(new Headers(init?.headers).get("Authorization"));
        return new Response("{}", { status: 200 });
      },
    });
    const pending = client.refreshAccessToken(async () => {
      await delay(10);
      return "exchange-result";
    });
    client.setAccessToken("manual-override");
    expect(await pending).toBe("exchange-result");
    await client.operationsList();
    expect(seen).toEqual(["Bearer exchange-result"]);
  });

  test("clearing the token removes the authorization header", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "present" });
    await client.operationsList();
    client.setAccessToken(undefined);
    await client.operationsList();
    expect(calls[0]?.authorization).toBe("Bearer present");
    expect(calls[1]?.authorization).toBeNull();
  });

  test("refresh results are not shared across separate clients", async () => {
    const first = new OrchidClient({ fetch: recordingFetch().fetch });
    const second = new OrchidClient({ fetch: recordingFetch().fetch });
    let exchanges = 0;
    const exchange = async (): Promise<string> => {
      exchanges += 1;
      const mine = exchanges;
      await delay(5);
      return `token-${mine}`;
    };
    const [a, b] = await Promise.all([first.refreshAccessToken(exchange), second.refreshAccessToken(exchange)]);
    expect(exchanges).toBe(2);
    expect(new Set([a, b]).size).toBe(2);
  });

  test("a 401 after a refresh can be retried manually with the new token", async () => {
    let authorized = false;
    const fetchImpl: FetchLike = async (_input, init) => {
      authorized = new Headers(init?.headers).get("Authorization") === "Bearer rotated";
      if (!authorized) {
        return new Response(JSON.stringify({ code: 401 }), { status: 401 });
      }
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: "expired", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    await client.refreshAccessToken(async () => "rotated");
    expect(await client.operationsList()).toEqual({ value: [] });
    expect(authorized).toBe(true);
  });
});
