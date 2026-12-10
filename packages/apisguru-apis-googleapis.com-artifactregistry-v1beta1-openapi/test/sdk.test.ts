import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ArtifactRegistryClient,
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

const PARENT = "projects/p1/locations/us-central1/repositories/repo1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "DELETE /v1beta1/{name}",
        "GET /v1beta1/{name}",
        "PATCH /v1beta1/{name}",
        "GET /v1beta1/{name}/locations",
        "GET /v1beta1/{parent}/files",
        "GET /v1beta1/{parent}/packages",
        "GET /v1beta1/{parent}/repositories",
        "POST /v1beta1/{parent}/repositories",
        "GET /v1beta1/{parent}/tags",
        "POST /v1beta1/{parent}/tags",
        "GET /v1beta1/{parent}/versions",
        "GET /v1beta1/{resource}:getIamPolicy",
        "POST /v1beta1/{resource}:setIamPolicy",
        "POST /v1beta1/{resource}:testIamPermissions",
      ].sort()
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ArtifactRegistryClient", () => {
  test("listRepositories interpolates the parent path and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ repositories: [{ name: `${PARENT}/repository` }], nextPageToken: "next" })
    );
    const client = new ArtifactRegistryClient({ fetch });
    const result = await client.listRepositories({ parent: PARENT, pageSize: 10, pageToken: "abc" });
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://artifactregistry.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/repositories`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createRepository sends a JSON body, query params and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-repo", done: false }));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "key-9" });
    const operation = await client.createRepository({
      parent: "projects/p1/locations/us-central1",
      repositoryId: "repo1",
      body: { description: "docker repo", format: "DOCKER" },
    });
    expect(operation.name).toBe("operations/create-repo");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("repositoryId")).toBe("repo1");
    expect(url.searchParams.get("key")).toBe("key-9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "docker repo", format: "DOCKER" });
  });

  test("listVersions forwards the view enum and orderBy", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ versions: [{ name: `${PARENT}/packages/pkg1/versions/1` }] })
    );
    const client = new ArtifactRegistryClient({ fetch });
    const result = await client.listVersions({
      parent: `${PARENT}/packages/pkg1`,
      view: "FULL",
      orderBy: "create_time",
    });
    expect(result.versions).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("orderBy")).toBe("create_time");
  });

  test("getVersion and deleteVersion hit /v1beta1/{name} with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({ name: "operations/del", done: true }) : json({ name: "versions/1" })
    );
    const client = new ArtifactRegistryClient({ fetch });
    const version = await client.getVersion({ name: `${PARENT}/packages/pkg1/versions/1`, view: "BASIC" });
    expect(version.name).toBe("versions/1");
    const op = await client.deleteVersion({ name: `${PARENT}/packages/pkg1/versions/1`, force: true });
    expect(op.done).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("force")).toBe("true");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${PARENT}/packages/pkg1/versions/1`);
  });

  test("patchTag sends a PATCH with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tags/latest", version: "versions/1" }));
    const client = new ArtifactRegistryClient({ fetch });
    const tag = await client.patchTag({
      name: `${PARENT}/packages/pkg1/tags/latest`,
      updateMask: "version",
      body: { version: "versions/1" },
    });
    expect(tag.version).toBe("versions/1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("version");
  });

  test("IAM helpers use the colon-suffixed custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ version: 3, etag: "abc" });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ version: 3, bindings: [{ role: "roles/viewer" }] });
      return json({ permissions: ["artifactregistry.repositories.list"] });
    });
    const client = new ArtifactRegistryClient({ fetch });
    const resource = PARENT;
    const policy = await client.getIamPolicy({ resource, "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    const updated = await client.setIamPolicy({ resource, body: { policy: { version: 3 } } });
    expect(updated.bindings?.[0]?.role).toBe("roles/viewer");
    const perms = await client.testIamPermissions({
      resource,
      body: { permissions: ["artifactregistry.repositories.list"] },
    });
    expect(perms.permissions).toEqual(["artifactregistry.repositories.list"]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${resource}:getIamPolicy`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("listLocations, listFiles, listPackages and listTags share the paging helper", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextPageToken: "" }));
    const client = new ArtifactRegistryClient({ fetch });
    await client.listLocations({ name: "projects/p1", filter: "displayName=tokyo" });
    await client.listFiles({ parent: PARENT, filter: 'owner="x"' });
    await client.listPackages({ parent: PARENT, pageSize: 5 });
    await client.listTags({ parent: `${PARENT}/packages/pkg1` });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1beta1/projects/p1/locations",
      `/v1beta1/${PARENT}/files`,
      `/v1beta1/${PARENT}/packages`,
      `/v1beta1/${PARENT}/packages/pkg1/tags`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter")).toBe('owner="x"');
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ packages: [] })
    );
    const client = new ArtifactRegistryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPackages({ parent: PARENT })).resolves.toEqual({ packages: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new ArtifactRegistryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPackages({ parent: PARENT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new ArtifactRegistryClient({ fetch, maxRetries: 3 });
    await expect(client.listRepositories({ parent: PARENT })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ArtifactRegistryClient({ fetch, maxRetries: 0 });
    await expect(client.listPackages({ parent: PARENT })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ArtifactRegistryClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listPackages({ parent: PARENT }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("guards against unsupported protocols, path traversal and CRLF header injection", async () => {
    expect(() =>
      new ArtifactRegistryClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/{name}", { name: "x" })
    ).toThrow("Unsupported protocol");
    const client = new ArtifactRegistryClient();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "projects/../secrets" })).toThrow("Path traversal");
    expect(() => client.buildUrl("/v1beta1/{name}", {})).toThrow("Missing path parameter");
    const { fetch } = mockFetch(() => json({}));
    const injected = new ArtifactRegistryClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.listPackages({ parent: PARENT })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with handlers", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_repositories handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositories: [{ name: "repo" }] }));
    const tools = createMcpTools(new ArtifactRegistryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_repositories");
    if (!tool) {
      throw new Error("list_repositories tool missing");
    }
    const result = await tool.handler({ parent: PARENT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ repositories: [{ name: "repo" }] });
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new ArtifactRegistryClient({ fetch }));
    const invalid = await server.callTool("get_version", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_version", { name: `${PARENT}/packages/pkg1/versions/1` });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_tag posts the tag body and rejects unknown fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tags/latest", version: "versions/1" }));
    const server = createMcpServer(new ArtifactRegistryClient({ fetch }));
    const result = await server.callTool("create_tag", {
      parent: `${PARENT}/packages/pkg1`,
      tagId: "latest",
      body: { version: "versions/1" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "tags/latest", version: "versions/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tagId")).toBe("latest");
    const rejected = await server.callTool("create_tag", { parent: "x", bogus: 1 });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new ArtifactRegistryClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
