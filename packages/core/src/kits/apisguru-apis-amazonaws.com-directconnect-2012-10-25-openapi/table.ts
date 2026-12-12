/**
 * Parsing of the compact operation table used by the Direct Connect SDK.
 *
 * Each row is a single string, `"<operationId> <field>:<kind> ..."`, where a
 * trailing `!` on a field marks it required. The table is split over several
 * files in the package and assembled here, so the client and the MCP server
 * both derive their whole surface from one source.
 */

/** One parsed field of an operation. */
export interface FieldSpec {
  readonly name: string;
  readonly kind: string;
  readonly required: boolean;
}

/** One operation resolved from a table row. */
export interface OperationSpec {
  readonly operationId: string;
  readonly fields: readonly FieldSpec[];
}

/** Parses one compact field descriptor list. */
export function parseFields(spec: string): readonly FieldSpec[] {
  const fields: FieldSpec[] = [];
  for (const token of spec.trim().split(/\s+/)) {
    if (token.length === 0) {
      continue;
    }
    const colon = token.indexOf(":");
    const name = colon < 0 ? token : token.slice(0, colon);
    const tail = colon < 0 ? "" : token.slice(colon + 1);
    fields.push({
      name,
      kind: tail.replace(/!$/, ""),
      required: tail.endsWith("!"),
    });
  }
  return fields;
}

/** Parses one row string into an {@link OperationSpec}. */
export function parseEndpointRow(row: string): OperationSpec {
  const space = row.indexOf(" ");
  const operationId = space < 0 ? row.trim() : row.slice(0, space);
  if (operationId.length === 0) {
    throw new Error(`Malformed endpoint row: ${row}`);
  }
  return { operationId, fields: parseFields(space < 0 ? "" : row.slice(space + 1)) };
}

/** Parses every row of a table, preserving order. */
export function parseEndpointRows(rows: readonly string[]): OperationSpec[] {
  return rows.map(parseEndpointRow);
}

/** `AcceptDirectConnectGatewayAssociationProposal` becomes `acceptDirect...`. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Operation ids of a parsed table, in order. */
export function operationIds(operations: readonly OperationSpec[]): string[] {
  return operations.map((operation) => operation.operationId);
}

/** Operations indexed by operation id. */
export function indexOperations(
  operations: readonly OperationSpec[]
): ReadonlyMap<string, OperationSpec> {
  return new Map(operations.map((operation) => [operation.operationId, operation]));
}

/** The JSON body of `input`: every supplied field, in table order. */
export function bodyParams(
  fields: readonly FieldSpec[],
  input: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const value = input[field.name];
    if (value !== undefined) {
      body[field.name] = value;
    }
  }
  return body;
}

/** Names of the fields an operation declares, in table order. */
export function fieldNames(fields: readonly FieldSpec[]): string[] {
  return fields.map((field) => field.name);
}
