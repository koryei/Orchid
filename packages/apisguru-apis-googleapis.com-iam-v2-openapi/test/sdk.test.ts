import { describe, expect, test } from "bun:test";
import { ApiError, IamClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const POLICY_PARENT = "policies/cloudresourcemanager.googleapis.com%2Fprojects%2Fdemo/denypolicies";
const POLICY_NAME = `${POLICY_PARENT}/my-deny-policy`;
const OPERATION = { name: "operations/abc123", done: true, response: { ok: true } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PUT /v2/{name}",
      "GET /v2/{parent}",
      "POST /v2/{parent}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("iam.policies."))).toBe(true);
  });
});

describe("IamClient", () => {
  test("listPolicies hits /v2/{parent} with paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ policies: [{ name: POLICY_NAME }], nextPageToken: "next" })
    );
    const client = new IamClient({ fetch });
    const page = await client.listPolicies(POLICY_PARENT, { pageSize: 25, pageToken: "cursor" });
    expect(page.nextPageToken).toBe("next");
    expect(page.policies?.[0]?.name).toBe(POLICY_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://iam.googleapis.com");
    expect(url.pathname).toBe(`/v2/${POLICY_PARENT}`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation polls a long-running operation by resource name", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = createClient({ fetch });
    const operation = await client.getOperation("operations/abc123");
    expect(operation.done).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/operations/abc123");
  });

  test("createPolicy posts the policy body with a policyId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new IamClient({ fetch });
    const policy = { displayName: "demo", rules: [{ description: "deny reads" }] };
    await client.createPolicy(POLICY_PARENT, policy, "my-deny-policy");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/${POLICY_PARENT}`);
    expect(url.searchParams.get("policyId")).toBe("my-deny-policy");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(policy);
  });

  test("updatePolicy puts the modified policy", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new IamClient({ fetch });
    await client.updatePolicy(POLICY_NAME, { etag: "abc", displayName: "renamed" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2/${POLICY_NAME}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "abc", displayName: "renamed" });
  });

  test("deletePolicy sends DELETE with the expected etag", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new IamClient({ fetch });
    const operation = await client.deletePolicy(POLICY_NAME, "etag-1");
    expect(operation.name).toBe("operations/abc123");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("etag")).toBe("etag-1");
    expect(calls[0]?.body).toBeNull();
  });

  test("rejects path traversal and keeps percent-encoded resource names intact", () => {
    const client = new IamClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v2/{name}", { name: "policies/../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v2/{name}", { name: "policies/%2E%2E/secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v2/{name}", { name: "policies\\secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v2/{name}", {})).toThrow("Missing required path parameter");
    expect(client.buildUrl("/v2/{name}", { name: POLICY_NAME }).pathname).toBe(`/v2/${POLICY_NAME}`);
  });

  test("rejects unsupported protocols and keeps a custom base path", () => {
    expect(() =>
      new IamClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/{name}", { name: "a" })
    ).toThrow("Unsupported protocol");
    const client = new IamClient({ baseUrl: "https://example.test/iam/" });
    expect(client.buildUrl("/v2/{parent}", { parent: "policies" }).toString()).toBe(
      "https://example.test/iam/v2/policies"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ policies: [] })
    );
    const client = new IamClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies(POLICY_PARENT)).resolves.toEqual({ policies: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new IamClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/abc123").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new IamClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/absent")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IamClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/abc123")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new IamClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(
      client.getOperation("operations/abc123", { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new IamClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getOperation("operations/abc123")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_policies handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ policies: [{ name: POLICY_NAME }] }));
    const tools = createMcpTools(new IamClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_policies");
    if (!tool) {
      throw new Error("list_policies tool missing");
    }
    const result = await tool.handler({ parent: POLICY_PARENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ policies: [{ name: POLICY_NAME }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2/${POLICY_PARENT}`);
  });

  test("create_policy validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new IamClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_policy", { parent: POLICY_PARENT });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("create_policy", {
      parent: "policies/../secret",
      policy: {},
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("create_policy", { parent: POLICY_PARENT, policy: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_policy forwards the etag and update_policy serializes rules", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new IamClient({ fetch }));
    const deleted = await server.callTool("delete_policy", { name: POLICY_NAME, etag: "e1" });
    expect(deleted.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("etag")).toBe("e1");
    const updated = await server.callTool("update_policy", {
      name: POLICY_NAME,
      policy: { rules: [{ denyRule: { deniedPermissions: ["iam.roles.list"] } }] },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}").rules[0].denyRule.deniedPermissions).toEqual([
      "iam.roles.list",
    ]);
  });

  test("get_operation accepts the shared query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new IamClient({ fetch }));
    const result = await server.callTool("get_operation", {
      name: "operations/abc123",
      query: { prettyPrint: true, alt: "json", quotaUser: "worker" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("worker");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new IamClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-iam-v2-openapi");
  });
});
