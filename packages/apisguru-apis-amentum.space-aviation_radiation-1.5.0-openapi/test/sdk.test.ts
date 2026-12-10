import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AviationRadiationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  Cari7PointInput,
  MCP_TOOLS,
  ParmaPointInput,
  RouteDoseInput,
  createCari7AmbientDoseTool,
  createParmaDifferentialIntensityTool,
  createRouteEffectiveDoseTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
}

const DOSE = { "dose rate": { units: "uSv/hr", value: 2.322303291477743 } };
const ROUTE_DOSE = {
  dose: {
    date: "21/05/2019",
    destination: "33.94250107,-118.4079971",
    origin: "YSSY",
    units: "uSv",
    value: 10.911498908287665,
  },
};
const INTENSITY = {
  energies: { data: [10.59, 11.88], units: "MeV" },
  intensities: { data: [0.0000151, 0.0000159], units: "/cm2/s/sr/MeV" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", apiKey: headers.get("API-Key") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const point = {
  altitude: 11,
  latitude: 30,
  longitude: 30,
  year: 2019,
  month: 12,
  day: 1,
  utc: 3,
  particle: "total" as const,
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /cari7/ambient_dose",
        "GET /cari7/effective_dose",
        "GET /parma/ambient_dose",
        "GET /parma/differential_intensity",
        "GET /parma/effective_dose",
        "GET /route/ambient_dose",
        "GET /route/effective_dose",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("route_effective_dose")?.path).toBe("/route/effective_dose");
  });
});

describe("AviationRadiationClient", () => {
  test("cari7AmbientDose sends every query parameter and the API-Key header", async () => {
    const mock = makeFetch([jsonResponse(DOSE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.cari7AmbientDose(point);

    expect(result["dose rate"]?.value).toBe(2.322303291477743);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("secret-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://avrad.amentum.io");
    expect(url.pathname).toBe("/cari7/ambient_dose");
    expect(url.searchParams.get("altitude")).toBe("11");
    expect(url.searchParams.get("latitude")).toBe("30");
    expect(url.searchParams.get("longitude")).toBe("30");
    expect(url.searchParams.get("year")).toBe("2019");
    expect(url.searchParams.get("month")).toBe("12");
    expect(url.searchParams.get("day")).toBe("1");
    expect(url.searchParams.get("utc")).toBe("3");
    expect(url.searchParams.get("particle")).toBe("total");
  });

  test("cari7EffectiveDose uses the effective dose path", async () => {
    const mock = makeFetch([jsonResponse({ "dose rate": { units: "uSv/hr", value: 2.1532952875056712 } })]);
    const client = new AviationRadiationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.cari7EffectiveDose({ ...point, particle: "neutron" });

    expect(result["dose rate"]?.units).toBe("uSv/hr");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/cari7/effective_dose?");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("particle")).toBe("neutron");
    expect(mock.calls[0]?.apiKey).toBeNull();
  });

  test("parma endpoints map atmosphericDepth and skip undefined values", async () => {
    const mock = makeFetch([jsonResponse(DOSE), jsonResponse(DOSE)]);
    const client = createClient({ fetch: mock.fetch });
    const parma = { latitude: 30, longitude: 30, year: 2019, month: 12, day: 1, particle: "proton" as const };

    await client.parmaAmbientDose(parma);
    await client.parmaEffectiveDose({ ...parma, atmosphericDepth: 0.92 });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.pathname).toBe("/parma/ambient_dose");
    expect(first.searchParams.has("altitude")).toBe(false);
    expect(first.searchParams.has("atmospheric_depth")).toBe(false);

    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe("/parma/effective_dose");
    expect(second.searchParams.get("atmospheric_depth")).toBe("0.92");
    expect(second.searchParams.get("particle")).toBe("proton");
  });

  test("parmaDifferentialIntensity includes the angle parameter", async () => {
    const mock = makeFetch([jsonResponse(INTENSITY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.parmaDifferentialIntensity({
      altitude: 11,
      latitude: 30,
      longitude: 30,
      year: 2019,
      month: 12,
      day: 1,
      particle: "proton",
      angle: 1,
    });

    expect(result.energies?.units).toBe("MeV");
    expect(result.intensities?.data?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/parma/differential_intensity");
    expect(url.searchParams.get("angle")).toBe("1");
  });

  test("route doses serialise array parameters and step-climb fields", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_DOSE), jsonResponse(ROUTE_DOSE)]);
    const client = createClient({ fetch: mock.fetch });

    await client.routeAmbientDose({
      origin: "YSSY",
      destination: "33.94250107,-118.4079971",
      altitude: 10.1,
      duration: 5,
      year: 2019,
      month: 5,
      day: 21,
    });
    await client.routeEffectiveDose({
      origin: "YSSY",
      destination: "LAX",
      initialAltitude: 0,
      cruisingAltitudes: [12, 15, 18],
      climbTimes: [0.5, 0.25, 0.1],
      cruisingTimes: [1.5, 1.75, 5],
      descentTime: 0.5,
      finalAltitude: 0,
      year: 2019,
      month: 5,
      day: 21,
    });

    const constant = new URL(mock.calls[0]?.url ?? "");
    expect(constant.pathname).toBe("/route/ambient_dose");
    expect(constant.searchParams.get("origin")).toBe("YSSY");
    expect(constant.searchParams.get("destination")).toBe("33.94250107,-118.4079971");
    expect(constant.searchParams.get("altitude")).toBe("10.1");
    expect(constant.searchParams.get("duration")).toBe("5");

    const climb = new URL(mock.calls[1]?.url ?? "");
    expect(climb.pathname).toBe("/route/effective_dose");
    expect(climb.searchParams.getAll("cruising_altitudes")).toEqual(["12", "15", "18"]);
    expect(climb.searchParams.getAll("climb_times")).toEqual(["0.5", "0.25", "0.1"]);
    expect(climb.searchParams.get("descent_time")).toBe("0.5");
    expect(climb.searchParams.has("altitude")).toBe(false);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(DOSE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.cari7AmbientDose(point);

    expect(result["dose rate"]?.units).toBe("uSv/hr");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(DOSE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.parmaAmbientDose({
      latitude: 30,
      longitude: 30,
      year: 2019,
      month: 12,
      day: 1,
      particle: "total",
    });

    expect(result["dose rate"]?.value).toBe(2.322303291477743);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.routeAmbientDose({ origin: "YSSY", destination: "LAX", year: 2019, month: 5, day: 21 }))
      .rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.cari7EffectiveDose(point)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("cari7_ambient_dose validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(DOSE)]);
    const tool = createCari7AmbientDoseTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse(point);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result["dose rate"]?.value).toBe(2.322303291477743);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.apiKey).toBe("k");
  });

  test("parma_differential_intensity handler forwards the angle", async () => {
    const mock = makeFetch([jsonResponse(INTENSITY)]);
    const tool = createParmaDifferentialIntensityTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      latitude: 30,
      longitude: 30,
      year: 2019,
      month: 12,
      day: 1,
      particle: "proton",
      angle: 1,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.intensities?.units).toBe("/cm2/s/sr/MeV");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("angle")).toBe("1");
  });

  test("route_effective_dose handler sends the route parameters", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_DOSE)]);
    const tool = createRouteEffectiveDoseTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      origin: "YSSY",
      destination: "LAX",
      altitude: 10.1,
      duration: 5,
      year: 2019,
      month: 5,
      day: 21,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.dose?.origin).toBe("YSSY");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/route/effective_dose");
    expect(url.searchParams.get("origin")).toBe("YSSY");
  });

  test("schemas reject unknown properties", () => {
    expect(Cari7PointInput.safeParse({ ...point, unexpected: true }).success).toBe(false);
    expect(ParmaPointInput.safeParse({ latitude: 30, longitude: 30, year: 2019, month: 12, day: 1, particle: "proton", bogus: 1 }).success).toBe(false);
    expect(RouteDoseInput.safeParse({ origin: "YSSY", destination: "LAX", year: 2019, month: 5, day: 21, extra: "x" }).success).toBe(false);
  });

  test("schemas reject out-of-range and unknown enum values", () => {
    expect(Cari7PointInput.safeParse({ ...point, altitude: 100 }).success).toBe(false);
    expect(Cari7PointInput.safeParse({ ...point, particle: "plutonium" }).success).toBe(false);
    expect(Cari7PointInput.safeParse({ ...point, latitude: -91 }).success).toBe(false);
    expect(ParmaPointInput.safeParse({ latitude: 30, longitude: 30, year: 2019, month: 12, day: 1, particle: "gamma" }).success).toBe(true);
  });
});
