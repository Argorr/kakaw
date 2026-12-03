#!/usr/bin/env node
// Crée le journal (blog) de Kakaw et ses articles à partir de catalogue/journal.json : renomme le blog par défaut
// « News » en « Le journal » (handle journal), définit les metafields d'article des recettes, envoie les photos,
// crée ou met à jour chaque article (même handle = mise à jour, pas de doublon), ajoute « Journal » au menu
// principal et « Recettes » au pied de page. Relançable.
//
// Prérequis : shopify store auth --store <boutique> --scopes ...,write_content (en plus de ceux de catalogue.mjs)
// Usage : node scripts/journal.mjs [--store kakaw-n9vbjmv2.myshopify.com]

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const STORE = args.includes("--store") ? args[args.indexOf("--store") + 1] : "kakaw-n9vbjmv2.myshopify.com";
const STATE_FILE = join(ROOT, "scripts", "etat-boutique.json");
const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};
state.journal ||= { photos: {} };
const saveState = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
const journal = JSON.parse(readFileSync(join(ROOT, "catalogue", "journal.json"), "utf8"));
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CLI = join(execFileSync("npm", ["root", "-g"], { shell: true, encoding: "utf8" }).trim(), "@shopify", "cli", "bin", "run.js");
const TMP = mkdtempSync(join(tmpdir(), "kakaw-journal-"));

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
  const res = JSON.parse(body);
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

function check(payload, what) {
  const errs = payload?.userErrors || [];
  if (errs.length) throw new Error(`${what} : ${errs.map((e) => `${(e.field || []).join(".")} ${e.message}`).join(" ; ")}`);
  return payload;
}

// ---------- Opérations ----------
const Q_BLOGS = `query { blogs(first: 20) { nodes { id handle title } } }`;
const M_BLOG_UPDATE = `mutation($id: ID!, $blog: BlogUpdateInput!) { blogUpdate(id: $id, blog: $blog) { blog { id handle title } userErrors { field message } } }`;
const M_BLOG_CREATE = `mutation($blog: BlogCreateInput!) { blogCreate(blog: $blog) { blog { id handle title } userErrors { field message } } }`;
const Q_DEFS = `query { metafieldDefinitions(first: 50, ownerType: ARTICLE) { nodes { id namespace key } } }`;
const M_DEF = `mutation($definition: MetafieldDefinitionInput!) { metafieldDefinitionCreate(definition: $definition) { createdDefinition { id } userErrors { field message code } } }`;
const M_STAGE = `mutation($input: [StagedUploadInput!]!) { stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } } }`;
const M_FILE = `mutation($files: [FileCreateInput!]!) { fileCreate(files: $files) { files { id fileStatus } userErrors { field message } } }`;
const Q_FILE = `query($id: ID!) { node(id: $id) { ... on MediaImage { fileStatus image { url } } } }`;
const Q_ARTICLES = `query($id: ID!) { blog(id: $id) { articles(first: 100) { nodes { id handle } } } }`;
const Q_PRODUCTS = `query($q: String!) { products(first: 50, query: $q) { nodes { id handle } } }`;
const M_ARTICLE_CREATE = `mutation($article: ArticleCreateInput!) { articleCreate(article: $article) { article { id handle } userErrors { field message } } }`;
const M_ARTICLE_UPDATE = `mutation($id: ID!, $article: ArticleUpdateInput!) { articleUpdate(id: $id, article: $article) { article { id handle } userErrors { field message } } }`;
const Q_MENUS = `query { menus(first: 20) { nodes { id handle title items { title type resourceId url tags items { title type resourceId url tags } } } } }`;
const M_MENU = `mutation($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) { menuUpdate(id: $id, title: $title, items: $items) { menu { id } userErrors { field message } } }`;

// ---------- Étapes ----------
function ensureBlog() {
  const { handle, title, ancien_handle } = journal.blog;
  const blogs = gql(Q_BLOGS).blogs.nodes;
  let blog = blogs.find((b) => b.handle === handle);
  if (!blog) {
    const old = blogs.find((b) => b.handle === ancien_handle);
    if (old) {
      blog = check(
        gql(M_BLOG_UPDATE, { id: old.id, blog: { title, handle, commentPolicy: "CLOSED", redirectNewHandle: true } }, { mutation: true }).blogUpdate,
        "blog",
      ).blog;
      log(`  blog « ${old.title} » renommé en « ${blog.title} » (/blogs/${blog.handle})`);
    } else {
      blog = check(gql(M_BLOG_CREATE, { blog: { title, handle, commentPolicy: "CLOSED" } }, { mutation: true }).blogCreate, "blog").blog;
      log(`  blog « ${blog.title} » créé`);
    }
  } else {
    log(`  blog « ${blog.title} » déjà en place`);
  }
  return blog;
}

function defineMetafields() {
  const defs = [
    ["temps", "Recette : temps", "single_line_text_field"],
    ["portions", "Recette : pour", "single_line_text_field"],
    ["difficulte", "Recette : difficulté", "single_line_text_field"],
    ["ingredients", "Recette : ingrédients (un par ligne)", "multi_line_text_field"],
    ["produits", "Chocolats de l'article", "list.product_reference"],
  ];
  const existing = new Set(gql(Q_DEFS).metafieldDefinitions.nodes.map((d) => `${d.namespace}.${d.key}`));
  for (const [key, name, type] of defs) {
    if (existing.has(`custom.${key}`)) continue;
    check(
      gql(M_DEF, { definition: { ownerType: "ARTICLE", namespace: "custom", key, name, type, access: { storefront: "PUBLIC_READ" } } }, { mutation: true })
        .metafieldDefinitionCreate,
      `définition ${key}`,
    );
    log(`  définition custom.${key} créée`);
  }
}

async function uploadPhoto(relPath, alt) {
  if (state.journal.photos[relPath]) return state.journal.photos[relPath];
  const abs = join(ROOT, relPath);
  const [target] = check(
    gql(M_STAGE, { input: [{ resource: "IMAGE", filename: basename(abs), mimeType: "image/jpeg", httpMethod: "POST", fileSize: String(statSync(abs).size) }] }, { mutation: true }).stagedUploadsCreate,
    "stagedUploadsCreate",
  ).stagedTargets;
  const form = new FormData();
  for (const { name, value } of target.parameters) form.append(name, value);
  form.append("file", new Blob([readFileSync(abs)], { type: "image/jpeg" }), basename(abs));
  const res = await fetch(target.url, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Envoi de ${relPath} refusé (${res.status})`);
  const [file] = check(gql(M_FILE, { files: [{ originalSource: target.resourceUrl, contentType: "IMAGE", alt }] }, { mutation: true }).fileCreate, `fichier ${relPath}`).files;
  for (let i = 0; i < 30; i++) {
    const node = gql(Q_FILE, { id: file.id }).node;
    if (node?.fileStatus === "READY" && node.image?.url) {
      state.journal.photos[relPath] = node.image.url;
      saveState();
      log(`  photo envoyée : ${basename(relPath)}`);
      return node.image.url;
    }
    if (node?.fileStatus === "FAILED") throw new Error(`Traitement de ${relPath} échoué`);
    await sleep(2000);
  }
  throw new Error(`${relPath} toujours en traitement après une minute`);
}

function productIds() {
  const handles = [...new Set(journal.articles.flatMap((a) => a.produits || []))];
  const nodes = gql(Q_PRODUCTS, { q: handles.map((h) => `handle:${h}`).join(" OR ") }).products.nodes;
  const ids = Object.fromEntries(nodes.map((p) => [p.handle, p.id]));
  for (const h of handles) if (!ids[h]) throw new Error(`Produit introuvable : ${h}`);
  return ids;
}

async function upsertArticles(blog, ids) {
  const existing = Object.fromEntries(gql(Q_ARTICLES, { id: blog.id }).blog.articles.nodes.map((a) => [a.handle, a.id]));
  for (const a of journal.articles) {
    const metafields = [];
    const text = (key, value) => value && metafields.push({ namespace: "custom", key, type: "single_line_text_field", value });
    text("temps", a.temps);
    text("portions", a.portions);
    text("difficulte", a.difficulte);
    if (a.ingredients) metafields.push({ namespace: "custom", key: "ingredients", type: "multi_line_text_field", value: a.ingredients.join("\n") });
    if (a.produits?.length) metafields.push({ namespace: "custom", key: "produits", type: "list.product_reference", value: JSON.stringify(a.produits.map((h) => ids[h])) });
    const input = {
      title: a.titre,
      handle: a.handle,
      body: a.corps,
      summary: `<p>${a.resume}</p>`,
      tags: a.etiquettes,
      author: { name: journal.auteur },
      image: { url: await uploadPhoto(a.photo, a.alt), altText: a.alt },
      isPublished: true,
      publishDate: a.date,
      metafields,
    };
    if (existing[a.handle]) {
      check(gql(M_ARTICLE_UPDATE, { id: existing[a.handle], article: input }, { mutation: true }).articleUpdate, `article ${a.handle}`);
      log(`  article mis à jour : ${a.titre}`);
    } else {
      check(gql(M_ARTICLE_CREATE, { article: { ...input, blogId: blog.id } }, { mutation: true }).articleCreate, `article ${a.handle}`);
      log(`  article créé : ${a.titre}`);
    }
  }
}

// Recopie un élément de menu existant tel quel (sous-éléments compris) pour menuUpdate
const keepItem = ({ title, type, resourceId, url, tags, items }) => ({
  title,
  type,
  ...(resourceId ? { resourceId } : {}),
  ...(url && type === "HTTP" ? { url } : {}),
  ...(tags?.length ? { tags } : {}),
  ...(items?.length ? { items: items.map(keepItem) } : {}),
});

function updateMenus(blog) {
  const menus = gql(Q_MENUS).menus.nodes;
  const add = (handle, item, what) => {
    const menu = menus.find((m) => m.handle === handle);
    if (!menu) return log(`  menu ${handle} introuvable, ignoré`);
    if (menu.items.some((i) => i.title === item.title)) return log(`  ${what} : déjà présent`);
    check(gql(M_MENU, { id: menu.id, title: menu.title, items: [...menu.items.map(keepItem), item] }, { mutation: true }).menuUpdate, what);
    log(`  ${what} : « ${item.title} » ajouté`);
  };
  add("main-menu", { title: "Journal", type: "BLOG", resourceId: blog.id }, "menu principal");
  add("footer", { title: "Recettes", type: "HTTP", url: `/blogs/${blog.handle}/tagged/recettes` }, "menu du pied de page");
}

// ---------- Programme ----------
try {
  log(`Boutique : ${STORE}`);
  log("Blog");
  const blog = ensureBlog();
  log("Metafields d'article");
  defineMetafields();
  log("Articles");
  await upsertArticles(blog, productIds());
  log("Menus");
  updateMenus(blog);
  log("Terminé.");
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
