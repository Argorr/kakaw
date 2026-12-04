#!/usr/bin/env node
// Marchés et livraison de Kakaw, relançable : ne crée que ce qui manque et remet les seuils aux valeurs ci-dessous.
//  - marchés Royaume-Uni (GBP) et Suisse (CHF), à côté du marché France (EUR) ;
//  - livraison Standard dans chaque marché, offerte dès le seuil du marché.
// Usage : node scripts/marches.mjs [--store <boutique>]
import { gql, check } from "./boutique.mjs";

// Seuils de livraison offerte, à garder alignés avec le thème (barre du panier, bannière).
const FRANCE = { seuil: 45 };
const MARCHES = [
  { handle: "gb", nom: "Royaume-Uni", pays: "GB", devise: "GBP", standard: 9.9, seuil: 40 },
  { handle: "ch", nom: "Suisse", pays: "CH", devise: "CHF", standard: 12.9, seuil: 45 },
];

// 1. Marchés
const { markets } = gql(`{ markets(first: 20) { nodes { id handle name } } }`);
for (const m of MARCHES) {
  if (markets.nodes.some((n) => n.handle === m.handle)) {
    console.log(`Marché ${m.nom} : déjà là`);
    continue;
  }
  const r = gql(
    `mutation ($input: MarketCreateInput!) { marketCreate(input: $input) { market { id handle } userErrors { field message code } } }`,
    {
      input: {
        name: m.nom,
        handle: m.handle,
        status: "ACTIVE",
        conditions: { regionsCondition: { regions: [{ countryCode: m.pays }] } },
        currencySettings: { baseCurrency: m.devise, localCurrencies: false, roundingEnabled: true },
      },
    }
  );
  check(`Marché ${m.nom}`, r.marketCreate);
  console.log(`Marché ${m.nom} : créé (${r.marketCreate.market.id})`);
}

// 2. Livraison. La boutique est en « livraison par marché » (shop.features.marketDrivenShipping) : les tarifs vivent
// dans chaque marché (Market.delivery.shipping) ; les profils de livraison (deliveryProfiles) n'ont plus d'effet.
const Q_LIVRAISON = `{ markets(first: 20) { nodes { id handle name delivery { shipping { optionDefinitions(first: 10) { nodes {
  __typename id ... on DeliveryFlatRateOptionDefinition { name currency freeDeliveryMinimumValue { amount } } } } } } } } }`;
const UPDATE = `mutation ($id: ID!, $input: MarketUpdateInput!) {
  marketUpdate(id: $id, input: $input) { market { id } userErrors { field message code } } }`;
const parMarche = gql(Q_LIVRAISON).markets.nodes;
// Chaque tarif doit partir d'un entrepôt : un tarif sans entrepôt de départ rend tous les produits « épuisés » dans
// le marché (rien ne peut y être expédié). Vu le 04/12 sur le Royaume-Uni et la Suisse.
const entrepots = gql(`{ locations(first: 10) { nodes { id shipsInventory } } }`).locations.nodes
  .filter((l) => l.shipsInventory)
  .map((l) => l.id);

const fr = parMarche.find((n) => n.handle === "fr");
const standardFr = fr.delivery.shipping.optionDefinitions.nodes.find((o) => o.name === "Standard");
if (Number(standardFr.freeDeliveryMinimumValue?.amount) !== FRANCE.seuil) {
  const r = gql(UPDATE, {
    id: fr.id,
    input: {
      delivery: {
        shipping: {
          optionDefinitionsToUpdate: [
            { flatRate: { id: standardFr.id, freeDeliveryMinimumValue: { amount: FRANCE.seuil, currencyCode: "EUR" } } },
          ],
        },
      },
    },
  });
  check("Livraison France", r.marketUpdate);
  console.log(`France : livraison offerte ${standardFr.freeDeliveryMinimumValue?.amount} € -> ${FRANCE.seuil} €`);
} else {
  console.log(`France : livraison offerte dès ${FRANCE.seuil} € (rien à changer)`);
}

for (const m of MARCHES) {
  const n = parMarche.find((x) => x.handle === m.handle);
  if (n.delivery.shipping?.optionDefinitions.nodes.length) {
    console.log(`Livraison ${m.nom} : déjà réglée`);
    continue;
  }
  const r = gql(UPDATE, {
    id: n.id,
    input: {
      delivery: {
        shipping: {
          isEnabled: true,
          optionDefinitionsToCreate: [
            {
              flatRate: {
                name: "Standard",
                currency: m.devise,
                freeDeliveryMinimumValue: { amount: m.seuil, currencyCode: m.devise },
                rateGroups: [
                  { rate: { price: { amount: m.standard, currencyCode: m.devise } }, conditions: { originLocationsToAdd: entrepots } },
                ],
              },
            },
          ],
        },
      },
    },
  });
  check(`Livraison ${m.nom}`, r.marketUpdate);
  console.log(`Livraison ${m.nom} : Standard ${m.standard} ${m.devise}, offerte dès ${m.seuil} ${m.devise}`);
}

// 2 bis. Réparation : tarifs sans entrepôt de départ.
const Q_GROUPES = `{ markets(first: 20) { nodes { id handle delivery { shipping { optionDefinitions(first: 10) { nodes {
  id ... on DeliveryFlatRateOptionDefinition { name rateGroups(first: 5) { nodes { id conditions { originLocations(first: 5) { nodes { id } } } } } } } } } } } } }`;
for (const n of gql(Q_GROUPES).markets.nodes) {
  for (const o of n.delivery.shipping?.optionDefinitions.nodes || []) {
    const vides = (o.rateGroups?.nodes || []).filter((g) => !g.conditions?.originLocations.nodes.length);
    if (!vides.length) continue;
    const r = gql(UPDATE, {
      id: n.id,
      input: {
        delivery: {
          shipping: {
            optionDefinitionsToUpdate: [
              { flatRate: { id: o.id, rateGroupsToUpdate: vides.map((g) => ({ id: g.id, conditions: { originLocationsToAdd: entrepots } })) } },
            ],
          },
        },
      },
    });
    check(`Entrepôt du tarif ${o.name} (${n.handle})`, r.marketUpdate);
    console.log(`Tarif ${o.name} (${n.handle}) : part maintenant de l'entrepôt de la boutique`);
  }
}

// 3. Langues et adresses. Le français est la langue principale (changée dans l'admin le 04/12, l'API ne le peut pas).
// Adresse principale : français, anglais sous /en (France et Suisse). Royaume-Uni : /en-gb en anglais, /fr-gb en option.
const { shopLocales } = gql(`{ shopLocales { locale primary published } }`);
if (!shopLocales.some((l) => l.locale === "en")) {
  check("Anglais", gql(`mutation { shopLocaleEnable(locale: "en") { shopLocale { locale } userErrors { field message } } }`).shopLocaleEnable);
  console.log("Anglais : activé");
}
if (!shopLocales.find((l) => l.locale === "en")?.published) {
  const r = gql(`mutation { shopLocaleUpdate(locale: "en", shopLocale: { published: true }) { shopLocale { published } userErrors { field message } } }`);
  check("Anglais publié", r.shopLocaleUpdate);
  console.log("Anglais : publié");
}

const presences = gql(`{ webPresences(first: 10) { nodes { id subfolderSuffix defaultLocale { locale } alternateLocales { locale } } } }`).webPresences.nodes;
const racine = presences.find((p) => !p.subfolderSuffix);
if (!racine.alternateLocales.some((l) => l.locale === "en")) {
  const r = gql(`mutation ($id: ID!) { webPresenceUpdate(id: $id, input: { alternateLocales: ["en"] }) { webPresence { id } userErrors { field message } } }`, { id: racine.id });
  check("Adresse principale", r.webPresenceUpdate);
  console.log("Adresse principale : français, anglais sous /en");
}

const ADRESSES = [{ marche: "gb", suffixe: "gb", langue: "en", autres: ["fr"] }];
const marchesIds = gql(`{ markets(first: 20) { nodes { id handle webPresences(first: 5) { nodes { id } } } } }`).markets.nodes;
for (const a of ADRESSES) {
  let p = presences.find((x) => x.subfolderSuffix === a.suffixe);
  if (!p) {
    const r = gql(
      `mutation ($input: WebPresenceCreateInput!) { webPresenceCreate(input: $input) { webPresence { id } userErrors { field message } } }`,
      { input: { defaultLocale: a.langue, alternateLocales: a.autres, subfolderSuffix: a.suffixe } }
    );
    p = check(`Adresse /${a.langue}-${a.suffixe}`, r.webPresenceCreate).webPresence;
    console.log(`Adresse /${a.langue}-${a.suffixe} : créée`);
  }
  const m = marchesIds.find((x) => x.handle === a.marche);
  if (!m.webPresences.nodes.some((x) => x.id === p.id)) {
    check(`Adresse du marché ${a.marche}`, gql(UPDATE, { id: m.id, input: { webPresencesToAdd: [p.id] } }).marketUpdate);
    console.log(`Adresse /${a.langue}-${a.suffixe} : rattachée au marché ${a.marche}`);
  }
}
