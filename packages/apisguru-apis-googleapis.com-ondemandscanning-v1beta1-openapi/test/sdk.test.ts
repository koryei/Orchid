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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation with an operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "GET /v1beta1/{name}/operations",
      "POST /v1beta1/{name}:cancel",
      "POST /v1beta1/{name}:wait",
      "POST /v1beta1/{parent}/scans:analyzePackages",
      "GET /v1beta1/{parent}/vulnerabilities",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("ondemandscanning."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation hits GET /v1beta1/{name} on the default host", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/operations/o", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation("projects/p/locations/l/operations/o");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://ondemandscanning.googleapis.com/v1beta1/projects/p/locations/l/operations/o"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteOperation encodes path segments and forwards Google query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "tok" });
    await client.deleteOperation("projects/p1/locations/us/operations/o1", {
      prettyPrint: true,
      quotaUser: "qu",
      dollarXgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1beta1/projects/p1/locations/us/operations/o1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("qu");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("listOperations sends filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [], nextPageToken: "n" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    const res = await client.listOperations("projects/p/locations/l", {
      filter: "done=true",
      pageSize: 25,
      pageToken: "t1",
    });
    expect(res.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v1beta1/projects/p/locations/l/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("cancelOperation and waitOperation POST to the custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":wait") ? json({ name: "op", done: false }) : json({})
    );
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("projects/p/locations/l/operations/o");
    await client.waitOperation("projects/p/locations/l/operations/o", { timeout: "30s" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1beta1/projects/p/locations/l/operations/o:cancel",
      "POST /v1beta1/projects/p/locations/l/operations/o:wait",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("timeout")).toBe("30s");
  });

  test("analyzePackages posts a JSON body to scans:analyzePackages", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/operations/scan" }));
    const client = new OrchidClient({ fetch });
    const op = await client.analyzePackages(
      "projects/p/locations/us",
      { resourceUri: "gcr.io/p/img@sha256:abc", packages: [{ package: "lodash", version: "4.17.20" }] }
    );
    expect(op.name).toBe("projects/p/locations/l/operations/scan");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/p/locations/us/scans:analyzePackages");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      resourceUri: "gcr.io/p/img@sha256:abc",
      packages: [{ package: "lodash", version: "4.17.20" }],
    });
  });

  test("listVulnerabilities returns occurrences with paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ occurrences: [{ name: "occ1", kind: "VULNERABILITY" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const res = await client.listVulnerabilities("projects/p/locations/l/scans/s1", { pageSize: 10 });
    expect(res.occurrences?.[0]?.name).toBe("occ1");
    expect(res.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/l/scans/s1/vulnerabilities");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/p/operations/o")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("projects/p/operations/o").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listVulnerabilities("projects/p/scans/s")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelOperation("projects/p/operations/o")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.waitOperation("projects/p/operations/o", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "projects/../secrets" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1beta1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in custom headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getOperation("projects/p/operations/o")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "op", done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ondemandscanning.projects.locations.operations.get");
    if (!tool) {
      throw new Error("operations.get tool missing");
    }
    const result = await tool.handler({ name: "projects/p/operations/o" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"op\",\"done\":true}");
  });

  test("analyzePackages tool validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ondemandscanning_projects_locations_scans_analyzePackages", {
      parent: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ondemandscanning_projects_locations_scans_analyzePackages", {
      parent: "projects/p/locations/l",
      resourceUri: "gcr.io/p/i@sha256:abc",
      packages: [{ package: "musl", version: "1.2.3" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("vulnerabilities tool forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ occurrences: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ondemandscanning_projects_locations_scans_vulnerabilities_list", {
      parent: "projects/p/locations/l/scans/s",
      pageSize: 5,
      pageToken: "tok",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("unknown tools return an error result and tools are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
