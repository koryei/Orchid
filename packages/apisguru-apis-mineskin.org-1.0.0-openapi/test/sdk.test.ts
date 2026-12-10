import { describe, expect, test } from "bun:test";
import {
  MineSkinClient,
  MineSkinError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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

const sampleSkin = {
  id: 12345,
  idStr: "abc",
  uuid: "0f0e0d0c-0b0a-4908-8706-050403020100",
  name: "Orchid",
  model: "steve",
  variant: "classic",
  data: {
    uuid: "0f0e0d0c-0b0a-4908-8706-050403020100",
    texture: { url: "https://textures.minecraft.net/texture/abc", value: "v", signature: "s" },
  },
  views: 7,
  timestamp: 1700000000,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /generate/upload",
      "POST /generate/url",
      "POST /generate/user",
      "GET /get/delay",
      "GET /get/id/{id}",
      "GET /get/list/{page}",
      "GET /get/uuid/{uuid}",
      "GET /validate/name/{name}",
      "GET /validate/uuid/{uuid}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MineSkinClient", () => {
  test("getDelay sends the API key query parameter and required headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ delay: 10, next: 1700000000, nextRelative: 10 }));
    const client = new MineSkinClient({ fetch, apiKey: "test-key", userAgent: "ExampleApp/v1.0" });
    const info = await client.getDelay();
    expect(info.delay).toBe(10);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mineskin.org/get/delay?key=test-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("User-Agent")).toBe("ExampleApp/v1.0");
  });

  test("getSkinById and getSkinByUuid resolve typed skin info", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSkin));
    const client = new MineSkinClient({ fetch, baseUrl: "https://example.test/api/" });
    const byId = await client.getSkinById(12345);
    const byUuid = await client.getSkinByUuid("0f0e0d0c-0b0a-4908-8706-050403020100");
    expect(byId.data.texture?.url).toBe("https://textures.minecraft.net/texture/abc");
    expect(byUuid.views).toBe(7);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/get/id/12345",
      "/api/get/uuid/0f0e0d0c-0b0a-4908-8706-050403020100",
    ]);
  });

  test("listSkins decodes the paginated envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        filter: "",
        page: { amount: 10, index: 2, total: 500 },
        skins: [{ id: 1, name: "first", time: 1700000000, url: "https://api.mineskin.org/get/id/1" }],
      })
    );
    const client = createClient({ fetch });
    const list = await client.listSkins(2);
    expect(list.page.index).toBe(2);
    expect(list.skins[0]?.name).toBe("first");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/get/list/2");
  });

  test("validateName and validateUuid decode validation payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(
        url.pathname.startsWith("/validate/name")
          ? { name: "Inventivetalent", uuid: "abc", valid: true }
          : { uuid: "abc", valid: false }
      )
    );
    const client = new MineSkinClient({ fetch });
    const byName = await client.validateName("Inventivetalent");
    const byUuid = await client.validateUuid("abc");
    expect(byName.valid).toBe(true);
    expect(byUuid.valid).toBe(false);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/validate/name/Inventivetalent",
      "/validate/uuid/abc",
    ]);
  });

  test("generateFromUrl posts a JSON body with the generate options", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...sampleSkin, duplicate: false }));
    const client = new MineSkinClient({ fetch });
    const result = await client.generateFromUrl("https://example.test/skin.png", {
      name: "Orchid",
      variant: "slim",
      visibility: 1,
    });
    expect(result.duplicate).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      url: "https://example.test/skin.png",
      name: "Orchid",
      variant: "slim",
      visibility: 1,
    });
  });

  test("generateFromUser forwards the uuid and generateFromUpload sends multipart data", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSkin));
    const client = new MineSkinClient({ fetch });
    await client.generateFromUser("0f0e0d0c0b0a49088706050403020100", { name: "FromUser" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      uuid: "0f0e0d0c0b0a49088706050403020100",
      name: "FromUser",
    });
    await client.generateFromUpload(new Blob([new Uint8Array([1, 2, 3])]), { variant: "classic" });
    expect(calls[1]?.body instanceof FormData).toBe(true);
    const form = calls[1]?.body as FormData;
    expect(form.get("variant")).toBe("classic");
    expect(form.get("file") instanceof Blob).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBe(null);
  });

  test("generateFromUpload accepts a string payload as url-encoded form data", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSkin));
    const client = new MineSkinClient({ fetch });
    await client.generateFromUpload("data:image/png;base64,AAAA", { visibility: 0 });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(String(calls[0]?.body)).toBe("file=data%3Aimage%2Fpng%3Bbase64%2CAAAA&visibility=0");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new MineSkinClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.validateName("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSkinByUuid("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/get/id/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new MineSkinClient({ baseUrl: "ftp://example.test" }).buildUrl("/get/delay")
    ).toThrow("Unsupported protocol");
    const client = new MineSkinClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/get/delay").toString()).toBe("https://example.test/api/get/delay");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down", delay: 1 }, 429, { "Retry-After": "0" })
        : json({ delay: 0, next: 0, nextRelative: 0 })
    );
    const client = new MineSkinClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDelay()).resolves.toEqual({ delay: 0, next: 0, nextRelative: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces MineSkinError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: "generator down", errorCode: "GEN_FAIL" }, 503)
    );
    const client = new MineSkinClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDelay().catch((err: unknown) => err);
    expect(error instanceof MineSkinError).toBe(true);
    if (error instanceof MineSkinError) {
      expect(error.status).toBe(503);
      expect(error.errorCode).toBe("GEN_FAIL");
      expect(error.message.startsWith("generator down")).toBe(true);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "rate limited" }, 400));
    const client = new MineSkinClient({ fetch, maxRetries: 3 });
    const error = await client.getSkinById(1).catch((err: unknown) => err);
    expect(error instanceof MineSkinError).toBe(true);
    if (error instanceof MineSkinError) {
      expect(error.status).toBe(400);
      expect(error.message.startsWith("rate limited")).toBe(true);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MineSkinClient({ fetch, maxRetries: 0 });
    await expect(client.getDelay()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, aborts via the caller signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MineSkinClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getDelay({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new MineSkinClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getDelay()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_delay handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ delay: 5, next: 1, nextRelative: 4 }));
    const tools = createMcpTools(new MineSkinClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_delay");
    if (!tool) {
      throw new Error("get_delay tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"delay\":5,\"next\":1,\"nextRelative\":4}");
  });

  test("generate_from_url validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid key" }, 401));
    const server = createMcpServer(new MineSkinClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("generate_from_url", { url: "not-a-url" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("generate_from_url", {
      url: "https://example.test/skin.png",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_skin_by_uuid handler returns serialized skin info", async () => {
    const { fetch } = mockFetch(() => json(sampleSkin));
    const server = createMcpServer(new MineSkinClient({ fetch }));
    const result = await server.callTool("get_skin_by_uuid", {
      uuid: "0f0e0d0c-0b0a-4908-8706-050403020100",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("Orchid");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MineSkinClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-mineskin.org-1.0.0-openapi");
  });
});
