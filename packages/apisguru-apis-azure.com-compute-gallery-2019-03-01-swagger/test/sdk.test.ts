import { describe, expect, test } from "bun:test";
import {
  HttpError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Gallery,
  type GalleryList,
} from "../src/client";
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

const SUB = "sub-123";
const RG = "myResourceGroup";
const GALLERY_NAME = "myGalleryName";

const GALLERY: Gallery = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries/${GALLERY_NAME}`,
  location: "West US",
  name: GALLERY_NAME,
  properties: {
    description: "This is the gallery description.",
    identifier: { uniqueName: `${SUB}-MYGALLERYNAME` },
    provisioningState: "Succeeded",
  },
};

const GALLERY_LIST: GalleryList = { value: [GALLERY] };

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries"
    );
  });

  test("operation ids are unique and match the OpenAPI names", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Galleries_List");
    expect(ids).toContain("GalleryApplicationVersions_CreateOrUpdate");
    expect(ids).toContain("GalleryImageVersions_ListByGalleryImage");
  });
});

describe("OrchidClient", () => {
  test("galleriesList builds the subscription path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.galleriesList({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result).toEqual(GALLERY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/galleries`);
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("galleriesGet addresses the gallery scope and forwards api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY));
    const client = createClient({ fetch });
    const result = await client.galleriesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      apiVersion: "2019-03-01-preview",
    });
    expect(result).toEqual(GALLERY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries/${GALLERY_NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
  });

  test("galleriesCreateOrUpdate sends the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.galleriesCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, galleryName: GALLERY_NAME },
      GALLERY
    );
    expect(result).toEqual(GALLERY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GALLERY);
  });

  test("galleriesDelete resolves for a 204 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.galleriesDelete({ subscriptionId: SUB, resourceGroupName: RG, galleryName: GALLERY_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("galleryImageVersionsGet forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US", name: "1.0.0" }));
    const client = new OrchidClient({ fetch });
    await client.galleryImageVersionsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      galleryImageName: "myGalleryImageName",
      galleryImageVersionName: "1.0.0",
      expand: "ReplicationStatus",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries/${GALLERY_NAME}/images/myGalleryImageName/versions/1.0.0`
    );
    expect(url.searchParams.get("$expand")).toBe("ReplicationStatus");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.galleriesList({ subscriptionId: SUB, resourceGroupName: RG });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GALLERY_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.galleriesList({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual(GALLERY_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces HttpError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .galleriesList({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof HttpError).toBe(true);
    if (error instanceof HttpError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 401 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .galleriesList({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof HttpError).toBe(true);
    if (error instanceof HttpError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ message: "unauthorized" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.galleriesList({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and path traversal segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      safe.galleriesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        galleryName: "../../etc/passwd",
      })
    ).rejects.toThrow("Invalid path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.galleriesList({
        subscriptionId: SUB,
        resourceGroupName: RG,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("galleries_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "galleries_get");
    if (!tool) {
      throw new Error("galleries_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      apiVersion: "2019-03-01",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GALLERY));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
  });

  test("galleries_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("galleries_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      body: { location: "West US", properties: { description: "created" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { description: "created" },
    });
  });

  test("handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("galleries_list", { subscriptionId: 42 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("galleries_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(GALLERY_LIST)).fetch })
    );
    const ok = await server.callTool("galleries_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GALLERY_LIST));
    expect(server.listTools()).toHaveLength(21);
    expect(server.listTools().map((entry) => entry.name)).toContain("gallery_images_list_by_gallery");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
