import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LOCATIONS_PATH,
  LOCATION_PATH,
  OPERATIONS_STATUS_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Location,
  type LocationList,
  type OperationsStatus,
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const LOCATION: Location = {
  displayName: "local",
  id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/locations/local`,
  latitude: "",
  longitude: "",
  name: "local",
};

const LOCATIONS: LocationList = { value: [LOCATION] };

const STATUS: OperationsStatus = {
  endTime: "2017-08-01T00:00:00.00Z",
  error: { code: "", message: "" },
  id: { location: "local", name: "", subscriptionId: SUBSCRIPTION_ID },
  percentComplete: 0,
  properties: {},
  responseContent: {},
  retryAfter: "",
  startTime: "2017-08-01T00:00:00.00Z",
  status: "",
  terminalHttpStatusCode: "",
};

const TARGET = { subscriptionId: SUBSCRIPTION_ID };
const CONCRETE_LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/locations`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/local`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${LOCATIONS_PATH}`,
      `GET ${LOCATION_PATH}`,
      `PUT ${LOCATION_PATH}`,
      `GET ${OPERATIONS_STATUS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("locationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.locationsList(TARGET);
    expect(result).toEqual(LOCATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("locationsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.locationsGet({ ...TARGET, location: "local region" });
    expect(result).toEqual(LOCATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/local%20region`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("locationsCreateOrUpdate sends a JSON body with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.locationsCreateOrUpdate({
      ...TARGET,
      location: "local",
      body: { name: "local", displayName: "local" },
    });
    expect(result).toEqual(LOCATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "local", displayName: "local" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("locationsGetOperationsStatus builds the nested operation status path", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS));
    const client = new OrchidClient({ fetch });
    const result = await client.locationsGetOperationsStatus({
      ...TARGET,
      location: "local",
      operationsStatusName: "subname",
    });
    expect(result).toEqual(STATUS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_GET_PATH}/operationsStatus/subname`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LOCATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.locationsList(TARGET)).resolves.toEqual(LOCATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.locationsList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.locationsList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.locationsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/locations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(httpsClient.locationsGet({ ...TARGET, location: "../secrets" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(httpsClient.locationsList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/locations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS));
    const client = new OrchidClient({ fetch });
    await expect(client.locationsList(TARGET)).resolves.toEqual(LOCATIONS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.locationsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.locationsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${LOCATIONS_PATH}`,
      `GET ${LOCATION_PATH}`,
      `PUT ${LOCATION_PATH}`,
      `GET ${OPERATIONS_STATUS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/operationsStatus/subname")) return json(STATUS);
      if (url.pathname.endsWith("/local")) return json(LOCATION);
      return json(LOCATIONS);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = (name: string) => tools.find((entry) => entry.name === name);
    const listTool = byName("locations_list");
    const getTool = byName("locations_get");
    const putTool = byName("locations_create_or_update");
    const statusTool = byName("locations_get_operations_status");
    if (!listTool || !getTool || !putTool || !statusTool) {
      throw new Error("location tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(LOCATIONS));
    const getResult = await getTool.handler({ ...TARGET, location: "local" });
    expect(getResult.content[0]?.text).toBe(JSON.stringify(LOCATION));
    const putResult = await putTool.handler({ ...TARGET, location: "local", body: { name: "local" } });
    expect(putResult.content[0]?.text).toBe(JSON.stringify(LOCATION));
    const statusResult = await statusTool.handler({
      ...TARGET,
      location: "local",
      operationsStatusName: "subname",
    });
    expect(statusResult.content[0]?.text).toBe(JSON.stringify(STATUS));
    expect(calls).toHaveLength(4);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("locations_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("locations_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(LOCATIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("locations_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOCATIONS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("locations_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
