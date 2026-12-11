/**
 * Single-flight credential refresh under concurrency, failure and rotation.
 *
 * A short-lived STS session token must be refreshed exactly once even when
 * dozens of requests race it, a failed refresh must not be cached, and a
 * rotated token must reach every later request.
 */
import { describe, expect, test } from "bun:test";
import { LookoutEquipmentClient } from "../src/client";
import { SingleFlightToken } from "../src/security";

interface RecordedCall {
  url: string;
  headers: Headers;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ Status: "SUCCESS" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("SingleFlightToken", () => {
  test("20 concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      await delay(5);
      return `token-${refreshes}`;
    });

    const results = await Promise.all(Array.from({ length: 20 }, () => token.get()));

    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("a later call refreshes again once the in-flight one settled", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });

    expect(await token.get()).toBe("token-1");
    expect(await token.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const token = new SingleFlightToken(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("sts unavailable");
      }
      return "token-recovered";
    });

    await expect(token.get()).rejects.toThrow(/sts unavailable/);
    expect(await token.get()).toBe("token-recovered");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same failure", async () => {
    let attempts = 0;
    const token = new SingleFlightToken(async () => {
      attempts += 1;
      await delay(2);
      throw new Error("refresh denied");
    });

    const settled = await Promise.all(
      Array.from({ length: 5 }, () =>
        token.get().then(
          () => "resolved",
          () => "rejected"
        )
      )
    );

    expect(settled).toEqual(["rejected", "rejected", "rejected", "rejected", "rejected"]);
    expect(attempts).toBe(1);
  });

  test("a synchronous provider is supported", async () => {
    const token = new SingleFlightToken(() => "static-token");
    expect(await token.get()).toBe("static-token");
  });
});

describe("client token refresh races", () => {
  test("concurrent SDK calls inject one refreshed token", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await delay(5);
        return `session-${refreshes}`;
      },
    });

    await Promise.all([
      client.describeModel({ ModelName: "m" }),
      client.describeDataset({ DatasetName: "d" }),
      client.listModels(),
      client.listDatasets(),
      client.listLabelGroups(),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("X-Amz-Security-Token")).toBe("session-1");
    }
  });

  test("a rotated token reaches requests issued after the rotation", async () => {
    let current = "session-old";
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch, tokenProvider: () => current });

    await client.describeModel({ ModelName: "m" });
    current = "session-new";
    await client.describeModel({ ModelName: "m" });

    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-old");
    expect(calls[1]?.headers.get("X-Amz-Security-Token")).toBe("session-new");
  });

  test("an expired token mid-flight is retried after a fresh refresh", async () => {
    let refreshes = 0;
    let expired = true;
    const impl = async (
      _input: string | URL | Request,
      init?: RequestInit
    ): Promise<Response> => {
      refreshes += 1;
      const token = new Headers(init?.headers).get("X-Amz-Security-Token");
      if (expired && token === "session-1") {
        expired = false;
        return new Response(JSON.stringify({ __type: "ExpiredTokenException" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ Status: "SUCCESS" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new LookoutEquipmentClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      tokenProvider: async () => {
        refreshes += 1;
        return refreshes === 1 ? "session-1" : "session-2";
      },
    });

    await expect(client.describeModel({ ModelName: "m" })).rejects.toThrow();
    const res = await client.describeModel({ ModelName: "m" });
    expect(res.Status).toBe("SUCCESS");
  });

  test("a refresh race never leaks a token into a second header", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await delay(3);
        return `session-${refreshes}`;
      },
    });

    await Promise.all([client.listModels(), client.listDatasets(), client.listModels()]);

    for (const call of calls) {
      const values = [...call.headers.entries()]
        .filter(([name]) => name.toLowerCase() === "x-amz-security-token")
        .map(([, value]) => value);
      expect(values).toHaveLength(1);
      expect(values[0]).toBe("session-1");
    }
  });

  test("a client without a token provider sends no security token header", async () => {
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch });

    await client.listModels();

    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBeNull();
  });
});
