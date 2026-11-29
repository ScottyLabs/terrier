<script lang="ts">
  import { untrack } from "svelte";
  import { toLocalInput, fromLocalInput, browserTimeZone } from "$lib/datetime";
  import type { components } from "$lib/api/schema";
  import FormEditor from "./FormEditor.svelte";
  import { normalizeFileFields, validateForm } from "./form-editor";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import type { Answers } from "$lib/forms/types";

  type Settings = components["schemas"]["Settings"];

  let { mode, initial, onSubmit }: {
    mode: "create" | "edit";
    initial: Settings;
    // returns field errors keyed like "name", or null on success
    onSubmit: (settings: Settings, slug: string) => Promise<Record<string, string> | null>;
  } = $props();

  let slug = $state("");

  // Copy the starting values once; the edit page remounts this form via {#key} after saves/reloads.
  let form = $state(untrack(() => ({
    ...initial,

    application_schema: structuredClone(
      $state.snapshot(initial.application_schema)
    ),
    file_fields: normalizeFileFields(
      initial.application_schema,
      initial.file_fields
    ),

    application_deadline: toLocalInput(initial.application_deadline),
    team_formation_deadline: toLocalInput(initial.team_formation_deadline),
    submission_deadline: toLocalInput(initial.submission_deadline),
  })));

  let errors = $state<Record<string, string>>({});
  let saving = $state(false);
  let showPreview = $state(false);
  let previewAnswers = $state<Answers>({});

  function togglePreview() {
    showPreview = !showPreview;

    if (showPreview) {
      previewAnswers = {};
    }
  }

  function validate() {
    const e: Record<string, string> = {};

    for (const f of ["name", "description", "location", "contact_email"] as const) {
      const v = form[f].trim();

      if (!v || v.length > 255) e[f] = "Use 1 to 255 characters.";
    }

    const email = form.contact_email.trim();

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))
      e.contact_email = "Enter a valid email address, like organizers@example.com.";

    if (mode === "create" && !/^[a-z0-9-]+$/u.test(slug)) e.slug = "Use lowercase letters, numbers, and hyphens.";

    if (!Number.isInteger(form.max_participants) || form.max_participants <= 0)
      e.max_participants = "Use a whole number greater than 0.";

    if (!Number.isInteger(form.max_team_size) || form.max_team_size <= 0 || form.max_team_size > form.max_participants)
      e.max_team_size = "Use a whole number that fits within the participant limit.";
    const [a, t, s] = [form.application_deadline, form.team_formation_deadline, form.submission_deadline];

    if (!a || !t || !s) e.deadlines = "Set all three deadlines.";
    else if (new Date(a) > new Date(t) || new Date(t) > new Date(s))
      e.deadlines = "Set the application, team formation, and submission deadlines in order.";

    if (validateForm(form.application_schema, form.file_fields).length > 0) {
      e.application_schema = "Fix the errors in the application form.";
    }

    return e;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    errors = validate();

    if (Object.keys(errors).length > 0) return;
    saving = true;

    try {
      const result = await onSubmit({
        ...form,
        application_deadline: fromLocalInput(form.application_deadline),
        team_formation_deadline: fromLocalInput(form.team_formation_deadline),
        submission_deadline: fromLocalInput(form.submission_deadline),
      }, slug);

      errors = result ?? {};
    } catch {
      errors = { form: "Couldn't reach the server. Check your connection and try again." };
    } finally {
      saving = false;
    }
  }
</script>

<form onsubmit={submit} novalidate>
  <fieldset>
    <legend>Basics</legend>
    <div class="field" class:wide={mode === "edit"}>
      <label for="name">Name</label>
      <input id="name" bind:value={form.name} />
      {#if errors.name}<p>{errors.name}</p>{/if}
    </div>

    {#if mode === "create"}
      <div class="field">
        <label for="slug">Slug</label>
        <input id="slug" bind:value={slug} />
        {#if errors.slug}<p>{errors.slug}</p>{/if}
      </div>
    {/if}

    <div class="field wide">
      <label for="description">Description ({form.description.length}/255)</label>
      <textarea id="description" bind:value={form.description} maxlength="255"></textarea>
      {#if errors.description}<p>{errors.description}</p>{/if}
    </div>

    <div class="field">
      <label for="location">Location</label>
      <input id="location" bind:value={form.location} />
      {#if errors.location}<p>{errors.location}</p>{/if}
    </div>

    <div class="field">
      <label for="contact_email">Contact email</label>
      <input id="contact_email" type="email" bind:value={form.contact_email} />
      {#if errors.contact_email}<p>{errors.contact_email}</p>{/if}
    </div>
  </fieldset>

  <fieldset>
    <legend>Limits</legend>
    <div class="field">
      <label for="max_team_size">Max team size</label>
      <input id="max_team_size" type="number" min="1" step="1" bind:value={form.max_team_size} />
      {#if errors.max_team_size}<p>{errors.max_team_size}</p>{/if}
    </div>

    <div class="field">
      <label for="max_participants">Max participants</label>
      <input id="max_participants" type="number" min="1" step="1" bind:value={form.max_participants} />
      {#if errors.max_participants}<p>{errors.max_participants}</p>{/if}
    </div>
  </fieldset>

  <fieldset class="three">
    <legend>Deadlines ({browserTimeZone})</legend>
    <div class="field">
      <label for="application_deadline">Applications close</label>
      <input id="application_deadline" type="datetime-local" bind:value={form.application_deadline} />
    </div>
    <div class="field">
      <label for="team_formation_deadline">Teams lock</label>
      <input id="team_formation_deadline" type="datetime-local" bind:value={form.team_formation_deadline} />
    </div>
    <div class="field">
      <label for="submission_deadline">Submissions close</label>
      <input id="submission_deadline" type="datetime-local" bind:value={form.submission_deadline} />
    </div>
    {#if errors.deadlines || errors.application_deadline}<p>{errors.deadlines ?? errors.application_deadline}</p>{/if}
  </fieldset>

  <section>
    <FormEditor
      bind:schema={form.application_schema}
      bind:fileFields={form.file_fields}
    />

    {#if errors.application_schema}
      <p role="alert">{errors.application_schema}</p>
    {/if}
  </section>

  {#if errors.form}<p role="alert">{errors.form}</p>{/if}
  <button type="submit" disabled={saving}>{saving ? "Saving..." : mode === "create" ? "Create" : "Save"}</button>
</form>

<button type="button" onclick={togglePreview}>
    {showPreview ? "Hide preview" : "Preview application form"}
</button>

{#if showPreview}
  <section>
    <h2>Application Form Preview</h2>

    <p>
      This is how applicants will see your application form.
      Preview answers will not be saved.
    </p>

    <FormRenderer
      form={form.application_schema}
      bind:answers={previewAnswers}
      fileRules={form.file_fields}
    />

    <button
      type="button"
      onclick={() => previewAnswers = {}}
    >
      Reset preview
    </button>
  </section>
{/if}