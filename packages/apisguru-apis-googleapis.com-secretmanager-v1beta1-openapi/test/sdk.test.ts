import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes path parameters but keeps resource separators", () => {
    expect(expandPath("/v1beta1/{name}/locations", { name: "projects/demo" })).toBe(
      "/v1beta1/projects/demo/locations"
    );
    expect(expandPath("/v1beta1/{name}", { name: "projects/a b/secrets/x" })).toBe(
      "/v1beta1/projects/a%20b/secrets/x"
    );
    expect(() => expandPath("/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("OrchidClient", () => {
  test("listSecrets hits the parent path with pagination query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ secrets: [{ name: "projects/demo/secrets/a" }], totalSize: 1 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listSecrets("projects/demo", { pageSize: 10, pageToken: "tok" });
    expect(result.totalSize).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://secretmanager.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo/secrets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSecret posts the body, secretId and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/secrets/new" }));
    const client = createClient({ fetch, accessToken: "test-token" });
    const secret = await client.createSecret("projects/demo", { replication: { automatic: {} } }, "new");
    expect(secret.name).toBe("projects/demo/secrets/new");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/secrets");
    expect(url.searchParams.get("secretId")).toBe("new");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ replication: { automatic: {} } });
  });

  test("accessSecretVersion uses the :access custom verb", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "projects/demo/secrets/s/versions/1", payload: { data: "aGVsbG8=" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.accessSecretVersion("projects/demo/secrets/s/versions/latest");
    expect(result.payload?.data).toBe("aGVsbG8=");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/demo/secrets/s/versions/latest:access"
    );
  });

  test("deleteSecret issues a DELETE request without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteSecret("projects/demo/secrets/s");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/demo/secrets/s");
  });

  test("patchSecret forwards updateMask and the secret body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/secrets/s" }));
    const client = new OrchidClient({ fetch });
    await client.patchSecret("projects/demo/secrets/s", { labels: { env: "prod" } }, "labels");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("labels");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { env: "prod" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ versions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSecretVersions("projects/demo/secrets/s")).resolves.toEqual({ versions: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSecrets("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy("projects/demo/secrets/s")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSecrets("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/v1beta1/x").toString()).toBe("https://example.test/api/v1beta1/x");
    expect(() => new OrchidClient({ baseUrl: "file://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_secrets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ secrets: [{ name: "projects/demo/secrets/a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "secretmanager_projects_secrets_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      secrets: [{ name: "projects/demo/secrets/a" }],
    });
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("secretmanager_projects_secrets_getIamPolicy", { resource: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("secretmanager_projects_secrets_getIamPolicy", {
      resource: "projects/demo/secrets/s",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
