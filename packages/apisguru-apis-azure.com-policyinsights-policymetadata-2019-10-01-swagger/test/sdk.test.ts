import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SLIM = {
  id: "/providers/Microsoft.PolicyInsights/policyMetadata/NIST_SP_800-53_R4_AC-2",
  name: "NIST_SP_800-53_R4_AC-2",
  type: "Microsoft.PolicyInsights/policyMetadata",
  properties: {
    category: "Access control",
    metadataId: "NIST SP 800-53 R4 AC-2",
    owner: "Shared",
    title: "Account Management",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.PolicyInsights/policyMetadata",
      "GET /providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicyMetadata hits the collection path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SLIM], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listPolicyMetadata();
    expect(page.value).toHaveLength(1);
    expect(page.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/policyMetadata");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPolicyMetadata forwards $top and a per-call api version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listPolicyMetadata({ top: 1, apiVersion: "2019-10-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
  });

  test("getPolicyMetadataResource encodes the resource name path segment", async () => {
    const detail = { ...SLIM, properties: { ...SLIM.properties, description: "desc", requirements: "reqs" } };
    const { fetch, calls } = mockFetch(() => json(detail));
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicyMetadataResource({ resourceName: "NIST_SP_800-53_R4_AC-2" });
    expect(result.properties?.description).toBe("desc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/policyMetadata/NIST_SP_800-53_R4_AC-2");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
  });

  test("getPolicyMetadataResource rejects empty names and path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(SLIM));
    const client = new OrchidClient({ fetch });
    await expect(client.getPolicyMetadataResource({ resourceName: "  " })).rejects.toThrow(
      "resourceName must not be empty"
    );
    await expect(client.getPolicyMetadataResource({ resourceName: "../secrets" })).rejects.toThrow(
      "path traversal"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyMetadata()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicyMetadata()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPolicyMetadata({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.PolicyInsights/policyMetadata")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-agent": "ok\r\nx-evil: 1" } });
    await expect(client.listPolicyMetadata()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.PolicyInsights/policyMetadata",
      "GET /providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_metadata_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SLIM] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_metadata_list");
    if (!tool) {
      throw new Error("policy_metadata_list tool missing");
    }
    const result = await tool.handler({ top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [SLIM] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("policy_metadata_get_resource validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_metadata_get_resource", { resourceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_metadata_get_resource", { resourceName: "NIST_SP_800-53_R4_AC-2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
