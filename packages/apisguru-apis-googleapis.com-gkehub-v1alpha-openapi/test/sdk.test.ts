import { describe, expect, test } from "bun:test";
import {
  GkeHubApiError,
  GkeHubClient,
  SDK_ENDPOINTS,
  type JsonObject,
} from "../src/client";
import { fillPath } from "../src/paths";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://gkehub.googleapis.com";
const PROJECT = "projects/p1/locations/global";
const MEMBERSHIP = `${PROJECT}/memberships/m1`;
const SCOPE = `${PROJECT}/scopes/s1`;

describe("GkeHubClient", () => {
  test("listMemberships GETs the memberships collection with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ resources: [{ name: MEMBERSHIP }], nextPageToken: "tok" })
    );
    const client = new GkeHubClient({ fetch, headers: { "X-Goog-User-Project": "p1" } });

    const res = await client.listMemberships(
      { parent: PROJECT },
      { query: { pageSize: 25, filter: "state = READY" } }
    );

    expect(res.resources?.[0]?.name).toBe(MEMBERSHIP);
    expect(res.nextPageToken).toBe("tok");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    const url = new URL(call.url);
    expect(url.origin + url.pathname).toBe(`${BASE}/v1alpha/${PROJECT}/memberships`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("state = READY");
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Goog-User-Project")).toBe("p1");
    expect(call.body).toBeUndefined();
  });

  test("createMembership POSTs JSON with the membershipId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = new GkeHubClient({ fetch });

    const res = await client.createMembership(
      { parent: PROJECT },
      { description: "first" },
      { query: { membershipId: "m1" } }
    );

    expect(res.name).toBe("operations/op1");
    const call = calls[0] as RecordedCall;
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/v1alpha/${PROJECT}/memberships`);
    expect(url.searchParams.get("membershipId")).toBe("m1");
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ description: "first" });
  });

  test("getRbacrolebinding fills the path template with the raw resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${MEMBERSHIP}/rbacrolebindings/r1` }));
    const client = new GkeHubClient({ fetch });

    const name = `${MEMBERSHIP}/rbacrolebindings/r1`;
    const res = await client.getRbacrolebinding({ name });

    expect(res.name).toBe(name);
    expect(new URL((calls[0] as RecordedCall).url).pathname).toBe(`/v1alpha/${name}`);
  });

  test("cancelOperation POSTs to the colon-verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await client.cancelOperation({ name: "operations/op1" }, {});

    const call = calls[0] as RecordedCall;
    expect(new URL(call.url).pathname).toBe("/v1alpha/operations/op1:cancel");
    expect(call.method).toBe("POST");
  });

  test("getIamPolicy sends options.requestedPolicyVersion as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "abc" }));
    const client = new GkeHubClient({ fetch });

    const res = await client.getIamPolicy(
      { resource: SCOPE },
      { query: { "options.requestedPolicyVersion": 3 } }
    );

    expect(res.version).toBe(3);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe(`/v1alpha/${SCOPE}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ locations: [] });
    });
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    const res = await client.listLocations({ name: "projects/p1" });

    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ operations: [] });
    });
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    const res = await client.listOperations({ name: "projects/p1" });

    expect(res.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws GkeHubApiError carrying status and body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 400, message: "bad request", status: "INVALID_ARGUMENT" } }, 400)
    );
    const client = new GkeHubClient({ fetch });

    let caught: unknown;
    try {
      await client.listScopes({ parent: PROJECT });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GkeHubApiError);
    const apiError = caught as GkeHubApiError;
    expect(apiError.status).toBe(400);
    expect(((apiError.body as JsonObject).error as JsonObject).status).toBe("INVALID_ARGUMENT");
    expect(calls).toHaveLength(1);
  });

  test("does not retry beyond maxRetries on a persistent 502", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    await expect(client.listFleets({ parent: PROJECT })).rejects.toBeInstanceOf(GkeHubApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const client = new GkeHubClient({ fetch: mockFetch(never).fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listPermittedScopes({ parent: PROJECT })).rejects.toThrow();
  });

  test("buildUrl keeps the base path and appends repeated query values", () => {
    const client = new GkeHubClient({ baseUrl: "https://example.test/v1alpha" });
    const url = new URL(client.buildUrl("/things", { alt: "json", tag: ["a", "b"] }));
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha/things");
    expect(url.searchParams.getAll("tag")).toEqual(["a", "b"]);
  });

  test("fillPath keeps resource-name slashes and rejects a missing parameter", () => {
    expect(() => fillPath("/v1alpha/{name}", {})).toThrow(/Missing path parameter/);
    expect(fillPath("/v1alpha/{name}/locations", { name: "projects/a b/locations/global" })).toBe(
      "/v1alpha/projects/a%20b/locations/global/locations"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 29 unique method/path operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(29);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1alpha/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("GET /v1alpha/{parent}/memberships")).toBe(true);
    expect(keys.has("POST /v1alpha/{name}:cancel")).toBe(true);
    expect(keys.has("DELETE /v1alpha/{name}")).toBe(true);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const create = findTool("memberships_create");
    expect(create).toBeDefined();
    expect(create?.inputSchema.safeParse({ parent: PROJECT }).success).toBe(false);
    expect(
      create?.inputSchema.safeParse({ parent: PROJECT, membershipId: "Bad_ID", body: {} }).success
    ).toBe(false);
    expect(
      create?.inputSchema.safeParse({ parent: PROJECT, membershipId: "m1", body: {} }).success
    ).toBe(true);
    expect(findTool("scopes_getIamPolicy")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("rbacrolebindings_patch")?.inputSchema.safeParse({ name: "x" }).success).toBe(
      false
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ scopes: [{ name: SCOPE }] }));
    const client = new GkeHubClient({ fetch });

    const res = await callTool("scopes_list", { parent: PROJECT }, client);

    expect((res as JsonObject).scopes).toEqual([{ name: SCOPE }]);
    const call = calls[0] as RecordedCall;
    expect(new URL(call.url).pathname).toBe(`/v1alpha/${PROJECT}/scopes`);
    expect(call.method).toBe("GET");
  });

  test("every MCP handler reaches its own endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    const cases: Array<{ tool: string; input: JsonObject; path: string; method: string }> = [
      { tool: "rbacrolebindings_get", input: { name: MEMBERSHIP }, path: `/${MEMBERSHIP}`, method: "GET" },
      { tool: "rbacrolebindings_delete", input: { name: MEMBERSHIP }, path: `/${MEMBERSHIP}`, method: "DELETE" },
      {
        tool: "rbacrolebindings_patch",
        input: { name: MEMBERSHIP, updateMask: "role", body: { role: { predefinedRole: "VIEW" } } },
        path: `/${MEMBERSHIP}?updateMask=role`,
        method: "PATCH",
      },
      {
        tool: "locations_list",
        input: { name: "projects/p1", pageSize: 5 },
        path: "/projects/p1/locations?pageSize=5",
        method: "GET",
      },
      { tool: "operations_list", input: { name: "projects/p1" }, path: "/projects/p1/operations", method: "GET" },
      {
        tool: "operations_cancel",
        input: { name: "operations/op1" },
        path: "/operations/op1:cancel",
        method: "POST",
      },
      {
        tool: "memberships_generateConnectManifest",
        input: { name: MEMBERSHIP, isUpgrade: true },
        path: `/${MEMBERSHIP}:generateConnectManifest?isUpgrade=true`,
        method: "GET",
      },
      { tool: "bindings_list", input: { parent: MEMBERSHIP }, path: `/${MEMBERSHIP}/bindings`, method: "GET" },
      {
        tool: "bindings_create",
        input: { parent: MEMBERSHIP, membershipBindingId: "b1", body: {} },
        path: `/${MEMBERSHIP}/bindings?membershipBindingId=b1`,
        method: "POST",
      },
      {
        tool: "features_list",
        input: { parent: PROJECT, orderBy: "name" },
        path: `/${PROJECT}/features?orderBy=name`,
        method: "GET",
      },
      {
        tool: "features_create",
        input: { parent: PROJECT, featureId: "f1", body: { name: "features/f1" } },
        path: `/${PROJECT}/features?featureId=f1`,
        method: "POST",
      },
      { tool: "fleets_list", input: { parent: PROJECT }, path: `/${PROJECT}/fleets`, method: "GET" },
      {
        tool: "fleets_create",
        input: { parent: PROJECT, body: { displayName: "Fleet One" } },
        path: `/${PROJECT}/fleets`,
        method: "POST",
      },
      { tool: "memberships_list", input: { parent: PROJECT }, path: `/${PROJECT}/memberships`, method: "GET" },
      {
        tool: "memberships_create",
        input: { parent: PROJECT, membershipId: "m1", body: {} },
        path: `/${PROJECT}/memberships?membershipId=m1`,
        method: "POST",
      },
      {
        tool: "memberships_listAdmin",
        input: { parent: PROJECT },
        path: `/${PROJECT}/memberships:listAdmin`,
        method: "GET",
      },
      {
        tool: "memberships_validateCreate",
        input: { parent: PROJECT, body: { membershipId: "m1" } },
        path: `/${PROJECT}/memberships:validateCreate`,
        method: "POST",
      },
      { tool: "namespaces_list", input: { parent: SCOPE }, path: `/${SCOPE}/namespaces`, method: "GET" },
      {
        tool: "namespaces_create",
        input: { parent: SCOPE, scopeNamespaceId: "ns1", body: {} },
        path: `/${SCOPE}/namespaces?scopeNamespaceId=ns1`,
        method: "POST",
      },
      {
        tool: "rbacrolebindings_list",
        input: { parent: SCOPE },
        path: `/${SCOPE}/rbacrolebindings`,
        method: "GET",
      },
      {
        tool: "rbacrolebindings_create",
        input: { parent: SCOPE, rbacrolebindingId: "r1", body: {} },
        path: `/${SCOPE}/rbacrolebindings?rbacrolebindingId=r1`,
        method: "POST",
      },
      {
        tool: "rbacrolebindings_generateMembershipRBACRoleBindingYAML",
        input: { parent: MEMBERSHIP, rbacrolebindingId: "r1", body: {} },
        path: `/${MEMBERSHIP}/rbacrolebindings:generateMembershipRBACRoleBindingYAML?rbacrolebindingId=r1`,
        method: "POST",
      },
      { tool: "scopes_list", input: { parent: PROJECT }, path: `/${PROJECT}/scopes`, method: "GET" },
      {
        tool: "scopes_create",
        input: { parent: PROJECT, scopeId: "s1", body: {} },
        path: `/${PROJECT}/scopes?scopeId=s1`,
        method: "POST",
      },
      {
        tool: "scopes_listPermitted",
        input: { parent: PROJECT },
        path: `/${PROJECT}/scopes:listPermitted`,
        method: "GET",
      },
      {
        tool: "scopes_listMemberships",
        input: { scopeName: SCOPE },
        path: `/${SCOPE}:listMemberships`,
        method: "GET",
      },
      {
        tool: "scopes_getIamPolicy",
        input: { resource: SCOPE, requestedPolicyVersion: 1 },
        path: `/${SCOPE}:getIamPolicy?options.requestedPolicyVersion=1`,
        method: "GET",
      },
      {
        tool: "scopes_setIamPolicy",
        input: { resource: SCOPE, body: { policy: { version: 3 } } },
        path: `/${SCOPE}:setIamPolicy`,
        method: "POST",
      },
      {
        tool: "scopes_testIamPermissions",
        input: { resource: SCOPE, body: { permissions: ["gkehub.memberships.get"] } },
        path: `/${SCOPE}:testIamPermissions`,
        method: "POST",
      },
    ];

    expect(cases).toHaveLength(MCP_TOOLS.length);
    for (const testCase of cases) {
      const tool = findTool(testCase.tool);
      expect(tool).toBeDefined();
      await tool?.handler(testCase.input, client);
    }

    const observed = calls.map((call) => {
      const url = new URL(call.url);
      return `${call.method} ${url.pathname.replace(/^\/v1alpha/, "")}${url.search}`;
    });
    const expected = cases.map((testCase) => `${testCase.method} ${testCase.path}`);
    expect(observed).toEqual(expected);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await expect(callTool("scopes_create", { parent: PROJECT }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
