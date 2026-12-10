import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrgPolicyClient,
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

const POLICY = {
  name: "projects/123/policies/compute.disableSerialPortAccess",
  etag: "abc",
  spec: { rules: [{ enforce: true }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "GET /v2/{name}:getEffectivePolicy",
      "GET /v2/{parent}/constraints",
      "GET /v2/{parent}/customConstraints",
      "POST /v2/{parent}/customConstraints",
      "GET /v2/{parent}/policies",
      "POST /v2/{parent}/policies",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("orgpolicy."))).toBe(true);
  });
});

describe("OrgPolicyClient", () => {
  test("getPolicy resolves the resource name into the URL path", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrgPolicyClient({ fetch });
    const policy = await client.getPolicy({ name: POLICY.name });
    expect(policy).toEqual(POLICY);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://orgpolicy.googleapis.com/v2/${POLICY.name}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deletePolicy forwards the etag and the Google system query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.deletePolicy({
      name: POLICY.name,
      etag: "abc",
      request: { dollarXgafv: "2", prettyPrint: true, quotaUser: "quota-user" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/v2/${POLICY.name}`);
    expect(url.searchParams.get("etag")).toBe("abc");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
  });

  test("patchPolicy sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrgPolicyClient({ fetch });
    await client.patchPolicy({
      name: POLICY.name,
      updateMask: "spec.rules",
      body: { spec: { rules: [{ enforce: true }] } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ spec: { rules: [{ enforce: true }] } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("spec.rules");
  });

  test("listPolicies paginates with pageSize and pageToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ policies: [POLICY], nextPageToken: "next" }));
    const client = new OrgPolicyClient({ fetch });
    const page = await client.listPolicies({ parent: "projects/123", pageSize: 5, pageToken: "tok" });
    expect(page.nextPageToken).toBe("next");
    expect(page.policies).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/123/policies");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("createPolicy and createCustomConstraint post their bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/customConstraints")
        ? json({ name: "organizations/1/customConstraints/c" })
        : json(POLICY)
    );
    const client = new OrgPolicyClient({ fetch });
    await client.createPolicy({ parent: "projects/123", body: { etag: "e" } });
    await client.createCustomConstraint({
      parent: "organizations/1",
      body: { actionType: "DENY", condition: "true" },
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v2/projects/123/policies",
      "POST /v2/organizations/1/customConstraints",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ actionType: "DENY", condition: "true" });
  });

  test("listConstraints, listCustomConstraints and getEffectivePolicy hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrgPolicyClient({ fetch });
    await client.listConstraints({ parent: "projects/123" });
    await client.listCustomConstraints({ parent: "organizations/1" });
    await client.getEffectivePolicy({ name: "folders/9/policies/compute.x" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/projects/123/constraints",
      "/v2/organizations/1/customConstraints",
      "/v2/folders/9/policies/compute.x:getEffectivePolicy",
    ]);
  });

  test("retries 429 honouring Retry-After, and 503 exhaustion raises ApiError", async () => {
    const throttled = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const okClient = new OrgPolicyClient({ fetch: throttled.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(okClient.getPolicy({ name: POLICY.name })).resolves.toEqual(POLICY);
    expect(throttled.calls).toHaveLength(2);

    const broken = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new OrgPolicyClient({ fetch: broken.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.getPolicy({ name: POLICY.name }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(broken.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrgPolicyClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listPolicies({ parent: "projects/1" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const strictClient = new OrgPolicyClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(strictClient.getPolicy({ name: POLICY.name })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, cross-origin base URLs and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrgPolicyClient({ fetch });
    await expect(client.getPolicy({ name: "projects/../secrets" })).rejects.toThrow(
      "Path traversal blocked"
    );
    expect(() => new OrgPolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrgPolicyClient({
      fetch,
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(injected.getPolicy({ name: POLICY.name })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policies_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ policies: [POLICY] }));
    const tools = createMcpTools(new OrgPolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "orgpolicy_policies_list");
    if (!tool) {
      throw new Error("orgpolicy_policies_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/123", pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ policies: [POLICY] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrgPolicyClient({ fetch }));
    const invalid = await server.callTool("orgpolicy_policies_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("orgpolicy_policies_get", { name: POLICY.name });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports all operations", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrgPolicyClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
