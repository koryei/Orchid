import { describe, expect, test } from "bun:test";
import {
  ACTION_PREFIX,
  API_VERSION,
  DEFAULT_BASE_URL,
  RDS_ACTIONS,
  RdsApiError,
  RdsClient,
  SDK_ENDPOINTS,
  actionFromPath,
  createClient,
  readTag,
  serializeParams,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function xml(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/xml" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://rds.us-east-1.amazonaws.com";

const CREATE_DB_INSTANCE_XML = `<CreateDBInstanceResponse xmlns="http://rds.amazonaws.com/doc/2013-02-12/">
  <CreateDBInstanceResult>
    <DBInstance>
      <DBInstanceIdentifier>mydbinstance</DBInstanceIdentifier>
      <DBInstanceClass>db.m1.small</DBInstanceClass>
      <Engine>mysql</Engine>
      <DBInstanceStatus>creating</DBInstanceStatus>
      <Endpoint><Address>mydbinstance.example.com</Address><Port>3306</Port></Endpoint>
    </DBInstance>
  </CreateDBInstanceResult>
</CreateDBInstanceResponse>`;

describe("RdsClient", () => {
  test("defaults to the us-east-1 endpoint and honours baseUrl and region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().endpoint).toBe(BASE);
    expect(createClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://rds.eu-west-1.amazonaws.com"
    );
    expect(new RdsClient({ baseUrl: "https://example.test/rds/" }).endpoint).toBe(
      "https://example.test/rds"
    );
    expect(createClient().buildUrl("DescribeDBInstances")).toBe(
      `${BASE}/?Action=DescribeDBInstances&Version=${API_VERSION}#Action=DescribeDBInstances`
    );
  });

  test("GET puts every parameter in the query string", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeDBInstancesResponse />"));
    const client = new RdsClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.get("DescribeDBInstances", {
      DBInstanceIdentifier: "mydbinstance",
      MaxRecords: 20,
      Marker: "m1",
    });

    expect(res.status).toBe(200);
    expect(res.contentType).toBe("text/xml");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Action")).toBe("DescribeDBInstances");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(url.searchParams.get("DBInstanceIdentifier")).toBe("mydbinstance");
    expect(url.searchParams.get("MaxRecords")).toBe("20");
    expect(url.searchParams.get("Marker")).toBe("m1");
  });

  test("POST sends form-encoded parameters and expands list members", async () => {
    const { fetch, calls } = mockFetch(() => xml(CREATE_DB_INSTANCE_XML));
    const client = new RdsClient({ fetch });

    const res = await client.post("CreateDBInstance", {
      DBInstanceIdentifier: "mydbinstance",
      AllocatedStorage: 200,
      DBInstanceClass: "db.m1.small",
      Engine: "mysql",
      MasterUsername: "admin",
      MasterUserPassword: "correct-horse",
      MultiAZ: true,
      DBSecurityGroups: ["default", "second"],
    });

    expect(readTag(res.body, "DBInstanceIdentifier")).toBe("mydbinstance");
    expect(readTag(res.body, "Engine")).toBe("mysql");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const sent = new URLSearchParams(call.body ?? "");
    expect(sent.get("Action")).toBe("CreateDBInstance");
    expect(sent.get("Version")).toBe(API_VERSION);
    expect(sent.get("MultiAZ")).toBe("true");
    expect(sent.get("DBSecurityGroups.member.1")).toBe("default");
    expect(sent.get("DBSecurityGroups.member.2")).toBe("second");
    expect(new URL(call.url).hash).toBe("#Action=CreateDBInstance");
  });

  test("serializeParams flattens structures and skips undefined values", () => {
    expect(
      serializeParams({
        Name: "x",
        Count: 2,
        Flag: false,
        Skipped: undefined,
        Items: ["a", "b"],
        Structured: [{ Key: "k1" }, { Key: "k2" }],
      })
    ).toEqual([
      ["Name", "x"],
      ["Count", "2"],
      ["Flag", "false"],
      ["Items.member.1", "a"],
      ["Items.member.2", "b"],
      ["Structured.member.1.Key", "k1"],
      ["Structured.member.2.Key", "k2"],
    ]);
  });

  test("readTag extracts the first matching element and tolerates missing tags", () => {
    const body = "<A><B>one</B><B>two</B></A>";
    expect(readTag(body, "B")).toBe("one");
    expect(readTag(body, "Missing")).toBeUndefined();
    expect(readTag("<A><B>open</A>", "B")).toBeUndefined();
  });

  test("actionFromPath resolves known actions and rejects unknown ones", () => {
    expect(actionFromPath(`${ACTION_PREFIX}RebootDBInstance`)).toBe("RebootDBInstance");
    expect(actionFromPath("DeleteDBSnapshot")).toBe("DeleteDBSnapshot");
    expect(() => actionFromPath(`${ACTION_PREFIX}NotAnAction`)).toThrow(/Unknown RDS action/);
  });

  test("retries a 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? new Response("unavailable", { status: 503, headers: { "Retry-After": "0" } })
        : xml("<RebootDBInstanceResponse />");
    });
    const client = new RdsClient({ fetch, maxRetries: 2 });

    const res = await client.get("RebootDBInstance", { DBInstanceIdentifier: "mydbinstance" });

    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries a 429 with Retry-After before giving up", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
    );
    const client = new RdsClient({ fetch, maxRetries: 1 });

    await expect(client.get("DescribeEvents", {})).rejects.toBeInstanceOf(RdsApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws RdsApiError with the body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<ErrorResponse><Error><Code>InvalidParameterValue</Code></Error></ErrorResponse>", 400)
    );
    const client = new RdsClient({ fetch });

    let caught: unknown;
    try {
      await client.post("DescribeDBSnapshots", { DBSnapshotIdentifier: "bad" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(RdsApiError);
    const apiError = caught as RdsApiError;
    expect(apiError.status).toBe(400);
    expect(String(apiError.body)).toContain("InvalidParameterValue");
    expect(calls).toHaveLength(1);
  });

  test("aborts once the configured timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RdsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.get("DescribeDBInstances", {})).rejects.toThrow();
  });

  test("refuses to build a URL for an unsupported protocol", () => {
    const client = new RdsClient({ baseUrl: "ftp://rds.example.com" });
    expect(() => client.buildUrl("DescribeDBInstances")).toThrow(/Unsupported protocol/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares a unique GET and POST entry for every action", () => {
    expect(RDS_ACTIONS.length).toBe(52);
    expect(SDK_ENDPOINTS).toHaveLength(RDS_ACTIONS.length * 2);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path).toBe(`${ACTION_PREFIX}${actionFromPath(endpoint.path)}`);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${actionFromPath(endpoint.path)}`);
    }
    expect(keys.has(`GET ${ACTION_PREFIX}CreateDBInstance`)).toBe(true);
    expect(keys.has(`POST ${ACTION_PREFIX}CreateDBInstance`)).toBe(true);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("listTools exposes name, description and a Zod input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas enforce required parameters, types and strict keys", () => {
    const schema = buildInputSchema("CreateDBInstance");
    expect(schema.safeParse({ DBInstanceIdentifier: "db" }).success).toBe(false);
    expect(
      schema.safeParse({
        DBInstanceIdentifier: "db",
        AllocatedStorage: 20,
        DBInstanceClass: "db.m1.small",
        Engine: "mysql",
        MasterUsername: "admin",
        MasterUserPassword: "secret",
      }).success
    ).toBe(true);
    expect(
      schema.safeParse({
        DBInstanceIdentifier: "db",
        AllocatedStorage: "twenty",
        DBInstanceClass: "db.m1.small",
        Engine: "mysql",
        MasterUsername: "admin",
        MasterUserPassword: "secret",
      }).success
    ).toBe(false);
    expect(
      schema.safeParse({
        DBInstanceIdentifier: "db",
        AllocatedStorage: 20,
        DBInstanceClass: "db.m1.small",
        Engine: "mysql",
        MasterUsername: "admin",
        MasterUserPassword: "secret",
        Unexpected: "nope",
      }).success
    ).toBe(false);
    expect(
      buildInputSchema("DescribeEvents").safeParse({ SourceType: "not-a-source" }).success
    ).toBe(false);
    expect(
      buildInputSchema("DescribeEvents").safeParse({ SourceType: "db-snapshot" }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<CreateDBSnapshotResponse><CreateDBSnapshotResult><DBSnapshot><DBSnapshotIdentifier>snap-1</DBSnapshotIdentifier></DBSnapshot></CreateDBSnapshotResult></CreateDBSnapshotResponse>"
      )
    );
    const client = new RdsClient({ fetch });

    const result = (await callTool(
      "POST_CreateDBSnapshot",
      { DBSnapshotIdentifier: "snap-1", DBInstanceIdentifier: "mydbinstance" },
      client
    )) as { body: string; status: number };

    expect(result.status).toBe(200);
    expect(readTag(result.body, "DBSnapshotIdentifier")).toBe("snap-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URLSearchParams(call.body ?? "").get("Action")).toBe("CreateDBSnapshot");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Response />"));
    const client = new RdsClient({ fetch });

    await expect(callTool("GET_DescribeDBInstances", { MaxRecords: "many" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
