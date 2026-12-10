import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PropertyCollection,
  type PropertyContract,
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

const BASE_URL = "https://apim.management.azure-api.net";
const PROP_ID = "5a58bd11a40f7e104892a06e";
const COLLECTION = "/properties";
const ITEM = `${COLLECTION}/{propId}`;

const PROPERTY: PropertyContract = {
  id: `/properties/${PROP_ID}`,
  name: "cacheDuration",
  secret: true,
  tags: ["prod", "cache"],
  value: "10",
};

const PAGE: PropertyCollection = {
  count: 1,
  nextLink: `${BASE_URL}/next`,
  value: [PROPERTY],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ITEM}`,
      `GET ${ITEM}`,
      `PATCH ${ITEM}`,
      `PUT ${ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Property_List",
      "Property_Delete",
      "Property_Get",
      "Property_Update",
      "Property_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listProperties hits the collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch, accessToken: "key-1" });
    const result = await client.listProperties();
    expect(result.value?.[0]?.name).toBe("cacheDuration");
    expect(result.count).toBe(1);
    expect(result.nextLink).toBe(`${BASE_URL}/next`);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE_URL);
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ baseUrl: BASE_URL, fetch });
    await client.listProperties({ filter: "name eq 'cacheDuration'", top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'cacheDuration'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch });
    await client.listProperties({}, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("getProperty addresses the single-property path", async () => {
    const { fetch, calls } = mockFetch(() => json(PROPERTY));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch });
    const result = await client.getProperty({ propId: PROP_ID });
    expect(result.name).toBe("cacheDuration");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION}/${PROP_ID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateProperty issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROPERTY, 201));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch });
    const result = await client.createOrUpdateProperty({
      propId: PROP_ID,
      body: { name: "cacheDuration", value: "10", secret: true },
    });
    expect(result.id).toBe(`/properties/${PROP_ID}`);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe("cacheDuration");
  });

  test("updateProperty issues PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch });
    await client.updateProperty({ propId: PROP_ID, ifMatch: "*", body: { value: "20" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}").value).toBe("20");
  });

  test("deleteProperty issues DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch });
    const result = await client.deleteProperty({ propId: PROP_ID, ifMatch: "*" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listProperties();
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProperties().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch, maxRetries: 3 });
    await expect(client.listProperties()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch, maxRetries: 0 });
    await expect(client.listProperties()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProperty({ propId: "../other" })).rejects.toThrow("Invalid propId");
  });

  test("rejects propId values violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProperty({ propId: "bad#id" })).rejects.toThrow("Invalid propId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      baseUrl: BASE_URL,
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listProperties()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ baseUrl: BASE_URL, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProperties({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/properties")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create-or-update schema validates the property contract", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "api_management_property_create_or_update");
    if (!tool) {
      throw new Error("create-or-update tool missing");
    }
    expect(tool.inputSchema.safeParse({ propId: PROP_ID, body: { name: "bad name!", value: "10" } }).success).toBe(
      false
    );
    expect(
      tool.inputSchema.safeParse({
        propId: PROP_ID,
        body: { name: "cacheDuration", value: "10", secret: true, tags: ["a"] },
      }).success
    ).toBe(true);
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ baseUrl: BASE_URL, fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_property_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get, create, update and delete handlers execute their SDK calls", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith(`/${PROP_ID}`)) {
        return json(PROPERTY);
      }
      return json(PAGE);
    });
    const tools = createMcpTools(new OrchidClient({ baseUrl: BASE_URL, fetch }));
    const byName = (name: string) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`tool ${name} missing`);
      }
      return found;
    };

    const got = await byName("api_management_property_get").handler({ propId: PROP_ID });
    expect(got.isError).toBeUndefined();

    const created = await byName("api_management_property_create_or_update").handler({
      propId: PROP_ID,
      body: { name: "cacheDuration", value: "10" },
    });
    expect(created.isError).toBeUndefined();

    const updated = await byName("api_management_property_update").handler({
      propId: PROP_ID,
      ifMatch: "*",
      body: { value: "20" },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });

    const deleted = await byName("api_management_property_delete").handler({
      propId: PROP_ID,
      ifMatch: "*",
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(
      new OrchidClient({ baseUrl: BASE_URL, fetch: mockFetch(() => json(PAGE)).fetch })
    );
    const invalid = await server.callTool("api_management_property_list", { propId: PROP_ID });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE_URL, fetch, maxRetries: 0 }));
    const failure = await server.callTool("api_management_property_get", { propId: PROP_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ baseUrl: BASE_URL, fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
