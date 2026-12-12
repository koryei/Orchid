import { describe, expect, test } from "bun:test";
import { CodeCatalystClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { OPERATIONS, OPERATION_BY_ID } from "../src/endpoints";
import { parseOperationRow, pathParamNames, splitInput } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/route";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://codecatalyst.global.api.aws";
const SPACE = "my-space";
const PROJECT = "my-project";
const ENV_ID = "11111111-2222-3333-4444-555555555555";

describe("operation table", () => {
  test("parses rows into method, path, body flag and query names", () => {
    const row = parseOperationRow("POST /v1/spaces/{spaceName} ListProjects body nextToken");
    expect(row.method).toBe("POST");
    expect(row.path).toBe("/v1/spaces/{spaceName}");
    expect(row.operationId).toBe("ListProjects");
    expect(row.hasBody).toBe(true);
    expect(row.query).toEqual([]);
    const queryRow = parseOperationRow("GET /userDetails GetUserDetails ?id,userName");
    expect(queryRow.hasBody).toBe(false);
    expect(queryRow.query).toEqual(["id", "userName"]);
    expect(() => parseOperationRow("GET")).toThrow(/Malformed operation row/);
  });

  test("every row is addressable and path placeholders are unique per row", () => {
    expect(OPERATIONS.length).toBe(SDK_ENDPOINTS.length);
    for (const op of OPERATIONS) {
      expect(OPERATION_BY_ID.get(op.operationId)).toBe(op);
      const names = pathParamNames(op.path);
      expect(new Set(names).size).toBe(names.length);
      expect(op.path.startsWith("/")).toBe(true);
    }
  });

  test("splitInput routes path, query and body fields", () => {
    const op = OPERATION_BY_ID.get("GetUserDetails");
    if (op === undefined) throw new Error("missing operation");
    const routed = splitInput(op, { id: "u-1", userName: "ada", ignored: "x" });
    expect(routed.pathParams).toEqual({});
    expect(routed.query).toEqual({ id: "u-1", userName: "ada" });
    expect(routed.body).toBeUndefined();
  });
});

describe("dispatch", () => {
  test("sends path parameters, query and body for a flat input", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CodeCatalystClient({ fetch });
    await client.dispatch("ListEventLogs", {
      spaceName: SPACE,
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-02T00:00:00Z",
      maxResults: 5,
    });
    const call = calls[0];
    if (call === undefined) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/spaces/${SPACE}/eventLogs`);
    const sent = JSON.parse(call.body ?? "{}") as Record<string, unknown>;
    expect(sent.startTime).toBe("2024-01-01T00:00:00Z");
    expect(sent.maxResults).toBe(5);
    expect(sent.spaceName).toBeUndefined();
  });

  test("a body-less operation drops unknown fields and keeps query parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CodeCatalystClient({ fetch });
    await client.dispatch("GetUserDetails", { userName: "ada", extra: "dropped" });
    const call = calls[0];
    if (call === undefined) throw new Error("no call recorded");
    expect(call.url).toBe(`${BASE}/userDetails?userName=ada`);
    expect(call.body).toBeUndefined();
  });

  test("an unknown operation id rejects without touching the network", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CodeCatalystClient({ fetch });
    await expect(client.dispatch("Nope", {})).rejects.toThrow(/Unknown operation/);
    await expect(client.call("Nope")).rejects.toThrow(/Unknown operation/);
    expect(calls).toHaveLength(0);
  });

  test("positional call keeps the query bag of last argument", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CodeCatalystClient({ fetch });
    await client.getUserDetails({ userName: "ada" }, { query: { id: "u-1" } });
    const call = calls[0];
    if (call === undefined) throw new Error("no call recorded");
    expect(call.url).toBe(`${BASE}/userDetails?userName=ada&id=u-1`);
  });
});

describe("MCP schemas", () => {
  test("every tool schema accepts a minimal valid input", () => {
    for (const tool of MCP_TOOLS) {
      const base: Record<string, string> = {};
      for (const name of pathParamNames(tool.path)) {
        if (name === "sessionId") base[name] = "sess-1";
        else if (name === "devEnvironmentId" || name === "id") base[name] = ENV_ID;
        else if (name === "name") base[name] = "repo-name";
        else base[name] = SPACE;
      }
      if (tool.name === "ListEventLogs") {
        base.startTime = "2024-01-01T00:00:00Z";
        base.endTime = "2024-01-02T00:00:00Z";
      }
      if (tool.name === "StartDevEnvironmentSession") {
        base.sessionConfiguration = "x";
      }
      if (tool.name === "CreateAccessToken") base.name = "token-name";
      if (tool.name === "CreateProject") base.displayName = "Proj";
      if (tool.name === "CreateDevEnvironment") {
        base.instanceType = "dev.standard1.small";
        base.persistentStorage = "x";
      }
      const result = tool.inputSchema.safeParse(
        tool.name === "StartDevEnvironmentSession"
          ? { ...base, sessionConfiguration: { sessionType: "SSH" } }
          : tool.name === "CreateDevEnvironment"
            ? { ...base, persistentStorage: { sizeInGiB: 4 } }
            : base
      );
      expect(result.success).toBe(true);
    }
  });

  test("branch and repository placeholders keep their own vocabulary", () => {
    const branch = findTool("CreateSourceRepositoryBranch")?.inputSchema.safeParse({
      spaceName: SPACE,
      projectName: PROJECT,
      sourceRepositoryName: "repo",
      name: "feature/x",
    });
    expect(branch?.success).toBe(true);
    const repository = findTool("GetSourceRepository")?.inputSchema.safeParse({
      spaceName: SPACE,
      projectName: PROJECT,
      name: "feature/x",
    });
    expect(repository?.success).toBe(false);
  });

  test("callTool dispatches through the flat-input path", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CodeCatalystClient({ fetch });
    const res = await callTool("GetSpace", { name: SPACE }, client);
    expect(res).toEqual({ ok: true });
    const call = calls[0];
    if (call === undefined) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/spaces/${SPACE}`);
  });

  test("createClient defaults to the global base URL", () => {
    expect(createClient().buildUrl("/session")).toBe(`${BASE}/session`);
  });
});
