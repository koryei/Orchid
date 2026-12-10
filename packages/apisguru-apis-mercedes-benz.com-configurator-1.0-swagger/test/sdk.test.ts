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

const market = {
  marketId: "de_DE",
  country: "DE",
  language: "de",
  _links: { self: { href: "/markets/de_DE" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /markets");
    expect(keys).toContain("POST /markets/{marketId}/onlinecode");
    expect(keys).toContain(
      "GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("marketsGet sends filters as query params and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json([market]));
    const client = new OrchidClient({ fetch });
    const markets = await client.marketsGet({ language: "de", country: "DE", fields: ["marketId", "country"] });
    expect(markets).toEqual([market]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mercedes-benz.com");
    expect(url.pathname).toBe("/configurator_tryout/v1/markets");
    expect(url.searchParams.get("language")).toBe("de");
    expect(url.searchParams.get("country")).toBe("DE");
    expect(url.searchParams.get("fields")).toBe("marketId,country");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("marketGet interpolates path parameters and appends the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(market));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.marketGet({ marketId: "de_DE" });
    expect(result.marketId).toBe("de_DE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/configurator_tryout/v1/markets/de_DE");
    expect(url.searchParams.get("apiKey")).toBe("secret-key");
  });

  test("modelsGet forwards every documented filter", async () => {
    const { fetch, calls } = mockFetch(() => json([{ modelId: "176042_002" }]));
    const client = new OrchidClient({ fetch });
    await client.modelsGet({
      marketId: "en_GB",
      classId: "176",
      bodyId: "1",
      baumuster4prefix: "1760",
      baumuster: "176042",
      nationalSalesType: "E07",
      productGroups: ["PKW", "VAN"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/configurator_tryout/v1/markets/en_GB/models");
    expect(url.searchParams.get("classId")).toBe("176");
    expect(url.searchParams.get("bodyId")).toBe("1");
    expect(url.searchParams.get("baumuster4prefix")).toBe("1760");
    expect(url.searchParams.get("baumuster")).toBe("176042");
    expect(url.searchParams.get("nationalSalesType")).toBe("E07");
    expect(url.searchParams.get("productGroups")).toBe("PKW,VAN");
  });

  test("configuration endpoints hit the nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ configurationId: "E-AB5" }));
    const client = new OrchidClient({ fetch });
    await client.modelConfigurationsGet({ marketId: "de_DE", modelId: "222980_000" });
    await client.modelConfigurationGet({ marketId: "de_DE", modelId: "222980_000", configurationId: "E-AB5" });
    await client.modelConfigurationAlternativesGet({
      marketId: "de_DE",
      modelId: "222980_000",
      configurationId: "E-AB5",
      componentList: "+L-197_P-518,-L-040_P-501",
    });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe("/configurator_tryout/v1/markets/de_DE/models/222980_000/configurations/initial");
    expect(paths[1]).toBe("/configurator_tryout/v1/markets/de_DE/models/222980_000/configurations/E-AB5");
    expect(paths[2]).toBe(
      "/configurator_tryout/v1/markets/de_DE/models/222980_000/configurations/E-AB5/alternatives/%2BL-197_P-518%2C-L-040_P-501"
    );
  });

  test("image endpoints decode their typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/engine")) {
        return json({ engine: { url: "https://img/engine.jpg" } });
      }
      if (url.pathname.endsWith("/upholstery")) {
        return json({ upholstery: { code: "U-10", url: "https://img/up.jpg" } });
      }
      return json({ components: { rim: { code: "R43", url: "https://img/rim.jpg" } } });
    });
    const client = new OrchidClient({ fetch });
    const base = { marketId: "de_DE", modelId: "222980_000", configurationId: "E-AB5" };
    const components = await client.imageComponentsGet(base);
    const engine = await client.imageComponentsEngineGet(base);
    const upholstery = await client.imageComponentsUpholsteryGet(base);
    expect(components.components?.rim?.code).toBe("R43");
    expect(engine.engine?.url).toBe("https://img/engine.jpg");
    expect(upholstery.upholstery?.code).toBe("U-10");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/configurator_tryout/v1/markets/de_DE/models/222980_000/configurations/E-AB5/images/components"
    );
  });

  test("imageVehicleGet forwards perspectives, roofOpen and night", async () => {
    const { fetch, calls } = mockFetch(() => json({ vehicle: { EXT000: { url: "https://img/ext000.png" } } }));
    const client = new OrchidClient({ fetch });
    const result = await client.imageVehicleGet({
      marketId: "de_DE",
      modelId: "222980_000",
      configurationId: "E-AB5",
      perspectives: "EXT000,INT1",
      roofOpen: true,
      night: false,
    });
    expect(result.vehicle?.EXT000?.url).toBe("https://img/ext000.png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("perspectives")).toBe("EXT000,INT1");
    expect(url.searchParams.get("roofOpen")).toBe("true");
    expect(url.searchParams.get("night")).toBe("false");
  });

  test("selectables forwards componentTypes as a comma separated list", async () => {
    const { fetch, calls } = mockFetch(() => json({ componentCategories: [], vehicleComponents: {} }));
    const client = new OrchidClient({ fetch });
    await client.modelConfigurationSelectablesGet({
      marketId: "de_DE",
      modelId: "222980_000",
      configurationId: "E-AB5",
      componentTypes: ["WHEELS", "PAINTS"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/configurator_tryout/v1/markets/de_DE/models/222980_000/configurations/E-AB5/selectables"
    );
    expect(url.searchParams.get("componentTypes")).toBe("WHEELS,PAINTS");
  });

  test("onlineCodePost sends a JSON body and onlineCodeGet loads it back", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? json({ onlineCode: "M6882554" }) : json({ configurationId: "E-AB5" })
    );
    const client = new OrchidClient({ fetch });
    const stored = await client.onlineCodePost({
      marketId: "de_DE",
      body: { modelId: "222980_000", configurationId: "E-AB5" },
    });
    expect(stored.onlineCode).toBe("M6882554");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ modelId: "222980_000", configurationId: "E-AB5" });
    const loaded = await client.onlineCodeGet({ marketId: "de_DE", onlineCode: "M6882554" });
    expect(loaded.configurationId).toBe("E-AB5");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/configurator_tryout/v1/markets/de_DE/onlinecode/M6882554"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([market])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.marketsGet()).resolves.toEqual([market]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productGroupsGet({ marketId: "de_DE" }).catch((err: unknown) => err);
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
    await expect(client.marketGet({ marketId: "de_DE" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.marketsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.marketsGet({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/markets")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => ok.bodyGet({ marketId: "de_DE", bodyId: "" })).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("markets_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([market]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "markets_get");
    if (!tool) {
      throw new Error("markets_get tool missing");
    }
    const result = await tool.handler({ language: "de" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([market]));
  });

  test("market_get validates its input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("market_get", { marketId: "de-DE" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("market_get", { marketId: "de_DE" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("online_code_post handler passes the body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ onlineCode: "MQKCIHRI" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("online_code_post", {
      marketId: "de_DE",
      modelId: "222980_000",
      configurationId: "E-AB5",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ onlineCode: "MQKCIHRI" }));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ modelId: "222980_000", configurationId: "E-AB5" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
