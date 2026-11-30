# Hackathon setup API

Instance admins can create hackathons. The creator receives the hackathon admin capability and can edit its settings. Get your session and CSRF token from [Authentication](authentication.md).

## Create a hackathon

Choose a unique lowercase slug. Send dates as RFC 3339 timestamps. `application_schema` is the application form; see [Application form format](#application-form-format).

```http
POST /api/hackathons
Content-Type: application/json
x-csrf-token: <csrf-token>

{
  "slug": "spring-hacks",
  "settings": {
    "name": "Spring Hacks",
    "description": "A weekend hackathon",
    "location": "Campus",
    "contact_email": "events@example.com",
    "max_team_size": 4,
    "max_participants": 120,
    "application_deadline": "2027-01-01T00:00:00Z",
    "team_formation_deadline": "2027-01-02T00:00:00Z",
    "submission_deadline": "2027-01-03T00:00:00Z",
    "application_schema": {"sections": []}
  }
}
```

On 201, save the returned slug and version. On 409, pick a different slug.

### File fields

`file_fields` sets which files applicants can upload. Each key is the application answer that will hold the file ID. If you omit `file_fields`, the hackathon accepts a `resume` PDF up to 5 MB:

```json
"file_fields": {
  "resume": {"types": ["application/pdf"], "max_bytes": 5242880},
  "portfolio": {"types": ["*/*"], "max_bytes": 20971520}
}
```

- `types` lists accepted MIME types. A field without `types` accepts PDFs only. Use `["*/*"]` to accept any file.
- `max_bytes` is the largest accepted file, up to 25 MB. The default is 5 MB.
- Keys use lowercase letters, numbers and underscores.

Types are checked against file contents, so list only types that have a recognizable format, such as `application/pdf` or `image/png`. Plain text and similar formats need `*/*`.

## Read or change settings

Anyone can read an active hackathon at `GET /api/hackathons/{slug}`. Use its `settings` to populate the editor. To save, send `PATCH /api/hackathons/{slug}` with the latest `version`, the full edited `settings` object, and the `x-csrf-token` header.

On 200, keep the returned version for the next edit. On 409 with code `stale_revision`, the settings changed since your version: reload them before applying your edits again. For other 409 errors, show the message. Show field errors from 422 next to the relevant inputs.

To deactivate the hackathon, send `{"version": 1, "is_active": false}` with the current version and CSRF token. Public reads return 404 after deactivation.

## Application form format

`application_schema` holds an ordered `sections` list. Each section has a title, an optional short description, and `rows` of questions. Each row is a list of one or more questions that will appear side by side in the application form. Applicants answer with an object keyed by each question's `id`.

```json
{
  "sections": [
    {
      "title": "Personal information",
      "description": "Tell us a little about yourself",
      "rows": [
        [
          {"id": "first_name", "label": "First name", "type": "text", "required": true},
          {"id": "last_name", "label": "Last name", "type": "text", "required": true}
        ],
        [{"id": "school", "label": "School", "type": "text", "required": true}]
      ]
    },
    {
      "title": "Logistics",
      "rows": [
        [{"id": "shirt", "label": "Shirt size", "type": "single_choice", "required": false,
          "options": [{"id": "s", "label": "Small"}, {"id": "m", "label": "Medium"}]}],
        [{"id": "conduct", "label": "I agree to the code of conduct", "type": "checkbox", "required": true}]
      ]
    }
  ]
}
```

| Section property | Rule |
| -- | -- |
| `title` | 1 to 255 characters |
| `description` | Optional, up to 255 characters |
| `rows` | A list of rows. Each row is a list of at least one question. |

| Question property | Rule |
| -- | -- |
| `id` | Up to 64 lowercase letters, digits and underscores, starting with a letter; unique in the form. Keep it when renaming or reordering a question, because answers are stored under it |
| `label` | The question text, 1 to 255 characters |
| `type` | One of the types below |
| `required` | `true` or `false`. Drafts may leave required questions blank; submitting may not |
| `options` | Only for `single_choice` and `multi_choice`: at least one `{id, label}`, with unique IDs following the `id` rule |

| `type` | Answer |
| -- | -- |
| `text` | One line, up to 255 characters |
| `long_text` | Up to 10,000 characters |
| `email` | An email address |
| `url` | A link starting with `http://` or `https://` |
| `number` | Any number, including decimals |
| `integer` | A whole number |
| `single_choice` | One option `id` |
| `multi_choice` | A list of distinct option `id`s |
| `checkbox` | `true` or `false`. A required checkbox must be checked |
| `file` | The attachment ID returned by the upload route |

Each `file` question needs upload rules under the same key in `file_fields`, and a `file_fields` key used by a question must be a `file` question. The default `resume` rules match a file question with the ID `resume`.

You can change the form after people start applying. Applicants keep their answers to removed questions, and an answer that no longer fits an edited question must be fixed before the applicant can submit again.

A form that breaks these rules is rejected with 422. Each error key points at the problem, such as `settings.application_schema.sections[0].rows[1][0].id` for the first question in the second row of the first section. An empty object `{}` is a form with no sections.

See [API errors](../reference/api-errors.md) and [Frontend development](frontend.md) for client integration.

## Organizer screens

| Page | Purpose |
| -- | -- |
| `/organizer/hackathons/new` | Create a hackathon. Only global admins can create. |
| `/organizer/hackathons/[slug]/settings` | Edit name, description, location, contact email, limits, and deadlines. |
| `/organizer/hackathons/[slug]/form` | Build the application form, with a live preview of what applicants see. |

The new and settings pages share `HackathonSettingsForm`, which checks the same rules as the server before sending: text fields use 1 to 255 characters, the team size fits within the participant limit, and deadlines are in order. Deadlines are entered and shown in the browser's time zone, which the form displays.

Saving sends every settings field with the `version` the page loaded. The form passes `application_schema` through unchanged so it never overwrites the form editor's work. New hackathons start with `{"sections": []}`.

| Response | What the page does |
| -- | -- |
| 200 | Shows "Saved." and reloads the form with the new version. |
| 409 | Shows the server's message and a Reload button. This covers both a stale version and a team size smaller than an existing team. Reloading discards unsaved edits. |
| 422 | Shows each field error under its input. |
| 403 | Shows a permission message. |

Deactivating sends only `version` and `is_active: false`, asks for confirmation first, and returns to the home page. The API cannot reactivate a hackathon, so this cannot be undone from the UI.

In the form editor, add a section, give it a title and an optional description, then add questions to it. **Add row** adds a new row with one question at the end of the section. To place questions side by side, use **Add question to row** on an existing row. **Own row** moves a question back onto a row by itself, and **Move left** and **Move right** reorder questions within a row. **Move row up** and **Move row down** reorder rows and carry a row into the neighboring section at the top or bottom of a section. Removing a section that has questions asks for confirmation first.

To reposition a question, drag its six-dot grip to **New row here** between rows or **Place here** within a row. Holding it near an edge scrolls the page or row. A question can move between sections, including into an empty section. You can also select the grip and then select a position, which works with a keyboard or touch screen. If a drag ends outside a position, the question stays selected so you can choose one. The question keeps its ID and file settings. Select **Save form** to publish the new order.
