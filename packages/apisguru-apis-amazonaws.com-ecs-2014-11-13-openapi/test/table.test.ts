import { describe, expect, test } from "bun:test";
import { EcsClient, OPERATION_IDS, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  target: string | null;
  body: string | null;
}

function recordingFetch(body: unknown = {}): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      target: new Headers(init?.headers).get("X-Amz-Target"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Look one tool up by name, failing loudly when the catalogue lost it. */
function tool(names: readonly string[], name: string): string {
  if (!names.includes(name)) {
    throw new Error(`tool missing: ${name}`);
  }
  return name;
}

describe("generated catalogue", () => {
  test("every operation has exactly one tool and one endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_IDS.length);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const toolOperationIds = MCP_TOOLS.map((entry) => entry.operationId);
    expect(new Set(toolOperationIds).size).toBe(OPERATION_IDS.length);
    expect([...toolOperationIds].sort()).toEqual([...OPERATION_IDS].sort());
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  test("schemas are strict and reject unknown keys", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpectedField: 1 }).success).toBe(false);
    }
  });

  test("the default server lists every tool", () => {
    expect(MCP_SERVER.listTools()).toHaveLength(OPERATION_IDS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi");
  });
});

describe("operations without required fields", () => {
  test("discover_poll_endpoint sends only the target header", async () => {
    const { fetch, calls } = recordingFetch({ endpoint: "https://poll.example" });
    const client = new EcsClient({ fetch });
    const result = await client.discoverPollEndpoint();
    expect(result.endpoint).toBe("https://poll.example");
    expect(calls[0]?.target).toBe("AmazonEC2ContainerServiceV20141113.DiscoverPollEndpoint");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({});
  });

  test("update_task_set forwards the scale payload", async () => {
    const { fetch, calls } = recordingFetch({ taskSet: { id: "ts-1" } });
    const tools = createMcpTools(new EcsClient({ fetch }));
    const updateTaskSet = tools.find((entry) => entry.name === tool(tools.map((t) => t.name), "update_task_set"));
    if (!updateTaskSet) {
      throw new Error("update_task_set tool missing");
    }
    const result = await updateTaskSet.handler({
      cluster: "default",
      service: "svc",
      taskSet: "ts-1",
      scale: { value: 50, unit: "PERCENT" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      cluster: "default",
      service: "svc",
      taskSet: "ts-1",
      scale: { value: 50, unit: "PERCENT" },
    });
  });

  test("list_attributes requires a target type and forwards pagination", async () => {
    const { fetch, calls } = recordingFetch({ attributes: [] });
    const client = new EcsClient({ fetch });
    await client.listAttributes({ targetType: "container-instance", maxResults: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(calls[0]?.target).toBe("AmazonEC2ContainerServiceV20141113.ListAttributes");
  });

  test("a missing required field is reported as a tool error", async () => {
    const { fetch, calls } = recordingFetch({});
    const tools = createMcpTools(new EcsClient({ fetch }));
    const listAttributes = tools.find((entry) => entry.name === "list_attributes");
    if (!listAttributes) {
      throw new Error("list_attributes tool missing");
    }
    const result = await listAttributes.handler({ cluster: "default" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(new EcsClient({ fetch }).baseUrl).toBe("https://ecs.us-east-1.amazonaws.com");
  });
});
