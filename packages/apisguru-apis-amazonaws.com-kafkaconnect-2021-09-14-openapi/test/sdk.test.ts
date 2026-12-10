import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KafkaConnectApiError,
  KafkaConnectClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { buildUrl, encodePathParam, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://kafkaconnect.us-east-1.amazonaws.com";
const CONNECTOR_ARN = "arn:aws:kafkaconnect:us-east-1:123456789012:connector/orders/abc-123";
const PLUGIN_ARN = "arn:aws:kafkaconnect:us-east-1:123456789012:custom-plugin/debezium/def-456";
const WORKER_ARN = "arn:aws:kafkaconnect:us-east-1:123456789012:worker-configuration/props/ghi-789";

const validCapacity = {
  provisionedCapacity: { mcuCount: 2, workerCount: 3 },
};

const validConnectorBody = {
  capacity: validCapacity,
  connectorConfiguration: { "connector.class": "io.debezium.connector.mysql.MySqlConnector" },
  connectorName: "orders-cdc",
  kafkaCluster: {
    apacheKafkaCluster: {
      bootstrapServers: "b-1.orders.kafka.us-east-1.amazonaws.com:9092",
      vpc: { subnets: ["subnet-0a1b2c3d"], securityGroups: ["sg-0123456789"] },
    },
  },
  kafkaClusterClientAuthentication: { authenticationType: "IAM" },
  kafkaClusterEncryptionInTransit: { encryptionType: "TLS" },
  kafkaConnectVersion: "2.7.1",
  plugins: [{ customPlugin: { customPluginArn: PLUGIN_ARN, revision: 1 } }],
  serviceExecutionRoleArn: "arn:aws:iam::123456789012:role/kafka-connect-role",
};

describe("KafkaConnectClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/connectors")).toBe(`${BASE}/v1/connectors`);
    expect(new KafkaConnectClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kafkaconnect.eu-west-1.amazonaws.com/"
    );
  });

  test("createConnector POSTs JSON and returns the parsed connector", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectorArn: CONNECTOR_ARN, connectorName: "orders-cdc", connectorState: "CREATING" })
    );
    const client = new KafkaConnectClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createConnector(validConnectorBody);

    expect(res.connectorArn).toBe(CONNECTOR_ARN);
    expect(res.connectorState).toBe("CREATING");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/connectors`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.connectorName).toBe("orders-cdc");
  });

  test("listConnectors sends pagination params as a query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectors: [{ connectorName: "orders-cdc" }], nextToken: "t2" })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await client.listConnectors({
      connectorNamePrefix: "orders",
      maxResults: 5,
      nextToken: "t1",
    });

    expect(res.nextToken).toBe("t2");
    expect(res.connectors?.[0]?.connectorName).toBe("orders-cdc");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(
      `${BASE}/v1/connectors?connectorNamePrefix=orders&maxResults=5&nextToken=t1`
    );
  });

  test("deleteConnector interpolates the ARN path and keeps currentVersion in the query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectorArn: CONNECTOR_ARN, connectorState: "DELETING" })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await client.deleteConnector({ connectorArn: CONNECTOR_ARN, currentVersion: "v3" });

    expect(res.connectorState).toBe("DELETING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/v1/connectors/${encodeURIComponent(CONNECTOR_ARN)}?currentVersion=v3`
    );
  });

  test("describeCustomPlugin GETs the plugin resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ customPluginArn: PLUGIN_ARN, customPluginState: "ACTIVE", name: "debezium" })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await client.describeCustomPlugin({ customPluginArn: PLUGIN_ARN });

    expect(res.name).toBe("debezium");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/custom-plugins/${encodeURIComponent(PLUGIN_ARN)}`);
  });

  test("updateConnector PUTs the capacity payload to the versioned path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectorArn: CONNECTOR_ARN, connectorState: "UPDATING" })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await client.updateConnector(
      { connectorArn: CONNECTOR_ARN, currentVersion: "v7" },
      { capacity: validCapacity }
    );

    expect(res.connectorState).toBe("UPDATING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(
      `${BASE}/v1/connectors/${encodeURIComponent(CONNECTOR_ARN)}?currentVersion=v7`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.capacity as JsonObject).provisionedCapacity).toEqual({
      mcuCount: 2,
      workerCount: 3,
    });
  });

  test("describeWorkerConfiguration GETs the worker configuration resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "props", workerConfigurationArn: WORKER_ARN })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await client.describeWorkerConfiguration({ workerConfigurationArn: WORKER_ARN });

    expect(res.workerConfigurationArn).toBe(WORKER_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/worker-configurations/${encodeURIComponent(WORKER_ARN)}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ customPlugins: [] });
    });
    const client = new KafkaConnectClient({ fetch, maxRetries: 2 });

    const res = await client.listCustomPlugins();

    expect(res.customPlugins).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws KafkaConnectApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new KafkaConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.describeConnector({ connectorArn: CONNECTOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KafkaConnectApiError);
    const apiError = caught as KafkaConnectApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KafkaConnectClient({ fetch, maxRetries: 1 });

    await expect(
      client.createWorkerConfiguration({ name: "props", propertiesFileContent: "YmFzZTY0" })
    ).rejects.toBeInstanceOf(KafkaConnectApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KafkaConnectClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteCustomPlugin({ customPluginArn: PLUGIN_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nb")).toThrow(/Unsafe path parameter/);
    expect(resolveSameOrigin(BASE, "/v1/connectors")).toBe(`${BASE}/v1/connectors`);
  });

  test("preserves the spec fragment for the versioned update path", () => {
    const client = createClient();
    const url = new URL(
      client.buildUrl("/v1/connectors/{connectorArn}#currentVersion", {
        connectorArn: CONNECTOR_ARN,
      })
    );
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/v1/connectors/${encodeURIComponent(CONNECTOR_ARN)}`);
    expect(url.hash).toBe("#currentVersion");
    expect(buildUrl(BASE, "/v1/connectors", undefined, { maxResults: 2 })).toBe(
      `${BASE}/v1/connectors?maxResults=2`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path
        .replace("{connectorArn}", CONNECTOR_ARN)
        .replace("{customPluginArn}", PLUGIN_ARN)
        .replace("{workerConfigurationArn}", WORKER_ARN);
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 12 unique operations matching the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("DescribeConnector")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeConnector")?.inputSchema.safeParse({ connectorArn: CONNECTOR_ARN }).success
    ).toBe(true);
    expect(findTool("ListConnectors")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListConnectors")?.inputSchema.safeParse({ maxResults: 50 }).success).toBe(true);
    expect(
      findTool("CreateConnector")?.inputSchema.safeParse({
        ...validConnectorBody,
        connectorName: "",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectors: [{ connectorName: "orders-cdc" }] })
    );
    const client = new KafkaConnectClient({ fetch });

    const res = await callTool("ListConnectors", { maxResults: 10 }, client);

    const listed = (res as { connectors?: Array<{ connectorName?: string }> }).connectors;
    expect(listed?.[0]?.connectorName).toBe("orders-cdc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/connectors?maxResults=10`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KafkaConnectClient({ fetch });

    await expect(callTool("DeleteConnector", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
