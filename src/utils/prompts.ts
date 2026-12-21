import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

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

export function createPrompter(forceNonInteractive = false): Prompter {
  const isInteractive = !forceNonInteractive && Boolean(input.isTTY) && Boolean(output.isTTY);
  const rl = isInteractive ? createInterface({ input, output }) : null;

  return {
    isInteractive,

    async askText(question, opts = {}) {
      const defaultValue = opts.defaultValue ?? "";
      if (!rl) {
        if (opts.required && !defaultValue.trim()) {
          throw new Error(`Missing required input: ${question}`);
        }
        return defaultValue;
      }

      const suffix = defaultValue ? ` [${defaultValue}]` : "";
      for (;;) {
        const answer = (await rl.question(`${question}${suffix}: `)).trim();
        const resolved = answer || defaultValue;
        if (!opts.required || resolved.trim().length > 0) {
          return resolved;
        }
        console.log("  Please enter a non-empty value.");
      }
    },

    async askConfirm(question, defaultValue = true) {
      if (!rl) return defaultValue;
      const hint = defaultValue ? "Y/n" : "y/N";
      const answer = (await rl.question(`${question} (${hint}): `)).trim().toLowerCase();
      if (!answer) return defaultValue;
      return answer === "y" || answer === "yes";
    },

    async askChoice(question, choices, defaultValue) {
      if (!rl) return defaultValue;

      console.log(`\n${question}`);
      choices.forEach((choice, idx) => {
        const marker = choice.value === defaultValue ? " (default)" : "";
        const hint = choice.hint ? ` — ${choice.hint}` : "";
        console.log(`  ${idx + 1}) ${choice.label}${hint}${marker}`);
      });

      for (;;) {
        const raw = (await rl.question(`Select [1-${choices.length}] or value: `)).trim();
        if (!raw) return defaultValue;

        const num = Number(raw);
        if (Number.isInteger(num) && num >= 1 && num <= choices.length) {
          return choices[num - 1].value;
        }

        const matched = choices.find(
          (c) => c.value.toLowerCase() === raw.toLowerCase()
        );
        if (matched) return matched.value;

        console.log(`  Invalid selection "${raw}". Enter 1-${choices.length} or a valid option.`);
      }
    },

    close() {
      rl?.close();
    },
  };
}