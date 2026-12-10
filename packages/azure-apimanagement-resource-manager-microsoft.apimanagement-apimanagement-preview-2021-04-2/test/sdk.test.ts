import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiManagementError, ApiManagementClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "sub-1";
const RG = "rg-1";
const SVC = "svc-1";
const BASE = `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}`;

describe("ApiManagementClient", () => {
  test("listGroups issues an authenticated GET with api-version and OData query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "g1" }], count: 1 }));
    const client = makeClient(fetch);
    const result = await client.listGroups(SUB, RG, SVC, { filter: "name eq 'g1'", top: 5, skip: 0 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
    const url = new URL(String(call?.url));
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/groups`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'g1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  test("getGroupEntityTag issues a HEAD request and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const client = makeClient(fetch);
    await expect(client.getGroupEntityTag(SUB, RG, SVC, "g1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${BASE}/groups/g1?api-version=2021-04-01-preview`);
  });

  test("getGroup returns the group contract", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "developers", properties: { displayName: "Developers", builtIn: true } })
    );
    const client = makeClient(fetch);
    const group = await client.getGroup(SUB, RG, SVC, "developers");
    expect(group.properties?.displayName).toBe("Developers");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateGroup sends a JSON body and honours If-Match", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "g2" }));
    const client = makeClient(fetch);
    const body = { properties: { displayName: "Team A", description: "desc" } };
    await client.createOrUpdateGroup(SUB, RG, SVC, "g2", body, '"etag-1"');
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateGroup requires If-Match and patches the group", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "g2" }));
    const client = makeClient(fetch);
    await client.updateGroup(SUB, RG, SVC, "g2", { properties: { displayName: "Renamed" } }, '"etag-2"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("deleteGroup accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteGroup(SUB, RG, SVC, "g2", '"etag-3"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/groups/g2?api-version=2021-04-01-preview`);
  });

  test("listGroupUsers returns the paged user collection", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "u1", properties: { email: "u1@example.com" } }], nextLink: "next" })
    );
    const client = makeClient(fetch);
    const users = await client.listGroupUsers(SUB, RG, SVC, "g1", { top: 1 });
    expect(users.value?.[0]?.properties?.email).toBe("u1@example.com");
    expect(users.nextLink).toBe("next");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/groups/g1/users`
    );
  });

  test("checkGroupUserEntityExists issues a HEAD request", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.checkGroupUserEntityExists(SUB, RG, SVC, "g1", "u1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${BASE}/groups/g1/users/u1?api-version=2021-04-01-preview`);
  });

  test("addGroupUser PUTs the user into the group", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "u1" }));
    const client = makeClient(fetch);
    const user = await client.addGroupUser(SUB, RG, SVC, "g1", "u1");
    expect(user.name).toBe("u1");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("removeGroupUser accepts an empty 200 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.removeGroupUser(SUB, RG, SVC, "g1", "u1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const groups = await client.listGroups(SUB, RG, SVC);
    expect(groups.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "g1" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const group = await client.getGroup(SUB, RG, SVC, "g1");
    expect(group.name).toBe("g1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: "ResourceNotFound", message: "Group not found" })
    );
    const client = makeClient(fetch);
    const err = await client.getGroup(SUB, RG, SVC, "missing").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Group not found");
  });

  test("refreshes the bearer token through getToken for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getGroup(SUB, RG, SVC, "g1");
    await client.getGroup(SUB, RG, SVC, "g1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends the query string", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/groups",
      { subscriptionId: "sub 1" },
      { "api-version": "2021-04-01-preview", skip: undefined }
    );
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/groups?api-version=2021-04-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/groups/{groupId}", { groupId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/groups")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/groups/{groupId}")).toThrow(
      "Missing required path parameter: groupId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/groups", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("group_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "g1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "group_list_by_service",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, top: 2 },
      client
    );
    expect(result).toEqual({ value: [{ name: "g1" }] });
    expect(new URL(String(calls[0]?.url)).searchParams.get("$top")).toBe("2");
  });

  test("group_create_or_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "g3" }));
    const client = makeClient(fetch);
    const body = { properties: { displayName: "Team B" } };
    const result = await callMcpTool(
      "group_create_or_update",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, groupId: "g3", body },
      client
    );
    expect(result).toEqual({ name: "g3" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("group_user_check_entity_exists interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "group_user_check_entity_exists",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, groupId: "g1", userId: "u1" },
      client
    );
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${BASE}/groups/g1/users/u1?api-version=2021-04-01-preview`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("group_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        groupId: "g1",
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, groupId: "g1" })
        .success
    ).toBe(true);
  });

  test("group_update requires If-Match in the schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("group_update");
    const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, groupId: "g1" };
    expect(tool?.inputSchema.safeParse({ ...base, body: { properties: { displayName: "x" } } }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ ...base, body: { properties: { displayName: "x" } }, ifMatch: '"e"' }).success
    ).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(["GET", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-2",
          "test"
        )
      )
    ).toBe(true);
  });
});
