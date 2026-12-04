// Accès à la boutique par `shopify store execute` (jeton de `shopify store auth`), partagé par les scripts des
// marchés et des traductions. Les scripts plus anciens gardent leur propre copie de cette fonction.
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const STORE = process.argv.includes("--store")
  ? process.argv[process.argv.indexOf("--store") + 1]
  : "kakaw-n9vbjmv2.myshopify.com";

const CLI = join(execFileSync("npm", ["root", "-g"], { shell: true, encoding: "utf8" }).trim(), "@shopify", "cli", "bin", "run.js");
const TMP = mkdtempSync(join(tmpdir(), "kakaw-boutique-"));

// Version d'API fixée : la livraison par marché (Market.delivery) demande 2026-07 ou plus.
export const API_VERSION = "2026-07";

export function gql(query, variables = {}) {
  const qf = join(TMP, "q.graphql");
  writeFileSync(qf, query);
  const cliArgs = [CLI, "store", "execute", "--store", STORE, "--no-input", "--json", "--query-file", qf, "--variables", JSON.stringify(variables), "--version", API_VERSION];
  if (/^\s*mutation\b/.test(query)) cliArgs.push("--allow-mutations");
  let out;
  try {
    out = execFileSync(process.execPath, cliArgs, {
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, SHOPIFY_CLI_AGENT_INFO: "n:claude-code|v:none|p:anthropic|m:claude-opus-5-5" },
    });
  } catch (e) {
    throw new Error(`Échec de shopify store execute :\n${e.stdout || ""}\n${e.stderr || ""}`);
  }
  const body = out
    .split("\n")
    .filter((l) => !l.trimStart().startsWith('{"type":"progress"'))
    .join("\n")
    .trim();
  const res = JSON.parse(body.slice(body.indexOf("{")));
  if (res.error) throw new Error(res.error.tryMessage || res.error.message);
  return res.data;
}

// Arrête le script si une mutation renvoie des userErrors.
export function check(label, payload) {
  const errors = payload?.userErrors || [];
  if (errors.length) throw new Error(`${label} : ${errors.map((e) => `${(e.field || []).join(".")} ${e.message}`).join(" ; ")}`);
  return payload;
}
