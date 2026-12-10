import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Gallery,
  type GalleryImage,
  type GalleryImageVersion,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
const IMAGE_NAME = "myGalleryImageName";
const VERSION_NAME = "1.0.0";

const galleryValue: Gallery = {
  location: "West US",
  name: GALLERY_NAME,
  properties: { description: "This is the gallery description.", provisioningState: "Succeeded" },
};
const imageValue: GalleryImage = {
  location: "West US",
  name: IMAGE_NAME,
  properties: {
    identifier: { offer: "myOfferName", publisher: "myPublisherName", sku: "mySkuName" },
    osState: "Generalized",
    osType: "Windows",
    provisioningState: "Succeeded",
  },
};
const versionValue: GalleryImageVersion = {
  location: "West US",
  name: VERSION_NAME,
  properties: {
    provisioningState: "Succeeded",
    publishingProfile: {
      source: { managedImage: { id: "/subscriptions/sub-123/resourceGroups/rg/providers/Microsoft.Compute/images/img" } },
      targetRegions: [{ name: "West US", regionalReplicaCount: 1 }],
      replicaCount: 1,
    },
    storageProfile: {
      osDiskImage: { hostCaching: "ReadOnly", sizeInGB: 10 },
      dataDiskImages: [{ hostCaching: "None", lun: 1, sizeInGB: 10 }],
    },
  },
};

const GALLERY_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries/${GALLERY_NAME}`;
const IMAGE_PATH = `${GALLERY_PATH}/images/${IMAGE_NAME}`;
const VERSION_PATH = `${IMAGE_PATH}/versions/${VERSION_NAME}`;

const GALLERY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}";
const IMAGE_TEMPLATE = `${GALLERY_TEMPLATE}/images/{galleryImageName}`;
const VERSION_TEMPLATE = `${IMAGE_TEMPLATE}/versions/{galleryImageVersionName}`;

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries",
      `DELETE ${GALLERY_TEMPLATE}`,
      `GET ${GALLERY_TEMPLATE}`,
      `PUT ${GALLERY_TEMPLATE}`,
      `GET ${GALLERY_TEMPLATE}/images`,
      `DELETE ${IMAGE_TEMPLATE}`,
      `GET ${IMAGE_TEMPLATE}`,
      `PUT ${IMAGE_TEMPLATE}`,
      `GET ${IMAGE_TEMPLATE}/versions`,
      `DELETE ${VERSION_TEMPLATE}`,
      `GET ${VERSION_TEMPLATE}`,
      `PUT ${VERSION_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(13);
  });
});

describe("OrchidClient", () => {
  test("lists galleries for a subscription with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [galleryValue] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.listGalleries();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/galleries`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists galleries by resource group and validates the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.listGalleriesByResourceGroup({ resourceGroupName: RG });
    expect(result.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries`
    );
  });

  test("getGallery encodes path segments and supports an async token provider", async () => {
    const { fetch, calls } = mockFetch(() => json(galleryValue));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => "async-token",
    });
    const gallery = await client.getGallery({ resourceGroupName: RG, galleryName: "my gallery/name" });
    expect(gallery.name).toBe(GALLERY_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/galleries/my%20gallery%2Fname`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("createOrUpdateGallery sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(galleryValue, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const body: Gallery = { location: "West US", properties: { description: "new" } };
    const created = await client.createOrUpdateGallery({ resourceGroupName: RG, galleryName: GALLERY_NAME, body });
    expect(created.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteGallery resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteGallery({ resourceGroupName: RG, galleryName: GALLERY_NAME })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GALLERY_PATH);
  });

  test("gallery image list/get/create/delete hit the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/images")) return json({ value: [imageValue] });
      return json(imageValue, 200);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: RG, galleryName: GALLERY_NAME, galleryImageName: IMAGE_NAME };

    const listed = await client.listGalleryImages({ resourceGroupName: RG, galleryName: GALLERY_NAME });
    expect(listed.value).toHaveLength(1);
    const got = await client.getGalleryImage(scope);
    expect(got.properties?.osType).toBe("Windows");
    const put = await client.createOrUpdateGalleryImage({ ...scope, body: imageValue });
    expect(put.name).toBe(IMAGE_NAME);
    await client.deleteGalleryImage(scope);

    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `GET ${GALLERY_PATH}/images`,
      `GET ${IMAGE_PATH}`,
      `PUT ${IMAGE_PATH}`,
      `DELETE ${IMAGE_PATH}`,
    ]);
  });

  test("image version list/get (with $expand)/create/delete hit the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json(versionValue));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = {
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      galleryImageName: IMAGE_NAME,
      galleryImageVersionName: VERSION_NAME,
    };

    await client.listGalleryImageVersions({
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      galleryImageName: IMAGE_NAME,
    });
    await client.getGalleryImageVersion({ ...scope, expand: "ReplicationStatus" });
    await client.createOrUpdateGalleryImageVersion({ ...scope, body: versionValue });
    await client.deleteGalleryImageVersion(scope);

    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `GET ${IMAGE_PATH}/versions`,
      `GET ${VERSION_PATH}`,
      `PUT ${VERSION_PATH}`,
      `DELETE ${VERSION_PATH}`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("ReplicationStatus");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGalleries()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGalleries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listGalleries()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listGalleries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listGalleries({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing subscription ids and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    await expect(client.listGalleries()).rejects.toThrow("subscriptionId is required");
    const bad = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB });
    expect(() => bad.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const crlf = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "a\r\nb" },
    });
    await expect(crlf.listGalleries()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("galleries_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [galleryValue] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "galleries_list");
    if (!tool) {
      throw new Error("galleries_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("galleries_create_or_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(galleryValue, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("galleries_create_or_update", {
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      body: { location: "" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("galleries_create_or_update", {
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      body: { location: "West US" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GALLERY_PATH);
  });

  test("gallery_image_versions_get passes $expand and reports HTTP failures", async () => {
    let fail = false;
    const { fetch, calls } = mockFetch(() => (fail ? json({ error: { code: "NotFound" } }, 404) : json(versionValue)));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const scope = {
      resourceGroupName: RG,
      galleryName: GALLERY_NAME,
      galleryImageName: IMAGE_NAME,
      galleryImageVersionName: VERSION_NAME,
    };
    const ok = await server.callTool("gallery_image_versions_get", { ...scope, expand: "ReplicationStatus" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("ReplicationStatus");
    fail = true;
    const failure = await server.callTool("gallery_image_versions_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.listTools().map((t) => t.name)).toEqual(MCP_TOOLS.map((t) => t.name));
  });
});
