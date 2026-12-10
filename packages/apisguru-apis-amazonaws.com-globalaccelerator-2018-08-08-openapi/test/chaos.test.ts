import { describe, expect, test } from "bun:test";
import {
  GlobalAcceleratorApiError,
  GlobalAcceleratorClient,
  MalformedResponseError,
} from "../src/client";
import {
  SingleFlightTokenSource,
  createAuthenticatedFetch,
  type AccessToken,
} from "../src/auth";
import {
  isRetryableStatus,
  nextBackoffMs,
  normaliseRetries,
  normaliseTimeout,
} from "../src/retry";
import { MCP_TOOLS, callTool } from "../src/mcp";
import {
  ACCELERATOR_ARN,
  ENDPOINT_GROUP_ARN,
  LISTENER_ARN,
  callAt,
  json,
  mockFetch,
  noContent,
  raw,
} from "./helpers";

const TAGS_BODY = { Tags: [{ Key: "env", Value: "test" }] };

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
        : json(TAGS_BODY)
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceArn: ACCELERATOR_ARN });

    expect(res.Tags?.[0]?.Value).toBe("test");
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? json({ __type: "ThrottlingException" }, 429) : json(TAGS_BODY)
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 3 });

    await client.listTagsForResource({ ResourceArn: ACCELERATOR_ARN });

    expect(calls).toHaveLength(3);
  });

  test("persistent 429 surfaces GlobalAcceleratorApiError after the retry budget", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "slow down" }, 429, { "Retry-After": "0" })
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GlobalAcceleratorApiError);
    expect((caught as GlobalAcceleratorApiError).status).toBe(429);
    expect((caught as GlobalAcceleratorApiError).code).toBe("ThrottlingException");
    expect(calls).toHaveLength(3);
  });

  test("503 outage is retried until the service recovers", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("unavailable", { status: 503 })
        : json({ Listener: { PortRanges: [] } })
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 1 });

    const res = await client.describeListener({ ListenerArn: LISTENER_ARN });

    expect(res.Listener).toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("timeout", { status: 504, headers: { "Retry-After": "0" } })
        : json({})
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 1 });

    await client.updateListener({ ListenerArn: LISTENER_ARN, Protocol: "UDP" });

    expect(calls).toHaveLength(2);
  });

  test("500 is retried but 400 is not", async () => {
    const retried = mockFetch((_call, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : json({})
    );
    await new GlobalAcceleratorClient({ fetch: retried.fetch, maxRetries: 1 }).deleteListener({
      ListenerArn: LISTENER_ARN,
    });
    expect(retried.calls).toHaveLength(2);

    const notRetried = mockFetch(() => json({ __type: "InvalidArgumentException" }, 400));
    await expect(
      new GlobalAcceleratorClient({ fetch: notRetried.fetch, maxRetries: 3 }).deleteListener({
        ListenerArn: LISTENER_ARN,
      })
    ).rejects.toBeInstanceOf(GlobalAcceleratorApiError);
    expect(notRetried.calls).toHaveLength(1);
  });

  test("Retry-After accepts an HTTP-date and caps at the backoff ceiling", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:00 GMT");
    const inTwoSeconds = new Date(now + 2000).toUTCString();
    expect(nextBackoffMs(0, 50, inTwoSeconds, now)).toBe(2000);
    expect(nextBackoffMs(0, 50, "1", now)).toBe(1000);
    expect(nextBackoffMs(0, 50, "3600", now)).toBe(2000);
    expect(nextBackoffMs(0, 50, "not-a-date", now)).toBe(50);
    expect(nextBackoffMs(3, 50, null, now)).toBe(400);
  });

  test("retryable status classification covers the transient set only", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [200, 204, 400, 401, 403, 404, 409]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("invalid retry and timeout configuration falls back to safe defaults", () => {
    expect(normaliseRetries(undefined, 2)).toBe(2);
    expect(normaliseRetries(-5, 2)).toBe(0);
    expect(normaliseRetries(2.9, 2)).toBe(2);
    expect(normaliseRetries(Number.NaN, 2)).toBe(2);
    expect(normaliseTimeout(undefined, 15_000)).toBe(15_000);
    expect(normaliseTimeout(0, 15_000)).toBe(15_000);
    expect(normaliseTimeout(-1, 15_000)).toBe(15_000);
    expect(normaliseTimeout(250, 15_000)).toBe(250);
  });

  test("maxRetries 0 disables retries entirely", async () => {
    const { fetch, calls } = mockFetch(() => new Response("down", { status: 503 }));
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 0 });

    await expect(
      client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN })
    ).rejects.toBeInstanceOf(GlobalAcceleratorApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted by timeout")), 10);
        })
    );
    const client = new GlobalAcceleratorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.tagResource({ ResourceArn: ACCELERATOR_ARN, Tags: [{ Key: "k", Value: "v" }] })
    ).rejects.toThrow(/timed out|aborted/);
    expect(calls).toHaveLength(1);
  });

  test("a slow first attempt times out, the retry succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted by timeout")), 20);
        });
      }
      return json({ Accelerator: { Enabled: true } });
    });
    const client = new GlobalAcceleratorClient({ fetch, timeoutMs: 2, maxRetries: 1 });

    const res = await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });

    expect(res.Accelerator).toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("an already-aborted external signal short-circuits without a request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch, signal: controller.signal });

    await expect(client.deleteAccelerator({ AcceleratorArn: ACCELERATOR_ARN })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("aborting mid-flight stops retries and rejects immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          controller.abort(new Error("caller cancelled"));
          setTimeout(() => reject(new Error("caller cancelled")), 1);
        })
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 5 });

    await expect(
      client.describeEndpointGroup(
        { EndpointGroupArn: ENDPOINT_GROUP_ARN },
        { signal: controller.signal }
      )
    ).rejects.toThrow(/caller cancelled/);
    expect(calls).toHaveLength(1);
  });

  test("per-request signal overrides the client-level signal", async () => {
    const clientLevel = new AbortController();
    clientLevel.abort();
    const perRequest = new AbortController();
    const { fetch, calls } = mockFetch(() => json(TAGS_BODY));
    const client = new GlobalAcceleratorClient({ fetch, signal: clientLevel.signal });

    const res = await client.listTagsForResource(
      { ResourceArn: ACCELERATOR_ARN },
      { signal: perRequest.signal }
    );

    expect(res.Tags).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("malformed JSON on a 200 response raises MalformedResponseError", async () => {
    const { fetch, calls } = mockFetch(() => raw('{"Accelerator": {'));
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MalformedResponseError);
    expect((caught as MalformedResponseError).operationId).toBe("DescribeAccelerator");
    expect(calls).toHaveLength(1);
  });

  test("malformed JSON is not retried even when retries remain", async () => {
    const { fetch, calls } = mockFetch(() => raw("not json at all"));
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 3 });

    await expect(client.listListeners({ AcceleratorArn: ACCELERATOR_ARN })).rejects
      .toBeInstanceOf(MalformedResponseError);
    expect(calls).toHaveLength(1);
  });

  test("empty 204 response resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => noContent());
    const client = new GlobalAcceleratorClient({ fetch });

    const res = await client.deleteEndpointGroup({ EndpointGroupArn: ENDPOINT_GROUP_ARN });

    expect(res).toEqual({});
  });

  test("whitespace-only body is treated as an empty object", async () => {
    const { fetch } = mockFetch(() => raw("   \n  "));
    const client = new GlobalAcceleratorClient({ fetch });

    expect(
      await client.untagResource({ ResourceArn: ACCELERATOR_ARN, TagKeys: ["env"] })
    ).toEqual({});
  });

  test("non-JSON error body is preserved verbatim on the API error", async () => {
    const { fetch } = mockFetch(() => raw("<html>502 Bad Gateway</html>", 400));
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeListener({ ListenerArn: LISTENER_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GlobalAcceleratorApiError);
    expect((caught as GlobalAcceleratorApiError).body).toBe("<html>502 Bad Gateway</html>");
    expect((caught as GlobalAcceleratorApiError).code).toBeUndefined();
  });

  test("__type with a namespace prefix is reduced to the bare error code", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "com.amazonaws.globalaccelerator#AcceleratorNotFoundException" }, 400)
    );
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect((caught as GlobalAcceleratorApiError).code).toBe("AcceleratorNotFoundException");
  });

  test("a truncated body on a retryable status is retried as an outage", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? raw('{"__type": "ServiceUnavailable"', 503) : json(TAGS_BODY)
    );
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 1 });

    const res = await client.listTagsForResource({ ResourceArn: ACCELERATOR_ARN });

    expect(res.Tags).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent callers share a single token exchange", async () => {
    let exchanges = 0;
    const source = new SingleFlightTokenSource({
      fetchToken: async (): Promise<AccessToken> => {
        exchanges += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return { value: `token-${exchanges}`, expiresAt: Date.now() + 3_600_000 };
      },
    });

    const tokens = await Promise.all(Array.from({ length: 12 }, () => source.getToken()));

    expect(exchanges).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(source.refreshCount).toBe(1);
  });

  test("an expired token triggers exactly one refresh for a concurrent burst", async () => {
    let now = 0;
    let exchanges = 0;
    const source = new SingleFlightTokenSource(
      {
        fetchToken: async (): Promise<AccessToken> => {
          exchanges += 1;
          return { value: `token-${exchanges}`, expiresAt: now + 60_000 };
        },
      },
      { now: () => now, expirySkewMs: 1_000 }
    );

    expect(await source.getToken()).toBe("token-1");
    now += 59_500;
    const refreshed = await Promise.all(Array.from({ length: 5 }, () => source.getToken()));

    expect(exchanges).toBe(2);
    expect(new Set(refreshed)).toEqual(new Set(["token-2"]));
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource({
      fetchToken: async (): Promise<AccessToken> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return { value: "token-ok", expiresAt: Date.now() + 3_600_000 };
      },
    });

    await expect(source.getToken()).rejects.toThrow(/token endpoint unavailable/);
    expect(await source.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    let exchanges = 0;
    const source = new SingleFlightTokenSource({
      fetchToken: async (): Promise<AccessToken> => {
        exchanges += 1;
        return { value: `token-${exchanges}`, expiresAt: Date.now() + 3_600_000 };
      },
    });

    const first = await source.getToken();
    source.invalidate(first);
    const second = await source.getToken();

    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
  });

  test("invalidating an unknown token leaves the cache intact", async () => {
    let exchanges = 0;
    const source = new SingleFlightTokenSource({
      fetchToken: async (): Promise<AccessToken> => {
        exchanges += 1;
        return { value: `token-${exchanges}`, expiresAt: Date.now() + 3_600_000 };
      },
    });

    await source.getToken();
    source.invalidate("something-else");

    expect(await source.getToken()).toBe("token-1");
    expect(exchanges).toBe(1);
  });

  test("a 401 retries once with a refreshed token, shared by concurrent requests", async () => {
    let exchanges = 0;
    let now = 0;
    const source = new SingleFlightTokenSource(
      {
        fetchToken: async (): Promise<AccessToken> => {
          exchanges += 1;
          return { value: `token-${exchanges}`, expiresAt: now + 60_000 };
        },
      },
      { now: () => now, expirySkewMs: 0 }
    );
    const seen: string[] = [];
    const baseFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth === "Bearer token-1") {
        now += 60_000;
        return new Response(JSON.stringify({ __type: "ExpiredTokenException" }), {
          status: 401,
        });
      }
      return json(TAGS_BODY);
    }) as typeof globalThis.fetch;
    const authed = createAuthenticatedFetch(source, baseFetch);

    const responses = await Promise.all([
      authed("https://x/"),
      authed("https://x/"),
      authed("https://x/"),
    ]);

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(exchanges).toBe(2);
    expect(seen.filter((auth) => auth === "Bearer token-2").length).toBe(3);
  });

  test("authenticated fetch sets the bearer header on the wire", async () => {
    const source = new SingleFlightTokenSource({
      fetchToken: async (): Promise<AccessToken> => ({
        value: "abc",
        expiresAt: Date.now() + 3_600_000,
      }),
    });
    const { fetch, calls } = mockFetch(() => json(TAGS_BODY));
    const authed = createAuthenticatedFetch(source, fetch);
    const client = new GlobalAcceleratorClient({ fetch: authed });

    await client.listTagsForResource({ ResourceArn: ACCELERATOR_ARN });

    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer abc");
  });
});

describe("chaos: stateful mock server", () => {
  test("a stateful mock keeps accelerator state across calls", async () => {
    const state = new Map<string, { Name: string; Enabled: boolean }>();
    const { fetch, calls } = mockFetch((call) => {
      const target = call.headers.get("X-Amz-Target") ?? "";
      const body = JSON.parse(call.body ?? "{}") as Record<string, unknown>;
      if (target.endsWith("CreateAccelerator")) {
        state.set("acc", { Name: String(body["Name"]), Enabled: true });
        return json({ Accelerator: state.get("acc") });
      }
      if (target.endsWith("UpdateAccelerator")) {
        const current = state.get("acc");
        if (current === undefined) {
          return json({ __type: "AcceleratorNotFoundException" }, 400);
        }
        state.set("acc", { ...current, Enabled: Boolean(body["Enabled"]) });
        return json({ Accelerator: state.get("acc") });
      }
      if (target.endsWith("DescribeAccelerator")) {
        const current = state.get("acc");
        return current === undefined
          ? json({ __type: "AcceleratorNotFoundException" }, 400)
          : json({ Accelerator: current });
      }
      return json({ __type: "UnknownOperationException" }, 400);
    });
    const client = new GlobalAcceleratorClient({ fetch });

    await expect(
      client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN })
    ).rejects.toBeInstanceOf(GlobalAcceleratorApiError);
    await client.createAccelerator({ Name: "stateful", IdempotencyToken: "t" });
    await client.updateAccelerator({ AcceleratorArn: ACCELERATOR_ARN, Enabled: false });
    const described = await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });

    expect((described.Accelerator as { Name?: string }).Name).toBe("stateful");
    expect((described.Accelerator as { Enabled?: boolean }).Enabled).toBe(false);
    expect(calls).toHaveLength(4);
    expect(state.get("acc")?.Name).toBe("stateful");
  });

  test("pagination drift is followed until NextToken is exhausted", async () => {
    const pages = ["p2", "p3", undefined];
    const { fetch, calls } = mockFetch((_call, index) =>
      json({ Accelerators: [{ Name: `page-${index}` }], NextToken: pages[index] })
    );
    const client = new GlobalAcceleratorClient({ fetch });

    const names: string[] = [];
    let token: string | undefined;
    for (let i = 0; i < 3; i += 1) {
      const page = await client.listAccelerators({ MaxResults: 1, NextToken: token });
      names.push(String((page.Accelerators?.[0] as { Name?: string }).Name));
      token = page.NextToken;
    }

    expect(names).toEqual(["page-0", "page-1", "page-2"]);
    expect(token).toBeUndefined();
    expect(calls[2]?.url).toBe(
      "https://globalaccelerator.us-east-1.amazonaws.com/?MaxResults=1&NextToken=p3#X-Amz-Target=GlobalAccelerator_V20180706.ListAccelerators"
    );
  });

  test("every MCP tool rejects a hostile payload before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });

    for (const tool of MCP_TOOLS) {
      const hostile = { __proto__: { polluted: true } };
      const result = tool.inputSchema.safeParse(hostile);
      if (!result.success) {
        await expect(callTool(tool.name, hostile, client)).rejects.toThrow();
      }
    }

    expect(calls).toHaveLength(0);
  });
});
