import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeScrollDelta } from "./drag-scroll.ts";

void test("scrolls toward nearby and out-of-bounds edges", () => {
  assert.equal(edgeScrollDelta(50, 0, 400), -4);
  assert.equal(edgeScrollDelta(350, 0, 400), 4);
  assert.equal(edgeScrollDelta(-100, 0, 400), -16);
  assert.equal(edgeScrollDelta(500, 0, 400), 16);
});

void test("does not scroll in the middle of the viewport", () => {
  assert.equal(edgeScrollDelta(200, 0, 400), 0);
  assert.equal(edgeScrollDelta(50, 0, 100), 0);
});
