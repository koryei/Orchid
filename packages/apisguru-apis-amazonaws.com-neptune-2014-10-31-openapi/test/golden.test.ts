import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { OPERATIONS, type OperationName } from "../src/client";
import { findTool } from "../src/mcp";

interface FixtureParam {
  name: string;
  required: boolean;
  types: string[];
}

interface FixturePath {
  path: string;
  methods: string[];
  params: FixtureParam[];
}

const FIXTURE: FixturePath[] = JSON.parse(
  readFileSync(path.join(import.meta.dir, "operations.fixture.json"), "utf8")
) as FixturePath[];

function actionOf(entry: FixturePath): OperationName {
  return entry.path.slice("/#Action=".length) as OperationName;
}

function sampleValue(param: FixtureParam): unknown {
  const type = param.types[0] ?? "string";
  if (param.name === "Tags") {
    return [{ Key: "env", Value: "prod" }];
  }
  if (param.name === "Filters") {
    return [{ Name: "db-cluster-id", Values: ["neptune-cluster-1"] }];
  }
  if (param.name === "Parameters") {
    return [{ ParameterName: "timeout", ParameterValue: "10", ApplyMethod: "pending-reboot" }];
  }
  if (/GlobalClusterIdentifier$/.test(param.name)) {
    return "gc-primary";
  }
  switch (type) {
    case "array":
      return ["value-1"];
    case "integer":
      return 1;
    case "boolean":
      return true;
    case "object":
      return param.name === "ServerlessV2ScalingConfiguration"
        ? { MinCapacity: 8, MaxCapacity: 40 }
        : { EnableLogTypes: ["audit"] };
    default:
      return "value";
  }
}

function payloadFor(entry: FixturePath, includeRequired: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const param of entry.params) {
    if (!includeRequired || param.required) {
      payload[param.name] = sampleValue(param);
    }
  }
  return payload;
}

describe("golden spec snapshot", () => {
  test("snapshot covers every documented operation with GET and POST", () => {
    expect(FIXTURE).toHaveLength(OPERATIONS.length);
    const actions = FIXTURE.map(actionOf).sort();
    expect(actions).toEqual([...OPERATIONS].sort());
    for (const entry of FIXTURE) {
      expect(entry.methods.sort()).toEqual(["GET", "POST"]);
    }
  });

  test("every tool accepts all documented parameters of its operation", () => {
    for (const entry of FIXTURE) {
      const payload = payloadFor(entry, false);
      for (const method of entry.methods) {
        const tool = findTool(`${method}_${actionOf(entry)}`);
        expect(tool).toBeDefined();
        const parsed = tool?.inputSchema.safeParse(payload);
        expect(parsed?.success).toBe(true);
      }
    }
  });

  test("every tool rejects input missing a documented required parameter", () => {
    for (const entry of FIXTURE) {
      const required = entry.params.filter((param) => param.required);
      if (required.length === 0) {
        continue;
      }
      const full = payloadFor(entry, true);
      for (const param of required) {
        const partial: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(full)) {
          if (key !== param.name) {
            partial[key] = value;
          }
        }
        for (const method of entry.methods) {
          const tool = findTool(`${method}_${actionOf(entry)}`);
          expect(tool?.inputSchema.safeParse(partial).success).toBe(false);
        }
      }
    }
  });

  test("rejects undocumented parameters", () => {
    for (const entry of FIXTURE) {
      const payload = { ...payloadFor(entry, true), UndocumentedParameter: "x" };
      for (const method of entry.methods) {
        const tool = findTool(`${method}_${actionOf(entry)}`);
        expect(tool?.inputSchema.safeParse(payload).success).toBe(false);
      }
    }
  });
});
