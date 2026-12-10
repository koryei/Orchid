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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /v3/diary/{shortName}/allocations");
    expect(keys).toContain("DELETE /v3/diary/{shortName}/appointment");
    expect(keys).toContain("PATCH /v3/diary/{shortName}/appointment/{appointmentID}/cancel");
    expect(keys).toContain("GET /v3/diary/{shortname}/{branchID}/guest/search");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBranches fills path params, appends paging query and sends the ApiKey header", async () => {
    const payload = { Count: 1, Data: [{ OID: "b1", Name: "Head Office" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getBranches({ shortName: "acme", offset: 0, count: 50 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://live-api.letmc.com");
    expect(url.pathname).toBe("/v3/diary/acme/company/branches");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("count")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("ApiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postAppointment serialises the body and explodes array query params", async () => {
    const { fetch, calls } = mockFetch(() => json("appointment-oid"));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const created = await client.postAppointment({
      shortName: "acme",
      propertyIdentifier: ["prop-1", "prop-2"],
      lettings: false,
      body: { AppointmentType: "viewing", Subject: "Viewing 12 High Street" },
    });
    expect(created).toBe("appointment-oid");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/diary/acme/appointment");
    expect(url.searchParams.getAll("propertyIdentifier")).toEqual(["prop-1", "prop-2"]);
    expect(url.searchParams.get("lettings")).toBe("false");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      AppointmentType: "viewing",
      Subject: "Viewing 12 High Street",
    });
  });

  test("cancelAppointment encodes path segments for PATCH requests", async () => {
    const { fetch, calls } = mockFetch(() => json("cancelled"));
    const client = new OrchidClient({ fetch });
    await client.cancelAppointment({ shortName: "acme", appointmentID: "apt 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/diary/acme/appointment/apt%201/cancel");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("searchGuest sends every required query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [], Links: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchGuest({
      shortname: "acme",
      branchID: "br-1",
      forename: "Ada",
      emailaddress: "ada@example.test",
      surname: "Lovelace",
      offset: 0,
      count: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/diary/acme/br-1/guest/search");
    expect(url.searchParams.get("forename")).toBe("Ada");
    expect(url.searchParams.get("emailaddress")).toBe("ada@example.test");
    expect(url.searchParams.get("surname")).toBe("Lovelace");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("count")).toBe("10");
  });

  test("getAppointmentsBetweenDates repeats exploded appointment type filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 2, Data: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAppointmentsBetweenDates({
      shortName: "acme",
      branchID: "br-1",
      startDate: "2024-01-01T00:00:00Z",
      endDate: "2024-01-31T00:00:00Z",
      appointmentTypesToSearch: ["viewing", "inspection"],
      offset: 0,
      count: 100,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/diary/acme/appointmentsbetweendates");
    expect(url.searchParams.getAll("appointmentTypesToSearch")).toEqual(["viewing", "inspection"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Count: 0, Data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAppointmentTypes({ shortName: "acme", offset: 0, count: 5 })).resolves.toEqual({
      Count: 0,
      Data: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBranch({ shortName: "acme", branchID: "br-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAppointment({ shortName: "acme", appointmentID: "a1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/v3")).not.toThrow();
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getBranch({ shortName: "../etc", branchID: "b1" })).rejects.toThrow(
      "Invalid path parameter value"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getBranch({ shortName: "acme", branchID: "b1" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
      client.getAppointmentTypes({ shortName: "acme", offset: 0, count: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_branches handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 1, Data: [{ OID: "b1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_branches");
    if (!tool) {
      throw new Error("get_branches tool missing");
    }
    const result = await tool.handler({ shortName: "acme", offset: 0, count: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Count\":1,\"Data\":[{\"OID\":\"b1\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("get_appointment handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_appointment", { shortName: "acme" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_appointment", { shortName: "acme", appointmentID: "a1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("cancel_appointment handler hits the cancel endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("cancel_appointment", { shortName: "acme", appointmentID: "a1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/diary/acme/appointment/a1/cancel");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
