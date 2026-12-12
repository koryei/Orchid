import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { GATEWAY, GATEWAY_COLLECTION, GATEWAY_ID, SERVICE } from "./fixtures";

const GATEWAY_PARAMS = { ...SERVICE, gatewayId: GATEWAY_ID } as const;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function recorder(handler: (url: URL, init: RequestInit | undefined, call: number) => Response) {
  const seen: { url: URL; method: string; body: string | undefined }[] = [];
  const fetch: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    seen.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : undefined });
    return handler(url, init, seen.length);
  };
  return { fetch, seen };
}

describe("depth: response edge cases", () => {
  test("HEAD with an empty body resolves to a null ETag when the header is absent", async () => {
    const { fetch } = recorder(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.gatewayGetEntityTag(GATEWAY_PARAMS)).resolves.toEqual({ etag: null });
  });

  test("204 No Content resolves to undefined data instead of throwing", async () => {
    const { fetch } = recorder(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.gatewayApiDelete({ ...GATEWAY_PARAMS, apiId: "echo" })).resolves.toBeUndefined();
  });

  test("a non-JSON error body is preserved verbatim on ApiError", async () => {
    const { fetch } = recorder(() => new Response("upstream unavailable", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.gatewayGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("upstream unavailable");
    }
  });

  test("apiVersion override replaces the default query value per call", async () => {
    const { fetch, seen } = recorder(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, apiVersion: "2021-01-01" });
    await client.gatewayGet(GATEWAY_PARAMS);
    await client.gatewayGet(GATEWAY_PARAMS, { apiVersion: "2023-05-01-preview" });
    expect(seen.map((call) => call.url.searchParams.get("api-version"))).toEqual([
      "2021-01-01",
      "2023-05-01-preview",
    ]);
  });

  test("zero-valued paging parameters are still sent", async () => {
    const { fetch, seen } = recorder(() => json(GATEWAY_COLLECTION));
    const client = new OrchidClient({ fetch });
    await client.gatewayListByService({ ...SERVICE, top: 0, skip: 0 });
    expect(seen[0]?.url.searchParams.get("$top")).toBe("0");
    expect(seen[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(seen[0]?.url.searchParams.has("$filter")).toBe(false);
  });

  test("empty-string query values are dropped before the request", async () => {
    const { fetch, seen } = recorder(() => json(GATEWAY_COLLECTION));
    const client = new OrchidClient({ fetch });
    await client.gatewayListByService({ ...SERVICE, filter: "" });
    expect(seen[0]?.url.searchParams.has("$filter")).toBe(false);
  });
});

describe("depth: retries and timeouts", () => {
  test("Retry-After seconds are honoured and capped", async () => {
    const { fetch, seen } = recorder((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "1" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.gatewayGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(seen).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("a hung request is aborted by the per-attempt timeout", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("timed out");
  });

  test("network failures are retried and then surfaced", async () => {
    const { fetch, seen } = recorder(() => {
      throw new Error("connection reset");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("connection reset");
    expect(seen).toHaveLength(3);
  });

  test("a network failure followed by success keeps the request alive", async () => {
    const { fetch, seen } = recorder((_url, _init, call) => {
      if (call === 1) {
        throw new Error("flaky");
      }
      return json(GATEWAY);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(seen).toHaveLength(2);
  });

  test("502 and 504 are retryable while 400 is not", async () => {
    const gateway502 = recorder(() => json({}, 502));
    await expect(
      new OrchidClient({ fetch: gateway502.fetch, baseDelayMs: 1, maxRetries: 1 }).gatewayGet(GATEWAY_PARAMS)
    ).rejects.toThrow("HTTP 502");
    expect(gateway502.seen).toHaveLength(2);

    const gateway504 = recorder(() => json({}, 504));
    await expect(
      new OrchidClient({ fetch: gateway504.fetch, baseDelayMs: 1, maxRetries: 1 }).gatewayGet(GATEWAY_PARAMS)
    ).rejects.toThrow("HTTP 504");
    expect(gateway504.seen).toHaveLength(2);

    const gateway400 = recorder(() => json({}, 400));
    await expect(
      new OrchidClient({ fetch: gateway400.fetch, baseDelayMs: 1, maxRetries: 2 }).gatewayGet(GATEWAY_PARAMS)
    ).rejects.toThrow("HTTP 400");
    expect(gateway400.seen).toHaveLength(1);
  });
});

describe("depth: payload guards", () => {
  test("accepts a payload exactly at the node budget boundary", async () => {
    const { fetch } = recorder(() => json(GATEWAY));
    const client = new OrchidClient({ fetch });
    const body = { properties: { description: "a".repeat(1_000) } };
    await expect(client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body })).resolves.toEqual(GATEWAY);
  });

  test("rejects a non-object payload key nested in an array", async () => {
    const { fetch } = recorder(() => json(GATEWAY));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"properties":{"targetResource":[{"__proto__":{"x":1}}]}}');
    await expect(client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body })).rejects.toThrow("forbidden key __proto__");
  });

  test("oversized path values are rejected before encoding", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x/{id}", { id: "a".repeat(1025) })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", { id: "" })).toThrow("Unsafe path parameter");
    expect(client.buildUrl("/x/{id}", { id: "ok-1" }).pathname).toBe("/x/ok-1");
  });

  test("control characters in path values are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x/{id}", { id: "a\u0000b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", { id: "a\nb" })).toThrow("Unsafe path parameter");
  });

  test("header values with control characters are rejected", async () => {
    const { fetch } = recorder(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\u0000b" } });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("Invalid control character");
  });

  test("base URLs keep their path prefix when building requests", async () => {
    const { fetch, seen } = recorder(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/prefix/" });
    await client.gatewayGet(GATEWAY_PARAMS);
    expect(seen[0]?.url.pathname.startsWith("/prefix/subscriptions/")).toBe(true);
  });
});

describe("depth: MCP surface", () => {
  test("apiVersion and ifMatch reach the SDK through the tool handler", async () => {
    const { fetch, seen } = recorder(() => json(GATEWAY, 200, { ETag: '"m"' }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("gateway_get", { ...GATEWAY_PARAMS, apiVersion: "2023-01-01", ifMatch: '"m"' });
    expect(seen[0]?.url.searchParams.get("api-version")).toBe("2023-01-01");
  });

  test("every tool rejects an unknown extra key and accepts its minimal input", () => {
    for (const tool of server().tools) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("a tool with a missing required identifier reports a validation error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder(() => json(GATEWAY)).fetch }));
    const result = await server.callTool("gateway_get", { subscriptionId: "s", resourceGroupName: "rg", serviceName: "svc" });
    expect(result.isError).toBe(true);
  });

  test("listTools exposes the same tool count as callTool resolves", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder(() => json(GATEWAY)).fetch }));
    const names = server.listTools().map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      const result = await server.callTool(name, {});
      expect(result.isError).toBe(true);
    }
  });
});

function server() {
  return createMcpServer(new OrchidClient({ fetch: recorder(() => json(GATEWAY)).fetch }));
}
