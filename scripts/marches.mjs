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
                rateGroups: [{ rate: { price: { amount: m.standard, currencyCode: m.devise } } }],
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
