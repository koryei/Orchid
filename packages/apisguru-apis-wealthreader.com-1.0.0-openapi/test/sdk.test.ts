import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WealthReaderClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const statistics = { SESSION: "3463754e3540888", execution_time: 0.42 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /entities",
      "POST /entities",
      "GET /error-codes",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("WealthReaderClient", () => {
  test("getEntities decodes the institution list", async () => {
    const payload = [
      {
        code: "bancamarch",
        name: "Bancamarch",
        logo: "https://cdn.wealthreader.com/bancamarch.svg",
        bic: "BMARES2M",
        inputs: { user: { name: "Nombre de usuario", required: true } },
      },
    ];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WealthReaderClient({ fetch });
    const entities = await client.getEntities();
    expect(entities).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.wealthreader.com/entities");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postEntities form-encodes the login credentials", async () => {
    const payload = {
      success: true,
      statistics,
      payload: { accounts: [], user_information: { ID: "12345678Z", name: "LUIS GARCIA BAQUERO" } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.postEntities({
      apiKey: "key-1",
      code: "bancamarch",
      user: "MOCKDATA",
      password: "secret",
      documentType: "NIF",
      tokenize: true,
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("api_key")).toBe("key-1");
    expect(form.get("code")).toBe("bancamarch");
    expect(form.get("user")).toBe("MOCKDATA");
    expect(form.get("password")).toBe("secret");
    expect(form.get("document_type")).toBe("NIF");
    expect(form.get("tokenize")).toBe("true");
    expect(form.has("OTP")).toBe(false);
  });

  test("getErrorCodes forwards lang and honours a custom baseUrl", async () => {
    const payload = [
      {
        code: 2,
        description: "Llamada incorrecta",
        how_to_proceed: "Revisa los parámetros enviados",
        possible_reasons: "Falta un parámetro requerido",
      },
    ];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WealthReaderClient({ fetch, baseUrl: "https://proxy.example.test/api/" });
    const codes = await client.getErrorCodes({ lang: "en" });
    expect(codes).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.example.test");
    expect(url.pathname).toBe("/api/error-codes");
    expect(url.searchParams.get("lang")).toBe("en");
  });

  test("omits undefined and empty values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new WealthReaderClient({ fetch });
    await client.getErrorCodes({ lang: undefined });
    await client.postEntities({ user: "", password: "p" });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
    const form = new URLSearchParams(calls[1]?.body ?? "");
    expect([...form.keys()]).toEqual(["password"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ success: false }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new WealthReaderClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEntities()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const errorBody = {
      success: false,
      error: { code: 1000, message: "Entidad en mantenimiento" },
      statistics,
    };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new WealthReaderClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEntities().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false }, 400));
    const client = new WealthReaderClient({ fetch, maxRetries: 3 });
    await expect(client.postEntities({ user: "MOCKLOGINKO" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WealthReaderClient({ fetch, maxRetries: 0 });
    await expect(client.getEntities()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WealthReaderClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEntities({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new WealthReaderClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/entities")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new WealthReaderClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getEntities()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /entities",
      "POST /entities",
      "GET /error-codes",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_entities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "santander", name: "Santander" }]));
    const tools = createMcpTools(new WealthReaderClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_entities");
    if (!tool) {
      throw new Error("list_entities tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"code\":\"santander\",\"name\":\"Santander\"}]");
    expect(calls[0]?.method).toBe("GET");
  });

  test("fetch_entity_data validates input and forwards the login form", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true, statistics }));
    const server = createMcpServer(new WealthReaderClient({ fetch }));
    const invalid = await server.callTool("fetch_entity_data", { tokenize: "yes" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("fetch_entity_data", {
      apiKey: "key-1",
      code: "bancamarch",
      user: "MOCKOTP",
      otp: "123456",
      session: "sess-1",
    });
    expect(ok.isError).toBeUndefined();
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("user")).toBe("MOCKOTP");
    expect(form.get("OTP")).toBe("123456");
    expect(form.get("SESSION")).toBe("sess-1");
  });

  test("list_error_codes handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ success: false }, 500));
    const server = createMcpServer(new WealthReaderClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_error_codes", { lang: "es" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new WealthReaderClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
