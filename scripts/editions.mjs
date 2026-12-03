#!/usr/bin/env node
// Décale la fin des éditions éphémères : écrit le dernier jour de vente (metafield custom.fin_edition) sur chaque
// produit de la collection des éditions, et le recopie dans catalogue/produits.json. Le compte à rebours du thème,
// la fiche « Édition terminée » et la Function editions-terminees suivent tous cette date.
//
// Usage : node scripts/editions.mjs 2027-01-15          (nouvelle date de fin)
//         node scripts/editions.mjs                     (affiche la date actuelle de chaque édition)
//         node scripts/editions.mjs 2027-01-15 --store <boutique>

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const STORE = args.includes("--store") ? args[args.indexOf("--store") + 1] : "kakaw-n9vbjmv2.myshopify.com";
const date = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
if (args.length && !date && !args.includes("--store")) {
  console.error("Date attendue au format AAAA-MM-JJ, par exemple : node scripts/editions.mjs 2027-01-15");
  process.exit(1);
}
if (date && Number.isNaN(new Date(`${date}T12:00:00`).getTime())) {
  console.error(`Date invalide : ${date}`);
  process.exit(1);
}

const CLI = join(execFileSync("npm", ["root", "-g"], { shell: true, encoding: "utf8" }).trim(), "@shopify", "cli", "bin", "run.js");
const TMP = mkdtempSync(join(tmpdir(), "kakaw-editions-"));

function gql(query, variables = {}, { mutation = false } = {}) {
  const qf = join(TMP, "q.graphql");
  writeFileSync(qf, query);
  const cliArgs = [CLI, "store", "execute", "--store", STORE, "--no-input", "--json", "--query-file", qf, "--variables", JSON.stringify(variables)];
  if (mutation) cliArgs.push("--allow-mutations");
  let out;
  try {
    out = execFileSync(process.execPath, cliArgs, {
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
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
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const Q_EDITIONS = `query {
  collectionByIdentifier(identifier: { handle: "editions-ephemeres" }) {
    products(first: 20) { nodes { id handle title fin: metafield(namespace: "custom", key: "fin_edition") { value } } }
  }
}`;
const M_SET = `mutation($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { metafields { id } userErrors { field message } } }`;

try {
  const products = gql(Q_EDITIONS).collectionByIdentifier?.products.nodes || [];
  if (!products.length) throw new Error("Collection editions-ephemeres vide ou introuvable");

  if (!date) {
    for (const p of products) console.log(`${p.title} : ${p.fin?.value || "pas de date de fin"}`);
  } else {
    const r = gql(M_SET, { metafields: products.map((p) => ({ ownerId: p.id, namespace: "custom", key: "fin_edition", type: "date", value: date })) }, { mutation: true }).metafieldsSet;
    if (r.userErrors.length) throw new Error(r.userErrors.map((e) => e.message).join(" ; "));
    for (const p of products) console.log(`${p.title} : ${p.fin?.value || "—"} → ${date}`);

    // Même date dans le catalogue, pour qu'une relance de catalogue.mjs ne la remette pas en arrière
    const file = join(ROOT, "catalogue", "produits.json");
    const catalogue = JSON.parse(readFileSync(file, "utf8"));
    const handles = new Set(products.map((p) => p.handle));
    for (const c of catalogue.collections) for (const p of c.produits) if (handles.has(p.handle)) p.fin_edition = date;
    writeFileSync(file, JSON.stringify(catalogue, null, 2) + "\n");
    console.log("catalogue/produits.json mis à jour. Dernier jour de vente : le " + date + " (fin à 23 h 59).");
  }
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
