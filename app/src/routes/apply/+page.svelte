<script lang="ts">
  import { onMount } from "svelte";
  import { ApplicationEditor } from "$lib/applications/editor.svelte";
  import { fetchApplication, OFFLINE } from "$lib/applications/requests";
  import ApplicantPage from "$lib/applications/ApplicantPage.svelte";
  import ApplicationSteps from "$lib/applications/ApplicationSteps.svelte";
  import { uploadFile } from "$lib/applications/upload";
  import { loadSession, loginUrl } from "$lib/auth";
  import { canonicalAnswer, canonicalAnswers } from "$lib/forms/answers";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import type { AttachedFile, Field } from "$lib/forms/types";

  let loading = $state(true);
  let problem = $state<string | null>(null);

  /** Set when nobody was signed in on load. Signing out later is tracked by the editor. */
  let signedOut = $state(false);
  let editor = $state<ApplicationEditor | null>(null);
  let submitting = $state(false);
  let uploadsInFlight = $state(0);
  let signingIn = false;

  const application = $derived(editor?.application ?? null);
  const status = $derived(editor?.status ?? null);
  const decided = $derived(status !== null && status !== "pending");

  // Reviewers see the submitted revision, so a locked application shows it rather than the draft.
  const lockedAnswers = $derived(status === null ? (application?.draft_data ?? {}) : (application?.data ?? {}));

  const unsubmittedChanges = $derived(
    editor !== null && status === "pending" &&
      canonicalAnswers(editor.answers) !== canonicalAnswers(application?.data ?? {}),
  );

  const shownErrors = $derived(
    Object.fromEntries(
      Object.entries(editor?.errors ?? {})
        .filter(([key, error]) => canonicalAnswer(editor?.answers[key]) === error.answer)
        .map(([key, error]) => [key, error.message]),
    ),
  );

  const files = $derived(
    Object.fromEntries(
      (application?.files ?? []).map((file) => [
        file.id,
        {
          filename: file.filename,
          href: `/api/hackathons/${encodeURIComponent(editor?.slug ?? "")}/applications/${application?.user_id ?? ""}/files/${file.id}`,
        } satisfies AttachedFile,
      ]),
    ),
  );

  const pill = $derived.by(() => {
    switch (status) {
      case null:
        return { label: "Draft", kind: "neutral" };
      case "pending":
        return { label: "Under review", kind: "warning" };
      case "accepted":
        return { label: "Accepted", kind: "success" };
      case "waitlisted":
        return { label: "Waitlisted", kind: "" };
      case "rejected":
        return { label: "Not accepted", kind: "neutral" };
      default:
        return { label: status, kind: "neutral" };
    }
  });

  function date(value: string | null | undefined) {
    return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  }

  function leave(event: BeforeUnloadEvent) {
    // Answers kept while signed out last only as long as this tab, so closing it still warns.
    if (editor?.editable && !signingIn && editor.saveState !== "saved") {
      event.preventDefault();
    }
  }

  function visibility() {
    if (!editor?.editable || editor.signedOut) {
      return;
    }

    if (document.visibilityState === "visible") {
      void editor.sync();
    } else if (editor.saveState === "unsaved") {
      void editor.persist(false);
    }
  }

  onMount(() => {
    void load();
    addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", visibility);

    return () => {
      removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", visibility);
    };
  });

  async function load() {
    const slug = new URLSearchParams(location.search).get("hackathon") ?? "";

    if (!slug) {
      problem = "This link does not say which hackathon to apply to. Open the application link from the hackathon's page.";
      loading = false;

      return;
    }

    try {
      const session = await loadSession();

      if (!session) {
        signedOut = true;

        return;
      }

      const found = await fetchApplication(slug, session.user.id);

      if (found.hackathon === null) {
        problem = found.message;

        return;
      }

      editor = new ApplicationEditor(slug, session, found.hackathon, found.application);
      editor.restoreUnsaved();
    } catch {
      problem = OFFLINE;
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    editor?.autosave();
  });

  async function upload(field: Field, file: File) {
    if (!editor || editor.signedOut) {
      throw new Error("Sign in again to upload files.");
    }

    uploadsInFlight++;

    try {
      // Files attach to an existing application.
      if (!editor.application && !(await editor.persist(false))) {
        throw new Error(editor.notice ?? "Save your application, then upload the file.");
      }

      const result = await uploadFile(editor.slug, editor.session.user.id, field.id, file, editor.session.csrfToken);

      if (result.status === 401) {
        editor.signOut();
      }

      if (result.id === null) {
        if (result.status === 409) {
          // The deadline may have passed or the application may have been decided.
          void editor.sync();
        }

        throw new Error(result.message);
      }

      // The upload changes the application version and file list.
      void editor.sync();

      return result.id;
    } finally {
      uploadsInFlight--;
    }
  }

  async function submitApplication() {
    if (!editor || editor.signedOut || submitting || uploadsInFlight > 0) {
      return false;
    }

    submitting = true;

    try {
      return await editor.persist(true);
    } finally {
      submitting = false;
    }
  }
</script>

<ApplicantPage hackathonName={editor?.hackathon.settings.name} wide={editor?.editable ?? false}>
  {#if loading}
    <div class="sheet">
      <p role="status">Loading your application...</p>
    </div>
  {:else if problem}
    <div class="sheet">
      <p role="alert">{problem}</p>
    </div>
  {:else if signedOut}
    <div class="sheet">
      <h1>Apply</h1>
      <p>Sign in to start or continue your application.</p>
      <p>
        <a href={loginUrl()} rel="external" onclick={() => (signingIn = true)}>Sign in</a>
      </p>
    </div>
  {:else if editor}
    {@const hackathon = editor.hackathon}

    {#snippet badge()}
      {#if application}
        <span class="pill {pill.kind}">{pill.label}</span>
      {/if}
    {/snippet}

    <!-- The pill names the status, so these lines add only what it does not say. -->
    {#snippet details()}
      <section class="status" aria-label="Application status">
        {#if !application}
          <p>You have not started this application yet.</p>
        {:else if application.status === "pending"}
          <p>Submitted {date(application.submitted_at)}.</p>
        {:else if application.status === "accepted"}
          {#if application.attendance_status === "pending"}
            <p>Confirm your attendance by {date(application.confirmation_deadline)}.</p>
          {:else if application.attendance_status}
            <p>Attendance: {application.attendance_status}.</p>
          {/if}
        {/if}
        {#if decided}
          <p>This application has been decided and can no longer be edited.</p>
        {:else if !editor?.editable}
          <p>The application deadline has passed.</p>
          {#if application?.status == null}
            <p>This draft was not submitted before the deadline.</p>
          {/if}
        {:else}
          <p>Applications close {date(hackathon.settings.application_deadline)}.</p>
        {/if}
        {#if !editor?.editable && application?.status != null}
          <p>Showing the answers you submitted.</p>
        {/if}
      </section>
    {/snippet}

    {#snippet intro()}
      <h1>Apply to {hackathon.settings.name}</h1>
      {@render details()}
    {/snippet}

    {#snippet notices()}
      {#if editor?.notice}
        <p role="alert">
          {editor.notice}
          {#if editor.signedOut}
            <a href={loginUrl()} rel="external" onclick={() => (signingIn = true)}>Sign in</a>
          {/if}
        </p>
      {/if}
      {#if editor?.submitNotice}
        <p role="alert">{editor.submitNotice}</p>
      {/if}
      {#if editor?.info}
        <p role="status">{editor.info}</p>
      {/if}
      {#if unsubmittedChanges}
        <p>Your changes are saved as a draft. Submit again to update your application.</p>
      {/if}
      {#if uploadsInFlight > 0}
        <p role="status">Wait for uploads to finish before submitting.</p>
      {/if}
    {/snippet}

    {#if editor.editable}
      <ApplicationSteps
        form={hackathon.settings.application_schema}
        bind:answers={editor.answers}
        errors={shownErrors}
        {upload}
        {files}
        fileRules={hackathon.settings.file_fields}
        onsubmit={submitApplication}
        {intro}
        {badge}
        {notices}
      >
        {#snippet status()}
          <p role="status" class:saved={editor?.saveState === "saved"}>
            {#if editor?.saveState === "saving"}
              Saving...
            {:else if editor?.saveState === "unsaved"}
              Unsaved changes
            {:else if editor?.saveState === "failed"}
              Not saved.
              {#if !editor.signedOut}
                <button type="button" class="secondary" onclick={() => void editor?.persist(false)}>
                  Try again
                </button>
              {/if}
            {:else}
              All changes saved
            {/if}
          </p>
        {/snippet}
        {#snippet submit()}
          <button type="submit" disabled={submitting || editor?.signedOut || uploadsInFlight > 0}>
            {application?.status === "pending" ? "Submit changes" : "Submit application"}
          </button>
        {/snippet}
      </ApplicationSteps>
    {:else}
      <div class="sheet">
        <div class="page-head">
          <h1>Apply to {hackathon.settings.name}</h1>
          {@render badge()}
        </div>
        {@render details()}
        {@render notices()}
      </div>
      <FormRenderer
        form={hackathon.settings.application_schema}
        answers={lockedAnswers}
        readonly
        {files}
        requiredHint={false}
      />
    {/if}
  {/if}
</ApplicantPage>

<style>
  .page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .status {
    margin-top: 0.5rem;
    color: var(--text-muted);
  }

  .status p:last-child {
    margin-bottom: 0;
  }

</style>
