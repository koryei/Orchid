import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const TOTAL_OPERATIONS = 49;
const SUB = "4385cf00-2d3a-425a-832f-f4285b1c9dce";
const GROUP = "GroupForEdgeAutomation";
const DEVICE = "testedgedevice";

const DEVICE_SCOPE = { subscriptionId: SUB, resourceGroupName: GROUP, deviceName: DEVICE };
const NAMED_SCOPE = { ...DEVICE_SCOPE, name: "smbshare" };

const SHARE = {
  id: `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/${DEVICE}/shares/smbshare`,
  name: "smbshare",
  properties: { accessProtocol: "SMB", dataPolicy: "Cloud", shareStatus: "Online" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(TOTAL_OPERATIONS);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(TOTAL_OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(TOTAL_OPERATIONS);
    expect(keys).toContain("GET /providers/Microsoft.DataBoxEdge/operations");
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares/{name}`
    );
  });

  test("every row splits into a method, a rooted path and an operation id", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^[A-Z]+$/);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.DataBoxEdge/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Operations_List");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataBoxEdge/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("devicesGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEVICE }));
    const client = createClient({ fetch });
    await client.call("Devices_Get", {
      subscriptionId: "sub id",
      resourceGroupName: "group/name",
      deviceName: "device one",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/group%2Fname/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/device%20one"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("devicesListByResourceGroup forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.call("Devices_ListByResourceGroup", {
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      expand: "details",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("details");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("sharesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Shares_CreateOrUpdate", { ...NAMED_SCOPE, body: SHARE });
    expect(result).toEqual(SHARE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SHARE);
  });

  test("sharesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("Shares_Delete", NAMED_SCOPE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SHARE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Shares_Get", NAMED_SCOPE)).resolves.toEqual(SHARE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DataBoxEdge/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.fill("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("blocks origin escapes and traversal in buildUrl", () => {
    const client = new OrchidClient();
    for (const path of ["///evil.example/steal", "//evil.example", "/a/../../b", "/a/./b"]) {
      expect(() => client.buildUrl(path)).toThrow("URL origin mismatch");
    }
    expect(client.buildUrl("/providers/Microsoft.DataBoxEdge/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects CRLF in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.call("Operations_List")).rejects.toThrow("CRLF");
  });

  test("rejects unknown operation ids", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Nope_Missing")).rejects.toThrow("Unknown operation");
  });

  test("per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    await client.call("Operations_List", { apiVersion: "2019-07-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Operations_List", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(TOTAL_OPERATIONS);
    expect(new Set(keys).size).toBe(TOTAL_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(TOTAL_OPERATIONS);
    expect(names).toContain("devices_get");
    for (const name of names) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  test("devices_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEVICE }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((entry) => entry.name === "devices_get");
    if (!tool) {
      throw new Error("devices_get tool missing");
    }
    const result = await tool.handler(DEVICE_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: DEVICE }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("shares_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("shares_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("shares_get", NAMED_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("path schemas require every placeholder of the route", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "shares_refresh");
    if (!tool) {
      throw new Error("shares_refresh tool missing");
    }
    expect(tool.inputSchema.safeParse(DEVICE_SCOPE).success).toBe(false);
    expect(tool.inputSchema.safeParse(NAMED_SCOPE).success).toBe(true);
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(TOTAL_OPERATIONS);
  });

  test("shares_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((entry) => entry.name === "shares_delete");
    if (!tool) {
      throw new Error("shares_delete tool missing");
    }
    const result = await tool.handler(NAMED_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
