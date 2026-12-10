import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ShotstackClient,
  createClient,
  type Edit,
  type FetchLike,
} from "../src/client";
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

const RENDER_ID = "2abd5c11-0f3d-4c6d-ba20-235fc9b8e8b7";
const ASSET_ID = "a4482cbf-e321-42a2-ac8b-947d26886840";

const sampleEdit: Edit = {
  timeline: {
    background: "#000000",
    tracks: [
      {
        clips: [
          {
            asset: { type: "title", text: "Hello World", style: "minimal" },
            start: 0,
            length: 4,
            effect: "slideRight",
          },
        ],
      },
    ],
  },
  output: { format: "mp4", resolution: "sd" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /assets/render/{id}",
      "DELETE /assets/{id}",
      "GET /assets/{id}",
      "POST /render",
      "GET /render/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ShotstackClient", () => {
  test("getAssetByRenderId hits the Serve API and decodes an asset array", async () => {
    const payload = { data: [{ type: "asset", attributes: { id: ASSET_ID, status: "ready" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ShotstackClient({ fetch, apiKey: "test-key" });
    const result = await client.getAssetByRenderId(RENDER_ID);
    expect(result.data?.[0]?.attributes?.status).toBe("ready");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://api.shotstack.io/serve/v1/assets/render/${RENDER_ID}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("test-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAsset targets the Serve API single asset path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { type: "asset", attributes: { id: ASSET_ID } } }));
    const client = createClient({ fetch });
    const asset = await client.getAsset(ASSET_ID);
    expect(asset.data?.attributes?.id).toBe(ASSET_ID);
    expect(calls[0]?.url).toBe(`https://api.shotstack.io/serve/v1/assets/${ASSET_ID}`);
  });

  test("deleteAsset issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ShotstackClient({ fetch });
    await expect(client.deleteAsset(ASSET_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://api.shotstack.io/serve/v1/assets/${ASSET_ID}`);
  });

  test("postRender sends the edit as JSON to the Edit API", async () => {
    const queued = { success: true, message: "Created", response: { id: RENDER_ID, message: "Render Successfully Queued" } };
    const { fetch, calls } = mockFetch(() => json(queued, 201));
    const client = new ShotstackClient({ fetch });
    const result = await client.postRender(sampleEdit);
    expect(result.response.id).toBe(RENDER_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.shotstack.io/v1/render");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleEdit);
  });

  test("getRender polls render status on the Edit API", async () => {
    const payload = {
      success: true,
      message: "OK",
      response: {
        status: "done",
        id: RENDER_ID,
        owner: "5ca6hu7s9k",
        data: sampleEdit,
        created: "2020-10-30T09:42:29.446Z",
        updated: "2020-10-30T09:42:39.168Z",
        url: "https://cdn.shotstack.io/au/v1/5ca6hu7s9k/output.mp4",
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ShotstackClient({ fetch });
    const render = await client.getRender(RENDER_ID);
    expect(render.response.status).toBe("done");
    expect(calls[0]?.url).toBe(`https://api.shotstack.io/v1/render/${RENDER_ID}`);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ShotstackClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getRender("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getAsset("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/render/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and honours custom base URLs", () => {
    expect(() => new ShotstackClient({ baseUrl: "ftp://example.test" }).buildUrl("/render")).toThrow(
      "Unsupported protocol"
    );
    const client = new ShotstackClient({
      baseUrl: "https://example.test/v1",
      serveUrl: "https://example.test/serve/v1/",
    });
    expect(client.buildUrl("/render").toString()).toBe("https://example.test/v1/render");
    expect(client.buildUrl("/assets/{id}", { id: ASSET_ID }).toString()).toBe(
      `https://example.test/serve/v1/assets/${ASSET_ID}`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new ShotstackClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAssetByRenderId(RENDER_ID)).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ShotstackClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRender(RENDER_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorised" }, 401));
    const client = new ShotstackClient({ fetch, maxRetries: 3 });
    await expect(client.postRender(sampleEdit)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ShotstackClient({ fetch, maxRetries: 0 });
    await expect(client.getRender(RENDER_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ShotstackClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getRender(RENDER_ID)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ShotstackClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRender(RENDER_ID, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("get_asset handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { type: "asset", attributes: { id: ASSET_ID } } }));
    const tools = createMcpTools(new ShotstackClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_asset");
    if (!tool) {
      throw new Error("get_asset tool missing");
    }
    const result = await tool.handler({ id: ASSET_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data.attributes.id).toBe(ASSET_ID);
  });

  test("delete_asset reports the empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new ShotstackClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_asset");
    if (!tool) {
      throw new Error("delete_asset tool missing");
    }
    const result = await tool.handler({ id: ASSET_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("post_render validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ShotstackClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("post_render", { timeline: { tracks: [] } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_render", { id: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("post_render", sampleEdit);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ShotstackClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-shotstack.io-v1-openapi");
  });
});
