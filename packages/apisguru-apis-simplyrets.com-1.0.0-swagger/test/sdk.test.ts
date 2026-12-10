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

const LISTING = {
  mlsId: 1005252,
  listingId: "1234567",
  listPrice: 349000,
  address: { city: "Houston", state: "TX", postalCode: "77005" },
  property: { bedrooms: 3, bathsFull: 2 },
};

const OPEN_HOUSE = {
  openHouseKey: "189018",
  openHouseId: "OH-1",
  startTime: "2016-11-26T18:00:00Z",
  listing: LISTING,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /openhouses",
      "GET /openhouses/{openHouseKey}",
      "GET /properties",
      "GET /properties/{mlsId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProperties hits /properties and decodes the listings array", async () => {
    const { fetch, calls } = mockFetch(() => json([LISTING]));
    const client = new OrchidClient({ fetch });
    const listings = await client.listProperties();
    expect(listings).toHaveLength(1);
    expect(listings[0]?.mlsId).toBe(1005252);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.simplyrets.com/properties");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listProperties serializes scalar and repeated array query params", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.listProperties({
      cities: ["Houston", "Austin"],
      minbeds: 2,
      limit: 500,
      lastId: 0,
      status: ["Active", "Pending"],
      sort: "-listprice",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/properties");
    expect(url.searchParams.getAll("cities")).toEqual(["Houston", "Austin"]);
    expect(url.searchParams.get("minbeds")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("500");
    expect(url.searchParams.get("lastId")).toBe("0");
    expect(url.searchParams.getAll("status")).toEqual(["Active", "Pending"]);
    expect(url.searchParams.get("sort")).toBe("-listprice");
  });

  test("getProperty interpolates mlsId and forwards include fields", async () => {
    const { fetch, calls } = mockFetch(() => json(LISTING));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v1/" });
    const listing = await client.getProperty(1005252, { include: ["rooms", "pool"] });
    expect(listing.listingId).toBe("1234567");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/properties/1005252");
    expect(url.searchParams.getAll("include")).toEqual(["rooms", "pool"]);
  });

  test("listOpenHouses and getOpenHouse cover the open house endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/openhouses" ? json([OPEN_HOUSE]) : json(OPEN_HOUSE)
    );
    const client = new OrchidClient({ fetch });
    const openHouses = await client.listOpenHouses({ cities: ["Houston"], minprice: 100000, type: "residential" });
    expect(openHouses[0]?.openHouseKey).toBe("189018");
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/openhouses");
    expect(first.searchParams.get("type")).toBe("residential");
    expect(first.searchParams.get("minprice")).toBe("100000");

    const single = await client.getOpenHouse(189018);
    expect(single.openHouseId).toBe("OH-1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/openhouses/189018");
  });

  test("sends HTTP Basic authentication when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, username: "simplyrets", password: "simplyrets" });
    await client.listProperties();
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic c2ltcGx5cmV0czpzaW1wbHlyZXRz");

    const anonymous = mockFetch(() => json([]));
    await new OrchidClient({ fetch: anonymous.fetch }).listProperties();
    expect(anonymous.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([LISTING])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProperties()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProperty(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOpenHouses()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listProperties()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProperties({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/properties")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injecting.listProperties()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LISTING));
    await new OrchidClient({ fetch }).getProperty("12/34");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/properties/12%2F34");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /openhouses",
      "GET /openhouses/{openHouseKey}",
      "GET /properties",
      "GET /properties/{mlsId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_properties handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([LISTING]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_properties");
    if (!tool) {
      throw new Error("list_properties tool missing");
    }
    const result = await tool.handler({ cities: ["Houston"], minbeds: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("get_property handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: 401, message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_property", { mlsId: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_property", { mlsId: 1005252 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_open_house handler returns the serialized open house", async () => {
    const { fetch } = mockFetch(() => json(OPEN_HOUSE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_open_house", { openHouseKey: 189018 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").openHouseId).toBe("OH-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
