import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EndpointServiceResult,
  type EndpointServicesListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const STORAGE: EndpointServiceResult = {
  id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Storage",
  name: "Microsoft.Storage",
  type: "Microsoft.Network/virtualNetworkEndpointServices",
};

const LISTING: EndpointServicesListResult = {
  value: [STORAGE, { name: "Microsoft.Sql", type: "Microsoft.Network/virtualNetworkEndpointServices" }],
};

const LIST_PATH =
  "/subscriptions/1111-2222/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AvailableEndpointServices_List");
  });
});

describe("OrchidClient", () => {
  test("availableEndpointServicesList hits the listing path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LISTING));
    const client = new OrchidClient({ fetch });
    const result = await client.availableEndpointServicesList({
      subscriptionId: "1111-2222",
      location: "westus",
    });
    expect(result).toEqual(LISTING);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LISTING));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.availableEndpointServicesList({ subscriptionId: "sub id", location: "east/us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/east%2Fus/virtualNetworkAvailableEndpointServices"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("availableEndpointServicesListAll follows nextLink pages", async () => {
    const nextLink = "https://management.azure.com/subscriptions/1111-2222/next?page=2";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [STORAGE], nextLink })
        : json({ value: [{ name: "Microsoft.Sql" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.availableEndpointServicesListAll({
      subscriptionId: "1111-2222",
      location: "westus",
    });
    expect(all.map((entry) => entry.name)).toEqual(["Microsoft.Storage", "Microsoft.Sql"]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe(nextLink);
  });

  test("rejects nextLink pages that leave the API origin", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.example.test/steal" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.availableEndpointServicesListAll({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("SSRF blocked");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LISTING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
    ).resolves.toEqual(LISTING);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    await expect(
      httpClient.availableEndpointServicesList({ subscriptionId: "", location: "westus" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LISTING));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nb" } });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.availableEndpointServicesList(
        { subscriptionId: "s", location: "westus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes the OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("available_endpoint_services_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LISTING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "1111-2222", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LISTING));
    expect(calls).toHaveLength(1);
  });

  test("available_endpoint_services_list_all handler flattens pages", async () => {
    const nextLink = "https://management.azure.com/subscriptions/1111-2222/next?page=2";
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [STORAGE], nextLink }) : json({ value: [{ name: "Microsoft.Sql" }] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list_all");
    if (!tool) {
      throw new Error("available_endpoint_services_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "1111-2222", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([STORAGE, { name: "Microsoft.Sql" }]));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("available_endpoint_services_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("available_endpoint_services_list", {
      subscriptionId: "s",
      location: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LISTING)).fetch }));
    const listed = server.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe("available_endpoint_services_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
