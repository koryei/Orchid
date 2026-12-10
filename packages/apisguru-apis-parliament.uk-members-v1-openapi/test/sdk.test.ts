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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers every OpenAPI operation with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/Location/Browse/{locationType}/{locationName}");
    expect(keys).toContain("GET /api/Members/{id}/Voting");
    expect(keys).toContain("GET /api/Reference/PolicyInterests");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMember interpolates the path id and forwards detailsForDate", async () => {
    const payload = { value: { id: 172, nameDisplayAs: "Keir Starmer" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const member = await client.getMember(172, { detailsForDate: "2024-01-31T00:00:00Z" });
    expect(member.value?.id).toBe(172);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Members/172");
    expect(url.searchParams.get("detailsForDate")).toBe("2024-01-31T00:00:00Z");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("browseLocation encodes both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: { context: { id: 1 } } }));
    const client = createClient({ fetch });
    await client.browseLocation({ locationType: 3, locationName: "Cities of London and Westminster" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Location/Browse/3/Cities%20of%20London%20and%20Westminster");
  });

  test("searchMembers repeats array params and serialises booleans", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], skip: 0, take: 20, totalResults: 0 }));
    const client = new OrchidClient({ fetch });
    await client.searchMembers({
      Name: "Starmer",
      House: 1,
      "MembershipEnded.MembershipEndReasonIds": [1, 2],
      IsCurrentMember: true,
      take: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Members/Search");
    expect(url.searchParams.get("Name")).toBe("Starmer");
    expect(url.searchParams.get("House")).toBe("1");
    expect(url.searchParams.getAll("MembershipEnded.MembershipEndReasonIds")).toEqual(["1", "2"]);
    expect(url.searchParams.get("IsCurrentMember")).toBe("true");
    expect(url.searchParams.get("take")).toBe("5");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("getMemberHistory joins id arrays and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.getMemberHistory({ ids: [1, 2, 3] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/api/Members/History");
    expect(url.searchParams.getAll("ids")).toEqual(["1", "2", "3"]);
  });

  test("getMemberPortrait returns the raw response and defaults webVersion", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("binary", { status: 200, headers: { "Content-Type": "image/jpeg" } })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.getMemberPortrait(4514, { cropType: 2 });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Members/4514/Portrait");
    expect(url.searchParams.get("cropType")).toBe("2");
    expect(url.searchParams.get("webVersion")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMemberSynopsis(1)).resolves.toEqual({ value: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyInterests().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getConstituency(999999)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyInterests()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPolicyInterests({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/Members/1")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listPolicyInterests()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: null }));
    const client = new OrchidClient({ fetch });
    await expect(client.browseLocation({ locationType: 1, locationName: "../../etc/passwd" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(43);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_member tool validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: { id: 7 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "get_member");
    if (!entry) {
      throw new Error("get_member tool missing");
    }
    const invalid = await entry.handler({ id: "seven" });
    expect(invalid.isError).toBe(true);
    const ok = await entry.handler({ id: 7 });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: { id: 7 } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Members/7");
  });

  test("get_member_voting forwards house and page", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], totalResults: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_member_voting", { id: 100, house: 2, page: 3 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Members/100/Voting");
    expect(url.searchParams.get("house")).toBe("2");
    expect(url.searchParams.get("page")).toBe("3");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_policy_interests", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });
});
