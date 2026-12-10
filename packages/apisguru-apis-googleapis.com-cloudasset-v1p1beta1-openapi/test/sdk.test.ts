import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1p1beta1/{scope}/iamPolicies:searchAll",
      "GET /v1p1beta1/{scope}/resources:searchAll",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("cloudasset."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchAllIamPolicies substitutes the scope and forwards query params", async () => {
    const payload = { results: [{ resource: "//cloudresourcemanager.googleapis.com/projects/1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchAllIamPolicies({
      scope: "projects/12345",
      pageSize: 10,
      pageToken: "tok",
      query: "policy:user@example.com",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudasset.googleapis.com");
    expect(url.pathname).toBe("/v1p1beta1/projects/12345/iamPolicies:searchAll");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("query")).toBe("policy:user@example.com");
  });

  test("searchAllResources repeats array params and maps global params", async () => {
    const payload = { results: [{ name: "//compute.googleapis.com/projects/p/zones/z/disks/d" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.searchAllResources({
      scope: "organizations/123",
      assetTypes: ["compute.googleapis.com/Disk", "storage.googleapis.com/Bucket"],
      orderBy: "location DESC, name",
      prettyPrint: true,
      xgafv: "2",
      quotaUser: "tester",
    });
    expect(result.nextPageToken).toBeUndefined();
    expect(result.results?.[0]?.assetType).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/organizations/123/resources:searchAll");
    expect(url.searchParams.getAll("assetTypes")).toEqual([
      "compute.googleapis.com/Disk",
      "storage.googleapis.com/Bucket",
    ]);
    expect(url.searchParams.get("orderBy")).toBe("location DESC, name");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("encodes scope segments and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.searchAllResources({ scope: "folders/1234" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v1p1beta1/folders/1234/resources:searchAll");
  });

  test("rejects an empty scope", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.searchAllIamPolicies({ scope: "///" })).rejects.toThrow("scope must not be empty");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.searchAllIamPolicies({ scope: "projects/1", query: "", pageToken: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchAllResources({ scope: "projects/1" })).resolves.toEqual({ results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .searchAllIamPolicies({ scope: "projects/1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchAllResources({ scope: "projects/1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchAllIamPolicies({ scope: "projects/1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.searchAllResources({ scope: "projects/1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p1beta1/projects/1/resources:searchAll")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.searchAllResources({ scope: "projects/1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1p1beta1/{scope}/iamPolicies:searchAll",
      "GET /v1p1beta1/{scope}/resources:searchAll",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_all_iam_policies handler validates scope and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], nextPageToken: "n1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_all_iam_policies");
    if (!tool) {
      throw new Error("search_all_iam_policies tool missing");
    }
    const invalid = await tool.handler({ scope: "not-a-scope" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const result = await tool.handler({ scope: "projects/42", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"results":[],"nextPageToken":"n1"}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/projects/42/iamPolicies:searchAll");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("search_all_resources handler forwards assetTypes through the server", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("search_all_resources", {
      scope: "folders/9",
      assetTypes: ["compute.googleapis.com/Instance"],
      orderBy: "name",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/folders/9/resources:searchAll");
    expect(url.searchParams.getAll("assetTypes")).toEqual(["compute.googleapis.com/Instance"]);
    expect(url.searchParams.get("orderBy")).toBe("name");
  });

  test("handlers report HTTP failures and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_all_iam_policies", { scope: "projects/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
