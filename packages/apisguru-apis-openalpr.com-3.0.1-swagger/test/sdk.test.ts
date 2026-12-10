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
  body: BodyInit | null | undefined;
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
      body: init?.body,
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

const recognition = {
  data_type: "alpr_results",
  epoch_time: 1_700_000_000_000,
  img_width: 640,
  img_height: 480,
  processing_time: { plates: 12.5, total: 20.1, vehicles: 7.6 },
  results: [
    {
      plate: "ABC123",
      confidence: 96.4,
      region: "us-ca",
      candidates: [{ plate: "ABC123", confidence: 96.4, matches_template: 1 }],
    },
  ],
  version: 2,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /config",
      "POST /recognize",
      "POST /recognize_bytes",
      "POST /recognize_url",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getConfig decodes country and vehicle label metadata", async () => {
    const config = {
      countries: [{ code: "us", name: "North America" }],
      vehicle_labels: { color: ["blue"], make: ["volvo"] },
    };
    const { fetch, calls } = mockFetch(() => json(config));
    const client = new OrchidClient({ fetch });
    const result = await client.getConfig();
    expect(result.countries?.[0]?.code).toBe("us");
    expect(result.vehicle_labels?.make).toEqual(["volvo"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.openalpr.com/v3/config");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("recognizeUrl forwards image_url plus shared query params", async () => {
    const { fetch, calls } = mockFetch(() => json(recognition));
    const client = createClient({ fetch, secretKey: "client-key" });
    const result = await client.recognizeUrl({
      imageUrl: "https://example.test/car.jpg",
      country: "us",
      topn: 5,
      recognizeVehicle: 1,
    });
    expect(result.results?.[0]?.plate).toBe("ABC123");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/recognize_url");
    expect(url.searchParams.get("image_url")).toBe("https://example.test/car.jpg");
    expect(url.searchParams.get("country")).toBe("us");
    expect(url.searchParams.get("topn")).toBe("5");
    expect(url.searchParams.get("recognize_vehicle")).toBe("1");
    expect(url.searchParams.get("secret_key")).toBe("client-key");
    expect(calls[0]?.method).toBe("POST");
  });

  test("recognizeBytes sends the base64 payload as a JSON string body", async () => {
    const { fetch, calls } = mockFetch(() => json(recognition));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v3/" });
    await client.recognizeBytes({ image: "aGVsbG8=", country: "eu", secretKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/recognize_bytes");
    expect(url.searchParams.get("country")).toBe("eu");
    expect(url.searchParams.get("secret_key")).toBe("call-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify("aGVsbG8="));
    expect(JSON.parse(String(calls[0]?.body))).toBe("aGVsbG8=");
  });

  test("recognizeFile uploads the image as multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json(recognition));
    const client = new OrchidClient({ fetch });
    const image = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
    await client.recognizeFile({ image, filename: "car.jpg", country: "us", isCropped: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/recognize");
    expect(url.searchParams.get("is_cropped")).toBe("1");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    if (form instanceof FormData) {
      const part = form.get("image");
      expect(part instanceof Blob).toBe(true);
      expect((part as File).name).toBe("car.jpg");
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(recognition)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.recognizeUrl({ imageUrl: "https://example.test/a.png", country: "us" });
    expect(result.version).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConfig().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getConfig()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getConfig()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getConfig({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/config")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /config", "POST /recognize", "POST /recognize_bytes", "POST /recognize_url"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_config handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ countries: [{ code: "eu", name: "Europe" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_config");
    if (!tool) {
      throw new Error("get_config tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"countries\":[{\"code\":\"eu\",\"name\":\"Europe\"}]}");
  });

  test("recognize_url handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recognize_url", { imageUrl: "not-a-url", country: "us" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recognize_url", {
      imageUrl: "https://example.test/car.jpg",
      country: "us",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("recognize_bytes handler returns the recognition payload", async () => {
    const { fetch } = mockFetch(() => json(recognition));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("recognize_bytes", { image: "aGVsbG8=", country: "us" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data_type).toBe("alpr_results");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
