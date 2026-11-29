import type { Field, Form, FileRules } from "$lib/forms/types";

export type { Field, Form };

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

export function normalizeFileFields(
  form: Form,
  fileFields: Record<string, FileRules> = {},
): FileFields {
  const normalized: FileFields = Object.fromEntries(
    Object.entries(fileFields).map(([id, config]) => [
      id,
      {
        types: [...(config.types ?? ["application/pdf"])],
        max_bytes: config.max_bytes ?? DEFAULT_FILE_SIZE,
      },
    ]),
  );

  for (const field of form.fields ?? []) {
    if (field.type === "file" && !Object.hasOwn(normalized, field.id)) {
      normalized[field.id] = {
        types: ["application/pdf"],
        max_bytes: DEFAULT_FILE_SIZE,
      };
    }
  }

  return normalized;
}

export function isValidFileSize(bytes: number): boolean {
  return Number.isInteger(bytes) && bytes > 0 && bytes <= MAX_FILE_SIZE;
}

export type ValidationError = {
  fieldIndex: number;
  optionIndex?: number;
  message: string;
};

export function isChoiceType(type: FieldType): boolean {
  return type === "single_choice" || type === "multi_choice";
}

function isValidId(id: string): boolean {
  return /^[a-z][a-z0-9_]{0,63}$/u.test(id);
}

function isValidLabel(label: string): boolean {
  return label.trim() !== "" && Array.from(label).length <= 255;
}

function validateOptions(field: Field, fieldIndex: number): ValidationError[] {
  const errors: ValidationError[] = [];
  const options = field.options ?? [];

  if (isChoiceType(field.type)) {
    if (options.length === 0) {
      errors.push({
        fieldIndex,
        message: "At least one option is required.",
      });
    }
  } else if (options.length > 0) {
    errors.push({
      fieldIndex,
      message: "Only choice questions can have options.",
    });
  }

  const optionIds = new Set<string>();

  for (const [optionIndex, option] of options.entries()) {
    if (!isValidLabel(option.label)) {
      errors.push({
        fieldIndex,
        optionIndex,
        message: "Option must use 1 to 255 characters.",
      });
    }

    if (!isValidId(option.id)) {
      errors.push({
        fieldIndex,
        optionIndex,
        message: "Invalid option ID.",
      });
    }

    if (optionIds.has(option.id)) {
      errors.push({
        fieldIndex,
        optionIndex,
        message: "Duplicate option ID.",
      });
    }

    optionIds.add(option.id);
  }

  return errors;
}

function validateFileField(
  field: Field,
  fieldIndex: number,
  fileFields: FileFields,
): ValidationError[] {
  const errors: ValidationError[] = [];
  const config = fileFields[field.id];

  if (field.type !== "file") {
    if (config !== undefined) {
      errors.push({
        fieldIndex,
        message: "Non-file questions cannot have file settings.",
      });
    }

    return errors;
  }

  if (config === undefined) {
    errors.push({
      fieldIndex,
      message: "File configuration is missing.",
    });

    return errors;
  }

  if (config.types.length === 0) {
    errors.push({
      fieldIndex,
      message: "At least one file type is required.",
    });
  }

  if (!isValidFileSize(config.max_bytes)) {
    errors.push({
      fieldIndex,
      message: "File size must be greater than 0 and at most 25 MiB.",
    });
  }

  return errors;
}

export function validateForm(form: Form, fileFields: FileFields): ValidationError[] {
  const errors: ValidationError[] = [];
  const fieldIds = new Set<string>();

  for (const [fieldIndex, field] of (form.fields ?? []).entries()) {
    if (!isValidLabel(field.label)) {
      errors.push({
        fieldIndex,
        message: "Question must use 1 to 255 characters.",
      });
    }

    if (!isValidId(field.id)) {
      errors.push({
        fieldIndex,
        message: "Invalid question ID.",
      });
    }

    if (fieldIds.has(field.id)) {
      errors.push({
        fieldIndex,
        message: "Duplicate question ID.",
      });
    }

    fieldIds.add(field.id);

    errors.push(...validateOptions(field, fieldIndex));
    errors.push(...validateFileField(field, fieldIndex, fileFields));
  }

  return errors;
}
