import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RESOURCE_GROUP = "testResourceGroup";
const PATH_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly body: string | undefined;
  readonly headers: Headers;
}

interface MockReply {
  readonly status: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(replies: readonly MockReply[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      method: init?.method ?? "GET",
      url,
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    const reply = replies[Math.min(index, replies.length - 1)];
    index += 1;
    if (!reply) {
      throw new Error("no mock reply configured");
    }
    return new Response(reply.body, { status: reply.status, headers: reply.headers });
  };
  return { fetch: fetchImpl, calls };
}

function clientWith(
  fetchImpl: FetchLike,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): OrchidClient {
  return new OrchidClient({
    bearerToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

/** Hostile path-parameter values loaded from test/patch-traversal.txt. */
function hostilePathSegments(): string[] {
  const raw = readFileSync(join(import.meta.dir, "patch-traversal.txt"), "utf8");
  return JSON.parse(raw) as string[];
}

describe("SDK_ENDPOINTS", () => {
  test("covers all 26 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(26);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/connectionGateways")
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}/move"
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists connection gateways with api-version and bearer auth", async () => {
    const mock = mockFetch([
      { status: 200, body: JSON.stringify({ value: [{ name: "test123", location: "westus" }] }) },
    ]);
    const client = clientWith(mock.fetch);
    const result = await client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION });

    expect(result.value?.[0]?.name).toBe("test123");
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Web/connectionGateways?api-version=2016-06-01`
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("passes paging and filter query parameters for connections list", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ value: [] }) }]);
    const client = clientWith(mock.fetch);
    await client.connectionsList({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      top: 5,
      filter: "kind eq 'v1'",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/connections`
    );
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("kind eq 'v1'");
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
  });

  test("sends JSON bodies for PUT create-or-update operations", async () => {
    const payload = { location: "westus", properties: { displayName: "test123" } };
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ name: "test123" }) }]);
    const client = clientWith(mock.fetch);
    const result = await client.connectionGatewaysCreateOrUpdate(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        connectionGatewayName: "test123",
      },
      payload
    );

    expect(result.name).toBe("test123");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(payload);
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    const mock = mockFetch([
      { status: 429, body: "rate limited", headers: { "Retry-After": "0" } },
      { status: 200, body: JSON.stringify({ value: [{ name: "retried" }] }) },
    ]);
    const client = clientWith(mock.fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION });

    expect(result.value?.[0]?.name).toBe("retried");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with status on non-retryable failures", async () => {
    const mock = mockFetch([{ status: 404, body: JSON.stringify({ message: "missing" }) }]);
    const client = clientWith(mock.fetch);
    let caught: unknown = null;
    try {
      await client.customApisGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        apiName: "nope",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("encodes benign path parameters and rejects hostile ones", () => {
    const mock = mockFetch([{ status: 200, body: "{}" }]);
    const client = clientWith(mock.fetch);

    const url = client.buildUrl(PATH_TEMPLATE, {
      pathParams: { subscriptionId: "sub with space/slash" },
    });
    expect(url.pathname).toContain("/subscriptions/sub%20with%20space%2Fslash/providers/");
    expect(url.origin).toBe("https://management.azure.com");

    for (const hostile of hostilePathSegments()) {
      expect(() =>
        client.buildUrl(PATH_TEMPLATE, { pathParams: { subscriptionId: hostile } })
      ).toThrow();
    }
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(26);
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema).toBeDefined();
      expect(typeof entry.handler).toBe("function");
      expect(entry.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    }
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(26);
  });

  test("handler calls the SDK and returns text content", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ value: [{ name: "gw" }] }) }]);
    const server = createMcpServer(clientWith(mock.fetch));
    const result = await server.callTool("connection_gateways_list", {
      subscriptionId: SUBSCRIPTION,
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("gw");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("handler rejects invalid input via Zod without calling the network", async () => {
    const mock = mockFetch([{ status: 200, body: "{}" }]);
    const server = createMcpServer(clientWith(mock.fetch));
    const result = await server.callTool("custom_apis_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(mock.calls.length).toBe(0);
  });

  test("handler surfaces API errors as isError results", async () => {
    const mock = mockFetch([{ status: 500, body: JSON.stringify({ message: "boom" }) }]);
    const server = createMcpServer(clientWith(mock.fetch));
    const result = await server.callTool("managed_apis_list", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("callTool reports unknown tools and listTools exposes every tool", async () => {
    const server = createMcpServer(clientWith(mockFetch([{ status: 200, body: "{}" }]).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools().length).toBe(26);
  });
});
