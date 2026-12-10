import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const UUID = "de305d54-75b4-431b-adb2-eb6b9e546014";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /events",
      "GET /events/{UUID}",
      "GET /groups",
      "GET /groups/{UUID}",
      "GET /volunteers",
      "GET /volunteers/{UUID}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEvents forwards the mandatory domain and the optional limit", async () => {
    const payload = { body: [{ uuid: UUID, name: "Beach clean-up" }], header: { status: 200 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getEvents({ domain: "netherlands", limit: "5" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://greenwire.greenpeace.org");
    expect(url.pathname).toBe("/api/public/events");
    expect(url.searchParams.get("domain")).toBe("netherlands");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvent encodes the UUID path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { uuid: UUID }, header: { status: 200 } }));
    const client = createClient({ fetch });
    await client.getEvent(UUID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/api/public/events/${UUID}`);
    expect(url.search).toBe("");
  });

  test("getGroups and getGroup hit the group endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ body: [], header: { status: 200 } }));
    const client = new OrchidClient({ fetch });
    await client.getGroups({ domain: "international" });
    await client.getGroup(UUID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/public/groups");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("domain")).toBe("international");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/api/public/groups/${UUID}`);
  });

  test("getVolunteers maps the default-avatar filter to 1/0", async () => {
    const { fetch, calls } = mockFetch(() => json({ body: [{ uuid: UUID }], header: { status: 200 } }));
    const client = new OrchidClient({ fetch });
    await client.getVolunteers({ domain: "netherlands", must_have_default_avatar: true });
    await client.getVolunteers({ domain: "netherlands", must_have_default_avatar: false });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("must_have_default_avatar")).toBe("1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("must_have_default_avatar")).toBe("0");
  });

  test("getVolunteer resolves the single volunteer endpoint", async () => {
    const payload = { body: { uuid: UUID, avatar: "https://example.test/a.png" }, header: { status: 200 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getVolunteer(UUID);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/api/public/volunteers/${UUID}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ body: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroups({ domain: "netherlands" })).resolves.toEqual({ body: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvents({ domain: "netherlands" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ header: { status: 400 } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroup(UUID)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVolunteer(UUID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEvents({ domain: "x" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps protocol-relative paths same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/events")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient().buildUrl("//evil.test/events");
    expect(url.origin).toBe("https://greenwire.greenpeace.org");
    expect(url.pathname.startsWith("/api/public/")).toBe(true);
  });

  test("rejects empty path parameters and CRLF header injection", async () => {
    const client = new OrchidClient({
      headers: { "X-Trace": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(client.getEvent("")).rejects.toThrow("Path parameter must not be empty");
    await expect(client.getGroup(UUID)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /events",
      "GET /events/{UUID}",
      "GET /groups",
      "GET /groups/{UUID}",
      "GET /volunteers",
      "GET /volunteers/{UUID}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_groups handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ body: [{ uuid: UUID }], header: { status: 200 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_groups");
    if (!tool) {
      throw new Error("get_groups tool missing");
    }
    const result = await tool.handler({ domain: "netherlands" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ body: [{ uuid: UUID }], header: { status: 200 } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/public/groups");
  });

  test("get_event handler validates its UUID input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: {} })).fetch }));
    const invalid = await server.callTool("get_event", { uuid: "" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("get_event", { uuid: UUID });
    expect(valid.isError).toBeUndefined();
  });

  test("get_volunteers handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ header: { status: 400 } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_volunteers", { domain: "netherlands" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools lists all six", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-greenpeace.org-1.0.0-swagger");
  });
});
