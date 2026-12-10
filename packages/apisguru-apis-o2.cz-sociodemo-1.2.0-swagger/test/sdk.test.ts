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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /age/{location}",
      "GET /gender/{location}",
      "GET /info",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getInfo hits /info and decodes the InfoResult payload", async () => {
    const payload = {
      appName: "Mobility API Frontend",
      appVendor: "O2 Czech Republic a.s.",
      appVersion: "1.0-M6-SNAPSHOT",
      backendAppName: "Mobility API Backend",
      backendDataFrom: "2017-07-31",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const info = await client.getInfo();
    expect(info).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://developer.o2.cz/sociodemo/sandbox/api/info");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("age encodes the location path segment and all query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: "62984" }));
    const client = createClient({ fetch });
    const result = await client.age({
      location: "127752",
      ageGroup: "2",
      occurenceType: "1",
      hour: "10",
    });
    expect(result).toEqual({ count: "62984" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sociodemo/sandbox/api/age/127752");
    expect(url.searchParams.get("ageGroup")).toBe("2");
    expect(url.searchParams.get("occurenceType")).toBe("1");
    expect(url.searchParams.get("hour")).toBe("10");
  });

  test("gender sends the g query param and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: "12" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.gender({
      location: "999",
      g: "2",
      occurenceType: "2",
      hour: "23",
    });
    expect(result).toEqual({ count: "12" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/gender/999");
    expect(url.searchParams.get("g")).toBe("2");
    expect(url.searchParams.get("occurenceType")).toBe("2");
    expect(url.searchParams.get("hour")).toBe("23");
  });

  test("204 No Content resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.age({ location: "127752", ageGroup: "1", occurenceType: "1", hour: "0" })
    ).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ appName: "Mobility API Frontend" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInfo()).resolves.toEqual({ appName: "Mobility API Frontend" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid parameter" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.gender({ location: "1", g: "1", occurenceType: "1", hour: "5" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects path traversal in the location parameter", async () => {
    const { fetch } = mockFetch(() => json({ count: "1" }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.age({ location: "../info", ageGroup: "1", occurenceType: "1", hour: "1" })
    ).rejects.toThrow("Invalid path parameter location");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /age/{location}",
      "GET /gender/{location}",
      "GET /info",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("age_presence handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: "42" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "age_presence");
    if (!tool) {
      throw new Error("age_presence tool missing");
    }
    const result = await tool.handler({
      location: "127752",
      ageGroup: "3",
      occurenceType: "1",
      hour: "9",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"count\":\"42\"}");
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gender_presence", {
      location: "1",
      g: "3",
      occurenceType: "1",
      hour: "1",
    });
    expect(invalid.isError).toBe(true);
    const outOfRangeHour = await server.callTool("gender_presence", {
      location: "1",
      g: "1",
      occurenceType: "1",
      hour: "24",
    });
    expect(outOfRangeHour.isError).toBe(true);
    const failure = await server.callTool("gender_presence", {
      location: "1",
      g: "1",
      occurenceType: "1",
      hour: "1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("service_info returns the info payload and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json({ appName: "Mobility API Frontend" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("service_info", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"appName\":\"Mobility API Frontend\"}");
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
