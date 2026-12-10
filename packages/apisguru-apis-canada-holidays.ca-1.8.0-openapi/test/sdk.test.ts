import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PROVINCE_IDS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const holiday = {
  id: 32,
  date: "2023-12-26",
  federal: 1,
  nameEn: "Boxing Day",
  nameFr: "Lendemain de Noël",
  observedDate: "2023-12-26",
  provinces: [{ id: "ON", nameEn: "Ontario", nameFr: "Ontario", sourceEn: "x", sourceLink: "https://y" }],
};

const province = {
  id: "MB",
  nameEn: "Manitoba",
  nameFr: "Manitoba",
  sourceEn: "General holidays in Manitoba",
  sourceLink: "https://www.gov.mb.ca/labour/standards",
  holidays: [holiday],
  nextHoliday: holiday,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1",
      "GET /api/v1/holidays",
      "GET /api/v1/holidays/{holidayId}",
      "GET /api/v1/provinces",
      "GET /api/v1/provinces/{provinceId}",
      "GET /api/v1/spec",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRoot decodes the welcome message and hits /api/v1", async () => {
    const links = {
      holidays: { href: "https://canada-holidays.ca/api/v1/holidays" },
      provinces: { href: "https://canada-holidays.ca/api/v1/provinces" },
      self: { href: "https://canada-holidays.ca/api/v1/" },
      spec: { href: "https://canada-holidays.ca/api/v1/spec" },
    };
    const { fetch, calls } = mockFetch(() => json({ message: "Hello / Bonjour!", _links: links }));
    const client = new OrchidClient({ fetch });
    const root = await client.getRoot();
    expect(root.message).toBe("Hello / Bonjour!");
    expect(root._links.spec.href).toBe("https://canada-holidays.ca/api/v1/spec");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://canada-holidays.ca/api/v1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getHolidays forwards year, federal and optional query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ holidays: [holiday] }));
    const client = createClient({ fetch });
    const result = await client.getHolidays({ year: 2024, federal: "1", optional: "true" });
    expect(result.holidays).toHaveLength(1);
    expect(result.holidays[0]?.nameEn).toBe("Boxing Day");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/holidays");
    expect(url.searchParams.get("year")).toBe("2024");
    expect(url.searchParams.get("federal")).toBe("1");
    expect(url.searchParams.get("optional")).toBe("true");
  });

  test("getHoliday interpolates the path id and omits empty query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ holiday }));
    const client = new OrchidClient({ fetch });
    const result = await client.getHoliday(32, { optional: "0" });
    expect(result.holiday.id).toBe(32);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/holidays/32");
    expect(url.searchParams.get("optional")).toBe("0");
    expect(url.searchParams.has("year")).toBe(false);
  });

  test("getHoliday rejects non-positive ids without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ holiday }));
    const client = new OrchidClient({ fetch });
    await expect(client.getHoliday(0)).rejects.toThrow("holidayId must be a positive integer");
    expect(calls).toHaveLength(0);
  });

  test("getProvinces lists provinces and forwards the year", async () => {
    const { fetch, calls } = mockFetch(() => json({ provinces: [province] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getProvinces({ year: 2023 });
    expect(result.provinces[0]?.id).toBe("MB");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/provinces");
    expect(url.searchParams.get("year")).toBe("2023");
  });

  test("getProvince interpolates the abbreviation and validates it", async () => {
    const { fetch, calls } = mockFetch(() => json({ province }));
    const client = new OrchidClient({ fetch });
    const result = await client.getProvince("MB", { year: 2023, optional: "1" });
    expect(result.province.nameEn).toBe("Manitoba");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/provinces/MB");
    expect(url.searchParams.get("year")).toBe("2023");
    expect(url.searchParams.get("optional")).toBe("1");
    await expect(client.getProvince("ZZ" as never)).rejects.toThrow("Unknown province abbreviation");
    expect(PROVINCE_IDS).toHaveLength(13);
  });

  test("getSpec returns the raw YAML document with a YAML Accept header", async () => {
    const yaml = "openapi: 3.0.0\ninfo:\n  title: Canada Holidays API\n";
    const { fetch, calls } = mockFetch(() => new Response(yaml, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getSpec()).resolves.toBe(yaml);
    expect(calls[0]?.headers.get("Accept")).toBe("text/yaml");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ provinces: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProvinces()).resolves.toEqual({ provinces: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const body = { error: { message: "down", status: 503, timestamp: "2023-01-01T00:00:00.000Z" } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRoot().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces 400 validation errors without retrying", async () => {
    const body = { error: { message: "should be <= 31", status: 400, timestamp: "2023-01-01T00:00:00.000Z" } };
    const { fetch, calls } = mockFetch(() => json(body, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getHoliday(100)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRoot()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProvinces({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and keeps the origin", () => {
    const client = new OrchidClient();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/v1")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/api/v1", { year: 2023 }).toString()).toBe(
      "https://canada-holidays.ca/api/v1?year=2023"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /api/v1",
      "GET /api/v1/holidays",
      "GET /api/v1/holidays/{holidayId}",
      "GET /api/v1/provinces",
      "GET /api/v1/provinces/{provinceId}",
      "GET /api/v1/spec",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_holidays handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ holidays: [holiday] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_holidays");
    if (!tool) {
      throw new Error("get_holidays tool missing");
    }
    const result = await tool.handler({ year: 2023 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").holidays[0].id).toBe(32);
  });

  test("get_province handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad", status: 400, timestamp: "t" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_province", { provinceId: "ZZ" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_province", { provinceId: "MB" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_spec returns the YAML document as text", async () => {
    const { fetch } = mockFetch(() => new Response("openapi: 3.0.0", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_spec", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("openapi: 3.0.0");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
