import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createMcpTools } from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  headers: Headers;
  body: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

function lastRequest(): Recorded {
  const entry = recorded[recorded.length - 1];
  if (!entry) {
    throw new Error("no request recorded");
  }
  return entry;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });

      if (url.pathname.endsWith("/subscriptions") && request.method === "GET") {
        return Response.json({ value: [{ id: "/sub/1", name: "sub-1" }], nextLink: null });
      }
      if (url.pathname.endsWith("/listSecrets")) {
        return Response.json({ primaryKey: "p-key", secondaryKey: "s-key" });
      }
      if (url.pathname.endsWith("/regeneratePrimaryKey") || url.pathname.endsWith("/regenerateSecondaryKey")) {
        return new Response(null, { status: 204 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"tag-1\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return Response.json({ id: "/sub/1", name: "sub-1", properties: { state: "active" } });
      }
      if (request.method === "GET") {
        return Response.json({ id: "/sub/1", name: "sub-1", properties: { state: "active" } });
      }
      return new Response("boom", { status: 503, headers: { "Retry-After": "0" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

const scope = {
  subscriptionId: "0000-1111",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

describe("SDK", () => {
  test("SDK_ENDPOINTS covers all nine OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/listSecrets"
    );
  });

  test("subscriptionList sends filter, top, skip and api-version", async () => {
    const client = new OrchidClient({ baseUrl, bearerToken: "tok-123" });
    const result = (await client.subscriptionList({ ...scope, filter: "state eq 'active'", top: 5, skip: 2 })) as {
      value: unknown[];
    };
    expect(result.value.length).toBe(1);
    const req = lastRequest();
    expect(req.method).toBe("GET");
    expect(req.pathname).toBe(
      "/subscriptions/0000-1111/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/subscriptions"
    );
    const query = new URLSearchParams(req.search);
    expect(query.get("$filter")).toBe("state eq 'active'");
    expect(query.get("$top")).toBe("5");
    expect(query.get("$skip")).toBe("2");
    expect(query.get("api-version")).toBe("2023-09-01-preview");
    expect(req.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("subscriptionGetEntityTag issues HEAD against the entity path", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.subscriptionGetEntityTag({ ...scope, sid: "sub-1" });
    const req = lastRequest();
    expect(req.method).toBe("HEAD");
    expect(req.pathname.endsWith("/subscriptions/sub-1")).toBe(true);
  });

  test("subscriptionCreateOrUpdate sends JSON body and If-Match header", async () => {
    const client = new OrchidClient({ baseUrl });
    const created = await client.subscriptionCreateOrUpdate({
      ...scope,
      sid: "sub-1",
      ifMatch: "*",
      notify: true,
      body: { properties: { displayName: "orchid" } },
    });
    expect(created.properties?.state).toBe("active");
    const req = lastRequest();
    expect(req.method).toBe("PUT");
    expect(req.headers.get("If-Match")).toBe("*");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(req.body ?? "{}")).toEqual({ properties: { displayName: "orchid" } });
  });

  test("subscriptionDelete and key regeneration accept 204 responses", async () => {
    const client = new OrchidClient({ baseUrl });
    const deleted = await client.subscriptionDelete({ ...scope, sid: "sub-1", ifMatch: "\"tag-1\"" });
    expect(deleted).toBeUndefined();
    expect(lastRequest().method).toBe("DELETE");
    await client.subscriptionRegeneratePrimaryKey({ ...scope, sid: "sub-1" });
    expect(lastRequest().pathname.endsWith("/regeneratePrimaryKey")).toBe(true);
    await client.subscriptionRegenerateSecondaryKey({ ...scope, sid: "sub-1" });
    expect(lastRequest().pathname.endsWith("/regenerateSecondaryKey")).toBe(true);
  });

  test("retries a 503 response before succeeding", async () => {
    const responses = [new Response("busy", { status: 503 }), Response.json({ ok: true })];
    let calls = 0;
    const client = new OrchidClient({
      baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => {
        const next = responses[calls] ?? Response.json({ ok: true });
        calls += 1;
        return next;
      },
    });
    const result = (await client.subscriptionGet({ ...scope, sid: "sub-1" })) as unknown as { ok: boolean };
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
  });

  test("throws ApiError on a non-retryable status", async () => {
    const client = new OrchidClient({
      baseUrl,
      maxRetries: 0,
      fetch: async () => new Response("denied", { status: 403 }),
    });
    const failure = client.subscriptionGet({ ...scope, sid: "sub-1" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path parameters that attempt traversal", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.subscriptionGet({ ...scope, sid: "../etc" })).rejects.toThrow();
  });
});

describe("MCP", () => {
  test("every tool exposes a Zod schema with safeParse and a handler", () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    expect(tools.length).toBe(9);
    for (const tool of tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("subscription_list_secrets handler returns the key pair", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "Subscription_ListSecrets");
    if (!tool) {
      throw new Error("missing listSecrets tool");
    }
    const result = await tool.handler({ ...scope, sid: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("p-key");
  });

  test("tool handler reports schema violations as an error result", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "Subscription_Get");
    if (!tool) {
      throw new Error("missing get tool");
    }
    const result = await tool.handler({ subscriptionId: "x" });
    expect(result.isError).toBe(true);
  });
});
