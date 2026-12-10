import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /auxiliar/estados",
      "GET /auxiliar/municipios",
      "GET /auxiliar/paises",
      "GET /auxiliar/satelites",
      "GET /focos/",
      "GET /focos/count",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPaises hits /auxiliar/paises and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 33, nome: "Brasil" }]));
    const client = new OrchidClient({ fetch });
    const paises = await client.getPaises();
    expect(paises).toEqual([{ id: 33, nome: "Brasil" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://queimadas.dgi.inpe.br/api/auxiliar/paises");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSatelites targets the satelites auxiliary route", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, nome: "AQUA" }]));
    const client = createClient({ fetch });
    await client.getSatelites();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/auxiliar/satelites");
  });

  test("getEstados serialises the array pais_id filter as a CSV query param", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 12, nome: "Acre" }]));
    const client = new OrchidClient({ fetch });
    await client.getEstados({ pais_id: [33, 76] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/auxiliar/estados");
    expect(url.searchParams.get("pais_id")).toBe("33,76");
  });

  test("getMunicipios sends required pais_id and optional estado_id", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1200013, nome: "Acrelândia" }]));
    const client = new OrchidClient({ fetch });
    await client.getMunicipios({ pais_id: 33, estado_id: [12] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/auxiliar/municipios");
    expect(url.searchParams.get("pais_id")).toBe("33");
    expect(url.searchParams.get("estado_id")).toBe("12");
  });

  test("getFocos forwards filters and the X-Fields mask header", async () => {
    const focos = [{ satelite: "AQUA", latitude: -1.5, longitude: -52.3 }];
    const { fetch, calls } = mockFetch(() => json(focos));
    const client = new OrchidClient({ fetch });
    const result = await client.getFocos({
      pais_id: 33,
      estado_id: 12,
      municipio_id: 1200013,
      satelite: ["AQUA", "TERRA"],
      fields: "satelite,latitude",
    });
    expect(result).toEqual(focos);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/focos/");
    expect(url.searchParams.get("pais_id")).toBe("33");
    expect(url.searchParams.get("estado_id")).toBe("12");
    expect(url.searchParams.get("municipio_id")).toBe("1200013");
    expect(url.searchParams.get("satelite")).toBe("AQUA,TERRA");
    expect(calls[0]?.headers.get("X-Fields")).toBe("satelite,latitude");
  });

  test("getFocosCount returns the numeric count with a single satellite string", async () => {
    const { fetch, calls } = mockFetch(() => json(1234));
    const client = new OrchidClient({ fetch });
    const count = await client.getFocosCount({ satelite: "AQUA" });
    expect(count).toBe(1234);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/focos/count");
    expect(url.searchParams.get("satelite")).toBe("AQUA");
    expect(url.searchParams.has("pais_id")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSatelites()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPaises().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Erro de validação" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMunicipios({ pais_id: 33 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPaises()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPaises({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/auxiliar/paises")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(client.getPaises()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("blocks path traversal escaping the base path", () => {
    const client = new OrchidClient({ baseUrl: "https://queimadas.dgi.inpe.br/api" });
    expect(() => client.buildUrl("/../admin")).toThrow("path traversal");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /auxiliar/estados",
      "GET /auxiliar/municipios",
      "GET /auxiliar/paises",
      "GET /auxiliar/satelites",
      "GET /focos/",
      "GET /focos/count",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_satelites handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1, nome: "AQUA" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_satelites");
    if (!tool) {
      throw new Error("get_satelites tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"nome\":\"AQUA\"}]");
  });

  test("get_municipios requires pais_id and surfaces HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Erro de validação" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_municipios", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_municipios", { pais_id: 33 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_focos forwards filters to the client", async () => {
    const { fetch, calls } = mockFetch(() => json([{ satelite: "AQUA" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_focos", { satelite: "AQUA", fields: "satelite" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/focos/");
    expect(url.searchParams.get("satelite")).toBe("AQUA");
    expect(calls[0]?.headers.get("X-Fields")).toBe("satelite");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
