/**
 * Merge helper: joins a declared method interface with a class instance type.
 * Used so a table-driven class can expose a fully typed method surface.
 */
export type Merge<Base, Surface> = Base & Surface;
