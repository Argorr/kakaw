#!/usr/bin/env node
// Envoie les traductions anglaises de catalogue/traductions-en.json (produits, articles, collections, menus,
// metafields, abonnement, réglages des sections du thème). Relançable : n'envoie que ce qui manque ou a changé.
// Liste à la fin les textes français sans traduction (à ajouter au fichier).
// Usage : node scripts/traductions.mjs [--theme <id du thème>] [--store <boutique>]
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gql } from "./boutique.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALE = "en";
const args = process.argv.slice(2);
const THEME = args.includes("--theme") ? args[args.indexOf("--theme") + 1] : "192696648009"; // thème Kakaw en ligne (publié le 05/12/2026)
const T = JSON.parse(readFileSync(join(ROOT, "catalogue", "traductions-en.json"), "utf8"));

const TYPES = [
  "PRODUCT", "PRODUCT_OPTION", "PRODUCT_OPTION_VALUE", "COLLECTION", "ARTICLE", "BLOG", "PAGE", "LINK",
  "SELLING_PLAN_GROUP", "SELLING_PLAN", "METAFIELD", "FILTER",
];
// Codes lus par le thème, jamais affichés tels quels.
const METAFIELDS_CODES = ["custom.allergenes", "custom.ambiance"];
// Textes volontairement laissés tels quels (noms internes, déjà en anglais, textes générés par Shopify).
// Orders et Profile : menu des comptes clients, géré par Shopify.
const IGNORES = new Set(["Title", "Default Title", "Home page", "72 h", "Orders", "Profile"]);

const CONTENT = `translatableContent { key value digest type } translations(locale: "${LOCALE}") { key value }`;

function lireType(type) {
  const nodes = [];
  let after = null;
  do {
    const r = gql(
      `query ($t: TranslatableResourceType!, $a: String) { translatableResources(first: 100, resourceType: $t, after: $a) {
        pageInfo { hasNextPage endCursor } nodes { resourceId ${CONTENT} } } }`,
      { t: type, a: after }
    );
    nodes.push(...r.translatableResources.nodes);
    after = r.translatableResources.pageInfo.hasNextPage ? r.translatableResources.pageInfo.endCursor : null;
  } while (after);
  return nodes;
}

// Handles des articles et clés des metafields (pas dans translatableContent).
function infos(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 100) {
    const r = gql(
      `query ($ids: [ID!]!) { nodes(ids: $ids) { id ... on Article { handle } ... on Metafield { namespace key } } }`,
      { ids: ids.slice(i, i + 100) }
    );
    for (const n of r.nodes) if (n) out[n.id] = n.handle || `${n.namespace}.${n.key}`;
  }
  return out;
}

const resources = [];
for (const type of TYPES) for (const n of lireType(type)) resources.push({ type, ...n });
const theme = gql(`query ($id: ID!) { translatableResource(resourceId: $id) { resourceId ${CONTENT} } }`, {
  id: `gid://shopify/OnlineStoreTheme/${THEME}`,
}).translatableResource;
// Thème : seulement les réglages des sections (les textes du code sont dans locales/en.json).
resources.push({ type: "THEME", ...theme, translatableContent: theme.translatableContent.filter((c) => c.key.startsWith("section.")) });

const info = infos(resources.filter((r) => r.type === "ARTICLE" || r.type === "METAFIELD").map((r) => r.resourceId));

const manquants = new Map();
const aEnvoyer = [];
let dejaBons = 0;
for (const r of resources) {
  if (r.type === "METAFIELD" && METAFIELDS_CODES.includes(info[r.resourceId])) continue;
  const handle = r.translatableContent.find((c) => c.key === "handle")?.value;
  const existantes = Object.fromEntries((r.translations || []).map((t) => [t.key, t.value]));
  const translations = [];
  for (const c of r.translatableContent) {
    const v = c.value;
    if (!v || c.key === "handle" || c.type === "URI" || c.type === "URL" || IGNORES.has(v)) continue;
    if (/^(shopify:\/\/|https?:\/\/|\/)/.test(v) || /^#[0-9a-f]{3,8}$/i.test(v) || /^[\d\s.,]+$/.test(v)) continue;
    let en;
    if (r.type === "PRODUCT" && c.key === "body_html") en = T.produits[handle];
    else if (r.type === "ARTICLE" && T.articles[info[r.resourceId]]?.[c.key]) en = T.articles[info[r.resourceId]][c.key];
    else en = T.textes[v];
    if (en === undefined) {
      manquants.set(v, `${r.type} ${handle || info[r.resourceId] || r.resourceId} ${c.key}`);
      continue;
    }
    if (existantes[c.key] === en) {
      dejaBons++;
      continue;
    }
    translations.push({ locale: LOCALE, key: c.key, value: en, translatableContentDigest: c.digest });
  }
  if (translations.length) aEnvoyer.push({ resourceId: r.resourceId, translations });
}

// Plusieurs translationsRegister par requête (alias), pour aller plus vite.
const PAQUET = 15;
let envoyees = 0;
for (let i = 0; i < aEnvoyer.length; i += PAQUET) {
  const lot = aEnvoyer.slice(i, i + PAQUET);
  const vars = {};
  const defs = [];
  const corps = lot.map((x, j) => {
    vars[`id${j}`] = x.resourceId;
    vars[`t${j}`] = x.translations;
    defs.push(`$id${j}: ID!`, `$t${j}: [TranslationInput!]!`);
    return `r${j}: translationsRegister(resourceId: $id${j}, translations: $t${j}) { userErrors { field message } }`;
  });
  const res = gql(`mutation (${defs.join(", ")}) { ${corps.join("\n")} }`, vars);
  lot.forEach((x, j) => {
    const errs = res[`r${j}`].userErrors;
    if (errs.length) console.log(`Erreur ${x.resourceId} : ${errs.map((e) => e.message).join(" ; ")}`);
    else envoyees += x.translations.length;
  });
}

console.log(`Traductions envoyées : ${envoyees} ; déjà à jour : ${dejaBons}.`);
if (manquants.size) {
  console.log(`\nSans traduction (${manquants.size}) :`);
  for (const [v, ou] of manquants) console.log(`- [${ou}] ${JSON.stringify(v.length > 140 ? v.slice(0, 140) + "…" : v)}`);
}
