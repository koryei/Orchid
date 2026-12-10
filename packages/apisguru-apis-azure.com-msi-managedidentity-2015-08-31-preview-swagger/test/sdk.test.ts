import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedIdentityClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Identity,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rgName";
const RESOURCE_NAME = "identityName";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ManagedIdentity/userAssignedIdentities`;
const IDENTITY_PATH = `${COLLECTION_PATH}/${RESOURCE_NAME}`;

const identityPayload: Identity = {
  id: IDENTITY_PATH,
  location: "cus",
  name: RESOURCE_NAME,
  properties: {
    clientId: "clientGUID",
    principalId: "identityObjectID",
    tenantId: "tenantGUID",
  },
  tags: { key1: "value1" },
  type: "Microsoft.ManagedIdentity/userAssignedIdentities",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ManagedIdentity/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedIdentityClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.ManagedIdentity/userAssignedIdentities/read", display: { operation: "Get" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedIdentityClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedIdentity/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-08-31-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup and listBySubscription build the right collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [identityPayload] }));
    const client = createClient({ fetch });
    await expect(client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({
      value: [identityPayload],
    });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [identityPayload] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COLLECTION_PATH);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ManagedIdentity/userAssignedIdentities`
    );
  });

  test("createOrUpdate sends a JSON body and returns the created identity", async () => {
    const { fetch, calls } = mockFetch(() => json(identityPayload, 201));
    const client = createClient({ fetch });
    const body: Identity = { location: "cus", tags: { key1: "value1" } };
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, body);
    expect(result).toEqual(identityPayload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(IDENTITY_PATH);
  });

  test("update uses PATCH and get/delete resolve against the identity resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(identityPayload)
    );
    const client = createClient({ fetch });
    await expect(client.update(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, { tags: { a: "b" } })).resolves.toEqual(
      identityPayload
    );
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).resolves.toEqual(identityPayload);
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "GET", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([IDENTITY_PATH, IDENTITY_PATH, IDENTITY_PATH]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [identityPayload] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new ManagedIdentityClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ManagedIdentityClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ManagedIdentityClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ManagedIdentityClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.ManagedIdentity/operations/read" }] }));
    const tools = createMcpTools(new ManagedIdentityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Microsoft.ManagedIdentity/operations/read\"}]}");
  });

  test("user_assigned_identities_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ManagedIdentityClient({ fetch }));
    const invalid = await server.callTool("user_assigned_identities_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_assigned_identities_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("user_assigned_identities_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(identityPayload));
    const server = createMcpServer(new ManagedIdentityClient({ fetch }));
    const result = await server.callTool("user_assigned_identities_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      body: { tags: { key1: "value1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
