import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerAnalysisClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const OCCURRENCE = "projects/p1/occurrences/o1";
const NOTE = "projects/p1/notes/n1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{parent}/occurrences:vulnerabilitySummary");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("containeranalysis."))).toBe(true);
  });
});

describe("ContainerAnalysisClient", () => {
  test("getOccurrence issues GET /v1/{name} with encoded path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OCCURRENCE }));
    const client = new ContainerAnalysisClient({ fetch });
    const result = await client.getOccurrence(OCCURRENCE);
    expect(result.name).toBe(OCCURRENCE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://containeranalysis.googleapis.com/v1/${OCCURRENCE}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteOccurrence issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ContainerAnalysisClient({ fetch });
    await expect(client.deleteOccurrence(OCCURRENCE)).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("patchOccurrence sends the JSON body plus updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OCCURRENCE, kind: "VULNERABILITY" }));
    const client = new ContainerAnalysisClient({ fetch });
    await client.patchOccurrence(OCCURRENCE, { kind: "VULNERABILITY" }, { updateMask: "kind" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("kind");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ kind: "VULNERABILITY" });
  });

  test("getOccurrenceNotes hits /v1/{name}/notes and forwards common params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NOTE }));
    const client = new ContainerAnalysisClient({ fetch, apiKey: "client-key" });
    await client.getOccurrenceNotes(OCCURRENCE, { prettyPrint: true, quotaUser: "bucket" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${OCCURRENCE}/notes`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("bucket");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("listNoteOccurrences forwards pagination params", async () => {
    const { fetch, calls } = mockFetch(() => json({ occurrences: [], nextPageToken: "" }));
    const client = new ContainerAnalysisClient({ fetch });
    await client.listNoteOccurrences(NOTE, { filter: "kind=BUILD", pageSize: 5, pageToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${NOTE}/occurrences`);
    expect(url.searchParams.get("filter")).toBe("kind=BUILD");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("exportSbom posts to the custom verb /v1/{name}:exportSBOM", async () => {
    const { fetch, calls } = mockFetch(() => json({ discoveryOccurrence: OCCURRENCE }));
    const client = new ContainerAnalysisClient({ fetch });
    const result = await client.exportSbom("projects/p1/resources/r1", {});
    expect(result.discoveryOccurrence).toBe(OCCURRENCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/resources/r1:exportSBOM");
    expect(calls[0]?.method).toBe("POST");
  });

  test("listNotes and createNote target /v1/{parent}/notes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ notes: [{ name: NOTE }] }) : json({ name: NOTE })
    );
    const client = new ContainerAnalysisClient({ fetch });
    const listed = await client.listNotes("projects/p1", { pageSize: 10 });
    expect(listed.notes).toHaveLength(1);
    await client.createNote("projects/p1", { name: NOTE }, { noteId: "n1" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("noteId")).toBe("n1");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: NOTE });
  });

  test("batchCreateNotes and batchCreateOccurrences post JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ notes: [{ name: NOTE }] }) : json({ occurrences: [{ name: OCCURRENCE }] })
    );
    const client = new ContainerAnalysisClient({ fetch });
    await client.batchCreateNotes("projects/p1", { notes: { n1: { name: NOTE } } });
    await client.batchCreateOccurrences("projects/p1", { occurrences: [{ name: OCCURRENCE }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/notes:batchCreate");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/p1/occurrences:batchCreate");
    expect(calls[1]?.method).toBe("POST");
  });

  test("listOccurrences, createOccurrence and getVulnerabilitySummary are wired", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ occurrences: [{ name: OCCURRENCE }] });
      if (call === 2) return json({ name: OCCURRENCE });
      return json({ counts: [{ severity: "HIGH", totalCount: "3" }] });
    });
    const client = new ContainerAnalysisClient({ fetch });
    await client.listOccurrences("projects/p1", { filter: "kind=BUILD" });
    await client.createOccurrence("projects/p1", { name: OCCURRENCE });
    const summary = await client.getVulnerabilitySummary("projects/p1", { filter: "state=ACTIVE" });
    expect(summary.counts).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/occurrences");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1/projects/p1/occurrences:vulnerabilitySummary");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("filter")).toBe("state=ACTIVE");
  });

  test("IAM helpers post to the custom verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ version: 3 })
        : call === 2
          ? json({ version: 3 })
          : json({ permissions: ["containeranalysis.notes.get"] })
    );
    const client = new ContainerAnalysisClient({ fetch, accessToken: "token-1" });
    await client.getIamPolicy(NOTE, {});
    await client.setIamPolicy(NOTE, { policy: { version: 3 } });
    const probe = await client.testIamPermissions(NOTE, { permissions: ["containeranalysis.notes.get"] });
    expect(probe.permissions).toEqual(["containeranalysis.notes.get"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${NOTE}:getIamPolicy`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${NOTE}:setIamPolicy`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1/${NOTE}:testIamPermissions`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ name: OCCURRENCE })
    );
    const client = new ContainerAnalysisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOccurrence(OCCURRENCE)).resolves.toEqual({ name: OCCURRENCE });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new ContainerAnalysisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOccurrence(OCCURRENCE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new ContainerAnalysisClient({ fetch, maxRetries: 3 });
    await expect(client.listNotes("projects/p1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContainerAnalysisClient({ fetch, maxRetries: 0 });
    await expect(client.getOccurrence(OCCURRENCE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ContainerAnalysisClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOccurrence(OCCURRENCE, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF via unsupported protocols and path traversal", () => {
    const client = createClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    expect(() => encodePathParam("projects/../../etc")).toThrow("Path traversal blocked");
    const https = createClient({ baseUrl: "https://example.test" });
    expect(https.buildUrl("/v1/{name}").origin).toBe("https://example.test");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ContainerAnalysisClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getOccurrence(OCCURRENCE, {}, {})).rejects.toThrow("Invalid CRLF sequence");
  });

  test("encodes path parameters without escaping the hierarchy", () => {
    expect(encodePathParam("projects/p1")).toBe("projects/p1");
    expect(encodePathParam("projects/p 1/notes/a?b")).toBe("projects/p%201/notes/a%3Fb");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: true }).success).toBe(false);
    }
  });

  test("list_notes handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ notes: [{ name: NOTE }] }));
    const tools = createMcpTools(new ContainerAnalysisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_notes");
    if (!tool) {
      throw new Error("list_notes tool missing");
    }
    const result = await tool.handler({ parent: "projects/p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"notes\":[{\"name\":\"projects/p1/notes/n1\"}]}");
  });

  test("get_occurrence validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new ContainerAnalysisClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_occurrence", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_occurrence", { name: OCCURRENCE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_note handler forwards parent, noteId and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NOTE }));
    const server = createMcpServer(new ContainerAnalysisClient({ fetch }));
    const result = await server.callTool("create_note", { parent: "projects/p1", noteId: "n1", body: { name: NOTE } });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/notes");
    expect(url.searchParams.get("noteId")).toBe("n1");
  });

  test("IAM and SBOM tools are executable end to end", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ permissions: ["p1"] }) : json({ discoveryOccurrence: OCCURRENCE })
    );
    const server = createMcpServer(new ContainerAnalysisClient({ fetch }));
    const probe = await server.callTool("test_iam_permissions", {
      resource: NOTE,
      body: { permissions: ["p1"] },
    });
    const sbom = await server.callTool("export_sbom", { name: "projects/p1/resources/r1" });
    expect(probe.isError).toBeUndefined();
    expect(sbom.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/p1/resources/r1:exportSBOM");
  });

  test("unknown tools return an error result and the catalogue stays complete", async () => {
    const server = createMcpServer(new ContainerAnalysisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
