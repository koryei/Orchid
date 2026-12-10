import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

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
      body: typeof init?.body === "string" ? init.body : null,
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

const REX = { id: 1, name: "Rex", tag: "dog" };
const MIA = { id: 2, name: "Mia", tag: "cat" };
const PETS = [REX, MIA];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /pets",
      "POST /pets",
      "GET /pets/{petId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPets decodes a JSON array and hits /pets", async () => {
    const { fetch, calls } = mockFetch(() => json(PETS));
    const client = new OrchidClient({ fetch });
    const pets = await client.listPets();
    expect(pets).toEqual(PETS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vtex.local/pets");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPets forwards the limit query parameter and reads x-next", async () => {
    const { fetch, calls } = mockFetch(() => json(PETS, 200, { "x-next": "/pets?page=2" }));
    const client = createClient({ fetch });
    const page = await client.listPetsPage({ limit: 2 });
    expect(page.pets).toEqual(PETS);
    expect(page.next).toBe("/pets?page=2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pets");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("createPets posts a JSON body and sends VTEX auth headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const result = await client.createPets({ id: 3, name: "Nemo" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: 3, name: "Nemo" });
  });

  test("showPetById encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([REX]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const pets = await client.showPetById("pet 1/2");
    expect(pets).toEqual([REX]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/pets/pet%201%2F2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PETS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPets()).resolves.toEqual(PETS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.showPetById("1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPets()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPets({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/pets")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(PETS));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" }, maxRetries: 0 });
    await expect(injected.listPets()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /pets", "POST /pets", "GET /pets/{petId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_pets handler executes the SDK call with a validated limit", async () => {
    const { fetch, calls } = mockFetch(() => json(PETS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_pets");
    if (!tool) {
      throw new Error("list_pets tool missing");
    }
    const result = await tool.handler({ limit: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PETS));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("2");
  });

  test("create_pets handler posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9, name: "Zoe" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_pets", { id: 9, name: "Zoe", tag: "dog" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: 9, name: "Zoe" }));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: 9, name: "Zoe", tag: "dog" });
  });

  test("show_pet_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("show_pet_by_id", { petId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("show_pet_by_id", { petId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
