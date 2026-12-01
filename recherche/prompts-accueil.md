# Image d'ouverture de l'accueil : consignes de génération

Références de Youssef (01/12/2026) : louisfouquet.fr et maison-caffet.com. Ce qu'on en garde :
- **photo plein écran**, d'un bord à l'autre, sans cadre ;
- **gros plan serré** : la matière du chocolat remplit l'image, pas un petit produit au milieu du vide ;
- **une zone calme** (floue, sans détail) là où le titre sera posé.

**Mise en page choisie le 01/12 : la 1 (plein cadre, titre centré).** Le titre est rendu lisible par un voile sombre
en CSS : l'image n'a pas besoin de zone vide ou floue. Première version de la consigne A (« tiers nets, centre
flou ») : Gemini a collé une bande floue au milieu de l'image, comme un triptyque. Ne jamais décrire des zones :
décrire une seule photo continue avec un flou naturel d'objectif.

Il faut **deux formats de la même scène** :
- **ordinateur**, paysage 16:9 : `photos/accueil-ia/accueil-<lettre>-large.jpg` ;
- **mobile**, portrait 4:5 : `photos/accueil-ia/accueil-<lettre>-mobile.jpg`.

## Où les générer

Même outil que pour les bonbons (Gemini, ChatGPT ou Microsoft Designer), pour garder la même lumière. Génère
d'abord le format **ordinateur**. Ensuite, joins l'image réussie à la consigne mobile : la scène restera la même.

À vérifier avant de garder l'image :
- pas de texte ni de logo inventé ;
- pas de bonbon fondu ou déformé ;
- pas de main ;
- une seule photo continue : pas de bande, de panneau ou de cadre à l'intérieur de l'image.

Génère les trois pistes en format ordinateur seulement, et garde-les toutes. Je les poserai dans la page de test
pour que tu compares.

---

## A. L'écrin ouvert (le plus proche de Louis Fouquet)

**Retouche de l'image déjà obtenue** (si tu veux garder ces bonbons) : dans la même conversation Gemini, ou en
joignant l'image, envoie :

> Edit this image: remove the blurred vertical band in the middle. Turn it into one single, continuous photograph
> of the same open chocolate box, with the same bonbons, liners and lighting continuing naturally across the whole
> frame, without any panel, band, border or split. Keep a natural, gentle lens blur only towards the top edge.
> No text, no logo, no hands.

**Ordinateur (16:9)**, nouvelle génération :

> Ultra close-up professional food photograph, wide 16:9, one single continuous shot taken with a macro lens.
> An open luxury chocolate box seen from slightly above at 40 degrees, filled edge to edge with rows of handmade
> glossy French chocolate bonbons: dark, milk and a few white ones, some with a fine ridged top, some with a fleck
> of gold leaf, some sprinkled with chopped green pistachio. Thin pale pistachio-green paper liners (#e2eacb)
> between the bonbons. The bonbons fill the whole frame and are cropped at all edges. Natural shallow depth of
> field: the focus is on the middle rows and softly falls off towards the top and bottom of the frame. Warm soft
> daylight from the upper left, rich deep cocoa browns, low contrast, subtle reflections on the tempered
> chocolate. Editorial, premium, high-end chocolatier campaign. Not a collage, no split panels, no bands or
> borders. No text, no logo, no hands, no people.

**Mobile (4:5)** : joins l'image ordinateur réussie, puis :

> Same scene, same lighting and same bonbons as the attached image, recomposed as one single continuous vertical
> 4:5 photograph. The bonbons fill the frame and are cropped at all edges, with the same natural lens blur.
> Not a collage, no split panels, no bands or borders. No text, no logo, no hands, no people.

## B. Le geste de l'atelier

**Ordinateur (16:9)**

> Close-up professional food photograph, wide 16:9. A thick glossy ribbon of melted dark chocolate falling
> slowly onto a row of freshly enrobed square chocolate bonbons on a pale pistachio-green marble slab (#e2eacb),
> in the centre of the frame, one single continuous shot. A few finished bonbons with a fine ridged top in the
> foreground, sharp, and more bonbons fading into a natural lens blur behind. Warm soft side light from the right,
> deep cocoa browns against the pale green marble, low contrast, visible shine and texture of tempered chocolate.
> Editorial, premium, artisanal French chocolatier workshop. Not a collage, no split panels, no bands or borders.
> No text, no logo, no hands, no people, no tools in the foreground.

**Mobile (4:5)** : joins l'image ordinateur réussie, puis :

> Same scene, same lighting as the attached image, recomposed as one single continuous vertical 4:5 photograph,
> the chocolate ribbon and the bonbons in the centre. Not a collage, no split panels, no bands or borders.
> No text, no logo, no hands, no people.

## C. La coupe (dans la lignée des 12 bonbons)

**Ordinateur (16:9)**

> Close-up professional food photograph, wide 16:9, low camera angle at 15 degrees. A long row of handmade French
> chocolate bonbons on a pale pistachio-green matte ceramic surface (#e2eacb), several of them cut in half showing
> their fillings: silky dark ganache, golden salted caramel, vivid green pistachio, bright raspberry. One single
> continuous shot: the row runs across the frame towards the back, the nearest bonbons large and sharp, the others
> fading naturally into a creamy lens blur. Soft natural daylight from the upper left, gentle shadows, low
> contrast, glossy tempered chocolate, realistic textures. Editorial, premium, high-end chocolatier campaign.
> Not a collage, no split panels, no bands or borders. No text, no logo, no packaging, no hands, no people.

**Mobile (4:5)** : joins l'image ordinateur réussie, puis :

> Same scene, same lighting and same bonbons as the attached image, recomposed as one single continuous vertical
> 4:5 photograph. Not a collage, no split panels, no bands or borders. No text, no logo, no packaging, no hands,
> no people.
