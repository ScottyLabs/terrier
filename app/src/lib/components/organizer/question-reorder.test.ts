import assert from "node:assert/strict";
import { test } from "node:test";
import { moveQuestion } from "./question-reorder.ts";

const field = (id: string) => ({ id, label: id, type: "text" as const, required: false });
const ids = (rows: { id: string }[][]) => rows.map((row) => row.map((question) => question.id));

void test("inserts a question between columns in the same row", () => {
  const form = { sections: [{ title: "First", rows: [[field("a"), field("b"), field("c")]] }] };
  const original = form.sections[0].rows[0][0];

  assert.equal(
    moveQuestion(form, "a", { kind: "column", sectionIndex: 0, rowIndex: 0, fieldIndex: 3 }),
    true,
  );
  assert.deepEqual(ids(form.sections[0].rows), [["b", "c", "a"]]);
  assert.equal(form.sections[0].rows[0][2], original);

  assert.equal(
    moveQuestion(form, "a", { kind: "column", sectionIndex: 0, rowIndex: 0, fieldIndex: 1 }),
    true,
  );
  assert.deepEqual(ids(form.sections[0].rows), [["b", "a", "c"]]);
});

void test("joins another row and removes an empty source row", () => {
  const form = { sections: [{ title: "First", rows: [[field("a")], [field("b"), field("c")]] }] };

  assert.equal(
    moveQuestion(form, "a", { kind: "column", sectionIndex: 0, rowIndex: 1, fieldIndex: 1 }),
    true,
  );
  assert.deepEqual(ids(form.sections[0].rows), [["b", "a", "c"]]);
});

void test("creates a row between existing rows after its source row disappears", () => {
  const form = { sections: [{ title: "First", rows: [[field("a")], [field("b")], [field("c")]] }] };

  assert.equal(moveQuestion(form, "a", { kind: "row", sectionIndex: 0, rowIndex: 2 }), true);
  assert.deepEqual(ids(form.sections[0].rows), [["b"], ["a"], ["c"]]);
});

void test("moves across sections, including into an empty section", () => {
  const form = {
    sections: [
      { title: "First", rows: [[field("a"), field("b")]] },
      { title: "Second", rows: [] as ReturnType<typeof field>[][] },
    ],
  };

  assert.equal(moveQuestion(form, "a", { kind: "row", sectionIndex: 1, rowIndex: 0 }), true);
  assert.deepEqual(ids(form.sections[0].rows), [["b"]]);
  assert.deepEqual(ids(form.sections[1].rows), [["a"]]);
});

void test("rejects invalid targets and ignores unchanged positions", () => {
  const form = { sections: [{ title: "First", rows: [[field("a")], [field("b")]] }] };
  const before = JSON.stringify(form);

  assert.equal(moveQuestion(form, "missing", { kind: "row", sectionIndex: 0, rowIndex: 1 }), false);
  assert.equal(
    moveQuestion(form, "a", { kind: "column", sectionIndex: 0, rowIndex: 2, fieldIndex: 0 }),
    false,
  );
  assert.equal(moveQuestion(form, "a", { kind: "row", sectionIndex: 1, rowIndex: 0 }), false);
  assert.equal(moveQuestion(form, "a", { kind: "row", sectionIndex: 0, rowIndex: 1 }), false);
  assert.equal(
    moveQuestion(form, "a", { kind: "column", sectionIndex: 0, rowIndex: 0, fieldIndex: 1 }),
    false,
  );
  assert.equal(JSON.stringify(form), before);
});
