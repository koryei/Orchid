/**
 * Compile-time view of the table-driven SDK surface: the camelCase method
 * names and their result types are computed from the literal endpoint table,
 * so no method is ever declared by hand.
 */
import type { ENDPOINT_ROWS } from "./endpoints";

/** One row of the endpoint table. */
export type Row = (typeof ENDPOINT_ROWS)[number];

/** Union of every operation id in the endpoint table. */
export type OperationId = Row[2];

/** `Deployments` -> `deployments`. */
export type LowerFirst<S extends string> = S extends `${infer Head}${infer Rest}`
  ? `${Lowercase<Head>}${Rest}`
  : S;

/** `List` -> `List` (first character upper-cased). */
export type UpperFirst<S extends string> = S extends `${infer Head}${infer Rest}`
  ? `${Uppercase<Head>}${Rest}`
  : S;

/** `Group_Action` -> `groupAction`. */
export type MethodName<Id extends string> = Id extends `${infer Group}_${infer Action}`
  ? `${LowerFirst<Group>}${UpperFirst<Action>}`
  : Id;

/** Result type of one operation, derived from its HTTP method. */
export type ResultOf<Method extends string> = Method extends "HEAD"
  ? boolean
  : Method extends "DELETE"
    ? Record<string, unknown> | undefined
    : Record<string, unknown>;

/** One callable SDK operation. */
export type OperationMethod<Result = unknown> = (...args: unknown[]) => Promise<Result>;

/** Every SDK method, keyed by its camelCase method name. */
export type OperationMethods = {
  [R in Row as MethodName<R[2]>]: OperationMethod<ResultOf<R[0]>>;
};
