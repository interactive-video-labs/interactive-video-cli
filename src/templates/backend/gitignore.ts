export function getBackendGitignore(): string {
  return [
    "# Python",
    "__pycache__/",
    "*.py[cod]",
    "*.egg-info/",
    ".venv/",
    "venv/",
    "",
    "# Environment & local databases",
    ".env",
    ".env.local",
    "*.db",
    "*.sqlite3",
    "",
  ].join("\n");
}
