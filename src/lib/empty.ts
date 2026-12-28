/** Stands in for a Node module that a dependency names but never uses in browsers. */
export function runInThisContext(): never { throw new Error("Not available in browsers"); }
export default { runInThisContext };
