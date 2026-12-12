import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const RESOURCE_ID = `${SCOPE}/resourceGroups/rg1/providers/Microsoft.Storage/storageAccounts/sa1`;

const PARAMS: Readonly<Record<string, string>> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg1",
  pricingName: "default",
  securityContactName: "default1",
  workspaceSettingName: "default1",
  resourceId: RESOURCE_ID,
  scope: SCOPE,
  complianceName: "2018-01-01Z",
  informationProtectionPolicyName: "custom",
  settingName: "MCAS",
};

const BODIES: readonly (readonly [string, Record<string, unknown>])[] = [
  ["autoProvisioningSettings", { properties: { autoProvision: "On" } }],
  ["pricings", { properties: { pricingTier: "Standard" } }],
  [
    "securityContacts",
    { properties: { email: "john@contoso.com", alertNotifications: "On", alertsToAdmins: "Off" } },
  ],
  ["workspaceSettings", { properties: { workspaceId: "/workspaces/ws1", scope: SCOPE } }],
  ["advancedThreatProtectionSettings", { properties: { isEnabled: true } }],
  ["informationProtectionPolicies", { properties: { labels: { a: { displayName: "Public" } } } }],
  ["settings", { kind: "DataExportSetting" }],
];

function bodyFor(template: string): Record<string, unknown> {
  const match = BODIES.find(([fragment]) => template.includes(fragment));
  return match ? match[1] : {};
}

function pathParams(template: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    const value = PARAMS[key];
    if (value === undefined) {
      throw new Error(`no sample for ${key}`);
    }
    out[key] =
      key === "settingName" && template.includes("advancedThreatProtectionSettings") ? "current" : value;
  }
  return out;
}

function takesBody(method: string): boolean {
  return method === "PUT" || method === "PATCH";
}

function recordedFetch(): { fetch: FetchLike; calls: { method: string; pathname: string }[] } {
  const calls: { method: string; pathname: string }[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    calls.push({ method: (init?.method ?? "GET").toUpperCase(), pathname: url.pathname });
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("every endpoint of the manifest is callable", () => {
  test("client.call targets the documented method and path", async () => {
    const { fetch, calls } = recordedFetch();
    const client = new SecurityCenterClient({ fetch });
    for (const entry of SDK_ENDPOINTS) {
      const params = pathParams(entry.path);
      const expected = entry.path
        .replace(/\{([^}]+)\}/g, (_match, key: string) => params[key] ?? "")
        .replace(/\/{2,}/g, "/");
      await client.call(entry.method, entry.path, params, {
        body: takesBody(entry.method) ? bodyFor(entry.path) : undefined,
      });
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(entry.method);
      expect(call?.pathname).toBe(expected);
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("a missing path parameter is rejected before any request", async () => {
    const { fetch, calls } = recordedFetch();
    const client = createClient({ fetch });
    await expect(
      client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings", {})
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("a traversal segment in a path parameter is rejected", async () => {
    const { fetch, calls } = recordedFetch();
    const client = createClient({ fetch });
    await expect(client.getSubscriptionPricing(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(calls).toHaveLength(0);
  });

  test("non-2xx responses surface as ApiError with status and body", async () => {
    const notFound: FetchLike = async () =>
      new Response(JSON.stringify({ error: { code: "NotFound" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    const client = createClient({ fetch: notFound, maxRetries: 0 });
    const error = await client.getSubscriptionPricing(SUBSCRIPTION, "default").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const empty: FetchLike = async () => new Response(null, { status: 204 });
    const client = createClient({ fetch: empty });
    await expect(client.deleteSecurityContact(SUBSCRIPTION, "default1")).resolves.toBeUndefined();
  });

  test("extra headers are sanitised against CRLF injection", async () => {
    const { fetch } = recordedFetch();
    const client = createClient({ fetch, headers: { "x-trace": "ok" } });
    await expect(
      createClient({ fetch, headers: { "x-trace": "a\r\nb" }, maxRetries: 0 }).listSettings(SUBSCRIPTION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const result = await client.listSettings(SUBSCRIPTION);
    expect(result).toEqual({});
  });
});

describe("every MCP tool validates its inputs", () => {
  test("path-only tools accept their parameters and body tools require a body", () => {
    for (const tool of MCP_TOOLS) {
      const params = pathParams(tool.path);
      if (takesBody(tool.method)) {
        expect(tool.inputSchema.safeParse(params).success).toBe(false);
        expect(tool.inputSchema.safeParse({ ...params, body: bodyFor(tool.path) }).success).toBe(true);
      } else {
        expect(tool.inputSchema.safeParse(params).success).toBe(true);
        expect(tool.inputSchema.safeParse({ ...params, body: {} }).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ ...params, unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes against a healthy provider", async () => {
    const { fetch, calls } = recordedFetch();
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    for (const tool of MCP_TOOLS) {
      const params = pathParams(tool.path);
      const input = takesBody(tool.method) ? { ...params, body: bodyFor(tool.path) } : params;
      const result = await server.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
  });

  test("enum constrained settings reject out-of-range values", () => {
    const getSetting = MCP_TOOLS.find((tool) => tool.name === "settings_get");
    if (!getSetting) {
      throw new Error("settings_get tool missing");
    }
    expect(
      getSetting.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, settingName: "WDATP" }).success
    ).toBe(true);
    expect(
      getSetting.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, settingName: "NOPE" }).success
    ).toBe(false);
  });
});
