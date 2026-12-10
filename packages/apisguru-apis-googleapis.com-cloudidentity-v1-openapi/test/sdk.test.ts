import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CloudIdentityApiError, CloudIdentityClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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
): CloudIdentityClient {
  return new CloudIdentityClient({
    baseUrl: "https://cloudidentity.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

/** Splits a recorded URL into its path and decoded query pairs. */
function splitUrl(raw: string): { pathname: string; query: Record<string, string> } {
  const url = new URL(raw);
  const query: Record<string, string> = {};
  for (const [key, value] of url.searchParams) {
    query[key] = value;
  }
  return { pathname: `${url.origin}${url.pathname}`, query };
}

const BASE = "https://cloudidentity.googleapis.com";

describe("CloudIdentityClient", () => {
  test("listDevices issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { devices: [{ name: "devices/1" }] }));
    const client = makeClient(fetch);
    const result = await client.listDevices({ customer: "customers/my_customer", pageSize: 5, view: "COMPANY_INVENTORY" });
    expect(result.devices).toEqual([{ name: "devices/1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const { pathname, query } = splitUrl(String(calls[0]?.url));
    expect(pathname).toBe(`${BASE}/v1/devices`);
    expect(query).toEqual({ customer: "customers/my_customer", pageSize: "5", view: "COMPANY_INVENTORY" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createDevice sends a JSON body and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/abc", done: false }));
    const client = makeClient(fetch);
    const op = await client.createDevice({ deviceId: "device-1", hostname: "laptop" }, { customer: "customers/my_customer" });
    expect(op.name).toBe("operations/abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ deviceId: "device-1", hostname: "laptop" });
    expect(calls[0]?.url).toBe(`${BASE}/v1/devices?customer=customers%2Fmy_customer`);
  });

  test("getInboundSsoAssignment interpolates a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "inboundSsoAssignments/7", ssoMode: "SAML_SSO" }));
    const client = makeClient(fetch);
    const assignment = await client.getInboundSsoAssignment("inboundSsoAssignments/7", { readMask: "member_restriction" });
    expect(assignment.ssoMode).toBe("SAML_SSO");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/inboundSsoAssignments/7?readMask=member_restriction`);
  });

  test("modifyMembershipRoles posts to the custom verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { membership: { name: "groups/g/memberships/m" } }));
    const client = makeClient(fetch);
    const result = await client.modifyMembershipRoles("groups/g/memberships/m", { addRoles: [{ name: "OWNER" }] });
    expect(result.membership?.name).toBe("groups/g/memberships/m");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/groups/g/memberships/m:modifyMembershipRoles`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ addRoles: [{ name: "OWNER" }] });
  });

  test("isInvitableUser tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.isInvitableUser("customers/c/userinvitations/a@b.com")).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe(`${BASE}/v1/customers/c/userinvitations/a%40b.com:isInvitableUser`);
  });

  test("deleteInboundSsoAssignment accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteInboundSsoAssignment("inboundSsoAssignments/7")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/inboundSsoAssignments/7`);
  });

  test("lookupDeviceUsers encodes query values of the custom verb endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { names: ["devices/1/deviceUsers/2"] }));
    const client = makeClient(fetch);
    const result = await client.lookupDeviceUsers("devices/-/deviceUsers", { userId: "me", androidId: "abc" });
    expect(result.names).toEqual(["devices/1/deviceUsers/2"]);
    const { pathname, query } = splitUrl(String(calls[0]?.url));
    expect(pathname).toBe(`${BASE}/v1/devices/-/deviceUsers:lookup`);
    expect(query).toEqual({ userId: "me", androidId: "abc" });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { groups: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listGroups({ parent: "customers/C0123abc" });
    expect(result.groups).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { hasMembership: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.checkTransitiveMembership("groups/g", { query: "member_key_id == 'a'" });
    expect(result.hasMembership).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CloudIdentityApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Group not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.listGroups({ parent: "customers/C0123abc" }).catch((e: unknown) => e);
    expect(err instanceof CloudIdentityApiError).toBe(true);
    const apiError = err as CloudIdentityApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Group not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new CloudIdentityClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listInboundSsoAssignments();
    await client.listInboundSamlSsoProfiles();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment but keeps separators", () => {
    const url = buildUrl(`${BASE}`, "/v1/{name}:approve", { name: "devices/a b/deviceUsers/c d" });
    expect(url).toBe(`${BASE}/v1/devices/a%20b/deviceUsers/c%20d:approve`);
  });

  test("drops undefined query values and keeps booleans", () => {
    const url = buildUrl(`${BASE}`, "/v1/groups", undefined, { pageSize: 10, pageToken: undefined, prettyPrint: true });
    expect(url).toBe(`${BASE}/v1/groups?pageSize=10&prettyPrint=true`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(`${BASE}`, "/v1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl(`${BASE}`, "/v1/{name}", { name: "groups/../admin" })).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl(`${BASE}`, "/v1/{name}", { name: "groups/a\r\nX-Injected: 1" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/groups")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(`${BASE}`, "/v1/{name}", {})).toThrow("Missing required path parameter");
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

  test("devices_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { devices: [{ name: "devices/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("devices_list", { customer: "customers/my_customer" }, client);
    expect(result).toEqual({ devices: [{ name: "devices/1" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/devices?customer=customers%2Fmy_customer`);
  });

  test("memberships_create handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "memberships_create",
      { parent: "groups/g1", body: { preferredMemberKey: { id: "dev@example.com" }, roles: [{ name: "MEMBER" }] } },
      client
    );
    expect(result).toEqual({ name: "operations/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/groups/g1/memberships`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      preferredMemberKey: { id: "dev@example.com" },
      roles: [{ name: "MEMBER" }],
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("devices_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pageSize: -1 }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("inbound_sso_assignments_patch forwards the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/2" }));
    const client = makeClient(fetch);
    await callMcpTool(
      "inbound_sso_assignments_patch",
      { name: "inboundSsoAssignments/9", updateMask: "rank", body: { rank: 1 } },
      client
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`${BASE}/v1/inboundSsoAssignments/9?updateMask=rank`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ rank: 1 });
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-cloudidentity-v1-openapi", "test"))).toBe(
      true
    );
  });
});
