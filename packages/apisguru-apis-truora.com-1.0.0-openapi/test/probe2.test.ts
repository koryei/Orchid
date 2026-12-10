import { describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/mcp";
import spec from "../../../specs/valid/apisguru-apis-truora.com-1.0.0-openapi.json";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Parameter {
  in?: string;
  name?: string;
  required?: boolean;
}

interface SchemaLike {
  $ref?: string;
  required?: string[];
}

interface Operation {
  parameters?: Parameter[];
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: SchemaLike }>;
  };
}

interface SpecShape {
  paths: Record<string, Record<string, Operation | Parameter[] | undefined>>;
  components?: { schemas?: Record<string, SchemaLike> };
}

const doc = spec as unknown as SpecShape;

function bodyRequiredFields(operation: Operation): string[] {
  const fields: string[] = [];
  for (const media of Object.values(operation.requestBody?.content ?? {})) {
    const schema = media.schema;
    if (!schema) continue;
    if (Array.isArray(schema.required)) {
      fields.push(...schema.required);
    }
    if (schema.$ref) {
      const name = schema.$ref.split("/").pop() ?? "";
      const target = doc.components?.schemas?.[name];
      if (target && Array.isArray(target.required)) {
        fields.push(...target.required);
      }
    }
  }
  return [...new Set(fields)];
}

interface Contract {
  params: string[];
  bodyRequired: boolean;
  bodyFields: string[];
}

function contracts(): Map<string, Contract> {
  const rows = new Map<string, Contract>();
  for (const [path, operations] of Object.entries(doc.paths)) {
    if (!operations || typeof operations !== "object") continue;
    const shared = Array.isArray(operations.parameters) ? operations.parameters : [];
    for (const method of METHODS) {
      const operation = operations[method];
      if (!operation || Array.isArray(operation) || typeof operation !== "object") continue;
      const parameters = [...shared, ...(operation.parameters ?? [])];
      rows.set(`${method.toUpperCase()} ${path}`, {
        params: [
          ...new Set(
            parameters
              .filter((param) => param.required === true && typeof param.name === "string")
              .map((param) => param.name as string)
          ),
        ],
        bodyRequired: operation.requestBody?.required === true,
        bodyFields: bodyRequiredFields(operation),
      });
    }
  }
  return rows;
}

const CONTRACTS = contracts();

describe("MCP input schemas mirror the OpenAPI contract", () => {
  test("every operation has a corresponding tool contract", () => {
    expect(CONTRACTS.size).toBe(25);
    expect(MCP_TOOLS).toHaveLength(25);
  });

  test("required path and query parameters are enforced by the tool schema", () => {
    const paramTools = MCP_TOOLS.filter(
      (tool) => (CONTRACTS.get(`${tool.method} ${tool.path}`)?.params.length ?? 0) > 0
    );
    expect(paramTools.length).toBeGreaterThanOrEqual(10);
    for (const tool of paramTools) {
      const contract = CONTRACTS.get(`${tool.method} ${tool.path}`);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      if (contract && !contract.bodyRequired) {
        const provided: Record<string, string> = {};
        for (const param of contract.params) {
          provided[param] = "value";
        }
        expect(tool.inputSchema.safeParse(provided).success).toBe(true);
      }
    }
  });

  test("tools whose body schema declares required fields reject empty input", () => {
    const bodyTools = MCP_TOOLS.filter((tool) => {
      const contract = CONTRACTS.get(`${tool.method} ${tool.path}`);
      return contract !== undefined && contract.bodyRequired && contract.bodyFields.length > 0;
    });
    expect(bodyTools.length).toBeGreaterThanOrEqual(6);
    for (const tool of bodyTools) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("parameter-free operations accept an empty object", () => {
    const emptyTools = MCP_TOOLS.filter((tool) => {
      const contract = CONTRACTS.get(`${tool.method} ${tool.path}`);
      return (
        contract !== undefined &&
        contract.params.length === 0 &&
        !contract.bodyRequired &&
        contract.bodyFields.length === 0
      );
    });
    expect(emptyTools.length).toBeGreaterThanOrEqual(2);
    for (const tool of emptyTools) {
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });
});
