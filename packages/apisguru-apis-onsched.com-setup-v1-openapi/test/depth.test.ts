import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

function mockFetch(responder: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("depth: endpoint table", () => {
  test("every path starts with the /setup/v1 prefix and has balanced placeholders", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/setup/v1/")).toBe(true);
      const opens = [...endpoint.path].filter((ch) => ch === "{").length;
      const closes = [...endpoint.path].filter((ch) => ch === "}").length;
      expect(opens).toBe(closes);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("operation ids are unique and derived from the verb and path", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.length > 0)).toBe(true);
    const createCompany = SDK_ENDPOINTS.find(
      (endpoint) => endpoint.method === "POST" && endpoint.path === "/setup/v1/companies"
    );
    const getCompany = SDK_ENDPOINTS.find(
      (endpoint) => endpoint.method === "GET" && endpoint.path === "/setup/v1/companies"
    );
    expect(createCompany?.operationId).toBe("createCompany");
    expect(getCompany?.operationId).toBe("getCompany");
  });
});

describe("depth: request building", () => {
  test("multi-placeholder paths are filled in order", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.call("GET", "/setup/v1/companies/regions/{id}", { path: { id: "r 1" } });
    expect(calls[0]?.url).toBe("https://sandbox-api.onsched.com/setup/v1/companies/regions/r%201");
  });

  test("a GET operation never sends a body even when one is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.call("GET", "/setup/v1/companies", { body: { ignored: true } });
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a DELETE with a body serialises it as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ deleted: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.call("DELETE", "/setup/v1/locations/{id}", { path: { id: "l-1" }, body: { force: true } });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBe(JSON.stringify({ force: true }));
  });

  test("custom headers and the bearer token are both sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok", headers: { "X-Org": "acme" } });
    await client.call("GET", "/setup/v1/companies");
    expect(calls[0]?.headers.get("X-Org")).toBe("acme");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("no Authorization header is sent without a token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/setup/v1/companies");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("empty and null query values are dropped, zero and false are kept", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listAppointments({ a: "", b: null, c: undefined, d: 0, e: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("a")).toBe(false);
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    expect(url.searchParams.get("d")).toBe("0");
    expect(url.searchParams.get("e")).toBe("false");
  });

  test("blocked hosts are refused before any fetch happens", () => {
    const client = new OrchidClient({ baseUrl: "http://169.254.169.254" });
    expect(() => client.buildUrl("/setup/v1/companies")).toThrow("Blocked host");
  });
});

describe("depth: MCP schemas", () => {
  test("path fields are required and unknown top-level keys are refused", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "update_location");
    if (!tool) {
      throw new Error("update_location tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { id: "l-1" }, extra: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { id: "l-1" } }).success).toBe(true);
  });

  test("query keys that would pollute the prototype are rejected", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "get_company");
    if (!tool) {
      throw new Error("get_company tool missing");
    }
    const polluted = JSON.parse('{"query":{"__proto__":"x"}}') as unknown;
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { limit: 5 } }).success).toBe(true);
  });

  test("oversized query values are rejected by the schema", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "get_company");
    if (!tool) {
      throw new Error("get_company tool missing");
    }
    expect(tool.inputSchema.safeParse({ query: { q: "a".repeat(5_000) } }).success).toBe(false);
  });

  test("the handler forwards path, query and body together", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "l-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "update_location");
    if (!tool) {
      throw new Error("update_location tool missing");
    }
    const result = await tool.handler({ path: { id: "l-1" }, query: { removeRegion: true }, body: { name: "N" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("removeRegion")).toBe("true");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "N" }));
  });

  test("a null JSON response becomes an empty text block", async () => {
    const { fetch } = mockFetch(() => json(null));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_company");
    if (!tool) {
      throw new Error("get_company tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });
});
