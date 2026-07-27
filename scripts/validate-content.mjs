import { access } from "node:fs/promises";

const contentDirectory = new URL("../content/", import.meta.url);

try {
  await access(contentDirectory);
} catch {
  console.error(
    "[validate:content] content/ が見つかりません。リポジトリルートから実行してください（スキーマ検証本体は DEV-648）。",
  );
  process.exit(1);
}

console.log(
  "validate:content scaffold gate passed (schema validation is implemented by DEV-648).",
);
