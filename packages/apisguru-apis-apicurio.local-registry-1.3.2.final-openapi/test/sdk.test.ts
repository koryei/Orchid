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

const BASE = "https://registry.apicurio.io/api";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    expect(keys).toContain("GET /artifacts");
    expect(keys).toContain("DELETE /artifacts/{artifactId}/versions/{version}/meta");
    expect(keys).toContain("GET /search/artifacts/{artifactId}/versions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listArtifacts decodes a JSON array from GET /artifacts", async () => {
    const { fetch, calls } = mockFetch(() => json(["Topic-1", "Topic-2"]));
    const client = new OrchidClient({ fetch });
    await expect(client.listArtifacts()).resolves.toEqual(["Topic-1", "Topic-2"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/artifacts`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createArtifact sends content, headers and ifExists query", async () => {
    const meta = { id: "my-artifact", type: "AVRO", version: 1, globalId: 7 };
    const { fetch, calls } = mockFetch(() => json(meta));
    const client = createClient({ fetch });
    const content = { type: "record", name: "Widget" };
    const result = await client.createArtifact(content, {
      artifactId: "my-artifact",
      artifactType: "AVRO",
      ifExists: "RETURN",
    });
    expect(result).toEqual(meta as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/artifacts");
    expect(url.searchParams.get("ifExists")).toBe("RETURN");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Registry-ArtifactId")).toBe("my-artifact");
    expect(calls[0]?.headers.get("X-Registry-ArtifactType")).toBe("AVRO");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(content));
  });

  test("path parameters are interpolated and URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteArtifactRule("Topic-1/Inbound", "VALIDITY");
    expect(calls[0]?.url).toBe(`${BASE}/artifacts/Topic-1%2FInbound/rules/VALIDITY`);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getArtifactVersion targets the version path and parses content", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.2" }));
    const client = new OrchidClient({ fetch });
    await expect(client.getArtifactVersion("my-artifact", 3)).resolves.toEqual({ openapi: "3.0.2" });
    expect(calls[0]?.url).toBe(`${BASE}/artifacts/my-artifact/versions/3`);
  });

  test("searchArtifacts serializes required and optional query params", async () => {
    const payload = { count: 1, artifacts: [{ id: "a", createdBy: "u", createdOn: "x", type: "AVRO", state: "ENABLED" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchArtifacts({ offset: 0, limit: 20, search: "widget", over: "name", order: "asc" });
    expect(result.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/search/artifacts");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("search")).toBe("widget");
    expect(url.searchParams.get("over")).toBe("name");
    expect(url.searchParams.get("order")).toBe("asc");
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAllGlobalRules()).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["VALIDITY"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGlobalRules()).resolves.toEqual(["VALIDITY"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listArtifacts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getArtifactMetaData("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listArtifacts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listArtifacts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/artifacts")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json([])).fetch, headers: { "X-Test": "a\r\nb" } });
    return expect(injected.listArtifacts()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_artifacts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["Topic-1"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "list_artifacts");
    if (!entry) {
      throw new Error("list_artifacts tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"Topic-1\"]");
  });

  test("create_artifact handler forwards content and options", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a", version: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_artifact", {
      content: { type: "record" },
      artifactId: "a",
      artifactType: "AVRO",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("X-Registry-ArtifactId")).toBe("a");
    expect(calls[0]?.body).toBe(JSON.stringify({ type: "record" }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad rule" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_artifact_metadata", { artifactId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_artifact_metadata", { artifactId: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
  });
});
