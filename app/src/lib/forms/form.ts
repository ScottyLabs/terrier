import type { Field, Form } from "./types";

export function isDisplayContent(type: Field["type"]) {
  return type === "display_text";
}

/** List every question on the form in display order. */
export function formFields(form: Form): Field[] {
  return (form.sections ?? [])
    .flatMap((section) => section.rows.flat())
    .filter((field) => !isDisplayContent(field.type));
}
