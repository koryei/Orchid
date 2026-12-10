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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(45);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v2/tier2/{shortName}/company");
    expect(keys).toContain("POST /v2/tier2/{shortName}/viewing/bookings");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCompany hits the company path with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ OID: "c1", ShortName: "acme" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const company = await client.getCompany({ shortName: "acme" });
    expect(company).toEqual({ OID: "c1", ShortName: "acme" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://live-api.letmc.com/v2/tier2/acme/company");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("ApiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAreas sends offset and count query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const client = createClient({ fetch });
    const result = await client.listAreas({ shortName: "acme", offset: 10, count: 5 });
    expect(result).toEqual({ Count: 0, Data: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier2/acme/area/areas");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("count")).toBe("5");
  });

  test("getAdvertisedTenancies encodes optional filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 1, Data: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAdvertisedTenancies({
      shortName: "acme",
      branchID: "b1",
      offset: 0,
      count: 100,
      rentMinimum: 500.5,
      wantSharedProperties: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier2/acme/lettings/advertised");
    expect(url.searchParams.get("branchID")).toBe("b1");
    expect(url.searchParams.get("rentMinimum")).toBe("500.5");
    expect(url.searchParams.get("wantSharedProperties")).toBe("true");
    expect(url.searchParams.has("areaID")).toBe(false);
  });

  test("getViewingBookings repeats the propertyIDsToView array parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    const slots = await client.getViewingBookings({
      shortName: "acme",
      preferredDate: "2024-05-01T10:00:00Z",
      propertyIDsToView: ["p1", "p2"],
    });
    expect(slots).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("propertyIDsToView")).toEqual(["p1", "p2"]);
    expect(url.searchParams.get("preferredDate")).toBe("2024-05-01T10:00:00Z");
  });

  test("makeViewingBooking posts a JSON body and returns the boolean result", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = new OrchidClient({ fetch });
    const booked = await client.makeViewingBooking(
      {
        shortName: "acme",
        forename: "Ada",
        surname: "Lovelace",
        mobilePhone: "0123456789",
        emailAddress: "ada@example.test",
        propertyIDsToView: ["p1"],
        alertTenantType: "Student",
      },
      { Start: "2024-05-01T10:00:00Z", End: "2024-05-01T10:30:00Z", StaffName: "Staff", StaffID: "s1" }
    );
    expect(booked).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Start: "2024-05-01T10:00:00Z",
      End: "2024-05-01T10:30:00Z",
      StaffName: "Staff",
      StaffID: "s1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alertTenantType")).toBe("Student");
    expect(url.searchParams.get("forename")).toBe("Ada");
  });

  test("getPhotoDownload returns raw bytes with the content type", async () => {
    const { fetch } = mockFetch(
      () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = new OrchidClient({ fetch });
    const download = await client.getPhotoDownload({ shortName: "acme", photoID: "ph1", width: 120 });
    expect(download.contentType).toBe("image/png");
    expect(download.bytes.byteLength).toBe(3);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Count: 0, Data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBranches({ shortName: "acme", offset: 0, count: 1 })).resolves.toEqual({
      Count: 0,
      Data: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCounties({ shortName: "acme", offset: 0, count: 1 }).catch((err: unknown) => err);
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
    await expect(client.getCompany({ shortName: "acme" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBranch({ shortName: "acme", branchID: "b1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCompany({ shortName: "acme" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/tier2/acme/company")).toThrow("Unsupported protocol");
    expect(() => client.getArea({ shortName: "acme", areaID: "" })).toThrow('Missing path parameter "areaID"');
  });

  test("sends basic authorization when credentials are provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ OID: "c1" }));
    const client = new OrchidClient({ fetch, username: "user", password: "pass" });
    await client.getCompany({ shortName: "acme" });
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(45);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_company handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ OID: "c1", ShortName: "acme" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_company");
    if (!tool) {
      throw new Error("get_company tool missing");
    }
    const result = await tool.handler({ shortName: "acme" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"OID\":\"c1\",\"ShortName\":\"acme\"}");
  });

  test("make_viewing_booking validates input and forwards the booking body", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("make_viewing_booking", { shortName: "acme" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("make_viewing_booking", {
      shortName: "acme",
      forename: "Ada",
      surname: "Lovelace",
      mobilePhone: "0123456789",
      emailAddress: "ada@example.test",
      propertyIDsToView: ["p1"],
      booking: { Start: "a", End: "b", StaffName: "Staff", StaffID: "s1" },
    });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe("true");
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_photos", { shortName: "acme", offset: 0, count: 10 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(45);
  });
});
