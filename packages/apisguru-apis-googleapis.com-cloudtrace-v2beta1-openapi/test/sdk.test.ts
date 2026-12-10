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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v2beta1/{name}",
      "GET /v2beta1/{name}",
      "PATCH /v2beta1/{name}",
      "GET /v2beta1/{parent}/traceSinks",
      "POST /v2beta1/{parent}/traceSinks",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTraceSinks hits the parent collection with paging params", async () => {
    const payload = { sinks: [{ name: "projects/1/traceSinks/a" }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "k-1" });
    const result = await client.listTraceSinks("projects/my-project", { pageSize: 5, pageToken: "t0" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudtrace.googleapis.com");
    expect(url.pathname).toBe("/v2beta1/projects/my-project/traceSinks");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t0");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTraceSink encodes the resource name and sends the bearer token", async () => {
    const sink = { name: "projects/12345/traceSinks/my-sink", writerIdentity: "sa@p.iam.gserviceaccount.com" };
    const { fetch, calls } = mockFetch(() => json(sink));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.getTraceSink("projects/12345/traceSinks/my sink");
    expect(result).toEqual(sink);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta1/projects/12345/traceSinks/my%20sink");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createTraceSink posts the JSON body to the parent collection", async () => {
    const created = { name: "projects/1/traceSinks/new", outputConfig: { destination: "bq/x" } };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.createTraceSink("projects/1", { outputConfig: { destination: "bq/x" } });
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v2beta1/projects/1/traceSinks");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ outputConfig: { destination: "bq/x" } });
  });

  test("patchTraceSink sends updateMask and the sink body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/traceSinks/a" }));
    const client = new OrchidClient({ fetch });
    await client.patchTraceSink(
      "projects/1/traceSinks/a",
      { outputConfig: { destination: "bq/y" } },
      { updateMask: "output_config" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v2beta1/projects/1/traceSinks/a");
    expect(url.searchParams.get("updateMask")).toBe("output_config");
    expect(JSON.parse(calls[0]?.body ?? "{}").outputConfig.destination).toBe("bq/y");
  });

  test("deleteTraceSink returns the empty body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteTraceSink("projects/1/traceSinks/a")).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sinks: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTraceSinks("projects/1")).resolves.toEqual({ sinks: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTraceSink("projects/1/traceSinks/a").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTraceSinks("projects/1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTraceSinks("projects/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTraceSinks("projects/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2beta1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injected.listTraceSinks("projects/1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v2beta1/{name}",
      "GET /v2beta1/{name}",
      "PATCH /v2beta1/{name}",
      "GET /v2beta1/{parent}/traceSinks",
      "POST /v2beta1/{parent}/traceSinks",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_trace_sinks handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sinks: [{ name: "projects/1/traceSinks/a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_trace_sinks");
    if (!tool) {
      throw new Error("list_trace_sinks tool missing");
    }
    const result = await tool.handler({ parent: "projects/1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ sinks: [{ name: "projects/1/traceSinks/a" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta1/projects/1/traceSinks");
  });

  test("patch_trace_sink forwards the update mask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/traceSinks/a" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("patch_trace_sink", {
      name: "projects/1/traceSinks/a",
      traceSink: { outputConfig: { destination: "bq/z" } },
      updateMask: "output_config",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("output_config");
  });

  test("input validation and HTTP failures surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_trace_sink", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_trace_sink", {
      parent: "projects/1",
      traceSink: { outputConfig: { destination: "bq/x" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
