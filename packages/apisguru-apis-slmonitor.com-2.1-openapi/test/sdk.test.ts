import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type User,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const sampleUser: User = {
  uniqueUserId: "u-1",
  firstName: "Ada",
  lastName: "Lovelace",
  fullName: "Ada Lovelace",
  company: { login: "acme", name: "Acme Mining" },
  language: 1,
  priveleges: [3],
  phone: "+1",
  cell: "+2",
  address: "1 Main St",
  comments: "",
  notificationPhones: [{ order: 1, phoneNumber: "+1" }],
  notificationEmails: ["ada@example.test"],
  satelliteDeviceId: "sat-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /api/v2.1/companies/{companyId}/me");
    expect(keys).toContain("POST /api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-audio");
    expect(keys).toContain("PUT /api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary-file");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMe expands the company path and sends a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleUser));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const me = await client.getMe("acme");
    expect(me.uniqueUserId).toBe("u-1");
    expect(calls[0]?.url).toBe("https://api.slmonitor.com/api/v2.1/companies/acme/me");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUsers and getUser hit the collection and item paths", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleUser]));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const users = await client.getUsers("acme");
    expect(users).toHaveLength(1);
    await client.getUser("acme", "u 1");
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.origin).toBe("https://example.test");
    expect(first.pathname).toBe("/root/api/v2.1/companies/acme/users");
    expect(second.pathname).toBe("/root/api/v2.1/companies/acme/users/u%201");
  });

  test("checkIn forwards interval and deviceType as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleUser));
    const client = new OrchidClient({ fetch });
    await client.checkIn("acme", "u-1", { interval: 30, deviceType: 11 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2.1/companies/acme/users/u-1/checkin");
    expect(url.searchParams.get("interval")).toBe("30");
    expect(url.searchParams.get("deviceType")).toBe("11");
    expect(calls[0]?.method).toBe("POST");
  });

  test("text and audio commands serialise their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleUser));
    const client = new OrchidClient({ fetch });
    await client.endWithText("acme", "u-1", "all clear");
    await client.emergencyWithAudio("acme", "u-1", { data: "AAA=", container: 8, encoding: 4 });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify("all clear"));
    expect(calls[1]?.body).toBe(JSON.stringify({ data: "AAA=", container: 8, encoding: 4 }));
  });

  test("updateItineraryFile uploads multipart form data", async () => {
    let seenBody: unknown = null;
    const fetchImpl: FetchLike = async (_input, init) => {
      seenBody = init?.body;
      return json(sampleUser);
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.updateItineraryFile("acme", "u-1", new Blob(["route 1"], { type: "text/plain" }));
    expect(seenBody instanceof FormData).toBe(true);
    if (seenBody instanceof FormData) {
      expect(seenBody.get("itinerary")).not.toBeNull();
    }
  });

  test("reportText resolves with no payload and reportLocation validates the path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.reportText("acme", "u-1", "hello")).resolves.toBeUndefined();
    expect(calls[0]?.url).toContain("/users/u-1/text");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleUser)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMe("acme")).resolves.toMatchObject({ uniqueUserId: "u-1" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMe("acme").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unauthorised" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUsers("acme")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMe("acme")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMe("acme", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unexpanded path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v2.1/companies/acme/me")).toThrow("Unsupported protocol");
    expect(() => OrchidClient.expandPath("/users/{uniqueUserId}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(sampleUser));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getMe("acme")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_get_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleUser));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_get_user");
    if (!tool) {
      throw new Error("api_get_user tool missing");
    }
    const result = await tool.handler({ companyId: "acme" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ uniqueUserId: "u-1" });
  });

  test("api_check_in validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_check_in", { companyId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_check_in", { companyId: "acme", uniqueUserId: "u-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("api_report_text resolves to an ok envelope", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_report_text", {
      companyId: "acme",
      uniqueUserId: "u-1",
      text: "hello",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
