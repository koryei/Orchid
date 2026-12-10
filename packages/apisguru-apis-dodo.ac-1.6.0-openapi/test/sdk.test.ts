import { describe, expect, test } from "bun:test";
import { ApiError, DEFAULT_BASE_URL, SDK_ENDPOINTS, createClient, type Json } from "../src/client.js";
import {
  MCP_TOOLS,
  artListInput,
  clothingListInput,
  createMcpServer,
  createTools,
  findTool,
  villagerListInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
  acceptVersion: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      apiKey: headers.get("X-API-KEY"),
      acceptVersion: headers.get("Accept-Version"),
    });
    return queue.shift() ?? jsonResponse({ title: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SAMPLE_VALUE = "Test Value";

function pathParams(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) out[name] = SAMPLE_VALUE;
  }
  return out;
}

function expectedPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, () => encodeURIComponent(SAMPLE_VALUE));
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 30 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(30);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(30);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("GET /nh/art")).toBe(true);
    expect(keys.has("GET /nh/sea/{sea_creature}")).toBe(true);
    expect(keys.has("GET /villagers")).toBe(true);
  });

  test("MCP_TOOLS covers the same operations with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolNames = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      toolNames.add(tool.name);
    }
    expect(toolNames.size).toBe(MCP_TOOLS.length);
    expect(findTool("nh_art_list")?.path).toBe("/nh/art");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("NookipediaClient", () => {
  test("uses the documented base URL and sends API key plus version headers", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "00000000-0000-0000-0000-000000000000", acceptVersion: "1.0.0" });
    await client.getArt();

    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(new URL(DEFAULT_BASE_URL).origin);
    expect(url.pathname).toBe("/nh/art");
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("00000000-0000-0000-0000-000000000000");
    expect(call?.acceptVersion).toBe("1.0.0");
  });

  test("serializes scalar query parameters and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse({}), jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });

    await client.getArt({ hasfake: "true", excludedetails: "true", thumbsize: 128 });
    const artUrl = new URL(mock.calls[0]?.url ?? "");
    expect(artUrl.origin).toBe("https://example.test");
    expect(artUrl.pathname).toBe("/nh/art");
    expect(artUrl.searchParams.get("hasfake")).toBe("true");
    expect(artUrl.searchParams.get("excludedetails")).toBe("true");
    expect(artUrl.searchParams.get("thumbsize")).toBe("128");

    await client.getArtwork("Scenic Painting", { thumbsize: 64 });
    const oneUrl = new URL(mock.calls[1]?.url ?? "");
    expect(oneUrl.pathname).toBe("/nh/art/Scenic%20Painting");
    expect(oneUrl.searchParams.get("thumbsize")).toBe("64");
  });

  test("repeats array query parameters for multi-value filters", async () => {
    const mock = makeFetch([jsonResponse([]), jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    await client.getVillagers({ game: ["NH", "PC"], species: "frog", personality: "smug" });
    const villagersUrl = new URL(mock.calls[0]?.url ?? "");
    expect(villagersUrl.pathname).toBe("/villagers");
    expect(villagersUrl.searchParams.getAll("game")).toEqual(["NH", "PC"]);
    expect(villagersUrl.searchParams.get("species")).toBe("frog");
    expect(villagersUrl.searchParams.get("personality")).toBe("smug");

    await client.getClothing({ color: ["Red", "Blue"], category: "Tops", style: ["Cute"] });
    const clothingUrl = new URL(mock.calls[1]?.url ?? "");
    expect(clothingUrl.pathname).toBe("/nh/clothing");
    expect(clothingUrl.searchParams.getAll("color")).toEqual(["Red", "Blue"]);
    expect(clothingUrl.searchParams.getAll("style")).toEqual(["Cute"]);
    expect(clothingUrl.searchParams.get("category")).toBe("Tops");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ title: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([{ name: "Bitterling" }]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = (await client.getFish()) as unknown as Json[];
    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError for a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ title: "No data was found for the given query." }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getBug("Nonexistent")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTools()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getItems()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key\r\nInjected: 1" });

    await expect(client.getPhotos()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK endpoint", async () => {
    const mock = makeFetch(MCP_TOOLS.map(() => jsonResponse([])));
    const tools = createTools(createClient({ fetch: mock.fetch }));

    for (const tool of tools) {
      const result = await tool.handler(pathParams(tool.path));
      expect(result).toBeDefined();
    }

    expect(mock.calls.length).toBe(tools.length);
    const called = mock.calls.map((call) => `GET ${new URL(call.url).pathname}`);
    expect(called).toEqual(tools.map((tool) => `GET ${expectedPath(tool.path)}`));
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const tools = createTools(createClient({ fetch: mock.fetch }));
    const artTool = tools.find((tool) => tool.name === "nh_art_get");
    expect(artTool).toBeDefined();

    await expect(artTool?.handler({})).rejects.toThrow();
    await expect(artTool?.handler({ artwork: "Scenic Painting", unknown: 1 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected by the MCP server", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const server = createMcpServer({ fetch: mock.fetch });
    expect(server.tools.length).toBe(30);

    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("strict schemas reject unknown properties and invalid enums", () => {
    expect(artListInput.safeParse({ extra: true }).success).toBe(false);
    expect(artListInput.safeParse({ hasfake: "true", thumbsize: 32 }).success).toBe(true);
    expect(artListInput.safeParse({ thumbsize: -1 }).success).toBe(false);
    expect(clothingListInput.safeParse({ color: ["Mauve"] }).success).toBe(false);
    expect(clothingListInput.safeParse({ color: ["Red"], category: "Tops" }).success).toBe(true);
    expect(villagerListInput.safeParse({ game: ["NH"] }).success).toBe(true);
    expect(villagerListInput.safeParse({ game: ["nope"] }).success).toBe(false);
    expect(villagerListInput.safeParse({ personality: "grumpy" }).success).toBe(false);
  });
});
