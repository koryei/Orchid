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

const FIN = "WDD2130331A123456";
const BASE = "https://api.mercedes-benz.com/image_tryout/v1/vehicles";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{finorvin}/components",
      "GET /{finorvin}/components/engine",
      "GET /{finorvin}/components/equipments",
      "GET /{finorvin}/components/paint",
      "GET /{finorvin}/components/rim",
      "GET /{finorvin}/components/trim",
      "GET /{finorvin}/components/upholstery",
      "GET /{finorvin}/vehicle",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getComponents hits the components path and decodes the payload", async () => {
    const payload = { components: { engine: { url: "https://img.test/engine.jpg" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getComponents({ finorvin: FIN });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/${FIN}/components`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("component getters target their own sub-paths and forward the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ rim: { code: "R42", url: "https://img.test/rim.jpg" } }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getEngine({ finorvin: FIN });
    await client.getEquipments({ finorvin: FIN });
    await client.getPaint({ finorvin: FIN });
    await client.getRim({ finorvin: FIN });
    await client.getTrim({ finorvin: FIN });
    await client.getUpholstery({ finorvin: FIN, apiKey: "call-key" });
    const urls = calls.map((c) => new URL(c.url));
    expect(urls.map((u) => u.pathname)).toEqual([
      `/image_tryout/v1/vehicles/${FIN}/components/engine`,
      `/image_tryout/v1/vehicles/${FIN}/components/equipments`,
      `/image_tryout/v1/vehicles/${FIN}/components/paint`,
      `/image_tryout/v1/vehicles/${FIN}/components/rim`,
      `/image_tryout/v1/vehicles/${FIN}/components/trim`,
      `/image_tryout/v1/vehicles/${FIN}/components/upholstery`,
    ]);
    expect(urls.slice(0, 5).map((u) => u.searchParams.get("apiKey"))).toEqual([
      "client-key",
      "client-key",
      "client-key",
      "client-key",
      "client-key",
    ]);
    expect(urls[5]?.searchParams.get("apiKey")).toBe("call-key");
  });

  test("getVehicle forwards perspectives, roofOpen and night as query params", async () => {
    const payload = { vehicle: { EXT000: { url: "https://img.test/ext000.png" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getVehicle({
      finorvin: FIN,
      perspectives: "EXT000,INT1",
      roofOpen: true,
      night: false,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/image_tryout/v1/vehicles/${FIN}/vehicle`);
    expect(url.searchParams.get("perspectives")).toBe("EXT000,INT1");
    expect(url.searchParams.get("roofOpen")).toBe("true");
    expect(url.searchParams.get("night")).toBe("false");
    expect(url.searchParams.get("apiKey")).toBeNull();
  });

  test("encodes the finorvin path segment and rejects empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getRim({ finorvin: "WEIRD/../VIN" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/image_tryout/v1/vehicles/WEIRD%2F..%2FVIN/components/rim"
    );
    await expect(client.getRim({ finorvin: "  " })).rejects.toThrow("Path parameter must not be empty");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ trim: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTrim({ finorvin: FIN })).resolves.toEqual({ trim: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPaint({ finorvin: FIN }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "401", message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getComponents({ finorvin: FIN })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEngine({ finorvin: FIN })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUpholstery({ finorvin: FIN }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x/components")).toThrow("Unsupported protocol");
    const sameOrigin = new OrchidClient({ baseUrl: "https://example.test/api/" });
    expect(sameOrigin.buildUrl("/x/components").toString()).toBe("https://example.test/api/x/components");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ finorvin: FIN }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ finorvin: FIN, unexpected: true }).success).toBe(false);
    }
  });

  test("image_components_rim handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ rim: { code: "R42", url: "https://img.test/rim.jpg" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "image_components_rim");
    if (!tool) {
      throw new Error("image_components_rim tool missing");
    }
    const result = await tool.handler({ finorvin: FIN });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"rim":{"code":"R42","url":"https://img.test/rim.jpg"}}');
    expect(calls).toHaveLength(1);
  });

  test("image_vehicle handler forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ vehicle: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "image_vehicle");
    if (!tool) {
      throw new Error("image_vehicle tool missing");
    }
    const result = await tool.handler({ finorvin: FIN, perspectives: "INT1", night: true });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/image_tryout/v1/vehicles/${FIN}/vehicle`);
    expect(url.searchParams.get("perspectives")).toBe("INT1");
    expect(url.searchParams.get("night")).toBe("true");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("image_components_engine", { finorvin: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("image_components_engine", { finorvin: FIN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
