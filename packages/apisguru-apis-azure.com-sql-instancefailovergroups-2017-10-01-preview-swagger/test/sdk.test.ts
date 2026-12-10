import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type InstanceFailoverGroup,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const RG = "Default";
const LOCATION = "Japan East";
const GROUP = "failover-group-test";
const PREFIX = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/locations/${encodeURIComponent(
  LOCATION
)}/instanceFailoverGroups`;

const failoverGroupBody: InstanceFailoverGroup = {
  properties: {
    managedInstancePairs: [
      {
        partnerManagedInstanceId: "/subscriptions/sub/managedInstances/partner",
        primaryManagedInstanceId: "/subscriptions/sub/managedInstances/primary",
      },
    ],
    partnerRegions: [{ location: "Japan West" }],
    readOnlyEndpoint: { failoverPolicy: "Disabled" },
    readWriteEndpoint: { failoverPolicy: "Automatic", failoverWithDataLossGracePeriodMinutes: 480 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss"
    );
  });
});

describe("OrchidClient", () => {
  test("listByLocation sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: GROUP, properties: failoverGroupBody.properties }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listByLocation({ resourceGroupName: RG, locationName: LOCATION });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PREFIX);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get addresses the failover group resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.get({ resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP });
    expect(result.name).toBe(GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/${GROUP}`);
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.createOrUpdate(
      { resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP },
      failoverGroupBody
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/${GROUP}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(failoverGroupBody);
  });

  test("failover and forceFailoverAllowDataLoss POST the action paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP };
    await client.failover(scope);
    await client.forceFailoverAllowDataLoss(scope);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/${GROUP}/failover`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PREFIX}/${GROUP}/forceFailoverAllowDataLoss`);
  });

  test("delete accepts 202 and 204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP };
    await expect(client.delete(scope)).resolves.toBeUndefined();
    await expect(client.delete(scope)).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listByLocation({ resourceGroupName: RG, locationName: LOCATION })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client
      .get({ resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(
      client.get({ resourceGroupName: RG, locationName: LOCATION, failoverGroupName: GROUP })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.listByLocation({ resourceGroupName: RG, locationName: LOCATION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/x/resourceGroups/y/providers/Microsoft.Sql/locations/z/instanceFailoverGroups"
      )
    ).toThrow("Unsupported protocol");

    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listByLocation({ resourceGroupName: RG, locationName: LOCATION })).toThrow("subscriptionId");
    expect(() =>
      client.get({ subscriptionId: SUB, resourceGroupName: RG, locationName: LOCATION, failoverGroupName: "../evil" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "instance_failover_groups_get");
    if (!tool) {
      throw new Error("instance_failover_groups_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RG,
      locationName: LOCATION,
      failoverGroupName: GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: GROUP }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/${GROUP}`);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("instance_failover_groups_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("instance_failover_groups_create_or_update", {
      resourceGroupName: RG,
      locationName: LOCATION,
      failoverGroupName: GROUP,
      body: failoverGroupBody,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns ok and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("instance_failover_groups_delete", {
      resourceGroupName: RG,
      locationName: LOCATION,
      failoverGroupName: GROUP,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
