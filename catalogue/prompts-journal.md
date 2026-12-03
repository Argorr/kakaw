# Photos des 4 articles du journal : consignes de génération

Objectif (03/12/2026, étape 3 « journal relié à la boutique ») : remplacer les photos de banques d'images des
articles par une série IA de la même famille que les produits (`photos/bonbons-ia/`, `photos/produits-ia/`). Même
vert pistache, même lumière du jour, mais une scène un peu plus vivante : on est dans une cuisine, pas en studio.

## Comment faire

- **Même outil que pour les produits** (Gemini), une **nouvelle conversation par image**. Joins une photo de produit
  réussie (par exemple `photos/bonbons-ia/bonbon-03-ganache-70.jpg`) avec la phrase :
  « Match the lighting, colours and mood of the attached photo, but this is a wider kitchen scene. »
- Format **paysage 3:2** : la photo sert en 16:9 en tête d'article et en 4:3 dans les cartes, le sujet doit donc
  rester au milieu avec de la marge tout autour (c'est déjà dans les consignes).
- Enregistre chaque image dans `photos/journal-ia/` sous le nom indiqué, puis dis-le-moi : je mets à jour
  `catalogue/journal.json` et je relance `node scripts/journal.mjs` (les nouvelles photos remplacent les anciennes).
- À vérifier avant de garder : une seule photo continue, pas de texte ni de logo inventé, pas de main ni de
  personne, chocolat et ustensiles réalistes (pas de cuillère fondue, pas de tasse à deux anses).

## Bloc de style (déjà inclus dans chaque consigne)

> Editorial food photograph for a chocolatier's journal, horizontal 3:2, one single continuous shot. Pale pistachio
> green (#e2eacb) and warm cream tones, a pale pistachio matte ceramic surface with a cream linen cloth. Soft natural
> daylight from a window on the left, gentle soft shadows, shallow depth of field with a natural lens blur in the
> background, camera at 30 degrees, subject in the middle of the frame with generous space all around. Realistic
> textures. Not a collage, no split panels, no bands or borders. No text, no logo, no hands, no people.

---

### 1. Chocolat chaud à l'ancienne · `chocolat-chaud.jpg`
Two cream stoneware cups of thick, glossy homemade hot chocolate, one with a slow drip running down its side, next to
a small copper saucepan still holding a little hot chocolate and a wooden whisk resting across it. A few roughly
broken pieces of dark chocolate and a pinch of cocoa powder lie on the cloth. Editorial food photograph for a
chocolatier's journal, horizontal 3:2, one single continuous shot. Pale pistachio green (#e2eacb) and warm cream
tones, a pale pistachio matte ceramic surface with a cream linen cloth. Soft natural daylight from a window on the
left, gentle soft shadows, shallow depth of field with a natural lens blur in the background, camera at 30 degrees,
subject in the middle of the frame with generous space all around. Realistic textures. Not a collage, no split
panels, no bands or borders. No text, no logo, no hands, no people.

### 2. Truffes au cacao pur · `truffes.jpg`
About fifteen irregular, hand-rolled chocolate truffles dusted with dark cocoa powder, piled loosely on a small pale
pistachio ceramic plate, with a few more still in a shallow bowl of cocoa powder beside it and a light dusting of
cocoa scattered on the cloth. One truffle is cut in half, showing a smooth, dense dark ganache. Editorial food
photograph for a chocolatier's journal, horizontal 3:2, one single continuous shot. Pale pistachio green (#e2eacb)
and warm cream tones, a pale pistachio matte ceramic surface with a cream linen cloth. Soft natural daylight from a
window on the left, gentle soft shadows, shallow depth of field with a natural lens blur in the background, camera
at 30 degrees, subject in the middle of the frame with generous space all around. Realistic textures. Not a collage,
no split panels, no bands or borders. No text, no logo, no hands, no people.

### 3. Tablette maison aux fruits secs · `tablette-fruits-secs.jpg`
A thick homemade dark chocolate bar, glossy and well tempered, generously topped with whole roasted hazelnuts,
almonds, pistachios and a few dried cranberries pressed into the surface, lying on a sheet of baking paper. Next to
it, a second bar broken into rough pieces shows a clean, sharp snap, and a small bowl of mixed nuts sits a little
behind. Editorial food photograph for a chocolatier's journal, horizontal 3:2, one single continuous shot. Pale
pistachio green (#e2eacb) and warm cream tones, a pale pistachio matte ceramic surface with a cream linen cloth. Soft
natural daylight from a window on the left, gentle soft shadows, shallow depth of field with a natural lens blur in
the background, camera at 30 degrees, subject in the middle of the frame with generous space all around. Realistic
textures. Not a collage, no split panels, no bands or borders. No text, no logo, no hands, no people.

### 4. Déguster une tablette en cinq temps · `degustation.jpg`
A calm tasting setup: four squares of chocolate in a neat row on a long narrow pale pistachio ceramic board, from
white chocolate to milk to dark to very dark, each one slightly broken to show its texture. A glass of water and a
small cream ceramic dish with a few cocoa nibs stand behind the board. Quiet, unhurried, almost minimalist mood.
Editorial food photograph for a chocolatier's journal, horizontal 3:2, one single continuous shot. Pale pistachio
green (#e2eacb) and warm cream tones, a pale pistachio matte ceramic surface with a cream linen cloth. Soft natural
daylight from a window on the left, gentle soft shadows, shallow depth of field with a natural lens blur in the
background, camera at 30 degrees, subject in the middle of the frame with generous space all around. Realistic
textures. Not a collage, no split panels, no bands or borders. No text, no logo, no hands, no people.
