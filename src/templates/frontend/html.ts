import type { FrontendContext } from "./types";

export function getIndexHtml(ctx: FrontendContext): string {
  const mountId = ctx.frontend === "react" ? "root" : "app";
  const scriptSrc =
    ctx.frontend === "react"
      ? ctx.isTs
        ? "/src/main.tsx"
        : "/src/main.jsx"
      : `/src/main.${ctx.ext}`;

  const body =
    ctx.frontend === "angular"
      ? "    <app-root></app-root>"
      : `    <div id="${mountId}"></div>\n    <script type="module" src="${scriptSrc}"></script>`;

  return [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${ctx.projectName}</title>`,
    "  </head>",
    "  <body>",
    body,
    "  </body>",
    "</html>",
    "",
  ].join("\n");
}
