import { describe, expect, test } from "bun:test";
import { ApiError, GkeHubClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import spec from "../../../specs/valid/apisguru-apis-googleapis.com-gkehub-v1-openapi.json";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

interface SpecOperation {
  method: string;
  path: string;
  operationId: string;
}

function specOperations(): SpecOperation[] {
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: SpecOperation[] = [];
  const paths = (spec as { paths: Record<string, Record<string, { operationId?: string }>> }).paths;
  for (const [path, ops] of Object.entries(paths)) {
    for (const method of methods) {
      const op = ops[method];
      if (op) {
        out.push({ method: method.toUpperCase(), path, operationId: op.operationId ?? `${method}_${path}` });
      }
    }
  }
  return out;
}

const SPEC_OPERATIONS = specOperations();

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = SPEC_OPERATIONS.map((op) => `${op.method} ${op.path}`).sort();
    const actual = SDK_ENDPOINTS.map((op) => `${op.method} ${op.path}`).sort();
    expect(actual).toEqual(expected);
    expect(SPEC_OPERATIONS.length).toBe(24);
    expect(SDK_ENDPOINTS.every((op) => op.operationId.length > 0)).toBe(true);
  });
});

describe("GkeHubClient", () => {
  test("builds same-origin URLs from the OpenAPI server and rejects foreign protocols", () => {
    const client = new GkeHubClient();
    expect(client.baseUrl).toBe("https://gkehub.googleapis.com/");
    expect(client.buildUrl("/v1/projects/p/locations").toString()).toBe(
      "https://gkehub.googleapis.com/v1/projects/p/locations"
    );
    expect(new URL(client.buildUrl("/v1/projects/p", { key: "k" })).searchParams.get("key")).toBe("k");
    expect(() => new GkeHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("projectsLocationsList sends GET with query params and decodes JSON", async () => {
    const payload = { locations: [{ name: "projects/p/locations/global" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GkeHubClient({ fetch });
    const result = await client.projectsLocationsList({ name: "projects/p", pageSize: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the access token as a Bearer header and the API key as a query param", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, accessToken: "secret-token", apiKey: "api-key" });
    await client.projectsLocationsScopesList({ parent: "projects/p/locations/l" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key");
  });

  test("projectsLocationsScopesRbacrolebindingsPatch sends JSON body and field mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new GkeHubClient({ fetch });
    await client.projectsLocationsScopesRbacrolebindingsPatch(
      { name: "projects/p/locations/l/scopes/s/rbacrolebindings/r", updateMask: "user" },
      { user: "alice" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ user: "alice" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/scopes/s/rbacrolebindings/r");
    expect(url.searchParams.get("updateMask")).toBe("user");
  });

  test("keeps hierarchical slashes but strips dot-segment path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });
    await client.projectsLocationsScopesGetIamPolicy({
      resource: "projects/p/locations/l/scopes/../../secrets",
      "options.requestedPolicyVersion": 3,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/scopes/secrets:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    await client.projectsLocationsScopesGetIamPolicy({ resource: "projects/p/./admin" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/p/admin:getIamPolicy");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ scopes: [] })
    );
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectsLocationsScopesList({ parent: "projects/p/locations/l" })).resolves.toEqual({
      scopes: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.projectsLocationsOperationsList({ name: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new GkeHubClient({ fetch, maxRetries: 3 });
    await expect(client.projectsLocationsFleetsList({ parent: "projects/p/locations/l" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);

    const bad = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new GkeHubClient({ fetch: bad.fetch, maxRetries: 0 }).projectsLocationsFleetsList({
        parent: "projects/p/locations/l",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GkeHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.projectsLocationsScopesList({ parent: "projects/p" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("dispatch resolves templated paths and rejects invalid keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });
    await client.dispatch("GET /v1/{parent}/memberships", { pathParams: { parent: "projects/p/locations/l" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/memberships");
    expect(() => client.dispatch("GET /v1/{parent}/memberships", {})).toThrow("Missing path parameter");
    expect(() => client.dispatch("BOGUS", {})).toThrow("Invalid endpoint key");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const expected = SPEC_OPERATIONS.map((op) => `${op.method} ${op.path}`).sort();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are derived from operationIds and stay unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("gkehub_projects_locations_scopes_list");
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ scopes: [{ name: "scopes/a" }] }));
    const tools = createMcpTools(new GkeHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gkehub_projects_locations_scopes_list");
    if (!tool) {
      throw new Error("scopes list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"scopes\":[{\"name\":\"scopes/a\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("create handler sends the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const server = createMcpServer(new GkeHubClient({ fetch }));
    const result = await server.callTool("gkehub_projects_locations_memberships_create", {
      parent: "projects/p/locations/l",
      membershipId: "m1",
      body: { description: "cluster" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "cluster" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("membershipId")).toBe("m1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new GkeHubClient({ fetch }));
    const invalid = await server.callTool("gkehub_projects_locations_scopes_getIamPolicy", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gkehub_projects_locations_scopes_getIamPolicy", {
      resource: "projects/p/locations/l/scopes/s",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new GkeHubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
