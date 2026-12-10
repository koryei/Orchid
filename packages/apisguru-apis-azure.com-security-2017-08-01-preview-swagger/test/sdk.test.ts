import { describe, expect, test } from "bun:test";
import {
  SecurityCenterClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Pricing,
  type PricingList,
  type SecurityContact,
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
const RESOURCE_GROUP = "rg1";
const RESOURCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/sa1`;
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      "GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      "PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      "GET /{scope}/providers/Microsoft.Security/compliances",
      "GET /{scope}/providers/Microsoft.Security/compliances/{complianceName}",
      "GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies",
      "GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      "PUT /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityCenterClient", () => {
  test("listPricings targets the management host with api-version and auth header", async () => {
    const payload: PricingList = {
      value: [{ name: "default", properties: { pricingTier: "Standard" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SecurityCenterClient({ fetch, token: "secret-token" });
    const result = await client.listPricings(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/pricings`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("updateSubscriptionPricing sends the pricing body as JSON", async () => {
    const pricing: Pricing = { name: "default", properties: { pricingTier: "Standard" } };
    const { fetch, calls } = mockFetch(() => json(pricing));
    const client = createClient({ fetch });
    const updated = await client.updateSubscriptionPricing(SUBSCRIPTION, "default", pricing);
    expect(updated).toEqual(pricing);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(pricing);
  });

  test("security contact create/update/delete use PUT, PATCH and DELETE", async () => {
    const contact: SecurityContact = {
      name: "default1",
      properties: { email: "john@contoso.com", alertNotifications: "On", alertsToAdmins: "Off" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(contact)
    );
    const client = createClient({ fetch });
    await client.createSecurityContact(SUBSCRIPTION, "default1", contact);
    await client.updateSecurityContact(SUBSCRIPTION, "default1", contact);
    await client.deleteSecurityContact(SUBSCRIPTION, "default1");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/securityContacts/default1`
    );
  });

  test("keeps resourceId and scope as multi-segment paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getAdvancedThreatProtection(RESOURCE_ID, "current");
    await client.listCompliances(SCOPE);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      `${RESOURCE_ID}/providers/Microsoft.Security/advancedThreatProtectionSettings/current`
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${SCOPE}/providers/Microsoft.Security/compliances`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SecurityCenterClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkspaceSettings(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SecurityCenterClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SecurityCenterClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getCompliance("/subscriptions/../secrets", "2018-01-01Z")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SecurityCenterClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSettings(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new SecurityCenterClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pricings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "default" }] }));
    const tools = createMcpTools(new SecurityCenterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pricings_list");
    if (!tool) {
      throw new Error("pricings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"default\"}]}");
  });

  test("compliances_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    const invalid = await server.callTool("compliances_get", { scope: "", complianceName: "2018-01-01Z" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("compliances_get", {
      scope: SCOPE,
      complianceName: "2018-01-01Z",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("information_protection_policies_create_or_update forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "custom" }));
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    const result = await server.callTool("information_protection_policies_create_or_update", {
      scope: SCOPE,
      informationProtectionPolicyName: "custom",
      body: { name: "custom", properties: { labels: { a: { displayName: "Public" } } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${SCOPE}/providers/Microsoft.Security/informationProtectionPolicies/custom`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "custom",
      properties: { labels: { a: { displayName: "Public" } } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });
});
