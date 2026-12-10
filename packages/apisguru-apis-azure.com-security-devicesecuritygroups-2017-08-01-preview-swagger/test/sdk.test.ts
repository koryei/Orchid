import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DeviceSecurityGroup,
  type DeviceSecurityGroupList,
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

const IOT_HUB_ID =
  "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Devices/iotHubs/sampleiothub";

const GROUP: DeviceSecurityGroup = {
  id: `${IOT_HUB_ID}/providers/Microsoft.Security/deviceSecurityGroups/samplesecuritygroup`,
  name: "samplesecuritygroup",
  type: "Microsoft.Security/deviceSecurityGroups",
  properties: {
    allowlistRules: [
      {
        allowlistValues: [],
        description: "Outbound connection to an ip that isn't allowed",
        displayName: "Outbound connection to an ip that isn't allowed",
        isEnabled: false,
        ruleType: "ConnectionToIpNotAllowed",
        valueType: "IpCidr",
      },
    ],
    denylistRules: [],
    thresholdRules: [],
    timeWindowRules: [
      {
        description: "Number of active connections is not in allowed range",
        displayName: "Number of active connections is not in allowed range",
        isEnabled: false,
        maxThreshold: 0,
        minThreshold: 0,
        ruleType: "ActiveConnectionsNotInAllowedRange",
        timeWindowSize: "PT15M",
      },
    ],
  },
};

const GROUP_LIST: DeviceSecurityGroupList = { value: [GROUP] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups",
      "DELETE /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
      "GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
      "PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("deviceSecurityGroupsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.deviceSecurityGroupsList({ resourceId: IOT_HUB_ID });
    expect(result).toEqual(GROUP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${IOT_HUB_ID}/providers/Microsoft.Security/deviceSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deviceSecurityGroupsGet appends the group name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.deviceSecurityGroupsGet({
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "samplesecuritygroup",
    });
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${IOT_HUB_ID}/providers/Microsoft.Security/deviceSecurityGroups/samplesecuritygroup`
    );
  });

  test("deviceSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.deviceSecurityGroupsCreateOrUpdate({
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "samplesecuritygroup",
      body: GROUP,
    });
    expect(result.name).toBe("samplesecuritygroup");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("deviceSecurityGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deviceSecurityGroupsDelete({
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "samplesecuritygroup",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("encodes path parameters and keeps resource id separators", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch });
    await client.deviceSecurityGroupsGet({
      resourceId: "subscriptions/sub id/resourceGroups/RG",
      deviceSecurityGroupName: "group name",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/RG/providers/Microsoft.Security/deviceSecurityGroups/group%20name"
    );
  });

  test("rejects path traversal, missing parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Security/deviceSecurityGroups")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.deviceSecurityGroupsList({ resourceId: "subscriptions/../../etc" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() =>
      safe.deviceSecurityGroupsGet({ resourceId: IOT_HUB_ID, deviceSecurityGroupName: "  " })
    ).toThrow("Missing required path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.deviceSecurityGroupsGet({ resourceId: IOT_HUB_ID, deviceSecurityGroupName: "g" })
    ).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deviceSecurityGroupsList({ resourceId: IOT_HUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deviceSecurityGroupsList({ resourceId: IOT_HUB_ID })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deviceSecurityGroupsList({ resourceId: IOT_HUB_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.deviceSecurityGroupsList({ resourceId: IOT_HUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain("GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups");
    expect(keys).toContain(
      "PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("device_security_groups_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "device_security_groups_list");
    if (!tool) {
      throw new Error("device_security_groups_list tool missing");
    }
    const result = await tool.handler({ resourceId: IOT_HUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP_LIST));
  });

  test("create_or_update tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("device_security_groups_create_or_update", {
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "g",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("device_security_groups_create_or_update", {
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "g",
      body: { properties: { thresholdRules: [] } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("device_security_groups_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GROUP)).fetch }));
    const ok = await server.callTool("device_security_groups_get", {
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "samplesecuritygroup",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GROUP));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("device_security_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "device_security_groups_delete");
    if (!tool) {
      throw new Error("device_security_groups_delete tool missing");
    }
    const result = await tool.handler({
      resourceId: IOT_HUB_ID,
      deviceSecurityGroupName: "samplesecuritygroup",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
