// Habillage du checkout (et des pages de compte client) aux couleurs de Kakaw : couleurs du thème, polices Figtree
// (texte) et Young Serif (titres), logo en image. Relançable : les fichiers déjà envoyés sont réutilisés.
// Accès CLI : read/write_checkout_branding_settings en plus des droits habituels (voir README).
// Usage : node scripts/checkout.mjs [--fichiers-seulement]
import { readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gql, check } from "./boutique.mjs";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const FILES = [
  { key: "figtree", path: join(ROOT, "theme/assets/figtree-latin.woff2"), mime: "font/woff2", resource: "FILE", type: "FILE" },
  { key: "young", path: join(ROOT, "theme/assets/young-serif-latin.woff2"), mime: "font/woff2", resource: "FILE", type: "FILE" },
  { key: "logo", path: join(ROOT, "catalogue/checkout/kakaw-logo.png"), mime: "image/png", resource: "IMAGE", type: "IMAGE", alt: "Kakaw" },
];

// Les couleurs du thème (theme/config/settings_data.json et base.css).
const C = { fond: "#f5f6ef", doux: "#e2eacb", bouton: "#507a29", profond: "#3b5a1d", texte: "#2b1d16", bordure: "#dde2cf", blanc: "#ffffff" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensureFile(f) {
  const name = basename(f.path);
  const stem = name.replace(/\.[^.]+$/, "");
  const found = gql(`query ($q: String!) { files(first: 10, query: $q) { nodes { id fileStatus ... on GenericFile { url } ... on MediaImage { image { url } } } } }`, { q: `filename:${stem}*` }).files.nodes;
  const ready = found.find((n) => n.fileStatus === "READY");
  if (ready) { console.log(`${name} : déjà dans les fichiers (${ready.id})`); return ready.id; }

  const target = check("stagedUploadsCreate", gql(
    `mutation ($input: [StagedUploadInput!]!) { stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } } }`,
    { input: [{ filename: name, mimeType: f.mime, resource: f.resource, httpMethod: "POST", fileSize: String(statSync(f.path).size) }] },
  ).stagedUploadsCreate).stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append("file", new Blob([readFileSync(f.path)], { type: f.mime }), name);
  const res = await fetch(target.url, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Envoi de ${name} refusé : ${res.status} ${await res.text()}`);

  const created = check("fileCreate", gql(
    `mutation ($files: [FileCreateInput!]!) { fileCreate(files: $files) { files { id fileStatus } userErrors { field message } } }`,
    { files: [{ originalSource: target.resourceUrl, contentType: f.type, filename: name, alt: f.alt }] },
  ).fileCreate).files[0];
  for (let i = 0; i < 30; i++) {
    const node = gql(`query ($id: ID!) { node(id: $id) { ... on File { fileStatus } } }`, { id: created.id }).node;
    if (node?.fileStatus === "READY") break;
    if (node?.fileStatus === "FAILED") throw new Error(`${name} : traitement refusé par Shopify`);
    await sleep(2000);
  }
  console.log(`${name} : envoyé (${created.id})`);
  return created.id;
}

const ids = {};
for (const f of FILES) ids[f.key] = await ensureFile(f);
if (process.argv.includes("--fichiers-seulement")) process.exit(0);

const profile = gql(`{ checkoutProfiles(first: 1, query: "is_published:true") { nodes { id name } } }`).checkoutProfiles.nodes[0];
console.log(`Profil de checkout publié : ${profile.name} (${profile.id})`);

const button = (bg, text, hover) => ({ background: bg, text, border: bg, hover: { background: hover, text, border: hover } });
const input = {
  designSystem: {
    colors: {
      global: { brand: C.bouton, accent: C.bouton, decorative: C.profond },
      schemes: {
        scheme1: {
          base: { background: C.fond, text: C.texte, border: C.bordure, icon: C.profond, accent: C.bouton },
          control: { background: C.blanc, text: C.texte, border: C.bordure, accent: C.bouton, selected: { background: C.blanc, text: C.texte, border: C.bouton, accent: C.bouton } },
          primaryButton: button(C.bouton, C.blanc, C.profond),
          secondaryButton: { background: C.fond, text: C.profond, border: C.profond, hover: { background: C.doux, text: C.profond, border: C.profond } },
        },
        scheme2: {
          base: { background: C.doux, text: C.texte, border: C.bordure, icon: C.profond, accent: C.bouton },
          control: { background: C.blanc, text: C.texte, border: C.bordure, accent: C.bouton, selected: { background: C.blanc, text: C.texte, border: C.bouton, accent: C.bouton } },
          primaryButton: button(C.bouton, C.blanc, C.profond),
        },
      },
    },
    typography: {
      primary: { customFontGroup: { base: { genericFileId: ids.figtree, weight: 400 }, bold: { genericFileId: ids.figtree, weight: 600 }, loadingStrategy: "SWAP" } },
      secondary: { customFontGroup: { base: { genericFileId: ids.young, weight: 400 }, bold: { genericFileId: ids.young, weight: 400 }, loadingStrategy: "SWAP" } },
    },
    cornerRadius: { small: 6, base: 6, large: 10 },
  },
  customizations: {
    header: { alignment: "START", logo: { image: { mediaImageId: ids.logo }, maxWidth: 140 } },
    main: { colorScheme: "COLOR_SCHEME1" },
    orderSummary: { colorScheme: "COLOR_SCHEME2" },
    headingLevel1: { typography: { font: "SECONDARY", weight: "BASE" } },
    headingLevel2: { typography: { font: "SECONDARY", weight: "BASE" } },
    headingLevel3: { typography: { font: "PRIMARY", weight: "BOLD" } },
    primaryButton: { cornerRadius: "BASE", typography: { font: "PRIMARY", weight: "BOLD" } },
  },
};

const out = check("checkoutBrandingUpsert", gql(
  `mutation ($id: ID!, $input: CheckoutBrandingInput!) { checkoutBrandingUpsert(checkoutProfileId: $id, checkoutBrandingInput: $input) { checkoutBranding { designSystem { colors { schemes { scheme1 { base { background text } } } } } } userErrors { field message } } }`,
  { id: profile.id, input },
).checkoutBrandingUpsert);
console.log("Habillage appliqué :", JSON.stringify(out.checkoutBranding.designSystem.colors.schemes.scheme1.base));
