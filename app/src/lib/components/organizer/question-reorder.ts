import type { components } from "../../api/schema.d.ts";

type Form = components["schemas"]["Form"];
type Rows = NonNullable<Form["sections"]>[number]["rows"];

function findQuestion(sections: NonNullable<Form["sections"]>, fieldId: string) {
  for (const [sectionIndex, section] of sections.entries()) {
    for (const [rowIndex, row] of section.rows.entries()) {
      const fieldIndex = row.findIndex((field) => field.id === fieldId);
      if (fieldIndex >= 0) return { sectionIndex, rowIndex, fieldIndex };
    }
  }

  return null;
}

function canMove(
  target: QuestionDrop,
  destinationRows: Rows,
  sourceRows: Rows,
  sourceRowIndex: number,
  sourceFieldIndex: number,
) {
  if (target.kind === "row") {
    if (target.rowIndex < 0 || target.rowIndex > destinationRows.length) return false;
    return (
      sourceRows !== destinationRows ||
      sourceRows[sourceRowIndex].length !== 1 ||
      (target.rowIndex !== sourceRowIndex && target.rowIndex !== sourceRowIndex + 1)
    );
  }

  const targetRow = destinationRows[target.rowIndex];
  if (targetRow === undefined || target.fieldIndex < 0 || target.fieldIndex > targetRow.length) {
    return false;
  }
  return (
    targetRow !== sourceRows[sourceRowIndex] ||
    (target.fieldIndex !== sourceFieldIndex && target.fieldIndex !== sourceFieldIndex + 1)
  );
}

export type QuestionDrop =
  | { kind: "row"; sectionIndex: number; rowIndex: number }
  | { kind: "column"; sectionIndex: number; rowIndex: number; fieldIndex: number };

/** Move an existing question without changing its ID, settings, or answer key. */
export function moveQuestion(form: Form, fieldId: string, target: QuestionDrop): boolean {
  const sections = form.sections ?? [];
  const destination = sections[target.sectionIndex];
  const source = findQuestion(sections, fieldId);
  if (destination === undefined || source === null) return false;

  const sourceRows = sections[source.sectionIndex].rows;
  const sourceRowIndex = source.rowIndex;
  const sourceRow = sourceRows[sourceRowIndex];
  const sourceFieldIndex = source.fieldIndex;
  if (!canMove(target, destination.rows, sourceRows, sourceRowIndex, sourceFieldIndex))
    return false;

  const [field] = sourceRow.splice(sourceFieldIndex, 1);
  const removedRow = sourceRow.length === 0;
  if (removedRow) sourceRows.splice(sourceRowIndex, 1);

  if (target.kind === "row") {
    const shifted =
      removedRow && sourceRows === destination.rows && sourceRowIndex < target.rowIndex;
    destination.rows.splice(target.rowIndex - Number(shifted), 0, [field]);
  } else {
    const targetRow =
      destination.rows[
        target.rowIndex -
          Number(removedRow && sourceRows === destination.rows && sourceRowIndex < target.rowIndex)
      ];
    const shifted = targetRow === sourceRow && sourceFieldIndex < target.fieldIndex;
    targetRow.splice(target.fieldIndex - Number(shifted), 0, field);
  }

  return true;
}
