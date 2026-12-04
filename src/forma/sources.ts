// The Forma scripts in this folder, as text.
// Vite inlines them through import.meta.glob. Under plain Node (scripts and checks) the
// glob call does not exist, so the files are read from disk instead.

type Files = Record<string, string>;

function bundledFiles(): Files {
  return import.meta.glob<string>("./**/*.forma", {
    query: "?raw",
    import: "default",
    eager: true,
  });
}

function diskFiles(): Files {
  const fs = globalThis.process?.getBuiltinModule?.("node:fs");
  if (!fs)
    throw new Error("Forma scripts are not bundled and there is no file system to read them from");
  const root = new URL(/* @vite-ignore */ "./", import.meta.url);
  const files: Files = {};
  for (const dir of ["lib", "parts"]) {
    for (const name of fs.readdirSync(new URL(`${dir}/`, root))) {
      if (name.endsWith(".forma"))
        files[`./${dir}/${name}`] = fs.readFileSync(new URL(`${dir}/${name}`, root), "utf8");
    }
  }
  return files;
}

function loadFiles(): Files {
  try {
    return bundledFiles();
  } catch {
    return diskFiles();
  }
}

const files = loadFiles();

/** Shared helpers, in the order they must be read: common, threads, backshell. */
const LIBRARY_ORDER = ["common", "threads", "backshell"];

export const formaLibrary: string = LIBRARY_ORDER.map((name) => {
  const text = files[`./lib/${name}.forma`];
  if (text === undefined) throw new Error(`Missing Forma library lib/${name}.forma`);
  return `# ---- lib/${name}.forma ----\n${text.trimEnd()}`;
}).join("\n\n");

/** One parametric script per part, keyed by file name without the extension. */
export const formaParts: Files = Object.fromEntries(
  Object.entries(files)
    .filter(([path]) => path.startsWith("./parts/"))
    .map(([path, text]) => [path.slice("./parts/".length, -".forma".length), text]),
);
