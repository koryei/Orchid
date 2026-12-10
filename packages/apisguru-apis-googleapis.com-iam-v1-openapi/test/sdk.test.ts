import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const SPEC_KEYS = [
  "POST /v1/iamPolicies:lintPolicy",
  "POST /v1/iamPolicies:queryAuditableServices",
  "POST /v1/permissions:queryTestablePermissions",
  "GET /v1/roles",
  "POST /v1/roles:queryGrantableRoles",
  "GET /v1/{location}/workforcePools",
  "POST /v1/{location}/workforcePools",
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "PUT /v1/{name}",
  "GET /v1/{name}/keys",
  "POST /v1/{name}/keys",
  "POST /v1/{name}/keys:upload",
  "GET /v1/{name}/serviceAccounts",
  "POST /v1/{name}/serviceAccounts",
  "POST /v1/{name}:disable",
  "POST /v1/{name}:enable",
  "POST /v1/{name}:signBlob",
  "POST /v1/{name}:signJwt",
  "POST /v1/{name}:undelete",
  "GET /v1/{parent}/keys",
  "POST /v1/{parent}/keys",
  "GET /v1/{parent}/providers",
  "POST /v1/{parent}/providers",
  "GET /v1/{parent}/roles",
  "POST /v1/{parent}/roles",
  "GET /v1/{parent}/workloadIdentityPools",
  "POST /v1/{parent}/workloadIdentityPools",
  "POST /v1/{resource}:getIamPolicy",
  "POST /v1/{resource}:setIamPolicy",
  "POST /v1/{resource}:testIamPermissions",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(SPEC_KEYS);
    expect(new Set(keys).size).toBe(SPEC_KEYS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRoles hits GET /v1/roles with query params and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ roles: [{ name: "roles/viewer" }], nextPageToken: "" }));
    const client = new OrchidClient({ fetch, accessToken: "tok", apiKey: "k1" });
    const result = await client.listRoles({ pageSize: 5, view: "FULL" });
    expect(result.roles?.[0]?.name).toBe("roles/viewer");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/roles");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("key")).toBe("k1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRole keeps hierarchical resource names unescaped", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "roles/viewer", includedPermissions: ["a.b"] }));
    const client = createClient({ fetch });
    const role = await client.getRole("roles/viewer", { publicKeyType: "TYPE_NONE" });
    expect(role.includedPermissions).toEqual(["a.b"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/roles/viewer");
    expect(url.searchParams.get("publicKeyType")).toBe("TYPE_NONE");
  });

  test("getIamPolicy posts a JSON body to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy(
      "projects/p/serviceAccounts/sa@p.iam.gserviceaccount.com",
      { options: { requestedPolicyVersion: 3 } },
      { "options.requestedPolicyVersion": 3 }
    );
    expect(policy.version).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/serviceAccounts/sa@p.iam.gserviceaccount.com:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
  });

  test("array query params are repeated instead of comma joined", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [] }));
    const client = new OrchidClient({ fetch });
    await client.listServiceAccountKeys("projects/-/serviceAccounts/x", {
      keyTypes: ["USER_MANAGED", "SYSTEM_MANAGED"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("keyTypes")).toEqual(["USER_MANAGED", "SYSTEM_MANAGED"]);
  });

  test("missing path parameter is rejected before any request", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.resolvePath("/v1/{name}/keys")).toThrow("Missing path parameter: name");
  });

  test("rejects unsupported protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/roles")).toThrow(
      "Unsupported protocol"
    );
  });

  test("never escapes the configured origin", () => {
    const url = new OrchidClient().buildUrl("//evil.test/v1/roles");
    expect(url.origin).toBe("https://iam.googleapis.com");
    expect(url.pathname).toBe("//evil.test/v1/roles");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listRoles()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("roles_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "roles/viewer" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "iam.roles.get");
    if (!tool) {
      throw new Error("iam.roles.get tool missing");
    }
    const result = await tool.handler({ path: { name: "roles/viewer" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"roles/viewer"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/roles/viewer");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iam_roles_list", { query: { view: "NOPE" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iam_roles_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_KEYS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-iam-v1-openapi");
  });

  test("workforce pool create forwards path, query and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("iam_locations_workforcePools_create", {
      path: { location: "locations/global" },
      query: { workforcePoolId: "pool-1" },
      body: { displayName: "Pool" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locations/global/workforcePools");
    expect(url.searchParams.get("workforcePoolId")).toBe("pool-1");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Pool" });
  });
});

describe("retry behaviour", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ roles: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRoles()).resolves.toEqual({ roles: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRoles().catch((err: unknown) => err);
    expect(calls).toHaveLength(2);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listRoles()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRoles()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRoles({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});
