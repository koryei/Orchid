import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AnalyzeIamPolicyResponse,
  type FetchLike,
  type Operation,
} from "../src/client";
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

const ANALYZE_RESPONSE: AnalyzeIamPolicyResponse = {
  fullyExplored: true,
  mainAnalysis: {
    analysisQuery: { parent: "projects/demo" },
    analysisResults: [
      {
        attachedResourceFullName: "//cloudresourcemanager.googleapis.com/projects/demo",
        fullyExplored: true,
        iamBinding: { members: ["user:mike@example.com"], role: "roles/viewer" },
      },
    ],
  },
};

const EXPORT_OPERATION: Operation = {
  done: false,
  metadata: { "@type": "type.googleapis.com/google.cloud.asset.v1p4beta1.ExportIamPolicyAnalysisRequest" },
  name: "projects/demo/operations/export/123",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /v1p4beta1/{parent}:analyzeIamPolicy",
      "POST /v1p4beta1/{parent}:exportIamPolicyAnalysis",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("cloudasset."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("analyzeIamPolicy hits the custom-method path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ANALYZE_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.analyzeIamPolicy({
      parent: "projects/demo",
      permissions: ["iam.roles.list", "iam.roles.get"],
      roles: ["roles/viewer"],
      identity: "user:mike@example.com",
      fullResourceName: "//cloudresourcemanager.googleapis.com/projects/demo",
      options: { expandGroups: true, outputResourceEdges: false },
    });
    expect(result).toEqual(ANALYZE_RESPONSE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudasset.googleapis.com");
    expect(url.pathname).toBe("/v1p4beta1/projects/demo:analyzeIamPolicy");
    expect(url.searchParams.get("analysisQuery.accessSelector.permissions")).toBe(
      "iam.roles.list,iam.roles.get"
    );
    expect(url.searchParams.get("analysisQuery.accessSelector.roles")).toBe("roles/viewer");
    expect(url.searchParams.get("analysisQuery.identitySelector.identity")).toBe("user:mike@example.com");
    expect(url.searchParams.get("options.expandGroups")).toBe("true");
    expect(url.searchParams.get("options.outputResourceEdges")).toBe("false");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("analyzeIamPolicy keeps nested parent slashes and encodes other characters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.analyzeIamPolicy({ parent: "organizations/123/folders/a b" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1p4beta1/organizations/123/folders/a%20b:analyzeIamPolicy"
    );
  });

  test("exportIamPolicyAnalysis posts the request body and returns an operation", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_OPERATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body = {
      analysisQuery: { parent: "projects/demo" },
      outputConfig: { gcsDestination: { uri: "gs://bucket/out" } },
    };
    const result = await client.exportIamPolicyAnalysis({ parent: "projects/demo", body });
    expect(result).toEqual(EXPORT_OPERATION);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1p4beta1/projects/demo:exportIamPolicyAnalysis"
    );
  });

  test("exportIamPolicyAnalysis sends an empty object when no body is given", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_OPERATION));
    const client = new OrchidClient({ fetch });
    await client.exportIamPolicyAnalysis({ parent: "folders/42" });
    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("apiKey option is applied as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await client.analyzeIamPolicy({ parent: "projects/demo" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("secret-key");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json(ANALYZE_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.analyzeIamPolicy({ parent: "projects/demo" })).resolves.toEqual(ANALYZE_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.exportIamPolicyAnalysis({ parent: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.analyzeIamPolicy({ parent: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.analyzeIamPolicy({ parent: "projects/demo" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal, missing parents and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p4beta1/projects/demo:analyzeIamPolicy")).toThrow(
      "Unsupported protocol"
    );
    const http = new OrchidClient({ baseUrl: "https://cloudasset.googleapis.com" });
    expect(() => http.analyzeIamPolicy({ parent: "" })).toThrow("Missing required path parameter");
    expect(() => http.analyzeIamPolicy({ parent: "projects/../secrets" })).toThrow(
      "Invalid path traversal segment"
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
      client.analyzeIamPolicy({ parent: "projects/demo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1p4beta1/{parent}:analyzeIamPolicy",
      "POST /v1p4beta1/{parent}:exportIamPolicyAnalysis",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analyze_iam_policy handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ANALYZE_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "analyze_iam_policy");
    if (!tool) {
      throw new Error("analyze_iam_policy tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", roles: ["roles/viewer"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ANALYZE_RESPONSE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("export_iam_policy_analysis handler posts the body through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_OPERATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("export_iam_policy_analysis", {
      parent: "projects/demo",
      body: { outputConfig: { gcsDestination: { uri: "gs://bucket/out" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(EXPORT_OPERATION));
    expect(calls[0]?.method).toBe("POST");
    expect(server.listTools()).toHaveLength(2);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401, message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("analyze_iam_policy", { parent: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("analyze_iam_policy", { parent: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reports unknown tools as errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("nested option objects are rejected when they carry unknown keys", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("analyze_iam_policy", {
      parent: "projects/demo",
      options: { bogusOption: true },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
