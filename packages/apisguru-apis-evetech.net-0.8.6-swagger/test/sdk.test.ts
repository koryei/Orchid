import { describe, expect, test } from "bun:test";
import {
  EsiClient,
  EsiError,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
} from "../src/client.js";
import { MCP_TOOLS, ToolInputSchema, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface Affiliation {
  character_id: number;
  corporation_id: number;
  alliance_id?: number;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://esi.test/latest";

describe("client construction", () => {
  test("exposes the full endpoint manifest with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const status = SDK_ENDPOINTS.find((entry) => entry.operationId === "get_status");
    expect(status).toEqual({ method: "GET", path: "/status/", operationId: "get_status" });
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toMatch(/^(GET|POST|PUT|DELETE)$/);
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("rejects a non-http protocol in baseUrl", () => {
    expect(() => new EsiClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });

  test("strips trailing slashes from baseUrl", () => {
    const client = createClient({ baseUrl: "https://esi.test/latest///" });
    expect(client.baseUrl).toBe("https://esi.test/latest");
    expect(client.buildUrl("/status/")).toBe("https://esi.test/latest/status/");
  });
});

describe("path expansion and URL building", () => {
  test("encodes path parameters and fills every placeholder", () => {
    expect(expandPath("/characters/{character_id}/", { character_id: 123 })).toBe("/characters/123/");
    expect(expandPath("/wars/{war_id}/killmails/", { war_id: "42" })).toBe("/wars/42/killmails/");
    expect(expandPath("/markets/{region_id}/orders/", { region_id: "10000002" })).toBe(
      "/markets/10000002/orders/",
    );
    expect(expandPath("/dogma/dynamic/items/{type_id}/{item_id}/", { type_id: 1, item_id: 2 })).toBe(
      "/dogma/dynamic/items/1/2/",
    );
  });

  test("throws when a path parameter is missing", () => {
    expect(() => expandPath("/characters/{character_id}/", {})).toThrow("Missing path parameter: character_id");
  });

  test("rejects path traversal segments in the template", () => {
    expect(() => expandPath("/universe/../../secret/", {})).toThrow("Path traversal segments are not allowed");
  });

  test("encodes traversal attempts supplied as parameter values", () => {
    const client = createClient({ baseUrl: BASE });
    const url = new URL(client.buildUrl("/characters/{character_id}/", { pathParams: { character_id: "../admin" } }));
    expect(url.pathname).toBe("/latest/characters/..%2Fadmin/");
  });

  test("appends query parameters and skips empty values", () => {
    const client = createClient({ baseUrl: BASE });
    const url = new URL(
      client.buildUrl("/markets/{region_id}/orders/", {
        pathParams: { region_id: 10000002 },
        query: { order_type: "all", page: 2, datasource: "tranquility", empty: "", skipped: undefined },
      }),
    );
    expect(url.pathname).toBe("/latest/markets/10000002/orders/");
    expect(url.searchParams.get("order_type")).toBe("all");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("datasource")).toBe("tranquility");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("skipped")).toBe(false);
  });
});

describe("EsiClient requests", () => {
  test("issues a GET with Authorization header and parses JSON", async () => {
    const mock = makeFetch([jsonResponse({ solar_system_id: 30002505 })]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, accessToken: "token-value" });
    const result = await client.request<{ solar_system_id: number }>("GET", "/characters/{character_id}/location/", {
      pathParams: { character_id: 90000001 },
    });

    expect(result.solar_system_id).toBe(30002505);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`${BASE}/characters/90000001/location/`);
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.body).toBeUndefined();
  });

  test("serialises a JSON body for POST operations", async () => {
    const mock = makeFetch([jsonResponse([{ character_id: 95538921, corporation_id: 109299958 }])]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const result = await client.call<Affiliation[]>("post_characters_affiliation", {
      body: [95538921],
    });

    expect(result[0]?.corporation_id).toBe(109299958);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${BASE}/characters/affiliation/`);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe("[95538921]");
  });

  test("passes comma-joined list query parameters", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch });
    await client.request("DELETE", "/characters/{character_id}/contacts/", {
      pathParams: { character_id: 1 },
      query: { contact_ids: "1,2,3" },
    });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("contact_ids")).toBe("1,2,3");
  });

  test("returns the raw Response metadata alongside the body", async () => {
    const mock = makeFetch([jsonResponse([1, 2, 3], 200, { "X-Pages": "7" })]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const { response, body } = await client.requestWithMeta<number[]>("GET", "/alliances/");
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Pages")).toBe("7");
    expect(body).toEqual([1, 2, 3]);
  });

  test("handles 204 responses with no body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const result = await client.request<undefined>("DELETE", "/characters/{character_id}/mail/{mail_id}/", {
      pathParams: { character_id: 1, mail_id: 2 },
    });
    expect(result).toBeUndefined();
  });

  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(["ok"])]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request<string[]>("GET", "/alliances/");
    expect(result).toEqual(["ok"]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ ok: true }),
    ]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request<{ ok: boolean }>("GET", "/status/");
    expect(result.ok).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws EsiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "Not found" }, 404)]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });
    const promise = client.request("GET", "/characters/{character_id}/", { pathParams: { character_id: 1 } });
    await expect(promise).rejects.toBeInstanceOf(EsiError);
    expect(mock.calls.length).toBe(1);
    try {
      await promise;
    } catch (error) {
      const esiError = error as EsiError;
      expect(esiError.name).toBe("EsiError");
      expect(esiError.status).toBe(404);
      expect(esiError.body).toEqual({ error: "Not found" });
    }
  });

  test("gives up after exhausting retries on persistent 503", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/status/")).rejects.toBeInstanceOf(EsiError);
    expect(mock.calls.length).toBe(3);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => resolve(jsonResponse({})), 500);
      });
    const client = createClient({
      baseUrl: BASE,
      fetch: slowFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.request("GET", "/status/")).rejects.toThrow("aborted");
  });

  test("resolves a dynamic access token per request", async () => {
    const mock = makeFetch([jsonResponse({}), jsonResponse({})]);
    let counter = 0;
    const client = createClient({
      baseUrl: BASE,
      fetch: mock.fetch,
      accessToken: async () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.request("GET", "/status/");
    await client.request("GET", "/status/");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.request("GET", "/status/")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("throws for an unknown operationId", async () => {
    const client = createClient({ baseUrl: BASE, fetch: makeFetch([]).fetch });
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operationId: does_not_exist");
    expect(client.endpoint("get_status")?.path).toBe("/status/");
    expect(client.endpoint("does_not_exist")).toBeUndefined();
  });

  test("returns plain text bodies untouched", async () => {
    const mock = makeFetch([new Response("plain text", { status: 200, headers: { "Content-Type": "text/plain" } })]);
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const result = await client.request<string>("GET", "/status/");
    expect(result).toBe("plain text");
  });
});

describe("MCP tool handlers", () => {
  test("MCP_TOOLS exposes a tool per operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_status")?.method).toBe("GET");
    expect(findTool("nope")).toBeUndefined();
  });

  test("strict schema accepts valid input and rejects unknown keys", () => {
    expect(ToolInputSchema.safeParse({ pathParams: { character_id: 1 }, query: { page: 2 } }).success).toBe(true);
    expect(ToolInputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(ToolInputSchema.safeParse({ query: { flag: true } }).success).toBe(true);
  });

  test("handler executes the SDK request for a GET endpoint", async () => {
    const mock = makeFetch([jsonResponse({ players: 20345 })]);
    const tools = createTools({ baseUrl: BASE, fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "get_status");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ query: { datasource: "tranquility" } });
    expect(parsed?.success).toBe(true);
    const result = await tool?.handler({ query: { datasource: "tranquility" } });
    expect(result).toEqual({ players: 20345 });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/latest/status/");
    expect(url.searchParams.get("datasource")).toBe("tranquility");
  });

  test("handler forwards path params and body for a POST endpoint", async () => {
    const mock = makeFetch([jsonResponse({ fitting_id: 2 }, 201)]);
    const tools = createTools({ baseUrl: BASE, fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "post_characters_character_id_fittings");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      pathParams: { character_id: 42 },
      body: { name: "fit", description: "", ship_type_id: 1, items: [] },
    });
    expect(result).toEqual({ fitting_id: 2 });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe(`${BASE}/characters/42/fittings/`);
    expect(mock.calls[0]?.body).toContain('"ship_type_id":1');
  });

  test("handler rejects input that fails schema validation", async () => {
    const mock = makeFetch([]);
    const tools = createTools({ baseUrl: BASE, fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "get_status");
    await expect(tool?.handler({ pathParams: { bad: true } as unknown as Record<string, string> })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("handler surfaces EsiError from the SDK", async () => {
    const mock = makeFetch([jsonResponse({ error: "Forbidden" }, 403)]);
    const tools = createTools({ baseUrl: BASE, fetch: mock.fetch });
    const tool = tools.find((entry) => entry.operationId === "get_characters_character_id");
    await expect(tool?.handler({ pathParams: { character_id: 1 } })).rejects.toBeInstanceOf(EsiError);
  });
});
