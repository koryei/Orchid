import { describe, expect, test } from "bun:test";
import {
  GalleryItemClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GalleryItem,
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

const SUBSCRIPTION = "0ff0bbbe-d68d-4314-8f68-80a808b5a6ec";
const ITEM_NAME = "Microsoft.DSC-arm.2.0.7";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION}/providers/microsoft.gallery.admin/galleryItems`;
const COLLECTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems";

const ITEM: GalleryItem = {
  id: `${COLLECTION_PATH}/${ITEM_NAME}`,
  name: ITEM_NAME,
  properties: {
    identity: ITEM_NAME,
    itemDisplayName: "PowerShell Desired State Configuration",
    itemName: "DSC-arm",
    itemType: "GalleryItem",
    publisher: "Microsoft",
    version: "2.0.7",
  },
  type: "Microsoft.Gallery.Admin/galleryItems",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual([
      `DELETE ${COLLECTION_TEMPLATE}/{galleryItemName}`,
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{galleryItemName}`,
      `POST ${COLLECTION_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("GalleryItemClient", () => {
  test("listGalleryItems targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [ITEM] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GalleryItemClient({ fetch, token: "secret-token" });
    const result = await client.listGalleryItems({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createGalleryItem posts the URI payload with an explicit api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ITEM, 201));
    const client = createClient({ fetch });
    const body = { galleryItemUri: "https://storage.example.test/item.json" };
    const result = await client.createGalleryItem({
      subscriptionId: SUBSCRIPTION,
      apiVersion: "2015-04-01",
      body,
    });
    expect(result).toEqual(ITEM);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
  });

  test("getGalleryItem fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ITEM));
    const client = createClient({ fetch });
    const result = await client.getGalleryItem({ subscriptionId: SUBSCRIPTION, galleryItemName: ITEM_NAME });
    expect(result).toEqual(ITEM);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION_PATH}/${ITEM_NAME}`);
  });

  test("deleteGalleryItem sends DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.deleteGalleryItem({ subscriptionId: SUBSCRIPTION, galleryItemName: ITEM_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION_PATH}/${ITEM_NAME}`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [ITEM] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new GalleryItemClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGalleryItems({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new GalleryItemClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getGalleryItem({ subscriptionId: SUBSCRIPTION, galleryItemName: ITEM_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new GalleryItemClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getGalleryItem({ subscriptionId: SUBSCRIPTION, galleryItemName: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter: galleryItemName");

    const missing = new GalleryItemClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getGalleryItem({ subscriptionId: "", galleryItemName: ITEM_NAME })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new GalleryItemClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listGalleryItems({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new GalleryItemClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(4);
  });

  test("gallery_items_list handler executes the SDK call", async () => {
    const payload = { value: [ITEM] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new GalleryItemClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gallery_items_list");
    if (!tool) {
      throw new Error("gallery_items_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("gallery_items_create forwards the payload body", async () => {
    const { fetch, calls } = mockFetch(() => json(ITEM, 201));
    const server = createMcpServer(new GalleryItemClient({ fetch }));
    const result = await server.callTool("gallery_items_create", {
      subscriptionId: SUBSCRIPTION,
      body: { galleryItemUri: "https://storage.example.test/item.json" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      galleryItemUri: "https://storage.example.test/item.json",
    });
  });

  test("gallery_items_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new GalleryItemClient({ fetch }));
    const invalid = await server.callTool("gallery_items_get", {
      subscriptionId: SUBSCRIPTION,
      galleryItemName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gallery_items_get", {
      subscriptionId: SUBSCRIPTION,
      galleryItemName: ITEM_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("gallery_items_delete executes the SDK call and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new GalleryItemClient({ fetch }));
    const result = await server.callTool("gallery_items_delete", {
      subscriptionId: SUBSCRIPTION,
      galleryItemName: ITEM_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
