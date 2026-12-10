import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const operation = { name: "operations/abc", done: true };
const parent = "policies/cloudresourcemanager.googleapis.com%2Fprojects%2Fdemo/denypolicies";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v2beta/{name}",
      "GET /v2beta/{name}",
      "PUT /v2beta/{name}",
      "GET /v2beta/{parent}",
      "POST /v2beta/{parent}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicies encodes the parent path and forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ policies: [{ name: `${parent}/one` }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listPolicies(parent, { pageSize: 50, pageToken: "tok" });
    expect(page.nextPageToken).toBe("next");
    expect(page.policies).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://iam.googleapis.com");
    expect(url.pathname).toBe(`/v2beta/${parent}`);
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createPolicy posts the policy body and policyId", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.createPolicy(
      parent,
      { displayName: "demo", rules: [{ denyRule: { deniedPermissions: ["iam.googleapis.com/roles.list"] } }] },
      { policyId: "demo-policy" }
    );
    expect(result.name).toBe("operations/abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("policyId")).toBe("demo-policy");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "demo",
      rules: [{ denyRule: { deniedPermissions: ["iam.googleapis.com/roles.list"] } }],
    });
  });

  test("updatePolicy puts the policy and deletePolicy sends the etag", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch });
    await client.updatePolicy(`${parent}/demo`, { etag: "abc", displayName: "renamed" });
    await client.deletePolicy(`${parent}/demo`, { etag: "abc" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "abc", displayName: "renamed" });
    expect(calls[1]?.method).toBe("DELETE");
    const deleteUrl = new URL(calls[1]?.url ?? "");
    expect(deleteUrl.searchParams.get("etag")).toBe("abc");
  });

  test("getOperation reads an operation by name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/xyz", done: false }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation("operations/xyz");
    expect(op.done).toBe(false);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta/operations/xyz");
  });

  test("retries 429 honouring Retry-After, then 503 exhaustion surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operation)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/abc")).resolves.toEqual(operation);
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.getOperation("operations/abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicies(parent)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OrchidClient({ fetch: broken.fetch }).getOperation("operations/abc")
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects empty path params, control characters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/v2beta/{name}", {})).toThrow("Missing path parameter");
    expect(() => client.buildUrl("/v2beta/{name}", { name: "" })).toThrow("must not be empty");
    expect(() => client.buildUrl("/v2beta/{name}", { name: "a\nb" })).toThrow("control characters");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2beta/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with executable handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /v2beta/{name}",
      "GET /v2beta/{name}",
      "PUT /v2beta/{name}",
      "GET /v2beta/{parent}",
      "POST /v2beta/{parent}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ policies: [{ name: "p1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iam_policies_list");
    if (!tool) {
      throw new Error("iam_policies_list tool missing");
    }
    const result = await tool.handler({ parent, pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"policies\":[{\"name\":\"p1\"}]}");
  });

  test("create tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iam_policies_create", { parent, policy: {}, policyId: "BAD" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iam_policies_create", { parent, policy: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update and delete handlers forward their payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("iam_policies_update", {
      name: `${parent}/demo`,
      policy: { displayName: "renamed", rules: [{ description: "r1" }] },
    });
    expect(updated.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "renamed",
      rules: [{ description: "r1" }],
    });
    const deleted = await server.callTool("iam_policies_delete", { name: `${parent}/demo`, etag: "e1" });
    expect(deleted.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").searchParams.get("etag")).toBe("e1");
  });

  test("get operation tool and unknown tools behave correctly", async () => {
    const { fetch } = mockFetch(() => json(operation));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("iam_policies_operations_get", { name: "operations/abc" });
    expect(ok.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
