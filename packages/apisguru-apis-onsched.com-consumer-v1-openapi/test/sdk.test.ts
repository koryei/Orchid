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
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS.length).toBe(38);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(38);
    expect(keys).toContain("GET /consumer/v1/services/{id}/resources");
    expect(keys).toContain("PUT /consumer/v1/appointments/{id}/reserve");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCountries hits the sandbox base URL and decodes JSON arrays", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "US", name: "United States", object: "country" }]));
    const client = new OrchidClient({ fetch });
    const countries = await client.listCountries();
    expect(countries).toEqual([{ code: "US", name: "United States", object: "country" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://sandbox-api.onsched.com/consumer/v1/customers/countries");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAvailability fills path params and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ serviceId: "42", availableTimes: [] }));
    const client = createClient({ fetch });
    await client.getAvailability("42", "2024-05-01", "2024-05-07", { duration: 30, timezoneName: "America/New_York" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/consumer/v1/availability/42/2024-05-01/2024-05-07");
    expect(url.searchParams.get("duration")).toBe("30");
    expect(url.searchParams.get("timezoneName")).toBe("America/New_York");
  });

  test("createAppointment sends a JSON body and the completeBooking query param", async () => {
    const created = { id: "abc", status: "IN" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.createAppointment(
      { startDateTime: "2024-05-01T09:00:00-05:00", endDateTime: "2024-05-01T09:30:00-05:00", serviceId: "42" },
      { completeBooking: "BK" }
    );
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("completeBooking")).toBe("BK");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      startDateTime: "2024-05-01T09:00:00-05:00",
      endDateTime: "2024-05-01T09:30:00-05:00",
      serviceId: "42",
    });
  });

  test("async tokenProvider supplies the bearer token per request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        return `async-${issued}`;
      },
    });
    await client.listServices();
    await client.listServices();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer async-2");
  });

  test("getAppointment encodes the path id and surfaces ApiError on 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getAppointment("a b").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "missing" });
    }
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/consumer/v1/appointments/a%20b");
  });

  test("rejects unsafe path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getCustomer("../admin")).rejects.toThrow("Unsafe path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLocation("1")).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listResources()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCountries({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/consumer/v1/locations")).toThrow("Unsupported protocol");
  });

  test("handles an empty response body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.confirmAppointment(5)).resolves.toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(38);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(38);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_countries handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ code: "US", name: "United States", object: "country" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "list_countries");
    if (!entry) {
      throw new Error("list_countries tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"code":"US","name":"United States","object":"country"}]');
  });

  test("get_service handler rejects invalid input and forwards the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "7", name: "Haircut" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_service", { id: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_service", { id: 7 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/consumer/v1/services/7");
  });

  test("create_appointment handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_appointment", {
      body: { startDateTime: "2024-05-01T09:00:00-05:00", endDateTime: "2024-05-01T09:30:00-05:00", serviceId: "1" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(38);
  });
});
