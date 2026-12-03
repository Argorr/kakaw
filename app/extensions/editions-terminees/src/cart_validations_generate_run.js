/**
 * Éditions terminées : bloque le panier et le paiement d'une édition éphémère dont le dernier jour de vente
 * (metafield produit custom.fin_edition, type date, par exemple « 2026-12-11 ») est passé, à la date du jour de
 * la boutique. Le thème cache déjà le bouton d'achat ; cette règle couvre un produit resté dans un panier.
 *
 * @typedef {import("../generated/api").CartValidationsGenerateRunInput} RunInput
 * @typedef {import("../generated/api").CartValidationsGenerateRunResult} CartValidationsGenerateRunResult
 */

/**
 * @param {RunInput} input
 * @returns {CartValidationsGenerateRunResult}
 */
export function cartValidationsGenerateRun(input) {
  const today = input.shop.localTime.date; // AAAA-MM-JJ : se compare comme du texte
  const english = input.localization.language.isoCode === 'EN';
  const errors = [];
  const seen = new Set();

  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== 'ProductVariant') continue;
    const { title, finEdition } = line.merchandise.product;
    const lastDay = finEdition?.value;
    if (!lastDay || today <= lastDay || seen.has(title)) continue;
    seen.add(title);
    errors.push({ message: english ? messageEn(title, lastDay) : messageFr(title, lastDay), target: '$.cart' });
  }

  return { operations: errors.length ? [{ validationAdd: { errors } }] : [] };
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const parts = (isoDate) => isoDate.split('-').map(Number);

/** « Plume de cacao », « 2026-12-11 » → message avec « 11 décembre » */
function messageFr(title, isoDate) {
  const [, month, day] = parts(isoDate);
  return `« ${title} » : cette édition est terminée depuis le ${day} ${MOIS[month - 1]}. Retirez-la du panier pour continuer.`;
}

function messageEn(title, isoDate) {
  const [, month, day] = parts(isoDate);
  return `"${title}": this edition closed on ${MONTHS[month - 1]} ${day}. Remove it from your cart to continue.`;
}
