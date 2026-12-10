import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  UPDATE_LOCATIONS_PATH,
  UPDATE_LOCATION_PATH,
  createClient,
  type FetchLike,
  type UpdateLocation,
  type UpdateLocationList,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const GROUP = "System.Redmond";
const LOCATION = "redmond";

const LOCATION_OBJECT: UpdateLocation = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Update.Admin/updateLocations/${LOCATION}`,
  location: LOCATION,
  name: LOCATION,
  tags: {},
  type: "Microsoft.Update.Admin/updateLocations",
  properties: {
    currentOemVersion: "1.0.1709.3",
    currentVersion: "1.0.180302.1",
    lastUpdated: "2018-03-03T08:09:12.8824552Z",
    state: "AppliedSuccessfully",
  },
};

const LOCATION_LIST: UpdateLocationList = {
  nextLink: "https://adminmanagement.local.azurestack.external/next",
  value: [LOCATION_OBJECT],
};

const TARGET = { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP };
const TARGET_WITH_LOCATION = { ...TARGET, updateLocation: LOCATION };
const CONCRETE_LOCATIONS_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourcegroups/${GROUP}` +
  "/providers/Microsoft.Update.Admin/updateLocations/";
const CONCRETE_LOCATION_PATH = `${CONCRETE_LOCATIONS_PATH}${LOCATION}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${UPDATE_LOCATIONS_PATH}`,
      `GET ${UPDATE_LOCATION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("updateLocationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.updateLocationsList(TARGET);
    expect(result).toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LOCATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateLocationsGet interpolates path params and honours the apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.updateLocationsGet({
      ...TARGET_WITH_LOCATION,
      updateLocation: "redmond region",
    });
    expect(result).toEqual(LOCATION_OBJECT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LOCATIONS_PATH}redmond%20region`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.updateLocationsGet(TARGET_WITH_LOCATION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LOCATION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.updateLocationsList(TARGET)).resolves.toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.updateLocationsGet(TARGET_WITH_LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and reports 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.updateLocationsGet(TARGET_WITH_LOCATION)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.updateLocationsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/updateLocations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.updateLocationsGet({ ...TARGET_WITH_LOCATION, updateLocation: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.updateLocationsList({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/updateLocations/{updateLocation}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.updateLocationsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.updateLocationsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${UPDATE_LOCATIONS_PATH}`, `GET ${UPDATE_LOCATION_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(LOCATION) ? json(LOCATION_OBJECT) : json(LOCATION_LIST)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "update_locations_list");
    const getTool = tools.find((entry) => entry.name === "update_locations_get");
    if (!listTool || !getTool) {
      throw new Error("MCP tool catalogue is incomplete");
    }
    const listed = await listTool.handler(TARGET);
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
    const fetched = await getTool.handler(TARGET_WITH_LOCATION);
    expect(fetched.content[0]?.text).toBe(JSON.stringify(LOCATION_OBJECT));
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("update_locations_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("update_locations_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(LOCATION_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("update_locations_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "update_locations_get");
    if (!tool) {
      throw new Error("update_locations_get tool missing");
    }
    const result = await tool.handler({ ...TARGET_WITH_LOCATION, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
