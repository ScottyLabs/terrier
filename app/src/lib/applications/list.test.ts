import assert from "node:assert/strict";
import { test } from "node:test";
import { updateApplication, withStatus } from "./list.ts";

const application = (id: string, status: string) => ({
  id,
  status,
  user_id: `user-${id}`,
  applicant: { display_name: id, email: `${id}@example.com` },
  data: {},
  files: [],
  version: 1,
});
const ids = (applications: { id: string }[]) => applications.map(({ id }) => id);

const listed = [
  application("a", "pending"),
  application("b", "pending"),
  application("c", "pending"),
];

void test("updates an application in place when unfiltered", () => {
  const updated = withStatus(updateApplication(listed, application("b", "accepted")), "");

  assert.deepEqual(ids(updated), ["a", "b", "c"]);
  assert.equal(updated[1].status, "accepted");
  assert.equal(listed[1].status, "pending");
});

void test("hides an application that leaves the filter and restores its position when it returns", () => {
  const accepted = listed.map(({ id }) => application(id, "accepted"));
  const rejected = updateApplication(accepted, application("b", "rejected"));
  assert.deepEqual(ids(withStatus(rejected, "accepted")), ["a", "c"]);

  const restored = updateApplication(rejected, application("b", "accepted"));
  assert.deepEqual(ids(withStatus(restored, "accepted")), ["a", "b", "c"]);
});

void test("ignores an application that isn't listed", () => {
  assert.deepEqual(updateApplication(listed, application("d", "accepted")), listed);
});
