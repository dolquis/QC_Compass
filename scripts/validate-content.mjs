import { access } from "node:fs/promises";

await access(new URL("../content/", import.meta.url));

console.log(
  "validate:content scaffold gate passed (schema validation is implemented by DEV-648).",
);
