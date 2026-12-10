import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudResourceManagerClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(24);
    expect(keys).toContain("GET /v1/liens");
    expect(keys).toContain("POST /v1/liens");
    expect(keys).toContain("POST /v1/organizations:search");
    expect(keys).toContain("GET /v1/projects");
    expect(keys).toContain("POST /v1/projects");
    expect(keys).toContain("DELETE /v1/projects/{projectId}");
    expect(keys).toContain("GET /v1/projects/{projectId}");
    expect(keys).toContain("PUT /v1/projects/{projectId}");
    expect(keys).toContain("POST /v1/projects/{projectId}:getAncestry");
    expect(keys).toContain("POST /v1/projects/{projectId}:undelete");
    expect(keys).toContain("POST /v1/projects/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/projects/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/projects/{resource}:testIamPermissions");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("POST /v1/{resource}:clearOrgPolicy");
    expect(keys).toContain("POST /v1/{resource}:getEffectiveOrgPolicy");
    expect(keys).toContain("POST /v1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:getOrgPolicy");
    expect(keys).toContain("POST /v1/{resource}:listAvailableOrgPolicyConstraints");
    expect(keys).toContain("POST /v1/{resource}:listOrgPolicies");
    expect(keys).toContain("POST /v1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:setOrgPolicy");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(
      SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("cloudresourcemanager."))
    ).toBe(true);
  });
});

describe("CloudResourceManagerClient", () => {
  test("projectsList sends query parameters and decodes the page", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ projects: [{ projectId: "p1", lifecycleState: "ACTIVE" }], nextPageToken: "n1" })
    );
    const client = new CloudResourceManagerClient({ fetch, accessToken: "token-abc" });
    const page = await client.projectsList({ pageSize: 2, filter: "name:howl" });
    expect(page.projects?.[0]?.projectId).toBe("p1");
    expect(page.nextPageToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
    expect(url.pathname).toBe("/v1/projects");
    expect(url.searchParams.get("pageSize")).toBe("2");
    expect(url.searchParams.get("filter")).toBe("name:howl");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("projectsCreate posts the project JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = new CloudResourceManagerClient({ fetch });
    const operation = await client.projectsCreate({ projectId: "p1", name: "My Project" });
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ projectId: "p1", name: "My Project" });
  });

  test("project path parameters keep resource-name slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ projectId: "p1" }));
    const client = new CloudResourceManagerClient({ fetch });
    await client.projectsGet("p1");
    await client.projectsDelete("p1");
    await client.projectsUpdate("p1", { name: "renamed" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/projects/p1",
      "DELETE /v1/projects/p1",
      "PUT /v1/projects/p1",
    ]);

    const names = mockFetch(() => json({}));
    const nameClient = new CloudResourceManagerClient({ fetch: names.fetch });
    await nameClient.organizationsGet("organizations/1234");
    await nameClient.liensDelete("liens/abc-1");
    expect(names.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/organizations/1234",
      "/v1/liens/abc-1",
    ]);
  });

  test("custom-verb operations resolve to their colon-suffixed paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["a"] }));
    const client = new CloudResourceManagerClient({ fetch });
    await client.projectsGetAncestry("p1");
    await client.projectsUndelete("p1");
    await client.projectsTestIamPermissions("projects/p1", { permissions: ["a"] });
    await client.organizationsTestIamPermissions("organizations/1", { permissions: ["a"] });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1/projects/p1:getAncestry",
      "POST /v1/projects/p1:undelete",
      "POST /v1/projects/projects/p1:testIamPermissions",
      "POST /v1/organizations/1:testIamPermissions",
    ]);
  });

  test("org policy operations round-trip their bodies", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ constraint: "constraints/serviceuser.services" })
    );
    const client = createClient({ fetch });
    await client.projectsClearOrgPolicy("projects/1", { constraint: "c" });
    await client.projectsGetEffectiveOrgPolicy("projects/1", { constraint: "c" });
    await client.projectsGetOrgPolicy("projects/1", { constraint: "c" });
    await client.projectsListAvailableOrgPolicyConstraints("projects/1", { pageSize: 5 });
    await client.projectsListOrgPolicies("projects/1", { pageToken: "t" });
    await client.projectsSetOrgPolicy("projects/1", { policy: { constraint: "c" } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1/projects/1:clearOrgPolicy",
      "POST /v1/projects/1:getEffectiveOrgPolicy",
      "POST /v1/projects/1:getOrgPolicy",
      "POST /v1/projects/1:listAvailableOrgPolicyConstraints",
      "POST /v1/projects/1:listOrgPolicies",
      "POST /v1/projects/1:setOrgPolicy",
    ]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ pageSize: 5 });
    expect(JSON.parse(calls[5]?.body ?? "{}")).toEqual({ policy: { constraint: "c" } });
  });

  test("IAM policy operations share path params but differ in URL prefix", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "Bw" }));
    const client = new CloudResourceManagerClient({ fetch });
    await client.projectsGetIamPolicy("p1");
    await client.projectsSetIamPolicy("p1", { policy: { version: 3 } });
    await client.organizationsGetIamPolicy("organizations/1");
    await client.organizationsSetIamPolicy("organizations/1", { policy: { version: 3 } });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/projects/p1:getIamPolicy",
      "/v1/projects/p1:setIamPolicy",
      "/v1/organizations/1:getIamPolicy",
      "/v1/organizations/1:setIamPolicy",
    ]);
    expect(calls[1]?.body).toBe(JSON.stringify({ policy: { version: 3 } }));
  });

  test("liens and organizations list/search operations", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/v1/liens"
        ? json({ liens: [{ name: "liens/1" }] })
        : json({ organizations: [] })
    );
    const client = new CloudResourceManagerClient({ fetch });
    const liens = await client.liensList({ parent: "projects/1234", pageSize: 1 });
    expect(liens.liens?.[0]?.name).toBe("liens/1");
    await client.liensCreate({ parent: "projects/1234", reason: "hold" });
    const search = await client.organizationsSearch({ filter: "domain:google.com" });
    expect(search.organizations).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parent")).toBe("projects/1234");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/liens",
      "POST /v1/liens",
      "POST /v1/organizations:search",
    ]);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new CloudResourceManagerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.projectsGet("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.projectsGet("a//b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.projectsGet("a/%2f")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/projects/{projectId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps a custom base path", () => {
    expect(() =>
      new CloudResourceManagerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/liens")
    ).toThrow("Unsupported protocol");
    const client = new CloudResourceManagerClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/liens", {}, { pageSize: 1 }).toString()).toBe(
      "https://example.test/api/v1/liens?pageSize=1"
    );
  });

  test("retries 429 honouring Retry-After and 503 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ projects: [] })
    );
    const client = new CloudResourceManagerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectsList()).resolves.toEqual({ projects: [] });
    expect(calls).toHaveLength(2);

    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 503) : json({ liens: [] })
    );
    const retrying = new CloudResourceManagerClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(retrying.liensList()).resolves.toEqual({ liens: [] });
    expect(flaky.calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted and does not retry 4xx", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new CloudResourceManagerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.projectsGet("p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ error: { code: 404 } }, 404));
    const strict = new CloudResourceManagerClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(strict.projectsGet("missing")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudResourceManagerClient({ fetch, maxRetries: 0 });
    await expect(client.liensList()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards the caller abort signal and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudResourceManagerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.projectsList({}, { signal: controller.signal })).rejects.toThrow("aborted");

    const injected = new CloudResourceManagerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.projectsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("projects_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ projects: [{ projectId: "p1" }] }));
    const tools = createMcpTools(new CloudResourceManagerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_list");
    if (!tool) {
      throw new Error("projects_list tool missing");
    }
    const result = await tool.handler({ query: { pageSize: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"projects":[{"projectId":"p1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("projects_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new CloudResourceManagerClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("projects_get", { projectId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("projects_get", { projectId: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("projects_get", { projectId: "p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new CloudResourceManagerClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
