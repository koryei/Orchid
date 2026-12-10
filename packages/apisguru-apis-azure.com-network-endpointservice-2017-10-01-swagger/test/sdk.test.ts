import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const ENDPOINT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

const LIST_RESULT: EndpointServicesListResult = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Storage",
      name: "Microsoft.Storage",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Sql",
      name: "Microsoft.Sql",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${ENDPOINT_SERVICES_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AvailableEndpointServices_List");
  });
});

describe("OrchidClient", () => {
  test("availableEndpointServicesList hits the location path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.availableEndpointServicesList({
      subscriptionId: "subid",
      location: "westus",
    });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.availableEndpointServicesList({
      subscriptionId: "sub id",
      location: "east us",
      apiVersion: "2017-10-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/east%20us/virtualNetworkAvailableEndpointServices"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("availableEndpointServicesListAll follows nextLink pagination", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({
            value: [LIST_RESULT.value?.[0]],
            nextLink:
              "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices?api-version=2017-10-01&page=2",
          })
        : json({ value: [LIST_RESULT.value?.[1]] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.availableEndpointServicesListAll({
      subscriptionId: "subid",
      location: "westus",
    });
    expect(all.map((entry) => entry.name)).toEqual(["Microsoft.Storage", "Microsoft.Sql"]);
    expect(calls).toHaveLength(2);
  });

  test("rejects a nextLink pointing at a foreign origin", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.example.com/steal" })
    );
    const client = new OrchidClient({ fetch });
    const error = await client
      .availableEndpointServicesListAll({ subscriptionId: "s", location: "westus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("SSRF blocked");
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" })
    ).resolves.toEqual(LIST_RESULT);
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

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ENDPOINT_SERVICES_PATH)).toThrow("Unsupported protocol");
    expect(() => client.availableEndpointServicesList({ subscriptionId: "", location: "westus" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.availableEndpointServicesList({ subscriptionId: "s", location: "" })).toThrow(
      "Missing required path parameter: location"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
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
      client.availableEndpointServicesList({ subscriptionId: "s", location: "westus" }, {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes a tool per operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set([`GET ${ENDPOINT_SERVICES_PATH}`]));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("available_endpoint_services_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls).toHaveLength(1);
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

  test("pagination tool returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch }));
    const ok = await server.callTool("available_endpoint_services_list_all", {
      subscriptionId: "subid",
      location: "westus",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT.value));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
