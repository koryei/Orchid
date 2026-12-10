import { describe, expect, test } from "bun:test";
import {
  AlertClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type Alert,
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
const ALERT_NAME = "ca55be03-9be9-4deb-8467-e890ab1d116b";
const REGION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/${LOCATION}/alerts`;
const REGION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts";

const ALERT: Alert = {
  id: `${REGION_PATH}/${ALERT_NAME}`,
  location: LOCATION,
  name: ALERT_NAME,
  properties: { alertId: ALERT_NAME, severity: "Warning", state: "Active", title: "Infrastructure role is unhealthy" },
  tags: {},
  type: "Microsoft.InfrastructureInsights.Admin/regionHealths/alerts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${REGION_TEMPLATE}`,
      `GET ${REGION_TEMPLATE}/{alertName}`,
      `PUT ${REGION_TEMPLATE}/{alertName}`,
      `POST ${REGION_TEMPLATE}/{alertName}/repair`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AlertClient", () => {
  test("listAlerts targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [ALERT], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AlertClient({ fetch, token: "secret-token" });
    const result = await client.listAlerts({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      filter: "severity eq 'Warning'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(REGION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("severity eq 'Warning'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getAlert fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT));
    const client = createClient({ fetch });
    const result = await client.getAlert({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      alertName: ALERT_NAME,
    });
    expect(result).toEqual(ALERT);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGION_PATH}/${ALERT_NAME}`);
  });

  test("closeAlert sends the alert body and the user query parameter", async () => {
    const closed: Alert = { ...ALERT, properties: { ...ALERT.properties, state: "Closed" } };
    const { fetch, calls } = mockFetch(() => json(closed));
    const client = createClient({ fetch });
    const result = await client.closeAlert(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        alertName: ALERT_NAME,
      },
      closed,
      "admin@example.test"
    );
    expect(result).toEqual(closed);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(closed);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`${REGION_PATH}/${ALERT_NAME}`);
    expect(url.searchParams.get("user")).toBe("admin@example.test");
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("repairAlert posts to the repair action and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(
      client.repairAlert({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        alertName: ALERT_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGION_PATH}/${ALERT_NAME}/repair`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [ALERT] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new AlertClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listAlerts({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AlertClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getAlert({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        alertName: ALERT_NAME,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AlertClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getAlert({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        alertName: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: alertName");

    const missing = new AlertClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getAlert({ subscriptionId: "", resourceGroupName: RESOURCE_GROUP, location: LOCATION, alertName: ALERT_NAME })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new AlertClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listAlerts({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new AlertClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    expect(MCP_TOOLS).toHaveLength(4);
  });

  test("alerts_list handler executes the SDK call", async () => {
    const payload = { value: [ALERT] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new AlertClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "alerts_list");
    if (!tool) {
      throw new Error("alerts_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("alerts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AlertClient({ fetch }));
    const invalid = await server.callTool("alerts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      alertName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      alertName: ALERT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("alerts_close forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT));
    const server = createMcpServer(new AlertClient({ fetch }));
    const result = await server.callTool("alerts_close", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      alertName: ALERT_NAME,
      user: "admin@example.test",
      body: { properties: { state: "Closed" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Closed" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("user")).toBe("admin@example.test");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
