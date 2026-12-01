import { allowedLinkHosts } from "$lib/forms/validation";
import { formFields, isDisplayContent } from "$lib/forms/form";
import type { Field, FileRules, Form, Section } from "$lib/forms/types";

export type { Field, Form, Section };

export type FieldType = Field["type"];

export type Option = NonNullable<Field["options"]>[number];

export type FileField = Required<FileRules>;

export const FILE_TYPES = [
  { label: "PDF", value: "application/pdf" },
  { label: "PNG", value: "image/png" },
  { label: "JPEG", value: "image/jpeg" },
  { label: "Any file", value: "*/*" },
];

export const BYTES_PER_MIB = 1024 * 1024;
export const DEFAULT_FILE_SIZE = 5 * BYTES_PER_MIB;
export const MAX_FILE_SIZE = 25 * BYTES_PER_MIB;

export type FileFields = Record<string, FileField>;

export function normalizeFileFields(form: Form, fileFields: Record<string, FileRules> = {}) {
  const normalized: FileFields = Object.fromEntries(
    Object.entries(fileFields).map(([id, config]) => [
      id,
      {
        types: [...(config.types ?? ["application/pdf"])],
        max_bytes: config.max_bytes ?? DEFAULT_FILE_SIZE,
      },
    ]),
  );

  for (const field of formFields(form)) {
    if (field.type === "file" && !Object.hasOwn(normalized, field.id)) {
      normalized[field.id] = {
        types: ["application/pdf"],
        max_bytes: DEFAULT_FILE_SIZE,
      };
    }
  }

  return normalized;
}

export function isValidFileSize(bytes: number) {
  return Number.isInteger(bytes) && bytes > 0 && bytes <= MAX_FILE_SIZE;
}

/** A problem with a section (`sectionIndex`), one of its rows (`rowIndex`), or a question (`fieldId`). */
export type ValidationError = {
  sectionIndex?: number;
  rowIndex?: number;
  fieldId?: string;
  optionIndex?: number;
  message: string;
};

export function isChoiceType(type: FieldType) {
  return type === "single_choice" || type === "dropdown" || type === "multi_choice";
}

function isValidId(id: string) {
  return /^[a-z][a-z0-9_]{0,63}$/u.test(id);
}

function isValidLabel(label: string) {
  return label.trim() !== "" && Array.from(label).length <= 255;
}

function validateOptions(field: Field) {
  const errors: ValidationError[] = [];
  const options = field.options ?? [];

  if (isChoiceType(field.type)) {
    if (options.length === 0) {
      errors.push({
        fieldId: field.id,
        message: "At least one option is required.",
      });
    }
  } else if (options.length > 0) {
    errors.push({
      fieldId: field.id,
      message: "Only choice questions can have options.",
    });
  }

  const optionIds = new Set<string>();

  for (const [optionIndex, option] of options.entries()) {
    if (!isValidLabel(option.label)) {
      errors.push({
        fieldId: field.id,
        optionIndex,
        message: "Option must use 1 to 255 characters.",
      });
    }

    if (!isValidId(option.id)) {
      errors.push({
        fieldId: field.id,
        optionIndex,
        message: "Invalid option ID.",
      });
    }

    if (optionIds.has(option.id)) {
      errors.push({
        fieldId: field.id,
        optionIndex,
        message: "Duplicate option ID.",
      });
    }

    optionIds.add(option.id);
  }

  return errors;
}

function validateFileField(field: Field, fileFields: FileFields) {
  const errors: ValidationError[] = [];
  const config = fileFields[field.id];

  if (field.type !== "file") {
    if (config !== undefined) {
      errors.push({
        fieldId: field.id,
        message: "Non-file questions cannot have file settings.",
      });
    }

    return errors;
  }

  if (config === undefined) {
    errors.push({
      fieldId: field.id,
      message: "File configuration is missing.",
    });

    return errors;
  }

  if (config.types.length === 0) {
    errors.push({
      fieldId: field.id,
      message: "At least one file type is required.",
    });
  }

  if (!isValidFileSize(config.max_bytes)) {
    errors.push({
      fieldId: field.id,
      message: "File size must be greater than 0 and at most 25 MiB.",
    });
  }

  return errors;
}

function validateSection(section: Section, sectionIndex: number) {
  const errors: ValidationError[] = [];

  if (!isValidLabel(section.title)) {
    errors.push({
      sectionIndex,
      message: "Section title must use 1 to 255 characters.",
    });
  }

  if (Array.from(section.description ?? "").length > 255) {
    errors.push({
      sectionIndex,
      message: "Section description must use at most 255 characters.",
    });
  }

  for (const [rowIndex, row] of section.rows.entries()) {
    if (row.length === 0) {
      errors.push({
        sectionIndex,
        rowIndex,
        message: "Row needs at least one question or text block.",
      });
    } else if (row.length > 1 && row.some((field) => isDisplayContent(field.type))) {
      errors.push({ sectionIndex, rowIndex, message: "Place text blocks on their own row." });
    }
  }

  return errors;
}

export function visibilityChoices(field: Field) {
  if (field.type === "checkbox") {
    return [
      { label: "Checked", value: true },
      { label: "Unchecked", value: false },
    ];
  }

  if (!isChoiceType(field.type)) return [];

  return (field.options ?? []).map((option) => ({ label: option.label, value: option.id }));
}

function validateVisibility(field: Field, earlier: ReadonlyMap<string, Field>): ValidationError[] {
  const rule = field.show_when;
  if (!rule) return [];

  const source = earlier.get(rule.field_id);
  if (source && visibilityChoices(source).some((choice) => choice.value === rule.value)) return [];
  if (
    source?.type === "text" &&
    typeof rule.value === "string" &&
    rule.value.trim() !== "" &&
    rule.value.length <= 255 &&
    !/[\r\n]/u.test(rule.value)
  ) {
    return [];
  }

  return [
    {
      fieldId: field.id,
      message: "Choose an earlier question and the answer that shows this one.",
    },
  ];
}

function validateFieldRules(field: Field) {
  const errors: ValidationError[] = [];
  for (const [unit, limit] of [
    ["word", field.max_words],
    ["character", field.max_characters],
  ] as const) {
    if (typeof limit === "number" && (!Number.isInteger(limit) || limit < 1 || limit > 10_000)) {
      errors.push({ fieldId: field.id, message: `Use a ${unit} limit from 1 to 10,000.` });
    }
  }
  const domain = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/iu;
  if (allowedLinkHosts(field.link_rules).some((host) => !domain.test(host))) {
    errors.push({ fieldId: field.id, message: "Enter domains such as github.com, gitlab.com." });
  }
  return errors;
}

export function validateForm(form: Form, fileFields: FileFields) {
  const errors: ValidationError[] = [];
  const earlier = new Map<string, Field>();

  for (const [sectionIndex, section] of (form.sections ?? []).entries()) {
    errors.push(...validateSection(section, sectionIndex));
  }

  for (const field of (form.sections ?? []).flatMap((section) => section.rows.flat())) {
    const display = isDisplayContent(field.type);
    const maxLength = 10_000;
    if (!field.label.trim() || Array.from(field.label).length > maxLength) {
      const label = field.type === "display_text" ? "Text" : "Question";
      errors.push({
        fieldId: field.id,
        message: `${label} must use 1 to ${maxLength.toLocaleString("en-US")} characters.`,
      });
    }

    if (display && field.required) {
      errors.push({ fieldId: field.id, message: "Display content cannot require an answer." });
    }

    if (!isValidId(field.id)) {
      errors.push({
        fieldId: field.id,
        message: "Invalid question ID.",
      });
    }

    if (earlier.has(field.id)) {
      errors.push({
        fieldId: field.id,
        message: "Duplicate question ID.",
      });
    }

    errors.push(...validateFieldRules(field), ...validateVisibility(field, earlier));
    earlier.set(field.id, field);

    errors.push(...validateOptions(field), ...validateFileField(field, fileFields));
  }

  return errors;
}
