/**
 * Mock-HTTP tests for the Otoroshi Admin API SDK and MCP server.
 *
 * Every test starts a real `Bun.serve` server on port 0, so the SDK is
 * exercised through genuine `fetch` calls instead of a stubbed transport.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  OtoroshiApiError,
  OtoroshiClient,
  SDK_ENDPOINTS,
  SecurityError,
  callMcpTool,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string | null;
}

interface GetEcho {
  method: string;
  path: string;
}

interface BodyEcho {
  echoed: unknown;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";
let attempts = 0;
let unauthorizedHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const text = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: text,
        auth: request.headers.get("Authorization"),
      });

      if (url.pathname === "/slow") {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return Response.json({ slow: true });
      }
      if (url.pathname === "/flaky") {
        attempts += 1;
        if (attempts === 1) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, attempts });
      }
      if (url.pathname === "/locked") {
        unauthorizedHits += 1;
        if (request.headers.get("Authorization") !== "Bearer fresh") {
          return new Response("unauthorized", { status: 401 });
        }
        return Response.json({ ok: true });
      }
      if (url.pathname === "/broken") {
        return new Response("{not json", { status: 200 });
      }
      if (request.method === "POST" || request.method === "PUT" || request.method === "PATCH") {
        return Response.json({ echoed: text.length === 0 ? null : JSON.parse(text) });
      }
      return Response.json({ method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every spec operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(102);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(102);
    expect(keys.has("GET /api/apikeys")).toBe(true);
    expect(keys.has("DELETE /api/groups/{groupId}/apikeys/{clientId}/quotas")).toBe(true);
    expect(keys.has("GET /health")).toBe(true);
    expect(keys.has("GET /new/service")).toBe(true);
  });
});

describe("OtoroshiClient", () => {
  test("performs a GET and sends basic auth", async () => {
    const client = new OtoroshiClient({ baseUrl, clientId: "id", clientSecret: "secret", maxRetries: 0 });
    const call = (client as unknown as { allApiKeys: () => Promise<GetEcho> }).allApiKeys;
    const result = await call.call(client);
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/api/apikeys");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.auth).toBe(`Basic ${btoa("id:secret")}`);
  });

  test("substitutes path parameters and query strings", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    const call = (client as unknown as { apiKey: (options: unknown) => Promise<GetEcho> }).apiKey;
    const result = await call.call(client, {
      pathParams: { serviceId: "svc 1", clientId: "key/2" },
      query: { page: 2, verbose: true, skip: undefined },
    });
    expect(result.path).toBe("/api/services/svc%201/apikeys/key%2F2");
    const last = recorded[recorded.length - 1];
    expect(last?.query).toBe("?page=2&verbose=true");
  });

  test("sends JSON bodies for write operations", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    const call = (client as unknown as { createGroup: (options: unknown) => Promise<BodyEcho> }).createGroup;
    const result = await call.call(client, { body: { name: "g", id: "g-1" } });
    expect(result.echoed).toEqual({ name: "g", id: "g-1" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/api/groups");
  });

  test("retries a 503 honouring Retry-After", async () => {
    attempts = 0;
    const client = new OtoroshiClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean; attempts: number }>("GET", "/flaky");
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
  });

  test("refreshes auth once after a 401", async () => {
    unauthorizedHits = 0;
    let refreshes = 0;
    const client = new OtoroshiClient({
      baseUrl,
      token: "stale",
      maxRetries: 0,
      onUnauthorized: async () => {
        refreshes += 1;
        return "Bearer fresh";
      },
    });
    const result = await client.request<{ ok: boolean }>("GET", "/locked");
    expect(result.ok).toBe(true);
    expect(refreshes).toBe(1);
    expect(unauthorizedHits).toBe(2);
  });

  test("throws a typed error with status and parsed body", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/locked")).rejects.toBeInstanceOf(OtoroshiApiError);
    try {
      await client.request("GET", "/locked");
    } catch (err) {
      expect(err instanceof OtoroshiApiError).toBe(true);
      expect((err as OtoroshiApiError).status).toBe(401);
      expect((err as OtoroshiApiError).body).toBe("unauthorized");
    }
  });

  test("returns raw text when the body is not JSON", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/broken")).resolves.toBe("{not json");
  });

  test("rejects traversal, origin escapes and header injection", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/../etc/passwd")).rejects.toBeInstanceOf(SecurityError);
    await expect(client.request("GET", "//evil.example/x")).rejects.toBeInstanceOf(SecurityError);
    await expect(
      client.request("GET", "/api/apikeys", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toBeInstanceOf(SecurityError);
    const polluting = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    await expect(client.request("POST", "/api/groups", { body: polluting })).rejects.toBeInstanceOf(SecurityError);
  });

  test("aborts an in-flight call when the caller signal fires", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0, timeoutMs: 10_000 });
    const controller = new AbortController();
    const pending = client.request("GET", "/slow", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toBeDefined();
  });

  test("aborts when the per-attempt timeout elapses", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0, timeoutMs: 5 });
    await expect(client.request("GET", "/slow")).rejects.toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(102);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(102);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
  });

  test("derives path parameter schemas from the path template", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.path === "/api/services/{serviceId}/apikeys/{clientId}");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ pathParams: { serviceId: "s", clientId: "c" } }).success).toBe(true);
    expect(schema?.safeParse({ pathParams: { serviceId: "s" } }).success).toBe(false);
    expect(schema?.safeParse({ pathParams: { serviceId: "s", clientId: "c" }, extra: 1 }).success).toBe(false);
  });

  test("invokes a tool handler through the SDK", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    const result = (await callMcpTool("all_api_keys", {}, client)) as GetEcho;
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/api/apikeys");
  });

  test("passes path params and bodies through the handler", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    const tool = MCP_TOOLS_BY_NAME.get("update_service");
    expect(tool).toBeDefined();
    const result = (await tool?.handler({ pathParams: { serviceId: "svc" }, body: { enabled: true } }, client)) as BodyEcho;
    expect(result.echoed).toEqual({ enabled: true });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/api/services/svc");
  });

  test("rejects unknown tools and invalid arguments", async () => {
    const client = new OtoroshiClient({ baseUrl, maxRetries: 0 });
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow();
    const tool = MCP_TOOLS_BY_NAME.get("service");
    expect(tool).toBeDefined();
    const missingParam = tool?.inputSchema.safeParse({ pathParams: {} });
    expect(missingParam?.success).toBe(false);
    const unknownKey = tool?.inputSchema.safeParse({ pathParams: { serviceId: "s" }, bogus: true });
    expect(unknownKey?.success).toBe(false);
  });
});
