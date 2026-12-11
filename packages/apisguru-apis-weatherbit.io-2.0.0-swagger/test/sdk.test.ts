import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WeatherbitClient, createClient } from "../src/client.ts";
import { createMcpServer, MCP_TOOLS } from "../src/mcp.ts";
import { ENDPOINT_TABLE, operationIdOf, splitPath } from "../src/endpoints/index.ts";

interface Seen {
  method: string;
  pathname: string;
  query: Record<string, string>;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      seen.push({ method: request.method, pathname: url.pathname, query });

      if (url.pathname.endsWith("/broken")) {
        return new Response("upstream exploded", { status: 502, headers: { "content-type": "text/plain" } });
      }
      if (url.pathname.endsWith("/bad-json")) {
        return new Response("{not json", { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.pathname.includes("/bulk/files/")) {
        return new Response("cities,lat,lon\nRaleigh,35.78,-78.64\n", {
          headers: { "content-type": "text/csv" },
        });
      }
      return Response.json({
        city_name: "Raleigh",
        country_code: "US",
        count: 1,
        data: [{ temp: 13.85, datetime: "2017-03-15:13" }],
        echo: { pathname: url.pathname, query },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("WeatherbitClient", () => {
  test("exposes 100% of the spec operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(47);
    expect(ENDPOINT_TABLE.length).toBe(47);
    const uniquePaths = new Set(SDK_ENDPOINTS.map((entry) => entry.path));
    const uniqueIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(uniquePaths.size).toBe(47);
    expect(uniqueIds.size).toBe(47);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId).toBe(operationIdOf(entry.method, entry.path));
    }
  });

  test("builds versioned URLs with path, query and API key parameters", () => {
    const client = new WeatherbitClient({ apiKey: "test-key", baseUrl });
    const url = new URL(
      client.buildUrl("/current?lat={lat}&lon={lon}", {
        pathParams: { lat: 51.5072, lon: -0.1276 },
        query: { units: "I", lang: "en" },
      }),
    );
    expect(url.pathname).toBe("/v2.0/current");
    expect(url.searchParams.get("lat")).toBe("51.5072");
    expect(url.searchParams.get("lon")).toBe("-0.1276");
    expect(url.searchParams.get("units")).toBe("I");
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(splitPath("/current?lat={lat}&lon={lon}").path).toBe("/current");
  });

  test("sends a request and parses the JSON payload", async () => {
    const client = createClient({ apiKey: "abc", baseUrl });
    const response = await client.request("GET", "/current?city={city}&country={country}", {
      pathParams: { city: "Raleigh,NC", country: "US" },
      query: { units: "S" },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const payload = response.data as { city_name: string; count: number };
    expect(payload.city_name).toBe("Raleigh");
    expect(payload.count).toBe(1);

    const last = seen[seen.length - 1];
    expect(last?.pathname).toBe("/v2.0/current");
    expect(last?.query.city).toBe("Raleigh,NC");
    expect(last?.query.key).toBe("abc");
  });

  test("keeps templated path segments and text responses intact", async () => {
    const client = new WeatherbitClient({ apiKey: "abc", baseUrl });
    const response = await client.request("GET", "/bulk/files/{file}", {
      pathParams: { file: "current.csv.gz" },
    });
    expect(response.status).toBe(200);
    expect(response.data).toBe("cities,lat,lon\nRaleigh,35.78,-78.64\n");

    const last = seen[seen.length - 1];
    expect(last?.pathname).toBe("/v2.0/bulk/files/current.csv.gz");
  });

  test("throws ApiError carrying the upstream status on failure", async () => {
    const client = new WeatherbitClient({ baseUrl });
    let caught: unknown;
    try {
      await client.request("GET", "/broken");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(502);
    expect(apiError.body).toBe("upstream exploded");
  });

  test("returns raw text when the body is malformed JSON", async () => {
    const client = new WeatherbitClient({ baseUrl });
    const response = await client.request("GET", "/bad-json");
    expect(response.status).toBe(200);
    expect(response.data).toBe("{not json");
  });

  test("dispatches by operationId through call()", async () => {
    const client = new WeatherbitClient({ apiKey: "k", baseUrl });
    const operationId = "get_history_subhourly_station";
    expect(client.operations()).toContain(operationId);
    const response = await client.call(operationId, { pathParams: { station: "KRDU" } });
    expect(response.ok).toBe(true);

    const last = seen[seen.length - 1];
    expect(last?.pathname).toBe("/v2.0/history/subhourly");
    expect(last?.query.station).toBe("KRDU");
  });

  test("aborts in-flight requests through AbortController", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = new WeatherbitClient({ baseUrl });
    let caught: unknown;
    try {
      await client.request("GET", "/current?station={station}", {
        pathParams: { station: "KRDU" },
        signal: controller.signal,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per OpenAPI operation with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
    }
  });

  test("rejects invalid arguments with a strict schema", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/current?lat={lat}&lon={lon}");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ lat: 1, lon: 2 }).success).toBe(true);
    const result = await tool.handler({ lat: { nested: true } });
    expect(result.isError).toBe(true);
  });

  test("runs a tool handler end to end against the mock server", async () => {
    const client = new WeatherbitClient({ apiKey: "mcp-key", baseUrl });
    const tools = createMcpServer(client);
    const tool = tools.find((entry) => entry.path === "/forecast/daily?city={city}&country={country}");
    expect(tool).toBeDefined();
    if (!tool) return;

    const result = await tool.handler({ city: "Berlin", country: "DE", query: { days: 3, units: "I" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { city_name: string };
    expect(payload.city_name).toBe("Raleigh");

    const last = seen[seen.length - 1];
    expect(last?.pathname).toBe("/v2.0/forecast/daily");
    expect(last?.query.city).toBe("Berlin");
    expect(last?.query.country).toBe("DE");
    expect(last?.query.days).toBe("3");
    expect(last?.query.units).toBe("I");
    expect(last?.query.key).toBe("mcp-key");
  });
});
