import { describe, expect, it } from "bun:test";
import {
  ApiError,
  GeomagClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
} from "../src/client.js";
import { MCP_TOOLS, MagneticFieldInput, createMagneticFieldTool, findTool } from "../src/mcp.js";

interface CapturedRequest {
  url: string;
  method: string;
  apiKey: string | null;
  accept: string | null;
}

interface MockResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[], captured: CapturedRequest[]): typeof globalThis.fetch {
  let index = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    captured.push({
      url,
      method: init?.method ?? "GET",
      apiKey: headers.get("API-Key"),
      accept: headers.get("accept"),
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(current.body ?? "", {
      status: current.status ?? 200,
      headers: current.headers ?? { "content-type": "application/json" },
    });
  };
  return impl as typeof globalThis.fetch;
}

const SAMPLE_BODY = JSON.stringify({
  declination: { units: "Deg", value: 34.144142150878906 },
  grid_variation: { units: "Deg", value: -65.8558578491211 },
  inclination: { units: "Deg", value: 87.98262786865234 },
  total_intensity: { units: "nT", value: 58421.87109375 },
});

function options(captured: CapturedRequest[], responses: MockResponse[], extra: ClientOptions = {}): ClientOptions {
  return {
    baseUrl: "https://geomag.amentum.io/wmm",
    apiKey: "test-key",
    fetch: mockFetch(responses, captured),
    baseDelayMs: 1,
    maxRetries: 2,
    ...extra,
  };
}

describe("SDK_ENDPOINTS parity", () => {
  it("exposes the magnetic_field operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/magnetic_field",
      operationId: "app.api_wmm.endpoints.WMM.magnetic_field",
    });
  });
});

describe("GeomagClient.magneticField", () => {
  it("requests /magnetic_field with all query parameters and the API key header", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(options(captured, [{ body: SAMPLE_BODY }]));
    const result = await client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 });

    expect(captured).toHaveLength(1);
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) throw new Error("no request captured");
    expect(request.method).toBe("GET");
    expect(request.apiKey).toBe("test-key");
    expect(request.accept).toBe("application/json");
    const url = new URL(request.url);
    expect(url.origin).toBe("https://geomag.amentum.io");
    expect(url.pathname).toBe("/wmm/magnetic_field");
    expect(url.searchParams.get("altitude")).toBe("10");
    expect(url.searchParams.get("latitude")).toBe("80");
    expect(url.searchParams.get("longitude")).toBe("100");
    expect(url.searchParams.get("year")).toBe("2020.5");

    expect(result.total_intensity?.value).toBeCloseTo(58421.87109375, 5);
    expect(result.total_intensity?.units).toBe("nT");
    expect(result.declination?.value).toBeCloseTo(34.144142150878906, 5);
    expect(result.inclination?.units).toBe("Deg");
  });

  it("omits the API-Key header when no key is configured", async () => {
    const captured: CapturedRequest[] = [];
    const client = new GeomagClient(options(captured, [{ body: SAMPLE_BODY }], { apiKey: undefined }));
    await client.magneticField({ altitude: 0, latitude: -45, longitude: -170, year: 2015 });
    expect(captured[0]?.apiKey).toBeNull();
  });

  it("retries 429 responses honouring Retry-After then succeeds", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(
      options(captured, [
        { status: 429, headers: { "Retry-After": "0" }, body: "{\"error\":\"rate limited\"}" },
        { status: 200, body: SAMPLE_BODY },
      ]),
    );
    const result = await client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 });
    expect(captured).toHaveLength(2);
    expect(result.inclination?.value).toBeCloseTo(87.98262786865234, 5);
  });

  it("retries 503 responses and surfaces ApiError after exhausting retries", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(
      options(captured, [{ status: 503, body: "{\"error\":\"unavailable\"}" }], { maxRetries: 1 }),
    );
    await expect(
      client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(captured).toHaveLength(2);
  });

  it("does not retry 401 responses", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(options(captured, [{ status: 401, body: "{\"error\":\"bad key\"}" }]));
    let error: unknown;
    try {
      await client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 });
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(captured).toHaveLength(1);
  });

  it("rejects malformed JSON on a successful response", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(options(captured, [{ status: 200, body: "{not json" }]));
    await expect(
      client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects non-finite numeric parameters before issuing a request", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(options(captured, [{ body: SAMPLE_BODY }]));
    await expect(
      client.magneticField({ altitude: Number.NaN, latitude: 80, longitude: 100, year: 2020.5 }),
    ).rejects.toThrow("altitude must be a finite number");
    expect(captured).toHaveLength(0);
  });

  it("rejects CRLF injection in configured headers", async () => {
    const captured: CapturedRequest[] = [];
    const client = createClient(
      options(captured, [{ body: SAMPLE_BODY }], { headers: { "X-Test": "bad\r\nvalue" } }),
    );
    await expect(
      client.magneticField({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(captured).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  it("declares one tool covering the magnetic_field endpoint with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    if (!tool) throw new Error("no tool declared");
    expect(tool.name).toBe("magnetic_field");
    expect(tool.method).toBe("GET");
    expect(tool.path).toBe("/magnetic_field");
    expect(tool.inputSchema.safeParse({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ altitude: 10, latitude: 80, longitude: 100 }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5, extra: 1 }).success,
    ).toBe(false);
    expect(tool.inputSchema.safeParse({ altitude: -1, latitude: 80, longitude: 100, year: 2020.5 }).success).toBe(false);
    expect(findTool("magnetic_field")).toBe(tool);
    expect(findTool("missing")).toBeUndefined();
  });

  it("validates ranges for latitude, longitude and year", () => {
    expect(MagneticFieldInput.safeParse({ altitude: 0, latitude: -90, longitude: -180, year: 2015 }).success).toBe(true);
    expect(MagneticFieldInput.safeParse({ altitude: 600, latitude: 90, longitude: 180, year: 2025 }).success).toBe(true);
    expect(MagneticFieldInput.safeParse({ altitude: 601, latitude: 0, longitude: 0, year: 2020 }).success).toBe(false);
    expect(MagneticFieldInput.safeParse({ altitude: 0, latitude: 91, longitude: 0, year: 2020 }).success).toBe(false);
    expect(MagneticFieldInput.safeParse({ altitude: 0, latitude: 0, longitude: 181, year: 2020 }).success).toBe(false);
    expect(MagneticFieldInput.safeParse({ altitude: 0, latitude: 0, longitude: 0, year: 2014 }).success).toBe(false);
  });

  it("executes the tool handler against the SDK client", async () => {
    const captured: CapturedRequest[] = [];
    const tool = createMagneticFieldTool({
      baseUrl: "https://geomag.amentum.io/wmm",
      apiKey: "test-key",
      fetch: mockFetch([{ body: SAMPLE_BODY }], captured),
      baseDelayMs: 1,
    });
    const result = await tool.handler({ altitude: 10, latitude: 80, longitude: 100, year: 2020.5 });
    expect(captured).toHaveLength(1);
    expect(new URL(captured[0]?.url ?? "").searchParams.get("year")).toBe("2020.5");
    expect(result.grid_variation?.value).toBeCloseTo(-65.8558578491211, 5);
  });
});
