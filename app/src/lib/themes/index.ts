export type Theme = {
  name: string;
  // Optional stylesheets that load the theme's fonts
  fontsHrefs?: string[];
  vars: Record<string, string>;
};

// ScottyLabs brand, from scottylabs.org. Used for every page.
export const scottylabsTheme: Theme = {
  name: "ScottyLabs",
  fontsHrefs: [
    "https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap",
    "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap",
  ],
  vars: {
    "--bg": "#ffffff",
    "--surface": "#ffffff",
    "--card": "#ededed",
    "--radius-lg": "32px",
    "--text": "#000000",
    "--text-muted": "#595959",
    "--border": "#e3e3e3",
    "--accent": "#1f4ce0",
    "--accent-soft": "#e4e9fb",
    "--on-accent": "#ffffff",
    "--focus": "#1f4ce0",
    // Status colors; each `-soft` is the pill background for its text color.
    "--success": "#1e7a34",
    "--success-soft": "#dcf5e1",
    "--warning": "#b54708",
    "--warning-soft": "#fdebd8",
    "--error": "#d92626",
    "--on-error": "#ffffff",
    "--shadow": "0 8px 24px rgb(0 0 0 / 0.15)",
    "--backdrop": "rgb(0 0 0 / 0.4)",
    "--radius": "10px",
    "--brand-gradient": "linear-gradient(90deg, #40d2fc, #1f4ce0, #fb1a32)",
    "--font-body": "Satoshi, system-ui, sans-serif",
    "--font-heading": "Satoshi, system-ui, sans-serif",
    "--font-mono": '"JetBrains Mono", ui-monospace, monospace',
    "color-scheme": "light",
  },
};

export function themeStyle(theme: Theme) {
  return Object.entries(theme.vars)
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");
}
