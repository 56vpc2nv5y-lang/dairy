import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function read(path) {
  return readFile(new URL(path, root), "utf8");
}

test("all JSON configuration files are valid", async () => {
  for (const path of ["package.json", "vercel.json", "firebase.json"]) {
    const content = await read(path);
    assert.doesNotThrow(() => JSON.parse(content));
  }
});

test("every front-end element reference exists in the HTML", async () => {
  const [html, app] = await Promise.all([read("index.html"), read("app.js")]);
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const elementReferences = new Set(
    [...app.matchAll(/\belements\.([A-Za-z][A-Za-z0-9]*)/g)].map((match) => match[1])
  );

  const missing = [...elementReferences].filter((id) => !htmlIds.has(id));
  assert.deepEqual(missing, []);
});

test("the browser bundle does not contain the DeepSeek secret name", async () => {
  const browserFiles = await Promise.all([
    read("index.html"),
    read("app.js"),
    read("styles.css")
  ]);

  assert.equal(browserFiles.some((content) => content.includes("DEEPSEEK_API_KEY")), false);
});
