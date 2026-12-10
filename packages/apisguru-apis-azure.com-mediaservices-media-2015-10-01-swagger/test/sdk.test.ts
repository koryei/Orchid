import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MediaService,
  type ServiceKeys,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "contosoresources";
const MEDIA = "contosomedia";

const mediaService: MediaService = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices/${MEDIA}`,
  location: "West US",
  name: MEDIA,
  properties: {
    apiEndpoints: [{ endpoint: "https://wamsbayclus001rest-hs.cloudapp.net/api/", majorVersion: "2" }],
    storageAccounts: [{ id: "/subscriptions/x/storageAccounts/contosomedia", isPrimary: true }],
  },
  type: "Microsoft.Media/mediaservices",
};

const serviceKeys: ServiceKeys = {
  primaryAuthEndpoint: "https://wamsprodglobal001acs.accesscontrol.windows.net/",
  primaryKey: "primary",
  scope: "urn:windowsazuremediaservices",
  secondaryAuthEndpoint: "https://wamsprodglobal002acs.accesscontrol.windows.net/",
  secondaryKey: "secondary",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /providers/Microsoft.Media/operations");
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends the required api-version query parameter", async () => {
    const operations = { value: [{ name: "Microsoft.Media/mediaservices/read" }] };
    const { fetch, calls } = mockFetch(() => json(operations));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(operations);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Media/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMediaService interpolates path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(mediaService));
    const client = createClient({ fetch });
    const result = await client.getMediaService(SUB, RG, MEDIA);
    expect(result.name).toBe(MEDIA);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices/${MEDIA}`
    );
  });

  test("createMediaService sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(mediaService, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createMediaService(SUB, RG, MEDIA, {
      location: "West US",
      properties: { storageAccounts: [{ id: "/subscriptions/x/storageAccounts/contosomedia", isPrimary: true }] },
    });
    expect(created).toEqual(mediaService);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { storageAccounts: [{ id: "/subscriptions/x/storageAccounts/contosomedia", isPrimary: true }] },
    });
  });

  test("updateMediaService uses PATCH and checkNameAvailability posts the body", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/CheckNameAvailability")
        ? json({ nameAvailable: true, reason: "None" })
        : json(mediaService)
    );
    const client = new OrchidClient({ fetch });
    await client.updateMediaService(SUB, RG, MEDIA, { tags: { env: "test" } });
    const availability = await client.checkNameAvailability(SUB, { name: MEDIA, type: "mediaservices" });
    expect(availability.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: MEDIA, type: "mediaservices" });
  });

  test("listKeys, regenerateKey, syncStorageKeys and deleteMediaService hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listKeys")) return json(serviceKeys);
      if (url.pathname.endsWith("/regenerateKey")) return json({ key: "new-key" });
      if (url.pathname.endsWith("/syncStorageKeys")) return new Response(null, { status: 200 });
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    expect(await client.listKeys(SUB, RG, MEDIA)).toEqual(serviceKeys);
    expect(await client.regenerateKey(SUB, RG, MEDIA, { keyType: "Primary" })).toEqual({ key: "new-key" });
    await client.syncStorageKeys(SUB, RG, MEDIA, { id: "/subscriptions/x/storageAccounts/contosomedia" });
    await client.deleteMediaService(SUB, RG, MEDIA);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname.split("/").slice(-1)[0]}`);
    expect(paths[0]).toBe("POST listKeys");
    expect(paths[1]).toBe("POST regenerateKey");
    expect(paths[2]).toBe("POST syncStorageKeys");
    expect(paths[3]).toBe("DELETE contosomedia");
  });

  test("listMediaServices requests the resource-group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [mediaService] }));
    const client = new OrchidClient({ fetch });
    const collection = await client.listMediaServices(SUB, RG);
    expect(collection.value?.[0]?.name).toBe(MEDIA);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(mediaService)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMediaService(SUB, RG, MEDIA)).resolves.toEqual(mediaService);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    await expect(
      new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 }).listOperations()
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch: broken.fetch, maxRetries: 0 }).listOperations()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Media/mediaservices/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: "Microsoft.Media/mediaservices/read" }],
    });
  });

  test("media_service_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("media_service_get", { subscriptionId: SUB, resourceGroupName: RG, mediaServiceName: "AB" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("media_service_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      mediaServiceName: MEDIA,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("media_service_regenerate_key and sync_storage_keys handlers run", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/regenerateKey") ? json({ key: "new-key" }) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const regenerated = await server.callTool("media_service_regenerate_key", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      mediaServiceName: MEDIA,
      keyType: "Secondary",
    });
    expect(regenerated.isError).toBeUndefined();
    expect(JSON.parse(regenerated.content[0]?.text ?? "{}")).toEqual({ key: "new-key" });
    const synced = await server.callTool("media_service_sync_storage_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      mediaServiceName: MEDIA,
      storageAccountId: "/subscriptions/x/storageAccounts/contosomedia",
    });
    expect(JSON.parse(synced.content[0]?.text ?? "{}")).toEqual({ synced: true });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: "/subscriptions/x/storageAccounts/contosomedia" });
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
