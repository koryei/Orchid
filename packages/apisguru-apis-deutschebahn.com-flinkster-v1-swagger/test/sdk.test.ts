import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type AreaJO,
  type BookingProposalJO,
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

const AREA: AreaJO = {
  uid: "area-1",
  name: "Berlin Hauptbahnhof",
  type: "STATION",
  address: { city: "Berlin", zip: "10557" },
};

const BPROPOSAL: BookingProposalJO = {
  uid: "bp-1",
  distance: 120.5,
  rentalObject: { uid: "ro-1", type: "VEHICLE" },
  price: { items: [{ uid: "p-1", currency: "EUR", grossamount: 2.5 }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /areas",
      "GET /areas/{areaUID}",
      "GET /bookingproposals",
      "GET /index",
      "GET /providernetworks/{providernetworkUID}/categories",
      "GET /providernetworks/{providernetworkUID}/categories/{categoryUID}",
      "GET /providernetworks/{providernetworkUID}/prices",
      "GET /providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}",
      "GET /providernetworks/{uid}",
      "GET /providers/{uid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath encodes values and rejects missing parameters", () => {
    expect(fillPath("/areas/{areaUID}", { areaUID: "a b/c" })).toBe("/areas/a%20b%2Fc");
    expect(() => fillPath("/areas/{areaUID}", {})).toThrow("Missing path parameter: areaUID");
  });
});

describe("OrchidClient", () => {
  test("listAreas forwards proximity and provider filters", async () => {
    const { fetch, calls } = mockFetch(() => json(AREA));
    const client = new OrchidClient({ fetch });
    const area = await client.listAreas({
      lat: 52.52,
      lon: 13.4,
      radius: 500,
      offset: 0,
      limit: 10,
      expand: "provider",
      type: "STATION",
      provider: "prov-1",
      providernetwork: "pn-1",
    });
    expect(area).toEqual(AREA);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/flinkster-api-ng/v1/areas");
    expect(url.searchParams.get("lat")).toBe("52.52");
    expect(url.searchParams.get("lon")).toBe("13.4");
    expect(url.searchParams.get("radius")).toBe("500");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("expand")).toBe("provider");
    expect(url.searchParams.get("type")).toBe("STATION");
    expect(url.searchParams.get("provider")).toBe("prov-1");
    expect(url.searchParams.get("providernetwork")).toBe("pn-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getArea encodes the UID and passes expand", async () => {
    const { fetch, calls } = mockFetch(() => json(AREA));
    const client = createClient({ fetch });
    const area = await client.getArea("uid with space", { expand: "provider" });
    expect(area.uid).toBe("area-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/flinkster-api-ng/v1/areas/uid%20with%20space");
    expect(url.searchParams.get("expand")).toBe("provider");
  });

  test("listBookingProposals forwards the time window and view", async () => {
    const { fetch, calls } = mockFetch(() => json(BPROPOSAL));
    const client = new OrchidClient({ fetch });
    const proposal = await client.listBookingProposals({
      lat: 52.5,
      lon: 13.4,
      radius: 250,
      offset: 5,
      limit: 20,
      providernetwork: "pn-1",
      begin: "2024-01-01T10:00:00Z",
      end: "2024-01-02T10:00:00Z",
      expand: "area",
      view: "full",
    });
    expect(proposal.uid).toBe("bp-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/flinkster-api-ng/v1/bookingproposals");
    expect(url.searchParams.get("providernetwork")).toBe("pn-1");
    expect(url.searchParams.get("begin")).toBe("2024-01-01T10:00:00Z");
    expect(url.searchParams.get("end")).toBe("2024-01-02T10:00:00Z");
    expect(url.searchParams.get("view")).toBe("full");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("expand")).toBe("area");
  });

  test("nested provider network endpoints build the expected paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ uid: "x" }));
    const client = new OrchidClient({ fetch, baseUrl: "http://localhost:8080/api/" });
    await client.getIndex();
    await client.listCategories("pn 1", { expand: "price" });
    await client.getCategory("pn-1", "cat-1", {});
    await client.getPrices("pn-1", { rentalObjectUID: "ro-1", begin: "2024-01-01", end: "2024-01-02" });
    await client.getRentalObject("pn-1", "ro 1", { expand: "category" });
    await client.getProviderNetwork("pn-1");
    await client.getProvider("prov-1");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/api/index",
      "/api/providernetworks/pn%201/categories",
      "/api/providernetworks/pn-1/categories/cat-1",
      "/api/providernetworks/pn-1/prices",
      "/api/providernetworks/pn-1/rentalobjects/ro%201",
      "/api/providernetworks/pn-1",
      "/api/providers/prov-1",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("expand")).toBe("price");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("rentalObjectUID")).toBe("ro-1");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("expand")).toBe("category");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listAreas({ lat: undefined, expand: "", provider: "p" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["provider"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(AREA)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArea("area-1")).resolves.toEqual(AREA);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getIndex().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 403, message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProvider("prov-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getIndex()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getIndex({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/areas")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getIndex()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_areas handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(AREA));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_areas");
    if (!tool) {
      throw new Error("list_areas tool missing");
    }
    const result = await tool.handler({ lat: 52.5, lon: 13.4, radius: 100 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(AREA);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("radius")).toBe("100");
  });

  test("get_area handler validates input and forwards the UID", async () => {
    const { fetch, calls } = mockFetch(() => json(AREA));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_area", { areaUID: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_area", { areaUID: "area-9", expand: "provider" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/flinkster-api-ng/v1/areas/area-9");
    expect(url.searchParams.get("expand")).toBe("provider");
  });

  test("get_prices handler forwards optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ uid: "ro-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_prices", {
      providernetworkUID: "pn-1",
      rentalObjectUID: "ro-1",
      begin: "2024-01-01",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/flinkster-api-ng/v1/providernetworks/pn-1/prices");
    expect(url.searchParams.get("rentalObjectUID")).toBe("ro-1");
    expect(url.searchParams.get("begin")).toBe("2024-01-01");
    expect(url.searchParams.has("end")).toBe(false);
  });

  test("get_index handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_index", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
