import { describe, expect, test } from "bun:test";
import { ApiError, RecoveryReadinessClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, type McpTool } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response = () =>
    new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Minimal valid input for every tool: required path, body and fragment fields. */
const VALID_INPUT: Record<string, Record<string, unknown>> = {
  create_cell: { cellName: "cell-a" },
  list_cells: {},
  create_cross_account_authorization: { crossAccountAuthorization: "arn:aws:iam::1:root" },
  list_cross_account_authorizations: {},
  create_readiness_check: { readinessCheckName: "check-a", resourceSetName: "set-a" },
  list_readiness_checks: {},
  create_recovery_group: { recoveryGroupName: "group-a" },
  list_recovery_groups: {},
  create_resource_set: {
    resourceSetName: "set-a",
    resourceSetType: "AWS::EC2::Volume",
    resources: [{ ResourceArn: "arn:aws:ec2:volume/vol-1" }],
  },
  list_resource_sets: {},
  delete_cell: { cellName: "cell-a" },
  get_cell: { cellName: "cell-a" },
  update_cell: { cellName: "cell-a", cells: ["arn:nested"] },
  delete_cross_account_authorization: { crossAccountAuthorization: "arn:aws:iam::1:root" },
  delete_readiness_check: { readinessCheckName: "check-a" },
  get_readiness_check: { readinessCheckName: "check-a" },
  update_readiness_check: { readinessCheckName: "check-a", resourceSetName: "set-a" },
  delete_recovery_group: { recoveryGroupName: "group-a" },
  get_recovery_group: { recoveryGroupName: "group-a" },
  update_recovery_group: { recoveryGroupName: "group-a", cells: ["arn:nested"] },
  delete_resource_set: { resourceSetName: "set-a" },
  get_resource_set: { resourceSetName: "set-a" },
  update_resource_set: { resourceSetName: "set-a", resourceSetType: "AWS::EC2::Volume", resources: [] },
  get_architecture_recommendations: { recoveryGroupName: "group-a" },
  get_cell_readiness_summary: { cellName: "cell-a" },
  get_readiness_check_resource_status: {
    readinessCheckName: "check-a",
    resourceIdentifier: "arn:aws:res/one",
  },
  get_readiness_check_status: { readinessCheckName: "check-a" },
  get_recovery_group_readiness_summary: { recoveryGroupName: "group-a" },
  list_rules: {},
  list_tags_for_resources: { resourceArn: "arn:aws:res/one" },
  tag_resource: { resourceArn: "arn:aws:res/one", tags: { team: "sre" } },
  untag_resource: { resourceArn: "arn:aws:res/one", tagKeys: ["a"] },
};

/** Template placeholders to the input field that carries their value. */
const PATH_VALUES: Record<string, string> = {
  cellName: "cell-a",
  readinessCheckName: "check-a",
  recoveryGroupName: "group-a",
  resourceSetName: "set-a",
  crossAccountAuthorization: "arn:aws:iam::1:root",
  resourceIdentifier: "arn:aws:res/one",
  "resource-arn": "arn:aws:res/one",
};

function expectedPath(tool: McpTool): string {
  const hashAt = tool.path.indexOf("#");
  const template = hashAt < 0 ? tool.path : tool.path.slice(0, hashAt);
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) =>
    encodeURIComponent(PATH_VALUES[name] ?? "")
  );
}

describe("parity: every MCP tool reaches its own SDK endpoint", () => {
  test("each tool dispatches the documented method and path", async () => {
    for (const tool of MCP_TOOLS) {
      const input = VALID_INPUT[tool.name];
      expect(input).toBeDefined();
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      const { fetch, calls } = mockFetch();
      const tools = createMcpTools(new RecoveryReadinessClient({ fetch }));
      const bound = tools.find((entry) => entry.name === tool.name);
      if (!bound) {
        throw new Error(`missing tool ${tool.name}`);
      }
      const result = await bound.handler(input);
      expect(result.isError).toBeUndefined();
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      expect(calls[0]?.url.pathname).toBe(expectedPath(tool));
    }
  });

  test("every tool is named, described and unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description).toContain(tool.operationId);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("SDK coverage: query, body and paging details", () => {
  test("forwards the header-style paging aliases", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.listCells({ maxResults: 5, nextToken: "t1", MaxResults: "6", NextToken: "t2" });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("maxResults")).toBe("5");
    expect(params?.get("nextToken")).toBe("t1");
    expect(params?.get("MaxResults")).toBe("6");
    expect(params?.get("NextToken")).toBe("t2");
  });

  test("listRules forwards resourceType and rejects a bad paging window", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.listRules({ resourceType: "AWS::EC2::Volume", maxResults: 10 });
    expect(calls[0]?.url.searchParams.get("resourceType")).toBe("AWS::EC2::Volume");
    expect(calls[0]?.url.searchParams.get("maxResults")).toBe("10");
    await expect(client.listRules({ maxResults: 0 })).rejects.toThrow("maxResults");
    await expect(client.listRules({ maxResults: 1.5 })).rejects.toThrow("maxResults");
  });

  test("getArchitectureRecommendations sends only its own paging fields", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.getArchitectureRecommendations({
      recoveryGroupName: "group-a",
      maxResults: 3,
      nextToken: "n1",
    });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("maxResults")).toBe("3");
    expect(params?.get("nextToken")).toBe("n1");
    expect(params?.has("MaxResults")).toBe(false);
  });

  test("create bodies carry only the documented fields", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.createReadinessCheck({
      readinessCheckName: "check-a",
      resourceSetName: "set-a",
      tags: { env: "prod" },
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      readinessCheckName: "check-a",
      resourceSetName: "set-a",
      tags: { env: "prod" },
    });
    await client.updateReadinessCheck({ readinessCheckName: "check-a", resourceSetName: "set-b" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ resourceSetName: "set-b" });
    await client.updateRecoveryGroup({ recoveryGroupName: "group-a", cells: ["a", "b"] });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ cells: ["a", "b"] });
    await client.updateResourceSet({
      resourceSetName: "set-a",
      resourceSetType: "AWS::S3::Bucket",
      resources: [],
    });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({
      resourceSetType: "AWS::S3::Bucket",
      resources: [],
    });
  });

  test("delete routes send no body and encode ARNs with slashes", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.deleteCrossAccountAuthorization({ crossAccountAuthorization: "arn:aws:iam::1:root" });
    await client.deleteRecoveryGroup({ recoveryGroupName: "group-a" });
    await client.deleteResourceSet({ resourceSetName: "set-a" });
    expect(calls.every((call) => call.method === "DELETE" && call.body === null)).toBe(true);
    expect(calls[0]?.url.pathname).toBe(
      `/crossaccountauthorizations/${encodeURIComponent("arn:aws:iam::1:root")}`
    );
  });
});

describe("edge cases: errors, empty and oversized inputs", () => {
  test("surfaces a documented 404 as ApiError with the parsed body", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const error = await client.getResourceSet({ resourceSetName: "missing" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
  });

  test("MCP reports a 404 as an error result with the status prefix", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        })
    );
    const server = createMcpServer(new RecoveryReadinessClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_readiness_check_status", { readinessCheckName: "x" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("rejects an over-long name path parameter before dispatch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.getCell({ cellName: "c".repeat(65) })).rejects.toThrow(
      "must be at most 64 characters"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects an empty required path parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.getRecoveryGroup({ recoveryGroupName: "" })).rejects.toThrow(
      "recoveryGroupName is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("accepts an empty tag map and rejects an empty tag key list", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.tagResource({ resourceArn: "arn:aws:res/one", tags: {} });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: {} });
    await expect(
      client.untagResource({ resourceArn: "arn:aws:res/one", tagKeys: [] })
    ).rejects.toThrow("tagKeys is required");
  });

  test("an empty JSON object body is sent as-is for update routes", async () => {
    const { fetch, calls } = mockFetch();
    const client = new RecoveryReadinessClient({ fetch });
    await client.updateCell({ cellName: "cell-a", cells: [] });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cells: [] });
  });

  test("MCP schema rejects unknown fields and missing required ones", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_cell");
    if (!tool) {
      throw new Error("get_cell tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ cellName: "cell-a", extra: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ cellName: "cell-a", maxResults: 5 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ cellName: "cell-a" }).success).toBe(true);
  });
});
