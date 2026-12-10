import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FabricLocationClient,
  SDK_ENDPOINTS,
  createClient,
  type FabricLocation,
  type FetchLike,
} from "../src/client";
import { FABRIC_LOCATION_SCHEMA, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const LIST_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations`;
const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations";

const FABRIC_LOCATION: FabricLocation = {
  id: `${LIST_PATH}/${LOCATION}`,
  location: LOCATION,
  name: LOCATION,
  properties: {
    externalDNSIPAddress01: "10.0.0.4",
    externalDNSIPAddress02: "10.0.0.5",
    pepIpAddresses: ["10.0.0.10", "10.0.0.11"],
    stampInformationId: "stamp-a",
    timeServer: "10.0.0.2",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}/{fabricLocation}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FabricLocationClient", () => {
  test("listFabricLocations targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [FABRIC_LOCATION], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FabricLocationClient({ fetch, token: "secret-token" });
    const result = await client.listFabricLocations({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      filter: "name eq 'local'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'local'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getFabricLocation fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(FABRIC_LOCATION));
    const client = createClient({ fetch });
    const result = await client.getFabricLocation({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      fabricLocation: LOCATION,
    });
    expect(result).toEqual(FABRIC_LOCATION);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LIST_PATH}/${LOCATION}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [FABRIC_LOCATION] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new FabricLocationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listFabricLocations({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new FabricLocationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getFabricLocation({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, fabricLocation: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and bad protocols", async () => {
    const traversal = new FabricLocationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getFabricLocation({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        fabricLocation: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: fabricLocation");

    const missing = new FabricLocationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getFabricLocation({ subscriptionId: "", resourceGroupName: RESOURCE_GROUP, fabricLocation: LOCATION })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new FabricLocationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listFabricLocations({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new FabricLocationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts on the caller signal", async () => {
    const injected = new FabricLocationClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(
      injected.listFabricLocations({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new FabricLocationClient({ fetch: hanging, maxRetries: 0 });
    const promise = client.listFabricLocations(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(promise).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("fabric_locations_list handler executes the SDK call", async () => {
    const payload = { value: [FABRIC_LOCATION] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new FabricLocationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fabric_locations_list");
    if (!tool) {
      throw new Error("fabric_locations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("fabric_locations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new FabricLocationClient({ fetch }));
    const invalid = await server.callTool("fabric_locations_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      fabricLocation: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fabric_locations_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      fabricLocation: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("FabricLocation schema accepts the documented example and rejects unknown fields", () => {
    expect(FABRIC_LOCATION_SCHEMA.safeParse(FABRIC_LOCATION).success).toBe(true);
    expect(FABRIC_LOCATION_SCHEMA.safeParse({ properties: { timeServer: "1.2.3.4" } }).success).toBe(true);
    expect(FABRIC_LOCATION_SCHEMA.safeParse({ bogus: true }).success).toBe(false);
    expect(FABRIC_LOCATION_SCHEMA.safeParse({ properties: { pepIpAddresses: "not-an-array" } }).success).toBe(false);
  });
});
