import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerAnalysisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const note = { name: "projects/p1/notes/n1", kind: "DISCOVERY", shortDescription: "scan" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("DELETE /v1alpha1/{name}");
    expect(keys).toContain("GET /v1alpha1/{name}");
    expect(keys).toContain("PATCH /v1alpha1/{name}");
    expect(keys).toContain("GET /v1alpha1/{name}/notes");
    expect(keys).toContain("POST /v1alpha1/{name}/notes");
    expect(keys).toContain("GET /v1alpha1/{name}/occurrences");
    expect(keys).toContain("GET /v1alpha1/{parent}/notes");
    expect(keys).toContain("POST /v1alpha1/{parent}/notes");
    expect(keys).toContain("GET /v1alpha1/{parent}/occurrences");
    expect(keys).toContain("POST /v1alpha1/{parent}/occurrences");
    expect(keys).toContain("GET /v1alpha1/{parent}/occurrences:vulnerabilitySummary");
    expect(keys).toContain("POST /v1alpha1/{parent}/operations");
    expect(keys).toContain("GET /v1alpha1/{parent}/scanConfigs");
    expect(keys).toContain("POST /v1alpha1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1alpha1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1alpha1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerAnalysisClient", () => {
  test("getNote issues GET on the note resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(note));
    const client = new ContainerAnalysisClient({ fetch });
    const result = await client.getNote("projects/p1/notes/n1");
    expect(result.shortDescription).toBe("scan");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://containeranalysis.googleapis.com/v1alpha1/projects/p1/notes/n1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteNote sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.deleteNote("providers/p1/notes/n1");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/providers/p1/notes/n1");
  });

  test("patchNote serialises the body and passes the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json(note));
    const client = new ContainerAnalysisClient({ fetch });
    await client.patchNote("projects/p1/notes/n1", { shortDescription: "updated" }, { updateMask: "shortDescription" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("shortDescription");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{\"shortDescription\":\"updated\"}");
  });

  test("list operations encode pagination and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ notes: [note], nextPageToken: "t2" }));
    const client = new ContainerAnalysisClient({ fetch });
    const providerNotes = await client.listProviderNotes("providers/p1", {
      pageSize: 5,
      pageToken: "t1",
      filter: "kind=DISCOVERY",
    });
    expect(providerNotes.nextPageToken).toBe("t2");
    const projectNotes = await client.listProjectNotes("projects/p1", { pageSize: 2 });
    expect(projectNotes.notes).toHaveLength(1);
    const scanConfigs = await client.listScanConfigs("projects/p1");
    expect(scanConfigs.scanConfigs).toBeUndefined();
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("pageSize")).toBe("5");
    expect(first.searchParams.get("pageToken")).toBe("t1");
    expect(first.searchParams.get("filter")).toBe("kind=DISCOVERY");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1alpha1/projects/p1/notes");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1alpha1/projects/p1/scanConfigs");
  });

  test("create and occurrence endpoints use POST with JSON bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":vulnerabilitySummary")
        ? json({ counts: [{ severity: "HIGH", count: "3" }] })
        : json({ name: "created" })
    );
    const client = new ContainerAnalysisClient({ fetch });
    await client.createProviderNote("providers/p1", note, { noteId: "n1" });
    await client.createProjectNote("projects/p1", note, { noteId: "n2" });
    await client.createProjectOccurrence("projects/p1", { resourceUrl: "https://gcr.io/x" });
    await client.createOperation("projects/p1", { operationId: "op1" });
    const summary = await client.getVulnerabilitySummary("projects/p1", { filter: "severity=HIGH" });
    expect(summary.counts?.[0]?.count).toBe("3");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "GET"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("noteId")).toBe("n1");
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(
      "/v1alpha1/projects/p1/occurrences:vulnerabilitySummary"
    );
  });

  test("IAM endpoints post to the colon-suffixed verbs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":testIamPermissions")
        ? json({ permissions: ["containeranalysis.notes.get"] })
        : json({ version: 1, bindings: [] })
    );
    const client = new ContainerAnalysisClient({ fetch });
    const policy = await client.getIamPolicy("projects/p1/notes/n1", {
      options: { requestedPolicyVersion: 3 },
    });
    expect(policy.version).toBe(1);
    await client.setIamPolicy("projects/p1/notes/n1", { policy: { version: 3 } });
    const tested = await client.testIamPermissions("projects/p1/notes/n1", {
      permissions: ["containeranalysis.notes.get"],
    });
    expect(tested.permissions).toEqual(["containeranalysis.notes.get"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1alpha1/projects/p1/notes/n1:getIamPolicy",
      "/v1alpha1/projects/p1/notes/n1:setIamPolicy",
      "/v1alpha1/projects/p1/notes/n1:testIamPermissions",
    ]);
  });

  test("rejects path traversal and empty path parameters", async () => {
    const client = new ContainerAnalysisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getNote("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getNote("projects/a%2fb")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getNote("")).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v1alpha1/{name}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new ContainerAnalysisClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new ContainerAnalysisClient({ baseUrl: "http://localhost:8080/api" });
    expect(client.buildUrl("/v1alpha1/x").toString()).toBe("http://localhost:8080/api/v1alpha1/x");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(note)
    );
    const client = new ContainerAnalysisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNote("projects/p1/notes/n1")).resolves.toEqual(note);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ContainerAnalysisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNote("projects/p1/notes/n1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new ContainerAnalysisClient({ fetch, maxRetries: 3 });
    await expect(client.getNote("projects/p1/notes/n1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContainerAnalysisClient({ fetch, maxRetries: 0 });
    await expect(client.getNote("projects/p1/notes/n1")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards auth headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ContainerAnalysisClient({
      fetch: fetchImpl,
      accessToken: "token-abc",
      apiKey: "key-123",
      maxRetries: 0,
    });
    await expect(client.getNote("projects/p1/notes/n1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("Authorization")).toBe("Bearer token-abc");
    expect(seen[0]?.get("X-Goog-Api-Key")).toBe("key-123");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ContainerAnalysisClient({
      fetch: mockFetch(() => json(note)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getNote("projects/p1/notes/n1")).rejects.toThrow(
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

  test("list_project_notes handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ notes: [note] }));
    const tools = createMcpTools(new ContainerAnalysisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_project_notes");
    if (!tool) {
      throw new Error("list_project_notes tool missing");
    }
    const result = await tool.handler({ parent: "projects/p1", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"notes\":[{\"name\":\"projects/p1/notes/n1\",\"kind\":\"DISCOVERY\",\"shortDescription\":\"scan\"}]}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "nope" }, 401));
    const server = createMcpServer(new ContainerAnalysisClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("test_iam_permissions", {
      resource: "projects/p1/notes/n1",
      body: { permissions: [] },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("test_iam_permissions", {
      resource: "../secret",
      body: { permissions: ["a"] },
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("test_iam_permissions", {
      resource: "projects/p1/notes/n1",
      body: { permissions: ["a"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ContainerAnalysisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi");
  });

  test("patch_note and get_iam_policy handlers reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json(note));
    const server = createMcpServer(new ContainerAnalysisClient({ fetch }));
    const patched = await server.callTool("patch_note", {
      name: "projects/p1/notes/n1",
      note: { shortDescription: "x" },
    });
    expect(patched.isError).toBeUndefined();
    const policy = await server.callTool("get_iam_policy", {
      resource: "projects/p1/notes/n1",
      body: { options: { requestedPolicyVersion: 3 } },
    });
    expect(policy.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1alpha1/projects/p1/notes/n1:getIamPolicy");
  });
});
