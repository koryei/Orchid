/**
 * Manifest and catalogue invariants of the table-driven SDK and MCP surface.
 *
 * The endpoint table, the pagination set and the tool field layout are three
 * separate declarations that must stay in agreement; these tests pin that
 * agreement down instead of relying on the OpenAPI parity gate alone.
 */
import { describe, expect, test } from "bun:test";
import { LookoutEquipmentClient, SDK_ENDPOINTS, operationPath } from "../src/client";
import { ENDPOINT_ROWS, OPERATION_IDS, PAGING_OPERATIONS } from "../src/endpoints";
import { MCP_TOOLS, findTool } from "../src/mcp";
import { FIELD_SCHEMAS, TOOL_FIELDS } from "../src/mcp-fields";

interface RecordedCall {
  url: string;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, body: typeof init?.body === "string" ? init.body : undefined });
    return new Response(JSON.stringify({ Status: "SUCCESS" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("every operation id is unique and maps to its service target path", () => {
    expect(OPERATION_IDS).toHaveLength(41);
    expect(new Set(OPERATION_IDS).size).toBe(OPERATION_IDS.length);
    for (const row of ENDPOINT_ROWS) {
      expect(row.path).toBe(operationPath(row.operationId));
      expect(row.path.startsWith("/#X-Amz-Target=AWSLookoutEquipmentFrontendService.")).toBe(true);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([...OPERATION_IDS]);
  });

  test("every paging operation is a list operation that exists in the manifest", () => {
    for (const operationId of PAGING_OPERATIONS) {
      expect(OPERATION_IDS.includes(operationId as (typeof OPERATION_IDS)[number])).toBe(true);
      expect(operationId.startsWith("List")).toBe(true);
    }
    expect(PAGING_OPERATIONS.size).toBe(10);
  });
});

describe("pagination routing", () => {
  test("a paging operation sends MaxResults and NextToken in the query string", async () => {
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch });

    await client.listLabels({ LabelGroupName: "groups", MaxResults: 20, NextToken: "t3" });

    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("20");
    expect(url.searchParams.get("NextToken")).toBe("t3");
    expect(url.hash).toBe("#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListLabels");
    const sent = JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
    expect(sent.LabelGroupName).toBe("groups");
  });

  test("a paging operation without pagination keeps the bare path", async () => {
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch });

    await client.listInferenceSchedulers();

    expect(calls[0]?.url).toBe(
      "https://lookoutequipment.us-east-1.amazonaws.com/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceSchedulers"
    );
  });

  test("a non-paging operation never gains a query string", async () => {
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch });

    await client.describeDataset({ DatasetName: "d", MaxResults: 5, NextToken: "t" });

    expect(calls[0]?.url).toBe(
      "https://lookoutequipment.us-east-1.amazonaws.com/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataset"
    );
  });

  test("every manifest operation is dispatchable through its method", async () => {
    const { fetch, calls } = mockFetch();
    const client = new LookoutEquipmentClient({ fetch }) as unknown as Record<
      string,
      (body: Record<string, unknown>) => Promise<unknown>
    >;

    for (const operationId of OPERATION_IDS) {
      const method = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      expect(typeof client[method]).toBe("function");
      await client[method]?.({});
    }

    expect(calls).toHaveLength(OPERATION_IDS.length);
  });
});

describe("MCP tool catalogue", () => {
  test("every endpoint has a tool with its own field layout", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_IDS.length);
    for (const operationId of OPERATION_IDS) {
      const fields = TOOL_FIELDS[operationId];
      expect(fields).toBeDefined();
      for (const name of [...(fields?.req ?? []), ...(fields?.opt ?? [])]) {
        expect(FIELD_SCHEMAS[name]).toBeDefined();
      }
      expect(findTool(operationId)?.inputSchema.safeParse({}).success).toBe(
        (fields?.req.length ?? 0) === 0
      );
    }
  });

  test("a required field is rejected when omitted and an unknown field is stripped", () => {
    const tool = findTool("UpdateLabelGroup");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ LabelGroupName: "groups" }).success).toBe(true);
    const parsed = tool?.inputSchema.safeParse({
      LabelGroupName: "groups",
      UnknownField: "x",
    });
    expect(parsed?.success).toBe(true);
    expect((parsed?.data as Record<string, unknown>).UnknownField).toBeUndefined();
  });

  test("optional fields accept their declared bounds and reject overflow", () => {
    const tool = findTool("ListModels");
    expect(tool?.inputSchema.safeParse({ MaxResults: 1 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ MaxResults: 501 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxResults: 2.5 }).success).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: "short", Tags: [] }).success).toBe(
      false
    );
  });
});
