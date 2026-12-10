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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers all 28 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "datalabeling.projects.operations.delete",
    });
    expect(new Set(SDK_ENDPOINTS.map((spec) => `${spec.method} ${spec.path}`)).size).toBe(28);
  });
});

describe("OrchidClient", () => {
  test("listDatasets encodes the parent path and query parameters", async () => {
    const payload = { datasets: [{ name: "projects/1/datasets/2", displayName: "ds" }], nextPageToken: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "api-key" });
    const result = await client.listDatasets("projects/1", { pageSize: 5, pageToken: "t", filter: "x" });
    expect(result.datasets?.[0]?.displayName).toBe("ds");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://datalabeling.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/1/datasets");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(url.searchParams.get("filter")).toBe("x");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation sends the bearer token and keeps slashes in the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/operations/2", done: true }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const operation = await client.getOperation("projects/1/operations/2");
    expect(operation.done).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/1/operations/2");
  });

  test("createDataset posts a JSON body with the JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/datasets/9" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createDataset("projects/1", { dataset: { displayName: "new" } });
    expect(created.name).toBe("projects/1/datasets/9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ dataset: { displayName: "new" } });
  });

  test("labelImage targets the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new OrchidClient({ fetch });
    await client.labelImage("projects/1/datasets/2", { feature: "CLASSIFICATION" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/1/datasets/2/image:label");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations("projects/1")).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDatasets("projects/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listInstructions("projects/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFeedbackThreads("projects/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listExamples("projects/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/projects")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safe.getOperation("../secrets")).rejects.toThrow("Invalid path segment");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    for (const mcpTool of MCP_TOOLS) {
      expect(typeof mcpTool.inputSchema.safeParse).toBe("function");
      expect(typeof mcpTool.handler).toBe("function");
      expect(mcpTool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((mcpTool) => `${mcpTool.method} ${mcpTool.path}`)).toContain("GET /v1beta1/{name}");
  });

  test("listDatasets tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasets: [{ name: "projects/1/datasets/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((mcpTool) => mcpTool.name === "projects_datasets_list");
    if (!listTool) {
      throw new Error("projects_datasets_list tool missing");
    }
    const result = await listTool.handler({ parent: "projects/1", pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ datasets: [{ name: "projects/1/datasets/1" }] })
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("projects_datasets_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_datasets_list", { parent: "projects/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });
});
