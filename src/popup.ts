import { PLATFORMS, type Platform } from "./zones.ts";

type State = { on: boolean; platform: Platform; used: boolean };
type Ext = {
  tabs: { query(info: { active: true; currentWindow: true }): Promise<{ id?: number }[]> };
  scripting: {
    executeScript(details: { target: { tabId: number }; files: string[] }): Promise<unknown>;
    executeScript(details: { target: { tabId: number }; func: (next: Partial<State> | null) => State | null; args: [Partial<State> | null] }): Promise<{ result?: State | null }[]>;
  };
};
declare const chrome: Ext;
declare const browser: Ext | undefined;

const ext: Ext = typeof browser !== "undefined" ? browser : chrome;
const toggle = document.querySelector<HTMLInputElement>("#on")!;
const picker = document.querySelector<HTMLFieldSetElement>("#platforms")!;
const problem = document.querySelector<HTMLParagraphElement>("#problem")!;

for (const { id, name } of PLATFORMS) {
  const label = document.createElement("label");
  const input = Object.assign(document.createElement("input"), { type: "radio", name: "platform", value: id });
  label.append(input, document.createTextNode(name));
  picker.append(label);
}

/** Runs in the page's extension world; it must not reference anything outside itself. */
function apply(next: Partial<State> | null): State | null {
  const api = (globalThis as unknown as { viewgumSafeZones?: { get(): State; set(next: Partial<State>): State } }).viewgumSafeZones;
  if (!api) return null;
  return next ? api.set(next) : api.get();
}

function show(state: State) {
  toggle.checked = state.on;
  for (const input of picker.querySelectorAll<HTMLInputElement>("input")) input.checked = input.value === state.platform;
  document.body.dataset.state = state.on ? state.platform : "off";
}

function fail() {
  toggle.disabled = true;
  picker.disabled = true;
  problem.hidden = false;
  document.body.dataset.state = "error";
}

async function main() {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return fail();
  const target = { tabId: tab.id };
  const send = async (next: Partial<State> | null) => (await ext.scripting.executeScript({ target, func: apply, args: [next] }))[0]?.result ?? null;
  await ext.scripting.executeScript({ target, files: ["content.js"] });
  let state = await send(null);
  if (state && !state.used) state = await send({ on: true });
  if (!state) return fail();
  show(state);
  const change = async (next: Partial<State>) => {
    const updated = await send(next).catch(() => null);
    if (updated) show(updated);
    else fail();
  };
  toggle.addEventListener("change", () => change({ on: toggle.checked }));
  picker.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    if (input.name === "platform") change({ on: true, platform: input.value as Platform });
  });
}

main().catch(fail);
