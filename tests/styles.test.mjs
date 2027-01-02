import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import postcss from "postcss";

test("global stylesheets do not override each other's keyframes", async () => {
  const styles = new URL("../styles/", import.meta.url);
  const owners = new Map();
  for (const file of await readdir(styles)) {
    if (!file.endsWith(".css") || file.endsWith(".module.css")) continue;
    const css = postcss.parse(await readFile(new URL(file, styles), "utf8"));
    css.walkAtRules("keyframes", ({ params: name }) => {
      const owner = owners.get(name);
      assert.ok(!owner || owner === file, `@keyframes ${name} is defined in both ${owner} and ${file}`);
      owners.set(name, file);
    });
  }
});
