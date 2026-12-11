import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const SUB_ID = "4385cf00-2d3a-425a-832f-f4285b1c9dce";
const RESOURCE_GROUP = "GroupForEdgeAutomation";
const DEVICE = "testedgedevice";

const seen: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let throttledHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const method = req.method.toUpperCase();
      const body = method === "GET" || method === "DELETE" ? "" : await req.text();
      seen.push({
        method,
        pathname: url.pathname,
        search: url.search,
        authorization: req.headers.get("authorization"),
        contentType: req.headers.get("content-type"),
        body,
      });

      const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
        new Response(JSON.stringify(data), {
          status,
          headers: { "content-type": "application/json", ...headers },
        });

      if (url.pathname === "/providers/Microsoft.DataBoxEdge/operations") {
        return json({ value: [{ name: "Microsoft.DataBoxEdge/dataBoxEdgeDevices/read" }], nextLink: null });
      }
      if (url.pathname.includes("/malformed")) {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname.includes("/throttled")) {
        throttledHits += 1;
        return throttledHits === 1
          ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
          : json({ name: "throttled" });
      }
      if (url.pathname.includes("/missing")) {
        return json({ error: { code: "NotFound", message: "no such resource" } }, 404);
      }
      if (method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (method === "PUT" || method === "PATCH" || method === "POST") {
        const parsed: unknown = body ? JSON.parse(body) : {};
        return json(parsed, method === "PUT" ? 200 : 202);
      }
      return json({ name: "resource", path: url.pathname });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function lastSeen(): Recorded {
  const entry = seen[seen.length - 1];
  if (!entry) {
    throw new Error("no request was recorded");
  }
  return entry;
}

function deviceParams(deviceName = DEVICE): Record<string, string> {
  return { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, deviceName };
}

const DEVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/${DEVICE}`;

describe("SDK endpoint manifest", () => {
  test("covers every row of the table with a unique (method, path) pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.DataBoxEdge/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/uploadCertificate"
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("GET interpolates path parameters and sends api-version plus bearer auth", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
    const result = await client.call<{ name: string }>("Devices_Get", { pathParams: deviceParams() });
    expect(result.name).toBe("resource");
    const call = lastSeen();
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(DEVICE_PATH);
    expect(call.search).toContain("api-version=2019-03-01");
    expect(call.authorization).toBe("Bearer token-123");
  });

  test("PUT serialises the JSON body and sets the content type", async () => {
    const client = createClient({ baseUrl, apiVersion: "2020-01-01" });
    const payload = { location: "WUS", sku: { name: "Edge", tier: "Standard" }, tags: { a: "b" } };
    const echoed = await client.call<typeof payload>("Devices_CreateOrUpdate", {
      pathParams: deviceParams(),
      body: payload,
    });
    expect(echoed).toEqual(payload);
    const call = lastSeen();
    expect(call.method).toBe("PUT");
    expect(call.contentType).toBe("application/json");
    expect(JSON.parse(call.body)).toEqual(payload);
    expect(call.search).toContain("api-version=2020-01-01");
  });

  test("query parameters are appended and DELETE tolerates 204 No Content", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.call("Devices_ListBySubscription", {
      pathParams: { subscriptionId: SUB_ID },
      query: { $expand: "details", skip: 0, unused: "" },
    });
    const listCall = lastSeen();
    expect(listCall.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`);
    expect(listCall.search).toContain("%24expand=details");
    expect(listCall.search).toContain("skip=0");
    expect(listCall.search).not.toContain("unused");

    const deleted = await client.call("Devices_Delete", { pathParams: deviceParams() });
    expect(deleted).toBeUndefined();
    expect(lastSeen().method).toBe("DELETE");
  });

  test("retries a 429 response honouring Retry-After, then succeeds", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ name: string }>("Alerts_Get", {
      pathParams: { ...deviceParams("throttled"), name: "alert-1" },
    });
    expect(result.name).toBe("throttled");
    expect(throttledHits).toBe(2);
  });

  test("surfaces ApiError for 404 and rejects malformed JSON", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const notFound = await client
      .call("Users_Get", { pathParams: { ...deviceParams("missing"), name: "user1" } })
      .catch((error: unknown) => error);
    expect(notFound instanceof ApiError).toBe(true);
    if (notFound instanceof ApiError) {
      expect(notFound.status).toBe(404);
      expect(notFound.body).toEqual({ error: { code: "NotFound", message: "no such resource" } });
    }
    await expect(
      client.call("Users_Get", { pathParams: { ...deviceParams("malformed"), name: "user1" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("unknown operation ids are rejected and requiredParams matches the template", async () => {
    const client = new OrchidClient({ baseUrl });
    expect(client.requiredParams("Devices_Get")).toEqual(["subscriptionId", "resourceGroupName", "deviceName"]);
    expect(client.requiredParams("Operations_List")).toEqual([]);
    await expect(client.call("Nope_DoesNotExist")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("tool names are derived from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toContain("operations_list");
    expect(names).toContain("devices_get");
    expect(names).toContain("orders_create_or_update");
    expect(names).toContain("triggers_list_by_data_box_edge_device");
    expect(new Set(names).size).toBe(names.length);
  });

  test("a handler executes the SDK call and returns the JSON payload as text", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl, accessToken: "mcp-token" }));
    const tool = tools.find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: "Microsoft.DataBoxEdge/dataBoxEdgeDevices/read" }],
      nextLink: null,
    });
    expect(lastSeen().pathname).toBe("/providers/Microsoft.DataBoxEdge/operations");
    expect(lastSeen().authorization).toBe("Bearer mcp-token");
  });

  test("validation and HTTP failures are reported as tool errors", async () => {
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await serverInstance.callTool("devices_get", { subscriptionId: SUB_ID, deviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await serverInstance.callTool("users_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: "missing",
      name: "user1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tool handlers forward bodies and query parameters", async () => {
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl }));
    const created = await serverInstance.callTool("orders_create_or_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE,
      body: { properties: { contactInformation: { companyName: "acme" } } },
    });
    if (created.isError) {
      throw new Error(created.content[0]?.text ?? "tool error");
    }
    expect(lastSeen().method).toBe("PUT");
    expect(lastSeen().pathname).toBe(`${DEVICE_PATH}/orders/default`);
    expect(JSON.parse(lastSeen().body)).toEqual({ properties: { contactInformation: { companyName: "acme" } } });

    const listed = await serverInstance.callTool("triggers_list_by_data_box_edge_device", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE,
      query: { $expand: "filter" },
    });
    expect(listed.isError).toBeUndefined();
    expect(lastSeen().search).toContain("%24expand=filter");
  });

  test("unknown tools return an error result", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
