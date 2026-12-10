import { describe, expect, test } from "bun:test";
import { ApiError, HeadlessCmsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  GetAllContentTypesInput,
  GetCmsPageInput,
  GetPagesByContentTypeInput,
  MCP_TOOLS,
  createGetAllContentTypesTool,
  createGetCmsPageTool,
  createGetPagesByContentTypeTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CONTENT_TYPES = {
  contentTypes: [
    { id: "home", name: "Home Page", configurationSchemaSets: [] },
    {
      id: "plp",
      name: "PLP",
      configurationSchemaSets: [{ name: "Parameters", configurations: [{ name: "Collection" }] }],
    },
  ],
};

const PAGES = {
  data: [
    {
      id: "d05d3db8-62b2-4f0b-9b70-d6d25ff29b6e",
      name: "Electronics",
      type: "plp",
      status: "published",
      versionId: "ed51d1cd-e020-4f16-b48b-ca83e720472d",
      versionStatus: "published",
      parameters: { collection: { brandId: "123" } },
      sections: [{ id: "1632244409269", name: "RichText", data: { content: "{}" } }],
    },
  ],
  hasNextPage: false,
  totalItems: 1,
};

const PAGE = {
  id: "ad2fd81d-a53c-4281-8d01-a4fc2f274db3",
  name: "Home",
  type: "home",
  status: "published",
  versionId: "e3867e2c-7082-4fe6-83ed-c473242b6970",
  versionStatus: "publishing",
  sections: [{ id: "1651804180614", name: "Alert", data: { text: "alert text" } }],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /_v/cms/api/{builderId}/",
      "GET /_v/cms/api/{builderId}/{content-type}",
      "GET /_v/cms/api/{builderId}/{content-type}/{document-id}/",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoints with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
    }
    expect(findTool("get_cms_page")?.path).toBe("/_v/cms/api/{builderId}/{content-type}/{document-id}/");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("HeadlessCmsClient", () => {
  test("getAllContentTypes requests the builder root path", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_TYPES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAllContentTypes("faststore");

    expect(result.contentTypes?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/_v/cms/api/faststore/");
  });

  test("getPagesByContentType sends version, release and filter query params", async () => {
    const mock = makeFetch([jsonResponse(PAGES)]);
    const client = new HeadlessCmsClient({ fetch: mock.fetch, baseUrl: "https://acme.myvtex.com" });
    const result = await client.getPagesByContentType({
      builderId: "faststore",
      contentType: "plp",
      versionId: "e7263fc8-bc68-4052-9e25-dd5a2572d3bb",
      releaseId: "6196c277c6dce15f9709a2a7",
      filters: { status: "published", "parameters.collection.sort": "\"\"" },
    });

    expect(result.totalItems).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/_v/cms/api/faststore/plp");
    expect(url.searchParams.get("versionId")).toBe("e7263fc8-bc68-4052-9e25-dd5a2572d3bb");
    expect(url.searchParams.get("releaseId")).toBe("6196c277c6dce15f9709a2a7");
    expect(url.searchParams.get("filters[status]")).toBe("published");
    expect(url.searchParams.get("filters[parameters.collection.sort]")).toBe("\"\"");
  });

  test("getCmsPage requests a single document and parses sections", async () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.getCmsPage({
      builderId: "faststore",
      contentType: "home",
      documentId: "ad2fd81d-a53c-4281-8d01-a4fc2f274db3",
    });

    expect(page.name).toBe("Home");
    expect(page.sections?.[0]?.name).toBe("Alert");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/_v/cms/api/faststore/home/ad2fd81d-a53c-4281-8d01-a4fc2f274db3/");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CONTENT_TYPES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAllContentTypes("faststore");

    expect(result.contentTypes?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.getCmsPage({ builderId: "b", contentType: "c", documentId: "d" });

    expect(page.id).toBe(PAGE.id);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAllContentTypes("faststore")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAllContentTypes("faststore")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal in path segments", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_TYPES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAllContentTypes("../admin")).rejects.toThrow("Invalid path segment");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_TYPES)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Token": "value\r\nInjected: 1" },
    });

    await expect(client.getAllContentTypes("faststore")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("get_all_content_types handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_TYPES)]);
    const tool = createGetAllContentTypesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ builderId: "faststore" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentTypes?.[0]?.id).toBe("home");
    expect(mock.calls.length).toBe(1);
  });

  test("get_pages_by_content_type handler forwards filters", async () => {
    const mock = makeFetch([jsonResponse(PAGES)]);
    const tool = createGetPagesByContentTypeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      builderId: "faststore",
      contentType: "plp",
      filters: { status: "published" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.hasNextPage).toBe(false);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("filters[status]")).toBe("published");
  });

  test("get_cms_page handler returns the page document", async () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const tool = createGetCmsPageTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      builderId: "faststore",
      contentType: "home",
      documentId: "ad2fd81d",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.type).toBe("home");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty identifiers and unknown properties", () => {
    expect(GetAllContentTypesInput.safeParse({ builderId: "" }).success).toBe(false);
    expect(GetAllContentTypesInput.safeParse({ builderId: "b", extra: true }).success).toBe(false);
    expect(GetPagesByContentTypeInput.safeParse({ builderId: "b" }).success).toBe(false);
    expect(
      GetCmsPageInput.safeParse({ builderId: "b", contentType: "c", documentId: "d" }).success
    ).toBe(true);
    expect(GetCmsPageInput.safeParse({ builderId: "b", contentType: "c" }).success).toBe(false);
  });
});
