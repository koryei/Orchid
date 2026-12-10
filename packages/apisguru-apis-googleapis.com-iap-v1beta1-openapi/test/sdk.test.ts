import { describe, expect, test } from "bun:test";
import { ApiError, IapClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the IAP v1beta1 spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("iap."))).toBe(true);
  });
});

describe("IapClient", () => {
  test("getIamPolicy posts the request body to the templated path", async () => {
    const policy = { etag: "abc", version: 3 };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new IapClient({ fetch, accessToken: "token-1" });
    const result = await client.getIamPolicy("projects/42/iap_web", {
      options: { requestedPolicyVersion: 3 },
    });
    expect(result).toEqual(policy);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://iap.googleapis.com/v1beta1/projects/42/iap_web:getIamPolicy");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
  });

  test("setIamPolicy forwards system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1 }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.setIamPolicy(
      "projects/42/iap_web",
      { policy: { bindings: [{ role: "roles/iap.httpsResourceAccessor", members: ["user:a@b.c"] }] } },
      { prettyPrint: true, quotaUser: "quota", alt: "json" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/42/iap_web:setIamPolicy");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { bindings: [{ role: "roles/iap.httpsResourceAccessor", members: ["user:a@b.c"] }] },
    });
  });

  test("testIamPermissions returns the granted permission subset", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["iap.webServiceVersions.get"] }));
    const client = new IapClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.testIamPermissions("projects/42/iap_web", {
      permissions: ["iap.webServiceVersions.get", "iap.webServiceVersions.delete"],
    });
    expect(result.permissions).toEqual(["iap.webServiceVersions.get"]);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://example.test");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ version: 1 })
    );
    const client = new IapClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIamPolicy("projects/1/iap_web")).resolves.toEqual({ version: 1 });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new IapClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.setIamPolicy("projects/1/iap_web", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 permission errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new IapClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy("projects/1/iap_web")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IapClient({ fetch, maxRetries: 0 });
    await expect(client.getIamPolicy("projects/1/iap_web")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and CRLF in the resource", async () => {
    const client = new IapClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getIamPolicy("projects/../../admin")).toThrow("Path traversal");
    expect(() => client.setIamPolicy("projects/1\r\nX-Injected: 1")).toThrow("CRLF");
  });

  test("rejects non-http protocols", () => {
    const client = new IapClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x:getIamPolicy")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("iap_test_iam_permissions handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ permissions: ["a"] }));
    const tools = createMcpTools(new IapClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iap_test_iam_permissions");
    if (!tool) {
      throw new Error("iap_test_iam_permissions tool missing");
    }
    const result = await tool.handler({ resource: "projects/1/iap_web", body: { permissions: ["a"] } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"permissions\":[\"a\"]}");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new IapClient({ fetch }));
    const invalid = await server.callTool("iap_get_iam_policy", { resource: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iap_set_iam_policy", {
      resource: "projects/1/iap_web",
      body: { policy: { version: 1 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new IapClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
