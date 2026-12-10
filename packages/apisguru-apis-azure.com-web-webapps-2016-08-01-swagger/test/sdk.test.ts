import { describe, expect, it } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  expandPath,
  toToolName,
  type FetchLike,
} from "../src/index";

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | null;
}

function recorder(responses: readonly Response[], calls: Call[]): FetchLike {
  let index = 0;
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    const response = responses[index] ?? responses[responses.length - 1];
    index += 1;
    if (!response) {
      throw new Error("no mock response queued");
    }
    return response;
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SITE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}";
const SITE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", name: "app" };

describe("catalog", () => {
  it("exposes a unique endpoint manifest where every operationId is distinct", () => {
    expect(SDK_ENDPOINTS.length).toBe(311);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "WebApps_Get" && e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "WebApps_DeleteSlot" && e.method === "DELETE")).toBe(true);
  });

  it("derives stable snake_case tool names", () => {
    expect(toToolName("WebApps_CreateOrUpdate")).toBe("web_apps_create_or_update");
    expect(toToolName("WebApps_List")).toBe("web_apps_list");
  });
});

describe("path expansion", () => {
  it("substitutes and encodes every placeholder", () => {
    expect(expandPath(SITE_PATH, { subscriptionId: "sub 1", resourceGroupName: "rg-1", name: "app" })).toBe(
      "/subscriptions/sub%201/resourceGroups/rg-1/providers/Microsoft.Web/sites/app"
    );
  });

  it("rejects missing and traversal-prone values", () => {
    expect(() => expandPath(SITE_PATH, { subscriptionId: "s", resourceGroupName: "rg" })).toThrow(
      "Missing path parameter: name"
    );
    expect(() => expandPath(SITE_PATH, { subscriptionId: "s", resourceGroupName: "rg", name: "../evil" })).toThrow(
      "Invalid path parameter value for name"
    );
    expect(() => expandPath(SITE_PATH, { subscriptionId: "s", resourceGroupName: "rg", name: "a/b" })).toThrow(
      "Invalid path parameter value for name"
    );
  });
});

describe("SDK requests", () => {
  it("sends method, bearer auth, query parameters and returns parsed JSON", async () => {
    const calls: Call[] = [];
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      apiKey: "secret-token",
      fetch: recorder([json({ value: [{ name: "app" }] })], calls),
    });

    const result = await client.request<{ value: { name: string }[] }>("GET", SITE_PATH, {
      path: SITE_PARAMS,
      query: { "api-version": "2016-08-01", ignored: undefined, empty: "" },
    });

    expect(result.value[0]?.name).toBe("app");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers["authorization"]).toBe("Bearer secret-token");
    expect(call?.headers["accept"]).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/sites/app");
    expect(url.searchParams.get("api-version")).toBe("2016-08-01");
    expect(url.searchParams.has("ignored")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  it("serialises JSON bodies for write operations", async () => {
    const calls: Call[] = [];
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      fetch: recorder([json({ id: "site-1" })], calls),
    });

    await client.request("PUT", SITE_PATH, {
      path: SITE_PARAMS,
      body: { location: "westus", properties: { enabled: true } },
    });

    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ location: "westus", properties: { enabled: true } });
  });

  it("retries 429 responses using Retry-After and then succeeds", async () => {
    const calls: Call[] = [];
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: recorder([json({ error: "throttled" }, 429, { "Retry-After": "0.001" }), json({ ok: true })], calls),
    });

    const result = await client.request<{ ok: boolean }>("GET", "/sites");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("raises ApiError with status and body for non-retryable failures", async () => {
    const calls: Call[] = [];
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      fetch: recorder([json({ message: "not found" }, 404)], calls),
    });

    const error = await client.request("GET", "/sites").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ message: "not found" });
  });

  it("blocks header injection and dispatches catalogued operations by operationId", async () => {
    const calls: Call[] = [];
    await expect(
      new OrchidClient({
        baseUrl: "https://example.test",
        headers: { "X-Test": "value\r\nInjected: 1" },
        fetch: recorder([json({})], calls),
      }).request("GET", "/sites")
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const client = new OrchidClient({
      baseUrl: "https://example.test",
      fetch: recorder([json({ name: "app" })], calls),
    });
    const site = await client.call("WebApps_Get", { path: SITE_PARAMS });
    expect(site).toEqual({ name: "app" });
    await expect(client.call("Unknown_Operation")).rejects.toThrow("Unknown operationId: Unknown_Operation");
  });
});

describe("MCP tools", () => {
  it("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    const server = createMcpServer(new OrchidClient());
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of server.tools) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknown: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: {}, query: {} }).success).toBe(true);
    }
  });

  it("executes the get_site tool through the SDK client", async () => {
    const calls: Call[] = [];
    const server = createMcpServer(
      new OrchidClient({ baseUrl: "https://example.test", fetch: recorder([json({ name: "app" })], calls) })
    );

    const result = await server.callTool("web_apps_get", {
      path: SITE_PARAMS,
      query: { "api-version": "2016-08-01" },
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "app" }));
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-08-01");
  });

  it("reports unknown tools, invalid input and upstream failures as error results", async () => {
    const server = createMcpServer(
      new OrchidClient({ baseUrl: "https://example.test", fetch: recorder([json({ message: "boom" }, 500)], []) })
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);

    const invalid = await server.callTool("web_apps_get", { unexpected: true });
    expect(invalid.isError).toBe(true);

    const failed = await server.callTool("web_apps_list", {
      path: { subscriptionId: "sub" },
      query: { "api-version": "2016-08-01" },
    });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("500:")).toBe(true);
  });
});
