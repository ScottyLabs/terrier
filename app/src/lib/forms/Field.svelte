<script lang="ts">
  import FormattedText from "./FormattedText.svelte";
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
  <FormattedText text={field.label} />{#if field.required}<span class="mark" aria-hidden="true">{" *"}</span><span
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
      <div class="upload-panel">
        {#if attached}
          <p class="attachment">
            <span>Attached file</span>
            <a href={attached.href} target="_blank" rel="noopener">{attached.filename}</a>
          </p>
        {:else if text}
          <p class="attachment">A file is attached.</p>
        {/if}
        {#if upload}
          <div class="upload-actions">
            <span class="file-picker" class:disabled={readonly || uploading}>
              <span aria-hidden="true">{uploading ? "Uploading..." : text ? "Replace file" : "Choose file"}</span>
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
            </span>
            {#if fileHint}<p class="file-hint" id={hintId}>{fileHint}</p>{/if}
          </div>
          {#if uploading}<span class="visually-hidden" role="status">Uploading file</span>{/if}
        {:else if !text}
          <p class="file-hint">File upload is unavailable here.</p>
        {/if}
      </div>
    {:else}
      <input
        {id}
        type={field.type === "email"
        ? "email"
        : field.type === "url"
        ? "url"
        : "text"}
        autocomplete={field.type === "text" ? "off" : undefined}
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

  .upload-panel {
    display: grid;
    gap: .75rem;
    margin-top: .5rem;
    padding: .875rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }

  .upload-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: .5rem .875rem;
  }

  .file-picker {
    position: relative;
    display: inline-grid;
    place-items: center;
    min-height: 2.75rem;
    padding: .5rem .875rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 600;
  }

  .file-picker:not(.disabled):hover {
    background: var(--accent-soft);
  }

  .file-picker:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .file-picker.disabled {
    opacity: .65;
  }

  .file-picker input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .file-picker input:disabled {
    cursor: default;
  }

  .attachment,
  .file-hint {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .attachment span,
  .file-hint {
    color: var(--text-muted);
    font-size: .875rem;
  }

  .attachment span {
    display: block;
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
