import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InterzoidClient,
  SDK_ENDPOINTS,
  createClient,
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

const sampleWeather = {
  City: "San Francisco",
  State: "CA",
  Code: "94107",
  Weather: "Partly cloudy",
  TempF: "62",
  TempC: "17",
  RelativeHumidity: "71",
  WindMPH: "9",
  WindDir: "West",
  VisibilityMiles: "10",
  Credits: "999",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /getweatherzipcode",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("InterzoidClient", () => {
  test("getWeatherByZipCode sends license and zip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWeather));
    const client = new InterzoidClient({ fetch, license: "test-license" });
    const weather = await client.getWeatherByZipCode({ zip: "94107" });
    expect(weather.City).toBe("San Francisco");
    expect(weather.TempF).toBe("62");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getweatherzipcode");
    expect(url.searchParams.get("license")).toBe("test-license");
    expect(url.searchParams.get("zip")).toBe("94107");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours a per-call license override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWeather));
    const client = createClient({
      fetch,
      baseUrl: "https://weather.example.test/api/",
      license: "client-license",
    });
    await client.getWeatherByZipCode({ zip: "10001" }, { license: "call-license" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://weather.example.test");
    expect(url.pathname).toBe("/api/getweatherzipcode");
    expect(url.searchParams.get("license")).toBe("call-license");
    expect(url.searchParams.get("zip")).toBe("10001");
  });

  test("requires a license key and a zip code before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWeather));
    const client = new InterzoidClient({ fetch });
    await expect(client.getWeatherByZipCode({ zip: "94107" })).rejects.toThrow(
      "Missing required Interzoid license API key"
    );
    const licensed = new InterzoidClient({ fetch, license: "test-license" });
    await expect(licensed.getWeatherByZipCode({ zip: "" })).rejects.toThrow(
      "Missing required zip code"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported protocols and CRLF injection in query values", () => {
    expect(() =>
      new InterzoidClient({ baseUrl: "ftp://example.test" }).buildUrl("/getweatherzipcode")
    ).toThrow("Unsupported protocol");
    const client = new InterzoidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/getweatherzipcode", { zip: "94107\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence in query value"
    );
    expect(client.buildUrl("/getweatherzipcode", { zip: "94107" }).toString()).toBe(
      "https://example.test/getweatherzipcode?zip=94107"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(sampleWeather)
    );
    const client = new InterzoidClient({ fetch, license: "test-license", baseDelayMs: 1 });
    const weather = await client.getWeatherByZipCode({ zip: "94107" });
    expect(weather.Code).toBe("94107");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new InterzoidClient({
      fetch,
      license: "test-license",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.getWeatherByZipCode({ zip: "94107" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors such as an invalid license", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid key" }, 403));
    const client = new InterzoidClient({ fetch, license: "bad", maxRetries: 3 });
    await expect(client.getWeatherByZipCode({ zip: "94107" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new InterzoidClient({ fetch, license: "test-license", maxRetries: 0 });
    await expect(client.getWeatherByZipCode({ zip: "94107" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new InterzoidClient({
      fetch: fetchImpl,
      license: "test-license",
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.getWeatherByZipCode({ zip: "94107" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new InterzoidClient({
      fetch: mockFetch(() => json(sampleWeather)).fetch,
      license: "test-license",
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getWeatherByZipCode({ zip: "94107" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_weather_by_zip_code handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWeather));
    const tools = createMcpTools(new InterzoidClient({ fetch, license: "test-license" }));
    const tool = tools.find((entry) => entry.name === "get_weather_by_zip_code");
    if (!tool) {
      throw new Error("get_weather_by_zip_code tool missing");
    }
    const result = await tool.handler({ zip: "94107" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").City).toBe("San Francisco");
    expect(calls).toHaveLength(1);
  });

  test("get_weather_by_zip_code validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid license" }, 403));
    const server = createMcpServer(
      new InterzoidClient({ fetch, license: "bad", maxRetries: 0 })
    );
    const invalid = await server.callTool("get_weather_by_zip_code", { zip: "abc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_weather_by_zip_code", { zip: "94107" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new InterzoidClient({ fetch: mockFetch(() => json(sampleWeather)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-interzoid.com-getweatherzip-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
