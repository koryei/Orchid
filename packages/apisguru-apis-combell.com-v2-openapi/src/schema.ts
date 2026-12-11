// Minimal structural JSON Schema description used to type MCP tool inputs
// without pulling a schema library into the zero-dependency SDK.
export type JsonSchemaKind = "string" | "number" | "boolean" | "object";

export interface JsonSchema {
  readonly type: JsonSchemaKind;
  readonly description?: string;
}

export interface ObjectSchema {
  readonly type: "object";
  readonly properties: Record<string, JsonSchema>;
  readonly required: string[];
}
