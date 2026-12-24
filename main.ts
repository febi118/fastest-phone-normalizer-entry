// Thin entrypoint: the real implementation lives in sol.mjs so Node's
// type-stripping stays cheap and the hot path runs as plain JavaScript.
import "./sol.mjs";
