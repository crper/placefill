import { compile, fill } from "../dist/index.mjs";

const fillResult = fill("Hello {{name}}", { name: "Lin" });
const compiledResult = compile("Order {{id}}").render({ id: "A-1" });

if (fillResult.value !== "Hello Lin") {
  throw new Error("browser smoke failed: fill() output mismatch");
}

if (compiledResult.value !== "Order A-1") {
  throw new Error("browser smoke failed: compile().render() output mismatch");
}
