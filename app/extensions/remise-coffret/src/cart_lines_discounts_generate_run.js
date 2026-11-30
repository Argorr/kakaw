import { DiscountClass, ProductDiscountSelectionStrategy } from '../generated/api';

/**
 * Remise du coffret à composer : un pourcentage par taille de coffret (une variante par taille).
 *
 * Les paliers sont lus dans le metafield `$app:configuration` de la remise, par exemple :
 * { "paliers": [
 *     { "variantId": "gid://shopify/ProductVariant/1", "pourcentage": 5, "message": "Coffret 9 pièces : −5 %" },
 *     { "variantId": "gid://shopify/ProductVariant/2", "pourcentage": 10, "message": "Coffret 16 pièces : −10 %" }
 * ] }
 *
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

const NO_DISCOUNT = { operations: [] };

/**
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes(DiscountClass.Product)) return NO_DISCOUNT;

  const paliers = input.discount.metafield?.jsonValue?.paliers;
  if (!Array.isArray(paliers) || paliers.length === 0) return NO_DISCOUNT;

  const candidates = [];
  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== 'ProductVariant') continue;
    const palier = paliers.find((p) => p.variantId === line.merchandise.id);
    if (!palier || !(palier.pourcentage > 0)) continue;
    candidates.push({
      message: palier.message,
      targets: [{ cartLine: { id: line.id } }],
      value: { percentage: { value: palier.pourcentage } },
    });
  }

  if (candidates.length === 0) return NO_DISCOUNT;

  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates,
          selectionStrategy: ProductDiscountSelectionStrategy.All,
        },
      },
    ],
  };
}
