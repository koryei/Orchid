import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SUNG_FOR_CATEGORIES,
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

const SAMPLE_VERSES = [
  { god: "Agni", poet: "Vishvamitra", meter: "Gayatri", mandal: 1, sukta: 1 },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /resources"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("enumerates all twelve sung-for categories", () => {
    expect([...SUNG_FOR_CATEGORIES]).toEqual([
      "abstract",
      "animal",
      "demon male",
      "divine female",
      "divine human",
      "divine male",
      "human couple",
      "human female",
      "human male",
      "human unborn",
      "object",
      "plant",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getResources decodes a JSON array of verses", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VERSES));
    const client = new OrchidClient({ fetch });
    const verses = await client.getResources({ sungforcategory: "divine male" });
    expect(verses).toEqual(SAMPLE_VERSES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api-rv.herokuapp.com/rv/v1/resources?sungforcategory=divine+male"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getResources honours a custom baseUrl and encodes the category", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: SAMPLE_VERSES }));
    const client = createClient({ fetch, baseUrl: "https://example.test/rv/" });
    const result = await client.getResources({ sungforcategory: "human couple" });
    expect(result).toEqual({ data: SAMPLE_VERSES });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/rv/resources");
    expect(url.searchParams.get("sungforcategory")).toBe("human couple");
  });

  test("getResources rejects categories outside the specification enum", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VERSES));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getResources({ sungforcategory: "unknown" as unknown as "plant" })
    ).rejects.toThrow("Invalid sungforcategory: unknown");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_VERSES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getResources({ sungforcategory: "plant" })).resolves.toEqual(SAMPLE_VERSES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getResources({ sungforcategory: "object" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "No verses found." }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getResources({ sungforcategory: "abstract" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getResources({ sungforcategory: "animal" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getResources({ sungforcategory: "demon male" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/resources")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_VERSES));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getResources({ sungforcategory: "plant" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /resources"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_rig_veda_resources handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_VERSES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_rig_veda_resources");
    if (!tool) {
      throw new Error("get_rig_veda_resources tool missing");
    }
    const result = await tool.handler({ sungforcategory: "divine female" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE_VERSES));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sungforcategory")).toBe("divine female");
  });

  test("handler validates the category enum", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_VERSES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_rig_veda_resources", { sungforcategory: "dragon" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_rig_veda_resources", {});
    expect(missing.isError).toBe(true);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_rig_veda_resources", { sungforcategory: "plant" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
