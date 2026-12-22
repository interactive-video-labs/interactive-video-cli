import { createInterface } from "node:readline/promises";
import { emitKeypressEvents, type Key } from "node:readline";
import { env, stdin as input, stdout as output } from "node:process";

export interface PromptChoice<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export interface Prompter {
  isInteractive: boolean;
  askText(question: string, opts?: { defaultValue?: string; required?: boolean }): Promise<string>;
  askConfirm(question: string, defaultValue?: boolean): Promise<boolean>;
  askChoice<T extends string>(
    question: string,
    choices: readonly PromptChoice<T>[],
    defaultValue: T
  ): Promise<T>;
  close(): void;
}

function supportsColor(): boolean {
  if (env.NO_COLOR !== undefined || env.TERM === "dumb") return false;
  return Boolean(output.isTTY);
}

function createPalette(enabled: boolean) {
  const wrap = (code: string, text: string) =>
    enabled ? `\x1b[${code}m${text}\x1b[0m` : text;

  return {
    accent: (text: string) => wrap("36", text),
    bold: (text: string) => wrap("1", text),
    dim: (text: string) => wrap("2", text),
    green: (text: string) => wrap("32", text),
    yellow: (text: string) => wrap("33", text),
    red: (text: string) => wrap("31", text),
    badge: (text: string) => wrap("36;1", text),
    inverse: (text: string) => wrap("7", text),
  };
}

function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

export function createPrompter(forceNonInteractive = false): Prompter {
  const isInteractive = !forceNonInteractive && Boolean(input.isTTY) && Boolean(output.isTTY);
  const c = createPalette(supportsColor() && isInteractive);

  let rl = isInteractive ? createInterface({ input, output }) : null;
  let closed = false;

  const glyph = c.badge("◇");
  const pipe = c.dim("│");
  const barEnd = c.dim("└");

  const ensureReadline = () => {
    if (!closed && isInteractive && !rl) {
      rl = createInterface({ input, output });
    }
    return rl;
  };

  return {
    isInteractive,

    async askText(question, opts = {}) {
      const defaultValue = opts.defaultValue ?? "";
      const activeRl = ensureReadline();
      if (!activeRl) {
        if (opts.required && !defaultValue.trim()) {
          throw new Error(`Missing required input: ${question}`);
        }
        return defaultValue;
      }

      const fallbackTag = defaultValue ? ` ${c.dim(`(${defaultValue})`)}` : "";
      for (; ;) {
        const prompt = `${glyph} ${c.bold(question)}${fallbackTag}\n${pipe}  ${c.accent("›")} `;
        const answer = (await activeRl.question(prompt)).trim();
        const resolved = answer || defaultValue;
        if (!opts.required || resolved.trim().length > 0) {
          output.write(`${barEnd} ${c.dim("saved")}\n\n`);
          return resolved;
        }
        output.write(`${pipe}  ${c.red("✖")} ${c.red("Please enter a non-empty value.")}\n`);
      }
    },

    async askConfirm(question, defaultValue = true) {
      if (!isInteractive) return defaultValue;

      if (typeof input.setRawMode !== "function") {
        const activeRl = ensureReadline()!;
        const hint = defaultValue ? "Y/n" : "y/N";
        const answer = (await activeRl.question(`${question} (${hint}): `)).trim().toLowerCase();
        if (!answer) return defaultValue;
        return answer === "y" || answer === "yes";
      }

      const picked = await this.askChoice<"yes" | "no">(
        question,
        [
          { value: "yes", label: "Yes", hint: "Confirm" },
          { value: "no", label: "No", hint: "Skip" },
        ],
        defaultValue ? "yes" : "no"
      );
      return picked === "yes";
    },

    async askChoice(question, choices, defaultValue) {
      if (!isInteractive || choices.length === 0) return defaultValue;

      // Pause readline so keypress events don't double-consume input
      if (rl) {
        rl.close();
        rl = null;
      }

      const canRawMode = typeof input.setRawMode === "function";
      if (!canRawMode) {
        const activeRl = ensureReadline()!;
        output.write(`${glyph} ${c.bold(question)}\n`);
        choices.forEach((choice, idx) => {
          const marker = choice.value === defaultValue ? " (default)" : "";
          const hint = choice.hint ? ` — ${choice.hint}` : "";
          output.write(`${pipe}  ${idx + 1}) ${choice.label}${hint}${marker}\n`);
        });
        const raw = (await activeRl.question(`${barEnd} Enter number or value: `)).trim();
        const matched =
          choices[Number(raw) - 1] ??
          choices.find((item) => item.value.toLowerCase() === raw.toLowerCase());
        return matched?.value ?? defaultValue;
      }

      const initialIndex = Math.max(
        0,
        choices.findIndex((item) => item.value === defaultValue)
      );
      let selectedIndex = initialIndex;

      const maxLabelLen = choices.reduce((max, item) => Math.max(max, item.label.length), 0);

      const renderLines = (index: number) => {
        const lines: string[] = [`${glyph} ${c.bold(question)}`];
        choices.forEach((choice, idx) => {
          const active = idx === index;
          const isDefault = choice.value === defaultValue;
          const pointer = active ? c.accent("❯") : " ";
          const marker = active ? c.green("●") : c.dim("○");
          const paddedLabel = choice.label.padEnd(maxLabelLen);
          const label = active ? c.bold(c.accent(paddedLabel)) : paddedLabel;
          const tag = isDefault ? ` ${c.green("(default)")}` : "";
          const hint = choice.hint ? `  ${c.dim(choice.hint)}` : "";
          lines.push(`${pipe} ${pointer} ${marker} ${label}${tag}${hint}`);
        });
        lines.push(`${barEnd} ${c.dim("Use ↑/↓ arrows to move, Enter to select")}`);
        return lines;
      };

      const totalLines = choices.length + 2;
      const previousRawMode = input.isRaw;

      emitKeypressEvents(input);
      input.setRawMode(true);
      input.resume();

      // Hide cursor
      output.write("\x1b[?25l");
      output.write(`${renderLines(selectedIndex).join("\n")}\n`);

      const redraw = () => {
        // Move up to the start of the menu and clear down
        output.write(`\x1b[${totalLines}A\x1b[0J`);
        output.write(`${renderLines(selectedIndex).join("\n")}\n`);
      };

      return await new Promise((resolve, reject) => {
        const cleanup = () => {
          input.removeListener("keypress", onKeypress);
          output.write("\x1b[?25h");
          if (typeof input.setRawMode === "function") {
            input.setRawMode(Boolean(previousRawMode));
          }
          input.pause();
        };

        const onKeypress = (_str: string, key: Key | undefined) => {
          if (!key) return;

          if (key.ctrl && key.name === "c") {
            cleanup();
            reject(new Error("Prompt cancelled by user."));
            return;
          }

          if (key.name === "up" || key.name === "k") {
            selectedIndex = (selectedIndex - 1 + choices.length) % choices.length;
            redraw();
            return;
          }

          if (key.name === "down" || key.name === "j") {
            selectedIndex = (selectedIndex + 1) % choices.length;
            redraw();
            return;
          }

          if (key.name === "return" || key.name === "enter") {
            const picked = choices[selectedIndex];
            cleanup();
            // Collapse menu into a single clean summary line
            const summaryLabel = stripAnsi(picked.label);
            output.write(
              `\x1b[${totalLines}A\x1b[0J${glyph} ${c.bold(question)} ${c.green("›")} ${c.bold(summaryLabel)}\n\n`
            );
            resolve(picked.value);
          }
        };

        input.on("keypress", onKeypress);
      });
    },

    close() {
      closed = true;
      rl?.close();
      rl = null;
      input.pause();
      output.write("\x1b[?25h");
    },
  };
}