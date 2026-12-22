import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { stamped } from "../scripts/stamp.mjs";

test("sw.js is stamped with the current files (run npm run stamp)", () => {
  assert.equal(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), stamped());
});
