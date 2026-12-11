import { afterAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_TABLE,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createTools,
  getTool,
  pathParams,
  toolName,
} from "../src/index";

interface Seen {
  method: string;
  path: string;
  query: string;
  auth: string;
  body: string;
}

const seen: Seen[] = [];
let retryHits = 0;

const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const url = new URL(req.url);
    const body = await req.text();
    seen.push({
      method: req.method,
      path: url.pathname,
      query: url.search,
      auth: req.headers.get("authorization") ?? "",
      body,
    });
    if (url.pathname.endsWith("/sourcecontrols") && retryHits < 2) {
      retryHits += 1;
      return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
    }
    if (url.pathname.endsWith("/serverfarms/broken")) {
      return new Response(JSON.stringify({ error: "boom" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.pathname.endsWith("/csrs/bad")) {
      return new Response("{not json", { headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ ok: true, path: url.pathname, method: req.method }), {
      headers: { "content-type": "application/json" },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

function newClient(): OrchidClient {
  return new OrchidClient({ baseUrl, token: "test-token", apiVersion: "2015-08-01", maxRetries: 3, baseDelayMs: 1 });
}

describe("endpoint parity", () => {
  test("SDK_ENDPOINTS mirrors the whole table exactly once per operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBe(295);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}")).toBe(true);
  });

  test("MCP_TOOLS covers every endpoint with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(keys.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path parameters are derived from the path template", () => {
    expect(pathParams("/a/{x}/b/{y}")).toEqual(["x", "y"]);
    expect(getTool("doesNotExist")).toBeUndefined();
    const real = MCP_TOOLS.find((t) => t.path === "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}");
    expect(real?.inputSchema.safeParse({ sourceControlType: "github" }).success).toBe(true);
    expect(real?.inputSchema.safeParse({ sourceControlType: 5 }).success).toBe(false);
  });
});

describe("SDK requests", () => {
  test("GET fills path parameters, api-version and the bearer token", async () => {
    const client = newClient();
    const path = "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}";
    const res = (await client.get(path, { pathParams: { sourceControlType: "github" } })) as { ok: boolean };
    expect(res.ok).toBe(true);
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/providers/Microsoft.Web/sourcecontrols/github");
    expect(last?.query).toContain("api-version=2015-08-01");
    expect(last?.auth).toBe("Bearer test-token");
  });

  test("PUT serialises the JSON body and extra query parameters", async () => {
    const client = newClient();
    const path =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}";
    await client.put(path, {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", name: "plan" },
      query: { allowPendingState: true },
      body: { sku: "S1" },
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan");
    expect(last?.query).toContain("allowPendingState=true");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ sku: "S1" });
  });

  test("DELETE and POST helpers hit the right verb", async () => {
    const client = newClient();
    await client.del("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}", {
      pathParams: { subscriptionId: "s", resourceGroupName: "r", name: "c" },
    });
    await client.post("/subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability", {
      pathParams: { subscriptionId: "s" },
      body: { name: "x" },
    });
    expect(seen.slice(-2).map((s) => s.method)).toEqual(["DELETE", "POST"]);
  });

  test("unknown operations are rejected before any network call", async () => {
    const client = newClient();
    await expect(client.call("BREW", "/nope")).rejects.toThrow("Unknown operation");
  });

  test("absolute-looking paths stay on the configured origin (SSRF)", () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1/evil" });
    expect(client.buildUrl("http://attacker.example/x").origin).toBe("http://127.0.0.1:1");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.com" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("resilience", () => {
  test("429 responses are retried with backoff", async () => {
    retryHits = 0;
    const client = newClient();
    const res = (await client.call("GET", "/providers/Microsoft.Web/sourcecontrols")) as { ok: boolean };
    expect(res.ok).toBe(true);
    expect(retryHits).toBe(2);
  });

  test("server errors surface as ApiError with status and body", async () => {
    const client = newClient();
    const path = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}";
    const error = await client
      .get(path, { pathParams: { subscriptionId: "s", resourceGroupName: "r", name: "broken" } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).body).toEqual({ error: "boom" });
  });

  test("malformed JSON is returned as raw text instead of throwing", async () => {
    const client = newClient();
    const path = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/csrs/{name}";
    const res = await client.get(path, { pathParams: { subscriptionId: "s", resourceGroupName: "r", name: "bad" } });
    expect(res).toBe("{not json");
  });

  test("CRLF header injection is rejected", async () => {
    const client = new OrchidClient({ baseUrl, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.get("/providers/Microsoft.Web/sourcecontrols")).rejects.toThrow("CRLF");
  });
});

describe("MCP handlers", () => {
  test("a tool handler executes the underlying SDK call", async () => {
    const tools = createTools({ baseUrl, token: "mcp-token" });
    const tool = tools.find((t) => t.path === "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ sourceControlType: "bitbucket" }).success).toBe(true);
    const result = (await tool?.handler({ sourceControlType: "bitbucket" })) as { path: string };
    expect(result.path).toBe("/providers/Microsoft.Web/sourcecontrols/bitbucket");
    expect(seen[seen.length - 1]?.auth).toBe("Bearer mcp-token");
  });

  test("tool names are unique and camel-cased from operation ids", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    expect(toolName(["GET", "/x", "Provider_GetPublishingUser"])).toBe("providerGetPublishingUser");
  });
});
