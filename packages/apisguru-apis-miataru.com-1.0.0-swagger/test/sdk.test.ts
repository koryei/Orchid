import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MiataruClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const location = {
  Device: "7b8e6e0ee5296db345162dc2ef652c1350761823",
  Timestamp: "1441360863",
  Longitude: "-4.394531",
  Latitude: "41.079351",
  HorizontalAccuracy: "50",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /GetLocation",
      "GET /GetLocationGeoJSON/{deviceID}",
      "POST /GetLocationHistory",
      "POST /GetVisitorHistory",
      "POST /UpdateLocation",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("MiataruClient", () => {
  test("getLocation posts JSON to /GetLocation on the default server", async () => {
    const { fetch, calls } = mockFetch(() => json({ MiataruLocation: [location] }));
    const client = new MiataruClient({ fetch });
    const result = await client.getLocation({
      MiataruGetLocation: [{ Device: location.Device }],
    });
    expect(result.MiataruLocation).toEqual([location]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://service.miataru.com/v1/GetLocation");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ MiataruGetLocation: [{ Device: location.Device }] })
    );
  });

  test("getLocationGeoJSON interpolates and encodes the deviceID path parameter", async () => {
    const geo = {
      geometry: { type: "Point", coordinates: [-4.394531, 41.079351] },
      properties: { name: "Miataru" },
      type: "Feature",
    };
    const { fetch, calls } = mockFetch(() => json(geo));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    const result = await client.getLocationGeoJSON("device/with space");
    expect(result).toEqual(geo);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/GetLocationGeoJSON/device%2Fwith%20space");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getLocationHistory sends config and amount, decoding server config", async () => {
    const response = {
      MiataruServerConfig: {
        MaximumNumberOfLocationUpdates: "100",
        AvailableDeviceLocationUpdates: "2",
      },
      MiataruLocation: [location],
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new MiataruClient({ fetch });
    const result = await client.getLocationHistory({
      MiataruConfig: { RequestMiataruDeviceID: "caller" },
      MiataruGetLocationHistory: { Device: location.Device, Amount: "10" },
    });
    expect(result.MiataruServerConfig.AvailableDeviceLocationUpdates).toBe("2");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      MiataruConfig: { RequestMiataruDeviceID: "caller" },
      MiataruGetLocationHistory: { Device: location.Device, Amount: "10" },
    });
  });

  test("getVisitorHistory decodes visitor entries", async () => {
    const response = {
      MiataruServerConfig: { MaximumNumberOfVisitorHistory: "50", AvailableVisitorHistory: "1" },
      MiataruVisitors: [{ DeviceID: "visitor-1", TimeStamp: "1441360863" }],
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new MiataruClient({ fetch });
    const result = await client.getVisitorHistory({
      MiataruGetVisitorHistory: { Device: location.Device, Amount: "10" },
    });
    expect(result.MiataruVisitors[0]?.DeviceID).toBe("visitor-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/GetVisitorHistory");
  });

  test("updateLocation posts the acknowledgement payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MiataruResponse: "ACK", MiataruVerboseResponse: "ok" })
    );
    const client = new MiataruClient({ fetch });
    const ack = await client.updateLocation({
      MiataruConfig: { EnableLocationHistory: "False", LocationDataRetentionTime: "30" },
      MiataruLocation: [location],
    });
    expect(ack).toEqual({ MiataruResponse: "ACK", MiataruVerboseResponse: "ok" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      MiataruConfig: { EnableLocationHistory: "False", LocationDataRetentionTime: "30" },
      MiataruLocation: [location],
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ MiataruLocation: [location] })
    );
    const client = new MiataruClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getLocation({ MiataruGetLocation: [{ Device: location.Device }] })
    ).resolves.toEqual({ MiataruLocation: [location] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new MiataruClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .updateLocation({
        MiataruConfig: { EnableLocationHistory: "False", LocationDataRetentionTime: "30" },
        MiataruLocation: [location],
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const client4xx = new MiataruClient({
      fetch: mockFetch(() => json({ error: "bad" }, 400)).fetch,
      maxRetries: 3,
    });
    await expect(
      client4xx.getVisitorHistory({
        MiataruGetVisitorHistory: { Device: location.Device, Amount: "1" },
      })
    ).rejects.toThrow("HTTP 400");

    const clientBad = new MiataruClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(
      clientBad.getLocationHistory({
        MiataruGetLocationHistory: { Device: location.Device, Amount: "1" },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid base URLs and hostile path segments", async () => {
    const client = new MiataruClient({ baseUrl: "ftp://example.test/v1" });
    expect(() => client.buildUrl("/GetLocation")).toThrow("Unsupported protocol");
    const safe = new MiataruClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safe.getLocationGeoJSON("../etc/passwd")).rejects.toThrow("Invalid path segment");
    await expect(safe.getLocationGeoJSON("")).rejects.toThrow("Invalid path segment");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MiataruClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getLocation({ MiataruGetLocation: [{ Device: location.Device }] }, {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new MiataruClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Evil": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(
      client.getLocation({ MiataruGetLocation: [{ Device: location.Device }] })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /GetLocation",
      "GET /GetLocationGeoJSON/{deviceID}",
      "POST /GetLocationHistory",
      "POST /GetVisitorHistory",
      "POST /UpdateLocation",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ MiataruLocation: [location] }));
    const tools = createMcpTools(new MiataruClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_location");
    if (!tool) {
      throw new Error("get_location tool missing");
    }
    const result = await tool.handler({
      MiataruConfig: { RequestMiataruDeviceID: "caller" },
      MiataruGetLocation: [{ Device: location.Device }],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").MiataruLocation).toEqual([location]);
    expect(JSON.parse(calls[0]?.body ?? "{}").MiataruConfig).toEqual({
      RequestMiataruDeviceID: "caller",
    });
  });

  test("get_location_geojson and update_location handlers reach the network", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/GetLocationGeoJSON/device-1")
        ? json({
            geometry: { type: "Point", coordinates: [1, 2] },
            properties: { name: "d" },
            type: "Feature",
          })
        : json({ MiataruResponse: "ACK", MiataruVerboseResponse: "stored" })
    );
    const server = createMcpServer(new MiataruClient({ fetch }));
    const geo = await server.callTool("get_location_geojson", { deviceID: "device-1" });
    expect(geo.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    const ack = await server.callTool("update_location", {
      MiataruConfig: { EnableLocationHistory: "True", LocationDataRetentionTime: "60" },
      MiataruLocation: [location],
    });
    expect(ack.isError).toBeUndefined();
    expect(JSON.parse(ack.content[0]?.text ?? "{}").MiataruResponse).toBe("ACK");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad" }, 401));
    const server = createMcpServer(new MiataruClient({ fetch }));
    const invalid = await server.callTool("get_location_history", {
      MiataruGetLocationHistory: { Device: location.Device },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_location_history", {
      MiataruGetLocationHistory: { Device: location.Device, Amount: "1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new MiataruClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
