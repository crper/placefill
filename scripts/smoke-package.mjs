import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const esm = await import("../dist/index.mjs");
const cjs = require("../dist/index.cjs");

assertExports("esm", esm);
assertExports("cjs", cjs);

const esmFill = esm.fill("Hello {{name}}", { name: "Lin" });
const cjsFill = cjs.fill("Hello {{name}}", { name: "Lin" });

if (esmFill.value !== "Hello Lin" || cjsFill.value !== "Hello Lin") {
  throw new Error("package smoke failed: fill() output mismatch");
}

const esmCompiled = esm.compile("Order {{id}}");
const cjsCompiled = cjs.compile("Order {{id}}");

if (esmCompiled.render({ id: "A-1" }).value !== "Order A-1") {
  throw new Error("package smoke failed: ESM compile().render() mismatch");
}

if (cjsCompiled.render({ id: "A-1" }).value !== "Order A-1") {
  throw new Error("package smoke failed: CJS compile().render() mismatch");
}

console.log("package smoke passed");

function assertExports(label, mod) {
  if (typeof mod.compile !== "function") {
    throw new Error(`package smoke failed: ${label} compile export missing`);
  }

  if (typeof mod.fill !== "function") {
    throw new Error(`package smoke failed: ${label} fill export missing`);
  }

  if (typeof mod.FillError !== "function") {
    throw new Error(`package smoke failed: ${label} FillError export missing`);
  }
}
