import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IntuneClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const collection = { value: [{ id: "1", name: "first" }], nextlink: "https://next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    expect(keys).toContain("GET /providers/Microsoft.Intune/locations");
    expect(keys).toContain(
      "POST /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}/wipe"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("IntuneClient", () => {
  test("getLocations builds the versioned URL and decodes a collection", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch });
    const result = await client.getLocations();
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Intune/locations");
    expect(url.searchParams.get("api-version")).toBe("2015-01-14-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApps forwards $filter, $top and $select query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.getApps("tenant.local", { filter: "platform eq 'ios'", top: 5, select: "id" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Intune/locations/tenant.local/apps");
    expect(url.searchParams.get("api-version")).toBe("custom-version");
    expect(url.searchParams.get("$filter")).toBe("platform eq 'ios'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("id");
  });

  test("path parameters are URI encoded and policy PUT sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "p1", properties: { friendlyName: "policy one" } })
    );
    const client = new IntuneClient({ fetch });
    const body = { properties: { friendlyName: "policy one", pin: "required" } };
    const created = await client.androidCreateOrUpdatePolicy("host name", "policy/one", body);
    expect(created.properties?.friendlyName).toBe("policy one");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Intune/locations/host%20name/androidPolicies/policy%2Fone"
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("wipeUserDevice issues a POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { value: "wiped" } }));
    const client = new IntuneClient({ fetch });
    const result = await client.wipeUserDevice("tenant", "user", "device-1");
    expect(result.properties?.value).toBe("wiped");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Intune/locations/tenant/users/user/devices/device-1/wipe"
    );
  });

  test("delete operations resolve with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IntuneClient({ fetch });
    await expect(client.iosDeletePolicy("tenant", "policy")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new IntuneClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocations()).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new IntuneClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLocations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "Unauthorized", message: "bad token" }, 401)
    );
    const client = new IntuneClient({ fetch, maxRetries: 3 });
    await expect(client.getLocationByHostName()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IntuneClient({ fetch, maxRetries: 0 });
    await expect(client.getStatuses("tenant")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IntuneClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLocations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols before issuing a request", () => {
    const client = new IntuneClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Intune/locations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getLocations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new IntuneClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_locations");
    if (!tool) {
      throw new Error("get_locations tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("android policy tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "bad token" }, 401));
    const server = createMcpServer(new IntuneClient({ fetch }));
    const invalid = await server.callTool("android_create_or_update_mam_policy", {
      hostName: "tenant",
      policyName: "policy",
      body: { properties: { friendlyName: "x", unknownField: 1 } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("android_create_or_update_mam_policy", {
      hostName: "tenant",
      policyName: "policy",
      body: { properties: { friendlyName: "x" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new IntuneClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
  });
});
