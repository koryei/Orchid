import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Gallery,
  type GalleryImageVersion,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const GALLERY_BODY: Gallery = {
  location: "West US",
  name: "myGalleryName",
  properties: { description: "This is the gallery description.", provisioningState: "Succeeded" },
};

const IMAGE_VERSION_BODY: GalleryImageVersion = {
  location: "West US",
  name: "1.0.0",
  properties: {
    provisioningState: "Succeeded",
    publishingProfile: { replicaCount: 1, storageAccountType: "Standard_LRS" },
    storageProfile: { osDiskImage: { hostCaching: "ReadOnly" } },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("galleriesList hits the subscription path with api-version", async () => {
    const payload = { value: [GALLERY_BODY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.galleriesList({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Compute/galleries");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("galleriesListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.galleriesListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg/x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fx/providers/Microsoft.Compute/galleries"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("galleriesGet sends the bearer token and interpolates the gallery name", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.galleriesGet({
      subscriptionId: "sub",
      resourceGroupName: "myResourceGroup",
      galleryName: "myGalleryName",
    });
    expect(result).toEqual(GALLERY_BODY);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/myResourceGroup/providers/Microsoft.Compute/galleries/myGalleryName"
    );
  });

  test("galleriesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.galleriesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" },
      { location: "West US" }
    );
    expect(result.name).toBe("myGalleryName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("galleriesUpdate issues PATCH and galleriesDelete tolerates an empty 204", async () => {
    const patch = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch: patch.fetch });
    await client.galleriesUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" },
      { tags: { env: "test" } }
    );
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const result = await new OrchidClient({ fetch: del.fetch }).galleriesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
    });
    expect(result).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("image version get forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_VERSION_BODY));
    const client = new OrchidClient({ fetch });
    const result = await client.galleryImageVersionsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
      galleryImageName: "img",
      galleryImageVersionName: "1.0.0",
      expand: "ReplicationStatus",
    });
    expect(result).toEqual(IMAGE_VERSION_BODY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("ReplicationStatus");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/galleries/g/images/img/versions/1.0.0"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.galleriesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.galleriesList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Compute/galleries")).toThrow(
      "Unsupported protocol"
    );
    const secure = new OrchidClient();
    expect(() =>
      secure.galleriesGet({ subscriptionId: "", resourceGroupName: "rg", galleryName: "g" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("CRLF");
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
      client.galleriesList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("galleries_list handler executes the SDK call", async () => {
    const payload = { value: [GALLERY_BODY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "galleries_list");
    if (!tool) {
      throw new Error("galleries_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("galleries_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("galleries_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("galleries_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("gallery_image_versions_create_or_update passes the parsed body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_VERSION_BODY, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gallery_image_versions_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
      galleryImageName: "img",
      galleryImageVersionName: "1.0.0",
      body: { location: "West US", properties: { publishingProfile: { replicaCount: 1 } } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IMAGE_VERSION_BODY));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { publishingProfile: { replicaCount: 1 } },
    });
    expect(server.listTools()).toHaveLength(26);
  });

  test("gallery_application_versions_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gallery_application_versions_delete");
    if (!tool) {
      throw new Error("gallery_application_versions_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
      galleryApplicationName: "app",
      galleryApplicationVersionName: "1.0.0",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");

    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
