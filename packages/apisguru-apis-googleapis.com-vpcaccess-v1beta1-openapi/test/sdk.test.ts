import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
  fillPath,
  toQuery,
  type FetchLike,
  type ListConnectorsResponse,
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

const PROJECT = "projects/demo-project";
const LOCATION = `${PROJECT}/locations/us-central1`;
const CONNECTOR = `${LOCATION}/connectors/demo-connector`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "GET /v1beta1/{name}/operations",
      "GET /v1beta1/{parent}/connectors",
      "POST /v1beta1/{parent}/connectors",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listConnectors hits the parent collection and forwards paging", async () => {
    const payload: ListConnectorsResponse = {
      connectors: [{ name: CONNECTOR, network: "default", state: "READY" }],
      nextPageToken: "next-1",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listConnectors(LOCATION, { pageSize: 10, pageToken: "tok" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vpcaccess.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${LOCATION}/connectors`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createConnector posts the connector body and connectorId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const operation = await client.createConnector(
      LOCATION,
      { network: "default", ipCidrRange: "10.132.0.0/28", minThroughput: 200 },
      { connectorId: "demo-connector" }
    );
    expect(operation.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${LOCATION}/connectors`);
    expect(url.searchParams.get("connectorId")).toBe("demo-connector");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      network: "default",
      ipCidrRange: "10.132.0.0/28",
      minThroughput: 200,
    });
  });

  test("patchConnector sends PATCH with updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2", done: true }));
    const client = new OrchidClient({ fetch });
    await client.patchConnector(CONNECTOR, { maxInstances: 10 }, { updateMask: "maxInstances" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1beta1/${CONNECTOR}`);
    expect(url.searchParams.get("updateMask")).toBe("maxInstances");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ maxInstances: 10 });
  });

  test("deleteConnector and getOperation share the /v1beta1/{name} template", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-3", done: true }));
    const client = new OrchidClient({ fetch });
    await client.deleteConnector(CONNECTOR);
    await client.getOperation("operations/op-3");
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${CONNECTOR}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/operations/op-3");
  });

  test("listLocations and listOperations forward filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ locations: [{ locationId: "us-central1" }], operations: [], nextPageToken: "" })
    );
    const client = new OrchidClient({ fetch });
    await client.listLocations(PROJECT, { filter: "displayName=tokyo", pageSize: 5, pageToken: "p2" });
    await client.listOperations(PROJECT, { filter: "done=true", pageSize: 1 });
    const locationsUrl = new URL(calls[0]?.url ?? "");
    expect(locationsUrl.pathname).toBe(`/v1beta1/${PROJECT}/locations`);
    expect(locationsUrl.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(locationsUrl.searchParams.get("pageSize")).toBe("5");
    expect(locationsUrl.searchParams.get("pageToken")).toBe("p2");
    const operationsUrl = new URL(calls[1]?.url ?? "");
    expect(operationsUrl.pathname).toBe(`/v1beta1/${PROJECT}/operations`);
    expect(operationsUrl.searchParams.get("filter")).toBe("done=true");
  });

  test("sends a Bearer authorization header when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    await client.getOperation("operations/op-4");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/op-5")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listConnectors(LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteConnector(CONNECTOR)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/op-6")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations(PROJECT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin escapes", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "operations/op" })).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://vpcaccess.googleapis.com" });
    expect(() => fillPath("/v1beta1/{name}", { name: "../evil" })).toThrow("Invalid path segment");
    expect(httpsClient.buildUrl("/v1beta1/{name}", { name: CONNECTOR }).pathname).toBe(`/v1beta1/${CONNECTOR}`);
    expect(() => httpsClient.buildUrl("/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("HTTP helpers", () => {
  test("encodePathParam keeps hierarchy separators and escapes segments", () => {
    expect(encodePathParam("projects/a b/locations/us")).toBe("projects/a%20b/locations/us");
    expect(() => encodePathParam("projects/../secrets")).toThrow("Invalid path segment");
  });

  test("toQuery drops empty values", () => {
    expect(toQuery({ a: 1, b: "", c: undefined, d: null, e: false, f: 0 })).toEqual({ a: 1, e: false, f: 0 });
    expect(toQuery(undefined)).toEqual({});
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "GET /v1beta1/{name}/operations",
      "GET /v1beta1/{parent}/connectors",
      "POST /v1beta1/{parent}/connectors",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_connectors handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ connectors: [{ name: CONNECTOR }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_connectors");
    if (!tool) {
      throw new Error("list_connectors tool missing");
    }
    const result = await tool.handler({ parent: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ connectors: [{ name: CONNECTOR }] }));
  });

  test("create_connector validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_connector", { parent: LOCATION, body: { bogus: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_connector", { parent: LOCATION, body: { network: "default" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
