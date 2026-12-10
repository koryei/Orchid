import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-edge";
const DEVICE = "testedgedevice";
const DEVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
const DEVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`;

describe("SDK endpoint manifest", () => {
  test("covers all 59 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(59);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(59);
    expect(keys).toContain(`GET ${DEVICE_TEMPLATE}/{deviceName}/shares`);
    expect(keys).toContain(
      `POST ${DEVICE_TEMPLATE}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("devicesGet resolves the path, sends api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: DEVICE_PATH, name: DEVICE, location: "westus", type: "Microsoft.DataBoxEdge/dataBoxEdgeDevices" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    const device = await client.devicesGet({ deviceName: DEVICE });
    expect(device.name).toBe(DEVICE);
    expect(device.location).toBe("westus");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${DEVICE_PATH}/${DEVICE}`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("bearer token is sent as an Authorization header and never in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, bearerToken: "token-value" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.url.search).not.toContain("token-value");
  });

  test("list endpoints forward $expand and $filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    await client.devicesListBySubscription({ expand: "details" });
    await client.triggersListByDataBoxEdgeDevice({ deviceName: DEVICE, filter: "CustomContextTag eq tag1" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("details");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("CustomContextTag eq tag1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DEVICE_PATH}/${DEVICE}/triggers`);
  });

  test("PUT methods serialise the request body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEVICE, location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    await client.devicesCreateOrUpdate({ deviceName: DEVICE, body: { location: "westus", tags: { env: "test" } } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("void operations tolerate 202/204 responses with empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    await expect(client.sharesRefresh({ deviceName: DEVICE, name: "smbshare" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${DEVICE_PATH}/${DEVICE}/shares/smbshare/refresh`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DataBoxEdge/operations")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient();
    await expect(noSub.devicesGet({ deviceName: DEVICE })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("path parameters are URI encoded", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
    const path = client.resolvePath(`${DEVICE_TEMPLATE}/{deviceName}`, { deviceName: "device/with space" });
    expect(path).toBe(`${DEVICE_PATH}/device%2Fwith%20space`);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(59);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(59);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("devices_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: DEVICE, location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP }));
    const found = tools.find((entry) => entry.name === "devices_get");
    if (!found) {
      throw new Error("devices_get tool missing");
    }
    const result = await found.handler({ deviceName: DEVICE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: DEVICE, location: "westus" });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP })
    );
    const invalid = await server.callTool("devices_get", { deviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("devices_get", { deviceName: DEVICE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutating handlers return a completion envelope", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP }));
    const result = await server.callTool("users_delete", { deviceName: DEVICE, name: "user1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, name: "user1" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(59);
  });
});
