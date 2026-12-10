import { describe, expect, test } from "bun:test";
import {
  NetworkEndpointServiceClient,
  ApiError,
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

const BASE = "https://management.azure.com";
const SUBSCRIPTION = "subid";
const LOCATION = "westus";
const PATH =
  "/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices";

const SAMPLE = {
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AvailableEndpointServices_List");
  });
});

describe("NetworkEndpointServiceClient", () => {
  test("listAvailableEndpointServices targets the ARM host and decodes the list", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new NetworkEndpointServiceClient({ fetch, token: "secret-token" });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).resolves.toEqual(SAMPLE);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("defaults to the management.azure.com server from the OpenAPI document", () => {
    const client = createClient();
    expect(client.baseUrl).toBe(BASE);
    expect(client.apiVersion).toBe("2018-01-01");
  });

  test("encodes path parameters and rejects traversal or CRLF values", () => {
    const client = new NetworkEndpointServiceClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl(
      `/subscriptions/${encodeURIComponent(SUBSCRIPTION)}/providers/Microsoft.Network/locations/${encodeURIComponent("east us")}/virtualNetworkAvailableEndpointServices`
    );
    expect(url.pathname).toContain("east%20us");
    expect(() => client.buildUrl("/subscriptions/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/subscriptions", { location: "a\r\nHost: evil" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new NetworkEndpointServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After and surfaces ApiError for persistent 503", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new NetworkEndpointServiceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).resolves.toEqual(SAMPLE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new NetworkEndpointServiceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listAvailableEndpointServices({ subscriptionId: SUBSCRIPTION, location: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("listAllAvailableEndpointServices follows nextLink within the same origin", async () => {
    const page2 = `${BASE}${PATH}?api-version=2018-01-01&$skipToken=page2`;
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skipToken") === null
        ? json({ value: [SAMPLE.value[0]], nextLink: page2 })
        : json({ value: [SAMPLE.value[1]] })
    );
    const client = new NetworkEndpointServiceClient({ fetch });
    const all = await client.listAllAvailableEndpointServices({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(all.map((entry) => entry.name)).toEqual(["Microsoft.Storage", "Microsoft.Sql"]);
    expect(calls).toHaveLength(2);

    await expect(client.getNextPage("https://evil.example.com/steal")).rejects.toThrow(
      "nextLink origin mismatch"
    );
  });

  test("aborts a hung request with the configured timeout", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new NetworkEndpointServiceClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).rejects.toThrow("aborted");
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
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new NetworkEndpointServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PATH);
  });

  test("validates required parameters and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new NetworkEndpointServiceClient({ fetch }));
    const invalid = await server.callTool("available_endpoint_services_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("available_endpoint_services_list", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
