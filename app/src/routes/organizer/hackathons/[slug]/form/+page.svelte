<script lang="ts">
  import { beforeNavigate } from "$app/navigation";
  import { onMount, untrack } from "svelte";
  import { api } from "$lib/api/client";
  import type { components } from "$lib/api/schema";
  import FormEditor from "$lib/components/organizer/FormEditor.svelte";
  import { normalizeFileFields, validateForm } from "$lib/components/organizer/form-editor";
  import { openPreviewChannel, previewWindowName } from "$lib/components/organizer/preview-channel";
  import type { PageProps } from "./$types";

  type Hackathon = components["schemas"]["Hackathon"];

  let { data }: PageProps = $props();
  let hackathon = $state<Hackathon>(untrack(() => data.hackathon));

  function toDraft(settings: Hackathon["settings"]) {
    return {
      form: structuredClone($state.snapshot(settings.application_schema)),
      fileRules: normalizeFileFields(settings.application_schema, settings.file_fields),
    };
  }

  let draft = $state(untrack(() => toDraft(data.hackathon.settings)));
  let saved = $state(untrack(() => JSON.stringify(draft)));

  const errorCount = $derived(validateForm(draft.form, draft.fileRules).length);
  const dirty = $derived(JSON.stringify(draft) !== saved);
  let saving = $state(false);

  // Problems the server found that the editor's own checks don't cover.
  let serverErrors = $state<string[]>([]);

  let toast = $state<{ text: string; kind: "success" | "error" } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  function showToast(text: string, kind: "success" | "error") {
    toast = { text, kind };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), 4000);
  }

  let conflictDialog: HTMLDialogElement | undefined = $state();
  let conflictMessage = $state("");
  let reloading = $state(false);
  let reloadError = $state("");

  function load(fresh: Hackathon) {
    hackathon = fresh;
    draft = toDraft(fresh.settings);
    saved = JSON.stringify(draft);
    serverErrors = [];
  }

  // Server error keys look like `settings.application_schema.sections[0].rows[1][2].type`.
  function describeErrors(fields: Record<string, string> | undefined) {
    return Object.entries(fields ?? {}).map(([key, message]) => {
      const place = /application_schema\.sections\[(\d+)\](?:\.rows\[(\d+)\](?:\[(\d+)\])?)?/u.exec(key);

      if (!place) return message;

      const [, section, row, question] = place;
      const parts = [`Section ${Number(section) + 1}`];

      if (row !== undefined) parts.push(`row ${Number(row) + 1}`);
      if (question !== undefined) parts.push(`question ${Number(question) + 1}`);

      return `${parts.join(", ")}: ${message}`;
    });
  }

  async function save() {
    if (errorCount > 0 || saving) return;
    saving = true;
    serverErrors = [];

    try {
      const { form, fileRules } = $state.snapshot(draft);

      const { data: result, error: err, response } = await api.PATCH("/api/hackathons/{slug}", {
        params: { path: { slug: hackathon.slug } },
        // Send the other settings unchanged so this page only edits the form.
        body: {
          version: hackathon.version,
          settings: {
            ...hackathon.settings,
            application_schema: form,
            file_fields: fileRules,
          },
        },
      });

      if (result) {
        load(result);
        showToast("Application form saved.", "success");
      } else if (response.status === 422) {
        serverErrors = describeErrors(err?.fields);
        showToast("The server didn't accept the form. See the problems below.", "error");
      } else if (response.status === 409) {
        conflictMessage = err?.message ?? "Someone else changed this hackathon.";
        reloadError = "";
        conflictDialog?.showModal();
      } else if (response.status === 403) {
        showToast("You don't have permission to edit this hackathon.", "error");
      } else {
        showToast(err?.message ?? "Couldn't save. Try again.", "error");
      }
    } catch {
      showToast("Couldn't reach the server. Check your connection and try again.", "error");
    } finally {
      saving = false;
    }
  }

  async function reload() {
    if (reloading) return;

    reloading = true;
    reloadError = "";

    try {
      const { data: fresh, error: err } = await api.GET("/api/hackathons/{slug}", {
        params: { path: { slug: hackathon.slug } },
      });

      if (fresh) {
        load(fresh);
        conflictDialog?.close();
        showToast("Loaded the latest version.", "success");
      } else {
        reloadError = err?.message ?? "Couldn't reload. Try again.";
      }
    } catch {
      reloadError = "Couldn't reach the server. Check your connection and try again.";
    } finally {
      reloading = false;
    }
  }

  // Full preview: a separate window on the same origin that shows the draft
  // live through a BroadcastChannel, including unsaved changes.
  let channel: ReturnType<typeof openPreviewChannel> | undefined;

  onMount(() => {
    channel = openPreviewChannel(hackathon.slug, (message) => {
      if (message.type === "hello") channel?.send({ type: "draft", ...$state.snapshot(draft) });
    });

    return () => {
      channel?.send({ type: "closed" });
      channel?.close();
      channel = undefined;
    };
  });

  // $state.snapshot reads the whole draft, so any edit re-sends it.
  $effect(() => {
    const snapshot = $state.snapshot(draft);
    channel?.send({ type: "draft", ...snapshot });
  });

  function openFullPreview() {
    window.open(
      `/organizer/hackathons/${hackathon.slug}/form/preview/`,
      previewWindowName(hackathon.slug),
      "popup,width=720,height=900",
    );
  }

  // Warn before leaving with unsaved questions.
  beforeNavigate(({ cancel, willUnload }) => {
    if (dirty && !willUnload && !window.confirm("Leave without saving your form changes?")) cancel();
  });
</script>

<svelte:window
  onbeforeunload={(event) => {
    if (dirty) event.preventDefault();
  }}
/>

<div class="form-page">
  <fieldset class="editor-column" disabled={saving} aria-label="Form editor">
    <FormEditor bind:schema={draft.form} bind:fileFields={draft.fileRules} />
  </fieldset>


</div>

<div class="save-bar">
  <div>
    <p role="status">
      {#if errorCount > 0}
        Fix {errorCount} {errorCount === 1 ? "problem" : "problems"} before saving.
      {:else if dirty}
        Unsaved changes.
      {:else}
        All changes saved.
      {/if}
    </p>
    {#if serverErrors.length > 0}
      <ul class="server-errors" role="alert">
        {#each serverErrors as message (message)}<li>{message}</li>{/each}
      </ul>
    {/if}
  </div>
  <div class="save-actions">
  <button type="button" class="secondary" onclick={openFullPreview}>Preview form</button>
  <button type="button" onclick={save} disabled={saving || !dirty || errorCount > 0}>
    {saving ? "Saving..." : "Save form"}
  </button>
  </div>
</div>

{#if toast}
  <div class="toast" class:error={toast.kind === "error"} role={toast.kind === "error" ? "alert" : "status"}>
    {toast.text}
  </div>
{/if}

<dialog
  bind:this={conflictDialog}
  class="modal"
  aria-labelledby="form-conflict-title"
  oncancel={(event) => {
    if (reloading) event.preventDefault();
  }}
>
  <h2 id="form-conflict-title">Couldn't save your changes</h2>
  <p>{conflictMessage} Reloading shows the latest version and discards your unsaved edits.</p>
  {#if reloadError}
    <p role="alert">{reloadError}</p>
  {/if}
  <div class="actions">
    <button type="button" class="secondary" onclick={() => conflictDialog?.close()} disabled={reloading}>
      Keep editing
    </button>
    <button type="button" onclick={reload} disabled={reloading}>
      {reloading ? "Reloading..." : "Reload"}
    </button>
  </div>
</dialog>

<style>
  .form-page .editor-column {
    display: block;
    min-inline-size: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
  }

  .editor-column :global(fieldset) {
    grid-template-columns: minmax(0, 1fr);
  }

  .editor-column :global(button) {
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
  }

  .editor-column :global(fieldset > button) {
    justify-self: start;
    margin: 0.75rem 0.5rem 0 0;
  }

  .editor-column :global(label:has(> input[type="checkbox"])) {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .editor-column :global(input[type="checkbox"]) {
    display: inline-block;
    width: auto;
    min-height: 0;
    margin: 0;
  }

  .editor-column :global(h4) {
    margin: 1rem 0 0;
  }

  .save-bar {
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 2rem;
    padding: 1rem 0;
    border-top: 1px solid var(--border);
    background: var(--bg);
  }

  .save-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    justify-content: flex-end;
  }

  .save-bar p {
    margin: 0;
  }

  .server-errors {
    margin: 0.5rem 0 0;
    padding-left: 1.25rem;
    color: var(--error);
    font-size: 0.875rem;
  }

</style>
