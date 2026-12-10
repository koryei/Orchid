import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  TimeoutError,
  createClient,
  type FetchLike,
  type IotHubDescription,
} from "../src/client";
import { OAuthTokenProvider, createTokenProvider } from "../src/auth";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "chaosGroup";
const HUB = "chaosHub";

const hub: IotHubDescription = {
  location: "centraluseuap",
  name: HUB,
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: { hostName: `${HUB}.azure-devices.net`, state: "Active" },
};

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface Reply {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly raw?: string;
  readonly throws?: Error;
  readonly delayMs?: number;
}

type Responder = (call: Call, index: number) => Reply;

function toResponse(reply: Reply): Response {
  if (reply.raw !== undefined) {
    return new Response(reply.raw, { status: reply.status, headers: reply.headers });
  }
  if (reply.body === undefined) {
    return new Response(null, { status: reply.status, headers: reply.headers });
  }
  return new Response(JSON.stringify(reply.body), {
    status: reply.status,
    headers: { "Content-Type": "application/json", ...reply.headers },
  });
}

function mockServer(responder: Responder): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: Call = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    const reply = responder(call, calls.length);
    if (reply.delayMs !== undefined) {
      const signal = init?.signal;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, reply.delayMs);
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(signal.reason ?? new Error("aborted"));
          },
          { once: true }
        );
      });
    }
    if (reply.throws) {
      throw reply.throws;
    }
    return toResponse(reply);
  };
  return { fetch: fetchImpl, calls };
}

function sequence(...replies: Reply[]): Responder {
  return (_call, index) => replies[Math.min(index - 1, replies.length - 1)] as Reply;
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 with Retry-After is retried and eventually succeeds", async () => {
    const server = mockServer(
      sequence(
        { status: 429, body: { message: "throttled" }, headers: { "Retry-After": "0" } },
        { status: 429, body: { message: "throttled" }, headers: { "Retry-After": "0" } },
        { status: 200, body: hub }
      )
    );
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(hub);
    expect(server.calls).toHaveLength(3);
  });

  test("429 without Retry-After falls back to exponential base delay", async () => {
    const started = Date.now();
    const server = mockServer(sequence({ status: 429, body: {} }, { status: 200, body: hub }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 20, maxRetries: 2 });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(hub);
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    expect(server.calls).toHaveLength(2);
  });

  test("persistent 429 surfaces ApiError carrying status and parsed body", async () => {
    const server = mockServer(() => ({ status: 429, body: { code: "TooManyRequests" } }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listKeys(SUBSCRIPTION, GROUP, HUB).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("429 Retry-After header is capped so a hostile value cannot stall the client", async () => {
    const started = Date.now();
    const server = mockServer(
      sequence({ status: 429, body: {}, headers: { "Retry-After": "9999" } }, { status: 200, body: hub })
    );
    const client = new IotHubClient({ fetch: server.fetch, maxRetries: 1 });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(hub);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test.each([502, 503, 504])("retries %d then succeeds", async (status) => {
    const server = mockServer(sequence({ status, body: { message: "outage" } }, { status: 200, body: hub }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(hub);
    expect(server.calls).toHaveLength(2);
  });

  test("504 exhaustion reports the final status", async () => {
    const server = mockServer(() => ({ status: 504, body: { message: "gateway timeout" } }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getStats(SUBSCRIPTION, GROUP, HUB).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.calls).toHaveLength(3);
  });

  test("non-retryable 400 fails immediately without retries", async () => {
    const server = mockServer(() => ({ status: 400, body: { message: "bad request" } }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client
      .updateIotHub(SUBSCRIPTION, GROUP, HUB, { tags: {} })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(server.calls).toHaveLength(1);
  });

  test("network failure is retried and then rethrown", async () => {
    const server = mockServer(() => ({ status: 0, throws: new TypeError("socket hang up") }));
    const client = new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).rejects.toThrow("socket hang up");
    expect(server.calls).toHaveLength(3);
  });
});

describe("chaos: AbortController timeouts and caller cancellation", () => {
  test("per-attempt timeout aborts a hanging request and raises TimeoutError", async () => {
    const server = mockServer(() => ({ status: 200, body: hub, delayMs: 500 }));
    const client = new IotHubClient({ fetch: server.fetch, timeoutMs: 20, maxRetries: 0 });
    const error = await client.getIotHub(SUBSCRIPTION, GROUP, HUB).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(TimeoutError);
    expect(server.calls).toHaveLength(1);
  });

  test("a slow first attempt that recovers within timeout budget succeeds on retry", async () => {
    const server = mockServer(
      sequence({ status: 200, body: hub, delayMs: 500 }, { status: 200, body: hub })
    );
    const client = new IotHubClient({ fetch: server.fetch, timeoutMs: 30, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(hub);
    expect(server.calls).toHaveLength(2);
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    const server = mockServer(() => ({ status: 200, body: hub, delayMs: 500 }));
    const client = new IotHubClient({ fetch: server.fetch, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.getIotHub(SUBSCRIPTION, GROUP, HUB, { signal: controller.signal });
    setTimeout(() => controller.abort(new Error("caller cancelled")), 10);
    await expect(pending).rejects.toThrow("caller cancelled");
  });

  test("an already aborted signal short-circuits before any fetch", async () => {
    const server = mockServer(() => ({ status: 200, body: hub }));
    const client = new IotHubClient({ fetch: server.fetch });
    const controller = new AbortController();
    controller.abort(new Error("pre-aborted"));
    await expect(
      client.getIotHub(SUBSCRIPTION, GROUP, HUB, { signal: controller.signal })
    ).rejects.toThrow("pre-aborted");
    expect(server.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const server = mockServer(() => ({ status: 200, raw: '{"value": [1,2,' }));
    const client = new IotHubClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on a 500 keeps the raw text as the error body", async () => {
    const server = mockServer(() => ({ status: 500, raw: "<html>boom</html>" }));
    const client = new IotHubClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const server = mockServer(() => ({ status: 204 }));
    const client = new IotHubClient({ fetch: server.fetch });
    await expect(client.deleteIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toBeUndefined();
    await expect(
      client.deleteEventHubConsumerGroup(SUBSCRIPTION, GROUP, HUB, "events", "group-1")
    ).resolves.toBeUndefined();
    expect(server.calls).toHaveLength(2);
  });

  test("empty 200 body decodes to undefined instead of throwing", async () => {
    const server = mockServer(() => ({ status: 200 }));
    const client = new IotHubClient({ fetch: server.fetch });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("truncated streamed body is surfaced as a malformed JSON error", async () => {
    const truncated = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":[{"name":"cut'));
        controller.close();
      },
    });
    const fetchImpl: FetchLike = async () =>
      new Response(truncated, { status: 200, headers: { "Content-Type": "application/json" } });
    const client = new IotHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: concurrent single-flight OAuth refresh", () => {
  function tokenServer(expiresIn = 3600): { fetch: FetchLike; calls: Call[] } {
    let issued = 0;
    return mockServer(() => {
      issued += 1;
      return {
        status: 200,
        body: { access_token: `token-${issued}`, token_type: "Bearer", expires_in: expiresIn },
        delayMs: 5,
      };
    });
  }

  test("20 concurrent callers share exactly one token request", async () => {
    const server = tokenServer();
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));
    expect(new Set(tokens).size).toBe(1);
    expect(server.calls).toHaveLength(1);
    expect(provider.refreshCount).toBe(1);
    expect(server.calls[0]?.method).toBe("POST");
    expect(server.calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(server.calls[0]?.body).toContain("grant_type=client_credentials");
  });

  test("a cached token is reused without a second request", async () => {
    const server = tokenServer();
    const provider = createTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    const first = await provider.getToken();
    const second = await provider.getToken();
    expect(second).toBe(first);
    expect(server.calls).toHaveLength(1);
  });

  test("expired tokens trigger exactly one refresh for a racing wave", async () => {
    let now = 0;
    const server = tokenServer(120);
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
      now: () => now,
      skewMs: 60_000,
    });
    const initial = await provider.getToken();
    now = 200_000;
    const refreshed = await Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
    expect(new Set(refreshed).size).toBe(1);
    expect(refreshed[0]).not.toBe(initial);
    expect(server.calls).toHaveLength(2);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempt = 0;
    const server = mockServer(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 500, body: { error: "server_error" } }
        : { status: 200, body: { access_token: "recovered", expires_in: 3600 } };
    });
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    await expect(provider.getToken()).rejects.toThrow("Token endpoint responded with 500");
    await expect(provider.getToken()).resolves.toBe("recovered");
    expect(server.calls).toHaveLength(2);
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    const server = mockServer(() => ({ status: 503, body: {}, delayMs: 5 }));
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => provider.getToken()));
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(server.calls).toHaveLength(1);
  });

  test("a token response without access_token is rejected", async () => {
    const server = mockServer(() => ({ status: 200, body: { token_type: "Bearer" } }));
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    await expect(provider.getToken()).rejects.toThrow("no access_token");
  });

  test("invalidate forces the next call to refresh", async () => {
    const server = tokenServer();
    const provider = new OAuthTokenProvider({
      tokenUrl: "https://login.example.test/oauth2/token",
      clientId: "client",
      clientSecret: "secret",
      fetch: server.fetch,
    });
    const first = await provider.getToken();
    provider.invalidate();
    const second = await provider.getToken();
    expect(second).not.toBe(first);
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: MCP tool behaviour under failure", () => {
  test("MCP tool surfaces a 429 exhaustion as an error result with status prefix", async () => {
    const server = mockServer(() => ({ status: 429, body: { message: "throttled" } }));
    const tools = createMcpTools(
      new IotHubClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const tool = tools.find((entry) => entry.name === "iothub_get_stats");
    if (!tool) {
      throw new Error("iothub_get_stats tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool rejects a malformed JSON payload as an error result", async () => {
    const server = mockServer(() => ({ status: 200, raw: "{broken" }));
    const serverTools = createMcpServer(new IotHubClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await serverTools.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP tool validates strict input before dispatching", async () => {
    const server = mockServer(() => ({ status: 200, body: hub }));
    const serverTools = createMcpServer(new IotHubClient({ fetch: server.fetch }));
    const result = await serverTools.callTool("iothub_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      unexpected: true,
    });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("MCP tool returns a JSON text block for a 204 delete", async () => {
    const server = mockServer(() => ({ status: 204 }));
    const serverTools = createMcpServer(new IotHubClient({ fetch: server.fetch }));
    const result = await serverTools.callTool("iothub_delete_eventhub_consumer_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      eventHubEndpointName: "events",
      name: "group-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"deleted"}');
  });
});

describe("chaos: hardened request construction", () => {
  test("CRLF injection in the bearer token is rejected", async () => {
    const server = mockServer(() => ({ status: 200, body: hub }));
    const client = createClient({ fetch: server.fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
    expect(server.calls).toHaveLength(0);
  });

  test("path traversal and empty segments are rejected before dispatch", async () => {
    const server = mockServer(() => ({ status: 200, body: hub }));
    const client = createClient({ fetch: server.fetch });
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getIotHub(SUBSCRIPTION, GROUP, "")).rejects.toThrow("Missing path parameter");
    expect(server.calls).toHaveLength(0);
  });

  test("dangerous characters in path segments are percent-encoded", async () => {
    const server = mockServer(() => ({ status: 200, body: hub }));
    const client = createClient({ fetch: server.fetch });
    await client.getIotHub(SUBSCRIPTION, GROUP, "hub/../evil?x=1");
    const url = new URL(server.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/hub%2F..%2Fevil%3Fx%3D1")).toBe(true);
    expect(url.searchParams.get("x")).toBeNull();
  });

  test("protocol-relative paths cannot escape the configured origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.example.test/providers");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(() =>
      createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });

  test("concurrent requests keep independent abort controllers", async () => {
    const server = mockServer((call) =>
      call.url.includes("IotHubStats")
        ? { status: 200, body: hub, delayMs: 200 }
        : { status: 200, body: hub }
    );
    const client = createClient({ fetch: server.fetch, timeoutMs: 5_000 });
    const controller = new AbortController();
    const slow = client.getStats(SUBSCRIPTION, GROUP, HUB, { signal: controller.signal });
    const fast = client.getIotHub(SUBSCRIPTION, GROUP, HUB);
    controller.abort(new Error("cancel slow"));
    await expect(slow).rejects.toThrow("cancel slow");
    await expect(fast).resolves.toEqual(hub);
  });

  test("retries are idempotent per call and reuse the same URL", async () => {
    const server = mockServer(sequence({ status: 503, body: {} }, { status: 200, body: hub }));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.getIotHub(SUBSCRIPTION, GROUP, HUB);
    expect(server.calls[0]?.url).toBe(server.calls[1]?.url);
    expect(server.calls[0]?.method).toBe("GET");
  });

  test("aborting during backoff stops further attempts", async () => {
    const server = mockServer(() => ({ status: 503, body: {} }));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 50, maxRetries: 3 });
    const controller = new AbortController();
    const pending = client.listOperations({ signal: controller.signal });
    setTimeout(() => controller.abort(new Error("stop retrying")), 10);
    await expect(pending).rejects.toThrow("stop retrying");
    expect(server.calls.length).toBeLessThanOrEqual(2);
  });
});
