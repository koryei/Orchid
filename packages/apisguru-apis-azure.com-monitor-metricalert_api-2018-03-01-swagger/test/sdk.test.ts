import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ALERTS_COLLECTION,
  ALERT_PATH,
  ALERT_PATCH,
  ERROR_RESPONSE,
  GROUP_ALERTS_PATH,
  METRIC_ALERT,
  PATCHED_ALERT,
  RESOURCE_GROUP,
  RULE_NAME,
  RULE_PARAMS,
  STATUS_BY_NAME_PATH,
  STATUS_COLLECTION,
  STATUS_NAME,
  STATUS_PATH,
  SUBSCRIPTION_ALERTS_PATH,
  SUB_ID,
} from "./fixtures";

const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/metricAlerts";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts";
const RULE_TEMPLATE = `${GROUP_TEMPLATE}/{ruleName}`;
const STATUS_TEMPLATE = `${RULE_TEMPLATE}/status`;
const STATUS_BY_NAME_TEMPLATE = `${STATUS_TEMPLATE}/{statusName}`;

const EXPECTED_ENDPOINTS = [
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${GROUP_TEMPLATE}`,
  `DELETE ${RULE_TEMPLATE}`,
  `GET ${RULE_TEMPLATE}`,
  `PATCH ${RULE_TEMPLATE}`,
  `PUT ${RULE_TEMPLATE}`,
  `GET ${STATUS_TEMPLATE}`,
  `GET ${STATUS_BY_NAME_TEMPLATE}`,
];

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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listMetricAlertsBySubscription hits the subscription path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERTS_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listMetricAlertsBySubscription(SUB_ID);
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_ALERTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listMetricAlertsByResourceGroup resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERTS_COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.listMetricAlertsByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.value?.length).toBe(2);
    expect(calls[0]?.url.pathname).toBe(GROUP_ALERTS_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("getMetricAlert interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(METRIC_ALERT));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getMetricAlert(RULE_PARAMS);
    expect(result.name).toBe(RULE_NAME);
    expect(calls[0]?.url.pathname).toBe(ALERT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateMetricAlert PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(METRIC_ALERT, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateMetricAlert(RULE_PARAMS, METRIC_ALERT);
    expect(result.properties.severity).toBe(3);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(RULE_NAME);
  });

  test("updateMetricAlert sends PATCH with the patch object", async () => {
    const { fetch, calls } = mockFetch(() => json(PATCHED_ALERT));
    const client = new OrchidClient({ fetch });
    const result = await client.updateMetricAlert(RULE_PARAMS, ALERT_PATCH);
    expect(result.properties.enabled).toBe(false);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.enabled).toBe(false);
  });

  test("deleteMetricAlert resolves undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteMetricAlert(RULE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listMetricAlertStatus and listMetricAlertStatusByName hit the status routes", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_COLLECTION));
    const client = new OrchidClient({ fetch });
    const listed = await client.listMetricAlertStatus(RULE_PARAMS);
    expect(listed.value?.[0]?.properties?.status).toBe("Healthy");
    const byName = await client.listMetricAlertStatusByName({ ...RULE_PARAMS, statusName: STATUS_NAME });
    expect(byName.value?.length).toBe(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([STATUS_PATH, STATUS_BY_NAME_PATH]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_RESPONSE, 429, { "Retry-After": "0" }) : json(METRIC_ALERT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMetricAlert(RULE_PARAMS)).resolves.toEqual(METRIC_ALERT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listMetricAlertsBySubscription(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_RESPONSE);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMetricAlert({ ...RULE_PARAMS, ruleName: "Missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listMetricAlertsBySubscription(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Insights", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listMetricAlertsBySubscription(SUB_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_metric_alerts_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ALERTS_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_metric_alerts_by_subscription");
    if (!tool) {
      throw new Error("list_metric_alerts_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value.length).toBe(2);
  });

  test("get_metric_alert validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_metric_alert", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      ruleName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_metric_alert", RULE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update_metric_alert and delete_metric_alert round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(METRIC_ALERT)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_metric_alert", { ...RULE_PARAMS, body: METRIC_ALERT });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RULE_NAME);
    const deleted = await server.callTool("delete_metric_alert", RULE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("update_metric_alert and status tools are wired to the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "PATCH") {
        return json(PATCHED_ALERT);
      }
      return url.pathname.endsWith(STATUS_NAME) ? json(STATUS_COLLECTION) : json({ value: [] });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("update_metric_alert", {
      ...RULE_PARAMS,
      body: ALERT_PATCH,
    });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(patched.content[0]?.text ?? "{}").properties.enabled).toBe(false);
    const statuses = await server.callTool("list_metric_alert_status", RULE_PARAMS);
    expect(statuses.isError).toBeUndefined();
    expect(JSON.parse(statuses.content[0]?.text ?? "{}").value).toEqual([]);
    const named = await server.callTool("list_metric_alert_status_by_name", {
      ...RULE_PARAMS,
      statusName: STATUS_NAME,
    });
    expect(named.isError).toBeUndefined();
    expect(JSON.parse(named.content[0]?.text ?? "{}").value[0].properties.status).toBe("Healthy");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "GET", "GET"]);
    expect(calls[2]?.url.pathname).toBe(STATUS_BY_NAME_PATH);
  });

  test("list_metric_alerts_by_resource_group is wired to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERTS_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("list_metric_alerts_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(listed.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(GROUP_ALERTS_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
