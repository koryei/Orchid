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

const POLLING_PLACE = {
  building: "F",
  display_address: "1234 Market St, Philadelphia, PA 19107",
  division: "01",
  lat: 39.9526,
  lng: -75.1652,
  location: "City Hall",
  parking: "N",
  pin_address: "1234 MARKET ST",
  ward: "01",
  zip_code: 19107,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPollingPlaces decodes the polling place and sends ward/division", async () => {
    const { fetch, calls } = mockFetch(() => json(POLLING_PLACE));
    const client = new OrchidClient({ fetch });
    const place = await client.getPollingPlaces({ ward: 1, division: 2 });

    expect(place).toEqual(POLLING_PLACE);
    expect(place.location).toBe("City Hall");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://api.phila.gov");
    expect(url.pathname).toBe("/polling-places/v1/");
    expect(url.searchParams.get("ward")).toBe("1");
    expect(url.searchParams.get("division")).toBe("2");
    expect(url.searchParams.has("callback")).toBe(false);
  });

  test("forwards the optional JSONP callback parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLLING_PLACE));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getPollingPlaces({ ward: 12, division: 7, callback: "cb" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("ward")).toBe("12");
    expect(url.searchParams.get("division")).toBe("7");
    expect(url.searchParams.get("callback")).toBe("cb");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLLING_PLACE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPollingPlaces({ ward: 1, division: 1 })).resolves.toEqual(POLLING_PLACE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPollingPlaces({ ward: 1, division: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPollingPlaces({ ward: 1, division: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPollingPlaces({ ward: 1, division: 1 })).rejects.toThrow(
      "Malformed JSON response"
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
      client.getPollingPlaces({ ward: 1, division: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(POLLING_PLACE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nEvil: 1" } });
    await expect(client.getPollingPlaces({ ward: 1, division: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ward: 1 }).success).toBe(false);
    }
  });

  test("get_polling_places handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLLING_PLACE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_polling_places");
    if (!tool) {
      throw new Error("get_polling_places tool missing");
    }
    const result = await tool.handler({ ward: 1, division: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(POLLING_PLACE);
  });

  test("get_polling_places validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_polling_places", { ward: "one", division: 2 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_polling_places", { ward: 1, division: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
