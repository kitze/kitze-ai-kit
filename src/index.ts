/**
 * Root entrypoint re-exporting `./catalog` only, so server and non-React
 * consumers never pull React into their bundle.
 *
 * For React streaming UI primitives, import from `@kitze/ai-kit/react`.
 */
export * from "./catalog/index";
