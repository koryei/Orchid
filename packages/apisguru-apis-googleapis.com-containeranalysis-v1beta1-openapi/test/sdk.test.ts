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

const SPEC_ENDPOINTS = [
  "DELETE /v1beta1/{name}",
  "GET /v1beta1/{name}",
  "PATCH /v1beta1/{name}",
  "GET /v1beta1/{name}/notes",
  "GET /v1beta1/{name}/occurrences",
  "POST /v1beta1/{name}:exportSBOM",
  "POST /v1beta1/{name}:generatePackagesSummary",
  "GET /v1beta1/{parent}/notes",
  "POST /v1beta1/{parent}/notes",
  "POST /v1beta1/{parent}/notes:batchCreate",
  "GET /v1beta1/{parent}/occurrences",
  "POST /v1beta1/{parent}/occurrences",
  "POST /v1beta1/{parent}/occurrences:batchCreate",
  "GET /v1beta1/{parent}/occurrences:vulnerabilitySummary",
  "POST /v1beta1/{resource}:getIamPolicy",
  "POST /v1beta1/{resource}:setIamPolicy",
  "POST /v1beta1/{resource}:testIamPermissions",
];

describe("endpoint manifest", () => {
  test("SDK covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("containeranalysis."))).toBe(true);
  });

  test("MCP tools cover every OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ totally_unknown: 1 }).success).toBe(false);
    }
  });
});

describe("OrchidClient", () => {
  test("projectsOccurrencesGet encodes the resource name and sets auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/occurrences/o", kind: "VULNERABILITY" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const occurrence = await client.projectsOccurrencesGet("projects/p/occurrences/o");
    expect(occurrence.kind).toBe("VULNERABILITY");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://containeranalysis.googleapis.com/v1beta1/projects/p/occurrences/o");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("projectsNotesList forwards paging params and system params", async () => {
    const { fetch, calls } = mockFetch(() => json({ notes: [], nextPageToken: "" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    await client.projectsNotesList(
      "projects/demo",
      { filter: "kind:VULNERABILITY", pageSize: 5, pageToken: "t1" },
      { system: { prettyPrint: false, alt: "json" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/notes");
    expect(url.searchParams.get("filter")).toBe("kind:VULNERABILITY");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("projectsNotesCreate sends a JSON body with the noteId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/notes/n1" }));
    const client = new OrchidClient({ fetch });
    const note = await client.projectsNotesCreate("projects/demo", { shortDescription: "hello" }, { noteId: "n1" });
    expect(note.name).toBe("projects/demo/notes/n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("noteId")).toBe("n1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ shortDescription: "hello" });
  });

  test("custom action paths keep the colon suffix and encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ discoveryOccurrenceId: "projects/p/occurrences/d" }));
    const client = new OrchidClient({ fetch });
    const response = await client.projectsResourcesExportSBOM("projects/p/resources/gs://bucket/a.zip", {});
    expect(response.discoveryOccurrenceId).toBe("projects/p/occurrences/d");
    const url = new URL(calls[0]?.url ?? "");
    expect(decodeURIComponent(url.pathname)).toBe("/v1beta1/projects/p/resources/gs://bucket/a.zip:exportSBOM");
    expect(calls[0]?.method).toBe("POST");
  });

  test("projectsOccurrencesDelete returns the empty payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result: unknown = await client.projectsOccurrencesDelete("projects/p/occurrences/o");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ notes: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectsNotesList("projects/demo")).resolves.toEqual({ notes: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.projectsNotesList("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.projectsOccurrencesList("projects/demo")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.projectsNotesList("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.projectsNotesList("projects/demo", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, traversal and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/projects")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildPath("/v1beta1/{name}/notes", {})).toThrow("Missing path parameter: name");
    expect(() => safe.buildPath("/v1beta1/{name}", { name: "" })).toThrow("must not be empty");
    expect(() => safe.buildPath("/v1beta1/{name}", { name: "projects/../admin" })).toThrow(
      "must not contain traversal segments"
    );
  });

  test("sanitizes CRLF in header values", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({}))["fetch"],
      headers: { "X-Test": "bad\r\nvalue" },
      maxRetries: 0,
    });
    await expect(client.projectsNotesList("projects/demo")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("projects_notes_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ notes: [{ name: "projects/demo/notes/n1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_notes_list");
    if (!tool) {
      throw new Error("projects_notes_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"notes":[{"name":"projects/demo/notes/n1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("projects_notes_create handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("projects_notes_create", { parent: "projects/demo" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_notes_create", { parent: "projects/demo", body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("IAM tools post the body to the colon-suffixed resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, bindings: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_occurrences_set_iam_policy", {
      resource: "projects/demo/notes/n1",
      body: { policy: { version: 1 } },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/notes/n1:setIamPolicy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 1 } });
  });

  test("unknown tools return an error result and listTools exposes all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}))["fetch"] }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi");
  });
});
