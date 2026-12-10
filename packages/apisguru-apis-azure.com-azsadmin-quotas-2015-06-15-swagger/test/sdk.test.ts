import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Quota,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION_ID = "fc8456aa-4843-4079-a152-f3497c63aa73";
const LOCATION = "local";
const RESOURCE_NAME = "Default Quota";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network.Admin/locations/${LOCATION}/quotas`;

const QUOTA: Quota = {
  id: `${COLLECTION_PATH}/Default%20Quota`,
  location: LOCATION,
  name: RESOURCE_NAME,
  type: "Microsoft.Network.Admin/quotas",
  properties: {
    maxLoadBalancersPerSubscription: 50,
    maxNicsPerSubscription: 100,
    maxPublicIpsPerSubscription: 50,
    maxSecurityGroupsPerSubscription: 50,
    maxVirtualNetworkGatewayConnectionsPerSubscription: 2,
    maxVirtualNetworkGatewaysPerSubscription: 1,
    maxVnetsPerSubscription: 50,
    migrationPhase: "None",
    provisioningState: "Succeeded",
  },
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Quotas_List",
      "Quotas_Delete",
      "Quotas_Get",
      "Quotas_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotasList expands path params, the api-version and $filter query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [QUOTA], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.quotasList({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      filter: "name eq 'Default Quota'",
    });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(url.searchParams.get("$filter")).toBe("name eq 'Default Quota'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("quotasGet sends the bearer token and encodes the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = createClient({ fetch, accessToken: "token-value" });
    const quota = await client.quotasGet({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
      apiVersion: "2015-06-15-preview",
    });
    expect(quota.name).toBe(RESOURCE_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/Default%20Quota`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("quotasCreateOrUpdate PUTs the JSON body and decodes the created quota", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.quotasCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
      body: { location: LOCATION, properties: { maxNicsPerSubscription: 100 } },
    });
    expect(created.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      properties: { maxNicsPerSubscription: 100 },
    });
  });

  test("quotasDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.quotasDelete({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, resourceName: RESOURCE_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTA)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const quota = await client.quotasGet({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
    });
    expect(quota.name).toBe(RESOURCE_NAME);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.quotasGet({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, resourceName: RESOURCE_NAME })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.quotasGet({ subscriptionId: SUBSCRIPTION_ID, location: "../other", resourceName: RESOURCE_NAME })
    ).rejects.toThrow("Invalid path parameter location");
    await expect(client.quotasList({ subscriptionId: "", location: LOCATION })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quotas_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [QUOTA] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quotas_list");
    if (!tool) {
      throw new Error("quotas_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [QUOTA] });
  });

  test("quotas_delete handler reports a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quotas_delete", {
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("quotas_create_or_update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quotas_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
      body: { properties: { migrationPhase: "Broken" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quotas_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      resourceName: RESOURCE_NAME,
      body: { properties: { maxNicsPerSubscription: 4 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
