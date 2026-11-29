import type { Field, Form } from "./types";

/** List every question on the form in display order. */
export function formFields(form: Form): Field[] {
  return (form.sections ?? []).flatMap((section) => section.rows.flat());
}
