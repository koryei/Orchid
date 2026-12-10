import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly url: URL;
  readonly body: string | null;
  readonly headers: Headers;
  readonly signal: AbortSignal | null;
}

type Responder = (request: RecordedRequest) => Response | Promise<Response>;

interface FetchMock {
  readonly calls: RecordedRequest[];
  restore(): void;
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responder: Responder): FetchMock {
  const calls: RecordedRequest[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const recorded: RecordedRequest = {
      method: request.method,
      url: new URL(request.url),
      body: init?.body === undefined ? null : String(init.body),
      headers: request.headers,
      signal: init?.signal ?? null,
    };
    calls.push(recorded);
    return responder(recorded);
  }) as typeof globalThis.fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const JWT = "header.payload.signature";

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(35);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /getToken");
    expect(keys).toContain("POST /getToken");
    expect(keys).toContain("PUT /revokeSubUserKey");
    expect(keys).toContain("POST /makeSubUserKey");
    expect(keys).toContain("GET /vinDecode");
  });
});

describe("OrchidClient", () => {
  let mock: FetchMock | null = null;

  afterEach(() => {
    mock?.restore();
    mock = null;
  });

  test("getBrands issues a GET with the jwt query parameter", async () => {
    mock = mockFetch(() => jsonResponse({ data: ["Ford", "Toyota"], msg: "ok" }));
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const result = await client.getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford", "Toyota"]);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://example.test");
    expect(call?.url.pathname).toBe("/getBrands");
    expect(call?.url.searchParams.get("jwt")).toBe(JWT);
  });

  test("postToken sends a POST to /getToken and parses the token envelope", async () => {
    mock = mockFetch(() => jsonResponse({ token: JWT, createdOn: 1, expires: 3600 }));
    const client = createClient({ baseUrl: "https://example.test" });
    const token = await client.postToken({ apiID: "id-1", apiKey: "key-1" });

    expect(token.token).toBe(JWT);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.pathname).toBe("/getToken");
    expect(call?.url.searchParams.get("apiID")).toBe("id-1");
    expect(call?.url.searchParams.get("apiKey")).toBe("key-1");
  });

  test("makeSubUserKey serializes the request body as JSON", async () => {
    mock = mockFetch(() => jsonResponse({ token: "sub", domain: "localhost", uuid: "uuid-1" }));
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const created = await client.makeSubUserKey(
      { apiID: "id-1", apiKey: "key-1", siteName: "shop.test" },
      { endPoints: ["/getBrands", "/getModels"] }
    );

    expect(created.uuid).toBe("uuid-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.pathname).toBe("/makeSubUserKey");
    expect(call?.url.searchParams.get("siteName")).toBe("shop.test");
    expect(call?.headers.get("content-type")).toContain("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ endPoints: ["/getBrands", "/getModels"] });
  });

  test("revokeSubUserKey uses the PUT method", async () => {
    mock = mockFetch(() => jsonResponse({ msg: "revoked" }));
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const result = await client.revokeSubUserKey({
      apiID: "id-1",
      apiKey: "key-1",
      subUserKeyUUID: "uuid-1",
    });

    expect(result.msg).toBe("revoked");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.url.searchParams.get("subUserKeyUUID")).toBe("uuid-1");
  });

  test("listings2 forwards every optional filter to the query string", async () => {
    mock = mockFetch(() =>
      jsonResponse({ data: { page: 1, maxPages: 1, listings: [] }, startDate: "2024-01-01", endDate: "2024-02-14" })
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const page = await client.listings2({
      jwt: JWT,
      zipCode: 92701,
      radius: 25,
      brandName: "Ford",
      daysBack: 30,
      page: 2,
      newCars: false,
      extendedSearch: true,
    });

    expect(page.data.page).toBe(1);
    const params = mock.calls[0]?.url.searchParams;
    expect(params?.get("zipCode")).toBe("92701");
    expect(params?.get("radius")).toBe("25");
    expect(params?.get("brandName")).toBe("Ford");
    expect(params?.get("daysBack")).toBe("30");
    expect(params?.get("page")).toBe("2");
    expect(params?.get("newCars")).toBe("false");
    expect(params?.get("extendedSearch")).toBe("true");
    expect(params?.has("dealerID")).toBe(false);
  });

  test("retries retryable statuses before succeeding", async () => {
    let attempt = 0;
    mock = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse({ error: "slow down" }, 429, { "Retry-After": "0" });
      }
      return jsonResponse({ data: ["Ford"] });
    });
    const client = new OrchidClient({ baseUrl: "https://example.test", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError for non retryable failures", async () => {
    mock = mockFetch(() => jsonResponse({ detail: [{ loc: ["query", "jwt"], msg: "required", type: "missing" }] }, 422));
    const client = new OrchidClient({ baseUrl: "https://example.test", maxRetries: 0 });

    let caught: unknown = null;
    try {
      await client.getModels({ jwt: JWT, brandName: "Ford" });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(422);
  });

  test("rejects non http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/getBrands")).toThrow();
  });

  test("rejects header values containing CRLF", async () => {
    mock = mockFetch(() => jsonResponse({ data: [] }));
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });

    let caught: unknown = null;
    try {
      await client.getRegions({ jwt: JWT });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect((caught as Error).message).toContain("CRLF");
  });

  test("aborts a slow request through AbortController", async () => {
    mock = mockFetch(
      (request) =>
        new Promise<Response>((resolve, reject) => {
          const signal = request.signal;
          if (!signal) {
            resolve(jsonResponse({ data: [] }));
            return;
          }
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        })
    );
    const client = new OrchidClient({ baseUrl: "https://example.test", timeoutMs: 5, maxRetries: 0 });

    let caught: unknown = null;
    try {
      await client.getRegions({ jwt: JWT });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect((caught as Error).message).toContain("aborted");
  });
});

describe("MCP tools", () => {
  let mock: FetchMock | null = null;

  afterEach(() => {
    mock?.restore();
    mock = null;
  });

  test("exposes one tool per OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(10);
    }
  });

  test("get_models handler calls the SDK with validated input", async () => {
    mock = mockFetch(() => jsonResponse({ data: [{ modelName: "F-150" }] }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_models");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ jwt: JWT, brandName: "Ford" });

    expect(result?.isError).toBeUndefined();
    expect(JSON.parse(result?.content[0]?.text ?? "{}")).toEqual({ data: [{ modelName: "F-150" }] });
    expect(mock.calls[0]?.url.pathname).toBe("/getModels");
    expect(mock.calls[0]?.url.searchParams.get("brandName")).toBe("Ford");
  });

  test("handler rejects invalid input without performing a request", async () => {
    mock = mockFetch(() => jsonResponse({ data: [] }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "days_supply");
    const result = await tool?.handler({ jwt: "", brandName: "Ford" });

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("Invalid input");
    expect(mock.calls.length).toBe(0);
  });

  test("handler reports HTTP failures as error results", async () => {
    mock = mockFetch(() => jsonResponse({ msg: "bad token" }, 403));
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_regions");
    const result = await tool?.handler({ jwt: JWT });

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("403");
  });

  test("createMcpTools binds handlers to the injected client", async () => {
    mock = mockFetch(() => jsonResponse({ data: true }));
    const client = new OrchidClient({ baseUrl: "https://bound.test" });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "vehicle_seen");
    const result = await tool?.handler({ jwt: JWT, vin: "1HGCM82633A004352", afterDate: "2024-01-01" });

    expect(result?.isError).toBeUndefined();
    expect(JSON.parse(result?.content[0]?.text ?? "null")).toEqual({ data: true });
    expect(mock.calls[0]?.url.origin).toBe("https://bound.test");
    expect(mock.calls[0]?.url.pathname).toBe("/vehicleSeen");
    expect(mock.calls[0]?.url.searchParams.get("afterDate")).toBe("2024-01-01");
  });

  test("MCP_SERVER dispatches by tool name and reports unknown tools", async () => {
    mock = mockFetch(() => jsonResponse({ token: JWT }));
    const ok = await MCP_SERVER.callTool("get_token", { apiID: "id-1", apiKey: "key-1" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ token: JWT });

    const missing = await MCP_SERVER.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("Unknown tool");
    expect(MCP_SERVER.listTools().length).toBe(MCP_TOOLS.length);
  });
});
