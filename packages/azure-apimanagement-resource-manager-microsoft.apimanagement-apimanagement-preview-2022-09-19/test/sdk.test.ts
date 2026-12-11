import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

const requests: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let putFailuresLeft = 0;

const USER_BASE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users/u-1";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: await request.text(),
      });
      if (url.pathname === "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users") {
        return Response.json({ value: [{ name: "u-1", email: "a@b.test" }], nextLink: null });
      }
      if (url.pathname === USER_BASE && request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (url.pathname === USER_BASE && request.method === "PUT") {
        if (putFailuresLeft > 0) {
          putFailuresLeft -= 1;
          return Response.json({ error: { code: "TooManyRequests" } }, { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ name: "u-1" }, { status: 201, headers: { ETag: "\"etag-2\"" } });
      }
      if (url.pathname === USER_BASE && request.method === "GET") {
        return Response.json({ name: "u-1", email: "a@b.test" });
      }
      if (url.pathname === USER_BASE && request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === `${USER_BASE}/generateSsoUrl`) {
        return Response.json({ value: "https://portal.test/sso" });
      }
      if (url.pathname === `${USER_BASE}/groups`) {
        return Response.json({ value: [{ name: "g-1" }] });
      }
      if (url.pathname === `${USER_BASE}/subscriptions`) {
        return Response.json({ value: [{ name: "s-1" }] });
      }
      if (url.pathname === `${USER_BASE}/subscriptions/s-1`) {
        return Response.json({ name: "s-1", state: "active" });
      }
      if (url.pathname === `${USER_BASE}/identities`) {
        return Response.json({ value: [{ provider: "Azure", id: "id-1" }] });
      }
      if (url.pathname === `${USER_BASE}/token`) {
        return Response.json({ value: "token-1" });
      }
      if (url.pathname === `${USER_BASE}/confirmations/password/send`) {
        return new Response(null, { status: 204 });
      }
      return Response.json({ error: { code: "NotFound" } }, { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: { accessToken?: string; maxRetries?: number; baseDelayMs?: number } = {}): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl,
    accessToken: options.accessToken ?? "test-token",
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: 5_000,
  });
}

const ids = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const userIds = { ...ids, userId: "u-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(13);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient against a live mock server", () => {
  test("listUsers sends paging filters, api-version and bearer token", async () => {
    requests.length = 0;
    const result = await client().listUsers({ ...ids, top: 5, skip: 2, filter: "state eq 'active'", expandGroups: true });
    expect(result.value).toEqual([{ name: "u-1", email: "a@b.test" }]);
    const call = requests[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users");
    expect(call?.search.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("$filter")).toBe("state eq 'active'");
    expect(call?.search.get("expandGroups")).toBe("true");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getUserEntityTag reads the ETag header of a HEAD response", async () => {
    requests.length = 0;
    const result = await client().getUserEntityTag(userIds);
    expect(result.etag).toBe("\"etag-1\"");
    expect(requests[0]?.method).toBe("HEAD");
    expect(requests[0]?.pathname).toBe(USER_BASE);
  });

  test("getUser decodes the user payload", async () => {
    const result = await client().getUser(userIds);
    expect(result).toEqual({ name: "u-1", email: "a@b.test" });
  });

  test("createOrUpdateUser retries a 429 and sends the JSON body with If-Match", async () => {
    requests.length = 0;
    putFailuresLeft = 1;
    const result = await client({ maxRetries: 1 }).createOrUpdateUser({
      ...userIds,
      notify: true,
      ifMatch: "\"etag-1\"",
      body: { email: "a@b.test", firstName: "A" },
    });
    expect(result).toEqual({ name: "u-1" });
    expect(requests.length).toBe(2);
    const last = requests[1];
    expect(last?.method).toBe("PUT");
    expect(last?.search.get("notify")).toBe("true");
    expect(last?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(last?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ email: "a@b.test", firstName: "A" });
  });

  test("deleteUser returns void for a 204 response and forwards If-Match", async () => {
    requests.length = 0;
    await expect(client().deleteUser({ ...userIds, ifMatch: "\"etag-1\"", deleteSubscriptions: true })).resolves.toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.search.get("deleteSubscriptions")).toBe("true");
    expect(requests[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("subscription and identity helpers hit their nested routes", async () => {
    requests.length = 0;
    const subscription = await client().getUserSubscription({ ...userIds, sid: "s-1" });
    expect(subscription).toEqual({ name: "s-1", state: "active" });
    expect(requests[0]?.pathname).toBe(`${USER_BASE}/subscriptions/s-1`);
    const identities = await client().listUserIdentities(userIds);
    expect(identities.value).toEqual([{ provider: "Azure", id: "id-1" }]);
    const token = await client().getSharedAccessToken({ ...userIds, body: { keyType: "primary", expiry: "1h" } });
    expect(token).toEqual({ value: "token-1" });
  });

  test("surfaces ApiError for a 404 response", async () => {
    const missing = { ...ids, userId: "u-404" };
    const error = await client().getUser(missing).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("rejects path traversal parameters", async () => {
    await expect(client().getUser({ ...ids, userId: "../escape" })).rejects.toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_users handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const entry = tools.find((candidate) => candidate.name === "list_users");
    if (!entry) {
      throw new Error("list_users tool missing");
    }
    const result = await entry.handler({ ...ids, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("u-1");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("get_user", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("get_user", { ...ids, userId: "u-404" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(13);
  });

  test("generate_sso_url and send_password_confirmation handlers run", async () => {
    const mcp = createMcpServer(client());
    const sso = await mcp.callTool("generate_sso_url", userIds);
    expect(sso.content[0]?.text).toContain("portal.test");
    const confirmation = await mcp.callTool("send_password_confirmation", { ...userIds, appType: "developerPortal" });
    expect(confirmation.isError).toBeUndefined();
    expect(confirmation.content[0]?.text).toBe("ok");
  });
});
