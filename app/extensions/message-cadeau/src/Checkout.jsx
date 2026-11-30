import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState } from 'preact/hooks';

// Message cadeau : s'affiche sous l'adresse de livraison. Le message est enregistré dans le metafield de panier
// $app.message_cadeau, que Shopify recopie sur la commande (définition déclarée dans shopify.app.toml).
const NAMESPACE = '$app';
const KEY = 'message_cadeau';
const MAX_LENGTH = 200;
let saveTimer;

/** Valeur du champ qui a émis l'événement (le type générique de Preact ne la connaît pas). */
const fieldValue = (event) => /** @type {HTMLTextAreaElement} */ (event.currentTarget).value;

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const saved = shopify.appMetafields.value.find(
    ({ target, metafield }) => target.type === 'cart' && metafield.namespace === NAMESPACE && metafield.key === KEY,
  )?.metafield?.value;

  const [isGift, setIsGift] = useState(Boolean(saved));
  const [message, setMessage] = useState(saved || '');
  const [error, setError] = useState('');

  // Paiement accéléré (Apple Pay, Google Pay…) ou checkout qui n'accepte pas les metafields : on n'affiche rien.
  if (!shopify.instructions.value.metafields.canSetCartMetafields) {
    console.warn('[message-cadeau] masqué : le checkout refuse les metafields de panier', shopify.instructions.value);
    return null;
  }

  const t = (key, options) => shopify.i18n.translate(key, options);

  async function save(value) {
    clearTimeout(saveTimer);
    const text = value.trim().slice(0, MAX_LENGTH);
    const result = await shopify.applyMetafieldChange(
      text
        ? { type: 'updateCartMetafield', metafield: { namespace: NAMESPACE, key: KEY, value: text, type: 'multi_line_text_field' } }
        : { type: 'removeCartMetafield', namespace: NAMESPACE, key: KEY },
    );
    setError(result.type === 'error' ? t('saveError') : '');
  }

  // Enregistre pendant la frappe (après une courte pause), pour ne pas dépendre de la perte de focus :
  // un clic direct sur « Payer » partirait sinon avant l'enregistrement.
  function onInput(event) {
    const value = fieldValue(event);
    setMessage(value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(value), 400);
  }

  function onToggle(event) {
    const checked = event.currentTarget.checked;
    setIsGift(checked);
    save(checked ? message : '');
  }

  return (
    <s-stack gap="base">
      <s-checkbox checked={isGift} label={t('isGift')} onChange={onToggle} />
      {isGift && (
        <s-stack gap="small-200">
          <s-text-area
            label={t('messageLabel')}
            value={message}
            rows={3}
            maxLength={MAX_LENGTH}
            onInput={onInput}
            onBlur={(event) => save(fieldValue(event))}
          />
          <s-text color="subdued">
            {t('messageHelp', { count: MAX_LENGTH - message.length })}
          </s-text>
          {error && <s-banner tone="critical">{error}</s-banner>}
        </s-stack>
      )}
    </s-stack>
  );
}
