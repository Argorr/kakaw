#!/usr/bin/env node
// Crée le catalogue Kakaw dans la boutique à partir de catalogue/produits.json :
// définitions de metafields, collections, photos, produits, publication sur la boutique en ligne,
// images de la page d'accueil (Fichiers) et menus. Relançable : ce qui existe déjà est mis à jour, pas dupliqué.
//
// Prérequis : shopify store auth --store <boutique> --scopes write_products,write_files,write_publications,write_inventory,read_locations,write_online_store_navigation
// Usage : node scripts/catalogue.mjs [--store kakaw-n9vbjmv2.myshopify.com] [--dry-run]
//         node scripts/catalogue.mjs --photos    (photos des produits seulement)
//         node scripts/catalogue.mjs --accueil   (images de l'accueil seulement)
//         node scripts/catalogue.mjs --textes    (descriptions des produits seulement)

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const STORE = args.includes("--store") ? args[args.indexOf("--store") + 1] : "kakaw-n9vbjmv2.myshopify.com";
const DRY = args.includes("--dry-run");
const STATE_FILE = join(ROOT, "scripts", "etat-boutique.json");
const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : { fichiers: {} };
state.photos ||= {};
const saveState = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");

const CLI = join(execFileSync("npm", ["root", "-g"], { shell: true, encoding: "utf8" }).trim(), "@shopify", "cli", "bin", "run.js");
const TMP = mkdtempSync(join(tmpdir(), "kakaw-"));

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

const log = (...m) => console.log(...m);

// ---------- Opérations GraphQL ----------
const Q_SETUP = `query Setup {
  publications(first: 20) { nodes { id name catalog { title } } }
  locations(first: 5) { nodes { id name } }
}`;
const M_MFDEF = `mutation DefineMetafield($definition: MetafieldDefinitionInput!) {
  metafieldDefinitionCreate(definition: $definition) { createdDefinition { id } userErrors { field message code } }
}`;
const Q_MFDEF = `query MetafieldDefinition($key: String!) {
  metafieldDefinitions(first: 1, ownerType: PRODUCT, namespace: "custom", key: $key) { nodes { id type { name } } }
}`;
const M_MFDEF_DELETE = `mutation DeleteMetafieldDefinition($id: ID!) {
  metafieldDefinitionDelete(id: $id, deleteAllAssociatedMetafields: true) { deletedDefinitionId userErrors { field message } }
}`;
const Q_COLLECTION = `query CollectionByHandle($handle: String!) {
  collectionByIdentifier(identifier: { handle: $handle }) { id }
}`;
const M_COLLECTION = `mutation CreateCollection($input: CollectionCreateInput!) {
  collectionCreate(collection: $input) { collection { id } userErrors { field message } }
}`;
const Q_PRODUCT = `query ProductByHandle($handle: String!) {
  productByIdentifier(identifier: { handle: $handle }) { id mediaCount { count } }
}`;
const M_STAGE = `mutation StageUploads($input: [StagedUploadInput!]!) {
  stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } }
}`;
const Q_PRODUCT_MEDIA = `query ProductMedia($handle: String!) {
  productByIdentifier(identifier: { handle: $handle }) { id media(first: 10) { nodes { id mediaContentType } } }
}`;
const M_FILE_UPDATE = `mutation ReplaceImage($files: [FileUpdateInput!]!) {
  fileUpdate(files: $files) { files { id fileStatus } userErrors { field message code } }
}`;
const Q_PRODUCT_TEXT = `query ProductText($handle: String!) {
  productByIdentifier(identifier: { handle: $handle }) { id descriptionHtml }
}`;
const M_PRODUCT_DESCRIPTION = `mutation UpdateDescription($product: ProductUpdateInput!) {
  productUpdate(product: $product) { product { id } userErrors { field message } }
}`;
const M_PRODUCT_SET = `mutation ProductSet($input: ProductSetInput!, $identifier: ProductSetIdentifiers) {
  productSet(input: $input, identifier: $identifier, synchronous: true) { product { id handle } userErrors { field message code } }
}`;
const M_PUBLISH = `mutation Publish($id: ID!, $input: [PublicationInput!]!) {
  publishablePublish(id: $id, input: $input) { userErrors { field message } }
}`;
const M_FILE = `mutation CreateFiles($files: [FileCreateInput!]!) {
  fileCreate(files: $files) { files { id fileStatus } userErrors { field message } }
}`;
const Q_FILE = `query FileStatus($id: ID!) {
  node(id: $id) { ... on MediaImage { fileStatus image { url } } }
}`;
const Q_MENUS = `query Menus {
  menus(first: 20) { nodes { id handle title items { title type resourceId url } } }
}`;
const M_MENU = `mutation UpdateMenu($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) {
  menuUpdate(id: $id, title: $title, items: $items) { menu { id } userErrors { field message } }
}`;

// ---------- Données ----------
const catalogue = JSON.parse(readFileSync(join(ROOT, "catalogue", "produits.json"), "utf8"));
const contenu = JSON.parse(readFileSync(join(ROOT, "catalogue", "contenu.json"), "utf8"));
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const toHtml = (text) => text.split("\n").filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join("");
const CHOCOLAT = { lait: "Chocolat au lait", noir: "Chocolat noir", blanc: "Chocolat blanc" };
const BEST_SELLERS = ["truffes-cacao-pur", "coffret-signature", "tablette-lait-45-grue", "coffret-decouverte"];
const HOME_IMAGES = {
  // Ouverture de l'accueil (image IA, piste A « l'écrin ouvert », choisie le 01/12/2026). L'ancienne clé « hero »
  // (photo 046) reste dans etat-boutique.json mais n'est plus utilisée.
  hero_ecrin: "photos/accueil-ia/accueil-a-large.jpg",
  hero_ecrin_mobile: "photos/accueil-ia/accueil-a-mobile.jpg",
  // Section « Coffret à composer » : photo IA depuis le 02/12/2026 (l'ancienne clé « box », photo 063 avec une
  // carte « Thank you », reste dans etat-boutique.json mais n'est plus utilisée).
  box_ia: "photos/produits-ia/coffret-a-composer.jpg",
  // Abonnement en mise en page éditoriale (idée 2, 02/12/2026) : piste C « la coupe » de l'ouverture.
  abonnement: "photos/accueil-ia/accueil-c-large.jpg",
  abonnement_mobile: "photos/accueil-ia/accueil-c-mobile.jpg",
  story: "photos/cacao/111-cabosse-jaune-sur-tronc-moussu-unsplash.jpg",
  story_1: "photos/cacao/109-feves-sechees-dans-la-main-unsplash.jpg",
  story_2: "photos/cacao/117-fruits-du-cacaoyer-unsplash.jpg",
  story_3: "photos/textures/176-chocolat-fondu-qui-coule-d-une-spatule-unsplash.jpg",
};
const ALT = {
  hero_ecrin: "Écrin ouvert rempli de bonbons de chocolat noir, au lait et blanc, feuille d'or et éclats de pistache",
  hero_ecrin_mobile: "Écrin ouvert rempli de bonbons de chocolat noir, au lait et blanc, feuille d'or et éclats de pistache",
  box_ia: "Coffret brun cacao ouvert, bonbons de chocolat rangés dans des caissettes, deux places encore vides",
  abonnement: "Rangée de bonbons de chocolat, certains coupés en deux : ganache, caramel, pistache, framboise",
  abonnement_mobile: "Rangée de bonbons de chocolat, certains coupés en deux : ganache, caramel, pistache, framboise",
  story: "Cabosse jaune sur un tronc moussu",
  story_1: "Fèves de cacao séchées dans une main",
  story_2: "Fruits du cacaoyer",
  story_3: "Chocolat fondu qui coule d'une spatule",
};

function subtitle(p) {
  if (p.description_courte) return p.description_courte;
  if (p.chocolat) return CHOCOLAT[p.chocolat];
  if (p.variantes) return p.variantes.map((v) => v.option.replace(" pièces", "")).join(" ou ") + " pièces";
  if (p.poids_g) return `Tablette de ${p.poids_g} g`;
  return null;
}

function metafields(p, collectionHandle) {
  const m = [];
  const sub = subtitle(p);
  if (sub) m.push({ namespace: "custom", key: "subtitle", type: "single_line_text_field", value: sub });
  if (p.poids_g) m.push({ namespace: "custom", key: "poids_g", type: "number_integer", value: String(p.poids_g) });
  const pct = p.titre.match(/(\d+)\s?%/);
  if (pct) m.push({ namespace: "custom", key: "cacao_pct", type: "number_integer", value: pct[1] });
  if (collectionHandle === "editions-ephemeres") m.push({ namespace: "custom", key: "badge", type: "single_line_text_field", value: "Édition limitée" });
  if (p.ambiance) m.push({ namespace: "custom", key: "ambiance", type: "single_line_text_field", value: p.ambiance });
  if (p.stock) m.push({ namespace: "custom", key: "tirage", type: "number_integer", value: String(p.stock) });
  // Dernier jour de vente d'une édition éphémère : le thème masque l'achat après, la Function de l'app bloque le paiement
  if (p.fin_edition) m.push({ namespace: "custom", key: "fin_edition", type: "date", value: p.fin_edition });
  const c = contenu.produits[p.handle];
  if (c) {
    if (c.origine) m.push({ namespace: "custom", key: "origine", type: "single_line_text_field", value: c.origine });
    m.push({ namespace: "custom", key: "allergenes", type: "list.single_line_text_field", value: JSON.stringify(c.allergenes || []) });
    m.push({ namespace: "custom", key: "allergenes_detail", type: "json", value: JSON.stringify(c.allergenes_detail || {}) });
    if (c.allergenes_note) m.push({ namespace: "custom", key: "allergenes_note", type: "single_line_text_field", value: c.allergenes_note });
    const storage = contenu.conservation[c.conservation];
    if (storage) m.push({ namespace: "custom", key: "conservation", type: "multi_line_text_field", value: storage });
  }
  return m;
}

// ---------- Étapes ----------
async function uploadImage(relPath) {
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
  return target.resourceUrl;
}

function defineMetafields() {
  const defs = [
    ["subtitle", "Sous-titre", "single_line_text_field"],
    ["badge", "Badge", "single_line_text_field"],
    ["cacao_pct", "Cacao (%)", "number_integer"],
    ["poids_g", "Poids (g)", "number_integer"],
    ["origine", "Origine", "single_line_text_field"],
    ["allergenes", "Allergènes", "list.single_line_text_field"],
    ["allergenes_detail", "Allergènes : ingrédients", "json"],
    ["ambiance", "Ambiance de la fiche (éditions)", "single_line_text_field"],
    ["tirage", "Tirage (exemplaires)", "number_integer"],
    ["fin_edition", "Fin de l'édition (dernier jour de vente)", "date"],
    ["allergenes_note", "Allergènes : précision", "single_line_text_field"],
    ["conservation", "Conservation", "multi_line_text_field"],
  ];
  for (const [key, name, type] of defs) {
    const existing = gql(Q_MFDEF, { key }).metafieldDefinitions.nodes[0];
    if (existing && existing.type.name !== type) {
      check(gql(M_MFDEF_DELETE, { id: existing.id }, { mutation: true }).metafieldDefinitionDelete, `suppression de custom.${key}`);
      log(`  metafield custom.${key} : type ${existing.type.name} remplacé par ${type}`);
    }
    const r = gql(M_MFDEF, { definition: { ownerType: "PRODUCT", namespace: "custom", key, name, type, access: { storefront: "PUBLIC_READ" } } }, { mutation: true }).metafieldDefinitionCreate;
    const taken = r.userErrors.some((e) => e.code === "TAKEN");
    if (r.userErrors.length && !taken) check(r, `metafield ${key}`);
    log(`  metafield custom.${key} ${taken ? "(existe déjà)" : "créé"}`);
  }
}

function ensureCollection(handle, title, onlineStore, templateSuffix) {
  let id = gql(Q_COLLECTION, { handle }).collectionByIdentifier?.id;
  if (!id) {
    id = check(gql(M_COLLECTION, { input: { handle, title, ...(templateSuffix && { templateSuffix }) } }, { mutation: true }).collectionCreate, `collection ${handle}`).collection.id;
    log(`  collection ${handle} créée`);
  } else log(`  collection ${handle} (existe déjà)`);
  if (onlineStore) check(gql(M_PUBLISH, { id, input: [{ publicationId: onlineStore }] }, { mutation: true }).publishablePublish, `publication ${handle}`);
  return id;
}

async function upsertProduct(p, collectionIds, collectionHandle, location, onlineStore) {
  const existing = gql(Q_PRODUCT, { handle: p.handle }).productByIdentifier;
  const optionName = p.variantes ? "Taille" : "Title";
  const values = p.variantes ? p.variantes.map((v) => ({ name: v.option, price: v.prix })) : [{ name: "Default Title", price: p.prix }];

  const input = {
    handle: p.handle,
    title: p.titre,
    vendor: "Kakaw",
    productType: catalogue.collections.find((c) => c.handle === collectionHandle).titre,
    status: "ACTIVE",
    ...(p.modele && { templateSuffix: p.modele }),
    ...(contenu.produits[p.handle]?.description ? { descriptionHtml: toHtml(contenu.produits[p.handle].description) } : {}),
    collections: collectionIds,
    metafields: metafields(p, collectionHandle),
    productOptions: [{ name: optionName, values: values.map((v) => ({ name: v.name })) }],
    variants: values.map((v) => ({
      optionValues: [{ optionName, name: v.name }],
      price: v.price.toFixed(2),
      inventoryItem: { tracked: Boolean(p.stock) },
      ...(p.stock && location ? { inventoryQuantities: [{ locationId: location, name: "available", quantity: p.stock }] } : {}),
    })),
  };
  // Photo envoyée si le produit n'en a pas, ou remplacée si elle a changé dans produits.json depuis le dernier envoi.
  const photoChanged = state.photos[p.handle] && state.photos[p.handle] !== p.photo;
  if (!existing || existing.mediaCount.count === 0 || photoChanged) {
    input.files = [{ originalSource: await uploadImage(p.photo), contentType: "IMAGE", alt: p.titre }];
  }
  const product = check(gql(M_PRODUCT_SET, { input, identifier: { handle: p.handle } }, { mutation: true }).productSet, `produit ${p.handle}`).product;
  if (onlineStore) check(gql(M_PUBLISH, { id: product.id, input: [{ publicationId: onlineStore }] }, { mutation: true }).publishablePublish, `publication ${p.handle}`);
  state.photos[p.handle] = p.photo;
  saveState();
  log(`  ${existing ? "mis à jour" : "créé"} : ${p.titre}${photoChanged ? ", photo remplacée" : ""}`);
  return product.id;
}

async function uploadHomeImages() {
  for (const [key, rel] of Object.entries(HOME_IMAGES)) {
    if (state.fichiers[key]?.filename) {
      log(`  ${key} (déjà envoyée)`);
      continue;
    }
    const resourceUrl = await uploadImage(rel);
    const [file] = check(gql(M_FILE, { files: [{ originalSource: resourceUrl, contentType: "IMAGE", alt: ALT[key] }] }, { mutation: true }).fileCreate, `fichier ${key}`).files;
    let url = null;
    for (let i = 0; i < 20 && !url; i++) {
      const node = gql(Q_FILE, { id: file.id }).node;
      if (node?.fileStatus === "FAILED") throw new Error(`Traitement de ${rel} échoué`);
      url = node?.image?.url;
      if (!url) await new Promise((r) => setTimeout(r, 1500));
    }
    if (!url) throw new Error(`${rel} toujours en traitement`);
    const filename = decodeURIComponent(new URL(url).pathname.split("/").pop());
    state.fichiers[key] = { id: file.id, filename, setting: `shopify://shop_images/${filename}` };
    saveState();
    log(`  ${key} → ${filename}`);
  }
}

function updateMenus(collectionIds) {
  const menus = gql(Q_MENUS).menus.nodes;
  const main = menus.find((m) => m.handle === "main-menu");
  const footer = menus.find((m) => m.handle === "footer");
  const item = (title, handle) => ({ title, type: "COLLECTION", resourceId: collectionIds[handle] });
  // Liens ajoutés par scripts/journal.mjs (blog « Journal », lien « Recettes ») : gardés à la fin du menu
  const extras = (menu) =>
    menu.items
      .filter((i) => i.type === "BLOG" || i.type === "HTTP")
      .map(({ title, type, resourceId, url }) => ({ title, type, ...(resourceId ? { resourceId } : {}), ...(type === "HTTP" ? { url } : {}) }));
  if (main) {
    check(
      gql(M_MENU, {
        id: main.id,
        title: main.title,
        items: [{ title: "Boutique", type: "CATALOG" }, item("Éditions limitées", "editions-ephemeres"), item("Bonbons", "bonbons"), item("Coffrets", "coffrets"), item("Truffes", "truffes"), item("Tablettes", "tablettes"), item("Épicerie", "epicerie"), item("Abonnement", "abonnement"), ...extras(main)],
      }, { mutation: true }).menuUpdate,
      "menu principal",
    );
    log("  menu principal mis à jour");
  }
  if (footer) {
    check(
      gql(M_MENU, {
        id: footer.id,
        title: footer.title,
        items: [{ title: "Toute la boutique", type: "CATALOG" }, item("Coffrets", "coffrets"), item("Abonnement", "abonnement"), { title: "Recherche", type: "SEARCH" }, ...extras(footer)],
      }, { mutation: true }).menuUpdate,
      "menu du pied de page",
    );
    log("  menu du pied de page mis à jour");
  }
}

// ---------- Programme ----------
const total = catalogue.collections.reduce((n, c) => n + c.produits.length, 0);
log(`Boutique : ${STORE}`);
log(`${catalogue.collections.length} collections + best-sellers, ${total} produits, ${Object.keys(HOME_IMAGES).length} images d'accueil.`);
if (DRY) {
  for (const c of catalogue.collections) log(`- ${c.titre} : ${c.produits.map((p) => p.handle).join(", ")}`);
  log(`- Best-sellers : ${BEST_SELLERS.join(", ")}`);
  rmSync(TMP, { recursive: true, force: true });
  process.exit(0);
}

// --accueil : envoie seulement les images de la page d'accueil (ne touche ni aux produits ni au stock des éditions).
if (args.includes("--accueil")) {
  try {
    log("Images de la page d'accueil");
    await uploadHomeImages();
    log("Terminé.");
  } finally {
    rmSync(TMP, { recursive: true, force: true });
  }
  process.exit(0);
}

// --photos : remplace seulement la photo des produits dont le chemin a changé dans produits.json depuis le dernier
// envoi (contenu du fichier remplacé sur place, même média). Ne touche ni aux textes, ni aux prix, ni au stock.
if (args.includes("--photos")) {
  try {
    log("Photos des produits");
    for (const c of catalogue.collections) {
      for (const p of c.produits) {
        if (state.photos[p.handle] === p.photo) continue;
        const product = gql(Q_PRODUCT_MEDIA, { handle: p.handle }).productByIdentifier;
        const image = product?.media.nodes.find((m) => m.mediaContentType === "IMAGE");
        if (!image) {
          log(`  ${p.handle} : pas de photo dans la boutique, à envoyer avec le script complet`);
          continue;
        }
        const source = await uploadImage(p.photo);
        check(gql(M_FILE_UPDATE, { files: [{ id: image.id, originalSource: source, alt: p.titre }] }, { mutation: true }).fileUpdate, `photo ${p.handle}`);
        state.photos[p.handle] = p.photo;
        saveState();
        log(`  ${p.titre} : photo remplacée`);
      }
    }
    log("Terminé.");
  } finally {
    rmSync(TMP, { recursive: true, force: true });
  }
  process.exit(0);
}

// --textes : met à jour seulement les descriptions qui diffèrent de catalogue/contenu.json.
if (args.includes("--textes")) {
  try {
    log("Descriptions des produits");
    for (const c of catalogue.collections) {
      for (const p of c.produits) {
        const text = contenu.produits[p.handle]?.description;
        if (!text) continue;
        const product = gql(Q_PRODUCT_TEXT, { handle: p.handle }).productByIdentifier;
        if (!product || product.descriptionHtml === toHtml(text)) continue;
        check(gql(M_PRODUCT_DESCRIPTION, { product: { id: product.id, descriptionHtml: toHtml(text) } }, { mutation: true }).productUpdate, `description ${p.handle}`);
        log(`  ${p.titre} : description mise à jour`);
      }
    }
    log("Terminé.");
  } finally {
    rmSync(TMP, { recursive: true, force: true });
  }
  process.exit(0);
}

try {
  const setup = gql(Q_SETUP);
  const onlineStore = setup.publications.nodes.find((p) => /online store|boutique en ligne/i.test(`${p.catalog?.title || ""} ${p.name || ""}`))?.id;
  const location = setup.locations.nodes[0]?.id;
  if (!onlineStore) log("  (canal Boutique en ligne introuvable : rien ne sera publié)");

  log("Metafields");
  defineMetafields();

  log("Collections");
  const collectionIds = {};
  for (const c of catalogue.collections) collectionIds[c.handle] = ensureCollection(c.handle, c.titre, onlineStore, c.modele);
  collectionIds["best-sellers"] = ensureCollection("best-sellers", "Best-sellers", onlineStore);

  log("Produits");
  for (const c of catalogue.collections) {
    for (const p of c.produits) {
      const ids = [collectionIds[c.handle]];
      if (BEST_SELLERS.includes(p.handle)) ids.push(collectionIds["best-sellers"]);
      await upsertProduct(p, ids, c.handle, location, onlineStore);
    }
  }

  log("Images de la page d'accueil");
  await uploadHomeImages();

  log("Menus");
  updateMenus(collectionIds);

  log("Terminé.");
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
