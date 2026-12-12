import { describe, expect, test } from "bun:test";
import { DirectConnectClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { OPERATIONS, OPERATIONS_BY_ID, requireOperation } from "../src/table";
import { bodyParams, methodName, parseEndpointRow, parseFields } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/table";
import { callAt, json, mockFetch } from "./mock";

const ARN = "arn:aws:directconnect:us-east-1:123456789012:dxcon/dxcon-1";

/** A representative value for every field kind used by the table. */
const SAMPLES: Readonly<Record<string, unknown>> = {
  id: "dxcon-1",
  vifId: "dxvif-1",
  lagId: "dxlag-1",
  interconnectId: "dxcon-2",
  gwId: "gw-1",
  gwId2: "vgw-1",
  vgwId: "vgw-1",
  assoc: "assoc-1",
  proposal: "proposal-1",
  peerId: "peer-1",
  owner: "123456789012",
  bandwidth: "1Gbps",
  name: "primary",
  location: "EqSE2",
  vlan: 100,
  asn: 65000,
  longAsn: 64512,
  customerAddr: "10.0.0.1",
  provider: "ExampleProvider",
  loaType: "application/pdf",
  max: 10,
  token: "next-token",
  count: 2,
  duration: 180,
  mtu: 1500,
  bool: true,
  encryption: "no_encrypt",
  agreement: "agreement",
  routerType: "CiscoSystemsInc-2900SeriesRouters-IOS124",
  secretArn: "arn:aws:secretsmanager:us-east-1:123456789012:secret:macsec",
  ckn: "a".repeat(64),
  cak: "b".repeat(64),
  str: "completed",
  arn: ARN,
  prefixes: [{ cidr: "10.0.0.0/8" }],
  tags: [{ key: "env", value: "prod" }],
  arnList: [ARN],
  tagKeys: ["env"],
  peerList: ["bgp-1"],
  newBgpPeer: { asn: 65000 },
  privateVifAlloc: { virtualInterfaceName: "vif", vlan: 100, asn: 65000 },
  publicVifAlloc: { virtualInterfaceName: "vif", vlan: 100, asn: 65000 },
  transitVifAlloc: {},
  privateVif: { virtualInterfaceName: "vif", vlan: 100, asn: 65000 },
  publicVif: { virtualInterfaceName: "vif", vlan: 100, asn: 65000 },
  transitVif: {},
};

/** Sample value of one field kind, falling back to a scalar union member. */
function sample(kind: string): unknown {
  return kind in SAMPLES ? SAMPLES[kind] : "sample";
}

/** Minimal input that satisfies every required field of an operation. */
function minimalInput(fields: readonly { name: string; kind: string; required: boolean }[]): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.required) {
      input[field.name] = sample(field.kind);
    }
  }
  return input;
}

describe("operation table", () => {
  test("declares 63 unique operations with unique camelCase method names", () => {
    expect(OPERATIONS).toHaveLength(63);
    expect(OPERATIONS_BY_ID.size).toBe(63);
    const methods = new Set(OPERATIONS.map((op) => methodName(op.operationId)));
    expect(methods.size).toBe(63);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(63);
  });

  test("parses required markers and rejects an empty row", () => {
    const fields = parseFields("connectionId:id! tags:tags provider:provider");
    expect(fields).toEqual([
      { name: "connectionId", kind: "id", required: true },
      { name: "tags", kind: "tags", required: false },
      { name: "provider", kind: "provider", required: false },
    ]);
    expect(parseEndpointRow("DescribeLocations ")).toEqual({
      operationId: "DescribeLocations",
      fields: [],
    });
    expect(() => parseEndpointRow(" ")).toThrow(/Malformed endpoint row/);
  });

  test("bodyParams keeps supplied values including falsy ones", () => {
    const operation = requireOperation("UpdateLag");
    const body = bodyParams(operation.fields, { lagId: "dxlag-1", minimumLinks: 0, absent: "x" });
    expect(body).toEqual({ lagId: "dxlag-1", minimumLinks: 0 });
  });

  test("requireOperation throws for an unknown id", () => {
    expect(() => requireOperation("Nope")).toThrow(/Unknown operation: Nope/);
  });

  test("every operation has a generated client method", () => {
    const client = new DirectConnectClient();
    for (const operation of OPERATIONS) {
      const method = (client as unknown as Record<string, unknown>)[methodName(operation.operationId)];
      expect(typeof method).toBe("function");
    }
  });

  test("the client rejects an operation id that is not in the table", async () => {
    await expect(new DirectConnectClient().call("Nope")).rejects.toThrow(/Unknown operation/);
  });
});

describe("MCP tool surface", () => {
  test("every tool is generated from its table row with a strict schema", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    for (const operation of OPERATIONS) {
      const tool = findTool(operation.operationId);
      expect(tool).toBeDefined();
      expect(tool?.method).toBe("POST");
      expect(tool?.path).toBe(`/#X-Amz-Target=OvertureService.${operation.operationId}`);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });

  test("schemas reject empty input when the operation has required fields", () => {
    let checked = 0;
    for (const operation of OPERATIONS) {
      const tool = findTool(operation.operationId);
      const required = operation.fields.filter((field) => field.required);
      if (required.length === 0) {
        expect(tool?.inputSchema.safeParse({}).success).toBe(true);
        continue;
      }
      checked += 1;
      expect(tool?.inputSchema.safeParse({}).success).toBe(false);
      expect(tool?.inputSchema.safeParse(minimalInput(operation.fields)).success).toBe(true);
    }
    expect(checked).toBeGreaterThan(0);
  });

  test("schemas reject a wrongly typed optional parameter", () => {
    const tool = findTool("DescribeDirectConnectGateways");
    expect(tool?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ maxResults: "ten" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
  });

  test("every tool dispatches to its own X-Amz-Target with the expected body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DirectConnectClient({ fetch });
    for (const operation of OPERATIONS) {
      const tool = findTool(operation.operationId);
      const input = minimalInput(operation.fields);
      await tool?.handler(input, client);
      const call = callAt(calls, calls.length - 1);
      expect(call.headers.get("X-Amz-Target")).toBe(`OvertureService.${operation.operationId}`);
      expect(call.url).toBe(
        `https://directconnect.us-east-1.amazonaws.com/#X-Amz-Target=OvertureService.${operation.operationId}`
      );
      if (operation.fields.length === 0) {
        expect(call.body).toBeUndefined();
      } else {
        expect(JSON.parse(call.body ?? "{}")).toEqual(input);
      }
    }
    expect(calls).toHaveLength(OPERATIONS.length);
  });

  test("callTool rejects an invalid payload before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DirectConnectClient({ fetch });
    await expect(callTool("CreateConnection", { location: "EqSE2" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool forwards an error response as a rejected promise", async () => {
    const { fetch } = mockFetch(() => json({ __type: "DirectConnectClientException" }, 400));
    const client = new DirectConnectClient({ fetch });
    await expect(
      callTool("DeleteConnection", { connectionId: "dxcon-1" }, client)
    ).rejects.toThrow(/HTTP 400/);
  });

  test("an oversized string is rejected by the schema", () => {
    const tool = findTool("DeleteConnection");
    expect(tool?.inputSchema.safeParse({ connectionId: "x".repeat(1025) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ connectionId: "x".repeat(1024) }).success).toBe(true);
  });
});
