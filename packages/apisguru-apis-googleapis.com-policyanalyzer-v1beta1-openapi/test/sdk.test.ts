import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyAnalyzerClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceName,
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

const PARENT = "projects/demo-project/locations/global/activityTypes/serviceAccountLastAuthentication";

const sampleResponse = {
  activities: [
    {
      activityType: "serviceAccountLastAuthentication",
      fullResourceName: "//iam.googleapis.com/projects/demo/serviceAccounts/sa@demo.iam.gserviceaccount.com",
      observationPeriod: { startTime: "2024-01-01T00:00:00Z", endTime: "2024-01-02T00:00:00Z" },
    },
  ],
  nextPageToken: "token-2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta1/{parent}/activities:query",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe(
      "policyanalyzer.projects.locations.activityTypes.activities.query"
    );
  });

  test("encodeResourceName keeps slashes structural and encodes segments", () => {
    expect(encodeResourceName(PARENT)).toBe(PARENT);
    expect(encodeResourceName("projects/a b/locations/global")).toBe("projects/a%20b/locations/global");
  });
});

describe("PolicyAnalyzerClient", () => {
  test("queryActivities hits the templated path and decodes the JSON response", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new PolicyAnalyzerClient({ fetch });
    const result = await client.queryActivities({ parent: PARENT });

    expect(result).toEqual(sampleResponse);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://policyanalyzer.googleapis.com/v1beta1/${PARENT}/activities:query`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queryActivities forwards filter, paging and every global system parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ activities: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.queryActivities({
      parent: PARENT,
      filter: "service_account_last_authn.full_resource_name = //compute.googleapis.com/x",
      pageSize: 25,
      pageToken: "token-1",
      xgafv: "2",
      accessToken: "call-token",
      alt: "json",
      callback: "cb",
      fields: "activities",
      oauthToken: "oauth-token",
      prettyPrint: false,
      quotaUser: "quota-user",
      uploadProtocol: "raw",
      uploadType: "media",
    });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toContain("service_account_last_authn");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("activities");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-token");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("sends a bearer Authorization header when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PolicyAnalyzerClient({ fetch, accessToken: "secret-token" });
    await client.queryActivities({ parent: PARENT });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.has("key")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new PolicyAnalyzerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.queryActivities({ parent: PARENT })).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new PolicyAnalyzerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queryActivities({ parent: PARENT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new PolicyAnalyzerClient({ fetch, maxRetries: 3 });
    await expect(client.queryActivities({ parent: PARENT })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PolicyAnalyzerClient({ fetch, maxRetries: 0 });
    await expect(client.queryActivities({ parent: PARENT })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PolicyAnalyzerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.queryActivities({ parent: PARENT }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects path traversal and unsupported base URLs", () => {
    const client = new PolicyAnalyzerClient();
    expect(() => client.queryActivities({ parent: "projects/../../etc" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new PolicyAnalyzerClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1beta1/{parent}/activities:query",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ parent: PARENT, pageSize: 0 }).success).toBe(false);
    }
  });

  test("query_activities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new PolicyAnalyzerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_activities");
    if (!tool) {
      throw new Error("query_activities tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 10, xgafv: "1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("$.xgafv")).toBe("1");
  });

  test("reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new PolicyAnalyzerClient({ fetch }));
    const invalid = await server.callTool("query_activities", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_activities", { parent: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new PolicyAnalyzerClient());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toContain("policyanalyzer");
  });
});
