import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  pathParams,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const HUB = "IotHubResource_Get";
const CERT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(31);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(31);
    expect(keys.has("GET /providers/Microsoft.Devices/operations")).toBe(true);
    expect(keys.has(`PUT ${CERT_PATH}`)).toBe(true);
  });

  test("pathParams extracts placeholder names in order", () => {
    expect(pathParams("/providers/Microsoft.Devices/operations")).toEqual([]);
    expect(pathParams(CERT_PATH)).toEqual(["subscriptionId", "resourceGroupName", "resourceName", "certificateName"]);
  });

  test("endpoint lookup rejects unknown operation ids", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(client.endpoint(HUB).path.endsWith("/IotHubs/{resourceName}")).toBe(true);
    expect(() => client.endpoint("Nope_Missing")).toThrow("Unknown operation: Nope_Missing");
  });
});

describe("OrchidClient", () => {
  test("Operations_List hits the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Devices/operations/Read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Operations_List");
    expect(result).toEqual({ value: [{ name: "Microsoft.Devices/operations/Read" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are expanded and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testHub" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.call(HUB, {
      path: { subscriptionId: "sub id", resourceGroupName: "my-group", resourceName: "testHub" },
    });
    expect(result).toEqual({ name: "testHub" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/my-group/providers/Microsoft.Devices/IotHubs/testHub"
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call(HUB, { path: { subscriptionId: "", resourceGroupName: "rg" } })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("POST operations send a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("IotHubResource_CheckNameAvailability", {
      path: { subscriptionId: "sub-1" },
      body: { name: "hub" },
    });
    expect(result).toEqual({ nameAvailable: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "hub" }));
  });

  test("DELETE with an If-Match header forwards the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Certificates_Delete", {
      path: { subscriptionId: "sub-1", resourceGroupName: "rg", resourceName: "hub", certificateName: "cert" },
      ifMatch: "AAAAAAAADGk=",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAAAAAADGk=");
  });

  test("query parameters are forwarded and empty ones dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.call("IotHubResource_ListJobs", {
      path: { subscriptionId: "sub-1", resourceGroupName: "rg", resourceName: "hub" },
      query: { $top: 5, skipped: "", dropped: undefined },
    });
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.has("skipped")).toBe(false);
    expect(calls[0]?.url.searchParams.has("dropped")).toBe(false);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("IotHubResource_ListJobs", { path: { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h" } })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("IotHubResource_ListKeys", { path: { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("IotHubResource_GetQuotaMetrics", {
        path: { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h" },
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("IotHubResource_GetValidSkus", {
        path: { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h" },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Unsupported protocol");
  });

  test("keeps requests on the configured origin and encodes traversal", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const path = client.expandPath(client.endpoint(HUB).path, {
      subscriptionId: "../../evil.test/collect",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    const url = client.buildUrl(path);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).not.toContain("evil.test/collect");
    expect(url.pathname).toContain("..%2F..%2Fevil.test%2Fcollect");
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Operations_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(31);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(31);
  });

  test("generated schemas require every path parameter of the template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === CERT_PATH && entry.method === "PUT");
    if (!tool) {
      throw new Error("certificate tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    const ok = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      resourceName: "h",
      certificateName: "c",
    });
    expect(ok.success).toBe(true);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("certificates_verify validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificates_verify", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("certificates_verify", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      resourceName: "hub",
      certificateName: "cert",
      ifMatch: "etag",
      body: { certificate: "leaf" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ certificate: "leaf" }));
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
    expect(server.name).toBe("apisguru-apis-azure.com-iothub-2018-04-01-swagger");
  });
});
