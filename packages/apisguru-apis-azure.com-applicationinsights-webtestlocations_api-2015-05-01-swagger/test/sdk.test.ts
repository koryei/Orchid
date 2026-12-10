import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const LOCATIONS_PATH =
  "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component/syntheticmonitorlocations";

const scope = { subscriptionId: "subid", resourceGroupName: "my-resource-group", resourceName: "my-component" };

const locationsPayload = {
  value: [
    { DisplayName: "US : IL-Chicago", Tag: "us-il-ch1-azr" },
    { DisplayName: "NL : Amsterdam", Tag: "emea-nl-ams-azr" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/syntheticmonitorlocations`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["webTestLocations_List"]);
  });
});

describe("OrchidClient", () => {
  test("listWebTestLocations hits the locations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(locationsPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.listWebTestLocations(scope);
    expect(result).toEqual(locationsPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LOCATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createClient honours a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/prefix", apiVersion: "2015-05-02" });
    await client.listWebTestLocations(scope);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/prefix${LOCATIONS_PATH}`);
    expect(url.searchParams.get("api-version")).toBe("2015-05-02");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(locationsPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWebTestLocations(scope)).resolves.toEqual(locationsPayload);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWebTestLocations(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listWebTestLocations(scope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listWebTestLocations(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listWebTestLocations(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/syntheticmonitorlocations`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("web_test_locations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(locationsPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "web_test_locations_list");
    if (!tool) {
      throw new Error("web_test_locations_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(locationsPayload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LOCATIONS_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("web_test_locations_list", { ...scope, unexpected: 1 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missingScope = await server.callTool("web_test_locations_list", { subscriptionId: "subid" });
    expect(missingScope.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("web_test_locations_list", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-applicationinsights-webtestlocations_api-2015-05-01-swagger"
    );
  });
});
