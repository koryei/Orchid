import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DirectoryClient, DirectoryApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): DirectoryClient {
  return new DirectoryClient({
    baseUrl: "https://admin.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DirectoryClient", () => {
  test("usersList issues a bearer-authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { users: [{ id: "u1", primaryEmail: "a@b.com" }] }));
    const client = makeClient(fetch);
    const result = await client.usersList({ domain: "example.com", maxResults: 5 });
    expect(result.users?.[0]?.id).toBe("u1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory/v1/users?domain=example.com&maxResults=5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("groupsInsert sends a JSON body and returns the created group", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "g1", email: "team@example.com" }));
    const client = makeClient(fetch);
    const group = await client.groupsInsert({ email: "team@example.com", name: "Team" });
    expect(group.id).toBe("g1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ email: "team@example.com", name: "Team" });
  });

  test("membersUpdate interpolates and encodes both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { email: "m@example.com", role: "OWNER" }));
    const client = makeClient(fetch);
    const member = await client.membersUpdate("team@example.com", "m@example.com", { role: "OWNER" });
    expect(member.role).toBe("OWNER");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/groups/team%40example.com/members/m%40example.com"
    );
  });

  test("orgunitsDelete accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.orgunitsDelete("my_customer", "engineering")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customer/my_customer/orgunits/engineering"
    );
  });

  test("printServersGet resolves a slash-containing resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ps1", displayName: "Queue" }));
    const client = makeClient(fetch);
    const server = await client.printServersGet("customers/C01/printServers/ps1");
    expect(server.displayName).toBe("Queue");
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory/v1/customers/C01/printServers/ps1");
  });

  test("chromeosIssueCommand keeps the non-slash `:issueCommand` suffix intact", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { commandId: "42" }));
    const client = makeClient(fetch);
    const response = await client.chromeosIssueCommand("C01", "dev-1", { commandType: "REBOOT" });
    expect(response.commandId).toBe("42");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customer/C01/devices/chromeos/dev-1:issueCommand"
    );
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "rate" }, { "Retry-After": "1" }) : jsonResponse(200, { items: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const asps = await client.aspsList("u1");
    expect(asps.items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DirectoryApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "User not found" } }));
    const client = makeClient(fetch);
    const err = await client.usersGet("missing").catch((failure: unknown) => failure);
    expect(err instanceof DirectoryApiError).toBe(true);
    const apiError = err as DirectoryApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("User not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.customersGet("my_customer");
    await client.customersGet("my_customer");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://admin.googleapis.com",
      "/admin/directory/v1/users/{userKey}",
      { userKey: "a b@c" },
      { projection: "full", pageToken: undefined }
    );
    expect(url).toBe("https://admin.googleapis.com/admin/directory/v1/users/a%20b%40c?projection=full");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://admin.googleapis.com", "/admin/directory/v1/{name}", { name: "customers/../secrets" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/admin/directory/v1/users")).toThrow();
  });

  test("keeps CR/LF out of the request line while preserving the query value", () => {
    const url = buildUrl("https://admin.googleapis.com", "/admin/directory/v1/users", undefined, {
      q: "a\r\nX-Injected: 1",
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get("q")).toBe("a\r\nX-Injected: 1");
    expect(url).not.toContain("X-Injected: 1\r\n");
    expect(() =>
      buildUrl("https://admin.googleapis.com", "/admin/directory/v1/{name}", { name: "a\r\nb" })
    ).toThrow();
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
    expect(mcpKeys.size).toBe(sdkKeys.size);
  });

  test("users_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { users: [{ id: "u1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("users_list", { domain: "example.com" }, client);
    expect(result).toEqual({ users: [{ id: "u1" }] });
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory/v1/users?domain=example.com");
  });

  test("chromeos_devices_move_to_ou handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "chromeos_devices_move_to_ou",
      { customerId: "C01", orgUnitPath: "/engineering", deviceIds: ["d1", "d2"] },
      client
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customer/C01/devices/chromeos/moveDevicesToOu?orgUnitPath=%2Fengineering"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ deviceIds: ["d1", "d2"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("users_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ userKey: "u1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ userKey: "u1" }).success).toBe(true);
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
      expect(ep.path.startsWith("/admin/directory")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-admin-directory_v1-openapi", "test"))).toBe(
      true
    );
  });
});

describe("operation coverage", () => {
  test("aspsGet interpolates a numeric codeId into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { codeId: 42 }));
    const client = makeClient(fetch);
    const asp = await client.aspsGet("u1", 42);
    expect(asp.codeId).toBe(42);
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory/v1/users/u1/asps/42");
  });

  test("printServersPatch sends updateMask as a query parameter with the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "ps1" }));
    const client = makeClient(fetch);
    await client.printServersPatch("customers/C01/printServers/ps1", { displayName: "Queue" }, { updateMask: "displayName" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customers/C01/printServers/ps1?updateMask=displayName"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "Queue" });
  });

  test("channelsStop posts to the non-v1 channel root", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.channelsStop({ id: "chan-1", type: "web_hook" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory_v1/channels/stop");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ id: "chan-1", type: "web_hook" });
  });

  test("buildingsInsert forwards coordinatesSource alongside the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { buildingId: "b1" }));
    const client = makeClient(fetch);
    await client.buildingsInsert("my_customer", { buildingName: "HQ" }, { coordinatesSource: "CLIENT_SPECIFIED" });
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customer/my_customer/resources/buildings?coordinatesSource=CLIENT_SPECIFIED"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ buildingName: "HQ" });
  });

  test("userAliasesWatch sends both channel body and event query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "chan-2" }));
    const client = makeClient(fetch);
    await client.userAliasesWatch("u1", { address: "https://hook.example" }, { event: "add" });
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory/v1/users/u1/aliases/watch?event=add");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ address: "https://hook.example" });
  });

  test("mobiledevicesDelete hits the mobile device resource path", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.mobiledevicesDelete("my_customer", "dev-9");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://admin.googleapis.com/admin/directory/v1/customer/my_customer/devices/mobile/dev-9"
    );
  });

  test("channels_stop MCP tool requires a body and dispatches", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS_BY_NAME.get("channels_stop");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    await callMcpTool("channels_stop", { body: { id: "chan-3" } }, client);
    expect(calls[0]?.url).toBe("https://admin.googleapis.com/admin/directory_v1/channels/stop");
  });
});
