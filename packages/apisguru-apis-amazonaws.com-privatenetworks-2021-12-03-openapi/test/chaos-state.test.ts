import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  PrivateNetworksApiError,
  PrivateNetworksClient,
  SecurityError,
  createTokenRefresher,
  type PingResponse,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  NETWORK_ARN,
  ORDER_ARN,
  capture,
  createHarness,
  type ChaosHarness,
} from "./chaos-harness";

const harness: ChaosHarness = createHarness();

beforeAll(() => {
  harness.start();
});

afterAll(() => {
  harness.stop();
});

function client(options: { timeoutMs?: number; maxRetries?: number } = {}): PrivateNetworksClient {
  return harness.client(options);
}

describe("chaos: malformed and empty responses", () => {
  test("malformed JSON on a 2xx is returned as raw text, not a crash", async () => {
    harness.reset();
    harness.enqueue({ status: 200, raw: '{"broken": ' });
    const result = await client().ping();
    expect(result as unknown).toBe('{"broken": ');
  });

  test("malformed JSON on an error keeps the raw text body", async () => {
    harness.reset();
    harness.enqueue({ status: 400, raw: "<html>bad request</html>" });
    const error = await capture(client().getOrder({ orderArn: ORDER_ARN }));
    expect((error as PrivateNetworksApiError).body).toBe("<html>bad request</html>");
    expect((error as PrivateNetworksApiError).code).toBeUndefined();
  });

  test("an empty 204 resolves to an empty object", async () => {
    harness.reset();
    harness.enqueue({ status: 204, raw: "" });
    const result = await client().deleteNetwork({ networkArn: NETWORK_ARN });
    expect(result as unknown).toEqual({});
  });

  test("an empty 200 body resolves to an empty object", async () => {
    harness.reset();
    harness.enqueue({ status: 200, raw: "   " });
    const result = await client().untagResource({ resourceArn: NETWORK_ARN, tagKeys: ["a"] });
    expect(result).toEqual({});
  });

  test("a JSON null body is preserved", async () => {
    harness.reset();
    harness.enqueue({ status: 200, raw: "null" });
    const result = await client().ping();
    expect(result as unknown).toBeNull();
  });

  test("a truncated JSON array does not throw", async () => {
    harness.reset();
    harness.enqueue({ status: 200, raw: '[{"networkArn":' });
    const result = await client().listNetworks({});
    expect(typeof result).toBe("string");
  });

  test("an error message never leaks a credential from the body", async () => {
    harness.reset();
    harness.enqueue({ status: 400, body: { code: "Bad", message: "token=super-secret-value" } });
    const error = await capture(client().ping());
    expect((error as PrivateNetworksApiError).message).not.toContain("super-secret-value");
  });
});

describe("chaos: OAuth refresh race", () => {
  test("30 concurrent callers share a single refresh", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return "token-single-flight";
    });
    const tokens = await Promise.all(Array.from({ length: 30 }, () => refresher.getToken()));
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a failed refresh is retried by the next caller", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("oauth down");
      }
      return "token-2";
    });
    const error = await capture(refresher.getToken());
    expect(error).toBeInstanceOf(SecurityError);
    expect(await refresher.getToken()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("an empty credential is refused", async () => {
    const refresher = createTokenRefresher(async () => "");
    await expect(refresher.getToken()).rejects.toBeInstanceOf(SecurityError);
  });

  test("refresh races never leak a rejected promise to late callers", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (calls === 1) {
        throw new Error("first refresh fails");
      }
      return `token-${calls}`;
    });
    const first = await Promise.all(Array.from({ length: 5 }, () => capture(refresher.getToken())));
    for (const outcome of first) {
      expect(outcome).toBeInstanceOf(SecurityError);
    }
    expect(await refresher.getToken()).toBe("token-2");
  });
});

describe("chaos: stateful mock behaviour", () => {
  test("the mock changes behaviour per request and the client sees each state", async () => {
    harness.reset();
    harness.enqueue(
      { status: 503 },
      { status: 200, body: { network: { networkArn: NETWORK_ARN } } },
      { status: 400, body: { code: "ConflictException" } }
    );
    const active = client({ maxRetries: 1 });
    const ok = await active.getNetwork({ networkArn: NETWORK_ARN });
    expect((ok as { network?: { networkArn?: string } }).network?.networkArn).toBe(NETWORK_ARN);
    const error = await capture(active.getNetwork({ networkArn: NETWORK_ARN }));
    expect((error as PrivateNetworksApiError).code).toBe("ConflictException");
    expect(harness.requests).toHaveLength(3);
  });

  test("query parameters and bodies survive retries unchanged", async () => {
    harness.reset();
    harness.enqueue({ status: 503 });
    await client({ maxRetries: 1 }).listNetworkSites({
      networkArn: NETWORK_ARN,
      maxResults: 3,
      startToken: "cursor-1",
    });
    expect(harness.requests).toHaveLength(2);
    expect(harness.requests[0]?.query).toEqual({ maxResults: "3", startToken: "cursor-1" });
    expect(harness.requests[1]?.body).toBe(harness.requests[0]?.body);
  });

  test("path parameters stay percent-encoded on the wire", async () => {
    harness.reset();
    harness.enqueue({ status: 200, body: {} });
    await client().getOrder({ orderArn: ORDER_ARN });
    expect(harness.requests[0]?.path).toBe(`/v1/orders/${encodeURIComponent(ORDER_ARN)}`);
  });

  test("concurrent requests against one client each get their own scripted reply", async () => {
    harness.reset();
    harness.enqueue(
      { status: 200, body: { status: "one" } },
      { status: 200, body: { status: "two" } },
      { status: 200, body: { status: "three" } }
    );
    const active = client({ maxRetries: 0 });
    const results = await Promise.all([active.ping(), active.ping(), active.ping()]);
    const statuses = results.map((entry) => (entry as PingResponse).status).sort();
    expect(statuses).toEqual(["one", "three", "two"]);
    expect(harness.requests).toHaveLength(3);
  });
});

describe("chaos: MCP dispatch over the mock", () => {
  test("every MCP tool has a schema with safeParse and a dispatchable handler", () => {
    expect(MCP_TOOLS.length).toBeGreaterThanOrEqual(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
    }
  });

  test("a retry inside an MCP handler is invisible to the tool caller", async () => {
    harness.reset();
    harness.enqueue({ status: 503 }, { status: 200, body: { status: "healthy" } });
    const result = await callTool("Ping", {}, client({ maxRetries: 1 }));
    expect((result as PingResponse).status).toBe("healthy");
    expect(harness.requests).toHaveLength(2);
  });

  test("an MCP handler surfaces API errors with the parsed body", async () => {
    harness.reset();
    harness.enqueue({ status: 400, body: { code: "ValidationException", message: "bad" } });
    const error = await capture(callTool("GetNetwork", { networkArn: NETWORK_ARN }, client()));
    expect((error as PrivateNetworksApiError).code).toBe("ValidationException");
  });

  test("an MCP schema rejects hostile input before any request", async () => {
    harness.reset();
    await expect(callTool("GetNetwork", { networkArn: "a\r\nb" }, client())).rejects.toThrow();
    expect(harness.requests).toHaveLength(0);
  });

  test("tool lookup is stable for every registered name", () => {
    for (const tool of MCP_TOOLS) {
      expect(findTool(tool.name)?.path).toBe(tool.path);
    }
  });
});
