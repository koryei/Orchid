import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PlatformImage,
  type PlatformImageList,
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

const COLLECTION_PATH =
  "/subscriptions/sub-1/providers/Microsoft.Compute.Admin/locations/local/artifactTypes/platformImage";

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage";

const IMAGE_TEMPLATE = `${COLLECTION_TEMPLATE}/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`;

const IMAGE_PATH = `${COLLECTION_PATH}/publishers/Canonical/offers/UbuntuServer/skus/16.04-LTS/versions/1.0.0`;

const PLATFORM_IMAGE: PlatformImage = {
  id: `/subscriptions/sub-1${IMAGE_PATH}`,
  location: "local",
  name: "1.0.0",
  properties: {
    dataDisks: [{ lun: 0, uri: "https://test.blob.local.azurestack.external/test/data.vhd" }],
    details: { billingPartNumber: "part-1" },
    osDisk: { osType: "Linux", uri: "https://test.blob.local.azurestack.external/test/medium.vhd" },
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Compute.Admin/locations/artifactTypes/publishers/offers/skus/versions",
};

const PLATFORM_IMAGE_LIST: PlatformImageList = [PLATFORM_IMAGE];

const LIST_PARAMS = { subscriptionId: "sub-1", location: "local" };

const IMAGE_PARAMS = {
  subscriptionId: "sub-1",
  location: "local",
  publisher: "Canonical",
  offer: "UbuntuServer",
  sku: "16.04-LTS",
  version: "1.0.0",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${IMAGE_TEMPLATE}`,
      `GET ${IMAGE_TEMPLATE}`,
      `PUT ${IMAGE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "PlatformImages_List",
      "PlatformImages_Delete",
      "PlatformImages_Get",
      "PlatformImages_Create",
    ]);
  });
});

describe("OrchidClient", () => {
  test("platformImagesList hits the platform image collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PLATFORM_IMAGE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.platformImagesList(LIST_PARAMS);
    expect(result).toEqual(PLATFORM_IMAGE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("platformImagesGet targets the versioned image path", async () => {
    const { fetch, calls } = mockFetch(() => json(PLATFORM_IMAGE));
    const client = createClient({ fetch });
    const result = await client.platformImagesGet(IMAGE_PARAMS);
    expect(result).toEqual(PLATFORM_IMAGE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(IMAGE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("platformImagesCreate sends a PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLATFORM_IMAGE, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { osDisk: { osType: "Linux" as const, uri: "https://x/y.vhd" } } };
    const result = await client.platformImagesCreate({ ...IMAGE_PARAMS, body });
    expect(result).toEqual(PLATFORM_IMAGE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("platformImagesDelete resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.platformImagesDelete(IMAGE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(IMAGE_PATH);
  });

  test("encodes path segments and forwards a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PLATFORM_IMAGE));
    const client = new OrchidClient({ fetch });
    await client.platformImagesGet({
      ...IMAGE_PARAMS,
      location: "local/edge",
      sku: "16.04 LTS",
      apiVersion: "2019-08-08-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/locations/local%2Fedge/");
    expect(url.pathname.endsWith("/skus/16.04%20LTS/versions/1.0.0")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(PLATFORM_IMAGE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.platformImagesList(LIST_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLATFORM_IMAGE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.platformImagesList(LIST_PARAMS)).resolves.toEqual(PLATFORM_IMAGE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.platformImagesList(LIST_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "image not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.platformImagesGet(IMAGE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "image not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.platformImagesList(LIST_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/platformImage")).toThrow("Unsupported protocol");
    expect(() => client.platformImagesList({ subscriptionId: "", location: "local" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(crlf.platformImagesList(LIST_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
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
      client.platformImagesList(LIST_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${IMAGE_TEMPLATE}`,
      `DELETE ${IMAGE_TEMPLATE}`,
      `PUT ${IMAGE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("platformImages_list and platformImages_get handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === COLLECTION_PATH ? json(PLATFORM_IMAGE_LIST) : json(PLATFORM_IMAGE)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const list = tools.find((entry) => entry.name === "platformImages_list");
    const get = tools.find((entry) => entry.name === "platformImages_get");
    if (!list || !get) {
      throw new Error("platform image tools missing");
    }
    const listResult = await list.handler(LIST_PARAMS);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(PLATFORM_IMAGE_LIST));
    const getResult = await get.handler(IMAGE_PARAMS);
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(PLATFORM_IMAGE));
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(IMAGE_PATH);
  });

  test("platformImages_create and platformImages_delete handlers reach the API", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(PLATFORM_IMAGE, 201) : new Response(null, { status: 200 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const create = tools.find((entry) => entry.name === "platformImages_create");
    const remove = tools.find((entry) => entry.name === "platformImages_delete");
    if (!create || !remove) {
      throw new Error("platform image tools missing");
    }
    const created = await create.handler({
      ...IMAGE_PARAMS,
      body: { properties: { provisioningState: "Creating" } },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(PLATFORM_IMAGE));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { provisioningState: "Creating" },
    });
    const deleted = await remove.handler(IMAGE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("platformImages_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("platformImages_list", LIST_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(PLATFORM_IMAGE_LIST)).fetch })
    );
    const ok = await server.callTool("platformImages_list", LIST_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PLATFORM_IMAGE_LIST));
    expect(server.listTools()).toHaveLength(4);
    expect(server.listTools().map((entry) => entry.name)).toEqual([
      "platformImages_list",
      "platformImages_get",
      "platformImages_delete",
      "platformImages_create",
    ]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
