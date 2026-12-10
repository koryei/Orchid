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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(38);
    expect(new Set(keys).size).toBe(38);
    expect(keys).toContain("GET /accounts/{accountKey}/webinars");
    expect(keys).toContain("POST /organizers/{organizerKey}/webinars");
    expect(keys).toContain("PUT /organizers/{organizerKey}/webinars/{webinarKey}");
    expect(keys).toContain("DELETE /organizers/{organizerKey}/webinars/{webinarKey}");
    expect(keys).toContain(
      "GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/surveys"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUpcomingWebinars hits the organizer path and sends the access token", async () => {
    const webinars = [{ webinarKey: 1, subject: "Intro", webinarID: "123456789" }];
    const { fetch, calls } = mockFetch(() => json(webinars));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getUpcomingWebinars({ organizerKey: 987654321 });
    expect(result).toEqual(webinars);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.getgo.com");
    expect(url.pathname).toBe("/G2W/rest/organizers/987654321/upcomingWebinars");
    expect(calls[0]?.headers.get("Authorization")).toBe("token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAllAccountWebinars forwards the required range and optional pagination", async () => {
    const payload = { _embedded: { webinars: [] }, page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getAllAccountWebinars({
      accountKey: 42,
      fromTime: "2015-07-13T10:00:00Z",
      toTime: "2015-07-13T22:00:00Z",
      page: 2,
      size: 50,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/G2W/rest/accounts/42/webinars");
    expect(url.searchParams.get("fromTime")).toBe("2015-07-13T10:00:00Z");
    expect(url.searchParams.get("toTime")).toBe("2015-07-13T22:00:00Z");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("50");
  });

  test("getAllAccountWebinars omits pagination when not provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ _embedded: { webinars: [] }, page: {} }));
    const client = createClient({ fetch });
    await client.getAllAccountWebinars({
      accountKey: 42,
      fromTime: "2015-07-13T10:00:00Z",
      toTime: "2015-07-13T22:00:00Z",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("page")).toBe(false);
    expect(url.searchParams.has("size")).toBe(false);
  });

  test("createWebinar posts the JSON body and returns the new webinar key", async () => {
    const { fetch, calls } = mockFetch(() => json({ webinarKey: "555" }, 201));
    const client = new OrchidClient({ fetch, accessToken: "t" });
    const created = await client.createWebinar({
      organizerKey: 7,
      body: {
        subject: "Quarterly update",
        times: [{ startTime: "2025-01-01T10:00:00Z", endTime: "2025-01-01T11:00:00Z" }],
      },
    });
    expect(created.webinarKey).toBe("555");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      subject: "Quarterly update",
      times: [{ startTime: "2025-01-01T10:00:00Z", endTime: "2025-01-01T11:00:00Z" }],
    });
  });

  test("cancelWebinar sends DELETE with the cancellation email flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.cancelWebinar({
      organizerKey: 7,
      webinarKey: 555,
      sendCancellationEmails: true,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/G2W/rest/organizers/7/webinars/555");
    expect(url.searchParams.get("sendCancellationEmails")).toBe("true");
  });

  test("createRegistrant sets the versioned Accept header and resend flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ registrantKey: 9, joinUrl: "https://example.test/join" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createRegistrant({
      organizerKey: 7,
      webinarKey: 555,
      accept: "application/vnd.citrix.g2wapi-v1.1+json",
      resendConfirmation: true,
      body: { firstName: "Ada", lastName: "Lovelace", email: "ada@example.test" },
    });
    expect(created.registrantKey).toBe(9);
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.citrix.g2wapi-v1.1+json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("resendConfirmation")).toBe("true");
  });

  test("path parameters are URL encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getPanelists({ organizerKey: "org/1", webinarKey: "w 2" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/G2W/rest/organizers/org%2F1/webinars/w%202/panelists");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "rate" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPanelists({ organizerKey: 1, webinarKey: 2 })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWebinar({ organizerKey: 1, webinarKey: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWebinar({ organizerKey: 1, webinarKey: 2 })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects a missing path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getWebinar({ organizerKey: 1, webinarKey: "" })).rejects.toThrow(
      "Missing path parameter: webinarKey"
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("list_webinar_attendees handler executes the SDK call", async () => {
    const attendees = [{ registrantKey: 5, firstName: "Ada", email: "ada@example.test" }];
    const { fetch, calls } = mockFetch(() => json(attendees));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_webinar_attendees");
    if (!tool) {
      throw new Error("list_webinar_attendees tool missing");
    }
    const result = await tool.handler({ organizerKey: 7, webinarKey: 555 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(attendees));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/G2W/rest/organizers/7/webinars/555/attendees");
  });

  test("create_webinar validates the payload and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_webinar", { organizerKey: 7, body: { subject: "x", times: [] } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_webinar", {
      organizerKey: 7,
      body: { subject: "x", times: [{ startTime: "2025-01-01T10:00:00Z" }] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_attendee_questions validates keys and returns serialized answers", async () => {
    const questions = [{ question: "Why?", askedBy: "ada@example.test", answers: [] }];
    const { fetch, calls } = mockFetch(() => json(questions));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_attendee_questions", { organizerKey: 1, webinarKey: 2 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_attendee_questions", {
      organizerKey: 1,
      webinarKey: 2,
      sessionKey: 3,
      registrantKey: 4,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(questions));
    expect(calls).toHaveLength(1);
  });

  test("no-content operations answer with an ok marker", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("remove_registrant", { organizerKey: 1, webinarKey: 2, registrantKey: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools lists every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger");
  });
});
