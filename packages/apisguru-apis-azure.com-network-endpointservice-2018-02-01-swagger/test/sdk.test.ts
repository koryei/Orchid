import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AVAILABLE_ENDPOINT_SERVICES_PATH,
  DEFAULT_API_VERSION,
  EndpointServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client.js";
import {
  ListAvailableEndpointServicesInput,
  MCP_TOOLS,
  createListAvailableEndpointServicesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload = current.body === undefined ? "" : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const LIST_RESULT = {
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

const EXPECTED_URL =
  `https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices?api-version=${DEFAULT_API_VERSION}`;

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: AVAILABLE_ENDPOINT_SERVICES_PATH,
        operationId: "AvailableEndpointServices_List",
      },
    ]);
  });
});

describe("EndpointServicesClient", () => {
  test("listAvailableEndpointServices targets the documented path and returns the list", async () => {
    const mock = createMockFetch([{ body: LIST_RESULT }]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Bearer demo" } });

    const result = await client.listAvailableEndpointServices({
      subscriptionId: "subid",
      location: "westus",
    });

    expect(result).toEqual(LIST_RESULT);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe(EXPECTED_URL);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer demo");
  });

  test("listAvailableEndpointServices honours a custom base URL and api version", async () => {
    const mock = createMockFetch([{ body: LIST_RESULT }]);
    const client = new EndpointServicesClient({
      baseUrl: "https://example.test/root/",
      fetch: mock.fetch,
    });

    await client.listAvailableEndpointServices({
      subscriptionId: "abc",
      location: "eastus",
      apiVersion: "2019-01-01",
    });

    expect(mock.calls[0]?.url).toBe(
      "https://example.test/root/subscriptions/abc/providers/Microsoft.Network/locations/eastus/virtualNetworkAvailableEndpointServices?api-version=2019-01-01",
    );
  });

  test("listAvailableEndpointServices rejects traversal and control characters", async () => {
    const mock = createMockFetch([{ body: LIST_RESULT }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "../../secrets", location: "westus" }),
    ).rejects.toThrow("forbidden characters");
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "sub", location: "west\r\nus" }),
    ).rejects.toThrow("forbidden characters");
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "  ", location: "westus" }),
    ).rejects.toThrow("must not be empty");
    expect(mock.calls).toHaveLength(0);
  });

  test("listAvailableEndpointServices retries 429 with Retry-After then succeeds", async () => {
    const mock = createMockFetch([
      { status: 429, body: { error: "throttled" }, headers: { "Retry-After": "0" } },
      { body: LIST_RESULT },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.listAvailableEndpointServices({
      subscriptionId: "subid",
      location: "westus",
    });

    expect(result.value).toHaveLength(2);
    expect(mock.calls).toHaveLength(2);
  });

  test("listAvailableEndpointServices surfaces non-retryable failures as ApiError", async () => {
    const mock = createMockFetch([{ status: 404, body: { error: "not found" } }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 1 });

    const failure = client.listAvailableEndpointServices({
      subscriptionId: "subid",
      location: "nowhere",
    });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
    expect(mock.calls).toHaveLength(1);
  });

  test("listAvailableEndpointServices aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" }),
    ).rejects.toThrow("aborted");
  });

  test("client rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: LIST_RESULT }]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Bearer a\r\nb" } });

    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" }),
    ).rejects.toThrow("CRLF");
    expect(mock.calls).toHaveLength(0);
  });

  test("listAllAvailableEndpointServices follows nextLink on the same origin", async () => {
    const nextLink =
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices?api-version=2018-02-01&$skipToken=page2";
    const mock = createMockFetch([
      { body: { value: [{ name: "Microsoft.Storage" }], nextLink } },
      { body: { value: [{ name: "Microsoft.Sql" }] } },
    ]);
    const client = createClient({ fetch: mock.fetch });

    const all = await client.listAllAvailableEndpointServices({
      subscriptionId: "subid",
      location: "westus",
    });

    expect(all.map((entry) => entry.name)).toEqual(["Microsoft.Storage", "Microsoft.Sql"]);
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[1]?.url).toBe(nextLink);
  });

  test("listAllAvailableEndpointServices blocks a cross-origin nextLink", async () => {
    const mock = createMockFetch([
      { body: { value: [], nextLink: "https://evil.test/steal?api-version=2018-02-01" } },
    ]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listAllAvailableEndpointServices({ subscriptionId: "subid", location: "westus" }),
    ).rejects.toThrow("nextLink origin mismatch");
    expect(mock.calls).toHaveLength(1);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes a strict Zod schema and executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("available_endpoint_services_list");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(AVAILABLE_ENDPOINT_SERVICES_PATH);
    expect(tool?.operationId).toBe("AvailableEndpointServices_List");
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "subid", location: "westus" }).success,
    ).toBe(true);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "subid", location: "westus", extra: true })
        .success,
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "", location: "westus" }).success).toBe(
      false,
    );
    expect(typeof tool?.handler).toBe("function");
  });

  test("handler calls the SDK and returns the endpoint services", async () => {
    const mock = createMockFetch([{ body: LIST_RESULT }]);
    const tool = createListAvailableEndpointServicesTool({ fetch: mock.fetch });

    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });

    expect(result).toEqual(LIST_RESULT);
    expect(mock.calls[0]?.url).toBe(EXPECTED_URL);
  });

  test("findTool locates the tool by name and the input schema is strict", () => {
    expect(findTool("available_endpoint_services_list")?.name).toBe(
      "available_endpoint_services_list",
    );
    expect(findTool("missing_tool")).toBeUndefined();
    expect(() =>
      ListAvailableEndpointServicesInput.parse({
        subscriptionId: "subid",
        location: "westus",
        nope: 1,
      }),
    ).toThrow();
  });
});
