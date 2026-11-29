import type { components } from "$lib/api/schema";
import type { FileRules } from "$lib/forms/types";
import type { Form } from "./form-editor";

/** Upload rules keyed by question ID, as stored in the hackathon settings. */
export type FileFields = NonNullable<components["schemas"]["Settings"]["file_fields"]>;

/** The server's rule for a file question with no rule of its own: PDFs up to 5 MB. */
export const DEFAULT_FILE_RULE: FileRules = {
  types: ["application/pdf"],
  max_bytes: 5 * 1024 * 1024,
};

/**
 * Upload rules to save with `form`. The server requires file questions to be exactly the
 * questions with a rule in `file_fields`, keyed by question ID. New file questions get the
 * default rule and a question changed away from "file" loses its rule. Rules for deleted
 * questions are kept, so files already attached to applications stay valid.
 */
export function withFileRules(form: Form, existing: FileFields | undefined) {
  // An omitted `file_fields` means the server's default, a rule for `resume`.
  const rules: FileFields = { ...(existing ?? { resume: DEFAULT_FILE_RULE }) };

  for (const field of form.fields) {
    if (field.type === "file") rules[field.id] ??= DEFAULT_FILE_RULE;
    else delete rules[field.id];
  }

  return rules;
}
