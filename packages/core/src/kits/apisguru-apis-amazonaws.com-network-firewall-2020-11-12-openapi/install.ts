/**
 * Installs the generated operation methods onto a client prototype.
 *
 * One method per operation id keeps the public surface fully typed while the
 * implementation stays a single shared request pipeline.
 */
import type {
  JsonObject,
  RequestOptions,
  TableClient,
  TableInvoke,
  TableRow,
} from "./transport";

/** Installs one prototype method per operation id of a table. */
export function installOperations(prototype: object, rows: readonly TableRow[]): void {
  const target = prototype as unknown as Record<string, TableInvoke>;
  for (const row of rows) {
    const name = `${row.operationId.charAt(0).toLowerCase()}${row.operationId.slice(1)}`;
    const paginated = row.paginated === true;
    target[name] = function (
      this: TableClient,
      body?: JsonObject,
      options?: RequestOptions
    ): Promise<JsonObject> {
      return this.request(row.operationId, body, options, paginated);
    };
  }
}
