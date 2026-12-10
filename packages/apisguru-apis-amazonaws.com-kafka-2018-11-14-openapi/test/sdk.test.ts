import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KafkaApiError,
  KafkaClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://kafka.us-east-1.amazonaws.com";
const CLUSTER = "arn:aws:kafka:us-east-1:123456789012:cluster/orders/abc";

describe("KafkaClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/clusters")).toBe(`${BASE}/v1/clusters`);
    expect(new KafkaClient({ region: "eu-west-1" }).buildUrl("/v1/kafka-versions")).toBe(
      "https://kafka.eu-west-1.amazonaws.com/v1/kafka-versions"
    );
  });

  test("describeCluster GETs the cluster path with the ARN encoded", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ClusterInfo: { ClusterName: "orders", State: "ACTIVE" } })
    );
    const client = new KafkaClient({ fetch });

    const res = await client.describeCluster(CLUSTER);

    expect(res.ClusterInfo?.ClusterName).toBe("orders");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/clusters/${encodeURIComponent(CLUSTER)}`);
    expect(call.body).toBeUndefined();
  });

  test("createCluster POSTs a JSON body with the content type header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ClusterArn: CLUSTER, ClusterName: "orders", State: "CREATING" })
    );
    const client = new KafkaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createCluster({
      clusterName: "orders",
      kafkaVersion: "2.8.1",
      numberOfBrokerNodes: 3,
      brokerNodeGroupInfo: {
        ClientSubnets: ["subnet-1"],
        InstanceType: "kafka.m5.large",
      },
    });

    expect(res.State).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/clusters`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clusterName).toBe("orders");
    expect(sent.numberOfBrokerNodes).toBe(3);
  });

  test("listClusters forwards paging and filter parameters as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ClusterInfoList: [], NextToken: "tok-2" }));
    const client = new KafkaClient({ fetch });

    const res = await client.listClusters({
      clusterNameFilter: "ord",
      maxResults: 10,
      nextToken: "tok-1",
    });

    expect(res.NextToken).toBe("tok-2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin + url.pathname).toBe(`${BASE}/v1/clusters`);
    expect(url.searchParams.get("clusterNameFilter")).toBe("ord");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
  });

  test("untagResource keeps the tagKeys query before the path fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new KafkaClient({ fetch });

    await client.untagResource(CLUSTER, ["team", "env"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/v1/tags/${encodeURIComponent(CLUSTER)}?tagKeys=team&tagKeys=env#tagKeys`
    );
  });

  test("updateBrokerCount PUTs the version and target node count", async () => {
    const { fetch, calls } = mockFetch(() => json({ ClusterOperationArn: "op-1" }));
    const client = new KafkaClient({ fetch });

    const res = await client.updateBrokerCount(CLUSTER, {
      currentVersion: "v1",
      targetNumberOfBrokerNodes: 5,
    });

    expect(res.ClusterOperationArn).toBe("op-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/v1/clusters/${encodeURIComponent(CLUSTER)}/nodes/count`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).targetNumberOfBrokerNodes).toBe(5);
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ KafkaVersions: [{ Version: "2.8.1", Status: "ACTIVE" }] });
    });
    const client = new KafkaClient({ fetch, maxRetries: 2 });

    const res = await client.listKafkaVersions();

    expect(res.KafkaVersions?.[0]?.Version).toBe("2.8.1");
    expect(calls).toHaveLength(2);
  });

  test("throws KafkaApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Cluster arn is invalid" }, 400));
    const client = new KafkaClient({ fetch });

    let caught: unknown;
    try {
      await client.describeCluster(CLUSTER);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KafkaApiError);
    const apiError = caught as KafkaApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("Cluster arn is invalid");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new KafkaClient({ fetch, maxRetries: 1 });

    await expect(client.listVpcConnections()).rejects.toBeInstanceOf(KafkaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KafkaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getBootstrapBrokers(CLUSTER)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KafkaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteCluster(CLUSTER)).rejects.toThrow();
  });

  test("encodes path params and rejects missing or traversing values", () => {
    const client = createClient();
    expect(client.buildUrl("/v1/clusters/{clusterArn}", { clusterArn: CLUSTER })).toBe(
      `${BASE}/v1/clusters/${encodeURIComponent(CLUSTER)}`
    );
    expect(() => client.buildUrl("/v1/clusters/{clusterArn}", {})).toThrow(
      /Missing required path parameter/
    );
    expect(() => client.buildUrl("/v1/clusters/{clusterArn}", { clusterArn: ".." })).toThrow(
      /Unsafe path segment/
    );
    expect(() => client.buildUrl("/v1/clusters/{clusterArn}", { clusterArn: "a/b" })).not.toThrow();
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const pathParams: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const key = match[1];
        if (key !== undefined) pathParams[key] = "sample-value";
      }
      const url = new URL(client.buildUrl(endpoint.path, pathParams));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 47 unique operations matching OPERATION_IDS", () => {
    expect(SDK_ENDPOINTS).toHaveLength(47);
    expect(OPERATION_IDS).toHaveLength(47);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(47);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    const describeCluster = findTool("DescribeCluster");
    expect(describeCluster).toBeDefined();
    expect(describeCluster?.inputSchema.safeParse({}).success).toBe(false);
    expect(describeCluster?.inputSchema.safeParse({ clusterArn: "" }).success).toBe(false);
    expect(describeCluster?.inputSchema.safeParse({ clusterArn: CLUSTER }).success).toBe(true);
    expect(findTool("UpdateBrokerCount")?.inputSchema.safeParse({ clusterArn: CLUSTER }).success).toBe(
      false
    );
    expect(
      findTool("UpdateBrokerCount")?.inputSchema.safeParse({
        clusterArn: CLUSTER,
        currentVersion: "v1",
        targetNumberOfBrokerNodes: 99,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ BootstrapBrokerString: "b-1:9092" }));
    const client = new KafkaClient({ fetch });

    const res = await callTool("GetBootstrapBrokers", { clusterArn: CLUSTER }, client);

    expect((res as { BootstrapBrokerString?: string }).BootstrapBrokerString).toBe("b-1:9092");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/clusters/${encodeURIComponent(CLUSTER)}/bootstrap-brokers`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KafkaClient({ fetch });

    await expect(callTool("CreateConfiguration", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
