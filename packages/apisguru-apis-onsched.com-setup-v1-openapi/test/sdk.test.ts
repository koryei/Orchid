import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SPEC_PATH = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", "apisguru-apis-onsched.com-setup-v1-openapi.json");

function specEndpointKeys(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specEndpointKeys();
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(expected.length).toBeGreaterThan(100);
    expect(actual).toEqual(expected);
  });

  test("every endpoint carries a unique operation id", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLocation builds the path and returns the decoded payload", async () => {
    const payload = { id: "loc-1", name: "Main", primaryBusiness: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getLocation("loc-1");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://sandbox-api.onsched.com/setup/v1/locations/loc-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAppointments forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, data: [] }));
    const client = createClient({ fetch });
    await client.listAppointments({ locationId: "loc-9", limit: 5, status: "BK", email: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/setup/v1/appointments");
    expect(url.searchParams.get("locationId")).toBe("loc-9");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("status")).toBe("BK");
    expect(url.searchParams.has("email")).toBe(false);
  });

  test("updateLocation sends a JSON body and honours query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    await client.updateLocation("loc-1", { name: "Renamed" }, { removeRegion: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("removeRegion")).toBe("true");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Renamed" }));
  });

  test("path parameters are URL-encoded and required placeholders enforced", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getEmailTemplate("welcome template");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/setup/v1/companies/email/templates/welcome%20template");
    expect(() => client.getEmailTemplate("")).toThrow("Missing required path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "c-1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompany()).resolves.toEqual({ id: "c-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCompany()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCompany()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCompany({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/setup/v1/companies")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getCompany()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specEndpointKeys());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1", name: "Main" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_location");
    if (!tool) {
      throw new Error("get_location tool missing");
    }
    const result = await tool.handler({ path: { id: "loc-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "loc-1", name: "Main" }));
    expect(calls[0]?.url).toBe("https://sandbox-api.onsched.com/setup/v1/locations/loc-1");
  });

  test("create_company handler posts the body through the server", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "co-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_company", { body: { name: "Acme" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Acme" }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_location", { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_location", { path: { id: "loc-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
