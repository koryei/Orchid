import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { ROWS, paramNames } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    let body: string | null = null;
    if (typeof init?.body === "string") {
      body = init.body;
    } else if (init?.body instanceof URLSearchParams) {
      body = init.body.toString();
    }
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(36);
    expect(new Set(keys).size).toBe(36);
    expect(keys).toContain("GET /api/v2/broadcastservices");
    expect(keys).toContain("POST /api/v2/cddrive/files/content");
    expect(keys).toContain("GET /radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("the route table parses methods, paths and placeholder names", () => {
    expect(ROWS).toBe(SDK_ENDPOINTS);
    expect(paramNames("/api/v2/cddrive/files/{file-id}/content")).toEqual(["file-id"]);
    expect(paramNames("/api/v2/spots")).toEqual([]);
    expect(ROWS.find((row) => row.path === "/api/v2/pieces")?.method).toBe("GET");
    expect(ROWS.find((row) => row.path === "/api/v2/pieces" && row.method === "POST")).toBeDefined();
  });
});

describe("OrchidClient", () => {
  test("call decodes JSON and sends the bearer token", async () => {
    const program = { id: 7, title: "Morning Edition" };
    const { fetch, calls } = mockFetch(() => json(program));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    await expect(client.call("GET", "/api/v2/programs/{id}", { path: { id: 7 } })).resolves.toEqual(program);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://contentdepot.prss.org/api/v2/programs/7");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("forwards paging and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    await client.call("GET", "/api/v2/episodes", {
      query: { programId: 3, pageStart: 2, pageSize: 10, orderById: "asc", id: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/episodes");
    expect(url.searchParams.get("programId")).toBe("3");
    expect(url.searchParams.get("pageStart")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("orderById")).toBe("asc");
    expect(url.searchParams.has("id")).toBe(false);
  });

  test("posts urlencoded form data", async () => {
    const segment = { id: 1, episodeId: 9, segmentNumber: 1 };
    const { fetch, calls } = mockFetch(() => json(segment, 201));
    const client = new OrchidClient({ fetch });
    const form = new URLSearchParams();
    form.set("episodeId", "9");
    form.set("segmentNumber", "1");
    form.set("cdDriveUri", "cddrive:id:5");
    await expect(client.call("POST", "/api/v2/segments", { body: form })).resolves.toEqual(segment);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("episodeId=9&segmentNumber=1&cdDriveUri=cddrive%3Aid%3A5");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("posts a JSON body with the JSON content type", async () => {
    const insertion = { programId: 1, cue: "S:000_SPOT", spots: [4, 5] };
    const { fetch, calls } = mockFetch(() => json(insertion, 201));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("POST", "/api/v2/spotinsertions", { body: JSON.stringify(insertion) })
    ).resolves.toEqual(insertion);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(insertion);
  });

  test("returns raw XML text for non-JSON responses", async () => {
    const { fetch, calls } = mockFetch(() => xml("<serviceInformation/>"));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/radiodns/spi/3.1/SI.xml")).resolves.toBe("<serviceInformation/>");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/radiodns/spi/3.1/SI.xml");
  });

  test("resolves path params and per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => xml("<programInformation/>"));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml", {
      path: { fqdn: "radiodns.prss.org", sid: "files", date: "20240102" },
      headers: { "x-radiodnsspi-api-key": "k-1" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/radiodns/spi/3.1/id/radiodns.prss.org/files/20240102_PI.xml");
    expect(calls[0]?.headers.get("x-radiodnsspi-api-key")).toBe("k-1");
  });

  test("sends the recursive query flag on DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("DELETE", "/api/v2/cddrive/folders/{folder-id}", {
        path: { "folder-id": 12 },
        query: { recursive: false },
      })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/api/v2/cddrive/folders/12");
    expect(url.searchParams.get("recursive")).toBe("false");
  });

  test("has() recognises documented operations only", () => {
    const client = new OrchidClient();
    expect(client.has("GET", "/api/v2/spots")).toBe(true);
    expect(client.has("PUT", "/api/v2/spots")).toBe(false);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1, title: "P" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).resolves.toEqual({ id: 1, title: "P" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down", status: 503 }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/api/v2/spots/{id}", { path: { id: 4 } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down", status: 503 });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 authorization failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/api/v2/pieces/{id}", { path: { id: 2 } })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).rejects.toThrow(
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
      client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 }, options: { signal: controller.signal } })
    ).rejects.toThrow("aborted");
  });

  test("rejects unresolvable path templates and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v2/programs/{id}")).toThrow("Unresolved path parameter");
    expect(() => client.buildUrl("/api/v2/programs/1")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test" });
    expect(ok.buildUrl("/api/v2/programs/{id}", undefined, { id: 5 }).pathname).toBe("/api/v2/programs/5");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: yes" } });
    await expect(client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(36);
    expect(new Set(keys).size).toBe(36);
    expect(keys.sort()).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_program handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: 3, title: "All Things Considered" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_program");
    if (!tool) {
      throw new Error("get_program tool missing");
    }
    const result = await tool.handler({ id: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: 3, title: "All Things Considered" }));
  });

  test("get_program_information validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "bad client" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_program_information", { fqdn: "x", sid: "files", date: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_program_information", { fqdn: "x", sid: "files", date: "20240102" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});
