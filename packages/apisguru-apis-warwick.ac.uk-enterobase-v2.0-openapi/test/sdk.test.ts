import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EnterobaseClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface Captured {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  handler: (call: Captured) => Response | Promise<Response>
): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    const call: Captured = { url, method: init?.method ?? "GET", headers, body };
    calls.push(call);
    return handler(call);
  };
  return { fetch: fetchFn, calls };
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

async function captureError(action: () => Promise<unknown>): Promise<Error> {
  try {
    await action();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to reject");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/v2.0");
    expect(keys).toContain("POST /api/v2.0/lookup/{barcode}");
    expect(keys).toContain("PUT /api/v2.0/{database}/strains/{barcode}");
    expect(keys).toContain("GET /api/v2.0/{database}/{scheme}/sts");
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });
});

describe("EnterobaseClient", () => {
  test("getInfo sends a GET to the API root with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "senterica" }));
    const client = new EnterobaseClient({ fetch, baseUrl: "https://enterobase.warwick.ac.uk" });
    const info = await client.getInfo({ name: "senterica", prefix: "SAL" });
    expect(info).toEqual({ name: "senterica" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/api/v2.0");
    expect(calls[0]?.url.searchParams.get("prefix")).toBe("SAL");
  });

  test("login sends basic auth credentials and reads the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "abc" }));
    const client = new EnterobaseClient({
      fetch,
      credentials: { username: "user", password: "secret" },
    });
    const result = await client.login({ username: "user", password: "secret" });
    expect(result).toEqual({ token: "abc" });
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/login");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
  });

  test("lookup GET and POST target the barcode path", async () => {
    const { fetch, calls } = mockFetch(() => json({ barcode: "SAL_AA0001AA_ST" }));
    const client = new EnterobaseClient({ fetch, token: "tok" });
    await client.getLookup("SAL_AA0001AA_ST");
    await client.postLookup("SAL_AA0001AA_ST", { barcode: "SAL_AA0001AA_ST" });
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/lookup/SAL_AA0001AA_ST");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe(JSON.stringify({ barcode: "SAL_AA0001AA_ST" }));
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("tok:")}`);
  });

  test("listStrains explodes array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new EnterobaseClient({ fetch });
    await client.listStrains("senterica", {
      barcode: ["SAL_AA0001AA", "SAL_AA0002AA"],
      limit: 5,
      sortorder: "desc",
      only_fields: ["barcode", "strain_name"],
    });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/api/v2.0/senterica/strains");
    expect(url?.searchParams.getAll("barcode")).toEqual(["SAL_AA0001AA", "SAL_AA0002AA"]);
    expect(url?.searchParams.get("limit")).toBe("5");
    expect(url?.searchParams.get("sortorder")).toBe("desc");
    expect(url?.searchParams.getAll("only_fields")).toEqual(["barcode", "strain_name"]);
  });

  test("createStrain serialises the JSON body and uses POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new EnterobaseClient({ fetch });
    await client.createStrain("ecoli", "ESC_AA0001AA", { strain_name: "K-12", version: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/ecoli/strains/ESC_AA0001AA");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ strain_name: "K-12", version: 1 });
  });

  test("listAlleles requires a locus and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json([{ allele_id: "1" }]));
    const client = new EnterobaseClient({ fetch });
    const error = await captureError(() => client.listAlleles("senterica", "MLST", { locus: "  " }));
    expect(error.message).toContain("locus is required");
    await client.listAlleles("senterica", "MLST", { locus: "thrA", limit: 2 });
    expect(calls.length).toBe(1);
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/senterica/MLST/alleles");
    expect(calls[0]?.url.searchParams.get("locus")).toBe("thrA");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ error: "slow down" }, 429, { "Retry-After": "0" });
      }
      return json({ ok: true });
    });
    const client = new EnterobaseClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listTraces("yersinia", { limit: 1 });
    expect(result).toEqual({ ok: true });
    expect(calls.length).toBe(2);
  });

  test("throws ApiError on non-retryable status", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new EnterobaseClient({ fetch });
    const error = await captureError(() => client.listSchemes("senterica"));
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
  });

  test("rejects path traversal in path parameters", () => {
    const client = new EnterobaseClient();
    expect(() => client.buildUrl("/api/v2.0/{database}/strains", { database: "../etc" })).toThrow(
      "Unsafe path parameter"
    );
    const built = client
      .buildUrl("/api/v2.0/{database}/strains", { database: "senterica" })
      .toString();
    expect(built).toBe("https://enterobase.warwick.ac.uk/api/v2.0/senterica/strains");
  });
});

describe("MCP server", () => {
  test("exposes strict Zod schemas and executable handlers for every endpoint", () => {
    for (const tool of MCP_TOOLS) {
      const spec = SDK_ENDPOINTS.find(
        (endpoint) => endpoint.method === tool.method && endpoint.path === tool.path
      );
      expect(spec).toBeDefined();
      expect(tool.operationId).toBe(spec?.operationId ?? tool.operationId);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: 1 }).success).toBe(false);
    }
  });

  test("callTool routes to the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ strains: [] }));
    const server = createMcpServer(new EnterobaseClient({ fetch }));
    const result = await server.callTool("list_strains", { database: "senterica" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ strains: [] }));
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/senterica/strains");
  });

  test("callTool returns an error result for invalid input and unknown tools", async () => {
    const server = createMcpServer(new EnterobaseClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("get_strain", { database: "senterica" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("mutation tools send the JSON body to the barcode path", async () => {
    const { fetch, calls } = mockFetch(() => json({ updated: true }));
    const server = createMcpServer(new EnterobaseClient({ fetch }));
    const result = await server.callTool("update_trace", {
      database: "senterica",
      barcode: "SAL_AA0001AA_TR",
      body: { limit: 10 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe("/api/v2.0/senterica/traces/SAL_AA0001AA_TR");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ limit: 10 });
  });
});
