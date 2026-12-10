import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC_ENDPOINTS = [
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "GET /v1/{name}/locations",
  "GET /v1/{name}:access",
  "POST /v1/{name}:destroy",
  "POST /v1/{name}:disable",
  "POST /v1/{name}:enable",
  "GET /v1/{parent}/secrets",
  "POST /v1/{parent}/secrets",
  "GET /v1/{parent}/versions",
  "POST /v1/{parent}:addVersion",
  "GET /v1/{resource}:getIamPolicy",
  "POST /v1/{resource}:setIamPolicy",
  "POST /v1/{resource}:testIamPermissions",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("secretmanager."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSecrets encodes the parent path and forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ secrets: [{ name: "projects/p/secrets/s" }], totalSize: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.listSecrets("projects/my-project", { pageSize: 10, filter: "name:foo" });
    expect(result.totalSize).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/my-project/secrets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("name:foo");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("accessSecretVersion hits the :access suffix and returns the payload", async () => {
    const payload = { name: "projects/p/secrets/s/versions/1", payload: { data: "c2VjcmV0" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.accessSecretVersion("projects/p/secrets/s/versions/latest");
    expect(result.payload?.data).toBe("c2VjcmV0");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/secrets/s/versions/latest:access");
  });

  test("addSecretVersion sends a JSON body and the :addVersion path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/secrets/s/versions/2", state: "ENABLED" }));
    const client = new OrchidClient({ fetch });
    const version = await client.addSecretVersion("projects/p/secrets/s", { payload: { data: "aGk=" } });
    expect(version.state).toBe("ENABLED");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/secrets/s:addVersion");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ payload: { data: "aGk=" } });
  });

  test("createSecret forwards secretId and the secret body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/secrets/new" }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.createSecret("projects/p", { labels: { env: "prod" } }, { secretId: "new" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("secretId")).toBe("new");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { env: "prod" } });
  });

  test("patchSecret sends PATCH with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/secrets/s", etag: "abc" }));
    const client = new OrchidClient({ fetch });
    const secret = await client.patchSecret("projects/p/secrets/s", { labels: { a: "b" } }, { updateMask: "labels" });
    expect(secret.etag).toBe("abc");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("labels");
  });

  test("deleteSecret returns an empty body for a 200 with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteSecret("projects/p/secrets/s", { etag: "e1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("etag")).toBe("e1");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy("projects/p/secrets/s", { "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("testIamPermissions posts the permission list", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["secretmanager.secrets.get"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.testIamPermissions("projects/p/secrets/s", {
      permissions: ["secretmanager.secrets.get"],
    });
    expect(result.permissions).toEqual(["secretmanager.secrets.get"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["secretmanager.secrets.get"] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/p")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSecretVersions("projects/p/secrets/s").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.enableSecretVersion("projects/p/secrets/s/versions/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.disableSecretVersion("projects/p/secrets/s/versions/1")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getSecretVersion("projects/p/secrets/s/versions/1", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and keeps every built URL same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    for (const hostile of ["//evil.test/v1/x", "https://evil.test/v1/x", "/\\evil.test/v1/x"]) {
      expect(client.buildUrl(hostile).origin).toBe("https://secretmanager.googleapis.com");
    }
  });

  test("rejects path traversal and CRLF in path parameters, encodes spaces", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.deleteSecret("projects/../..")).toThrow("Path traversal segment rejected");
    expect(() => client.getSecretVersion("projects/p\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    await client.getSecretVersion("projects/p/secrets/a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/secrets/a%20b");
  });

  test("header values with CRLF are rejected before the request", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listLocations("projects/p")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ secrets: [{ name: "projects/p/secrets/a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "secretmanager_projects_secrets_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"secrets":[{"name":"projects/p/secrets/a"}]}');
  });

  test("access handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("secretmanager_projects_secrets_versions_access", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("secretmanager_projects_secrets_versions_access", {
      name: "projects/p/secrets/s/versions/1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("setIamPolicy handler sends the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, etag: "e" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("secretmanager_projects_secrets_setIamPolicy", {
      resource: "projects/p/secrets/s",
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("destroy handler maps etag into the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/secrets/s/versions/1", state: "DESTROYED" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("secretmanager_projects_secrets_versions_destroy", {
      name: "projects/p/secrets/s/versions/1",
      etag: "abc",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "abc" });
  });

  test("unknown tools return an error result and the default server is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
    expect(MCP_SERVER.tools).toHaveLength(SPEC_ENDPOINTS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-googleapis.com-secretmanager-v1-openapi");
  });
});
