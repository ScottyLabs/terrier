<div align="center">
  <h1>
    <pre>terrier</pre>
  </h1>
</div>

Open-source hackathon management platform for universities and organizations.

## Features

- **Registration and team management.** Customizable application forms, team formation, and attendee management.
- **Live judging.** Real-time expo-style judging with support for multiple scoring systems.
- **Multiple distribution methods.** Nix flakes and standalone binaries are supported.
- **Enterprise SSO.** OIDC and SAML support for institutional authentication, [available to everyone](https://ssotax.org/).
- **Mobile app.** Native iOS and Android app for attendees, organizers, and judges.
- **Documentation.** Comprehensive documentation site with deployment guides and usage instructions.
- **AI-enabled.** MCP server integration and *tasteful* AI features for quality-of-life improvements.
- **Self-hosted.** You have full control over your data and infrastructure.

## Canonical Deployment Domains

Terrier uses the following canonical production domains:

| Component | Kennel key | Domain |
| -- | -- | -- |
| Website and API | `services.terrier` | `terrier.scottylabs.org` |
| Documentation site | `sites.docs` | `docs.terrier.build` |

`flake.nix` declares these domains. Terrier serves the frontend and `/api` from the same origin. Kennel sets `APP_URL` to the service's public origin so sign-in returns to that host.

## Maintainers

Developed and maintained by [ScottyLabs](https://scottylabs.org) at Carnegie Mellon University.
