import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GeoCalculateClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ConvertInput,
  FenceInput,
  MCP_TOOLS,
  SkyInput,
  createConvertTool,
  createDistanceTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string;
}

const CONVERT_SAMPLE = { coordinates: "39.801769 -86.157769" };

const DISTANCE_SAMPLE = { bearing: 137.42, meters: 141_921.55 };

const FENCE_SAMPLE = { distances: [0, 12.5], insides: [true, false] };

const SKY_SAMPLE = {
  sun: { altitude: 12.4, azimuth: 233.1, isUp: true, rise: "2023-10-15T11:52:00Z" },
  moon: { altitude: -3.1, azimuth: 98.4, isUp: false, name: "New Moon" },
  event: { zodiacSign: "Libra", fall: "2023-09-23T06:49:00Z" },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ reason: "unexpected call", success: false }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all four POST endpoints", () => {
    const expected = [
      "POST /Convert",
      "POST /Distance",
      "POST /Fence",
      "POST /Sky",
    ];
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual(expected);

    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(toolKeys).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("convert_coordinates")?.path).toBe("/Convert");
    expect(findTool("sky_information")?.path).toBe("/Sky");
  });
});

describe("GeoCalculateClient", () => {
  test("posts the convert payload as JSON to the documented base URL", async () => {
    const mock = makeFetch([jsonResponse(CONVERT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.convert({ coordinates: "39.801769 -86.157769", system: "utm" });

    expect(result.coordinates).toBe("39.801769 -86.157769");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://wyjyt-geo-calculate.azurewebsites.net");
    expect(url.pathname).toBe("/api/Convert");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ coordinates: "39.801769 -86.157769", system: "utm" });
  });

  test("returns distance meters and bearing", async () => {
    const mock = makeFetch([jsonResponse(DISTANCE_SAMPLE)]);
    const client = new GeoCalculateClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.distance({
      coordinate1: "39.801769 -86.157769",
      coordinate2: "38.801769 -85.157769",
      useEllipse: true,
    });

    expect(result.meters).toBe(141_921.55);
    expect(result.bearing).toBe(137.42);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/Distance");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").useEllipse).toBe(true);
  });

  test("returns fence insides and distances", async () => {
    const mock = makeFetch([jsonResponse(FENCE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fence({
      fenceCoordinates: ["39.8 -86.1", "40.8 -86.1", "40.8 -87.1", "39.8 -86.1"],
      checkCoordinates: ["40 -87"],
    });

    expect(result.insides).toEqual([true, false]);
    expect(result.distances?.[1]).toBe(12.5);
    expect(mock.calls.length).toBe(1);
  });

  test("returns nested sky information", async () => {
    const mock = makeFetch([jsonResponse(SKY_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.sky({ date: "2023-10-15T22:02:39Z", coordinate: "39.801769 -86.157769" });

    expect(result.sun?.isUp).toBe(true);
    expect(result.moon?.name).toBe("New Moon");
    expect(result.event?.zodiacSign).toBe("Libra");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ reason: "rate limited", success: false }, 429, { "Retry-After": "0" }),
      jsonResponse(DISTANCE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.distance({ coordinate1: "1 1", coordinate2: "2 2" });

    expect(result.meters).toBe(141_921.55);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ reason: "unavailable" }, 503),
      jsonResponse({ reason: "unavailable" }, 503),
      jsonResponse(SKY_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sky({ coordinate: "39.801769 -86.157769" });

    expect(result.sun?.altitude).toBe(12.4);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError carrying the error body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ reason: "Bad coordinate", success: false }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown = undefined;
    try {
      await client.convert({ coordinates: "nope" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(400);
      expect((caught.body as { reason?: string }).reason).toBe("Bad coordinate");
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fence({ checkCoordinates: ["1 1"] })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CONVERT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nB: c" } });

    await expect(client.convert({ coordinates: "1 1" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(CONVERT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.convert({ coordinates: "1 1" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("convert_coordinates handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CONVERT_SAMPLE)]);
    const tool = createConvertTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ coordinates: "39.801769 -86.157769", format: "seconds" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.coordinates).toBe("39.801769 -86.157769");
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").format).toBe("seconds");
  });

  test("geo_distance handler posts the ellipse flag", async () => {
    const mock = makeFetch([jsonResponse(DISTANCE_SAMPLE)]);
    const tool = createDistanceTool({ fetch: mock.fetch });
    const result = await tool.handler({ coordinate1: "1 1", coordinate2: "2 2", useEllipse: false });

    expect(result.bearing).toBe(137.42);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      coordinate1: "1 1",
      coordinate2: "2 2",
      useEllipse: false,
    });
  });

  test("schemas reject unknown properties", () => {
    expect(ConvertInput.safeParse({ coordinates: "1 1", unexpected: true }).success).toBe(false);
    expect(FenceInput.safeParse({ fenceCoordinates: ["1 1"], extra: 1 }).success).toBe(false);
    expect(SkyInput.safeParse({ coordinate: "1 1", date: "2023-10-15T22:02:39Z" }).success).toBe(true);
  });

  test("schemas reject empty strings", () => {
    expect(ConvertInput.safeParse({ coordinates: "" }).success).toBe(false);
    expect(FenceInput.safeParse({ checkCoordinates: [""] }).success).toBe(false);
  });
});
