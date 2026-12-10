import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IotHubDescription,
  type SharedAccessSignatureAuthorizationRuleListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const HUB: IotHubDescription = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub",
  name: "hub",
  type: "Microsoft.Devices/IotHubs",
  location: "westus",
  etag: "AAAAAA==",
  subscriptionid: "sub",
  resourcegroup: "rg",
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: { hostName: "hub.azure-devices.net", provisioningState: "Succeeded" },
};

const KEYS: SharedAccessSignatureAuthorizationRuleListResult = {
  value: [{ keyName: "iothubowner", rights: "RegistryWrite, ServiceConnect, DeviceConnect" }],
};

const HUB_SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" };

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups"
    );
    expect(new Set(keys).size).toBe(26);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("IotHubClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotHubClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get expands and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.get({ subscriptionId: "sub id", resourceGroupName: "rg", resourceName: "my hub" });
    expect(result).toEqual(HUB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/my%20hub"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("checkNameAvailability posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new IotHubClient({ fetch });
    const result = await client.checkNameAvailability({ subscriptionId: "sub", body: { Name: "hub" } });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "hub" });
  });

  test("createOrUpdate sends If-Match and returns the hub", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const client = new IotHubClient({ fetch });
    const result = await client.createOrUpdate({ ...HUB_SCOPE, ifMatch: "etag-1", body: HUB });
    expect(result.name).toBe("hub");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("listKeys posts to the listkeys path", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new IotHubClient({ fetch });
    const result = await client.listKeys(HUB_SCOPE);
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/listkeys"
    );
  });

  test("deleteCertificate issues DELETE with If-Match and tolerates 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IotHubClient({ fetch });
    const result = await client.deleteCertificate({
      ...HUB_SCOPE,
      certificateName: "cert1",
      ifMatch: "etag-2",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/certificates/cert1"
    );
  });

  test("consumer group PUT/DELETE use the endpoint path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "cg", name: "cg" }) : new Response(null, { status: 200 })
    );
    const client = new IotHubClient({ fetch });
    const scope = { ...HUB_SCOPE, eventHubEndpointName: "events", name: "cg" };
    await client.createEventHubConsumerGroup(scope);
    await client.deleteEventHubConsumerGroup(scope);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/eventHubEndpoints/events/ConsumerGroups/cg"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HUB)
    );
    const client = new IotHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(HUB_SCOPE)).resolves.toEqual(HUB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "ServiceUnavailable", Message: "down" }, 503));
    const client = new IotHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(HUB_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "ServiceUnavailable", Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "NotFound", Message: "missing" }, 404));
    const client = new IotHubClient({ fetch, maxRetries: 3 });
    await expect(client.get(HUB_SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IotHubClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, bad protocols and CRLF headers", async () => {
    const client = new IotHubClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Unsupported protocol");
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const { fetch } = mockFetch(() => json(HUB));
    const crlf = new IotHubClient({ fetch, accessToken: "bad\r\ntoken" });
    await expect(crlf.get(HUB_SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IotHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/IotHubs/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new IotHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ Code: "Unauthorized", Message: "unauthorized" }, 401));
    const server = createMcpServer(new IotHubClient({ fetch }));
    const invalid = await server.callTool("iot_hub_resource_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("iot_hub_resource_get", HUB_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data for hub lookups and errors for unknown tools", async () => {
    const server = createMcpServer(new IotHubClient({ fetch: mockFetch(() => json(HUB)).fetch }));
    const ok = await server.callTool("iot_hub_resource_get", HUB_SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(HUB));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });

  test("delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new IotHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iot_hub_resource_delete");
    if (!tool) {
      throw new Error("iot_hub_resource_delete tool missing");
    }
    const result = await tool.handler(HUB_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificate verify handler posts the body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert1", properties: { isVerified: true } }));
    const tools = createMcpTools(new IotHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_verify");
    if (!tool) {
      throw new Error("certificates_verify tool missing");
    }
    const result = await tool.handler({
      ...HUB_SCOPE,
      certificateName: "cert1",
      ifMatch: "etag-3",
      body: { certificate: "leaf-pem" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-3");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ certificate: "leaf-pem" });
  });
});
