# Registration development

Use a local database. Sign in as your reviewer, then copy `user.id` from `GET /api/auth/status`. From the dev shell at the repository root, run:

```sh
psql "$DATABASE_URL" -v reviewer_id='<reviewer UUID>' -f scripts/registration-fixture.sql
```

Use `registration-test` as the hackathon slug. Sign in with a different account in a separate browser profile to apply. The first draft save creates the applicant membership.

- **Form:** `application_schema` follows the [application form format](hackathon-setup.md#application-form-format). Setup rejects malformed forms, and the application API checks answers against the form.
- **Application API:** Send `{data: {school: "CMU"}, submit: false}` to `PUT /api/hackathons/{slug}/applications/{user_id}` to save a draft. Send `submit: true` to submit. Read the application and status from the same path with `GET`, and send its `version` with the next save. See [Applications](applications.md#save-or-submit-your-application).
- **Files:** The fixture's required `resume` question uses the default PDF upload rules. Choose a file on the page, or upload it as described in [Applications](applications.md#upload-files), then store the returned file ID as the answer, for example `{"resume":"<file UUID>"}`.

Use fake answers and files. To test two tabs, open the application in both, change different questions in each, and check that both answers are kept.
