import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys.length).toBe(76);
    expect(new Set(keys).size).toBe(76);
    expect(keys).toContain("GET /androidenterprise/v1/enterprises");
    expect(keys).toContain("POST /androidenterprise/v1/enterprises/acknowledgeNotificationSet");
    expect(keys).toContain("GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}");
    expect(keys).toContain("DELETE /androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}");
    expect(keys).toContain("GET /androidenterprise/v1/permissions/{permissionId}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists enterprises with the required domain query parameter", async () => {
    const payload = { enterprise: [{ id: "ent-1", name: "Example, Inc." }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.androidenterpriseEnterprisesList({ domain: "example.com" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://androidenterprise.googleapis.com/androidenterprise/v1/enterprises?domain=example.com"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "w1" }));
    const client = createClient({ fetch });
    await client.androidenterpriseWebappsGet("ent 1", "app:com.google.android.gm");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/androidenterprise/v1/enterprises/ent%201/webApps/app%3Acom.google.android.gm");
  });

  test("sends JSON bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "page-1" }));
    const client = new OrchidClient({ fetch });
    await client.androidenterpriseStorelayoutpagesInsert("ent-1", { name: [{ locale: "en-US", text: "Games" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: [{ locale: "en-US", text: "Games" }] });
  });

  test("adds the bearer token and API key to requests", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-value", apiKey: "key-value" });
    await client.androidenterpriseDevicesGet("ent-1", "user-1", "device-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("key-value");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "value\r\nInjected: 1" } });
    await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("throws for missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps")).rejects.toThrow(
      "Missing path parameter: enterpriseId"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ device: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.androidenterpriseDevicesList("ent-1", "user-1")).resolves.toEqual({ device: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.androidenterpriseProductsList("ent-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.androidenterpriseEnterprisesGet("ent-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.androidenterprisePermissionsGet("perm-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.androidenterpriseEnterprisesGet("ent-1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and keeps absolute URLs on the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/androidenterprise/v1/enterprises")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("https://evil.test/androidenterprise/v1/enterprises");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/https://evil.test/androidenterprise/v1/enterprises");
    expect(url.protocol).toBe("https:");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(SDK_ENDPOINTS.length);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.length).toBe(76);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameter tools reject inputs missing required parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path.endsWith("/webApps/{webAppId}") && entry.method === "GET");
    if (!tool) {
      throw new Error("webApps get tool missing");
    }
    expect(tool.inputSchema.safeParse({ enterpriseId: "ent-1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ enterpriseId: "ent-1", webAppId: "w-1" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ permission: [{ permissionId: "p1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "androidenterprise_permissions_get");
    if (!tool) {
      throw new Error("permissions get tool missing");
    }
    const result = await tool.handler({ permissionId: "p1", query: { language: "en-US" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"permission":[{"permissionId":"p1"}]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/androidenterprise/v1/permissions/p1");
    expect(url.searchParams.get("language")).toBe("en-US");
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("androidenterprise_enterprises_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("androidenterprise_enterprises_get", { enterpriseId: "ent-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(76);
  });
});
