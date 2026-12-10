import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkEndpointServiceClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, summariseEndpointServices } from "../src/mcp";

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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "westus";
const SERVICES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/virtualNetworkAvailableEndpointServices`;
const PAGE: EndpointServicesListPayload = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Storage`,
      name: "Microsoft.Storage",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Sql`,
      name: "Microsoft.Sql",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
  ],
  nextLink: `https://management.azure.com${SERVICES_PATH}?api-version=2018-10-01&page=2`,
};

interface EndpointServicesListPayload {
  value: { id: string; name: string; type: string }[];
  nextLink: string;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkEndpointServiceClient", () => {
  test("listAvailableEndpointServices targets the management host with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new NetworkEndpointServiceClient({ fetch, token: "secret-token" });
    const result = await client.listAvailableEndpointServices(SUBSCRIPTION, LOCATION);
    expect(result).toEqual(PAGE);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("honours a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://localhost.test/", apiVersion: "2019-01-01" });
    await client.listAvailableEndpointServices(SUBSCRIPTION, "eastus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://localhost.test");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("follows nextLink while blocking cross-origin continuation URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new NetworkEndpointServiceClient({ fetch });
    await client.listAvailableEndpointServicesNextPage(PAGE.nextLink);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVICES_PATH);
    expect(url.searchParams.get("page")).toBe("2");

    await expect(
      client.listAvailableEndpointServicesNextPage("https://evil.test/steal")
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new NetworkEndpointServiceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailableEndpointServices(SUBSCRIPTION, LOCATION)).resolves.toEqual(PAGE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkEndpointServiceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listAvailableEndpointServices(SUBSCRIPTION, LOCATION)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new NetworkEndpointServiceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listAvailableEndpointServices(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkEndpointServiceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listAvailableEndpointServices(SUBSCRIPTION, LOCATION)
    ).rejects.toThrow("Malformed JSON response");

    const crlf = new NetworkEndpointServiceClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(crlf.listAvailableEndpointServices(SUBSCRIPTION, LOCATION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    expect(() => new NetworkEndpointServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("available_endpoint_services_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new NetworkEndpointServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PAGE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICES_PATH);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkEndpointServiceClient({ fetch }));
    const invalid = await server.callTool("available_endpoint_services_list", {
      subscriptionId: "",
      location: LOCATION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("available_endpoint_services_list", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools reports the full catalogue", async () => {
    const server = createMcpServer(new NetworkEndpointServiceClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-network-endpointservice-2018-10-01-swagger");
  });

  test("summariseEndpointServices keeps only defined fields", () => {
    expect(summariseEndpointServices({ value: [{ id: "id-1", name: "Microsoft.Storage" }] })).toEqual([
      { id: "id-1", name: "Microsoft.Storage" },
    ]);
    expect(summariseEndpointServices({})).toEqual([]);
  });
});
