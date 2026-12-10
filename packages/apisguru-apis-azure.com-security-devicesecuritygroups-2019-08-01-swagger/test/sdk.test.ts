import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DeviceSecurityGroup,
  type FetchLike,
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

const RESOURCE_ID =
  "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Devices/iotHubs/sampleiothub";
const GROUP = "samplesecuritygroup";

describe("SDK endpoint manifest", () => {
  test("covers all 4 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listDeviceSecurityGroups sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: GROUP, type: "Microsoft.Security/deviceSecurityGroups" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listDeviceSecurityGroups(RESOURCE_ID)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE_ID}/providers/Microsoft.Security/deviceSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDeviceSecurityGroup addresses the item path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const client = createClient({ fetch });
    const result = await client.getDeviceSecurityGroup(RESOURCE_ID, GROUP);
    expect(result.name).toBe(GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${RESOURCE_ID}/providers/Microsoft.Security/deviceSecurityGroups/${GROUP}`
    );
  });

  test("createOrUpdateDeviceSecurityGroup PUTs the JSON body", async () => {
    const body: DeviceSecurityGroup = {
      properties: {
        timeWindowRules: [
          {
            isEnabled: true,
            ruleType: "ActiveConnectionsNotInAllowedRange",
            minThreshold: 0,
            maxThreshold: 30,
            timeWindowSize: "PT05M",
          },
        ],
      },
    };
    const { fetch, calls } = mockFetch(() => json({ name: GROUP, ...body }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateDeviceSecurityGroup(RESOURCE_ID, GROUP, body);
    expect(result.properties?.timeWindowRules?.[0]?.maxThreshold).toBe(30);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteDeviceSecurityGroup accepts 200 and 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.deleteDeviceSecurityGroup(RESOURCE_ID, GROUP)).resolves.toBeUndefined();
    await expect(client.deleteDeviceSecurityGroup(RESOURCE_ID, GROUP)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeviceSecurityGroups(RESOURCE_ID)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDeviceSecurityGroups(RESOURCE_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listDeviceSecurityGroups(RESOURCE_ID)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getDeviceSecurityGroup(RESOURCE_ID, GROUP)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, CRLF values and path traversal", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Security/deviceSecurityGroups")
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    expect(() => client.listDeviceSecurityGroups(RESOURCE_ID)).toThrow("CRLF");
    const unsafe = new OrchidClient({ fetch });
    expect(() => unsafe.listDeviceSecurityGroups("../secrets")).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("device_security_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "device_security_groups_get");
    if (!tool) {
      throw new Error("device_security_groups_get tool missing");
    }
    const result = await tool.handler({ resourceId: RESOURCE_ID, deviceSecurityGroupName: GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: GROUP }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${RESOURCE_ID}/providers/Microsoft.Security/deviceSecurityGroups/${GROUP}`
    );
  });

  test("create handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("device_security_groups_create_or_update", { resourceId: RESOURCE_ID });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("device_security_groups_create_or_update", {
      resourceId: RESOURCE_ID,
      deviceSecurityGroupName: GROUP,
      body: {
        properties: {
          allowlistRules: [{ allowlistValues: [], isEnabled: false, ruleType: "ProcessNotAllowed" }],
        },
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns ok and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("device_security_groups_delete", {
      resourceId: RESOURCE_ID,
      deviceSecurityGroupName: GROUP,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
