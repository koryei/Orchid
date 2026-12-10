import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IotHubDescription,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "myResourceGroup";
const HUB = "testHub";
const HUB_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}";
const HUB_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Devices/IotHubs/${HUB}`;

const hubDescription: IotHubDescription = {
  location: "centraluseuap",
  name: HUB,
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: { hostName: `${HUB}.azure-devices.net`, state: "Active" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(32);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(`PUT ${HUB_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${HUB_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${HUB_TEMPLATE}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IotHubClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/IotHubs/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotHubClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-22-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [hubDescription] }));
    const client = createClient({ fetch });
    const result = await client.listByResourceGroup(SUBSCRIPTION, GROUP);
    expect(result.value).toEqual([hubDescription]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Devices/IotHubs`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-22-preview");
  });

  test("checkNameAvailability posts the JSON body and returns availability", async () => {
    const payload = { nameAvailable: true, reason: "Invalid", message: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotHubClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, { name: "newHub" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "newHub" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Devices/checkNameAvailability`
    );
  });

  test("createOrUpdateIotHub sends If-Match and updateIotHub patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json(hubDescription));
    const client = new IotHubClient({ fetch });
    const created = await client.createOrUpdateIotHub(SUBSCRIPTION, GROUP, HUB, hubDescription, "etag-1");
    expect(created).toEqual(hubDescription);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(hubDescription);

    await client.updateIotHub(SUBSCRIPTION, GROUP, HUB, { tags: { foo: "bar" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { foo: "bar" } });
  });

  test("deleteIotHub resolves on 204 and deleteCertificate forwards If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new IotHubClient({ fetch });
    await expect(client.deleteIotHub(SUBSCRIPTION, GROUP, HUB)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    await client.deleteCertificate(SUBSCRIPTION, GROUP, HUB, "cert", "etag-cert");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-cert");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${HUB_PATH}/certificates/cert`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const stats = { totalDeviceCount: 3, enabledDeviceCount: 2, disabledDeviceCount: 1 };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(stats)
    );
    const client = new IotHubClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStats(SUBSCRIPTION, GROUP, HUB)).resolves.toEqual(stats);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new IotHubClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listKeys(SUBSCRIPTION, GROUP, HUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new IotHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getIotHub(SUBSCRIPTION, GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new IotHubClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new IotHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new IotHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("iothub_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new IotHubClient({ fetch }));
    const invalid = await server.callTool("iothub_get", {
      subscriptionId: "",
      resourceGroupName: GROUP,
      resourceName: HUB,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iothub_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("iothub_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(hubDescription));
    const server = createMcpServer(new IotHubClient({ fetch }));
    const result = await server.callTool("iothub_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      body: { tags: { env: "test" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
