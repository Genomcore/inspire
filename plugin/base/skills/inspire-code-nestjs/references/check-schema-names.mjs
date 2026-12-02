import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const SWAGGER_IMPORT = /from\s+["']@nestjs\/swagger(?:\/[^"']*)?["']/;
const PLUGIN_FILE = /\.(?:dto|entity)\.ts$/;
const CLASS = /(?<![\w$.])class\s+(?!(?:extends|implements)\b)([A-Za-z_$][\w$]*)/g;
const BEFORE_REGEX = /(?:[(,=:[!&|?{};>]|\breturn)$/;
const NON_NULL_ASSERTION = /[\w$)\]]!$/;
const SKIPPED_DIRECTORIES = new Set(["node_modules", "dist"]);
const TEST_FILE = /\.(?:spec|test|e2e-spec)\.ts$|\.d\.ts$/;

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) yield* sourceFiles(path);
    } else if (entry.name.endsWith(".ts") && !TEST_FILE.test(entry.name)) {
      yield path;
    }
  }
}

function blank(text) {
  return text.replace(/[^\n]/g, " ");
}

function literalEnd(source, start) {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length && source[index] !== quote) {
    if (quote !== "`" && source[index] === "\n") return index;
    index += source[index] === "\\" ? 2 : 1;
  }
  return Math.min(index + 1, source.length);
}

function regexEnd(source, start) {
  let index = start + 1;
  let inCharacterClass = false;
  while (index < source.length && source[index] !== "\n") {
    const character = source[index];
    if (character === "\\") {
      index += 2;
      continue;
    }
    if (character === "/" && !inCharacterClass) return index + 1;
    if (character === "[") inCharacterClass = true;
    if (character === "]") inCharacterClass = false;
    index += 1;
  }
  return index;
}

function startsRegex(recentCode) {
  const before = recentCode.trimEnd();
  if (before === "") return true;
  if (NON_NULL_ASSERTION.test(before)) return false;
  return BEFORE_REGEX.test(before);
}

function withRecent(recentCode, character) {
  const collapsed = /\s/.test(character) ? " " : character;
  if (collapsed === " " && recentCode.endsWith(" ")) return recentCode;
  return (recentCode + collapsed).slice(-8);
}

function commentEnd(source, start) {
  if (source[start + 1] === "/") {
    const newline = source.indexOf("\n", start);
    return newline === -1 ? source.length : newline;
  }
  const close = source.indexOf("*/", start + 2);
  return close === -1 ? source.length : close + 2;
}

function codeOnly(source) {
  let code = "";
  let recentCode = "";
  let index = 0;
  while (index < source.length) {
    const character = source[index];
    let end;
    if (character === "/" && (source[index + 1] === "/" || source[index + 1] === "*")) {
      end = commentEnd(source, index);
    } else if (character === '"' || character === "'" || character === "`") {
      end = literalEnd(source, index);
    } else if (character === "/" && startsRegex(recentCode)) {
      end = regexEnd(source, index);
    } else {
      code += character;
      recentCode = withRecent(recentCode, character);
      index += 1;
      continue;
    }
    code += blank(source.slice(index, end));
    recentCode = withRecent(recentCode, " ");
    index = end;
  }
  return code;
}

function isSchemaFile(file, source) {
  return PLUGIN_FILE.test(file) || SWAGGER_IMPORT.test(source);
}

function schemaClasses(roots) {
  const filesByName = new Map();
  for (const root of roots) {
    for (const file of sourceFiles(root)) {
      const source = readFileSync(file, "utf8");
      if (!isSchemaFile(file, source)) continue;
      const shown = relative(process.cwd(), file).split("\\").join("/");
      const names = new Set([...codeOnly(source).matchAll(CLASS)].map((match) => match[1]));
      for (const name of names) {
        filesByName.set(name, [...(filesByName.get(name) ?? []), shown]);
      }
    }
  }
  return filesByName;
}

const roots = process.argv.length > 2 ? process.argv.slice(2) : ["src"];
const missing = roots.filter((root) => !existsSync(root));
if (missing.length > 0) {
  console.error(`check-schema-names: no directory ${missing.join(", ")} under ${process.cwd()}. Run it from the NestJS package, or pass its source directories.`);
  process.exit(2);
}

const duplicates = [...schemaClasses(roots)].filter(([, files]) => files.length > 1);
for (const [name, files] of duplicates) {
  console.error(
    `${name} is declared in ${files.join(", ")}. @nestjs/swagger names a schema after its class and keeps only the first class of a name, so the OpenAPI document shows one shape for all of them. Keep the class the base branch already has and rename only the ones this change added, after their module (BillingAddressRequest); never rename another module's class.`,
  );
}
process.exit(duplicates.length > 0 ? 1 : 0);
