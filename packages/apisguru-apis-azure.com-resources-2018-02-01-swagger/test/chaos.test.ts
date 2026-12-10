import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
  createClient,
  parseRetryAfter,
  type OAuthToken,
  type TokenProvider,
} from "../src/client.js";
import { createTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
  signal: AbortSignal | null;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

class MockTransport {
  readonly calls: RecordedCall[] = [];
  private readonly queue: Responder[] = [];
  private fallback: Responder = () => jsonResponse({ value: [] });

  constructor(responses: (Response | Responder)[] = []) {
    this.enqueue(...responses);
  }

  enqueue(...responses: (Response | Responder)[]): this {
    for (const entry of responses) {
      this.queue.push(typeof entry === "function" ? entry : () => entry);
    }
    return this;
  }

  setFallback(responder: Responder): this {
    this.fallback = responder;
    return this;
  }

  readonly fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers[key] = value;
      });
    }
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? null,
    };
    this.calls.push(call);
    const responder = this.queue.shift() ?? this.fallback;
    return responder(call);
  }) as typeof globalThis.fetch;
}

const hang: Responder = (call) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = call.signal;
    if (!signal) {
      return;
    }
    const abort = (): void => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener("abort", abort);
  });

const truncatedStream: Responder = () =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":['));
        controller.error(new Error("stream truncated"));
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );

const RESOURCE_GROUP = { id: "/subscriptions/sub-1/resourceGroups/rg-1", name: "rg-1", location: "westus" };

describe("Retry-After parsing", () => {
  test("parses delta-seconds", () => {
    expect(parseRetryAfter("7")).toBe(7000);
    expect(parseRetryAfter("0")).toBe(0);
  });

  test("parses an HTTP date relative to now", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:05 GMT", now)).toBe(5000);
  });

  test("clamps HTTP dates in the past to zero", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:10 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(0);
  });

  test("returns undefined for missing, empty and malformed values", () => {
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("   ")).toBeUndefined();
    expect(parseRetryAfter("soon-ish")).toBeUndefined();
  });
});

describe("transient failure chaos", () => {
  test("honors a Retry-After expressed in seconds before succeeding", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }),
      jsonResponse({ value: [RESOURCE_GROUP] }),
    ]);
    const client = createClient({ fetch: transport.fetch, maxDelayMs: 5000 });
    const started = Date.now();
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("rg-1");
    expect(transport.calls.length).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an HTTP-date Retry-After at maxDelayMs", async () => {
    const retryAt = new Date(Date.now() + 5000).toUTCString();
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": retryAt }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: transport.fetch, maxDelayMs: 80 });
    const started = Date.now();
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(60);
    expect(elapsed).toBeLessThan(2000);
  });

  test("falls back to exponential backoff on a malformed Retry-After", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "later" }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 5 });
    const started = Date.now();
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(transport.calls.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("throws an ApiError carrying the body after exhausting 429 retries", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429),
      jsonResponse({ error: { code: "TooManyRequests" } }, 429),
      jsonResponse({ error: { code: "TooManyRequests" } }, 429),
    ]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await client.listResourceGroups({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(transport.calls.length).toBe(3);
  });

  test("retries a 502 gateway error and then succeeds", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "BadGateway" } }, 502),
      jsonResponse({ value: [RESOURCE_GROUP] }),
    ]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(transport.calls.length).toBe(2);
  });

  test("recovers from a stateful sequence of two 503 responses", async () => {
    let remaining = 2;
    const transport = new MockTransport().setFallback(() => {
      if (remaining > 0) {
        remaining--;
        return jsonResponse({ error: { code: "ServiceUnavailable" } }, 503);
      }
      return jsonResponse({ value: [RESOURCE_GROUP] });
    });
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(transport.calls.length).toBe(3);
  });

  test("retries a 500 server error", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "InternalServerError" } }, 500),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(transport.calls.length).toBe(2);
  });

  test("retries a 408 request timeout", async () => {
    const transport = new MockTransport([jsonResponse({ error: { code: "Timeout" } }, 408), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(transport.calls.length).toBe(2);
  });

  test("throws after exhausting 504 retries", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "GatewayTimeout" } }, 504),
      jsonResponse({ error: { code: "GatewayTimeout" } }, 504),
    ]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(transport.calls.length).toBe(2);
  });

  test("does not retry a 400 client error", async () => {
    const transport = new MockTransport([jsonResponse({ error: { code: "BadRequest" } }, 400)]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(transport.calls.length).toBe(1);
  });

  test("does not retry a 404 client error", async () => {
    const transport = new MockTransport([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });

    await expect(client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(transport.calls.length).toBe(1);
  });

  test("retries a 503 whose error body is malformed JSON", async () => {
    const transport = new MockTransport([rawResponse("<html>down</html>", 503), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(transport.calls.length).toBe(2);
  });

  test("caps a huge Retry-After at maxDelayMs", async () => {
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "120" }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: transport.fetch, maxDelayMs: 40 });
    const started = Date.now();
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("timeouts, aborts and broken streams", () => {
  test("aborts a hanging request and reports a timeout ApiError", async () => {
    const transport = new MockTransport([hang]);
    const client = createClient({ fetch: transport.fetch, timeoutMs: 10, maxRetries: 0 });

    const error = await client.listResourceGroups({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect((error as ApiError).message).toContain("timed out");
  });

  test("retries after a timeout and then succeeds", async () => {
    const transport = new MockTransport([hang, jsonResponse({ value: [RESOURCE_GROUP] })]);
    const client = createClient({ fetch: transport.fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(transport.calls.length).toBe(2);
  });

  test("retries a truncated response stream and then succeeds", async () => {
    const transport = new MockTransport([truncatedStream, jsonResponse({ value: [] })]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(transport.calls.length).toBe(2);
  });

  test("surfaces a truncated stream once retries are exhausted", async () => {
    const transport = new MockTransport([truncatedStream, truncatedStream]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("stream truncated");
  });
});

describe("malformed and empty payloads", () => {
  test("throws an ApiError on malformed JSON with a 200 status", async () => {
    const transport = new MockTransport([rawResponse("{not json")]);
    const client = createClient({ fetch: transport.fetch });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("treats an empty 204 body as undefined", async () => {
    const transport = new MockTransport([emptyResponse(204)]);
    const client = createClient({ fetch: transport.fetch });
    const result = await client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result).toBeUndefined();
  });

  test("treats an empty 200 body as undefined", async () => {
    const transport = new MockTransport([emptyResponse(200)]);
    const client = createClient({ fetch: transport.fetch });
    const result = await client.getResourceById({ resourceId: "/subscriptions/sub-1" });

    expect(result).toBeUndefined();
  });

  test("accepts a 202 for an asynchronous delete", async () => {
    const transport = new MockTransport([emptyResponse(202)]);
    const client = createClient({ fetch: transport.fetch });
    await client.deleteDeployment({ subscriptionId: "sub-1", resourceGroupName: "rg-1", deploymentName: "dep-1" });

    expect(transport.calls[0]?.method).toBe("DELETE");
  });

  test("HEAD returns false on 404 and true on 204", async () => {
    const transport = new MockTransport([emptyResponse(404), emptyResponse(204)]);
    const client = createClient({ fetch: transport.fetch });

    expect(await client.checkResourceGroupExistence({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })).toBe(false);
    expect(await client.checkResourceGroupExistence({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })).toBe(true);
  });

  test("HEAD throws after exhausting a 500", async () => {
    const transport = new MockTransport([jsonResponse({ error: { code: "InternalServerError" } }, 500)]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 0 });

    await expect(
      client.checkDeploymentExistence({ subscriptionId: "sub-1", resourceGroupName: "rg-1", deploymentName: "dep-1" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});

interface CountingProvider extends TokenProvider {
  readonly calls: number;
}

function countingProvider(delayMs = 5): CountingProvider {
  let calls = 0;
  return {
    get calls(): number {
      return calls;
    },
    async getToken(): Promise<OAuthToken> {
      calls++;
      const issued = calls;
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      return { accessToken: `token-${issued}`, tokenType: "Bearer" };
    },
  };
}

describe("OAuth refresh races", () => {
  test("single-flight refresh shares one token across concurrent requests", async () => {
    const provider = countingProvider();
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await Promise.all(
      Array.from({ length: 8 }, () => client.listResourceGroups({ subscriptionId: "sub-1" }))
    );

    expect(provider.calls).toBe(1);
    expect(transport.calls.length).toBe(8);
    for (const call of transport.calls) {
      expect(call.headers.authorization).toBe("Bearer token-1");
    }
  });

  test("reuses a cached token for sequential requests", async () => {
    const provider = countingProvider(0);
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await client.listResourceGroups({ subscriptionId: "sub-1" });
    await client.listResourceGroups({ subscriptionId: "sub-1" });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(provider.calls).toBe(1);
  });

  test("refreshes once after a 401 and replays the request", async () => {
    const provider = countingProvider(0);
    const transport = new MockTransport([
      jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401),
      jsonResponse({ value: [RESOURCE_GROUP] }),
    ]);
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(provider.calls).toBe(2);
    expect(transport.calls[1]?.headers.authorization).toBe("Bearer token-2");
  });

  test("does not stampede the token endpoint when concurrent requests all get 401", async () => {
    const provider = countingProvider(10);
    const transport = new MockTransport().setFallback((call) =>
      call.headers.authorization === "Bearer token-1"
        ? jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401)
        : jsonResponse({ value: [] })
    );
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await Promise.all(
      Array.from({ length: 4 }, () => client.listResourceGroups({ subscriptionId: "sub-1" }))
    );

    expect(provider.calls).toBeLessThanOrEqual(2);
    expect(provider.calls).toBeGreaterThanOrEqual(1);
  });

  test("refreshes a token whose expiry has passed", async () => {
    let calls = 0;
    const provider: TokenProvider = {
      getToken: (): OAuthToken => {
        calls++;
        return { accessToken: `token-${calls}`, expiresAt: calls === 1 ? Date.now() - 1000 : Date.now() + 60_000 };
      },
    };
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await client.listResourceGroups({ subscriptionId: "sub-1" });
    await client.listResourceGroups({ subscriptionId: "sub-1" });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(calls).toBe(2);
    expect(client.getToken()?.accessToken).toBe("token-2");
  });

  test("propagates a token provider failure", async () => {
    const provider: TokenProvider = {
      getToken: () => Promise.reject(new Error("token endpoint down")),
    };
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("token endpoint down");
    expect(transport.calls.length).toBe(0);
  });

  test("rejects an empty access token from the provider", async () => {
    const provider: TokenProvider = { getToken: () => ({ accessToken: "" }) };
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("empty access token");
  });

  test("does not retry a 401 when no token provider is configured", async () => {
    const transport = new MockTransport([jsonResponse({ error: { code: "Unauthorized" } }, 401)]);
    const client = createClient({ fetch: transport.fetch, baseDelayMs: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(transport.calls.length).toBe(1);
  });

  test("rejects a token containing CRLF header injection", async () => {
    const provider: TokenProvider = { getToken: () => ({ accessToken: "abc\r\nx-evil: 1" }) };
    const transport = new MockTransport().setFallback(() => jsonResponse({ value: [] }));
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow();
    expect(transport.calls.length).toBe(0);
  });
});

describe("MCP chaos dispatch", () => {
  test("MCP handler retries a 429 with a token provider", async () => {
    const provider = countingProvider(0);
    const transport = new MockTransport([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [RESOURCE_GROUP] }),
    ]);
    const tools = createTools({ fetch: transport.fetch, baseDelayMs: 1, tokenProvider: provider });
    const entry = tools.find((item) => item.name === "resource_groups_list");
    expect(entry).toBeDefined();
    if (!entry) {
      return;
    }

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [RESOURCE_GROUP] });
    expect(transport.calls.length).toBe(2);
    expect(transport.calls[0]?.headers.authorization).toBe("Bearer token-1");
  });

  test("MCP handler refreshes the token after a 401", async () => {
    const provider = countingProvider(0);
    const transport = new MockTransport([
      jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401),
      jsonResponse(RESOURCE_GROUP),
    ]);
    const tools = createTools({ fetch: transport.fetch, tokenProvider: provider });
    const entry = tools.find((item) => item.name === "resource_groups_get");
    expect(entry).toBeDefined();
    if (!entry) {
      return;
    }

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual(RESOURCE_GROUP);
    expect(provider.calls).toBe(2);
  });

  test("MCP handler surfaces a timeout as an ApiError", async () => {
    const transport = new MockTransport([hang]);
    const tools = createTools({ fetch: transport.fetch, timeoutMs: 10, maxRetries: 0 });
    const entry = tools.find((item) => item.name === "resource_groups_list");
    expect(entry).toBeDefined();
    if (!entry) {
      return;
    }

    await expect(entry.handler({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("MCP handler rejects a path-traversal resource name before any request", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const tools = createTools({ fetch: transport.fetch });
    const entry = tools.find((item) => item.name === "resources_get");
    expect(entry).toBeDefined();
    if (!entry) {
      return;
    }

    await expect(
      entry.handler({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        resourceProviderNamespace: "Microsoft.Compute",
        parentResourcePath: "virtualMachines",
        resourceType: "extensions",
        resourceName: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(transport.calls.length).toBe(0);
  });
});

describe("hostile input hardening", () => {
  test("keeps the management origin when a resource id tries to escape it", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const client = createClient({ fetch: transport.fetch });
    await client.getResourceById({ resourceId: "//evil.test/subscriptions/sub-1" });

    const url = new URL(transport.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("does not pollute Object.prototype from a crafted JSON response", async () => {
    const transport = new MockTransport([rawResponse('{"__proto__":{"polluted":true},"value":[]}')]);
    const client = createClient({ fetch: transport.fetch });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    const probe: { polluted?: boolean } = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("rejects encoded traversal sequences in path parameters", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const client = createClient({ fetch: transport.fetch });

    await expect(
      client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg%2e%2e" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg\\..\\x" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(transport.calls.length).toBe(0);
  });

  test("rejects CRLF header injection from client headers", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const client = createClient({ fetch: transport.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const client = createClient({ fetch: transport.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });

  test("rejects a missing path parameter before any request", async () => {
    const transport = new MockTransport().setFallback(() => jsonResponse({}));
    const client = new ResourceManagementClient({ fetch: transport.fetch });

    await expect(client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "" })).rejects.toThrow(
      "resourceGroupName is required"
    );
    expect(transport.calls.length).toBe(0);
  });
});
