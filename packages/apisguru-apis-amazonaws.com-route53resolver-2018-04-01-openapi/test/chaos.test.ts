import { describe, expect, test } from "bun:test";
import {
  Route53ResolverApiError,
  Route53ResolverClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function hangingFetch(counter: { calls: number }): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    counter.calls += 1;
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        reject(new Error("request without an abort signal"));
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted before start"));
        return;
      }
      signal.addEventListener("abort", () => {
        reject(new Error("aborted"));
      });
    });
  };
  return impl as typeof globalThis.fetch;
}

async function captureError(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return undefined;
}

function singleFlight<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (pending === null) {
      pending = load().finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}

const BASE = "https://route53resolver.us-east-1.amazonaws.com";
const RULE_ID = "rslvr-rr-0123456789abcdef0";
const ARN = "arn:aws:route53resolver:us-east-1:123456789012:resolver-rule/rslvr-rr-0123456789abcdef0";

describe("rate limits and transient outages", () => {
  test("honours Retry-After on a 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ResolverRule: { Id: RULE_ID } });
    });
    const client = new Route53ResolverClient({ fetch, maxRetries: 2 });

    const res = await client.getResolverRule({ ResolverRuleId: RULE_ID });

    expect(res.ResolverRule?.Id).toBe(RULE_ID);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(`${BASE}/#X-Amz-Target=Route53Resolver.GetResolverRule`);
  });

  test("surfaces the throttling error body once 429 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "rate exceeded" }, 429)
    );
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    const error = await captureError(() => client.listResolverRules({}));

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    const apiError = error as Route53ResolverApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect((apiError.body as JsonObject).message).toBe("rate exceeded");
    expect(calls).toHaveLength(2);
  });

  test("recovers from a 502 then 503 then 504 sequence", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = statuses[index];
      if (status !== undefined) {
        return new Response("upstream unavailable", { status });
      }
      return json({ ResolverRules: [{ Id: RULE_ID }] });
    });
    const client = new Route53ResolverClient({ fetch, maxRetries: 3 });

    const res = await client.listResolverRules({});

    expect(res.ResolverRules?.[0]?.Id).toBe(RULE_ID);
    expect(calls).toHaveLength(4);
  });

  test("stops after maxRetries on a persistent 504", async () => {
    const { fetch, calls } = mockFetch(() => new Response("timeout", { status: 504 }));
    const client = new Route53ResolverClient({ fetch, maxRetries: 2 });

    const error = await captureError(() => client.listResolverEndpoints({}));

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    expect((error as Route53ResolverApiError).status).toBe(504);
    expect(calls).toHaveLength(3);
  });

  test("retries a 500 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : json({ Tags: [] })
    );
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    const res = await client.listTagsForResource({ ResourceArn: ARN });

    expect(res.Tags).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("never retries a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "InvalidParameterException" }, 400));
    const client = new Route53ResolverClient({ fetch, maxRetries: 3 });

    const error = await captureError(() => client.getResolverRule({ ResolverRuleId: RULE_ID }));

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    expect(calls).toHaveLength(1);
  });

  test("falls back to exponential backoff when Retry-After is an HTTP date", async () => {
    const retryAt = new Date(Date.now() + 1000).toUTCString();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("throttled", { status: 429, headers: { "Retry-After": retryAt } })
        : json({ ResolverRules: [] })
    );
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    const res = await client.listResolverRules({});

    expect(res.ResolverRules).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("waits for a fractional Retry-After before retrying", async () => {
    const { fetch } = mockFetch((_call, index) =>
      index === 0
        ? new Response("throttled", { status: 429, headers: { "Retry-After": "0.05" } })
        : json({ ResolverRules: [] })
    );
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    const started = performance.now();
    await client.listResolverRules({});
    const elapsedMs = performance.now() - started;

    expect(elapsedMs).toBeGreaterThanOrEqual(40);
  });

  test("retries a network failure and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index < 2) {
        throw new TypeError("socket hang up");
      }
      return json({ ResolverRules: [] });
    });
    const client = new Route53ResolverClient({ fetch, maxRetries: 2 });

    const res = await client.listResolverRules({});

    expect(res.ResolverRules).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("does not retry when maxRetries is zero", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new Route53ResolverClient({ fetch, maxRetries: 0 });

    await expect(client.listResolverRules({})).rejects.toBeInstanceOf(Route53ResolverApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("abort, timeout and streaming chaos", () => {
  test("aborts an attempt that exceeds timeoutMs", async () => {
    const counter = { calls: 0 };
    const client = new Route53ResolverClient({
      fetch: hangingFetch(counter),
      timeoutMs: 2,
      maxRetries: 0,
    });

    const error = await captureError(() =>
      client.getResolverEndpoint({ ResolverEndpointId: "rslvr-in-1" })
    );

    expect(error).toBeInstanceOf(Error);
    expect(counter.calls).toBe(1);
  });

  test("times out every retry and then rejects", async () => {
    const counter = { calls: 0 };
    const client = new Route53ResolverClient({
      fetch: hangingFetch(counter),
      timeoutMs: 2,
      maxRetries: 1,
    });

    await expect(
      client.deleteResolverEndpoint({ ResolverEndpointId: "rslvr-in-1" })
    ).rejects.toThrow();
    expect(counter.calls).toBe(2);
  });

  test("a pre-aborted external signal performs exactly one attempt", async () => {
    const counter = { calls: 0 };
    const controller = new AbortController();
    controller.abort();
    const client = new Route53ResolverClient({
      fetch: hangingFetch(counter),
      maxRetries: 3,
      signal: controller.signal,
    });

    await expect(
      client.deleteOutpostResolver({ Id: "rslvr-op-0123456789abcdef0" })
    ).rejects.toThrow();
    expect(counter.calls).toBe(1);
  });

  test("a shared abort signal cancels concurrent requests", async () => {
    const counter = { calls: 0 };
    const controller = new AbortController();
    const client = new Route53ResolverClient({
      fetch: hangingFetch(counter),
      maxRetries: 2,
      signal: controller.signal,
    });

    const pending = [client.listResolverRules({}), client.listResolverConfigs({})];
    controller.abort();
    const settled = await Promise.allSettled(pending);

    expect(counter.calls).toBe(2);
    for (const outcome of settled) {
      expect(outcome.status).toBe("rejected");
    }
  });

  test("retries a truncated response stream and succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"ResolverRules": ['));
            controller.error(new Error("stream truncated"));
          },
        });
        return new Response(stream, { status: 200 });
      }
      return json({ ResolverRules: [{ Id: RULE_ID }] });
    });
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    const res = await client.listResolverRules({});

    expect(res.ResolverRules?.[0]?.Id).toBe(RULE_ID);
    expect(calls).toHaveLength(2);
  });

  test("returns the raw text when a 200 body is malformed JSON", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const client = new Route53ResolverClient({ fetch, maxRetries: 0 });

    const res = await client.getResolverRule({ ResolverRuleId: RULE_ID });

    expect(typeof res).toBe("string");
    expect(res as unknown as string).toBe("{oops");
  });

  test("returns an empty object for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new Route53ResolverClient({ fetch });

    const res = await client.tagResource({
      ResourceArn: ARN,
      Tags: [{ Key: "team", Value: "dns" }],
    });

    expect(res).toEqual({});
    expect(calls).toHaveLength(1);
  });

  test("returns an empty object for an empty 200 body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new Route53ResolverClient({ fetch });

    const res = await client.untagResource({ ResourceArn: ARN, TagKeys: ["team"] });

    expect(res).toEqual({});
  });

  test("keeps the raw error text when an error body is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<html>denied</html>", { status: 403 }));
    const client = new Route53ResolverClient({ fetch });

    const error = await captureError(() => client.getResolverRulePolicy({ Arn: ARN }));

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    const apiError = error as Route53ResolverApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.body).toBe("<html>denied</html>");
    expect(apiError.code).toBeUndefined();
  });

  test("extracts the error code from a namespaced __type", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "com.amazonaws.route53resolver#ResourceNotFoundException" }, 404)
    );
    const client = new Route53ResolverClient({ fetch });

    const error = await captureError(() =>
      client.getResolverEndpoint({ ResolverEndpointId: "rslvr-in-1" })
    );

    expect((error as Route53ResolverApiError).code).toBe("ResourceNotFoundException");
  });
});

describe("single-flight OAuth refresh races", () => {
  test("concurrent callers share one token refresh", async () => {
    let refreshes = 0;
    let token = "token-0";
    const getToken = singleFlight(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      token = `token-${refreshes}`;
      return token;
    });
    const { fetch, calls } = mockFetch(() => json({ ResolverRules: [] }));
    const client = new Route53ResolverClient({ fetch });

    const results = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const current = await getToken();
        return client.listResolverRules({}, { headers: { "X-Amz-Security-Token": current } });
      })
    );

    expect(results).toHaveLength(8);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("X-Amz-Security-Token")).toBe("token-1");
    }
  });

  test("a failed refresh rejects every waiting caller", async () => {
    let refreshes = 0;
    const getToken = singleFlight(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("refresh denied");
    });
    const { fetch, calls } = mockFetch(() => json({ ResolverRules: [] }));
    const client = new Route53ResolverClient({ fetch });

    const attempts = Array.from({ length: 5 }, async () => {
      const current = await getToken();
      return client.listResolverRules({}, { headers: { "X-Amz-Security-Token": current } });
    });
    const settled = await Promise.allSettled(attempts);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(0);
    for (const outcome of settled) {
      expect(outcome.status).toBe("rejected");
    }
  });

  test("per-call headers override defaults without leaking into later calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResolverRules: [] }));
    const client = new Route53ResolverClient({
      fetch,
      headers: { "X-Amz-Security-Token": "base" },
    });

    await client.listResolverRules({}, { headers: { "X-Amz-Security-Token": "refreshed" } });
    await client.listResolverRules({});

    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("refreshed");
    expect(calls[1]?.headers.get("X-Amz-Security-Token")).toBe("base");
  });
});

describe("hostile payloads", () => {
  test("parses __proto__ in a response body without polluting Object.prototype", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"__proto__":{"polluted":true},"ResolverRules":[]}', {
          status: 200,
          headers: { "Content-Type": "application/x-amz-json-1.1" },
        })
    );
    const client = new Route53ResolverClient({ fetch });

    const res = await client.listResolverRules({});

    expect((Object.prototype as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(res, "__proto__")).toBe(true);
    expect(res.ResolverRules).toEqual([]);
  });

  test("keeps the request origin when a path contains traversal segments", () => {
    const client = new Route53ResolverClient({});
    const url = new URL(client.buildUrl("/../../robots.txt"));

    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/robots.txt");
  });

  test("a CRLF value in a caller header cannot inject a second header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResolverRules: [] }));
    const client = new Route53ResolverClient({ fetch, maxRetries: 0 });

    const error = await captureError(() =>
      client.listResolverRules({}, { headers: { "X-Trace": "line1\r\nX-Injected: 1" } })
    );

    if (error === undefined) {
      expect(calls).toHaveLength(1);
      const sent = calls[0]?.headers;
      expect(sent?.get("X-Injected")).toBeNull();
      expect(sent?.get("X-Trace")?.includes("\r")).toBe(false);
    } else {
      expect(calls).toHaveLength(0);
    }
  });

  test("keeps zero-valued query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResolverRules: [] }));
    const client = new Route53ResolverClient({ fetch });

    await client.listResolverRules({ MaxResults: 0, NextToken: "" });

    expect(calls[0]?.url).toBe(
      `${BASE}/?MaxResults=0#X-Amz-Target=Route53Resolver.ListResolverRules`
    );
  });
});

describe("MCP edge cases under chaos", () => {
  test("handler propagates the SDK error", async () => {
    const { fetch } = mockFetch(() => json({ __type: "ResourceNotFoundException" }, 404));
    const client = new Route53ResolverClient({ fetch });

    const error = await captureError(() =>
      callTool("GetResolverRule", { ResolverRuleId: RULE_ID }, client)
    );

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    expect((error as Route53ResolverApiError).status).toBe(404);
  });

  test("strict schemas reject unknown fields", () => {
    const tool = findTool("GetResolverRule");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ResolverRuleId: RULE_ID }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ResolverRuleId: RULE_ID, Unexpected: 1 }).success).toBe(
      false
    );
  });

  test("every tool with required fields rejects an empty object", () => {
    let rejecting = 0;
    for (const tool of MCP_TOOLS) {
      if (!tool.inputSchema.safeParse({}).success) {
        rejecting += 1;
      }
    }
    expect(rejecting).toBeGreaterThan(50);
    expect(findTool("ListResolverRules")?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("each tool name matches its endpoint operationId", () => {
    const names = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(tool.path).toBe(`/#X-Amz-Target=Route53Resolver.${tool.name}`);
      expect(tool.method).toBe("POST");
      names.add(tool.name);
    }
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("callTool validates before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53ResolverClient({ fetch });

    await expect(callTool("TagResource", { ResourceArn: ARN }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("listTools returns unique names and parseable schemas", () => {
    const listed = listTools();
    const names = new Set(listed.map((entry) => entry.name));
    expect(names.size).toBe(listed.length);
    for (const entry of listed) {
      expect(typeof entry.description).toBe("string");
      expect(entry.inputSchema.safeParse({}).success).toBe(
        findTool(entry.name)?.inputSchema.safeParse({}).success === true
      );
    }
  });
});
