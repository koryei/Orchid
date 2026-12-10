import { describe, expect, it } from "bun:test";
import {
  ApiError,
  CleverClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  idInputSchema,
  whereInputSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: URL;
  headers: Headers;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: new URL(String(input)),
      headers: new Headers(init?.headers),
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const BASE = "https://api.clever.example/v1.2";

function firstCall(calls: Recorded[]): Recorded {
  const call = calls[0];
  if (!call) throw new Error("expected at least one fetch call");
  return call;
}

describe("SDK_ENDPOINTS parity", () => {
  it("declares all 44 Clever operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(44);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /contacts");
    expect(keys).toContain("GET /contacts/{id}/student");
    expect(keys).toContain("GET /districts/{id}/status");
    expect(keys).toContain("GET /students/{id}/contacts");
    expect(keys).toContain("GET /teachers/{id}/grade_levels");
    expect(keys).toContain("GET /teachers/{id}/students");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("CleverClient", () => {
  it("fetches a contact by id with bearer auth and encoded path segment", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ data: { id: "c-1", district: "d-1", student: "s-1", type: "Parent", name: "Ada" } }),
    );
    const client = createClient({ baseUrl: BASE, token: "oauth-token", fetch });

    const result = await client.getContact("c 1");

    expect(result.data.id).toBe("c-1");
    expect(calls).toHaveLength(1);
    const call = firstCall(calls);
    expect(call.method).toBe("GET");
    expect(`${call.url.origin}${call.url.pathname}`).toBe(`${BASE}/contacts/c%201`);
    expect(call.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  it("serializes pagination and where query parameters for a district listing", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: [] }));
    const client = createClient({ baseUrl: BASE, fetch });

    await client.getStudentsForDistrict("d-1", { limit: 50, starting_after: "s-9", where: "grade='3'" });

    const url = firstCall(calls).url;
    expect(url.pathname).toBe("/v1.2/districts/d-1/students");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("starting_after")).toBe("s-9");
    expect(url.searchParams.get("where")).toBe("grade='3'");
    expect(url.searchParams.has("ending_before")).toBe(false);
    expect(firstCall(calls).headers.get("Authorization")).toBeNull();
  });

  it("coalesces concurrent OAuth token refreshes into a single provider call", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => jsonResponse({ data: [] }));
    const client = new CleverClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });

    await Promise.all([client.getSchools(), client.getTeachers(), client.getSections()]);

    expect(refreshes).toBe(1);
  });

  it("retries a 503 response and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 }) : jsonResponse({ data: [] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const sections = await client.getSections();

    expect(sections.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 before retrying", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } }) : jsonResponse({ data: [] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const teachers = await client.getTeachers();

    expect(teachers.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() => new Response(JSON.stringify({ message: "unauthorized" }), { status: 401 }));
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const error = await client.getDistrict("d-1").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("unauthorized");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the configured timeout", async () => {
    const client = createClient({ baseUrl: BASE, fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const error = await client.getDistricts().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects non-http base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://api.clever.example" });

    const error = await client.getDistricts().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal segments in id parameters", async () => {
    const client = createClient({ baseUrl: BASE });

    const error = await client.getSchool("../../admin").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });

  it("rejects CRLF injection in custom headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });

    const error = await client.getDistricts().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });

  it("throws on unknown operation ids", async () => {
    const client = createClient({ baseUrl: BASE });

    const error = await client.call("notAnOperation").catch((err: unknown) => err);

    expect((error as Error).message).toBe("Unknown operation: notAnOperation");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every SDK endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(44);
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof entry.handler).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: { id: "s-1", name: "Clever High", district: "d-1" } }));
    const client = createClient({ baseUrl: BASE, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("get_school", { id: "s-1" });

    expect(result).toEqual({ data: { id: "s-1", name: "Clever High", district: "d-1" } });
    expect(calls).toHaveLength(1);
    expect(firstCall(calls).url.pathname).toBe("/v1.2/schools/s-1");
  });

  it("forwards query arguments from a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: [] }));
    const client = createClient({ baseUrl: BASE, fetch });
    const server = createMcpServer(client);

    await server.callTool("get_teachers_for_school", { id: "sch-1", limit: 10, where: "name='Ada'" });

    const url = firstCall(calls).url;
    expect(url.pathname).toBe("/v1.2/schools/sch-1/teachers");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("where")).toBe("name='Ada'");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await callTool(client, "get_students", { limit: 10_000 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: BASE });

    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);

    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});

describe("input schemas", () => {
  it("requires a non-empty id", () => {
    expect(idInputSchema.safeParse({ id: "abc" }).success).toBe(true);
    expect(idInputSchema.safeParse({ id: "" }).success).toBe(false);
    expect(idInputSchema.safeParse({}).success).toBe(false);
  });

  it("bounds pagination and validates where", () => {
    expect(whereInputSchema.safeParse({ limit: 1, where: "name='x'" }).success).toBe(true);
    expect(whereInputSchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(whereInputSchema.safeParse({ limit: 1001 }).success).toBe(false);
    expect(whereInputSchema.safeParse({ limit: 10.5 }).success).toBe(false);
    expect(whereInputSchema.safeParse({ where: "" }).success).toBe(false);
  });
});
