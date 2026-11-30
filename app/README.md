# App Kakaw

App sans serveur de la boutique Kakaw : elle ne contient que des extensions.

- `extensions/remise-coffret` : Shopify Function de remise (Discount API). Applique 5 % au coffret à composer de
  9 pièces et 10 % à celui de 16 pièces. Les paliers sont lus dans le metafield `$app:configuration` de la remise.
- `extensions/message-cadeau` : extension de checkout, sous l'adresse de livraison. Case « C'est un cadeau » et
  message de 200 caractères, enregistré dans le metafield de panier `$app.message_cadeau` puis recopié sur la commande
  (définition déclarée dans `shopify.app.toml`, capacité `cart_to_order_copyable`). Sur une vraie boutique, les
  extensions des étapes du checkout demandent Shopify Plus ; une boutique de développement peut les tester.

## Commandes

```shell
npm install
shopify app function build --path extensions/remise-coffret
shopify app deploy      # met en ligne une nouvelle version de l'app
```

## Créer la remise dans la boutique

L'app doit être installée sur la boutique. La remise automatique « Coffret à composer » a été créée le
30 novembre 2026 avec :

```shell
shopify app execute --store kakaw-n9vbjmv2.myshopify.com \
  --query-file scripts/creer-remise-coffret.graphql \
  --variable-file scripts/creer-remise-coffret.variables.json
```

Les identifiants de variantes du fichier de variables sont ceux du produit `coffret-a-composer` de la boutique.
