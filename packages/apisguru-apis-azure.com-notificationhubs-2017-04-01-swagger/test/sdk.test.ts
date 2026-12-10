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
  body: string | null;
}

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

const SUB = "sub-123";
const RG = "rg-one";
const NS = "ns-one";
const HUB = "hub-one";
const RULE = "RootManageSharedAccessKey";

const baseParams = { subscriptionId: SUB, resourceGroupName: RG, namespaceName: NS };
const ruleParams = { ...baseParams, authorizationRuleName: RULE };
const hubParams = { ...baseParams, notificationHubName: HUB };
const hubRuleParams = { ...hubParams, authorizationRuleName: RULE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain("GET /providers/Microsoft.NotificationHubs/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}"
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.NotificationHubs/namespaces/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.NotificationHubs/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespacesGet builds the nested resource path and sends the bearer token", async () => {
    const resource = { name: NS, properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.namespacesGet(baseParams);
    expect(result).toEqual(resource);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NotificationHubs/namespaces/${NS}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.method).toBe("GET");
  });

  test("path segments are percent-encoded so traversal is impossible", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.namespacesGet({
      resourceGroupName: "../escape",
      namespaceName: "a/b?c",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/..%2Fescape/providers/Microsoft.NotificationHubs/namespaces/a%2Fb%3Fc`
    );
  });

  test("namespacesCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NS }, 201));
    const client = new OrchidClient({ fetch });
    await client.namespacesCreateOrUpdate(
      { location: "South Central US", properties: { namespaceType: "NotificationHub" } },
      baseParams
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "South Central US",
      properties: { namespaceType: "NotificationHub" },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("namespacesDelete resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.namespacesDelete(baseParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("namespacesListKeys posts without a body to the rule listKeys path", async () => {
    const rights: ("Manage" | "Send" | "Listen")[] = ["Listen", "Send"];
    const keys = { value: [{ name: RULE, properties: { rights } }] };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesListKeys(ruleParams);
    expect(result).toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NotificationHubs/namespaces/${NS}/AuthorizationRules/${RULE}/listKeys`
    );
  });

  test("notificationHubsDebugSend forwards the debug payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { success: 1, failure: 0 } }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { message: { data: { title: "hello" } } };
    await client.notificationHubsDebugSend(payload, hubParams);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NotificationHubs/namespaces/${NS}/notificationHubs/${HUB}/debugsend`
    );
  });

  test("notificationHubsGetPnsCredentials posts to pnsCredentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { gcmCredential: {} } }));
    const client = new OrchidClient({ fetch });
    const result = await client.notificationHubsGetPnsCredentials(hubParams);
    expect(result).toEqual({ properties: { gcmCredential: {} } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/pnsCredentials")).toBe(true);
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const error = await client.namespacesListAll().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("subscriptionId is required");
    }
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.namespacesListAll({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.notificationHubsList(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "AuthorizationFailed" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.namespacesGet(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported protocols and authority-style paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ops")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
    const absolute = client.buildUrl("https://evil.test/steal");
    expect(absolute.origin).toBe("https://management.azure.com");
    expect(absolute.pathname).toBe("/https://evil.test/steal");
    expect(client.buildUrl("/providers/Microsoft.NotificationHubs/operations").origin).toBe(
      "https://management.azure.com"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true, body: {} }).success).toBe(false);
    }
  });

  test("namespaces_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NS }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "namespaces_list");
    if (!tool) {
      throw new Error("namespaces_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"ns-one"}]}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("namespaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("namespaces_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", { ...baseParams });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("notification_hubs_regenerate_keys forwards the policy key body", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyName: RULE, primaryKey: "abc" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_hubs_regenerate_keys", {
      ...hubRuleParams,
      body: { policyKey: "Primary Key" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policyKey: "Primary Key" });
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });
});
