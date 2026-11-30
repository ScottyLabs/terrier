<script lang="ts">
  import { answerNumber, answerText } from "./answers";
  import type {
    Answer,
    AttachedFile,
    Field,
    FileRules,
    Upload,
  } from "./types";

  let {
    field,
    value = $bindable(),
    error,
    readonly = false,
    upload,
    files = {},
    rules,
  }: {
    field: Field;
    value: Answer | null | undefined;
    error?: string;
    readonly?: boolean;
    upload?: Upload;
    files?: Record<string, AttachedFile>;
    rules?: FileRules;
  } = $props();

  const id = $derived(`field-${field.id}`);
  const errorId = $derived(`${id}-error`);
  const hintId = $derived(`${id}-hint`);
  const offered = $derived(new Set((field.options ?? []).map((option) => option.id)));
  const anyType = $derived(rules?.types?.includes("*/*") ?? false);
  const accept = $derived(anyType ? undefined : rules?.types?.join(","));
  const fileHint = $derived(rules ? describeRules(rules) : null);
  const text = $derived(answerText(value));
  const chosen = $derived(Array.isArray(value) ? value : []);
  const attached = $derived(field.type === "file" && text ? (files[text] ?? null) : null);

  let uploading = $state(false);
  let uploadError = $state<string | null>(null);

  /** Sizes are rounded down, so a file of the size shown is always accepted. */
  function fileSize(bytes: number) {
    return bytes < 1_048_576
      ? `${Math.floor(bytes / 1024)} KB`
      : `${Math.floor(bytes / 104_857.6) / 10} MB`;
  }

  function describeRules(fileRules: FileRules) {
    const kinds = anyType
      ? "Any file type"
      : (fileRules.types ?? [])
        .map((kind) => kind.split("/").at(-1)?.toUpperCase() ?? kind)
        .join(", ");

    return fileRules.max_bytes === undefined
      ? `${kinds}.`
      : `${kinds}, up to ${fileSize(fileRules.max_bytes)}.`;
  }

  async function chooseFile(input: HTMLInputElement) {
    const file = input.files?.[0];

    if (!file || !upload) {
      return;
    }

    if (rules?.max_bytes !== undefined && file.size > rules.max_bytes) {
      uploadError = `Choose a file up to ${fileSize(rules.max_bytes)}.`;
      input.value = "";

      return;
    }

    uploading = true;
    uploadError = null;

    try {
      value = await upload(field, file);
    } catch (failure) {
      uploadError = failure instanceof Error
        ? failure.message
        : "The file could not be uploaded. Try again.";
    } finally {
      uploading = false;
      input.value = "";
    }
  }

  /** Choices for removed options are dropped on the next change, since they cannot be submitted. */
  function toggle(option: string, checked: boolean) {
    const kept = chosen.filter((choice) => choice !== option && offered.has(choice));
    value = checked ? [...kept, option] : kept;
  }

  function readNumber(input: HTMLInputElement) {
    return input.value === "" ? null : input.valueAsNumber;
  }
</script>

{#snippet title()}
  {field.label}{#if field.required}<span class="mark" aria-hidden="true">{" *"}</span><span
      class="visually-hidden">{" (required)"}</span
    >{/if}
{/snippet}

<div class="field">
  {#if field.type === "checkbox"}
    <label>
      <input
        {id}
        type="checkbox"
        checked={value === true}
        disabled={readonly}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onchange={(event) => (value = event.currentTarget.checked)}
      />
      {@render title()}
    </label>
  {:else if field.type === "single_choice" || field.type === "multi_choice"}
    <!-- Radio buttons cannot be marked invalid one by one, so their group is. -->
    <fieldset
      role={field.type === "single_choice" ? "radiogroup" : undefined}
      aria-invalid={field.type === "single_choice" ? Boolean(error) : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend>{@render title()}</legend>
      {#each field.options ?? [] as option (option.id)}
        <label>
          {#if field.type === "single_choice"}
            <input
              type="radio"
              name={id}
              value={option.id}
              checked={value === option.id}
              disabled={readonly}
              onchange={() => (value = option.id)}
            />
          {:else}
            <input
              type="checkbox"
              value={option.id}
              checked={chosen.includes(option.id)}
              disabled={readonly}
              aria-invalid={Boolean(error)}
              onchange={(event) =>
              toggle(option.id, event.currentTarget.checked)}
            />
          {/if}
          {option.label}
        </label>
      {/each}
    </fieldset>
  {:else}
    <label for={id}>{@render title()}</label>
    {#if field.type === "long_text"}
      <textarea
        {id}
        rows="5"
        maxlength="10000"
        value={text}
        readonly={readonly}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        oninput={(event) => (value = event.currentTarget.value)}
      ></textarea>
    {:else if field.type === "number" || field.type === "integer"}
      <input
        {id}
        type="number"
        step={field.type === "integer" ? "1" : "any"}
        inputmode={field.type === "integer" ? "numeric" : "decimal"}
        value={answerNumber(value)}
        readonly={readonly}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        oninput={(event) => (value = readNumber(event.currentTarget))}
      />
    {:else if field.type === "file"}
      {#if attached}
        <p>
          Attached: <a href={attached.href} download>{attached.filename}</a>
        </p>
      {:else if text}
        <p>A file is attached.</p>
      {/if}
      {#if upload}
        {#if fileHint}<p id={hintId}>{fileHint}</p>{/if}
        <input
          {id}
          type="file"
          {accept}
          disabled={readonly || uploading}
          aria-invalid={Boolean(error || uploadError)}
          aria-describedby={[
            fileHint ? hintId : "",
            error || uploadError ? errorId : "",
          ].join(" ").trim() || undefined}
          onchange={(event) => chooseFile(event.currentTarget)}
        />
        {#if uploading}<p role="status">Uploading...</p>{/if}
      {:else}
        <p>File upload is not available here.</p>
      {/if}
    {:else}
      <input
        {id}
        type={field.type === "email"
        ? "email"
        : field.type === "url"
        ? "url"
        : "text"}
        maxlength={field.type === "text" ? 255 : undefined}
        value={text}
        readonly={readonly}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        oninput={(event) => (value = event.currentTarget.value)}
      />
    {/if}
  {/if}
  {#if error || uploadError}
    <p id={errorId} class="error">{uploadError ?? error}</p>
  {/if}
</div>

<style>
  .field {
    margin-block: 1rem;
  }
  .error {
    color: var(--error);
  }
  fieldset {
    border: none;
    padding: 0;
  }
  label {
    display: block;
  }
  .mark {
    color: var(--error);
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
