<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api/client";
  import type { components } from "$lib/api/schema";
  import { loadSession, loginUrl, type Session } from "$lib/auth";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import { canonical, merge } from "$lib/forms/merge";
  import type {
    Answers,
    AttachedFile,
    Field,
    FieldErrors,
  } from "$lib/forms/types";

  type Application = components["schemas"]["Application"];
  type Hackathon = components["schemas"]["Hackathon"];
  type ErrorResponse = components["schemas"]["ErrorResponse"];
  type FileInfo = components["schemas"]["FileInfo"];
  /** Answers kept on this device while signed out, with the saved copy they started from. */
  type Unsaved = { base: Answers; answers: Answers };

  const OFFLINE =
    "Terrier could not be reached. Your answers are still on this page; try again when you are back online.";
  const SIGNED_OUT =
    "You were signed out. Your answers are kept on this device. Sign in again to keep saving.";

  let loading = $state(true);
  /** Signed in and the application loaded, so saving can start. */
  let ready = $state(false);
  let problem = $state<string | null>(null);
  let slug = $state("");
  let session = $state<Session | null>(null);
  let signedOut = $state(false);
  let hackathon = $state<Hackathon | null>(null);
  let application = $state<Application | null>(null);
  let answers = $state<Answers>({});
  /** Each message is shown until its question's answer changes. */
  let errors = $state<Record<string, { message: string; answer: string }>>(
    {},
  );
  let notice = $state<string | null>(null);
  /** Why the last submission failed. Later autosaves do not clear it; a successful submission does. */
  let submitNotice = $state<string | null>(null);
  let info = $state<string | null>(null);
  let saveState = $state<"saved" | "unsaved" | "saving" | "failed">("saved");
  let submitting = $state(false);
  let now = $state(Date.now());
  let signingIn = false;

  /** A plain copy of the saved working copy that `application.version` holds. Never `answers` itself. */
  let base: Answers = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<boolean> = Promise.resolve(true);

  const status = $derived(application?.status ?? null);
  const decided = $derived(status !== null && status !== "pending");
  const closed = $derived(
    hackathon !== null &&
      new Date(hackathon.settings.application_deadline).getTime() <= now,
  );
  const editable = $derived(!decided && !closed);
  // Reviewers see the submitted revision, so a locked application shows it rather than the draft.
  const lockedAnswers = $derived(
    status === null ? (application?.draft_data ?? {}) : (application?.data ?? {}),
  );
  const unsubmittedChanges = $derived(
    application?.status === "pending" &&
      canonical(answers) !== canonical(application.data),
  );
  const shownErrors = $derived<FieldErrors>(
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key, error]) => canonical(answers[key]) === error.answer)
        .map(([key, error]) => [key, error.message]),
    ),
  );
  const files = $derived<Record<string, AttachedFile>>(
    Object.fromEntries(
      (application?.files ?? []).map((file) => [
        file.id,
        {
          filename: file.filename,
          href: `/api/hackathons/${encodeURIComponent(slug)}/applications/${
            application?.user_id ?? ""
          }/files/${file.id}`,
        },
      ]),
    ),
  );

  function date(value: string | null | undefined): string {
    return value ? new Date(value).toLocaleString() : "";
  }

  function unsavedKey(): string {
    return `terrier:apply:${slug}:${session?.user.id ?? ""}`;
  }

  function path() {
    return { slug, user_id: session?.user.id ?? "" };
  }

  /** Records answer errors from a failed save of `sent`. */
  function addErrors(error: ErrorResponse, sent: Answers) {
    for (const [key, message] of Object.entries(error.fields ?? {})) {
      if (key.startsWith("data.")) {
        const field = key.slice("data.".length);
        errors[field] = { message, answer: canonical(sent[field]) };
      }
    }
  }

  function leave(event: BeforeUnloadEvent) {
    // Answers kept while signed out last only as long as this tab, so closing it still warns.
    if (ready && editable && !signingIn && saveState !== "saved") {
      event.preventDefault();
    }
  }

  function visibility() {
    if (!ready || !editable || signedOut) {
      return;
    }
    if (document.visibilityState === "hidden") {
      if (saveState === "unsaved") {
        void persist(false);
      }
    } else {
      void sync();
    }
  }

  onMount(() => {
    void load();
    addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", visibility);
    };
  });

  async function load() {
    slug = new URLSearchParams(location.search).get("hackathon") ?? "";
    if (!slug) {
      problem =
        "This link does not say which hackathon to apply to. Open the application link from the hackathon's page.";
      loading = false;
      return;
    }
    try {
      session = await loadSession();
      if (!session) {
        signedOut = true;
        return;
      }
      const found = await api.GET("/api/hackathons/{slug}", {
        params: { path: { slug } },
      });
      if (found.error) {
        problem = found.response.status === 404
          ? "This hackathon does not exist or is no longer active."
          : found.error.message;
        return;
      }
      hackathon = found.data;
      const mine = await api.GET(
        "/api/hackathons/{slug}/applications/{user_id}",
        { params: { path: path() } },
      );
      if (mine.error && mine.response.status !== 404) {
        problem = mine.error.message;
        return;
      }
      application = mine.data ?? null;
      base = $state.snapshot(application?.draft_data ?? {});
      answers = $state.snapshot(base);
      restoreUnsaved();
      ready = true;
    } catch {
      problem = OFFLINE;
    } finally {
      loading = false;
    }
  }

  /** Brings back answers entered before signing in again. */
  function restoreUnsaved() {
    const stored = sessionStorage.getItem(unsavedKey());
    if (stored === null) {
      return;
    }
    sessionStorage.removeItem(unsavedKey());
    const unsaved = readUnsaved(stored);
    if (unsaved === null) {
      info = "Answers kept on this device could not be restored.";
      return;
    }
    answers = $state.snapshot(merge(unsaved.base, unsaved.answers, base).merged);
    info = "Your answers from before you signed in again were restored.";
  }

  function isAnswers(value: unknown): value is Answers {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  function readUnsaved(stored: string): Unsaved | null {
    try {
      const parsed: unknown = JSON.parse(stored);
      if (isAnswers(parsed) && isAnswers(parsed.base) && isAnswers(parsed.answers)) {
        return { base: parsed.base, answers: parsed.answers };
      }
    } catch {
      // Unreadable storage is reported by the caller.
    }
    return null;
  }

  $effect(() => {
    const current = canonical(answers);
    if (!ready || !editable) {
      return;
    }
    if (signedOut) {
      keepUnsaved();
      return;
    }
    if (current === canonical(base)) {
      return;
    }
    saveState = "unsaved";
    clearTimeout(timer);
    timer = setTimeout(() => void persist(false), 800);
  });

  /** Sends saves one at a time, so a slow response cannot overwrite newer answers. */
  function persist(asSubmission: boolean): Promise<boolean> {
    clearTimeout(timer);
    queue = queue.then(() => send(asSubmission));
    return queue;
  }

  function sync(): Promise<boolean> {
    queue = queue.then(() => refresh());
    return queue;
  }

  /** Keeps answers on this device until the applicant signs in again. */
  function keepUnsaved() {
    const unsaved: Unsaved = { base, answers: $state.snapshot(answers) };
    sessionStorage.setItem(unsavedKey(), JSON.stringify(unsaved));
  }

  function signOut() {
    signedOut = true;
    saveState = "failed";
    notice = SIGNED_OUT;
    keepUnsaved();
  }

  async function send(asSubmission: boolean): Promise<boolean> {
    if (!session || signedOut) {
      return false;
    }
    const body = $state.snapshot(answers);
    if (!asSubmission && application && canonical(body) === canonical(base)) {
      saveState = "saved";
      return true;
    }
    saveState = "saving";
    try {
      const result = await api.PUT(
        "/api/hackathons/{slug}/applications/{user_id}",
        {
          params: { path: path() },
          body: { data: body, submit: asSubmission, version: application?.version },
          headers: { "x-csrf-token": session.csrfToken },
        },
      );
      if (result.error) {
        return await rejected(result.response.status, result.error, body, asSubmission);
      }
      application = result.data;
      base = $state.snapshot(result.data.draft_data ?? body);
      notice = null;
      if (asSubmission) {
        errors = {};
        info = null;
        submitNotice = null;
      }
      saveState = canonical($state.snapshot(answers)) === canonical(base)
        ? "saved"
        : "unsaved";
      return true;
    } catch {
      saveState = "failed";
      notice = OFFLINE;
      return false;
    }
  }

  async function rejected(
    httpStatus: number,
    error: ErrorResponse,
    sent: Answers,
    asSubmission: boolean,
  ): Promise<boolean> {
    if (httpStatus === 401) {
      signOut();
      return false;
    }
    if (httpStatus === 409) {
      // Another tab saved first, or the application was decided or closed meanwhile.
      await refresh();
      if (error.code !== "stale") {
        notice = error.message;
      } else if (asSubmission) {
        submitNotice =
          "This application changed in another tab or window. Review your answers and submit again.";
      }
      return false;
    }
    if (httpStatus === 422) {
      if (asSubmission) {
        errors = {};
        submitNotice = "Some answers need attention before you can submit.";
      } else {
        notice = "Some answers could not be saved. Fix the highlighted questions.";
      }
      addErrors(error, sent);
      const questions = new Set(
        (hackathon?.settings.application_schema.fields ?? []).map((field) => field.id),
      );
      if (Object.keys(errors).some((field) => !questions.has(field))) {
        // The form changed since this page loaded, so show its new questions.
        await reloadHackathon();
      }
      if (asSubmission && canonical(sent) !== canonical(base)) {
        // A rejected submission saves nothing, so keep the draft current.
        saveState = "unsaved";
        void persist(false);
      } else {
        saveState = asSubmission ? "saved" : "failed";
      }
      return false;
    }
    notice = error.message;
    saveState = "failed";
    return false;
  }

  /** Loads the current form and deadline, which organizers can change while the page is open. */
  async function reloadHackathon(): Promise<boolean> {
    const latest = await api.GET("/api/hackathons/{slug}", {
      params: { path: { slug } },
    });
    now = Date.now();
    if (latest.error) {
      notice = latest.error.message;
      return false;
    }
    hackathon = latest.data;
    return true;
  }

  /** Loads the latest form and saved application, keeping this tab's unsaved changes on top. */
  async function refresh(): Promise<boolean> {
    if (!session || signedOut) {
      return false;
    }
    try {
      if (!(await reloadHackathon())) {
        return false;
      }
      const latest = await api.GET(
        "/api/hackathons/{slug}/applications/{user_id}",
        { params: { path: path() } },
      );
      if (latest.error) {
        if (latest.response.status === 401) {
          signOut();
        } else if (latest.response.status !== 404) {
          notice = latest.error.message;
        }
        return false;
      }
      const theirs = $state.snapshot(latest.data.draft_data ?? {});
      if (canonical(theirs) !== canonical(base)) {
        const { merged, overlapping } = merge(
          base,
          $state.snapshot(answers),
          theirs,
        );
        answers = $state.snapshot(merged);
        info = overlapping.length === 0
          ? "Changes saved in another tab or window are shown here."
          : "Changes saved in another tab or window are shown here. Where both changed the same question, this tab's answer was kept.";
      }
      application = latest.data;
      base = theirs;
      return true;
    } catch {
      notice = OFFLINE;
      return false;
    }
  }

  async function upload(field: Field, file: File): Promise<string> {
    if (!session || signedOut) {
      throw new Error("Sign in again to upload files.");
    }
    // Files attach to an existing application.
    if (!application && !(await persist(false))) {
      throw new Error(notice ?? "Save your application, then upload the file.");
    }
    const form = new FormData();
    form.append("file", file);
    // The generated client cannot send multipart bodies, so this request uses fetch directly.
    const response = await fetch(
      `/api/hackathons/${encodeURIComponent(slug)}/applications/${session.user.id}/files?field=${
        encodeURIComponent(field.id)
      }`,
      {
        method: "POST",
        body: form,
        headers: { "x-csrf-token": session.csrfToken },
      },
    );
    if (!response.ok) {
      if (response.status === 401) {
        signOut();
      } else if (response.status === 409) {
        // The deadline may have passed or the application may have been decided.
        void sync();
      }
      const error = (await response.json()) as ErrorResponse;
      const fields = error.fields ?? {};
      throw new Error(fields.file ?? fields.field ?? error.message);
    }
    // The upload changes the application version and file list.
    void sync();
    return ((await response.json()) as FileInfo).id;
  }

  async function submit() {
    submitting = true;
    await persist(true);
    submitting = false;
  }
</script>

<main>
  {#if loading}
    <p role="status">Loading your application...</p>
  {:else if problem}
    <p role="alert">{problem}</p>
  {:else if signedOut && !session}
    <h1>Apply</h1>
    <p>Sign in to start or continue your application.</p>
    <p>
      <a href={loginUrl()} rel="external" onclick={() => (signingIn = true)}>Sign in</a>
    </p>
  {:else if hackathon}
    <h1>Apply to {hackathon.settings.name}</h1>

    <section aria-label="Application status">
      {#if !application}
        <p>You have not started this application yet.</p>
      {:else if application.status == null}
        <p>Draft: not submitted yet.</p>
      {:else if application.status === "pending"}
        <p>
          Submitted {date(application.submitted_at)}. Waiting for a decision.
        </p>
      {:else if application.status === "accepted"}
        <p>Accepted.</p>
        {#if application.attendance_status === "pending"}
          <p>
            Confirm your attendance by {date(application.confirmation_deadline)}.
          </p>
        {:else if application.attendance_status}
          <p>Attendance: {application.attendance_status}.</p>
        {/if}
      {:else if application.status === "waitlisted"}
        <p>You are on the waitlist.</p>
      {:else if application.status === "rejected"}
        <p>Your application was not accepted.</p>
      {/if}
      {#if decided}
        <p>This application has been decided and can no longer be edited.</p>
      {:else if closed}
        <p>The application deadline has passed.</p>
        {#if application?.status == null}
          <p>This draft was not submitted before the deadline.</p>
        {/if}
      {:else}
        <p>
          Applications close {date(hackathon.settings.application_deadline)}.
        </p>
      {/if}
      {#if !editable && application?.status != null}
        <p>Showing the answers you submitted.</p>
      {/if}
    </section>

    {#if notice}
      <p role="alert">
        {notice}
        {#if signedOut}
          <a href={loginUrl()} rel="external" onclick={() => (signingIn = true)}>Sign in</a>
        {/if}
      </p>
    {/if}
    {#if submitNotice}
      <p role="alert">{submitNotice}</p>
    {/if}
    {#if info}
      <p role="status">{info}</p>
    {/if}

    {#if editable}
      <form
        onsubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <FormRenderer
          form={hackathon.settings.application_schema}
          bind:answers
          errors={shownErrors}
          {upload}
          {files}
          fileRules={hackathon.settings.file_fields}
        />

        <p role="status">
          {#if saveState === "saving"}
            Saving...
          {:else if saveState === "unsaved"}
            Unsaved changes
          {:else if saveState === "failed"}
            Not saved.
            {#if !signedOut}
              <button type="button" onclick={() => void persist(false)}>
                Try again
              </button>
            {/if}
          {:else}
            All changes saved
          {/if}
        </p>
        {#if unsubmittedChanges}
          <p>Your changes are saved as a draft. Submit again to update your application.</p>
        {/if}
        <button type="submit" disabled={submitting || signedOut}>
          {application?.status === "pending"
          ? "Submit changes"
          : "Submit application"}
        </button>
      </form>
    {:else}
      <FormRenderer
        form={hackathon.settings.application_schema}
        answers={lockedAnswers}
        readonly
        {files}
      />
    {/if}
  {/if}
</main>
