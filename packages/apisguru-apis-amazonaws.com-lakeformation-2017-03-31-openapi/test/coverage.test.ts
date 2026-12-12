import { describe, expect, test } from "bun:test";
import {
  AUTHORIZATION_HEADER,
  LakeFormationApiError,
  LakeFormationClient,
  JSON_CONTENT_TYPE,
  TARGET_PREFIX,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://lakeformation.us-east-1.amazonaws.com";
const CATALOG = "111122223333";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Records every request the client would send and answers with `responder`. */
function recordingFetch(responder: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function first(calls: RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (call === undefined) {
    throw new Error("no request was recorded");
  }
  return call;
}

describe("operation coverage", () => {
  test("grantPermissions sends the principal, resource and permissions", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new LakeFormationClient({ fetch });

    await client.grantPermissions({
      Principal: { DataLakePrincipalIdentifier: "arn:aws:iam::111122223333:role/analyst" },
      Resource: { Table: { DatabaseName: "db", Name: "orders" } },
      Permissions: ["SELECT", "DESCRIBE"],
    });

    const call = first(calls);
    expect(call.url).toBe(`${BASE}/GrantPermissions`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.GrantPermissions`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Principal: { DataLakePrincipalIdentifier: "arn:aws:iam::111122223333:role/analyst" },
      Resource: { Table: { DatabaseName: "db", Name: "orders" } },
      Permissions: ["SELECT", "DESCRIBE"],
    });
  });

  test("searchTablesByLFTags forwards the tag expression unchanged", async () => {
    const { fetch, calls } = recordingFetch(() => json({ TableList: [] }));
    const client = new LakeFormationClient({ fetch });

    await client.searchTablesByLFTags({
      Expression: [{ TagKey: "department", TagValues: ["sales"] }],
      MaxResults: 5,
    });

    expect(JSON.parse(first(calls).body ?? "{}")).toEqual({
      Expression: [{ TagKey: "department", TagValues: ["sales"] }],
      MaxResults: 5,
    });
  });

  test("startQueryPlanning posts the PartiQL statement", async () => {
    const { fetch, calls } = recordingFetch(() => json({ QueryId: "q-1" }));
    const client = new LakeFormationClient({ fetch });

    const res = await client.startQueryPlanning({
      QueryString: "SELECT * FROM orders",
      QueryPlanningContext: { CatalogId: CATALOG, DatabaseName: "db" },
    });

    expect(res.QueryId).toBe("q-1");
    expect(first(calls).headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
  });

  test("omitted optional parameters never appear in the body", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new LakeFormationClient({ fetch });

    await client.listLFTags({});

    expect(JSON.parse(first(calls).body ?? "{}")).toEqual({});
  });

  test("every operation method is installed from the operation table", () => {
    const client = new LakeFormationClient({ baseUrl: BASE });
    const methods = client as unknown as Record<string, unknown>;
    for (const name of ["addLFTagsToResource", "deleteDataCellsFilter", "updateTableStorageOptimizer"]) {
      expect(typeof methods[name]).toBe("function");
    }
  });
});

describe("error responses", () => {
  test("a 404 becomes a LakeFormationApiError with the parsed body", async () => {
    const { fetch } = recordingFetch(() =>
      json({ __type: "EntityNotFoundException", message: "no such tag" }, 404)
    );
    const client = new LakeFormationClient({ fetch, maxRetries: 0 });

    const error = await client.getLFTag({ TagKey: "dept" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(LakeFormationApiError);
    expect((error as LakeFormationApiError).status).toBe(404);
    expect((error as LakeFormationApiError).message).toBe("HTTP 404 for GetLFTag");
  });

  test("a credential in the error body is never echoed in the message", async () => {
    const secret = "Bearer abcdefghijklmnopqrstuvwxyz0123456789";
    const { fetch } = recordingFetch(() => new Response(secret, { status: 403 }));
    const client = new LakeFormationClient({ fetch, maxRetries: 0 });

    const error = await client.getDataLakeSettings({}).catch((err: unknown) => err);

    expect(String((error as Error).message)).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect((error as LakeFormationApiError).body).toBe(secret);
  });
});

describe("MCP tool coverage", () => {
  test("optional-only schemas accept an empty input", () => {
    expect(findTool("ListLFTags")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("GetDataLakeSettings")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("StartTransaction")?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("required fields are enforced per tool", () => {
    expect(findTool("GetLFTag")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetLFTag")?.inputSchema.safeParse({ TagKey: "dept" }).success).toBe(true);
    expect(findTool("GrantPermissions")?.inputSchema.safeParse({ Permissions: ["SELECT"] }).success).toBe(
      false
    );
  });

  test("callTool dispatches an operation with no required fields", async () => {
    const { fetch, calls } = recordingFetch(() => json({ LFTags: [] }));

    await callTool("ListLFTags", {}, new LakeFormationClient({ fetch }));

    expect(first(calls).url).toBe(`${BASE}/ListLFTags`);
    expect(JSON.parse(first(calls).body ?? "{}")).toEqual({});
  });

  test("a handler forwards an explicit Authorization header", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));

    const client = new LakeFormationClient({ fetch });
    await client.getDataLakeSettings({}, { headers: { [AUTHORIZATION_HEADER]: "explicit" } });

    expect(first(calls).headers.get(AUTHORIZATION_HEADER)).toBe("explicit");
  });
});
