import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EcsClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

const clusterArn = "arn:aws:ecs:us-east-1:123456789012:cluster/default";
const serviceArn = "arn:aws:ecs:us-east-1:123456789012:service/my-service";
const taskArn = "arn:aws:ecs:us-east-1:123456789012:task/0cc43cdb-3bee-4407-9c26-c0e6ea5bee84";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(56);
    expect(OPERATION_IDS).toHaveLength(56);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(56);
    expect(keys).toContain(
      "POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateCluster"
    );
    expect(keys).toContain("POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateTaskSet");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EcsClient", () => {
  test("describeClusters posts JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusters: [{ clusterName: "default" }] }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.describeClusters({ clusters: ["default"] });
    expect(result.clusters?.[0]?.clusterName).toBe("default");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ecs.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AmazonEC2ContainerServiceV20141113.DescribeClusters"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clusters: ["default"] });
  });

  test("listTasks forwards pagination in the body and the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskArns: [taskArn], nextToken: "next" }));
    const client = new EcsClient({ fetch });
    const result = await client.listTasks({ cluster: "default", maxResults: 25, nextToken: "cursor" });
    expect(result.nextToken).toBe("next");
    expect(result.taskArns).toEqual([taskArn]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("nextToken")).toBe("cursor");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AmazonEC2ContainerServiceV20141113.ListTasks"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      cluster: "default",
      maxResults: 25,
      nextToken: "cursor",
    });
  });

  test("describeServices returns the documented service list", async () => {
    const { fetch } = mockFetch(() =>
      json({ services: [{ serviceArn, serviceName: "my-service", desiredCount: 2 }], failures: [] })
    );
    const client = new EcsClient({ fetch });
    const result = await client.describeServices({ cluster: "default", services: ["my-service"] });
    expect(result.services?.[0]?.serviceName).toBe("my-service");
    expect(result.services?.[0]?.desiredCount).toBe(2);
    expect(result.failures).toEqual([]);
  });

  test("deleteCluster resolves with the INACTIVE cluster payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { clusterArn, status: "INACTIVE" } })
    );
    const client = new EcsClient({ fetch });
    const result = await client.deleteCluster({ cluster: "default" });
    expect(result.cluster?.status).toBe("INACTIVE");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AmazonEC2ContainerServiceV20141113.DeleteCluster"
    );
  });

  test("tagResource resolves to an empty object for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new EcsClient({ fetch });
    await expect(
      client.tagResource({ resourceArn: clusterArn, tags: [{ key: "team", value: "dev" }] })
    ).resolves.toEqual({});
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AmazonEC2ContainerServiceV20141113.TagResource"
    );
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new EcsClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListClusters", {
      a: "b",
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("a")).toBe("b");
    expect(() => new EcsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new EcsClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listClusters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ clusterArns: [clusterArn] })
    );
    const client = new EcsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listClusters()).resolves.toEqual({ clusterArns: [clusterArn] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 480));
    const client = new EcsClient({ fetch, maxRetries: 3 });
    const error = await client
      .describeClusters({ clusters: ["default"] })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new EcsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices({ cluster: "default" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EcsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listClusters({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(56);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ clusterArns: [clusterArn] }) : json({ services: [{ serviceArn }] })
    );
    const tools = createMcpTools(new EcsClient({ fetch }));
    const listClusters = tools.find((entry) => entry.name === "list_clusters");
    const describeServices = tools.find((entry) => entry.name === "describe_services");
    if (!listClusters || !describeServices) {
      throw new Error("MCP tools missing");
    }
    const listed = await listClusters.handler({ maxResults: 10 });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ clusterArns: [clusterArn] });
    const described = await describeServices.handler({
      cluster: "default",
      services: ["my-service"],
    });
    expect(described.isError).toBeUndefined();
    expect(JSON.parse(described.content[0]?.text ?? "{}")).toEqual({
      services: [{ serviceArn }],
    });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new EcsClient({ fetch }));
    const invalid = await server.callTool("delete_cluster", { cluster: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("delete_cluster", { cluster: "default" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("run_task tool wires nested task overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ tasks: [{ taskArn }], failures: [] }));
    const server = createMcpServer(new EcsClient({ fetch }));
    const result = await server.callTool("run_task", {
      cluster: "default",
      taskDefinition: "my-task:3",
      count: 1,
      launchType: "FARGATE",
      overrides: { containerOverrides: [{ name: "app", command: ["serve"] }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      cluster: "default",
      taskDefinition: "my-task:3",
      count: 1,
      launchType: "FARGATE",
      overrides: { containerOverrides: [{ name: "app", command: ["serve"] }] },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new EcsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(56);
  });
});
