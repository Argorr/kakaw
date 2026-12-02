# Photos des 14 autres produits : consignes de génération

Objectif (01/12/2026, idée 1 « une seule famille de photos ») : remplacer les photos de banques d'images par une
série IA dans le style des 12 bonbons (`photos/bonbons-ia/`) et de l'écrin de l'accueil. Même surface vert pistache,
même lumière, même angle : toute la boutique doit avoir l'air photographiée le même jour, dans le même studio.

## Comment faire

- **Même outil que pour les bonbons et l'écrin** (Gemini). Joins une des images de bonbons réussie
  (par exemple `photos/bonbons-ia/bonbon-03-ganache-70.jpg`) à chaque consigne, avec la phrase :
  « Match the lighting, surface, colours and camera angle of the attached photo exactly. »
- Format **portrait 4:5** : c'est le cadre des vignettes produit, rien ne sera rogné.
- Enregistre chaque image dans `photos/produits-ia/` sous le nom indiqué.
- À vérifier avant de garder : une seule photo continue, pas de texte ni de logo inventé (même sur les boîtes et
  les sachets), pas de chocolat fondu ou déformé, pas de main.
- Commence par le **Coffret Signature** (n° 2) : c'est le plus difficile. S'il est réussi, garde-le en référence pour
  les autres coffrets.

## Bloc de style (déjà inclus dans chaque consigne)

> Professional studio product photograph, vertical 4:5, one single continuous shot. Pale pistachio green matte
> ceramic surface and plain pale pistachio green background (#e2eacb). Soft natural daylight from the upper left,
> gentle soft shadow, shallow depth of field, camera at 35 degrees, centred composition with generous space around.
> Artisanal French chocolatier quality, glossy tempered chocolate, realistic texture. Not a collage, no split
> panels. No text, no logo, no hands, no people.

---

## Coffrets

### 1. Coffret à composer · `coffret-a-composer.jpg`
An open rigid gift box in deep cocoa-brown matte paper, with nine compartments lined with thin pale pistachio paper
cups. Seven compartments hold different handmade chocolate bonbons (dark, milk, one white, one with a red airbrushed
shell, one sprinkled with chopped pistachio); the last two compartments are still empty. Two loose bonbons lie on
the surface in front of the box, as if about to be placed. The lid leans against the back of the box, with a thin
pistachio-green satin ribbon draped over it. Professional studio product photograph, vertical 4:5, one single
continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background (#e2eacb).
Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35 degrees, centred
composition with generous space around. Artisanal French chocolatier quality, glossy tempered chocolate, realistic
texture. Not a collage, no split panels. No text, no logo, no hands, no people.

### 2. Coffret Signature · `coffret-signature.jpg`
An open rigid gift box in deep cocoa-brown matte paper, seen from slightly above, holding sixteen handmade chocolate
bonbons in four neat rows, each in a thin pale pistachio paper cup: square ganaches with a fine ridged top, domes
with a fleck of gold leaf, a few sprinkled with chopped pistachio, one airbrushed raspberry red, two white chocolate.
The lid rests half under the box. Professional studio product photograph, vertical 4:5, one single continuous shot.
Pale pistachio green matte ceramic surface and plain pale pistachio green background (#e2eacb). Soft natural
daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35 degrees, centred composition
with generous space around. Artisanal French chocolatier quality, glossy tempered chocolate, realistic texture.
Not a collage, no split panels. No text, no logo, no hands, no people.

### 3. Coffret Découverte · `coffret-decouverte.jpg`
A smaller open rigid gift box in deep cocoa-brown matte paper holding nine handmade chocolate bonbons in three rows,
from pale to dark: white chocolate, milk chocolate, then darker and darker dark chocolate, each in a thin pale
pistachio paper cup. A small blank cream card leans against the box. Professional studio product photograph,
vertical 4:5, one single continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green
background (#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera
at 35 degrees, centred composition with generous space around. Artisanal French chocolatier quality, glossy
tempered chocolate, realistic texture. Not a collage, no split panels. No text on the card, no logo, no hands,
no people.

### 4. Duo de truffes · `duo-de-truffes.jpg`
A tiny square gift box in deep cocoa-brown matte paper, open, holding two round chocolate truffles dusted with
unsweetened cocoa powder, each in a pale pistachio paper cup. A thin pistachio-green satin ribbon lies loosely beside
it, and a light dusting of cocoa powder on the surface. Professional studio product photograph, vertical 4:5, one
single continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background
(#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35
degrees, centred composition with generous space around. Artisanal French chocolatier quality, realistic texture.
Not a collage, no split panels. No text, no logo, no hands, no people.

## Truffes

### 5. Truffes cacao pur · `truffes-cacao-pur.jpg`
A small loose pyramid of round handmade chocolate truffles, irregular and hand-rolled, generously dusted with matte
unsweetened cocoa powder. One truffle in front is cut in half, showing a dense, silky dark ganache. A light trail of
cocoa powder on the surface. Professional studio product photograph, vertical 4:5, one single continuous shot. Pale
pistachio green matte ceramic surface and plain pale pistachio green background (#e2eacb). Soft natural daylight
from the upper left, gentle soft shadow, shallow depth of field, camera at 35 degrees, centred composition with
generous space around. Artisanal French chocolatier quality, realistic texture. Not a collage, no split panels.
No text, no logo, no hands, no people.

### 6. Truffes enrobées noir · `truffes-enrobees-noir.jpg`
Five round handmade truffles enrobed in a thin, glossy, crisp dark chocolate shell, arranged in a soft curve. One in
front is cut in half, showing the thin crunchy dark shell around a soft, dark ganache heart. Professional studio
product photograph, vertical 4:5, one single continuous shot. Pale pistachio green matte ceramic surface and plain
pale pistachio green background (#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow
depth of field, camera at 35 degrees, centred composition with generous space around. Artisanal French chocolatier
quality, glossy tempered chocolate, realistic texture. Not a collage, no split panels. No text, no logo, no hands,
no people.

## Tablettes

Les cinq tablettes doivent avoir **le même moule** : une tablette rectangulaire fine à petits carrés lisses et nets.
Génère la n° 7 d'abord, puis joins-la aux quatre autres.

### 7. Noir 70 % Pérou · `tablette-noir-70-perou.jpg`
A thin rectangular bar of dark chocolate with small, crisp, smooth squares, lying at a slight angle. A corner has
been snapped off, showing a clean glossy break, and the broken piece rests beside it. A few dried yellow fruit pieces
and two cashew nuts nearby, small and discreet. Professional studio product photograph, vertical 4:5, one single
continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background (#e2eacb).
Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35 degrees, centred
composition with generous space around. Artisanal French chocolatier quality, glossy tempered chocolate, realistic
texture. Not a collage, no split panels. No text, no logo, no wrapper, no hands, no people.

### 8. Noir 85 % Équateur · `tablette-noir-85-equateur.jpg`
The same thin rectangular bar mould, in very dark, almost black chocolate with small, crisp, smooth squares, two
squares broken off and stacked. A few small white jasmine flowers and two roasted hazelnuts nearby, small and
discreet. Professional studio product photograph, vertical 4:5, one single continuous shot. Pale pistachio green
matte ceramic surface and plain pale pistachio green background (#e2eacb). Soft natural daylight from the upper left,
gentle soft shadow, shallow depth of field, camera at 35 degrees, centred composition with generous space around.
Artisanal French chocolatier quality, glossy tempered chocolate, realistic texture. Not a collage, no split panels.
No text, no logo, no wrapper, no hands, no people.

### 9. Lait 45 % et grué de cacao · `tablette-lait-45-grue.jpg`
Première version refusée (01/12) : chocolat mat et terne, dos de la tablette sans carrés, éclats posés comme des
miettes, tablette coupée par le cadre.
Deuxième version refusée (02/12) : Gemini a enlevé l'assiette malgré l'image jointe (une image jointe « en
référence » n'est qu'une inspiration). Nouvelle méthode : **retouche** de `tablette-noir-70-perou.jpg`, jointe seule.
**Troisième version validée (02/12)** : « ça fait le travail ».

Edit the attached photo. Keep everything exactly the same: the plate, the surface, the background, the light, the
shadows, the camera angle, the framing, the shape and position of the bar and of the two snapped-off squares. Change
only these things: the chocolate becomes glossy milk chocolate with a warm caramel colour and a soft satin shine;
small roasted cocoa nibs are visible inside the fresh broken edges of the bar and of the squares; the candied
pieces and the two cashews on the plate are replaced by a small scattering of whole glossy dark-brown roasted cocoa
nibs. One single continuous photo, not a collage. No text, no logo, no hands.

### 10. Blanc vanille de Madagascar · `tablette-blanc-vanille.jpg`
The same thin rectangular bar mould, in creamy ivory white chocolate with tiny visible black vanilla seeds, a corner
snapped off. One dark, glossy vanilla pod lies beside it. Professional studio product photograph, vertical 4:5, one
single continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background
(#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35
degrees, centred composition with generous space around. Artisanal French chocolatier quality, realistic texture.
Not a collage, no split panels. No text, no logo, no wrapper, no hands, no people.

### 11. Duo noir et blanc · `tablette-duo-noir-blanc.jpg`
Refusées : à plat (01/12), moitié/moitié sans cassure (01/12), tour de carrés (02/12), retouche moitié/moitié du
noir 70 (02/12 : carrés blancs posés sur une base noire, incohérent). Gemini ne sait pas faire une tablette à deux
couleurs nettes. Nouvelle idée : **tablette marbrée** noir et blanc (description du produit à adapter si validée).
Méthode : **retouche** de `tablette-noir-70-perou.jpg`, jointe seule, nouvelle conversation.

Edit the attached photo. Keep everything exactly the same: the plate, the surface, the background, the light, the
shadows, the camera angle, the framing, and the shape and position of the bar and of the two snapped-off squares.
Change only these things: the whole bar becomes marbled chocolate, glossy dark chocolate and creamy ivory white
chocolate swirled together in soft, irregular, flowing veins, like marble, across every square, the squares and
their grooves still clearly visible; the two snapped-off squares are marbled the same way, and the marbling also
shows on their fresh broken edges; the candied pieces and the two cashews are replaced by one dark vanilla pod lying
on the plate. One single continuous photo, not a collage. No text, no logo, no hands.

## Épicerie

### 12. Chocolat chaud à l'ancienne · `chocolat-chaud-ancienne.jpg`
Refusées : pâte/mousse (01/12), gouttes et coulures (01/12), café au lait avec reflet de fenêtre (02/12), tasse
sur soucoupe sur assiette (02/12 : « assiette dans l'assiette », plat, rien d'attirant).
Nouvelle idée : **le versement**. Un seul geste, un filet épais qui montre la texture « à l'ancienne », sans
éclaboussure. Pas d'assiette ni de soucoupe : la tasse est posée directement sur la surface.
Méthode : nouvelle photo (pas de retouche). Joindre `tablette-noir-70-perou.jpg` avec la phrase « Match the
lighting, surface, colours and camera angle of the attached photo exactly. », nouvelle conversation.

A small, matte, slightly speckled cream stoneware cup without a handle, standing directly on the surface, almost
full of thick, deep dark cocoa-brown hot chocolate with a velvety satin sheen. Just above it, a small matching
cream stoneware jug, tilted, pours a thick, smooth, unbroken ribbon of hot chocolate into the cup; the ribbon falls
in a calm fold onto the surface of the drink, which stays smooth. A faint wisp of steam rising from the cup. Beside
the cup, a few broken pieces of a glossy dark chocolate bar with clean snapped edges, and a small heap of dark
chocolate drops. Rich, warm and appetising, the texture of melted dark chocolate thinned with hot milk. Clean: no
splashes, no drops flying, no drips down the cup, no spills, no foam, no cream. The jug comes in from the top right
edge of the frame, its handle and back outside the frame, so nothing holding it is visible. Professional studio product photograph, vertical 4:5, one
single continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background
(#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35
degrees, centred composition with generous space around. Artisanal French chocolatier quality, realistic texture.
Not a collage, no split panels, no plate, no saucer. No text, no logo, no hands, no people.

### 13. Grué de cacao torréfié · `grue-de-cacao.jpg`
Le grué, ce sont des éclats de fèves de cacao torréfiées et concassées, à parsemer. Première version refusée (01/12) :
un bol d'éclats seul ne donne pas envie, il faut montrer la dégustation.

A small cream ceramic bowl of thick white yoghurt topped with three fresh raspberries. Above it, a cream ceramic
spoon heaped with glossy roasted cocoa nibs (small, crunchy, irregular dark brown shards), resting across the rim of
the bowl, a few nibs tumbling from the spoon onto the white yoghurt. A few nibs and one whole roasted cocoa bean,
split open, on the surface in front. Close framing, appetising, the contrast of the dark nibs on the white yoghurt
is the focus. Professional studio product photograph, vertical 4:5, one
single continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background
(#e2eacb). Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35
degrees, centred composition with generous space around. Artisanal French chocolatier quality, realistic texture.
Not a collage, no split panels. No text, no logo, no hands, no people.

## Abonnement

### 14. La boîte du mois · `boite-du-mois.jpg`
A flat rigid gift box in deep cocoa-brown matte paper, open, holding twelve handmade chocolate bonbons of seasonal
flavours in three rows of four, each in a thin pale pistachio paper cup, with a few autumn touches: one bonbon topped
with a tiny piece of candied chestnut, one with a sprinkle of hazelnut, one airbrushed in deep orange. A small blank
cream card lies across one corner of the box. Professional studio product photograph, vertical 4:5, one single
continuous shot. Pale pistachio green matte ceramic surface and plain pale pistachio green background (#e2eacb).
Soft natural daylight from the upper left, gentle soft shadow, shallow depth of field, camera at 35 degrees, centred
composition with generous space around. Artisanal French chocolatier quality, glossy tempered chocolate, realistic
texture. Not a collage, no split panels. No text on the card, no logo, no hands, no people.
