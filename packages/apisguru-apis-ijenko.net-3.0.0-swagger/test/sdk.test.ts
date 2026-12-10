import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UserMe,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const ME: UserMe = {
  id: "RGV2aWNlMDAwMDAwMDAwMZ",
  email: "admin@example.com",
  name: "Admin",
  locale: "fr-FR",
};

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(67);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /auth/login");
    expect(keys).toContain("GET /places/{placeId}/electricity/flows");
    expect(keys).toContain("PUT /functionalities/{functionalityId}/attributes/{attributeName}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("login posts a JSON body and decodes the token pair", async () => {
    const tokens = {
      accessToken: "access",
      refreshToken: "refresh",
      accessTokenExpires: "2030-01-01T00:00:00Z",
      refreshTokenExpires: "2030-01-02T00:00:00Z",
    };
    const { fetch, calls } = mockFetch(() => json(tokens));
    const client = new OrchidClient({ fetch });
    const result = await client.login({ login: "admin", password: "secret", appId: "my-app" });
    expect(result).toEqual(tokens);
    expect(calls[0]?.url).toBe("https://ioe2api.ijenko.net/auth/login");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      login: "admin",
      password: "secret",
      appId: "my-app",
    });
  });

  test("places sends the access token header and expands embed-metadata as a CSV query", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "p1", name: "Home" }]));
    const client = createClient({ fetch, accessToken: "tok-123" });
    const places = await client.places({ embedMetadata: ["color", "floor"] });
    expect(places).toEqual([{ id: "p1", name: "Home" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/places");
    expect(url.searchParams.get("embed-metadata")).toBe("color,floor");
    expect(calls[0]?.headers.get("Access-Token")).toBe("tok-123");
  });

  test("tokenInQuery moves the token into the token query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, accessToken: "tok-query", tokenInQuery: true });
    await client.accountTokens();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/account/tokens");
    expect(url.searchParams.get("token")).toBe("tok-query");
    expect(calls[0]?.headers.get("Access-Token")).toBeNull();
  });

  test("path parameters are interpolated and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: 0, when: "2014-02-17T12:31:00Z" }));
    const client = new OrchidClient({ fetch });
    const value = await client.attributeValue("func id/1", "Counter Value");
    expect(value).toEqual({ value: 0, when: "2014-02-17T12:31:00Z" });
    expect(calls[0]?.url).toBe(
      "https://ioe2api.ijenko.net/functionalities/func%20id%2F1/attributes/Counter%20Value"
    );
  });

  test("missing path parameters are rejected before any request", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/devices/{deviceId}")).toThrow("Missing path parameter: deviceId");
  });

  test("array query parameters are serialized as comma separated values", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 200000 }));
    const client = new OrchidClient({ fetch });
    await client.electricityFlows("place-1", { flows: ["elec_local", "elec_total_usage"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/places/place-1/electricity/flows");
    expect(url.searchParams.get("flows")).toBe("elec_local,elec_total_usage");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ME)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.me()).resolves.toEqual(ME);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runProgram("prog-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 403, message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deviceTags("dev-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.revoke()).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.me()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.me({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/me")
    ).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(67);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("place_devices handler runs the SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "d1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "place_devices");
    if (!tool) {
      throw new Error("place_devices tool missing");
    }
    const result = await tool.handler({
      path: { placeId: "place-1" },
      query: { devices: "mint", embedMetadata: ["color"] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"d1\"}]");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/places/place-1/devices");
    expect(url.searchParams.get("devices")).toBe("mint");
    expect(url.searchParams.get("embed-metadata")).toBe("color");
  });

  test("functionality_set forwards the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("functionality_set", {
      path: { functionalityId: "func-1", attributeName: "Counter" },
      body: 42,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("42");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("places_get", { path: { placeId: "" } });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("places_get", { path: { placeId: "place-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(67);
    expect(server.name).toBe("apisguru-apis-ijenko.net-3.0.0-swagger");
  });
});
