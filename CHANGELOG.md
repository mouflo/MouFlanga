# Historique des versions

## 14/12/2026
- 🐛 **Lecture sans réseau : la page restait blanche (« Pas de réseau »)**. La liste 📱 des tomes gardés n'existait que dans la page d'accueil, qui a besoin du serveur ; et la copie du lecteur gardée sur le téléphone était effacée à chaque mise à jour de l'appli (rangée dans la réserve « mf-appli-v3 », vidée par le nouveau service worker). Maintenant : nouvelle page **📱 Sur ce téléphone** (`/hors-ligne`, ouverte sans connexion, aucune donnée du serveur : la liste vient du téléphone) ; sans réseau, ouvrir MouFlanga (accueil ou n'importe quelle page) l'affiche, un toucher sur un tome ouvre le lecteur ; le lecteur et cette page sont gardés dans la réserve des tomes, qu'une mise à jour n'efface plus, et mis à jour à chaque visite avec réseau ; styles et scripts du lecteur gardés dès l'installation. `templates/hors_ligne.html`, `ui/sw.js` (v5), `tests/test_hors_ligne.py`. Essayé dans Chromium (390 px, réseau coupé) sur des données d'essai.

## 12/12/2026 (soir)
- Une série faite d'un seul fichier sans numéro (volume unique, ex. « Dr Stone - Reboot Byakuya ») est comptée comme le tome 1 et non plus comme un chapitre, si le fichier a au moins 80 pages ; le rangement propose de le mettre dans « Tome 01 ».

## 12/12/2026
- Couvertures : une collection Glénat se reconnaît par le nom de la série quand aucun ISBN utile n'est connu (Docteur Slump en Perfect Edition : les ISBN de Wikipédia étaient ceux de l'ancienne édition en 18 tomes, épuisée). Prise seulement sans doute possible (une seule collection à ce nom, ou une seule avec le même nombre de tomes ; jamais une autre série).
- Les séries jamais cherchées chez leur éditeur le sont maintenant tout seules (10 min après le démarrage puis chaque jour) : Claymore, Eyeshield 21, Reborn et Tokyo Revengers n'avaient jamais été cherchées.
## [Non publié]
- 🐛 **Sommaire d'un tome remplacé par une autre édition jamais relu** (Rave : tomes 1 à 12 remplacés le 13/11 par l'édition de 384 pages, avant que le pilote existe ; leurs sommaires restaient ceux de l'ancienne édition de ~95 pages). Toutes les 6 heures, l'appli cherche les tomes dont l'ancien fichier est dans la corbeille, mis là le jour de la lecture du sommaire ou après, avec un nombre de pages nettement différent (×1,25 ou plus) : ils sont mis dans la file du pilote comme un tome remplacé (sommaire relu, places vérifiées par les numéros de page, titres), au rythme du réglage 🤖 (la nuit chez toi). **Un changement d'édition s'applique aussi à un sommaire validé ou saisi à la main** (demandé : garder les chapitres d'une ancienne édition n'a pas de sens) : sa validation est retirée et tout est refait ; seule une validation faite APRÈS le remplacement reste intouchable. Le nombre de pages du fichier est maintenant noté dans chaque sommaire (`pages_fichier`, à la lecture, la validation, la saisie et quand l'appli réécrit le tome) ; les réécritures de l'appli (doubles pages, rognage… d'après le registre des traitements) ne comptent jamais comme une autre édition. La relecture par le bouton 🔍 ne recopie plus la marque « validé » d'un sommaire de l'ancienne édition (tome 1 de Rave relu ce matin mais resté marqué validé). Un sommaire illisible sur le nouveau fichier garde les anciens chapitres « à revoir » et n'est plus redemandé. `_sommaires_d_un_ancien_fichier`, `tests/test_sommaire_ancien_fichier.py`.
- Tests et scripts d'essai : plus aucune écriture possible dans les vraies données. Tous les chemins des modules (comptes, règles, journal, éditeurs…) sont redirigés vers le dossier jetable, et écrire le vrai fichier des comptes est refusé (un essai du 14/11 avait effacé les comptes lecteurs).
- 🐛 **Torrent déjà dans qBittorrent sous un autre nom** : qBittorrent refuse un lien dont le contenu est déjà chez lui (Gachiakuta T6–T9 « -NRC » de C411 = les torrents ebdz déjà téléchargés, même contenu). L'appli disait « Prowlarr n'a pas livré le fichier, tu peux le relancer » et le reproposait. Maintenant le journal de qBittorrent est lu (ligne reconnue par une empreinte du lien, jamais le lien lui-même : il contient la clé de Prowlarr) : message « rien à télécharger, qBittorrent a déjà exactement ce contenu (« … ») », torrent plus jamais proposé. `torrents.doublon_dans_journal`, `empreinte_lien`. **Une seule vérification à la fois par série** (`suivi.verifier`) : le bouton 🔎 pendant une vérification déjà en cours lançait deux fois les mêmes torrents.
- 🏷 **« NRC » seul = Neo Rip Club** (confirmé par l'utilisatrice, comme NRC ALLIANCE le 13/11) : reconnu comme version officielle (`suivi._OFFICIEL`) et par le format « Équipe Neo Rip Club » de sa règle. Gachiakuta T6–T9 « -NRC » sur C411 passent de 210 à 1 210 points et deviennent des ⬆️ meilleures versions.
- 🤖 **Remplacer tout seul les scans par la version officielle** (fiche d'une série → 🧲 Propositions de torrents, deuxième case, éteinte partout). Avant, la case 🤖 ne lançait que les tomes manquants : une proposition « ⬆️ Meilleure version » (Gachiakuta T5–T9 en scan ebdz, versions Neo Rip Club trouvées chaque jour) attendait toujours un clic. Avec la nouvelle case, la surveillance lance aussi ces remplacements, seulement si une **règle nomme la série** (le profil général ne suffit pas), si le torrent est **officiel** (`suivi.est_officiel`) et a des sources ; jamais d'anglais ; le garde-fou « autre découpage » de `torrents.traiter` reste actif ; l'ancien tome va à la corbeille ; même plafond de 40 torrents par jour ; message Telegram « remplacé par la version officielle ». Route `POST /api/suivies` action `auto_remplacer`, champ `auto_remplacer` dans `data/suivies.json`, `tests/test_torrents_auto.py`.
- ✂️ **Rogner à la main : tout le tome et toute la série gardent la même taille et le même alignement.** (1) À l'application, une page **non réglée** n'est plus laissée à sa taille d'origine : elle prend la taille commune et la position de la page réglée la plus proche (même parité d'abord, même angle), la fenêtre de confirmation dit combien de pages sont dans ce cas ; les pages exclues et celles d'une **autre résolution** (couverture : rognée au même cadre elle serait entourée de blanc) gardent la leur, et c'est dit aussi. Les propositions « d'après les bords » non acceptées ne servent jamais. (2) **Série** : à la fin d'un rognage, la taille, la résolution des pages et les positions médianes des pages paires et impaires sont retenues comme **référence de la série** ; le tome suivant s'ouvre à cette taille (message « reprise des autres tomes rognés »), un bouton « ↩ Reprendre la taille et les positions du tome précédent » remet aussi les positions, et la confirmation avertit si ce tome ne serait pas identique aux autres. La référence n'est proposée qu'aux tomes de même résolution (à 8 % près : la même taille en pixels n'aurait pas de sens sur un autre scan). (3) **Garde-fou serveur** : l'application est refusée, rien n'est écrit, si les pages simples n'auraient pas toutes la même taille ou si une page aurait une autre hauteur (les doubles ont leur largeur, jamais une autre hauteur). `tests/test_rogner_routes.py`.
- 🪄 **Rogner à la main : « Proposer d'après les bords détectés »**. Un bouton de l'écran de rognage cherche le bord de chaque page (le fin trait sombre presque vertical juste avant la bande de la page voisine : segments quasi verticaux des 10 % de chaque côté, regroupés en droites soutenues sur 35 % de la hauteur, on garde la plus **intérieure**) et ne le retient que s'il est à moins de 30 px de la position médiane des pages de **même parité** (même côté du dos). Il propose un cadre (centré entre les deux bords, ou calé sur le seul bord trouvé) et, quand les deux bords penchent pareil (à 0,3° près, au moins 0,15°), l'angle qui les remet droits (sens horaire ; testé : la page proposée est bien redressée). La **largeur commune** du tome devient la largeur médiane entre les deux bords, tant qu'aucune page n'est validée. Les propositions s'affichent **en pointillés violets** (pastilles violettes) et **ne sont jamais appliquées sans accord** : « ✓ Accepter les propositions » les valide d'un coup, chaque page reste corrigeable, et celles qu'on n'accepte pas restent telles quelles. Mesuré sur Nori Taka tome 2 : 7 s pour 169 pages, un bord proposé pour 137 d'entre elles (80 avec les deux, 48 à droite seulement, 9 à gauche seulement), un angle pour 20. Limites assumées : un dessin pleine page sans trait continu n'a pas de bord trouvé, et un trait de cadre peut ressembler au bord (p93 du tome 2 : proposé à x = 1240, la bonne coupe est à 1203) : d'où la validation. `bords_pages.py` (`trait_bord`, `proposer`), route `/api/rogner/propositions`, `tests/test_bords_pages.py`.
- ✂️ **Rogner les pages à la main** (série → ⚙️ → « ✂️ Rogner les pages à la main », réservé à l'administrateur) : la détection automatique des bords de page n'est pas assez sûre d'un tome à l'autre (bandes de la page voisine, bords qui penchent et se déforment, dessin pleine page sans trait de bord ; mesuré sur Nori Taka tome 2 : le bord varie de 1189 à 1269 px d'une page à l'autre, et une coupe « au bord habituel » aurait mordu sur le dessin de 21 pages sur 57). L'outil laisse donc le choix à la personne : chaque page s'affiche en grand avec un **cadre de taille commune à tout le tome** (poignées pour la taille, glisser pour la position, X/Y/largeur/hauteur au pixel, Ctrl + flèches pour 1 px), un **angle** de −3 à +3° par page (sens horaire, autour du centre), un **zoom** de 100 à 500 % avec « Voir un bord de près » (haut, bas, gauche, droite), la vue **👁 Résultat** (V) qui garde les flèches pour comparer l'alignement d'une page à l'autre, une **bande de pastilles** (verte : validée, bleue : position copiée, rouge : exclue). « Même position pour toutes les pages paires ou impaires non validées » (avec ou sans l'angle) évite de tout régler une par une : un dos à gauche sur les pages paires, à droite sur les impaires. Une double page garde sa propre largeur mais prend la hauteur commune. Une page peut être exclue (couverture). Le travail est **gardé automatiquement** (`data/rognages.json`, oublié si le tome change : les numéros de page ne valent plus). « Appliquer » écrit chaque page à la taille exacte du cadre, sans zoom ni déformation (ce qui dépasse de la page est rempli du ton du papier), les pages non réglées restent intactes ; même sécurité que la découpe des doubles pages (version écrite à côté, relue, tailles vérifiées, ancien fichier à la corbeille, tome partagé par qBittorrent jamais modifié, noté dans le registre « rognage »). `optimiser.rogner`, `_rogner_image`, `tailles_pages`, `page_jpeg` ; routes `/rogner`, `/api/rogner/infos|image|brouillon|appliquer` ; `templates/rogner.html` ; `tests/test_rogner.py`, `tests/test_rogner_routes.py`. `lancer_coupes` accepte maintenant n'importe quelle opération (réglage et message fournis par la fonction).
- ✂️ **Recadrer : les vraies doubles pages gardent la hauteur des pages simples.** Une double page gardée (illustration sur deux pages, largeur entre 1,5 et 2,3 fois une page simple, plus large que haute) était laissée telle quelle : elle pouvait avoir une autre hauteur et d'autres marges que les pages voisines, et gardait ses bandes d'ombre. Elle est maintenant coupée aux bords de son papier comme les autres, puis centrée dans la **hauteur commune du tome** ; sa largeur reste la sienne (moins les bandes coupées), sans zoom. Les pages d'une autre taille (couverture, petites images) restent telles quelles. `reliure.recadrer`, `tests/test_recadrage.py`.
- ✂️ **Recadrer et aligner** (✨ Améliorer → réglage fin « ✂️ Recadrer et aligner » ; inclus dans « Reliure seule » et « Reliure + IA Net ») : toutes les pages d'un tome sont recadrées **à la même taille**, ce qui coupe les bandes d'ombre des pages voisines sur les bords gauche et droit et les restes de la couverture en bas. Chaque page est d'abord coupée **aux bords de son papier** : le profil des colonnes (et des lignes) au 80e centile est comparé au papier de la page, et la bande plus sombre que 82 % du papier qui TOUCHE un bord (un trait de cadre plus loin n'est jamais pris pour une bande) est enlevée jusqu'au papier (jamais plus de 8 % de la largeur ou de la hauteur par côté : au-delà ce n'est plus une bande du scanner mais le dessin, on ne devine pas ; un bord sans bande franche reste tel quel ; le numéro de page, dans le papier, est gardé). Puis la page est **centrée dans la taille commune du tome** (médiane des pages mesurées sur 60 pages réparties) : un peu de papier en plus ou en moins de chaque côté, rempli du ton du papier, **jamais de zoom ni de déformation**. Une page d'une autre taille (couverture, double page, à plus de 10 % de la médiane) est laissée telle quelle ; un tome qui n'a pas six pages mesurables n'est pas recadré. Mesuré sur le tome 4 de Nori Taka : papier de 601 à 635 px de large selon la page, ramené à 617 × 1069 ; bandes coupées de 9 à 10 px en médiane (à droite et en bas), jusqu'à 43 px. Premier essai abandonné : l'alignement sur le cadre des cases ne tient pas, beaucoup de cases de ce livre débordent jusqu'au bord de la page. L'aperçu pose la page « Avant » sur fond blanc quand la forme change. À faire APRÈS la découpe des doubles pages. `reliure.bords_page`, `cadre_tome`, `recadrer`, `optimiser.cadre_du_tome`. Limite : le centrage est le même pour les pages paires et impaires, et le dos (côté reliure) n'est pas distingué de l'autre bord.
- 🐛 **Page noir et blanc prise pour de la couleur** (franges de couleur du scanner, reste de la couverture sur le bord d'une page de tome relié) : elle n'était alors ni améliorée ni traitée par l'IA. La détection ouvre d'abord les pixels très colorés (les traits fins de 1 à 2 pixels disparaissent, les vraies zones restent) puis exige 3 % de la page : un petit accent de couleur (le « D » rouge d'un titre d'Area-D, 0,7 à 1,8 %) laisse la page en noir et blanc. Tome 4 de Nori Taka : 46 pages prises pour de la couleur avant, peu après (la couverture et les pages réellement colorées).
- ⏱ **Avancement réel d'un traitement** (✨ Améliorer, alléger : analyse et application) : au lieu de « 0 / 1 tomes » qui ne bouge qu'à la fin d'un tome (une heure pour un gros tome), la fenêtre affiche un **pourcentage réel** (pages traitées, pondéré par la taille des tomes ; en application l'analyse des pages d'essai pèse 10 %, la réécriture 90 %), le **tome et la page en cours** (« page 41 / 92 », « analyse des pages d'essai », « vérification du fichier écrit »), le **temps écoulé et le temps restant estimé** (donné après 2 % et 20 s), et « dernière page il y a N s ». **Plus de 2 minutes sans aucune page traitée** : un encadré rouge dit que c'est peut-être bloqué. Mesuré sur un tome de 92 pages avec l'IA : 10 % à 20 s, 49 % à 165 s, 95 % à 320 s, estimation du reste juste à 20 % près. `optimiser._avancer`, `_completer`, `tests/test_avancement.py`. La découpe des doubles pages garde son compteur par tome.
- 🐛 **Doubles pages non repérées** (📖 Doubles) : le repérage ne proposait que les images au moins 1,2 fois plus larges que hautes. Beaucoup de scans de Nori Taka sont juste en dessous (1275 × 1068 = 1,19) : **692 doubles pages** des tomes 2 à 6, 8, 11 à 14 et 17 n'étaient jamais montrées dans la planche, donc restaient assemblées après « Couper ». Seuil abaissé à 1,1 (une page seule est bien plus haute que large ; une vraie illustration en double se garde entière en la touchant dans la planche), aussi pour l'ombre du dos d'une double page (`reliure.py`). Il suffit de rouvrir 📖 Doubles → « Voir les doubles pages » : les tomes concernés réapparaissent.
- 🌈 **Récapitulatif « Ce qui sera fait » : pages en couleur.** Il disait toujours « jamais améliorées, rien ne leur est fait » alors que la restauration IA les traite maintenant. Avec l'IA choisie, il annonce « restaurées par l'IA (agrandies ×2, teintes gardées, moins de 1700 px de haut) » ; sans IA, il dit que seule la restauration IA les améliore.
- 🖼 **Page Couvertures : on reste sur le tome modifié.** Chaque action sur un tome (envoyer une image, remplacer, mettre dans le fichier, retirer) rouvrait la page tout en haut : il fallait redescendre chercher le tome suivant. La page se rouvre maintenant calée sur le tome qu'on vient de toucher (ancre `#t<numéro>`, ligne entourée d'un liseré), et le message de résultat flotte en bas de l'écran (le succès disparaît seul après 9 s, une erreur reste jusqu'au toucher). `tests/test_couvertures_ancre.py`.
- 🐛 **« Permission denied » à l'allègement des tomes de Nori Taka** (`Nori Taka - Tome 01.cbz -> Nori Taka - Tome 01.cbz.avant`) : sur le NAS (NFS), un fichier dont on change les droits après sa création (`chmod`, donc `shutil.copy2`, `copymode`, `copystat`) ne peut plus être renommé ni effacé. Le bouton « ↩️ Revenir en arrière » recopiait les tomes avec `copy2` : les 18 tomes remis à l'origine étaient bloqués, et tout traitement ensuite (allègement, IA, couverture) échouait. Les copies (`versions.copier`, `optimiser._copier_sans_droits`, utilisée aussi par l'échange de dossier des fichiers partagés) gardent maintenant le contenu et la date, jamais les droits ; un test interdit `copy2`, `copystat`, `copymode` et `os.chmod` dans ces deux modules. Les 18 tomes de Nori Taka ont été recopiés proprement par l'échange de dossier (les anciens dossiers sont à la corbeille).
- 📕 **Couverture mise DANS le fichier du tome** (page 🖼 Couvertures, une fois une image choisie pour le tome : envoyée, ou trouvée en ligne) : « 📕 Mettre dans le fichier, à la place de la 1ʳᵉ page » (la première page du CBZ, par exemple une page intérieure qui reprend la couverture dans une autre couleur, disparaît) ou « ➕ Ajouter avant la 1ʳᵉ page » (elle devient une nouvelle page « 0000-couverture.jpg », placée avant toutes les autres par le tri naturel, sans rien renommer ; signets, sommaire et position de lecture sont décalés d'une page). Avant, le choix d'une couverture ne changeait que l'image affichée par l'appli : le fichier gardait sa page. Même sécurité que les autres réécritures : version écrite à côté, relue, puis mise en place ; l'ancien fichier part à la corbeille (↩️ Revenir en arrière le remet) ; un fichier partagé par qBittorrent est réécrit dans un dossier à part. `optimiser.couverture_dans_fichier`, `POST /couvertures/dans-le-fichier`, `tests/test_couverture_fichier.py`.
- 🎨 **Pages en couleur : restauration IA** (couvertures de tomes, illustrations) : avant, toute page en couleur était laissée telle quelle. Avec le réglage « 🧠 Restauration IA » (ou un profil IA), elle passe maintenant dans le même réseau (il travaille en RVB), agrandie ×2, grain JPEG et contours baveux enlevés ; les teintes ne bougent pas (ni gris, ni papier blanchi) et seuls les traits gagnent en mordant (masque flou sur la luminance Lab). Tous les autres réglages (grain, trames, papier, noirs, reliure…) restent réservés au noir et blanc. Essayé sur les couvertures des tomes 1, 5 et 12 de Nori Taka (≈ 3 s par page sur la carte). `ia.agrandir_couleur`, `tests/test_ia.py`.
- 📑 **Sommaire sans numéros de page : chapitres placés par leur titre.** La page d'ouverture répète le titre du chapitre : l'appli le cherche sur chaque moitié des doubles pages et garde la suite de places la plus ressemblante et la plus régulière (Nori Taka tomes 12 et 16 : 9 chapitres sur 9 à leur place). Des « pages » impossibles lues par l'ancien lecteur (page 1163 d'un tome de 92 images) ne bloquent plus cette lecture.
- 📑 **Sommaire sans numéros de page** (Nori Taka : « Chapitre 6 2 JOURS AVANT LE MATCH », sur la moitié d'une double page) : les titres sont lus dans la liste, les numéros mal lus sont remis d'après la suite (1, 2, 3…), et chaque chapitre est placé sur sa page d'ouverture ; ceux dont la page d'ouverture n'est pas retrouvée reçoivent une place estimée entre leurs voisins, « à vérifier ». Avant : aucun chapitre, ou un chiffre du titre pris pour une page.
- 📑 **Place des chapitres, garde-fou** : quand les numéros de page déplacent un chapitre de plus de 5 images, il reste « 🟠 à vérifier » (c'est peut-être la page du sommaire qui a été mal lue). Outil `outils/controle_valides.py` : contrôle en lecture seule des tomes validés à la main.
- 📖 **Défauts de reliure** (✨ Améliorer → réglage fin « 📖 Ombre du dos », « 📐 Redresser la page », « 🧽 Bords noirs du scan » ; profils « Reliure seule » et « Reliure + IA Net »), mesurés puis réglés sur 10 pages du tome 1 de Nori Taka : l'**ombre du dos** (papier assombri jusqu'à 28 % vers la reliure) est éclaircie colonne par colonne sans assombrir ni toucher le centre (mesuré : page 21 de 72 % à 93 % du centre au niveau Moyen, page 61 de 75 % à 91 %, page 35 de 91 % à 99 % ; Fort va plus loin ; une double page se traite moitié par moitié, le dos est au milieu) ; la **page est redressée** d'après ses bords de cases (inclinaison de 0,2 à 3°, mesurée sur les longs segments : sans accord entre eux, trop petite ou trop grande pour être sûre, rien n'est fait ; les coins ouverts prennent le ton du papier) ; les **bandes noires du scanner** (au plus 4 % de la page, presque uniformément sombres et suivies de papier) sont effacées, une grande zone noire qui touche le bord reste. Nouveau : `reliure.py`, `tests/test_reliure.py`. **Pas corrigé** : la déformation géométrique près du dos (lignes courbes, texte comprimé) : sur ces scans les bords de cases restent droits à moins d'un degré, et la deviner sur une page sans cadre serait pire que le mal ; ni les bouts de la page voisine visibles tout au bord (ce sont des morceaux de dessin).
- 🧠 La restauration IA est **installée dans l'appli** (paquet `realcugan-ncnn-py`, carte graphique Intel utilisée toute seule).
- 🐛 **Toucher la couverture d'un tome ouvrait toujours le premier tome** : deux tomes dont les chapitres portent les mêmes numéros (numéros qui repartent à 1, ou chapitre « 0 » en tête de chaque tome) avaient la même clé. Chaque chapitre a maintenant la sienne (`app._cles_uniques`) ; la progression déjà enregistrée reste valable.
- 📑 **Place des chapitres : les numéros de page imprimés font foi.** Le sommaire dit « page 77 » : le chapitre commence sur l'image qui porte la page 77, même si son titre est écrit sur une autre page. Une place posée ainsi est « confirmée », plus « à vérifier ». Les tomes validés à la main ne servent plus de référence pour mesurer la fiabilité.
- 🧠 **Restauration IA des petits scans** (✨ Améliorer → réglage « 🧠 Restauration IA », ou les profils « IA Naturel / Net / Maximum ») : un petit scan (moins de 1700 px de haut) est agrandi ×2 par **Real-CUGAN**, un réseau de neurones pour mangas (modèles livrés avec le paquet `realcugan-ncnn-py`, calcul sur processeur), puis finition (papier blanc, noir franc, léger mordant). Texte et contours redeviennent francs au lieu d'un agrandissement flou ; grain, carrés JPEG et escaliers disparaissent. **Réglée sur la page 35 du tome 1 de Nori Taka** (566 × 924 px) : la méthode classique de l'appli, même au maximum, laissait le texte flou ; les modèles redonnent des lettres et des bords de bulles nets. Trois niveaux : Naturel (30 % de la texture d'origine gardée), Net, Maximum (8 passes : même agrandissement sous 8 orientations, moyenné ; 8 fois plus lent). **Sur la carte graphique** Intel Iris Xe (Vulkan, utilisée toute seule quand le conteneur la voit : `/dev/dri/renderD128`) : ≈ 1,5 s par page (Naturel, Net) et ≈ 10 s (Maximum) ; sur le processeur : ≈ 9 s et ≈ 75 s (4 cœurs, `MOUFLANGA_IA_THREADS` ; `MOUFLANGA_IA_GPU=non` force le processeur). Le mode « TTA » natif de la bibliothèque plante tout le processus sur la carte (code 139) : Maximum passe les 8 orientations une à une dans le modèle normal et fait la moyenne. L'agrandissement est gardé en mémoire : changer un autre réglage de l'aperçu ne le refait pas. Il remplace grain, trames, lisser et agrandir. Les pages déjà hautes ne sont pas touchées (les pages en couleur ne reçoivent que cette restauration, voir plus haut) ; l'analyse d'un tome n'essaie que 3 pages avec l'IA. **Optionnel** : sans le paquet, le réglage est ignoré et l'aperçu le dit (voir INSTALL.md). Nouveau : `ia.py`, `tests/test_ia.py`.
- ↩️ **Revenir aux fichiers d'origine** (✨ Améliorer → carte « Revenir en arrière ») : un seul bouton remet, pour les tomes sélectionnés, la **toute première version** (la plus ancienne gardée à la corbeille, celle d'avant toutes les modifications : alléger, améliorer, couper ou assembler des doubles pages, retirer des parasites…). Avant, les anciens fichiers étaient bien gardés à la corbeille (`.corbeille/<date>/…`) mais rien dans l'appli ne les remettait en place. La version choisie est copiée à côté du tome, vérifiée (zip complet), puis le tome actuel part à son tour à la corbeille : rien n'est perdu et le retour peut lui-même être annulé (tant que la corbeille garde les fichiers : 30 jours par défaut, réglable dans ⚙️ Réglages). Si une copie est abîmée ou si la corbeille échoue, le tome actuel n'est pas touché. Le texte dit combien de tomes ont une version plus ancienne, depuis quand, et lesquels sont déjà d'origine. Nouveau : `versions.py`, `GET /api/versions`, `POST /api/versions/origine` (administrateur seulement), `tests/test_versions.py`.
- 📱 **✨ Améliorer : tomes à toucher et aperçu toujours visible** (téléphone) : les tomes à traiter sont de grosses puces « T01 … T18 » visibles dès l'ouverture (avant : une liste de cases cachée dans un menu replié que personne ne trouvait) ; « 📚 18 tomes sélectionnés · changer la sélection » est rappelé au-dessus des boutons, qui disent le nombre de tomes (« Analyser les 18 tomes cochés ») et se désactivent quand aucun n'est coché. **L'aperçu avant / après s'ouvre tout seul** et reste **collé en haut, sous les onglets**, pendant qu'on fait défiler les réglages : chaque changement le met à jour sans remonter ni redescendre (une seule rangée : Avant · ↔ · Après · ◀ ▶ · ⤢ agrandir ; le tome, la page et « fermer » sont dans un menu replié).
- 🏢 **Les sites d'éditeurs sont cherchés d'office** (`editeurs.py`) : dès qu'un tome a un ISBN, MouFlanga va lire la page de son éditeur (le plus fiable : résumé, date, nombre de pages, couverture). Éditeurs lus : **Pika, Glénat, Kana, Kazé, Ki-oon, Kurokawa** (par les préfixes d'ISBN, sinon par le nom de l'éditeur donné par une source). Aucune recherche du site n'est lancée : plan du site (Pika, Glénat, Kurokawa/lisez.com), adresse `/produit/<série>-t<N>/` (Kana), suggestion du site pour l'ISBN (Kazé), adresse de la couverture fondée sur l'ISBN (Ki-oon). **Une page n'est prise que si elle prouve son ISBN** (données structurées, tableau « ISBN / EAN » ou adresse), jamais parce que le numéro y est cité. Les résumés coupés par le site (« … du ... ») sont écartés au profit du texte complet de la page. La source « Site de l'éditeur » passe devant les autres pour le résumé. Elle est lue après la BnF et avant Google, puis une seconde fois pour les ISBN que Google vient de donner ; un tome cherché n'est pas redemandé avant un mois. Les couvertures des éditeurs sont proposées en premier sur la page 🖼 Couvertures (le bouton « Chercher en ligne » relance la recherche chez les éditeurs). Un éditeur qui ne répond pas, ou dont le site a changé, n'arrête pas les autres. Delcourt, Tonkam, Panini, J'ai lu et Crunchyroll sont refusés (voir `docs/identification.md`).
- 🖼 **Couvertures des tomes : ZOO (zoolemag.com) en deuxième source**, pour les séries que MangaDex n'a pas (Noritaka : MangaDex connaît la série mais n'a aucune couverture de tome). Sur la page 🖼 Couvertures, on colle l'adresse de la série sur ZOO ; ses tomes sont proposés en français, en grand format (720 px), devant ceux de MangaDex. L'adresse est donnée par la personne, jamais cherchée ; une panne de ZOO n'enlève rien. Rythme de 2 s (`reseau`).
- 🧹 **Plus de trace de `deploy.sh`** : le fichier avait déjà quitté le dépôt le 03/11 ; INSTALL.md ne promet plus de mise à jour automatique (nouvelle section « Mettre à jour » : `git pull`, vérifier `/api/occupe`, redémarrer), le README et deux commentaires du code sont corrigés.
- 🛡️ **Garde-fou « autre découpage » : les .cbr sont lus** (`mon_edition.nb_pages` ne comptait que les .cbz) : sinon un tome RAR de 384 pages remplaçait sans alerte un tome de 95 pages. Les pages d'un .cbr (ou .cb7) sont comptées avec `bsdtar -tf`, sans extraire ; un torrent en .cbr est maintenant contrôlé comme un .cbz.
- ↩️ **« Revenir à mes anciennes règles »** (Règles → ✨ Mes préférences) : désactive tes préférences (elles restent gardées avec leurs choix) et réactive les profils généraux que leur enregistrement avait désactivés (`desactives` dans le profil ; jamais ce que tu avais éteint toi-même, les règles d'équipe par série ne bougent pas). Avec confirmation.
- 🧪 **Règles → Essayer : la phrase « ⭐ Tes préférences : … »** (la même que dans Télécharger) est en tête de l'onglet ; les gros boutons de la page font au moins 44 px.
- 📸 **Captures du README refaites** sur une bibliothèque de démonstration (titres inventés) : accueil, série en grille de couvertures, Réglages, téléphone, et trois nouvelles : ✨ Mes préférences, Télécharger → Torrents, 🤖 Automatisations.
- ✨ **Mes préférences : les cases et pastilles étaient au-dessus de leur texte** (téléphone et ordinateur) : une règle de la page (`.formulaire label`) écrasait celle des choix ; elles sont de nouveau sur la même ligne.
- 🎨 **Panneau Uniformité vu au téléphone (390 px)** : rien ne dépasse, le bouton « 🤖 Tout faire d'un coup » est assez grand ; le menu « Référence » passe de 13,6 à 16 px (le téléphone zoomait en le touchant).
- 📱 **Pages revues au téléphone (390 px)** : l'historique de l'allègement tient sans faire défiler son tableau, les onglets de ⚙️ Réglages et les boutons des pages Couvertures (et de l'aperçu de l'envoi groupé) font au moins 44 px. Importer, Vérification et Découper étaient déjà bons.
- 📖 **Chaque tome d'une autre édition porte une marque « autre édition »** (grille de couvertures et liste des tomes), en plus de la ligne « T1–T12 Édition originale · T13–T35 autre édition » ; `autres_editions` ajouté à la fiche.
- 🏠 **Lecteur : un bouton vers l'accueil** dans la barre du haut (la flèche ← revient toujours à la série) ; le lecteur reste en plein écran, sans l'en-tête du kit.
- 🧲 **« Comparé à ta bibliothèque » n'est plus écrit deux fois** (Télécharger → Torrents, téléphone) : la ligne avait la classe `.note`, que le kit recopie en bulle quand elle est hors de l'écran ; elle a maintenant sa propre classe.
- 📝 **README** : paragraphes sur 🤖 Automatisations, ✨ Mes préférences et la grille de couvertures des tomes.
- ✏️ **Textes plus simples** : l'intro de Télécharger → Torrents n'a plus de jargon (Prowlarr, qBittorrent, catégorie), et les messages disent « Règle » / « tes préférences » au lieu de « profil » (fiche d'une série, téléchargement automatique, onglet Torrents).
- 🔁 **Série suivie renommée pour une autre œuvre** (Basilisk « Ouka » ↔ « Kouga ») : la fiche de l'ancienne (AniList, couverture, année, titres cherchés) est oubliée, sinon la surveillance cherchait les torrents de l'autre série ; elle reste gardée de côté (`avant_renommage`), les propositions en attente de l'ancienne sont retirées. Les séries déjà croisées sont réparées toutes seules au démarrage (`suivi.recaler_tout`). Un simple changement d'écriture garde tout.
- 📑 **Chapitre présent dans deux tomes voisins** (« chapitre 31 » à la fin du tome 2 et au début du tome 3) : le tome le moins sûr passe « 🟠 à vérifier » avec la raison écrite ; rien n'est corrigé tout seul, un tome validé n'est jamais signalé.
- ✨ **Règles de recherche : « Mes préférences »** (`regles_simples.py`, page Règles) : un seul écran de questions simples à la place des profils, formats et points : en français seulement ou le français d'abord, l'édition numérique officielle avant le scan, une intégrale avant les tomes un par un, PDF acceptés ou non, torrents sans source, taille maximale, équipes préférées (toujours en tête) et équipes refusées ; plus « une équipe préférée pour une série ». Les anciens profils généraux sont désactivés mais gardés ; les profils et formats restent dans « Réglages avancés ». Une équipe en plusieurs mots est reconnue quelle que soit son écriture (« Neo Rip Club », « NEO.RIP-Club »). Les refus sont dits en clair (« rien n'indique qu'il est en français », « c'est un PDF », « personne ne le partage ») au lieu de « score trop bas (0, minimum 30) ». **Rien ne change tant que les préférences ne sont pas enregistrées.**
- 🧲 **Télécharger → Torrents allégé** : rappel des préférences en une phrase, pastille « ⭐ Le meilleur choix » sur le premier torrent acceptable qui apporte quelque chose, « chercher plus large » et « compléter une série toute seule » repliés ; l'onglet actif de la page est de nouveau lisible.
- 🖼️ **Chaque fiche montre les couvertures de ses tomes** : les tomes d'une série s'affichent en grille de couvertures (3 par ligne au téléphone), avec le numéro, la progression de lecture et un petit « i » pour les infos ; un bouton bascule entre grille et liste (le choix est retenu sur l'appareil). Pareil pour un compte lecteur, qui a maintenant une présentation plus soignée. À l'accueil, un bandeau **« ▶ Reprendre la lecture »** ramène au dernier tome ouvert. Un compte lecteur ne lance plus deux demandes réservées à l'administrateur (corbeille, torrents en attente) qui étaient refusées en silence.
- 🤖 **Les chapitres se font tout seuls quand un tome arrive** (`pilote.py`, `chapitres_auto.py`, `automatisations.py`) : dès qu'un tome est rangé (torrent, import, copie dans le dossier), l'appli lit son sommaire, **vérifie la place de chaque chapitre avec les numéros imprimés en bas des pages** (deux à trois minutes par tome, en fond), pose les titres (titre régulier de la série ou titres officiels) et dit à quel point elle est sûre : ✅ validé par toi · ✅ sûr · 🟡 probable · 🟠 à vérifier. La fiche dit « 📑 Chapitres : 8 sûrs · 2 à vérifier (T4-5) », chaque tome porte sa pastille, et 🛠 Gérer la série → 📋 État donne un lien 🎯 direct vers la vérification au lecteur des seuls tomes douteux, plus « 🤖 Refaire les chapitres tout seul » pour toute la série. Un tome validé, saisi ou corrigé à la main n'est **jamais** touché. Mesuré sur 224 chapitres connus : sommaire seul 67 % de places justes, 92 % quand les numéros de page confirment ; une place corrigée par les numéros reste « à vérifier » (14 corrections justes sur 21).
- 🎨 **Uniformité : « 🤖 Tout faire d'un coup »** (✨ → 🎨 Uniformité) : mesure tous les tomes, fige la référence, uniformise ceux qui s'en écartent, re-mesure, message Telegram à la fin ; et la case **« Uniformiser aussi les prochains tomes tout seuls »** (cochée d'office après un « tout d'un coup ») : chaque nouveau tome de la série est mesuré et calé sur la référence dès son arrivée. Seuls les noirs et les blancs changent, les pages en couleur ne sont pas touchées, l'ancien fichier va à la corbeille.
- ⚙️ **Réglages → 🤖 Automatisations** : tout couper, choisir ce qui se fait seul (chapitres, vérification par les numéros de page, uniformité, message Telegram), « dès que le tome est rangé » ou « la nuit seulement », journal « Fait tout seul récemment », et « 🌙 Vérifier les chapitres de toute la bibliothèque » (la nuit, plusieurs nuits pour une grosse bibliothèque, arrêtable).
- 🛠 **Le menu d'une série est rangé : « ⋯ » ne garde que 6 actions, le reste est dans « 🛠 Gérer la série »** (4 onglets : 📋 État · 🔎 Identité · 📖 Tomes · ✨ Images). Avant : 24 entrées à la suite. Rien n'est supprimé : chaque action garde son bouton et son code, rangée par ce qu'elle concerne (identifier la série, les tomes et leurs chapitres, les images) ; l'amélioration des images n'est plus mélangée à l'identification. Les actions rares (« Importer un NFO », « Réécrire les infos de TOUS les tomes ») sont sous « Avancé » ; « Convertir les .cbr » n'apparaît que s'il y a des .cbr ; **« 🧹 Pages parasites » est devenu un 4ᵉ onglet du module ✨** (comme Image, Doubles et Uniformité). Un appui sur une action ferme la fenêtre puis la lance ; le bouton retour du téléphone ferme la fenêtre sans quitter la fiche.
- 📋 **« Où j'en suis » dit enfin LESQUELS** (« 6 tomes sur 10, mais lesquels ? ») : l'onglet 📋 État montre un tableau tome par tome, une case par étape (doubles pages, pages parasites, image améliorée, noirs et blancs uniformisés, allègement, couvertures ; en dessous, résumés, ISBN, titres, liens et infos écrites dans les fichiers) avec le total de chaque colonne. Une case dit le détail (« qualité 85/100 · 133,5 → 91,6 Mo · 13/11/2026 ») ; une icône de colonne liste les tomes qui manquent. **Discret sur la fiche** : une ligne grise sous le titre (« 🛠 📖 2/4 · ✨ 1/4 · 🗜 1/4 », seulement les étapes déjà commencées) et de petites icônes à côté de chaque tome concerné ; la fenêtre ⓘ d'un tome liste ce qui a été fait dessus. Réservé à l'administrateur.
- 🧾 **Registre des traitements** (`traitements.py`, clé « traitements » des infos de la série) : l'appli retient désormais, tome par tome, ce qu'elle fait (image améliorée, noirs et blancs uniformisés, allègement avec sa qualité et sa taille avant → après, doubles pages coupées ou assemblées, pages parasites retirées). Une marque est valable tant que le fichier a la même taille (à ±3 %) : un tome remplacé par une autre version repart de zéro (et le remplacement efface la mémoire de l'ancien fichier) ; quand l'appli réécrit elle-même un tome (allègement, assemblage, découpe, pages retirées), les marques d'avant suivent le changement de taille. Les anciennes marques (tomes assemblés, doubles pages coupées, pages parasites vérifiées, historique de l'allègement) sont reprises sans rien refaire. L'uniformité se lit sur les mesures (conforme à la référence / s'en écarte / pas mesuré). **Ce qui n'a pas été fait avant ce jour n'est pas connu de l'appli** : pour le travail déjà fait à la main, on coche la case du tome (☑), ou toute la colonne d'un coup ; une marque posée par l'appli ne se décoche pas. Routes `GET /api/series/etat` (+ `?tout=1`) et `POST /api/series/etat/marquer` ; `GET /api/series/travail/comptes` donne les mêmes chiffres qu'avant.
- 🛡️ **Remplacer une édition par une autre, en connaissance de cause** (Rave : l'édition originale de Glénat, 18 tomes de 384 pages, a remplacé par leur numéro les tomes 1 à 12 d'une ancienne édition en 35 tomes : les deux découpages se sont mélangés). (1) **Garde-fou** : avant de remplacer un tome, l'appli compare le nombre de pages du torrent à celui du tome déjà là ; à partir de 1,7 fois plus ou moins de pages (384 contre 95), elle ne remplace pas toute seule et passe en « À valider » avec l'explication (« T05 : 384 pages dans le torrent, 95 dans ton tome. Remplacer mélangerait deux éditions »), bouton « Remplacer quand même ». Ni une règle retenue (« Toujours faire ce choix »), ni un ⬆️, ni 🤖 ne le contournent ; la question n'est posée qu'une fois. Un torrent reconnu comme l'édition choisie (« ✏️ Mon édition » avec la page de l'éditeur : ISBN de sa page de tracker, ou nombre de pages de l'édition) est une migration voulue et n'est jamais bloqué. Un contrôle qui plante ne bloque pas l'import. (2) **Édition de chaque tome** : avec la page de l'éditeur enregistrée, la fiche de la série dit de quelle édition est chaque tome (l'ISBN d'abord, sinon le nombre de pages) : « 📖 T1–T12 Édition originale · T13–T35 autre édition (à remplacer) » ; rien de plus quand tout est de la même édition. La surveillance traite un tome d'une autre édition comme un tome à remplacer par un ebook officiel (type « ⬆️ meilleur »). Sur Rave réelle (lecture seule) : T1–T12 reconnus comme l'édition originale, T13–T35 comme l'autre.
- ✏️ **Mon édition** (Rave : c'est l'« Édition originale » de Glénat, 384 pages par tome, pas les 35 tomes standard) : à la place de « Nombre de tomes de mon édition », une fiche qui réunit tout ce qui aide à reconnaître ton édition : son **nom** (Deluxe, Ultime, Édition originale…), son **nombre de tomes** (laisse vide si tu ne le sais pas) et la **page de l'éditeur** (page d'un tome sur glenat.com). Les **ISBN** de tes tomes (imprimés dans le tome, ou écrits sur la page du torrent d'où il vient) sont montrés et servent de **preuve** : quand tu donnes la page de l'éditeur, l'appli lit quelques tomes de cette édition et vérifie que leurs ISBN sont les tiens (« ISBN confirmés pour T1, T6, T8 »), sinon elle refuse (une autre édition ?) sauf si tu confirmes ; l'éditeur qui ne répond pas ne modifie rien. Tout champ vide est oublié (retour à la détection automatique). Nouvelle source **Glénat** (`glenat.py`) : ISBN, résumé, date et nombre de pages de chaque tome de ton édition, gardés comme les autres sources (ordre de confiance : après Wikipédia, Vega et Ankama, avant la BnF et Google) ; seulement des pages de tomes sans paramètre, jamais la recherche du site. Une édition à part avec un nombre de tomes différent d'AniList (18 contre 35) est traitée comme les autres éditions (Perfect, Deluxe…) : la répartition des chapitres, les titres et les dates de l'édition standard ne valent plus pour elle.
- 🔤 **Pages sans charset lues en UTF-8** (`reseau._texte_utf8`) : une page sans charset annoncé était lue en latin-1 (« Ã\x89dition originale »).
- 🏠 **Un clic sur le titre « MouFlanga » ramène à l'accueil sur toutes les pages** : Règles de recherche, Couvertures des tomes (et aperçu de l'envoi groupé), Découper en tomes et Télécharger ont maintenant l'en-tête du kit (logo cliquable, le titre de la page en sous-titre, « ← Retour » gardé). La page Historique de l'allègement avait le bloc d'en-tête mais pas le script qui le construit : elle n'affichait rien en haut et n'offrait aucun retour (corrigé). Seul le lecteur plein écran garde sa barre à lui (« ← Retour » vers la série). Un test vérifie que chaque page a l'en-tête et son script.
- 📥 **Page Télécharger : l'en-tête « MouFlanga » ramène à l'accueil** (comme sur les autres pages : le logo est cliquable, le titre « 📥 Télécharger des mangas » devient son sous-titre ; le lien « ← Retour » reste).
- ❓ **Les choix « à valider » se font dans ⏳ En cours** (Télécharger → En cours), plus au fond de l'onglet 🧲 Torrents : un bloc « À valider (N) » en tête, avec Remplacer / Ajouter seulement les manquants / Ne rien faire et la case « Toujours faire ce choix pour la série » ; le message du résultat reste affiché 20 secondes. La pastille de l'onglet compte aussi ces demandes. Dans 🧲 Torrents, une demande en attente montre un bouton « ❓ Faire le choix dans ⏳ En cours » qui ouvre l'onglet. Les messages Telegram le disent aussi. Une demande en attente n'est jamais cachée par la limite des 30 torrents les plus récents (`/api/torrents`). Le bloc n'est refait que lorsqu'une demande change : la case cochée ne se décoche plus toutes les 3 secondes.
- 🧲 **« Toujours faire ce choix » s'applique aussi aux demandes déjà en attente** (Rave, 13/11 : la case était cochée et la règle « remplacer » bien retenue, mais les autres torrents de la série, déjà finis de télécharger et en attente de choix, restaient à valider un par un : la règle ne servait qu'aux torrents qui finissaient de télécharger après). Maintenant cocher la case règle tout de suite les autres demandes de la série (le message le dit : « N autre(s) demande(s) … appliquée(s) de la même façon »), et le suivi des torrents (chaque minute) applique la règle à toute demande en attente d'une série qui en a une (`app._appliquer_regles_en_attente`). Une autre série n'est jamais touchée.
- 🧲 **« Remplacer » ou « Ajouter les manquants » sur un torrent lancé depuis l'appli marchait en erreur** (Rave, 13/11 : « Fichiers introuvables (dossier renommé ou supprimé) : relance le rangement »). Un torrent lancé depuis la fiche ou la page Télécharger tombe sur des tomes déjà là et attend ton choix ; mais le choix le prenait pour un « rangement à la main » (qui a des fichiers à retrouver) et le mettait en erreur au lieu de reprendre l'import. Maintenant seule une vraie tâche de rangement (qui porte ses fichiers, `paires`) est traitée ainsi (`app._est_rangement`) ; la même confusion faisait aussi disparaître un torrent en attente quand un rangement à la main de la même série signalait des doublons. Les torrents mis en « erreur » à tort retrouvent tout seuls leur choix au démarrage (`torrents.reprendre_choix_perdus`).
- 🧲 **Un envoi que qBittorrent n'a jamais pu faire n'est plus pris pour « supprimé à la main »** : qBittorrent répond « Ok. » puis va chercher le fichier .torrent chez Prowlarr, et peut échouer (« L'opération a été annulée » : 15 torrents sur 17 envoyés en rafale pour Rave). L'appli le disait « Introuvable dans qBittorrent (supprimé à la main ?) : il ne sera plus proposé » une minute après, et la liste noire le retenait. Maintenant un torrent pas encore apparu est attendu 3 minutes (`attend_ajout`) ; s'il n'est jamais apparu, il passe en « erreur : qBittorrent n'a pas pu récupérer le fichier chez Prowlarr, rien n'a été téléchargé », reste reproposable (`ajout_echoue` : hors de `deja_pris`), sans fausse alerte « raté, retiré » ni nouvelle recherche, et un seul message Telegram les résume.
- 🏷️ **NRC ALLIANCE = Neo Rip Club** (Rave T9–T12 : « …-NRC.ALLIANCE », fichiers aussi `[Digital-1661px]`) : le format « Équipe Neo Rip Club » (`data/regles.json`, sauvegarde `/root/regles-avant-nrc-alliance-2026-11-13.json`) et la reconnaissance « officiel » (`suivi.est_officiel`) acceptent aussi ce nom ; ces torrents passent de 240 à 1240 points.
- 🔁 **Une règle d'équipe remplace enfin une ancienne version** (Rave, règle « Neo Rip Club ») : la surveillance ne proposait rien, pour deux raisons. (1) Une série dont tous les tomes sont là (35 sur 35) était écartée avant même de regarder les torrents ; elle reste maintenant améliorable (rien de « nouveau » ni de « même équipe » n'est proposé pour une série complète, comme avant). (2) Un tome dont on ne connaît pas la provenance (archive ancienne, rangé à la main) n'était jamais jugé remplaçable : maintenant, si la série a un profil qui la nomme et que son édition est un scan, un ebook officiel (Digital, Neo Rip Club, eBook) est proposé en « ⬆️ meilleur ». Le profil général « Manga · Français » ne suffit pas, et rien n'est remplacé sans ton clic. Tests : `tests/test_officiel.py`.
- 🧭 **Identification d'une édition à part : le bilan dit laquelle compte** : pour Saint Seiya Final Edition (20 tomes), les étapes « statut », « titres et ISBN » et « répartition des chapitres » affichaient « 28 tomes » sans préciser que c'est l'édition standard, ignorée pour tes tomes. Elles ajoutent maintenant « ne vaut pas pour ton édition (Final edition, 20 tomes) ».
- 📖 **« Final Edition » reconnue comme une édition** (Saint Seiya, Kana, 20 tomes) : l'appli cherchait les ISBN et résumés sous le texte « Édition en 20 tomes (indiquée à la main) », qui n'est le titre d'aucun livre, donc rien de la bonne édition ne ressortait. « Final Edition » / « Édition finale » est maintenant une mention d'édition ; le nom cherché sur Internet est lu dans les archives importées quand le nom gardé est un texte de l'appli.
- 📜 **Historique de l'allègement** : chaque tome analysé (taille estimée) ou traité (taille réelle) est gardé dans `data/historique_allegement.jsonl`. Page `/historique-allegement` (bouton dans le module ✨ Améliorer, alléger) : taille avant, après, gain en Mo et en %, tri par colonne, recherche, totaux.

## 🎧 Plus de livres audio ni de vidéos dans les propositions (6 novembre 2026)
- **Un torrent audio ou vidéo n'est plus jamais proposé** : un livre audio (« … à l'arena FRENCH Mp3 128kbps ») était proposé pour la série « Arena » parce que son titre contenait le mot « arena ». Les noms contenant Mp3, FLAC, kbps, audio book, Audible, MKV/MP4, 1080p, x264, WEB-DL… sont refusés (« pas un manga »), dans la recherche comme dans la surveillance et le bouton 🤖. Une proposition déjà en attente de ce genre disparaît à la prochaine vérification.

## ✅ Les tomes assemblés restent cochés (5 novembre 2026)
- **Un tome « ✅ assemblé » ne perd plus sa coche** quand l'appli réécrit son fichier ensuite : écriture des infos et des chapitres dans le tome, ou allègement / uniformisation. La coche était liée à la date et à la taille exactes du fichier, que ces écritures changent : les tomes déjà traités réapparaissaient comme « à faire » dans la liste des doubles pages. L'appli remet maintenant la coche elle-même après chaque réécriture d'un tome qu'elle avait assemblé.

## 🎯 Les infos viennent de la bonne série seulement (5 novembre 2026)
- **La BnF ne mélange plus « Arena » et « Arena 13 »** (autre série, autre éditeur) : une notice dont le nom de série porte un numéro que ta série n'a pas est refusée, et celles déjà gardées à tort sont retirées à la prochaine identification (c'est le seul cas où une recherche efface : ce qui vient d'une autre série n'a jamais été une information sur celle-ci).
- **Résumé du tome 1** : le résumé de la série repris du tome 1 n'est plus écarté comme « présentation de la série » (le tome 1 retombait sur un résumé d'une autre source).

## ❓ « Quelle série est-ce ? » et l'éditeur Ankama (5 novembre 2026)
- **Quand l'appli doute de l'identité d'une série** (aucune fiche trouvée, ou fiche au titre différent ou incompatible avec tes tomes), la fiche de la série affiche « ❓ Je ne suis pas sûre de reconnaître cette série » avec un bouton « Choisir la bonne ». Le doute est évalué après chaque identification, donc aussi après un renommage. Rien n'est demandé pour une série bien reconnue.
- **L'écran liste les séries possibles, la plus probable en premier** : AniList, mais aussi les catalogues des éditeurs français (Vega Livres, Ankama), avec couverture, année, nombre de tomes et une ligne qui dit pourquoi (✅ même titre, 7 tomes pour tes 5 ; ⚠ seulement 1 chapitre pour 19 tomes). Tu peux taper un autre titre.
- **Le choix est gardé** et jamais remis en cause : une fiche AniList, un éditeur, ou « 🚫 Aucune de ces séries » (AniList ne devine plus rien). « ↺ Revenir à la recherche automatique » annule. Renommer une série efface un choix « éditeur » ou « aucune » (autre nom, autre question).
- **Nouvelle source : Ankama Boutique** (Radiant, Dofus, Wakfu…) : ISBN et résumé de chaque tome, lus dans la catégorie de la série (pas la recherche du site, interdite par son `robots.txt`).
- **Radiant** était reliée à « Sanran » (1 chapitre pour 19 tomes) : une fiche qui a moins de chapitres que la série n'a de tomes est maintenant refusée.

## 📖 « Arena » : une série française que les bases ne connaissent pas (5 novembre 2026)
- **Nouvelle source : Vega Livres** (vega-livres.fr, l'éditeur de K-Factory). Pour chaque tome : ISBN, résumé, date et éditeur, lus sur la page du catalogue (autorisé par leur `robots.txt`, une requête toutes les 2 secondes). Elle passe avant la BnF et Google Books dans l'ordre de confiance.
- **Fini la fiche d'une autre série** : « Arena » (5 tomes) était reliée à tort à « AFK Arena » (20 chapitres, manhua chinois). Un nom d'un seul mot simplement contenu dans un autre titre, sans nombre de tomes compatible, n'est plus accepté. Une fiche devinée de cette façon est retirée à la prochaine identification (une fiche choisie à la main n'est jamais touchée).
- Reste connu : la BnF confond encore « Arena » avec « Arena 13 » (autre série) ; le bon résumé et le bon ISBN de Vega passent devant.

## 📚 La liste complète de chaque site (3 novembre 2026)
- **Choisis un site dans « Télécharger » puis « 📚 Lire la liste de ce site »** : l'appli lit en arrière-plan toutes les séries du site (de 20 secondes à 3 minutes), les garde sur le serveur et les affiche par ordre alphabétique, avec un filtre. Tu vois enfin ce qui est récupérable. « 🔄 Mettre à jour la liste » la relit.
- **Dans « 🔎 Tous les sites »**, un résumé montre pour chaque site combien de séries sont connues et la date de lecture (ou « pas encore lue »).
- **Une liste coupée n'est jamais gardée** : si un site s'arrête ou refuse en cours de route, l'ancienne liste reste et le message le dit. Les séries pour adultes sont exclues (Bluesolo, FMTeam).
- Tailles lues le jour même : Sushi-Scan 4 347 séries, Pantheon-Scan 421, LelManga 223, Bluesolo 97, Harmony-Scan 45, FMTeam 20.
- Un test a révélé une erreur de ma part avant la mise en ligne : un nom de variable écrasait celui du catalogue de Japscan, ce qui faisait planter le contrôle « l'appli est-elle occupée ? ». Corrigé.

## 🔎 Une seule recherche pour tous les sites (3 novembre 2026)
- **« 🔎 Tous les sites »** est maintenant le premier choix de « Télécharger » (et le choix par défaut). Tu tapes le nom une seule fois : tous les sites sont interrogés en même temps, et les résultats sont rangés **par site**, avec le nombre trouvé pour chacun.
- Un clic sur une série ouvre ses chapitres sur le bon site, sans rien changer d'autre.
- **Une panne n'est jamais « rien trouvé »** : si un site ne répond pas, son bloc le dit (⚠), les autres s'affichent quand même.
- Japscan fait partie de la recherche globale ; comme il ouvre un navigateur, il peut mettre 10 à 30 secondes à répondre.
- Constat du jour : « Golden Kamuy » n'existe sur aucun des 6 autres sites (la recherche marche : elle trouve bien d'autres titres chez eux).

## 🌐 Moteur PizzaReader : Bluesolo et FMTeam (3 novembre 2026)
- **Deux sites de plus dans « Télécharger »** : Bluesolo et FMTeam, qui offrent une liste ouverte de leurs séries (moteur « PizzaReader »). Même règles que les autres sources : sans navigateur, `robots.txt` respecté, une requête par seconde, jamais de chapitre à trous.
- **Jamais de séries pour adultes** (elles ne sont pas proposées), ni de chapitres cachés, sous licence ou dans une autre langue que le français.
- Pas encore essayé : un vrai téléchargement complet (recherche, chapitres et pages vérifiés en lecture seule).

## 🌐 Moteur Madara : Harmony-Scan et Pantheon-Scan (3 novembre 2026)
- **Deux sites de plus dans « Télécharger »** : Harmony-Scan et Pantheon-Scan, qui utilisent le même moteur WordPress (« Madara »). Même fonctionnement que Sushi-Scan : sans navigateur, `robots.txt` respecté, une requête par seconde, une pause d'une heure si le site refuse, jamais de chapitre à trous.
- Tous les autres sites qui utilisent ce moteur s'ajoutent maintenant en une ligne dans `sources_fr.py`.
- Un test a trouvé et fait corriger une erreur : le chapitre 12.5 était lu comme le chapitre 12 (le numéro est lu dans le titre, pas dans l'adresse).
- Pas encore essayé : un vrai téléchargement complet depuis ces deux sites (recherche, liste des chapitres et pages vérifiées en lecture seule).

## ⚙️ Lecteur : un vrai menu de réglages (3 novembre 2026)
- **Un bouton « ⚙️ Menu »** remplace les petits boutons du haut (page, sens, ajustement, doubles pages). Il ouvre une fenêtre où chaque réglage a un titre, une phrase qui explique ce qu'il fait, et de gros boutons à toucher.
- **Filtre lumière bleue** (teinte chaude réglable de 0 à 100 %), **luminosité** et **contraste** de l'image, **noir et blanc**, **couleurs inversées** (mode nuit). Quand on glisse un curseur, le menu devient presque transparent pour voir l'effet sur la page.
- **Plus grande image en plein écran** : en plein écran, les barres du haut et du bas se cachent d'elles-mêmes (réglable : « barres cachées » ou « gardées ») ; un appui au centre les fait revenir. Option **« Rogner les marges blanches »** : les grands bords vides sont retirés à l'affichage (le fichier n'est pas modifié ; demande un navigateur récent).
- Aussi : largeur des zones d'appui sur les côtés, « aller à la page… », écran toujours allumé (désactivable), « remettre tous les réglages ». Touche M sur ordinateur. Tous les réglages sont retenus sur l'appareil.

## 🌐 Autres sites que Japscan : Sushi-Scan en premier (3 novembre 2026)
- **Un choix de site** en haut de « Télécharger » (liste déroulante, retenue d'une visite à l'autre) : Japscan, Sushi-Scan ou LelManga. Les autres sites suivront sur le même modèle (`sources_fr.py`) : un site = quelques lignes quand il utilise un moteur déjà connu (MangaThemesia aujourd'hui ; Madara, PizzaReader… ensuite).
- **Sans navigateur ni captcha** : ces sites sont lus comme le ferait un lecteur (en-tête honnête `MouFlanga/1.0`, `robots.txt` respecté, une requête par seconde et par site). Un site qui répond « refusé » ou « un instant » est mis en pause une heure et signalé : rien n'est contourné.
- **Les volumes de Sushi-Scan sont de vrais tomes** : « Volume 2 » est rangé comme un tome complet, jamais par-dessus un tome déjà présent (même protection que pour Japscan, `_ranger_pages` est commun).
- **Aucun tome à trous** : si une seule page manque ou n'est pas une image, le chapitre n'est pas écrit.
- **Japscan : une page qui coince est retentée 3 fois** et le repli sur le réseau écarte les images en double et abandonne si le nombre de pages n'est pas celui annoncé (un tome de Gourmet Détective avait 87 pages en double et 37 manquantes).

## 🔧 Recherche de torrents plus juste, faux titres de sommaire, déploiement retiré (3 novembre 2026)
- **Une recherche ne se rattache plus à une série par hasard de lettres** : « Terra formars » était pris pour la série « MAR » (« mar » se trouve dans « terraformars »), donc les torrents étaient marqués « Déjà dans ta bibliothèque ». Un nom de série ne compte maintenant que s'il forme des mots entiers de la recherche (`regles._resolue`, tests dans `tests/test_resolue.py`).
- **Un faux titre de chapitre n'est plus gardé** : « OOG » ou « DID » (un numéro de chapitre relu en lettres dans le sommaire) ne sont plus des titres. « T1 » reste un numéro (`sommaire._sans_faux_titres`, tests dans `tests/test_faux_titres.py`).
- **Plus de mise à jour automatique depuis GitHub** : la ligne de cron `deploy.sh` est retirée, ainsi que `deploy.sh` et `setup-cronjob.sh` du dépôt. Les corrections se font sur le serveur, puis on pousse sur GitHub.

## 🖼 Couvertures des tomes, fiches de torrents, séries renommées (30 octobre 2026)
- **« Couverture des tomes » ne trouvait rien pour une série découpée en chapitres** (Buyuden : zéro tome, Air Gear : tomes manquants) : les tomes dont le fichier contient des chapitres n'avaient pas de numéro de tome pour cette page ; ils sont maintenant reconnus par leur dossier « Tome NN ».
- **Aperçu « Actuelle » net** : l'image pleine taille était réduite d'un coup par le navigateur (crénelé) ; la page demande maintenant une version réduite proprement. Le fichier enregistré reste en pleine taille.
- **La page d'un torrent lancé depuis l'appli est lue au rangement** : résumé en français, auteur, éditeur et genre sont gardés dans les infos de la série (seulement ce qui manque, rien n'est remplacé) ; le résumé français prend la place d'un résumé anglais d'AniList. Une page illisible ne bloque pas le rangement.
- **Série suivie renommée pour une autre fiche** : l'ancien choix d'AniList fait à l'ajout est ignoré quand le nouveau nom ne correspond plus à la fiche (cas de deux séries aux fiches croisées) ; l'identification cherche d'après le nom.
- **Découpage d'un gros fichier** : barre de progression qui reste visible, nom de la couleur du style dans l'explication ; **rangement des pages par chapitre** (`signets.plan_chapitres`) seulement sur demande, pour un tome dont les chapitres sont validés à la main ; adresse de Japscan mise à jour.

## 🌙 Lectures de fond la nuit seulement (27 octobre 2026)
- **Les relectures de fond ne tournent que de minuit à 6 h, heure de Paris** : relecture des sommaires anciens (tâche de 6 h) et préparation automatique des séries. Hors de cette plage elles attendent et reprennent toutes seules, sans rien perdre (`plage.py`).
- **Les actions lancées à la main restent immédiates** : ouvrir une fiche, « Lire le sommaire », « Préparer » demandé à la main.
- Le rattrapage des sommaires en cours (Kenshin et autres) s'arrête donc à la fin de la lecture en cours, et reprend à minuit.

## 🗑 Corbeille réglable, et « Même qualité » qui garde vraiment la qualité (27 octobre 2026)
- **La confirmation dit ce qui va réellement être fait** : « Appliquer à 18 tomes de « Air Gear » : uniformiser les noirs et les blancs ? La taille et la qualité des pages sont gardées (une page en couleur n'est pas touchée). Les anciens fichiers vont à la corbeille (conservation sans limite de durée). » Avant, elle disait « Alléger 18 tomes… » même pour une uniformisation seule. Les messages de fin (notification, Telegram) disent « traitement terminé » au lieu d'« allègement terminé », et la durée de conservation est dite en groupe nominal (« durée de conservation : 30 jours », « conservation sans limite de durée »).
- **Réglage de la corbeille** (⚙️ Réglages → 🗑 Corbeille) : combien de temps garder les anciens fichiers avant de les effacer pour de bon, **au choix de chacun** : un nombre de **jours** ou de **mois** (0 = effacer dès le prochain nettoyage), ou **« Ne jamais effacer automatiquement »**. Par défaut 30 jours, comme avant. Tous les messages de l'appli qui parlaient de « 30 jours » disent maintenant la durée choisie (« durée de conservation : 2 mois »). Deux boutons : « 📏 Voir ce qu'elle contient » (taille totale, jour par jour, ce qu'un nettoyage effacerait) et « 🧹 Nettoyer maintenant » (avec confirmation). Le nettoyage se fait **une fois par jour** (avant, il ne se faisait que lors de la suppression d'une série). Réglage gardé dans `data/corbeille.json`. Sur ce serveur il est mis sur « jamais » pendant la phase de test : rien n'est effacé.
- **Chiffres relevés** : la corbeille pèse 189 Go (un tiers de la bibliothèque), dont 143 tomes présents en plusieurs exemplaires (jusqu'à 7 pour un même tome) à cause des traitements à la suite. Une règle « garder seulement la première et la dernière copie » libérerait environ 45 Go : **pas appliquée**, à décider quand les traitements seront stabilisés.
- **Erreur corrigée dans « Même qualité que l'original »** : la qualité médiane du tome (70) était appliquée à toutes les pages ; les doubles pages assemblées par l'appli (enregistrées en qualité 95) étaient donc réécrites en 70, avec une vraie perte (36,6 dB au lieu de 42), et les tomes concernés s'allégeaient de 14 à 18 % alors que l'écran annonçait « poids à peu près identique ». **Chaque page garde maintenant sa propre qualité d'origine**, lue dans son fichier. Poids estimé après uniformisation sur de vrais tomes : de −0,3 % à +1,7 % (avant : −14 à −18 % sur les tomes 5, 21, 22 et 23 d'Air Gear). L'aperçu avant / après dit la qualité de la page regardée, le compte rendu « qualité de chaque page conservée ». Réécrire une page à qualité égale ajoute une perte minuscule (environ 42 dB, invisible) : impossible à éviter dès que les niveaux de gris changent.

## ✨ Améliorer les tomes : fenêtre remise en ordre, uniformité des séries, alignement des doubles pages (27 octobre 2026)
**Une fenêtre plus logique** (menu ⋯ → « ✨ Améliorer, alléger, doubles pages »)
- **Les tomes à traiter sont maintenant en haut**, avant tous les réglages (avant : tout en bas, après les outils de découpe et d'assemblage). Le résumé dit « 12 sur 37 cochés » ; la liste se déplie pour changer la sélection.
- **Trois onglets** : ✨ Image (niveau d'amélioration, taille des pages, compression, aperçu avant / après, analyse et application), 📖 Doubles (sens de lecture, couper, assembler), 🎨 Uniformité. Les onglets restent collés en haut quand on fait défiler.
- **Tous les réglages se présentent pareil** : une carte avec un titre, une phrase d'explication, un choix « Automatique / Réglage fin ». Le sens de lecture manga / occidental est retenu d'une fois sur l'autre.

**Correction du jour : « Uniformiser » ne change plus rien d'autre**
- Choisir « 🎨 Uniformiser » (ou appuyer sur « ✨ Uniformiser les N tomes signalés ») ne règle plus que les noirs et les blancs : la **largeur des pages reste d'origine** et la compression passe sur la **nouvelle option « Même qualité que l'original »** (chaque tome est réenregistré à la qualité JPEG qu'il avait déjà, retrouvée dans ses fichiers : pas d'allègement, poids à peu près identique ; une page en couleur codée en RVB qui passe en gris pèse un peu moins). Avant, la largeur (1600 px) et la compression automatique s'appliquaient aussi, d'où des poids de fichiers qui changeaient sans que tu l'aies demandé.
- **La largeur des pages est maintenant « Garder la largeur d'origine » par défaut** (avant : 1600 px). Réduire les pages reste possible, mais c'est un choix.
- **Un encadré « Ce qui sera fait sur les N tomes cochés »** dit en clair, avant d'appuyer sur quoi que ce soit : l'amélioration d'image, la taille, la compression. Il suit chaque réglage et chaque case cochée.
- **Comptes rendus lisibles** : « Analyse de 17 tomes : 1,71 Go → environ 1,84 Go (+0,13 Go). Rien n'a encore été modifié. » et, par tome, « 117 Mo → environ 121 Mo (+4 %) · enregistré en qualité 85/100 » (avant : « 0.13 Go de plus (estimation)… », « écart 41 dB » et autres termes techniques). « Rien à changer sur ce tome » remplace « déjà léger ou fragile ».
- Le nom du tome à comparer ne saute plus au premier tome quand on appuie sur « Uniformiser » (une réponse arrivée en retard écrasait le bon tome).

**Les pages en couleur restent en couleur** (demande du 27/10)
- **Détection des pages en couleur corrigée** : l'ancien test (écart moyen entre canaux sur toute la page) prenait pour du noir et blanc les pages dont seule une zone est en couleur (2 à 10 % de la page : un dessin, un titre, une illustration…) ; elles auraient été **passées en gris** par une amélioration. Vérifié sur 1 169 pages réelles de 45 séries : neuf pages colorées de plus sont reconnues (FullMetal Alchemist T10 p. 4, Eyeshield 21 T19 p. 2, Dandadan T10 p. 4, Reborn T22 p. 2, Air Gear Unlimited T1 p. 1, Gamaran, Omniscient Reader…), aucune page perdue et aucune page noir et blanc (1 060 mesurées, y compris les scans un peu violets d'Air Gear) prise à tort pour de la couleur.
- Une page en couleur n'est **jamais** améliorée, ni alignée, ni mesurée pour l'uniformité. Seules la **réduction de taille** et l'**allègement** peuvent s'y appliquer, si tu les choisis. Avec « Même qualité que l'original » (donc « Uniformiser seulement »), une page en couleur garde **exactement ses octets d'origine**, sans même une nouvelle compression.
- Le récapitulatif « Ce qui sera fait » le dit : « Pages en couleur : elles restent en couleur… ».

**🎨 Uniformité d'une série** (nouvel onglet)
- L'appli mesure, sur 14 pages de chaque tome (sans toucher à rien), le **niveau de noir**, le **niveau de blanc** et la **teinte** de l'encre et du papier (un noir à 35/31/32 est « un peu violet »), puis regroupe les tomes qui se ressemblent. Les tomes qui s'écartent du groupe de référence sont signalés avec la cause (« noirs plus clairs, teinte violacée ») et une pastille de couleur réelle de l'encre et du papier.
- La référence est le groupe le plus nombreux ; si deux familles ont une taille proche, l'appli le dit et on choisit laquelle sert de référence (ou un tome précis). Sur Air Gear : deux familles, les tomes 1-4 et 6-20 (noir à 6, neutres) et les tomes 5 et 21-37 (noir à 33, teinte violacée).
- **Le réglage « 🎨 Uniformiser »** (nouveau niveau dans ✨ Image, et dernière ligne du réglage fin) cale chaque tome sur la référence : son noir le plus sombre, son noir habituel et son blanc deviennent ceux de la référence, et la teinte disparaît. Le bouton « ✨ Uniformiser les N tomes signalés » coche ces tomes, choisit ce niveau et ouvre l'aperçu avant / après : rien n'est modifié avant « Appliquer ». Essayé sur une copie de tomes d'Air Gear : noir médian 33 → 4 (référence : 4), teinte violacée → neutre.
- Les mesures sont gardées (`data/uniformite.json`, refaites seulement si un tome change) : rouvrir la fenêtre est instantané, et les tomes signalés portent 🎨 dans la liste.

**Alignement des doubles pages**
- **Nouvelle détection du décalage vertical** entre les deux pages à coller : recherche d'ensemble sur la page réduite (traits prolongés + profils de la jointure à trois largeurs, qui ne dépendent plus de la résolution du scan), puis affinage au pixel près ; l'affinage n'est retenu que s'il tombe au même endroit que la recherche d'ensemble. Banc d'essai `outils/banc_alignement.py` (279 doubles pages réelles coupées et décalées exprès de jusqu'à 35 px) : quand l'appli annonce **« sûr » (42 % des essais), le décalage est juste à 3 px près dans 89 % des cas et jamais faux de plus de 6 px** ; « probable » (11 %) : 48 % ; « incertain » (47 %) : décalage laissé à 0. L'ancienne méthode décidait toujours : 57 % à 3 px près, mais 35 % d'erreurs de plus de 6 px, sans prévenir, et un défaut systématique sur les scans haute résolution. **Limite honnête** : en comptant les « incertains » à 0 px, le taux global de bonnes réponses du banc n'est pas meilleur (51 % contre 57 %) : la moitié des jointures n'a aucun dessin qui la traverse (marges blanches), aucune méthode ne peut y retrouver le décalage ; ce qui change, c'est qu'on sait maintenant quand se fier à l'alignement automatique et quand régler à la main.
- **La confiance est affichée** sur chaque paire : ✅ alignement sûr, 🟡 à vérifier, 🔴 incertain (décalage laissé à 0 plutôt que décalé à tort). Retouches au pixel : ▲ ▼ (1 px) et ⏫ ⏬ (5 px).
- **🔎 Repérer les paires** : l'appli lit les pages du tome (5 secondes environ) et retrouve les deux moitiés d'une double page coupée : « probables » déjà collées, « possibles » au contour pointillé à toucher pour les coller. Banc d'essai : « possible » retrouve la moitié des vraies paires pour 2 fausses alertes sur 100 paires de pages voisines (4 à 5 par tome de 200 pages) ; « probable » en retrouve un quart pour 3 fausses sur 1 000. On regarde toujours l'aperçu avant d'assembler.
- L'assemblage ou la découpe de pages en cours **empêche maintenant le redémarrage** de l'appli (avant, seul l'allègement le faisait).

**Filtres d'amélioration**
- **Le papier ne s'éclaircit plus à tort sur une page presque toute noire** (scène de nuit, flash) : le « fond » trouvé était un gris foncé et tout le noir passait en gris clair ou blanc. Plus le papier visible est sombre, moins le blanchiment s'applique ; sous 100 il ne touche plus la page. Test sur « + Again » tome 3 : l'ancien code éclaircissait le fond de 30 à 72 et l'aplat gris à 255.
- Essai non retenu : un lissage horizontal pour les raies verticales des aplats gris (réduction trop faible, risque de gommer des détails).

**Mémoire** (incident du 27 octobre : le conteneur a saturé)
- **Lectures de sommaire simultanées plafonnées selon la mémoire** : un tome lu par cœur libre, mais jamais plus d'un par 2 Go de mémoire du conteneur (4 sur MouFluxer au lieu de 7). Chaque lecture garde des pages décodées et un moteur de reconnaissance de texte (jusqu'à 0,5 Go) : sept à la fois portaient l'appli à 3-4,5 Go sur 8 Go, et avec le moindre autre travail le conteneur manquait de mémoire (l'appli a été tuée à 8 h 08, puis tout s'est figé).

## 🤖 Torrents comme Sonarr : un choix par tome, mode automatique, plus de téléchargement bloqué (26 octobre 2026)
- **Un seul torrent par tome** : pour chaque tome manquant, la surveillance ne garde que le meilleur torrent (score du profil, puis assez de sources pour ne pas rester bloqué, puis un pack qui apporte plusieurs tomes manquants, sans en télécharger 30 pour 2). Fini les doublons : WIND BREAKER passait de 26 propositions à 22 (une par tome), Kagurabachi de 14 à 1, Dandadan de 8 à 4. Une proposition en attente est remplacée quand un meilleur torrent apparaît pour ses tomes. Les doublons déjà gardés, et les propositions devenues inutiles (tomes arrivés entre-temps, même pour une série qui n'est plus surveillée), sont nettoyés au démarrage. Le bouton 🤖 de la page Télécharger suit le même ordre.
- **Intégrale d'une série finie** : une intégrale de qualité reste préférée aux tomes un par un (ton profil lui donne +60 points ; une intégrale de scan ou presque sans source passe après les tomes séparés). Une intégrale dont le nom ne numérote pas ses tomes (« Noritaka intégrale 18 tomes », « Toriko [INTEGRALE] ») apporte maintenant les tomes 1 à N (N lu dans son nom, sinon le nombre de tomes de la série d'après AniList) : avant, elle n'était jamais proposée pour une série que l'on vient d'ajouter (Noritaka, finie, 18 tomes, n'avait aucune proposition). Le bouton 🤖 de la page Télécharger en tient compte aussi pour une série encore vide.
- **Interrupteur « 🤖 Télécharger tout seul les tomes manquants »** sur la fiche d'une série suivie (éteint au départ) : dès qu'un torrent accepté par le profil apporte un tome manquant, il part à qBittorrent, et Telegram dit « 📥 One Piece — T113 téléchargé tout seul ». Jamais de remplacement d'un tome déjà là, jamais d'anglais, jamais un torrent sans source, au plus 40 torrents par jour pour toute la bibliothèque. L'activer lance une vérification tout de suite. « 🔎 Chercher maintenant » en tient compte aussi.
- **Téléchargements bloqués** : un torrent qui n'a fait aucun progrès depuis 24 heures (aucune source, fichiers disparus…) est déclaré **⛔ raté**, retiré de qBittorrent (seulement ceux de la catégorie mouflanga, avec leurs fichiers incomplets), et n'est plus jamais proposé. Pour une série surveillée, une autre version est cherchée aussitôt (et part toute seule en mode 🤖). Un seul message Telegram. Les intégrales de scantrad bloquées à 0 % depuis 10 à 17 jours (Crows, The Breaker, Defense Devil…) sont nettoyées ainsi. Un torrent supprimé à la main dans qBittorrent est noté raté sans nouvelle recherche. En pause ou en file d'attente : on attend.
- **Un téléchargement en cours ne bloque que ses propres tomes** : avant, un seul torrent pas fini (ou bloqué) empêchait toute proposition pour la série, et le bouton 🤖 refusait de la compléter. Seul un torrent dont le nom ne dit pas les tomes (intégrale « 10 tomes ») bloque encore toute la série, jusqu'à ce qu'il soit fini ou raté.
- **Jamais deux fois le même torrent** : un torrent déjà envoyé (fini, en cours, raté ou supprimé) n'est plus proposé ni repris (Omniscient Reader et One Piece T107 étaient partis deux fois). L'historique des torrents garde 1 000 lignes au lieu de 200.
- **📡 Nouveautés toutes les 15 minutes** : MouFlanga lit le flux des derniers torrents de tous les trackers en une seule demande à Prowlarr (comme le flux RSS de Sonarr). Une série surveillée qui y apparaît est vérifiée tout de suite (au plus une fois par heure) : un nouveau tome est vu dans le quart d'heure au lieu du lendemain à 7 h. La recherche complète de chaque série reste faite une fois par jour.

## 🗜️ Pages et listes compressées (26 octobre 2026)
- Les pages, listes et réponses de l'appli sont compressées (gzip) quand le navigateur l'accepte : bien moins de données au téléphone par le VPN. Jamais les images des tomes, les archives ni les fichiers envoyés tels quels. Fichier `compression.py`, identique dans les quatre applis.

## 🎯 Lecteur : chapitres d'un tome, et vérification des pages des chapitres (26 octobre 2026)
- **Navigation par chapitres dans un tome complet** (pour tous les comptes) : « ⏮ Chapitre précédent » et « Chapitre suivant ⏭ » sautent au début du chapitre précédent ou suivant à l'intérieur du tome (puis au tome voisin une fois au bout). Nouveau bouton **☰** : la liste des chapitres du tome, pour aller directement à l'un d'eux. Le chapitre en cours est écrit en haut (sur grand écran) et annoncé à chaque saut.
- **🎯 Vérifier les pages au lecteur** (bouton sur la fiche d'un tome, administrateur) : le lecteur s'ouvre sur chaque chapitre l'un après l'autre. « ✅ C'est la bonne page » passe au suivant ; « − 1 page / + 1 page » puis « 📍 Le chapitre commence ici » corrige. Chaque appui est enregistré tout de suite (« saisi, pas encore validé ») : plus rien à enregistrer par sécurité, rien de perdu si tu t'arrêtes. Deux corrections de suite du même écart : l'appli propose de décaler pareil les chapitres restants. À la fin : « ✅ Valider le tome » et « Tome suivant ▶ ». Ta position de lecture n'est pas touchée pendant la vérification.
- **L'appli apprend de tes vérifications** : quand au moins 5 chapitres vérifiés d'une série montrent le même écart (le chapitre commence 1 ou 2 pages avant la page trouvée, par exemple), cet écart est appliqué aux autres tomes de la série lus automatiquement, et aux lectures suivantes. Jamais à un tome saisi ou validé à la main.
- Sur téléphone, « ← Retour » devient « ← » pour que tous les boutons du haut tiennent dans l'écran.
- **↺ Revoir repasse vraiment tous les chapitres**, un par un, même ceux déjà vérifiés (avant : après le premier « ✅ C'est la bonne page », il sautait directement à la fin). Un chapitre revu sans changement n'écrit rien : un tome validé reste validé. Une vraie correction le remet « à valider ».
- **Les boutons disent quelle page ils enregistrent** : sur la page proposée, « 📍 Le chapitre commence ici » et « ✅ C'est la bonne page » ; dès que tu feuillettes ailleurs, ils deviennent « 📍 Il commence page 11 » (la page affichée) et « ✅ Garder la page 8 » (la page proposée, même si tu n'es plus dessus). « Page proposée : 8 » se touche pour y revenir. Un tome déjà validé l'affiche à la fin au lieu de proposer de le valider.

## 📑 Chapitres des tomes : refonte de la lecture des sommaires (26 octobre 2026)
**Reconnaissance**
- **Tomes sans sommaire** : chaque chapitre est maintenant retrouvé sur sa **page d'ouverture**, qui annonce son numéro (« CHAPITRE 36 », « #36 », « 88e punch », « 0333 »). Toutes les images sont lues vite (0,4 s chacune), puis le lecteur moderne relit seulement les endroits où un chapitre manque (au plus 80 pages par tome). Les mentions de fin (« chapitre 36 fin »), les pages de sommaire (plusieurs numéros) et les longueurs de chapitre aberrantes sont écartées. Exemples : Gantz Perfect 16 (17 chapitres, aucun avant), Nisekoi 5, Worst 4.
- **Sommaire « 88º punch » / « Part de monstre … 7 »** (numéro devant le mot, sur sa propre ligne) : reconnu (One-Punch Man).
- **Sommaire imprimé faux ou pages estimées** : quand les chapitres trouvés ont des longueurs incohérentes ou des pages estimées, l'appli vérifie sur les pages d'ouverture elles-mêmes, qui font foi. One-Punch Man 18 annonce « Limiteurs … 25 », le chapitre commence page 52 : il est maintenant placé au bon endroit. Un chapitre confirmé ainsi n'est plus marqué « estimé ».
- **Éditions spéciales** (Perfect, deluxe, intégrale… reconnues par l'appli) : la répartition des chapitres trouvée sur Internet est celle de l'édition standard ; elle n'est plus utilisée. Seuls comptent les numéros imprimés dans le tome.

**Rapidité**
- Pendant la lecture d'un tome, une même image lue avec les mêmes réglages n'est plus jamais relue (numéros de page, second lecteur de texte…).
- La place des chapitres n'est cherchée qu'une fois, sur la meilleure lecture (avant : une fois par lecteur de texte), et le numéro imprimé en bas des pages est lu avant de chercher le titre sur des pages entières.
- Une lecture complète et sûre n'est plus jamais relue. Avant, chaque nouvelle version du lecteur relisait tous les tomes (3 à 4 lectures par tome depuis le 7 octobre).
- Les tomes dont les chapitres viennent des pages d'équipe étaient relus à chaque ouverture de leur fiche (Defense Devil : jusqu'à 12 fois) : corrigé.
- Les lectures périmées et incomplètes sont relues en fond, série par série, quand l'appli est libre, sans rien demander à Internet.

**Sûreté**
- Le fichier d'infos d'une série ne peut plus être écrit par deux tâches en même temps (lecture en fond, validation à la main, assemblage) : la seconde effaçait parfois la première.
- Les tomes validés ou saisis à la main ne sont jamais relus ni modifiés.
- Nouveau banc d'essai `outils/banc_sommaires.py` (tomes validés à la main comme référence, données dans `data/banc-sommaires/`).

**Résultat sur les 125 tomes validés à la main (1 153 chapitres)**
- Chapitres placés à la page exacte : **558** au lieu de 324 ; à une page près : **666** au lieu de 403.
- Chapitres trouvés : **1 036** au lieu de 906 ; tomes avec des chapitres : **118** au lieu de 95. Aucun tome moins bien lu qu'avant.
- Une première lecture prend environ 30 % de temps en plus, mais elle n'est plus jamais refaite à chaque nouvelle version.

## 🎯 Séries suivies : plus de torrents d'une autre série (24 octobre 2026)
Une série suivie comme « Air Gear Unlimited » avait « Air Gear » parmi ses noms de recherche, et recevait donc des propositions d'Air Gear (intégrale, T24, T26, T36…) alors que ces tomes sont déjà dans la collection, dans leur propre série. Un nom de recherche qui est exactement celui d'une autre série de la collection n'est plus utilisé, et un torrent qui porte le nom d'une autre série est écarté. Les propositions de ce genre déjà gardées sont passées en « ignoré ».

## ⇆ Lecteur : doubles pages « glissées » (23 octobre 2026)
- Nouveau réglage du bouton ⇆ / ◫ / ▭ (par défaut sur un appareil neuf) : la double page prend **toute la hauteur** de l'écran et déborde sur les côtés. Un doigt la fait glisser (défilement natif, avec élan) pour voir tous les détails. La page ne se tourne que si la double page est déjà au bord et qu'on glisse encore dans ce sens.
- Appui sur un bord de l'écran ou touche flèche : va d'abord au bout de la double page, puis tourne la page. En revenant en arrière, on arrive du côté de la fin.
- Les pages simples, le zoom (deux doigts, deux appuis) et les autres réglages (◫ découpées, ▭ entières) ne changent pas. En paysage, la double page reste entière.

## ⬆️ Le scan (scantrad) est remplacé par l'officiel quand il est disponible (23 octobre 2026)
- **Règle** (`suivi.tomes_ameliorables`) : un tome noté « Scantrad » ou « Scan… » (source par tome) est proposé en remplacement quand un torrent d'ebook **officiel** l'apporte (Digital, numérique, Neo Rip Club, « eBook » sauf ebdz, dont les « eBook » sont des scans traduits). S'y ajoute l'ancienne règle des profils (provenance moins bien notée que le torrent et sous le score d'arrêt). Valable pour les propositions de la surveillance (Telegram, fiche de la série) et pour le bouton 🤖.
- **Bouton 🤖** : propose aussi ces remplacements (⬆️), sans jamais remplacer un tome qui n'en a pas besoin : un torrent n'est retenu en remplacement que si tous les tomes déjà là qu'il apporte sont à remplacer. Les ⬆️ remplacent (anciens tomes à la corbeille), les 🆕 ajoutent seulement les manquants.
- Cas d'usage : Gachiakuta, tomes 1 à 9 en scantrad d'ebdz remplacés par les ebooks de Neo Rip Club.

## 🏷 Source par tome (Scantrad, Scan, Digital…) (23 octobre 2026)
Une série peut mélanger les sources (Gashiakuta : tomes 1 à 10 en scantrad d'EBDZ, 11 à 13 officiels). La source peut maintenant se noter **par tome** :
- Menu ⋯ → 🏷 Corriger la source → « 🔢 Seulement certains tomes… » : on tape « 1-10 » (ou « 1,3,5 », « tous »), puis on choisit la source. Dans la fenêtre ⓘ d'un tome, un bouton « 🏷 Source du tome » règle ce seul tome, et la source du tome s'y affiche.
- Sous le nom de l'édition, un résumé : « 📚 T1–T10 Scantrad · T11–T13 Digital ».
- **Dès que tous les tomes ont une source**, celle de la série suit toute seule : identique partout → c'est la source de la série (ex. « Digital ») ; sinon « Mixte » (nouvelle pastille violette). Tant qu'il en manque, la source de la série ne bouge pas.
- Enregistré dans la fiche de la série (`sources_tomes`) ; `POST /api/tome/source` ({series, tomes, source}, source vide = effacer). Tests : `tests/test_sources_tomes.py`.

## 📗 Notification courte pour un nouveau tome (23 octobre 2026)
Quand un torrent ajoute des tomes à une série qui existait déjà, Telegram n'envoie plus le compte rendu complet : une seule ligne, par exemple « 📗 One Piece : tome 113 ajouté » ou « 📗 Gantz : tomes 4–6 ajoutés ». Le compte rendu complet (édition, parution, auteurs, générique, résumé…) est gardé pour l'arrivée d'une série neuve, la première fois. Les tomes arrivés sont ceux dont la provenance est ce torrent ; si on ne peut pas le savoir, le compte rendu complet est envoyé comme avant.

## ⬇️ Propositions de torrents : le bouton télécharge directement (23 octobre 2026)
Sur la fiche d'une série, le bouton ⬇️ d'une proposition renvoyait vers la page Télécharger. Il envoie maintenant le torrent à qBittorrent tout de suite, sans changer de page : l'appli retrouve le torrent chez Prowlarr par son nom (le lien de Prowlarr, qui contient sa clé, n'est jamais gardé ni envoyé au navigateur), le lance, et marque la proposition « téléchargée ». Une proposition 🆕 n'ajoute que les tomes manquants ; une proposition ⬆️ ou 🔁 (meilleure version, même équipe) remplace les tomes concernés, qui vont à la corbeille. Un torrent marqué en anglais n'est jamais envoyé. Si Prowlarr ne le propose plus ou si qBittorrent ne répond pas, un message l'explique et la proposition reste en attente.

## 📏 Règles : « Modifier » descend tout seul sur le formulaire (23 octobre 2026)
Sur la page des règles, le bouton ✏️ Modifier d'un profil ou d'un format affichait le formulaire tout en bas, sans rien montrer à l'écran. La page descend maintenant toute seule sur le formulaire (ancre et défilement doux) et place le curseur dans le nom.

## 🇫🇷 Langue : l'anglais refusé à tout prix, profil « Manga · Français » (23 octobre 2026)
Analyse de 347 noms de torrents déjà téléchargés et de 266 résultats réels de Prowlarr : 82 % portent une marque française (FR, FRENCH), environ 15 % n'en portent aucune (équipes françaises comme PapriKa, IpMan, NOTAG, ou noms avec « Tome » / « Intégrale »), et l'anglais est toujours écrit explicitement (« [CBR-CBZ ENG] », « [PDF] [EN] »).
- **Refus absolu de l'anglais, avec ou sans profil** (`regles.est_anglais`) : ENG, ENGLISH, ou [EN] / (EN) entre crochets ou parenthèses. « One Piece **En** Couleurs » reste accepté. Un résultat refusé n'est jamais proposé, ni par la surveillance, ni par le bouton 🤖 ; il apparaît dans « Montrer les refusés » avec la raison.
- **Profil général « Manga · Français »** (actif, toutes les séries sans profil propre) : +100 si marqué français (FR, FRENCH, VF, MULTI), +60 pour une équipe française connue (PapriKa, TONER, PRiNTER, Chromatique, ebdz, Dogbanov, NoFace696, Scantrads, IpMan, Corridor, NOTAG), +30 pour le vocabulaire français (Tome, Intégrale, Chapitre), −1000 pour VO / VOSTFR / raw ; score minimum 30 et 1 source minimum. Un nom sans aucun indice (« Blazer Drive - 01-09 ») est refusé, faute de pouvoir savoir. Les formats et les points se modifient dans /regles.
- Un résultat **sans marque FR** est maintenant accepté par la surveillance et le bouton 🤖 quand un profil s'applique et ne l'a pas refusé (avant : marque FR obligatoire, ce qui écartait les sorties PapriKa sans marque).
- Tests : `tests/test_langue.py`.

## ✅ Recherche et test des règles : « déjà dans ta bibliothèque » / « apporte T… » (23 octobre 2026)
Quand la recherche vise une série de la bibliothèque, chaque résultat (page Télécharger → Torrents et onglet 🧪 Tester) est comparé aux tomes qu'on possède : ✅ « Déjà dans ta bibliothèque (T1–T100) » (grisé) ou 🆕 « Apporte T113 » (en vert), avec le nom de la série comparée en tête. Le nom d'un pack écrit « Tome.[1 à 100] » ou « (T1-T20) » est maintenant lu comme une plage de tomes (cela corrige aussi les propositions de la surveillance). Sur One Piece (112 tomes) : 181 résultats sur 256 sont signalés « déjà là » et 4 apportent du neuf (T113, T114). Le test continue de montrer tout ce que Prowlarr trouve ; seules les propositions et le bouton 🤖 filtrent vraiment.

## 🤖 Profils d'équipe automatiques, série visée sans confusion, bouton de téléchargement automatique, propositions plus justes (23 octobre 2026)
- **Plus de confusion entre séries** : un profil ne s'applique plus parce que le nom de sa série est « contenu » dans la recherche. La série visée est le plus long nom connu (bibliothèque, séries suivies, profils) trouvé dans le texte : « Gantz : Osaka » n'est plus touchée par le profil de « Gantz », « Air Gear intégrale » n'est plus touchée par le profil de « Air Gear Unlimited ».
- **Profils d'équipe tenus à jour tout seuls** (`regles.synchroniser_equipes`, au démarrage puis toutes les 6 heures, ou à la main avec 🔄 sur la page Règles) : l'équipe de chaque série est lue dans la provenance des tomes ; une équipe fournissant au moins deux séries reçoit un format « Équipe X » (0 point par défaut) et un profil « Manga · X » (+1000, 1 source minimum). Ces profils sont marqués automatiques ; en modifier un le rend manuel et plus jamais touché. Les noms d'auteur (avec espace) et les noms trop courts sont ignorés ; les séries déjà citées dans un profil fait à la main restent à lui.
- **Bouton 🤖** (Télécharger → Torrents) : pour une série, montre d'abord ce qui serait téléchargé (profil utilisé, torrents choisis, tomes apportés, tomes que rien ne couvre), puis envoie à qBittorrent après confirmation, en « ajouter seulement les manquants » (jamais de remplacement). Choix : français, avec des sources, meilleur score du profil d'abord, puis le plus de tomes manquants, sans jamais prendre un tome deux fois.
- **Propositions de la surveillance (Telegram et fiche des séries suivies)** : un tome déjà là n'est proposé que si le nouveau torrent vaut plus de points, d'après le profil, que le torrent d'où il vient, et que celui-ci n'atteint pas le score d'arrêt du profil. Une provenance inconnue n'est jamais proposée comme amélioration. Les propositions devenues inutiles (tomes arrivés entre-temps) passent en « ignoré » à la vérification suivante. Telegram indique les tomes concernés (« manque T4–T5 », « meilleure qualité T1–T2 »). Sans profil, l'ancienne règle Scan → Digital reste.
- Tests : `tests/test_regles_equipes.py`, `tests/test_suivi_profils.py`.

## 🧲 Règles de recherche « comme Sonarr » : formats à conditions, profils à points, tri corrigé (23 octobre 2026)
- **Tri corrigé** : les torrents **sans aucune source** passent en dernier (avant, un « FR + Intégrale » à 0 source passait devant un torrent à 200 sources). Le nombre de sources s'affiche en orange quand il est à 0.
- **Formats personnalisés à conditions** : mot dans le titre, expression (regex), équipe, indexeur, étiquette (FR, Digital, Scan, Intégrale), taille minimale ou maximale. Chaque condition peut être **obligatoire** ou **inversée** ; sans condition obligatoire, une seule condition vraie suffit (règle de Sonarr). Les anciens formats « mots » sont convertis tout seuls.
- **Profils à points** : points propres à chaque profil pour chaque format, **score minimum** (en dessous, refusé), **score d'arrêt** (« assez bon » ⭐, pour le futur téléchargement automatique), **sources minimum**, taille maximale, mots obligatoires ou interdits. **Un seul profil** sert pour une série, comme dans Sonarr : celui qui la nomme, sinon le profil général.
- **Recherche lisible** : chaque résultat montre son score et ses formats reconnus ; les torrents refusés par le profil sont cachés mais comptés, avec une case « Montrer les refusés » qui affiche la raison du refus.
- **Onglet 🧪 Tester** (page Règles) : lance une vraie recherche et la juge avec le profil choisi (ou aucun) pour voir tout de suite ce qui passe, sans rien télécharger.
- **✨ Modèles de départ** : formats prêts (version française, numérique, intégrale, scan, CBZ, PDF, VOSTFR à éviter) et un profil « Manga VF numérique » **désactivé**.
- La surveillance des séries suivies profite du même tri et des mêmes refus. Elle ne télécharge toujours rien toute seule (sauf le remplacement de 1 à 3 tomes par la même équipe) : le téléchargement automatique par profil viendra dans un second temps.
- Tests : `tests/test_regles_profils.py`.

## 📏 Règles de recherche : séries choisies dans la collection (23 octobre 2026)
Dans un profil de version, les « séries concernées » ne se tapent plus : une liste de toutes les séries de la collection, avec un champ de recherche, où l'on coche celles voulues. Plus de faute de frappe ni de majuscule à surveiller, et les noms contenant une virgule fonctionnent. Les anciens noms tapés à la main qui ne sont pas dans la collection restent cochés, marqués « hors collection ».

## 👁 Amélioration : aller directement à une page (23 octobre 2026)
Dans « Avant / après », on peut maintenant taper le numéro de la page ou la choisir dans une liste déroulante, au lieu de passer les pages une par une.

## ✅ Doubles pages : les tomes assemblés restent cochés (22 octobre 2026)
La coche verte d'un tome assemblé disparaissait en quittant la page. Elle est maintenant retenue par l'appli : en revenant, les tomes déjà faits sont toujours cochés. Un tome remis à son état d'origine (depuis la corbeille) perd sa coche.

## 🩹 Doubles pages : bande blanche après une grande marge (22 octobre 2026)
Quand la marge blanche du bord était retirée, son dégradé clair restait devant le dessin et faisait une fine bande blanche au milieu (Air Gear tome 6, paire 142-143). Ce dégradé est maintenant retiré aussi.

## 🎯 Doubles pages : nouvelle méthode de recalage, bien plus fiable (22 octobre 2026)
Le décalage en hauteur était mal trouvé (une paire sur trois à peine). Nouvelle méthode : les traits des 100 colonnes qui touchent la jointure sont prolongés en ligne droite jusqu'à elle, et la page de droite est décalée jusqu'à ce que les points d'arrivée des deux côtés se superposent le mieux, en tenant compte des pixels que le scan a mangés au milieu (les traits en biais ne s'alignent plus par hasard). Essai sur 51 vraies doubles pages numériques coupées et décalées exprès : bon à 3 pixels près dans 8 cas sur 10 quand la méthode est sûre d'elle, contre 3 sur 10 avant ; sur tes 163 paires d'Air Gear, 136 reçoivent un décalage (jusqu'à 45 pixels) et les planches avant/après montrent des traits qui se suivent. Quand rien ne se superpose nettement, la page n'est pas bougée.

## 🧵 Assemblage des doubles pages : raccord automatique bien meilleur (22 octobre 2026)
Réglé en examinant les 163 paires que tu avais assemblées dans Air Gear (tomes 1, 3 à 8), retrouvées en comparant chaque tome à sa copie d'origine.
- **Bords des scans** : l'appli enlève maintenant l'ombre ou le halo de la reliure (jusqu'à 24 colonnes), les raies fines (blanche dans une zone noire, noire dans une zone blanche, même sur 2 colonnes) et les grandes marges blanches vides. Les « petites lignes noires verticales » viennent de là.
- **Décalage en hauteur** : estimé sur les contours qui traversent la jointure (jusqu'à 40 pixels), avec un seuil moins prudent : sur Air Gear, plus de la moitié des paires sont décalées de 4 à 40 pixels. La bande libérée par le décalage prolonge le bord de la page au lieu de rester blanche.
- **Retouche à la main si besoin** : chaque paire de la prévisualisation a ▲ ▼ (3 pixels par appui) ; le réglage est envoyé à l'assemblage.
- **Limite connue** : quand le scan a perdu quelques pixels au milieu et que le dessin y est en biais, aucun décalage ne raccorde tous les traits à la fois ; l'appli choisit le meilleur compromis.

## 🔗 Chapitres et sommaire suivent les pages assemblées ou découpées (22 octobre 2026)
Quand on assemble deux pages simples (ou qu'on découpe une double), la première page de chaque chapitre lu et la page du sommaire enregistrés sur le tome sont recalées sur la nouvelle numérotation : plus besoin de refaire les liens un par un. Les signets du fichier (ComicInfo) et la position de lecture étaient déjà recalés. Les 17 tomes de 07-ghost, assemblés avant ce correctif, ont été recalés après coup en comparant chaque tome à sa copie d'origine de la corbeille (`optimiser.carte_assemblage`).

## 🪡 Doubles pages assemblées sans raie blanche (22 octobre 2026)
Quand on assemble deux pages simples, l'appli enlève maintenant les colonnes de bord du scan (liseré blanc ou noir, même en dégradé) qui tranchent sur le dessin voisin et touchent la jointure, jamais plus de 4 % de la largeur et jamais du dessin, puis les grandes marges blanches vides que le scan a laissées au milieu (colonne blanche entre deux moitiés de dessin, 8 % de la largeur au plus ; une poussière ne l'arrête pas), puis recale la page d'en face en hauteur (jusqu'à 40 pixels) en comparant les contours des traits de part et d'autre de la jointure ; sans décalage net, rien n'est bougé. La raie de largeur variable vue sur Air Gear disparaît ; les doubles déjà assemblées ne sont pas retouchées (couper puis assembler de nouveau). **La prévisualisation montre maintenant la vraie double page corrigée**, calculée par le serveur (environ 0,3 s par paire), telle qu'elle sera écrite dans le tome.

## 🔗 Assembler deux pages simples en une vraie double page (22 octobre 2026)
**Mise à jour du soir.** Les vignettes d'un tome s'ouvrent juste sous ce tome (la suite des tomes reste en dessous) ; la planche suit le sens de lecture (manga : de droite à gauche) et la paire s'assemble aussitôt à l'écran ; une fois un tome validé, le suivant s'ouvre tout seul (même chose pour la découpe des doubles pages), avec ✅ sur les tomes faits. Le pense-bête « Où j'en suis » a une case de plus : « Pages simples et doubles ».

L'inverse de la découpe : ℹ️ → 🪶 Alléger → « Deux pages simples en une double page ». Choisis un tome, touche la **première** page de chaque paire (elle est collée à la suivante), puis « Assembler ». Le sens choisi (manga ou occidental) décide de la page qui va à droite ; si les deux pages n'ont pas la même hauteur, la plus petite est agrandie. L'ancien fichier part à la corbeille (30 jours), la position de lecture et les signets suivent, les fichiers partagés par qBittorrent ne sont pas touchés (version à part). Couper puis assembler redonne la page d'origine.

## 🧲 Propositions de torrents : lien vers la page du tracker et lecture automatique de sa présentation et de son NFO (22 octobre 2026)
**Ce qui change pour toi.**
- **Chaque proposition de torrent affiche le lien de sa page sur le tracker** (« 🔗 c411.org »), qui s'ouvre dans un nouvel onglet, avec un bouton **📄 Lire la page**. Avant, seul ⬇️ était proposé et menait à la page Télécharger. Le même 🔗 + 📄 est dans les résultats de recherche de Télécharger, et la liste des téléchargements garde le lien de la page du torrent.
- **Lecture automatique de la page** : les trackers privés cachent leurs pages derrière une connexion, mais C411, TR4KER, The Old School et ABN ont une API prévue pour leurs membres, qui s'ouvre avec la clé que Prowlarr a déjà. MouFlanga lit ainsi la **présentation** et le **NFO** de chaque nouvelle proposition (cinq au plus après chaque recherche, au rythme que chaque tracker demande) et affiche sur la ligne l'éditeur, le nombre de pages, la résolution, la qualité et l'ISBN. Le volet 📄 montre le résumé, les infos, le NFO et la liste des fichiers.
- **La fiche de la série suivie reçoit ce qui lui manque** : synopsis, auteur, éditeur, genre, jamais en remplacement, et seulement si le torrent est bien celui de la série (« One Piece FullColor », « One Piece Party » ou « No Guns Life » sous « Crows » sont refusés, avec un message). Un synopsis venu du tracker est signalé (« Source : présentation du torrent sur C411 ») et ne passe qu'après un résumé écrit à la main, un résumé officiel en français ou celui d'un NFO.
- **Les séries suivies encore vides sont identifiées comme les autres** (statut, synopsis, fiche, noms français) : avant, elles n'avaient aucune recherche, d'où « Aucun synopsis trouvé sur Internet » sur WIND BREAKER et des torrents français (« Coq de Baston » pour Rooster Fighter) non reconnus. Leur fiche AniList est celle choisie à l'ajout.
- Pas d'accès prévu (HD-Forever…) ou tracker en panne : le message dit pourquoi ; une panne est réessayée plus tard, jamais notée comme « page vide ».
- **Sécurité** : les liens de téléchargement de Prowlarr (ils contiennent sa clé API) ne vont plus au navigateur et ne sont plus gardés dans `data/suivies.json` ; seules les pages d'un tracker de Prowlarr sont lues, en https ; les clés des trackers restent en mémoire, ne sont ni écrites, ni journalisées, ni envoyées à la page.
- **Google Books** : la recherche d'une série suit maintenant les pages de 20 résultats que Google renvoie (elle s'arrêtait à la première) et reconnaît les tomes que Google rend sans numéro (« Air Gear » tout court) grâce à leur ISBN, connu par Wikipédia ou la BnF.
- Les NFO des archives et les pages des trackers sont lus par le même code (`presentation.py`).

**Côté code.** `presentation.py` (HTML / BBCode / Markdown / texte → infos), `page_tracker.py` (API des trackers, mémoire d'une semaine dans `data/torrent-pages.json`), `lecture_pages.py` (lecture en fond, reconnaissance de la série), `ui/page-tracker.js` et `.css` ; services `c411`, `tr4ker`, `unit3d`, `abn` et `prowlarr` dans `reseau.py`. Les tests ne touchent plus aux dossiers du serveur (`data/` de l'appli : dossier jetable pendant les tests).

## 🧱 Toute la recherche sur Internet refaite à neuf : plus de données perdues, plus de scan inutile (22 octobre 2026)
**Pourquoi.** Relancer l'identification d'« Akame ga Kill ! : Zero » avait effacé ses résumés, et l'appli ne retrouvait ni les tomes ni les résumés français alors que la
page Wikipédia existait. Les causes étaient les mêmes partout : une panne (Wikipédia qui demande de patienter, Google Books à court de quota) était notée comme « rien trouvé »
pour des jours ; « Relancer » effaçait le cache avant de chercher ; douze endroits parlaient à AniList chacun à sa façon ; deux recherches qui finissaient ensemble s'écrasaient.
Tout est décrit dans `docs/identification.md`.

**Ce qui change pour toi.**
- **Une recherche n'efface plus jamais rien.** Elle complète et corrige. Une source qui ne répond pas (réseau, « patiente », quota du jour) ne change rien : l'écran de « 🔄 Identification »
  affiche 🕒 avec l'heure de la reprise, et l'appli reprend toute seule à ce moment-là (Google Books : tous les jours à 9 h, heure française).
- **Les ISBN ne se lisent plus dans les pages d'abord.** Ordre : liste des volumes de Wikipédia en français (qui donne l'ISBN français de chaque tome), puis **la BnF** (catalogue officiel des
  livres français : ISBN, éditeur, pages et très souvent le résumé de chaque tome, sans quota), puis Google Books seulement pour ce qui manque. Deux sources qui donnent le même ISBN : sûr.
  La lecture des pages d'un tome n'est plus qu'un dernier recours, seulement si toutes les sources ont répondu et ne l'ont pas, et jamais deux fois en moins de 90 jours.
- **Résumés des tomes** : Wikipédia, puis BnF, puis Google Books ; une série dont le résumé n'existe qu'en anglais prend en français celui de son tome 1. Les ISBN et résumés saisis à la main passent toujours devant.
- **Titres de chapitres en français** lus sous toutes leurs formes de numérotation sur Wikipédia (« Kill 1 », « Battle 3 », « Retrace VI », « Z=26 », « Premier épisode »…) : 98 % des lignes des 112 pages
  essayées, contre une partie seulement avant. Les pages d'une série mère (Akame ga Kill ! Zero) ou d'un nom écrit autrement (Golden Kamuy / Kamui, Samouraï / Samurai, Docteur / Dr) sont reconnues ; celles d'une autre série
  (Boruto qui recevait les 73 volumes de Naruto) sont écartées, et un mauvais rapprochement ancien est remplacé par la lecture juste.
- **Répartition en tomes** : la liste française de Wikipédia passe devant une page anglaise mal lue ou un MangaDex incomplet (une répartition qui n'a que quelques tomes sur les 22 annoncés est refaite, avec des essais espacés).
- **Écran « 🔄 Identification »** : une ligne par étape en français (statut et résumé · titres et ISBN de Wikipédia · répartition · fiche · ISBN et résumés des tomes · rangement · ISBN imprimés), avec ✅, ➖ (la source ne connaît pas la série), 🕒 (attend un service) ou ⚠️.
  Fiche d'un tome : l'ISBN indique sa source (« Wikipédia + BnF ») et les autres ISBN connus (réimpression, autre édition).
- **Journal** : nouvelle section « Sources Internet de l'identification » (chaque service : répond ? en pause jusqu'à quand ? requêtes du jour sur 1 000 pour Google Books ; séries qui attendent).
- Renommer une série **déplace** ce qu'on avait appris au lieu de l'effacer.

**Côté code.** Nouveaux modules `reseau.py` (un seul accès à Internet : rythme par service, nouvelles tentatives, pauses gardées au redémarrage, compteur de quota), `correspondance.py` (« ce titre est-il celui de la série ? »),
`wikifr.py`, `bnf.py`, `googlebooks.py`, `notices.py`, `identification.py` ; `tomes.py` n'écrit plus que par `tomes.modifier` (verrou par série). Les notes (AniList, Kitsu, MyAnimeList), les couvertures MangaDex (qui gardaient « aucune couverture » 7 jours après une panne),
les demandes, les hors-série et les génériques passent aussi par `reseau.py`. Les tests ne touchent plus aux vrais caches (un test avait vidé celui d'une vraie série). 746 tests, dont un faux Internet fait de vraies réponses (AniList, Wikipédia, BnF, Google) où
l'on coupe chaque service, un à un, puis au hasard : aucune donnée ne doit disparaître.

**Sources examinées et refusées** (anti-robot, robots.txt qui interdit Claude, pas d'API publique) : Manga-News, Bédéthèque, Livraddict, Nautiljon, Booknode, manga-sanctuary, Decitre, Babelio, Leslibraires, Placedeslibraires, Mangacollec ; Open Library est permise mais n'a presque aucun tome français.

## 🔁 Réidentification : titres français des tomes refaits et plus d'échec silencieux (22 octobre 2026)
- La réidentification d'une série refait maintenant aussi les titres et chapitres français de chaque tome (Wikipédia), et l'écran l'indique (« Wikipédia français : 10 tome(s), 60 titre(s) de chapitres »). Avant, cette recherche n'était pas dans les étapes : elle se faisait plus tard, toute seule.
- Quand Wikipédia ne répond pas (trop de requêtes d'un coup), l'appli réessaie trois fois et ne note plus « rien trouvé » : avant, un refus passager était mémorisé comme une absence et bloquait la recherche pendant un jour.

## 🧭 Akame ga Kill Zero : chapitres français, et plus de notice d'une autre série (21 octobre 2026)
- Quand une page Wikipédia française liste les volumes de plusieurs séries (« Red Eyes Sword: Akame ga Kill! », « … Zero », « Blue Eyes Sword: Hinowa ga Crush! »), l'appli ne prend plus que la section de la série concernée. Avant, la série principale prenait les volumes 1 à 10 et Zero n'avait rien : ses chapitres et titres français sont maintenant trouvés.
- Google Books : une notice dont le titre contient un mot de série dérivée en plus (« Akame ga Kill ! Zero, tome 10 » pour « Akame ga Kill ! ») est refusée. Le tome 10 de la série principale avait reçu le résumé de la préquelle.

## 📖 Résumés des tomes : la présentation générale de la série retirée partout (21 octobre 2026)
- La présentation de la série répétée au début des résumés (« Tatsumi quitte son village natal pour la Cité impériale… ») est retirée même quand une notice a une virgule, une apostrophe ou une espace de plus ou de moins qu'une autre.
- Le résumé écrit dans le fichier d'un tome est nettoyé de la même façon : la partie générale est enlevée et seule celle qui suit « >Tome 9< » est gardée. Les résumés des autres tomes servent de comparaison.
- Une même notice recopiée sur plusieurs tomes n'est gardée que sur le plus petit d'entre eux ; les autres n'affichent rien plutôt qu'un résumé faux.

## 🧹 Titres « Kill 1 », « Trick 1 » : plus de numéro en double, et retour en arrière (21 octobre 2026)
- Quand le titre commence déjà par le mot et le numéro (« Kill 1 : Les ténèbres »), la liste des chapitres d'un tome n'écrit plus « 1. » devant : « Kill 1 : Les ténèbres ». Même chose dans la zone de correction des chapitres, qui accepte aussi ces lignes sans numéro devant.
- Le bouton « Titres des chapitres » sait tout retirer : taper un tiret (-) à la place du mot enlève le mot devant les numéros, garde les vrais titres, et remet le titre de la fiche (Wikipédia français) quand il n'y en a pas. Un aperçu est montré avant d'écrire.

## 🇫🇷 Titres français des chapitres : Wikipédia français avant le sommaire scanné (21 octobre 2026)
- Un sommaire scanné qui ne donne qu'un mot et un numéro (« Kill 5 ») ne remplace plus le vrai titre français de Wikipédia (« Le coupeur de têtes »).
- Le bouton « Titres des chapitres » avec un mot choisi complète les chapitres sans vrai titre avec celui de la fiche : « Kill 5 : Le coupeur de têtes ».
- Le lecteur de sommaires part maintenant des chapitres de chaque tome d'après la page Wikipédia **française** quand elle est fiable (numéros qui montent d'un tome à l'autre, presque tous les chapitres couverts), plutôt que de la liste anglaise : Akame ga Kill tome 10 = chapitres 44 à 48 (la liste anglaise y mettait 55 à 59, ce qui faussait la lecture).

## 🏷 Titres des chapitres : le mot devant le numéro au choix (21 octobre 2026)
- Le bouton « Titres des chapitres » demande maintenant le mot à mettre devant le numéro (« Kill » pour Akame ga Kill). Tous les chapitres numérotés le reçoivent : « Kill 12 : La nuit des assassins », ou « Kill 12 » sans titre. Le vrai titre est gardé, un début déjà écrit (« Chapitre 12 », « Kill:12 ») est remplacé et non doublé, et rejouer ne change plus rien.
- Laissé vide, il reprend le nom le plus courant de la série comme avant. Un aperçu avec des exemples est toujours montré avant d'écrire.

## 🔍 Sommaires : séries neuves en premier, lectures demandées prioritaires, avancement visible (21 octobre 2026)
- Une série qui vient d'être importée (ou dont les fichiers changent) passe maintenant **devant** les séries à simplement refaire parce que la préparation s'est enrichie. Avant, Kenichi attendait derrière une soixantaine de séries.
- Ouvrir la fiche d'un tome, ou cliquer sur « 🔍 Lire le sommaire », lance la lecture **tout de suite**, sans faire la queue derrière les lectures de fond (avant, elle pouvait attendre une place sans le dire).
- La fiche du tome affiche l'avancement : « en attente d'une place », ou « N page(s) examinée(s) depuis X s » (le nombre monte tant que ça travaille), et l'état de la préparation de fond de la série (en cours, ou numéro dans la file).
- Une relecture automatique d'un sommaire ne remplace plus une lecture qui avait plus de titres ou de pages trouvées (Air Gear tome 29 avait perdu les siennes).
- Une ligne de sommaire où la page vient avant une mention posée à côté de la pastille (Air Gear tome 29 : « TRICK:267   7   KEI MACHIDA », le nom est celui du créateur du logo) est lue comme le chapitre 267, page 7, sans titre inventé. Avant, la page était estimée et la mention prise pour un titre, ce qui désactivait la recherche des pages d'ouverture « Trick N » : aucun chapitre n'avait de page de lecture.
- Le compteur de la fiche indique les pages **différentes** lues (une page relue par l'autre lecteur n'est plus comptée deux fois).
- Lecteur de sommaires allégé : une page de récit évidente n'essaie plus les lectures d'image coûteuses, et chaque lecture n'utilise qu'un fil de calcul (un tome par cœur). Résultat identique sur 45 tomes comparés à l'ancienne version.

## ⚡ Ouverture de la liste des séries : de 3 s à 0,3 s (21 octobre 2026)
- La base SQLite accélérait seulement la liste des fichiers. Mais à chaque ouverture, l'appli recalculait aussi les chapitres de chacune des 107 séries, plusieurs fois (≈ 6 000 appels pour savoir si l'édition est standard, plus une relecture complète de la bibliothèque par série pour le pense-bête). C'était ça, les plusieurs secondes.
- Les chapitres d'une série sont maintenant gardés en mémoire tant que ses fichiers, son fichier d'infos et sa fiche de tomes ne changent pas (toute modification se voit tout de suite), et ils sont préparés au démarrage : la première ouverture après un redémarrage est rapide aussi.

## ✂️ Fichiers « deux tomes en un » coupés en deux tomes (20 octobre 2026)
- Un fichier comme « Kenichi T45-46 » (deux tomes dans un seul .cbz) restait à la racine de la série sans être rangé : seuls les tomes simples comptaient (Kenichi : 45 tomes sur 61). Il est maintenant coupé en deux fichiers « Tome 45 » et « Tome 46 », puis l'original va à la corbeille 30 jours.
- Le début du second tome est trouvé d'après son premier chapitre (connu par la fiche de la série : « BATAILLE 448 »), lu avec le lecteur moderne qui déchiffre les titres posés sur un dessin. La page de titre et le sommaire du tome, s'ils existent, partent avec lui. Sur les 8 fichiers de Kenichi (T45-46 à T59-60), la coupure tombe à chaque fois sur le titre du bon chapitre.
- Si la coupure n'est pas trouvée, ou si un des deux tomes existe déjà, rien n'est coupé ni écrasé.
- La coupure se fait pendant l'import (« Organiser »), en arrière-plan.

## 📄 Le NFO du torrent est lu (20 octobre 2026)
- 📄 Nouveau bouton « Importer un NFO (fichier) » dans le menu « ⋯ » d'une série : on choisit le fichier .nfo ou .txt reçu à part, et ses titres, son synopsis et ses ISBN sont enregistrés.
- L'appli lit maintenant le NFO d'un torrent ou d'une archive : titre original et français, auteur, éditeur, synopsis et l'ISBN de chaque tome (« Tome 01 -- ISBN : 978-… »). Seuls les ISBN à la somme de contrôle juste sont gardés, et un ISBN déjà noté (à la main ou lu dans les pages) n'est jamais remplacé.
- Le synopsis français du NFO sert de résumé quand aucun résumé français n'a été trouvé sur Internet.

## 📚 Résumé en français et titre complet d'une série (20 octobre 2026)
- Le résumé Wikipédia en français est retrouvé même quand l'article s'écrit autrement que le dossier (« Ken-ichi » pour « Kenichi »). Avant, la série retombait sur un résumé en anglais.
- Un torrent dont le nom est le titre français complet d'une série déjà présente (« Kenichi Le Disciple Ultime Matsuena ») n'est plus pris pour une suite rangée à part : il va dans la série existante, où l'appli demande de remplacer ou d'ajouter les manquants. L'article Wikipédia en français confirme que le sous-titre est bien celui de la même série ; le nom de l'auteur en fin de titre est ignoré. Les vraies suites (« Kurokos Basket Extra Game ») restent rangées à part.

## 📖 Sommaires en « Dossier » et numérotés de 1 à N (20 octobre 2026)
- Le lecteur de sommaires reconnaît le mot « Dossier » (Détective Conan : « DOSSIER 1 Le décalage horaire 5 »).
- Un sommaire numéroté de 1 à N propre au tome (Dossier 1 à 10 dans un tome qui contient les chapitres 91 à 100) n'est plus écarté : il reprend les numéros de chapitres annoncés pour le tome, à condition qu'il y ait exactement autant de lignes que de chapitres.
- Les tomes sans sommaire sont relus une fois par la préparation en arrière-plan (version 6).

## 🔢 ISBN : le bon ISBN lu dans les pages remplace une copie fausse (20 octobre 2026)
- Quand l'ISBN noté pour un tome est aussi celui d'un autre tome, et que la lecture des pages de ce tome a trouvé un ISBN différent qui n'appartient à aucun autre tome, c'est ce dernier qui est utilisé (Naruto 50). Un ISBN noté qui n'est pas en double n'est jamais remplacé.

## 🏷 Titres de chapitres sur un modèle régulier (20 octobre 2026)
- 🏷 Nouveau bouton « Titres des chapitres » dans le menu « ⋯ » d'une série : l'appli repère le nom régulier des chapitres (par exemple « Trick 12 ») d'après les tomes déjà bien nommés, montre un aperçu, puis écrit après confirmation.
- Ne sont proposés que les titres vides, les titres en chiffres seuls et les titres dont le numéro ne correspond plus au chapitre. Les vrais titres ne sont jamais modifiés.
- Air Gear : 67 titres remis au modèle « Trick N » (tomes 10, 13, 14 et suivants).

## 🟢→🎨 Le vert suit le skin (20 octobre 2026)
- Les zones vertes codées en dur (« ✅ Validé le… l'appli n'y touche plus », bandeaux, boutons, onglets, lecteur, couvertures, règles…) prennent maintenant la couleur d'accent du skin.

## 🪟 Fenêtres de confirmation aux couleurs du skin (20 octobre 2026)
- Les questions (« Supprimer ? », « Garder sur ce téléphone ? »), les messages d'erreur et les saisies de texte (nom, ISBN, équipe…) n'utilisent plus les fenêtres grises du navigateur : elles prennent les couleurs du skin choisi. Dans le kit commun : `MouConfirm`, `MouAlert`, `MouPrompt` et `data-confirme` sur les formulaires.

## 🎨 Interface commune v2 et skins (20 octobre 2026)
- 🎨 **Interface commune, version 2** (identique dans les cinq applis) : les fenêtres et les bulles de message suivent les couleurs du skin choisi, les fenêtres plus hautes que l'écran défilent avec leurs boutons collés en bas, la touche « retour » du téléphone ferme la fenêtre ouverte au lieu de quitter l'appli, et le **logo de l'en-tête et l'icône de l'onglet changent de couleur avec le skin**.

## 🔎 Deux lecteurs de texte pour les sommaires et les ISBN (18 octobre 2026)
- Les sommaires sont lus par **deux lecteurs de texte** : tesseract (réglé sur la bibliothèque) et **RapidOCR** (IA de lecture moderne, tourne sur le processeur, aucun envoi sur Internet). L'appli garde le meilleur résultat ; à égalité, celui de tesseract ; si tesseract a déjà tout trouvé et sûr, le second n'est pas lancé. Essai sur 85 tomes difficiles : 24 passent de « rien » à des chapitres, 46 identiques, aucun recul.
- Les ISBN sont lus par tesseract puis, s'il ne trouve rien, par le lecteur moderne.
- Un **ISBN lu dans les pages et partagé par deux tomes de la série** est mis en doute : les deux sont relus (Naruto 49/50, Detective Conan 66/67). Un ISBN noté à la main n'est jamais mis en doute.
- Les tomes lus à la main, saisis ou validés restent intouchables. Lecteur de sommaires en version 8 et préparation en version 5 : les tomes restés sans chapitres sont relus une fois, en fond.
- Les sommaires lus par plusieurs tomes en même temps (un par cœur du serveur, un cœur gardé libre).

## 👁 Connexion et pense-bête (17 octobre 2026)
- Page de connexion : case « Afficher le mot de passe » pour voir ce qu'on tape (les quatre applis).
- Le ✅ « tout est fait » du pense-bête n'apparaît plus sur les cartes des lecteurs : le pense-bête ne concerne que l'administrateur.

## ⚡ Préparation plus rapide (16 octobre 2026)
- La lecture des sommaires en arrière-plan lit **plusieurs tomes en même temps** : un par cœur du serveur, en gardant un cœur libre pour que l'appli reste fluide (3 tomes à la fois avec 4 cœurs, environ 3 fois plus rapide). Le nombre suit tout seul les cœurs donnés au conteneur : en ajouter accélère encore.
- Les tomes d'une même série lus en même temps enregistrent leurs chapitres chacun leur tour (aucun ne peut effacer celui d'à côté).

## 🧹 Pages parasites et 🎵 choix du générique (15 octobre 2026)
- 🧹 **Pages parasites** (menu ⋯ de la série) : les pages qui reviennent à l'identique dans plusieurs chapitres (crédits de l'équipe de scan, « on recrute », pubs pour leur site) sont regroupées et montrées en vignettes. On coche les groupes à jeter, ils sont retirés de tous les tomes (ancien fichier à la corbeille 30 jours, fichier partagé par qBittorrent jamais modifié sur place). Les signets des chapitres posés sur une page retirée passent à la page suivante ; position de lecture et chapitres lus suivent.
- Les pages refusées sont retenues avec la série : les tomes qui arrivent ensuite en sont nettoyés tout seuls (toutes les 6 heures).
- 🔢 Avant le retrait, la place des pages d'équipe donne les **débuts de chapitres** des tomes sans sommaire connu : une suite de pages d'équipe sépare deux chapitres ; les trous réguliers (chapitres sans crédits) sont comblés d'après la longueur habituelle. Les numéros viennent de la liste du tome (seulement si le compte est exact) ou de la suite du tome précédent ; sinon rien n'est inscrit. Un sommaire imprimé lu plus tard reste prioritaire.
- 🗑 dans le lecteur (administrateur, barre du bas) : retirer la page affichée, pour une page parasite unique.
- 🎵 **Changer le générique** (menu ⋯, séries dont l'anime n'est pas dans Emby) : tous les openings et endings de l'anime (AnimeThemes), à écouter avant d'en choisir un ; ou « 🔇 Aucun générique ». Le choix est gardé : la recherche automatique n'y touche plus.
- 🔊 Les génériques des mangas sont mis **au même volume que ceux de MouFlopening** (même méthode et même niveau réglé là-bas) ; bouton dans ⚙️ Réglages pour remettre au niveau ceux déjà posés.
- Sommaires : « PRÉCÉPTEÉ » mal lu, « CHAPITRE SPÉCIAL » en fin de liste, « CINQUANTE -SIXIÈME » (Gintama) ; pilules à fond tramé lues après effacement de la trame (Air Gear).
- 🔒 **Audit de sécurité** : chaque adresse de l'appli est essayée par un test avec un compte lecteur (seule la liste « lecture » passe, les 126 autres sont refusées par le serveur) et sans connexion (tout est refusé sauf la page de connexion). Corrigé au passage : la corbeille et les dossiers cachés ne se lisent plus par le lecteur de pages ; « l'appli est occupée ? » n'accepte plus un faux en-tête se faisant passer pour le serveur ; les notifications n'acceptent que les vrais services (Google, Mozilla, Apple, Microsoft), jamais une adresse du réseau local ; un lecteur ne reçoit plus les adresses internes des autres applis ni le chemin du NAS ; identifiants « _admin » et commençant par « . » ou « _ » refusés ; une erreur envoyée par le navigateur ne peut plus fabriquer de fausses lignes dans le Journal.
- ✅ **Enregistrer n'est plus valider** : 💾 Enregistrer garde ta saisie des chapitres (« ✏️ Enregistré, pas encore validé ») pour y revenir plus tard ; le bouton **✅ Valider le tome** verrouille le tome quand la liste et les pages sont complètes. Un tome validé n'est plus jamais relu ni modifié automatiquement (avant, une liste validée dont les titres ressemblaient à ceux de Wikipédia était relue une fois et ses pages pouvaient être remplacées). Une saisie en cours n'est pas relue non plus. Modifier un tome validé le repasse en « pas encore validé ». Le pense-bête ne compte que les tomes validés.
- Lecteur de sommaires en version 7 : « 🚀 Préparer toute la bibliothèque » relit aussi les tomes restés sans chapitres le 15 octobre (bilan de l'apprentissage : 446 tomes sur 853 lus correctement, contre 385 au premier passage).

## 🧠 Sommaires : apprentissage sur toute la bibliothèque (15 octobre 2026)
Balayage des tomes jamais lus, un par un ; chaque forme de sommaire mal lue est apprise par le lecteur :
- « La 39e nuit Titre ---- 21 » (numéro avant le mot), « p077 02 Titre » (page d'abord), « 01 TITRE 001 » (ni mot ni points), « PREMIER PRÉCEPTE : … 5 » (ordinaux en lettres), « 2e Quart-temps : … 063 » (mot propre à la série, appris sur la page), « Épisode 1 / titre / 005 » sur trois lignes, « (Trick:43 24) ».
- « Chapitre 131 » avec la page dans un bandeau noir dessous ; blocs « CHAPITRE 128 » + titre sur deux lignes + « …… 005 » ; « 16e punch » au-dessus du titre, texte blanc sur fond sombre ; grands numéros de page en couleur sur une illustration ; double page scannée d'un seul tenant (chaque moitié relue).
- Décor lu après la page (« 113 L », « 001 ain »), « T3 » pour 73, « OS » pour 05 ; lignes sautées comblées entre deux chapitres reconnus ; pages aberrantes (« 419 » pour 119) estimées d'après les voisines.
- Toutes les lectures d'une page sont comparées : la plus complète gagne (une lecture partielle ne passe plus devant).
- Faux sommaires écartés : page de crédits lue « 1, 2, 7 », phrases d'une page de présentation (chapitres d'une ou deux pages).
- Tomes assemblés par une équipe sans sommaire : les chapitres viennent du nom des images (« c0047.00-p001.jpg »), qui font foi pour leur place.
- Sommaires « en cases » (numéro et page en blanc dans des cases noires, Bakuman), rangées encadrées lues bande par bande (Air Gear), doubles pages scannées d'un seul tenant (deux pages par image : image cherchée d'après la moitié de la page).
- Chiffres départagés par la longueur habituelle des chapitres ; chapitre illisible entre deux chapitres lus ajouté (page estimée) ; ordinaux en lettres mal lus (« QUATRE-NINGT ») rapprochés du mot connu.

## 📖 Sommaire : pages relevées même quand la liste d'Internet n'a que des titres (15 octobre 2026)
- Une liste de chapitres venue d'Internet avec titres mais sans pages ne lançait pas la lecture du sommaire imprimé : pas de numéros de page. La lecture se lance maintenant aussi dans ce cas (en arrière-plan, un tome à la fois) : les titres restent, les pages viennent du sommaire.

## 📖 Sommaire : une liste de numéros seuls ne bloque plus la lecture (15 octobre 2026)
- Air Gear : la liste de chapitres venue d'Internet (« 3. 3 », « 4. 0 »… sans titres) empêchait de lire le sommaire imprimé du tome, qui donne « Trick 33 … 7 ». La lecture se lance maintenant quand la liste n'a presque pas de titres. Tome 5 : 9 chapitres lus (33 à 41), au lieu d'une liste fausse.

## 📝 Compteur des résumés : ceux écrits dans le fichier comptent (15 octobre 2026)
- Le compteur de la série (« 2/37 résumés » pour Air Gear) ignorait les résumés écrits dans le fichier de chaque tome, alors que la fiche du tome les affiche. Ils sont maintenant comptés (37/37 pour Air Gear).

## 📖 Sommaire : lignes « Chapitre N - Titre ..... 7 » mal lues rattrapées (15 octobre 2026)
- Un sommaire dont quelques lignes sont mal lues par l'OCR (« ChapitreMSllaccostage PP 7 43 », un numéro de page qui recule) était rejeté en entier : le tome restait sans chapitres (20th Century Boys, tome 4). Une ligne « Chapitre » vaut maintenant un chapitre, numérotés à la suite ; une page illisible est estimée d'après l'écart habituel entre chapitres.

## 📖 Sommaire : « CHAPITRE N : » puis titre et « P. 31 » (15 octobre 2026)
- Les sommaires où chaque chapitre est écrit sur deux lignes (en-tête décoratif « CHAPITRE 8 : », puis le titre et « P. 7 » au bout, comme Eyeshield 21) n'étaient lus qu'à moitié (2 chapitres sur 9). Les numéros viennent maintenant de la liste des chapitres du tome (Wikipédia), rangés dans l'ordre, et chaque numéro de page est relu seul de plusieurs façons (la suite doit croître) ; le titre cherché dans les pages voisines corrige ensuite les chiffres douteux.
- Les tomes déjà lus par l'ancienne version sont relus.

## 🎨 Apparence : les couleurs changées s'appliquent tout de suite (15 octobre 2026)
- La feuille de style de l'apparence (`/skin.css`) porte maintenant une empreinte de son contenu dans son adresse : une ancienne copie gardée par un relais ou le navigateur n'est plus resservie, les couleurs choisies (ou remises d'origine) apparaissent immédiatement.
- Réponse envoyée avec `private, no-store`.

## 🔇 Les tests n'envoient plus de vrais messages (14 octobre 2026)
- Lancer la suite de tests (`python -m unittest`) envoyait de vrais messages Telegram (« 🪶 MouFlanga : allègement terminé pour « Serie » … ») et pouvait notifier les téléphones : les tests tournent avec les vrais réglages du serveur. `notifier` n'envoie plus rien quand il est lancé par unittest ou pytest ; les tests qui simulent l'envoi continuent de marcher.

## ✏️ Provenance : saisie à la main corrigée et valable pour toute la série (14 octobre 2026)
- **Nouveau bouton « ✏️ Provenance de toute la série »** dans le menu de la série : on colle le nom du torrent (« Video Girl - Ai (01-15) (Katsura) (2008) [Digital-1482] (PapriKa+) [CBZ] ») ou seulement l'équipe ; l'équipe en est tirée (« PapriKa+ »), le nom complet est gardé comme origine, pour **tous les tomes** d'un coup.
- **L'« Archive d'origine » des Infos de l'édition suit** : le nom saisi la remplace aussi (elle ne restait que l'ancien nom de l'archive importée).
- **Provenance plus doublée** dans la fiche d'un tome : « Équipe : PapriKa+ · Torrent : … (PapriKa+) » n'affiche plus l'équipe deux fois quand le nom du torrent la contient déjà ; le point final est retiré à l'affichage.
- **Un nom de torrent collé dans « Équipe »** d'un tome n'est plus coupé à 60 caractères et rangé comme équipe : il est reconnu et réparti (équipe + origine). L'origine peut faire 200 caractères (avant 120).
- **Correction** : une provenance déjà saisie à la main ne pouvait plus être corrigée à la main (« une note à la main ne se remplace pas » valait aussi pour une nouvelle saisie). Une nouvelle saisie à la main remplace maintenant la précédente ; seules les déductions automatiques ne l'écrasent pas.

## 📋 « Où j'en suis » : combien de tomes sont faits, étape par étape (14 octobre 2026)
- Chaque ligne de la fenêtre 📋 affiche maintenant **fait / total** (ex. « ISBN des tomes 14 / 21 », ✅ quand tout est fait) : résumés, titres des chapitres, liens des chapitres, ISBN, couvertures des tomes et réécriture des fichiers. Plus besoin d'ouvrir les tomes un par un.
- **Titres** et **liens** des chapitres ne comptent que les tomes dont le sommaire est **validé** (bouton ✅ ou saisi à la main), pas ceux seulement lus automatiquement. **Couvertures** : le nombre de couvertures *remplacées* (sans remplacement, la couverture est la première page du fichier).
- Calculé par le serveur à l'ouverture de la fenêtre (une demi-seconde pour une série de 20 à 40 tomes ; l'état des fichiers est gardé en mémoire tant qu'ils ne changent pas). « Allègement » n'a pas de compte : c'est une opération sur la série entière.

## 🔍 Lire les ISBN de toute la série + case « ISBN » du pense-bête (14 octobre 2026)
- Menu de la série → **« 🔍 Lire les ISBN de toute la série (OCR) »** : lit, tome après tome et en arrière-plan, l'ISBN imprimé (les 6 dernières pages d'abord : achevé d'imprimer, 4e de couverture, puis les 5 premières). Seul un ISBN à somme de contrôle valide est gardé. Aucun fichier n'est modifié ; les tomes qui ont déjà leur ISBN sont sautés ; les ISBN introuvables sont listés (à noter avec « 📚 Noter les ISBN de la série »).
- **📋 Où j'en suis** : nouvelle case « ISBN des tomes ». Elle est suggérée quand tous les tomes de la série ont leur ISBN. Le compteur passe de 6 à 7 étapes.
- La lecture en cours est comptée dans `/api/occupe` : un redémarrage ne la coupe pas.

## 🗄️ Infos des séries : gardées bien plus longtemps, plus de réinterrogation inutile (14 octobre 2026)
- **Série terminée ou abandonnée** (statut AniList FINISHED / CANCELLED) : statut, résumé, répartition en tomes, fiche et titres des tomes sont gardés **pour toujours**. Ils ne sont refaits que par « 🔄 Relancer l'identification » ou si les fichiers changent.
- **Série en cours** : statut et répartition en tomes revus au plus une fois par **semaine** (avant : 3 et 7 jours), fiche et titres de tomes une fois par mois. Les résumés de tomes déjà trouvés sont gardés indéfiniment.
- **Rien trouvé** : réessais de plus en plus espacés (1, 3, 7 puis 30 jours) au lieu de chaque jour, pour le statut, la répartition et les titres.
- **Correction d'une perte de données** : quand la répartition des tomes était refaite, le fichier de la série était réécrit en ne gardant que le statut, les résumés et les débuts appris ; la **fiche** et les **titres des tomes** étaient effacés puis redemandés. Tout est maintenant conservé.
- Les infos déjà gardées sont reprises telles quelles, rien à corriger à la main.

## 📚 Résumés Google Books : notices en double et quota dépassé (14 octobre 2026)
- **Même notice sur plusieurs tomes** : Google renvoie parfois la présentation de la série pour un autre tome (Assassination Classroom : tomes 16 et 19 recevaient le résumé du tome 1, à une apostrophe ou un espace près). Une notice identique à celle d'un autre tome est reconnue (lettres et chiffres seulement) : elle n'est gardée que pour le tome 1, les autres n'affichent rien plutôt qu'un résumé faux. Les espaces perdus après la ponctuation (« abattre !Découvrez ») sont rétablis.
- **Quota Google Books dépassé (erreur 429)** : les tomes sans résumé (18 et 20) restaient vides et l'appli redemandait à Google pour chaque tome. Elle se met maintenant en pause 3 h après un refus de quota, le note dans le journal, et réessaie ensuite toute seule.

## 🩹 Résumés Google Books : plus de coupe au milieu d'une phrase (14 octobre 2026)
- Le retrait de la présentation de la série (début commun à plusieurs tomes) prenait des points de suspension pour une fin de phrase : « Une salle de cours, un professeur, des élèves... et des coups de feu ! » devenait « et des coups de feu ! » (Assassination Classroom, tome 1). Une coupe n'est maintenant faite qu'à une vraie fin de phrase : jamais après « ... » ou « … », jamais après une abréviation (« M. Koro »), jamais devant une minuscule.
- Les coupes fautives déjà mémorisées sont ignorées toutes seules : rien à corriger à la main, les résumés se corrigent à l'affichage.

## 🪶📝 Alléger et écrire les infos en une seule passe (14 octobre 2026)
- Dans la fenêtre « 🪶 Alléger ou ✨ améliorer », une case **« 📝 Écrire aussi les infos du tome »** (cochée par défaut) : les images sont allégées ET le ComicInfo.xml (résumé, chapitres avec leurs pages, provenance, ISBN, fiche) est écrit dans le même passage. Plus besoin de « Réécrire les infos » ensuite : un seul fichier réécrit sur le NAS par tome au lieu de deux.
- Mêmes règles que « 📝 Réécrire les infos de TOUS les tomes » : balises de l'équipe jamais écrasées, saisies à la main gardées, tomes assemblés par MouFlanga et fichiers partagés hors d'un dossier de tome laissés tels quels. Un tome déjà léger est quand même réécrit pour recevoir ses infos (images intactes). Même sécurité : écriture à côté, relecture, ancien à la corbeille ; fichier partagé par qBittorrent par échange de dossiers.
- Case décochée : comportement inchangé (les infos existantes sont recopiées telles quelles).

## 🎨 Apparence : skins et couleurs au choix, par compte (14 octobre 2026)
- Nouveau bouton **🎨 Apparence** dans l'en-tête : choisir le « Style d'origine » ou un skin de la liste, puis régler 4 couleurs (fond, cartes, texte, accent) avec un sélecteur de couleur. Le choix est enregistré **par compte** (`data/apparence/<compte>.json`). Aucun changement du style commun des quatre applis : le skin est un fichier chargé en dernier (`/skin.css`), propre à MouFlanga.
- **Skins = un dossier `ui/skins/<nom>/`** (`skin.css` + `skin.json`), CSS seul : pas de JavaScript, `@import`, adresses extérieures ni balises (refusés par le serveur, 150 Ko maximum). Un skin d'exemple « Papier » (thème clair) est fourni.
- **Skins brouillons** : « 🧪 Essayer un skin brouillon » enregistre un CSS visible par son auteur seulement (`data/skins_perso/`, jamais sur GitHub), pour tester en direct avant de proposer.
- **Secours** : `/?skin=off` affiche la page sans skin, `/apparence/reset` remet le style d'origine du compte.
- Guide pour créer un skin et le proposer par Pull Request (sans accès au dépôt) : `docs/SKINS.md`.
- Captures d'écran du README refaites (bibliothèque, série, lecteur, Réglages, Journal, téléphone) et deux nouvelles pour 🎨 Apparence.
- `/api/occupe` compte maintenant une conversion .cbr → .cbz en cours : un redémarrage ne la coupe plus.

## 🔄 Les « .cbz » qui sont en réalité des RAR sont convertis aussi (14 octobre 2026)
- Un fichier nommé .cbz mais dont le contenu est un vrai RAR se lisait bien, mais « 🪶 Alléger » répondait « Aucun tome à comparer » (seuls les vrais ZIP sont traités). La conversion en .cbz (pages identiques, vérifiées) les reconnaît maintenant au contenu, et le message de l'allègement indique de convertir d'abord.

## 🔄 Conversion des .cbr en .cbz (14 octobre 2026)
- Menu de la série → « 🔄 Convertir les .cbr en .cbz » : les pages sont recopiées telles quelles (sans recompression, sans retouche), la copie est relue et comparée page par page (somme de contrôle) avant tout remplacement. Un .cbz peut recevoir les infos du tome (ComicInfo.xml), pas un RAR.
- La progression de lecture suit le nouveau nom de fichier ; l'ancien .cbr part à la corbeille (30 jours). Un fichier partagé par qBittorrent est copié à part puis les dossiers sont échangés : le torrent n'est pas touché. Un fichier partagé posé hors d'un dossier de tome, ou dont le .cbz existe déjà, est laissé tel quel.
- Ensuite, « 📝 Réécrire les infos de TOUS les tomes » peut les écrire comme pour les autres.
- **Automatique à l'ajout** : les .cbr reçus par un import (archive déposée, torrent, dossier) sont convertis en .cbz à la fin de l'import de la série, avant la recherche des tomes. Une erreur de conversion est signalée dans le message de fin sans bloquer l'import.

## 🔎 Éditions spéciales plus complètes, ré-identification qui relit les fichiers (14 octobre 2026)
- **Éditions reconnues** (liste unique `noms_editions.py`) : Perfect, Ultimate, Deluxe / de luxe, Collector, Kanzenban, Aizōban, Shinsōban, Bunko, Wideban, Colossale, Cultissime, « 2 en 1 / 3 en 1 », et avec le mot « édition » : Prestige, Originale, Double, Triple, Limitée, Spéciale, Anniversaire, Intégrale, Remasterisée, Couleur, Maximum, Big, Grand format, Numérotée… « Master Keaton » ou « Big Order » ne sont pas pris pour des éditions.
- **« 🔄 Relancer l'identification »** relit aussi le ComicInfo.xml des tomes : édition, nombre de tomes, fiche, ISBN, chapitres avec leurs pages et verrou « saisi à la main », nom de la série chez l'équipe (essayé en plus pour trouver la fiche AniList). « 🔎 Choisir la fiche » garde la priorité sur les Notes des fichiers.
- Les chapitres lus dans un fichier reprennent leur verrou « saisi à la main » (jamais relus automatiquement après une réinstallation).

## 📦 Fichier de tome complet : lu en priorité, écrit sans rien écraser (14 octobre 2026)
- **Lecture** : le ComicInfo.xml du tome est lu en premier. Titre, résumé, auteur, dessin, éditeur, année, genres, lien, nombre de tomes, langue, équipe et **ISBN** (balise `GTIN`, sinon un numéro dans `Notes` ou `Web`) sont repris quand l'appli n'a rien de mieux.
- **Écriture** : les balises remplies par l'équipe ne sont jamais écrasées ; seules celles posées par MouFlanga (liste `ecrits` de ses Notes) sont mises à jour. Un résumé écrit à la main reste prioritaire. L'ISBN du tome est écrit en `GTIN`.
- **Fiche de la série dans chaque tome** (Notes) : identifiant AniList, « choisie à la main » ou non, titres, résumé écrit à la main. Réinstallation à zéro ou série reçue : la fiche est retrouvée toute seule en relisant les fichiers, sans recherche ni action manuelle.
- **Édition (Perfect, Édition de luxe, Deluxe…)** : écrite en `Format` et dans les Notes (avec le nombre de tomes de l'édition), lue chez l'équipe dans `Format`, `Series` ou `Title`, et reprise toute seule à la relecture des fichiers.
- **ISBN introuvable dans le fichier** : lu par OCR sur les dernières pages du tome (achevé d'imprimer, 4e de couverture), en plus des premières pages déjà lues avec le sommaire. Seule la somme de contrôle valide un ISBN.
- Limite : les liens des chapitres ne sont pas gardés par l'appli (aucun lien par chapitre n'est enregistré), donc rien à écrire de ce côté.

## ✏️ Correction des chapitres : un « @ » sur chaque ligne (14 octobre 2026)
- Quand tu ouvres « Corriger les chapitres », chaque ligne porte déjà son « @page » (la page du lecteur où le chapitre commence) ; pour un chapitre dont la page n'est pas connue, le « @ » est mis vide, prêt à être rempli. Un « @ » laissé vide est ignoré à l'enregistrement.

## 🔒 Chapitres saisis à la main : plus jamais écrasés (14 octobre 2026)
- Une liste de chapitres écrite à la main pouvait être remplacée par une relecture automatique du sommaire (titres illisibles à la place des tiens, Assassination Classroom tome 2). Les listes saisies sont maintenant intouchables : ni relecture automatique, ni écrasement par une lecture déjà en cours quand tu enregistres. Seul le bouton « 🔍 Lire le sommaire » (avec confirmation) les remplace.

## 📋 Pense-bête « où j'en suis » par série (14 octobre 2026)
- Dans l'en-tête de chaque série, une petite pastille « 📋 2/6 » ouvre une fenêtre de cases à cocher : résumé des tomes, titres des chapitres, liens des chapitres, allègement, couverture des tomes, réécriture des fichiers. Chaque case est enregistrée tout de suite (dans les infos de la série).
- Quand tout est coché : la pastille devient verte « ✅ Tout est fait » et la couverture de la série dans la bibliothèque porte un ✅ vert.
- L'allègement est signalé « l'appli l'a fait : à cocher ? » quand il a été appliqué.

## ⚡ Bibliothèque préparée en arrière-plan + édition repérée d'après les chapitres (14 octobre 2026)
- **Plus d'attente à l'ouverture d'un tome** : titres des tomes, résumés (Google Books), analyse de l'édition et lecture du sommaire de chaque tome sont faits d'avance, en arrière-plan, un tome à la fois et après les vrais travaux (import, téléchargement). La fiche d'un tome n'appelle plus Internet : elle affiche ce qui est prêt (« en préparation » sinon, et la série passe devant dans la file).
- **Toute seule** : un manga nouveau ou modifié est préparé une à deux minutes après son arrivée ; au démarrage, les séries jamais préparées le sont aussi. L'état est gardé dans `data/prechauffage.json` (une série n'est refaite que si ses fichiers changent).
- **⚙️ Réglages → Général → ⚡ Préparer la bibliothèque** : bouton « Préparer toute la bibliothèque » avec l'avancement (y compris en quittant la page).
- **Éditions Perfect / deluxe sans mention dans le nom de l'archive** (20th Century Boys en 11 tomes) : l'appli lit le nom du dossier d'images DANS chaque tome (« … Perfect Edition - T10 … ») ; à défaut, elle compare les chapitres du sommaire de chaque tome à la répartition de l'édition standard. Le nombre de tomes devient celui de ton édition et les chapitres affichés suivent le sommaire du tome. Menu de la série → « 📚 Nombre de tomes de mon édition » pour l'indiquer à la main (vide = détection automatique).

## 🖼️ Torrents de dossiers d'images : vraiment importés (14 octobre 2026)
- Un torrent fait seulement de dossiers d'images (Arago : « Arago Tome 01/001.jpg ») était listé par le rescan mais aucune image n'était placée (« 0 fichier placé ») : la série restait vide. Les images sont maintenant rangées, avec leurs dossiers, dans un zip caché de la série puis importées comme une archive.

## 📖 Titres de chapitres français de Wikipédia : format « 1er Quart-temps : … » (14 octobre 2026)
- Les listes qui écrivent « {{1er}} Quart-temps : titre » (Kuroko's Basket) n'étaient pas reconnues : aucun titre français, l'appli retombait sur l'anglais. Le numéro en modèle (« {{2e}} ») et le mot « Quart-temps » sont maintenant compris.
- Les séries déjà en mémoire sont relues une fois automatiquement (nouvelle version de la lecture), à l'ouverture de leur fiche.

## 🔄 Remplacement d'une série : l'ancienne source disparaît (14 octobre 2026)
- Quand un remplacement (meilleure version, intégrale, fusion en « remplacer ») change tous les tomes d'une série, les archives d'origine et les NFO de l'ancienne source sont oubliés : « Infos de l'édition » ne montre plus que la nouvelle.

## ✏️ Saisir les chapitres à la main quand aucun n'est trouvé (14 octobre 2026)
- Dans la fiche d'un tome sans aucun chapitre trouvé, le bouton « ✏️ Saisir les chapitres à la main » ouvre la même zone que « Corriger les chapitres » (une ligne par chapitre, `@` pour la page de départ).

## 📝 Assassination Classroom : feuille de copie penchée (14 octobre 2026)
- Le sommaire écrit à la main sur une feuille posée de travers (« Leçon 1 : Assassinat = 005 ») est redressé (angle cherché), ses cadres sont effacés, puis il est lu à plusieurs angles et les lectures sont fusionnées. Les leçons continuent la numérotation du tome précédent ; la ligne « Interclasse » est notée à part.
- Les torrents faits de dossiers d'images (Arago) apparaissent dans le rescan (case « Inclure aussi les torrents déjà importés »).
- Limite connue : l'écriture manuscrite reste difficile à lire, des titres sortent abîmés (à corriger à la main) et certaines lignes manquent.

## 🪶 Alléger : choisir les tomes (14 octobre 2026)
- Dans « Alléger ou améliorer », la liste des tomes avec une case à cocher (taille de chaque fichier), « Tout cocher » et « Tout décocher ». L'analyse et l'application ne portent que sur les tomes cochés.
- Les hors-série, artbooks et bonus (qualité différente : « Kenshin le Vagabond HS - Artbook ») ne sont pas cochés d'avance.

## 🧠 L'appli apprend les chiffres d'une série d'après tes corrections (14 octobre 2026)
- Quand tu corriges ou valides les chapitres d'un tome, l'appli apprend la **police des numéros de page** de son sommaire (`data/gabarits-chiffres.json`, jamais sur GitHub) et s'en sert pour lire les tomes suivants de la série. Elle n'apprend que les nombres où la page imprimée et la position que tu as confirmée s'accordent.
- Sommaires « #1 Keiji Kiriya ..... 3 » (All You Need Is Kill) : titres complets (« Hache de guerre »), pointillés ignorés, rang dont le « #9 » est mal lu rattrapé, titre caché par un cadre blanc laissé vide.

## 🔧 Résumés tronqués (14 octobre 2026)
- 📖 Le **dernier mot** des résumés (série et tomes) était coupé (« … revivre indéfiniment la même » au lieu de « … la même bataille… », « … la volonté de » sans « survivre »). Corrigé pour les résumés Wikipédia et Google Books ; les résumés gardés par l'ancien code sont refaits tout seuls à la prochaine ouverture.

## 📖 Sommaires : Alice in Borderland, Air Gear, ISBN, spin-offs (13 octobre 2026)
- ♠️♣️♥️♦️ **Alice in Borderland** : les épisodes écrits en lettres (« Trente-troisième épisode », « Trentième et unième »), les « Épisode spécial N » (numérotés 33,1 ; 33,2…) et les figures de cartes des titres (« K♣ - Première partie », « 10♥ ») sont lus ; la couleur de chaque carte est reconnue d'après sa forme.
- 🛹 **Air Gear** : les rangées « Trick:6 ..... 5 » (sans titre, en pastilles) sont lues ; les chapitres s'appellent « Trick 6 », leurs pages sont retrouvées par les numéros imprimés.
- 📚 **ISBN** : l'ISBN imprimé dans le tome est gardé comme info (fiche ⓘ) ; « 📚 Noter les ISBN de la série » enregistre une liste collée (« Tome 01 : 978… »), avec contrôle de la somme de contrôle.
- 07-Ghost : lecture des sommaires en colonnes bien plus fidèle (mots lus en normal et en texte clair, ordre des chapitres en quinconce, pages candidates, titres relus en entier).
- 🖼 Remplacer toutes les couvertures : on choisit la langue voulue (automatique, français, anglais ou japonais seulement) ; les tomes sans couverture dans cette langue sont laissés tels quels.
- 🧲 « Kurokos Basket Extra Game » et « Replace Plus » (spin-offs) ne sont plus pris pour la série principale : ils vont dans leur propre dossier « Kurokos Basket : Extra Game » ; un torrent déjà ajouté est corrigé tout seul.

## 🔧 Sommaires difficiles, bouton retour, filtres (13 octobre 2026)
- 📖 Sommaire des tomes 2 et 3 de 07-Ghost enfin lu : un chapitre écrit sur fond sombre (« Kapitel·9 ») n'était pas vu par la lecture de la page entière, ce qui faisait refuser tout le tome. Les trous entre deux chapitres sont maintenant relus seuls, et le texte clair sur un dessin (vert pâle sur blanc) est lu en colonnes.
- 🔢 Numéros de page : les chiffres rouges sur halo clair (« 131 »), les « 7 » penchés et les chiffres collés sont mieux lus ; un numéro qui casse l'ordre croissant est écarté, et une page illisible est estimée entre ses voisines (le titre cherché dans les pages voisines tranche ensuite). Le sommaire lui-même n'est plus pris pour une page de chapitre.
- ♻️ Les tomes « sans sommaire » sont relus une fois avec ce nouveau lecteur.
- ◀️ Bouton retour du téléphone : sur la fiche d'un tome (ⓘ), il ferme la fenêtre et laisse sur la fiche du manga, au lieu de revenir à la liste des séries.
- 📖 Chapitres d'un tome : le sommaire imprimé du tome (son édition) remplace les titres de Wikipédia, et les chapitres sont maintenant reliés à leurs pages (lien de lecture), et un titre incomplet est complété par le sommaire du tome (« Nightmare » → « Nightmare 1st part »). Les sommaires lus par une ancienne version sont relus tout seuls.
- 📚 Intégrale d'une autre édition (ex. 20th Century Boys Deluxe, 12 tomes au lieu de 22) : le nombre de tomes reçus fait foi ; la fiche d'un tome n'affiche plus le titre, le résumé ni les chapitres du tome de l'édition standard, qui ne correspondent pas.
- 🧩 Filtres de la bibliothèque : sur téléphone, deux par ligne ; les textes ne débordent plus de leur case.

## ⭐ Notes des séries (13 octobre 2026)
- 📊 Chaque série affiche sa note sur 10 : sur la carte de la bibliothèque (« 7,3/10 », en jaune) et dans ℹ️ (avec la source). Sources, dans l'ordre : AniList, Kitsu, MyAnimeList (sans clé).
- 💾 Les notes sont enregistrées (`data/notes.json`) : rien n'est demandé à Internet quand tu ouvres la page. Une série sans note, ou dont la note a plus d'un jour, est mise à jour en arrière-plan, une série à la fois avec une pause (les limites des sites sont respectées) ; un échec n'efface jamais une note déjà connue.
- ↕ Nouveaux tris : « Mieux notées » et « Moins bien notées » (les séries sans note restent en dernier).

## ⚡ Bibliothèque rapide : index SQLite, défilement infini, fiches des tomes instantanées (13 octobre 2026)
- 🗂 Index de la bibliothèque (`data/index.sqlite`, SQLite) : l'appli ne refait plus le tour du NAS à chaque demande. Elle compare seulement la date des dossiers (environ 10 ms) et ne reparcourt que quand quelque chose a changé ; après un redémarrage, la bibliothèque est prête tout de suite. Les tailles et dates des fichiers sont retenues (vérifiées en arrière-plan toutes les 10 minutes).
- ⓘ Fiche d'un tome : de 1,5 à 6 secondes avant, environ 0,05 s maintenant (même en revenant sur un tome déjà ouvert).
- 📚 Liste de la bibliothèque : de 1,3 à 5,7 secondes avant, environ 0,25 s une fois chaud ; les fiches d'identification et les infos de chaque tome ne sont plus relues à chaque affichage tant que leur fichier n'a pas changé.
- ♾️ Défilement infini : la page affiche les 36 premières séries, les suivantes arrivent en descendant. La recherche, les lettres et les filtres portent toujours sur toute la bibliothèque.
- 📮 Demandes : la liste des demandes ne s'affichait plus (erreur de page, `i is not defined`) ; elle est réparée, et toucher le nom d'une demande ouvre bien sa fiche.
- 👥 Plusieurs lecteurs en même temps : chaque écriture de progression utilise son propre fichier temporaire (plus de collision entre deux enregistrements simultanés).

## 07-Ghost : résumé, chapitres et sommaire en colonnes (13 octobre 2026)
- 📖 Résumé en français : MangaDex renvoyait parfois un simple lien « Wikipedia » à la place du résumé, et l'appli le gardait (07-Ghost). Un résumé trop court est maintenant ignoré et Wikipédia en français prend le relais ; les séries qui n'avaient qu'un mot sont refaites toutes seules dès le lendemain.
- 🔖 Chapitres en français : la fiche Wikipédia de la série est lue elle-même (titres « Kapitel.1 La fuite<br />… » rangés par tome), plus seulement les pages « Liste des chapitres ».
- 🔍 Sommaire imprimé en colonnes (« Kapitel·1 / La fuite / 5 » côte à côte, empilés ou en quinconce) : lecture par positions des mots, numéros de page lus par segments (police carrée), chapitres sans numéro refusés plutôt que devinés.
- 📄 Début de chaque chapitre : les numéros imprimés en bas des pages voisines tranchent (plus de décalage d'une page), le titre le plus proche gagne à score égal, et « Kapitel N » compte comme « Chapitre N ».
- ♻️ Un tome noté « pas de sommaire » par l'ancien lecteur est relu tout seul une fois.

## Importer : les choix se font dans la fenêtre d'import ; point vert du découpeur (13 octobre 2026)
- 🔄 Fenêtre « Importer » (dossier des torrents) : quand un élément apporte des tomes déjà dans la bibliothèque, l'appli ne s'arrête plus sur « utilise Télécharger pour remplacer ». Sous l'élément, tu vois quels tomes sont déjà là et lesquels sont nouveaux, et tu choisis sur place : ➕ ajouter seulement les manquants (par défaut, rien n'est touché), ♻️ remplacer les tomes en double (les anciens vont à la corbeille 30 jours) ou ⛔ ne rien faire. Case « Retenir ce choix pour cette série » (les règles se gèrent comme avant dans ⚙️ Réglages).
- 📋 Le compte rendu dit ce qui s'est passé élément par élément (« 1 tome ajouté, 2 remplacés ») ; le titre devient « ✅ Dernier rescan » quand c'est fini ; si tu corriges le nom de la série, les tomes déjà là sont recalculés.
- 🟢 Découpeur de doubles pages : un point vert et « déjà découpé le … » dans la liste des tomes (retenu dans les infos de la série ; il disparaît si le fichier est remplacé).

## 📖 Doubles pages découpées en simples pages (13 octobre 2026)
- ✂️ Dans 🪶 Alléger ou ✨ améliorer : « Doubles pages en simples pages ». Une planche de vignettes montre toutes les images plus larges que hautes du tome ; tout est coupé en deux par défaut, tu touches uniquement les vraies doubles (une seule illustration) pour les garder entières. Sens manga (moitié droite d'abord) ou occidental.
- 🔖 La découpe garde les repères : la page où tu en étais est recalée (pour chaque lecteur), les signets et le nombre de pages du ComicInfo sont mis à jour, les pages d'un chapitre sont renumérotées. L'ancien fichier va à la corbeille (30 jours) ; un fichier partagé par qBittorrent est traité à part comme pour l'allègement.
- 📚 Un tome à la fois : tu choisis le tome dans une liste, seules ses vignettes se chargent et la découpe ne concerne que lui.
- 🔲 Réglage « Vignettes par ligne » : 1, 2 ou 3 (retenu sur le téléphone).
- 🧪 Option à essayer : rien n'est coupé sans ton accord (planche + confirmation).

## ✨ Améliorer les vieux scans, aperçu à rideau (13 octobre 2026)
- ✨ Nouvelle partie « Améliorer l'image » dans 🪶 Alléger : rien n'est fait tout seul, tu choisis un niveau (Légère, Vieux scan, Très abîmé) ou tu règles chaque traitement de Non à Fort :
  🌫 enlever le grain, ▦ adoucir les trames (aplats gris pointillés → gris uni), 🧼 blanchir le papier (fond gris, jauni ou inégal, sans halo dans les grandes zones noires), ⬛ noirs plus francs, 🧽 effacer les poussières isolées (les points de suspension restent), 〰 lisser les traits (fini l'effet escalier, même taille de page), 🔪 plus net, 🔍 agrandir ×2 (petits scans).
- 🧼 L'ancien « Éclaircir le papier » ne changeait presque rien sur un vieux scan (quelques points déjà blancs faisaient croire la page propre) : il est remplacé par ces traitements.
- ↔ Aperçu avant / après en « rideau » : l'original à gauche du trait, le résultat à droite ; glisse le doigt sur l'image ou la barre. Toucher un endroit montre le détail à l'échelle réelle, avec le rideau aussi. Chaque changement de réglage met l'aperçu à jour, plus vite qu'avant (un seul calcul pour les deux images).
- 🪶 La ligne « Analyse prête » en haut d'une série s'affiche de nouveau (une erreur de la page l'empêchait depuis le 12 octobre).
- 📏 Une amélioration peut alourdir un tome : l'analyse le dit (« x Go de plus ») et le bouton « Appliquer » reste proposé.

## Résumé de tome sans la présentation de la série ; boutons sous les chapitres (13 octobre 2026)
- 📖 Le résumé d'un tome ne commence plus par la présentation de la série entière (la même phrase d'accroche sur chaque tome) : le début commun aux autres tomes est retiré ; s'il ne reste rien de propre au tome, rien n'est affiché.
- 🛟 Les résumés de tomes déjà trouvés ne sont plus effacés quand la série est ré-identifiée (c'était la cause des résumés qui disparaissaient) ; le début parasite reconnu est mémorisé et retiré d'office des nouveaux tomes.
- 🔢 Nombre de tomes : l'identification affiche « 18 tomes dans ton édition (AniList en annonce 27 pour l'édition standard) » au lieu du seul chiffre d'AniList ; la fiche ⓘ a une ligne « Tomes de ton édition » ; les ComicInfo des tomes portent aussi le nombre de ton édition.
- 🟢 Le ⓘ d'un tome est vert aussi quand ses chapitres viennent d'un sommaire lu dans le tome, validé ou corrigé à la main, ou écrit dans le fichier (avant : seulement si la liste venait de Wikipédia ou du fichier).
- 📖 Résumés de tomes : la recherche Google Books réessaie 3 fois quand Google répond « indisponible » (503) au lieu d'abandonner.
- ✏️ Fiche d'un tome : bouton « Modifier le résumé du tome » (ou « Écrire » s'il n'y en a pas). Ton texte passe avant celui d'Internet, reste avec la série, et « Remettre le résumé automatique » le retire.
- 📝 Menu ⋯ d'une série : « Réécrire les infos de TOUS les tomes dans leurs fichiers ». Il annonce le nombre de tomes, liste ceux qui sont exclus et leur raison (.cbr, fichier partagé hors dossier…), puis réécrit chaque fichier en arrière-plan. Réservé à l'administrateur.
- 📖 Résumés de tomes : la fin commune à plusieurs tomes (ex. la liste des prix de la série) est retirée comme le début.
- 📝 Infos du tome écrites DANS son fichier (ComicInfo.xml), pour qu'elles suivent quand le fichier est transmis : titre, résumé du tome, date de sortie, auteur, éditeur, nombre de tomes, et dans « Notes » la provenance, la source du résumé et le statut du sommaire. Le bouton « 📝 Écrire les infos dans le fichier » le fait (même sans chapitres). Les tomes assemblés par l'appli les reçoivent à chaque réécriture. À la lecture, l'appli reprend le résumé écrit à la main et la provenance depuis le fichier quand le dossier de la série ne les a pas.
- ↕️ Fiche d'un tome : les boutons « Garder sur ce téléphone », « Noter la provenance » et « Relire le sommaire » passent sous la liste des chapitres.

## Sommaire : épilogue sans numéro et symboles parasites (13 octobre 2026)
- 📖 Une ligne de sommaire sans numéro de chapitre (« Épilogue — L'autre fin du voyage … 329 », « Prologue », « Bonus », « Extra », « Postface »…) est maintenant lue : elle prend le numéro suivant et garde son mot dans le titre (« Épilogue : L'autre fin du voyage »). Avant, le tome 18 de FullMetal Alchemist perdait son dernier chapitre.
- 🧹 Les symboles parasites devant les titres (« € », « €} », « @ », le sceau de chaque chapitre mal lu) sont retirés.

## Sommaire : tomes sur fond rose et pages calées par le nom des images (13 octobre 2026)
- 🌸 Sommaire en blanc sur fond rose (FullMetal Alchemist Perfect tome 12) : la lecture du texte clair garde ce qui est clair dans les trois couleurs (avant : le bleu seul, que le rose laissait passer).
- ✂️ Un titre de chapitre écrit sur deux lignes (« Une spirale négative / et un pas vers le salut ····· 215 ») est maintenant rassemblé, même avec une ligne vide entre les deux.
- ⚠️ Quand la suite des chapitres d'un tome a un trou (55, 56, 57, 60 : il manque 58 et 59), la fiche du tome le signale, même si le tome est « validé ». Cela évite de valider une liste incomplète sans s'en apercevoir.
- 🖼️ La page de départ d'un chapitre est d'abord cherchée par le **nom des images** (« 077.jpg » = page imprimée 77, « 042-043.jpg » pour une double page). Sur tes corrections des tomes 4 à 11, 29 chapitres sur 45 tombent exactement sur la bonne image (16 avec la lecture des titres seule), les autres à 1–3 images près. Sans nom exploitable, la recherche par titre sert encore.

## Sommaire : pages mieux calées et chapitres « validés » (13 octobre 2026)
- 🎯 Chaque chapitre cherche sa page d'ouverture près de l'estimation du chapitre précédent, et la page qui ressemble le plus gagne : mots du titre et surtout la mention « Chapitre N ». Les doubles pages (« 042-043 ») ne décalent plus tous les chapitres suivants. Sur les tomes 4 à 7 de FullMetal Alchemist, 17 chapitres sur 24 retombent exactement sur les pages corrigées à la main (9 sur 24 avant), les autres à 1 à 3 pages près.
- 🔧 Le sommaire du tome 4 n'était plus lu : la seconde lecture (texte blanc sur couleur) n'était tentée que si la première ne donnait aucune ligne, et un numéro mal lu (« 24 » lu « 21 ») faisait rejeter toute la liste. Les deux cas sont corrigés.
- ✅ La fiche d'un tome indique maintenant si ses chapitres sont **validés à la main** (rien à revérifier) ou **lus automatiquement** (titres fiables, pages approximatives, à vérifier). Un bouton « C'est bon, valider » marque la liste comme vérifiée sans rien changer ; une correction enregistrée la valide aussi.

## Sommaire : numéros de pages des tomes 7 et 8 (13 octobre 2026)
- 🔗 Les chapitres du tome 8 n'avaient pas de page cliquable : le titre du premier chapitre était mal lu (« tefrent » pour « torrent ») et le décalage n'était pas trouvé. La comparaison tolère maintenant une lettre mal lue sur les mots longs.
- 🔢 En dernier recours, le décalage est pris dans le numéro des images (« 005.jpg » = page imprimée 5), comme dans le tome 7.
- 🗳️ Le décalage n'est plus pris sur le seul premier chapitre : chaque chapitre dont le titre est lu vote, et le décalage le plus fréquent (entre −2 et +10) est gardé. Un titre écrit en 2e ou 3e page d'un chapitre ne fausse plus le résultat.

## Sommaire en blanc sur couleur (13 octobre 2026)
- 🔍 Un sommaire imprimé en blanc sur fond orange (FullMetal Alchemist Perfect) n'était pas lu. Quand la lecture normale ne trouve rien, l'appli relit la page avec le canal bleu (le blanc y ressort). Le sceau « @ » devant chaque titre n'est plus repris.

## Remplacement : plus de dossiers « Tome NN » vides
- 🧹 Quand un remplacement met un tome à la corbeille, son dossier « Tome NN » vide est supprimé aussi (avant il restait vide).

## Rescan des torrents accessible depuis la bibliothèque (13 octobre 2026)
- 🔄 Un bouton **Rescanner les torrents** est maintenant sur la page d'accueil, à côté de « Télécharger des mangas » (admin seulement). Il ouvre la page Importer → Dossier des torrents, qui relit `Mouflanga.NOK`.

## Remplacer par une intégrale : les tomes absents partent aussi (13 octobre 2026)
- 🧲 Quand un torrent d'intégrale (« Perfect INTEGRALE », « Perfect Édition (01-18) »…) remplace les tomes, les tomes de l'ancienne édition qu'il ne contient pas (ex. 19 à 27) vont aussi à la corbeille (30 jours). Seulement si l'intégrale annonce N tomes et les apporte tous (1 à N) ; sinon rien de plus n'est retiré.

## Aperçu d'allègement fidèle, fiche d'infos lisible (13 octobre 2026)
- 👁 L'aperçu « Après » affiche désormais exactement les octets qu'« Appliquer » écrirait. Avant, il était recompressé en qualité 88 et réduit : les différences entre 98 et 40 étaient masquées. Le détail zoomé est encodé sans perte visible.
- 📋 La fiche d'infos de la série (ℹ️) passe les libellés au-dessus de chaque valeur : plus de colonne écrasée sur téléphone.

## Chapitres par tome d'une autre édition (12 octobre 2026, soir)
- 📖 « Chapitres 1 à 4 » sur le tome 1 d'une Perfect Édition venait de la répartition de l'édition standard (Wikipédia). La plage affichée vient maintenant du sommaire lu dans le tome (ou corrigé à la main), et quand l'édition importée n'a pas le même nombre de tomes que l'édition standard (18 au lieu de 27), la répartition de Wikipédia n'est plus utilisée : le sommaire de chaque tome est lu dans le fichier.

## Chapitres écrits dans le fichier du tome, pour le partage (12 octobre 2026, soir)
- 📝 Fiche d'un tome → **Écrire dans le fichier** : les chapitres et leur page de départ sont inscrits dans le `ComicInfo.xml` du .cbz (signets standard, lus par Komga, Kavita…). Les pages sont recopiées telles quelles, l'ancien fichier va à la corbeille (30 jours). Un tome encore partagé par qBittorrent est écrit à part (échange de dossiers) : le torrent n'est pas touché.
- 📥 MouFlanga relit ces signets quand il trouve un tome reçu d'un partage : les chapitres s'affichent sans relire le sommaire.

## Chapitres d'un tome corrigeables à la main (12 octobre 2026, soir)
- ✏️ Dans la fiche d'un tome (ⓘ), le bouton **Corriger les chapitres** ouvre la liste en texte, une ligne par chapitre (« 2. La valeur de la vie »). Les liens de lecture des numéros déjà connus sont gardés. La page où commence un chapitre se règle aussi (« 2. Titre @64 », page du lecteur), avec un décalage commun pour toutes les pages. Une liste corrigée à la main n'est plus remplacée par la lecture automatique (« Relire le sommaire » demande confirmation).

## Nombre de tomes de l'édition (12 octobre 2026, soir)
- 📚 Une série importée en « Perfect Édition (01-18) » est comparée à ses **18 tomes**, plus aux 37 de l'édition standard d'AniList. Le nombre de tomes est lu dans le nom de l'archive (« (01-18) », « T01-T74 », « Intégrale 15 tomes ») même pour les séries importées avant ; « Perfect Édition » est reconnue comme mention d'édition.

## Encart « Organiser » qui revenait (12 octobre 2026, soir)
- 🧹 Un nom de série que tu as déjà choisi (ex. « Gantz ») n'est plus remis en cause parce que les fichiers du torrent s'appellent « Gantz : Perfect - Tome NN », et un tome déjà dans son dossier « Tome NN » n'est plus à déplacer à cause de son nom de fichier. L'encart ne revient donc que pour un vrai rangement à faire.

## Mises à jour visibles tout de suite (12 octobre 2026, soir)
- 📱 L'appli installée charge d'abord la version la plus récente des scripts et styles (avant : l'ancienne version s'affichait une fois de plus, il fallait recharger deux fois pour voir une nouveauté).

## Alléger : réglage manuel, aperçu en direct, accès permanent (12 octobre 2026, soir)
- 🎚 **Qualité manuelle** en plus de l'automatique : curseur 40-98 (100 = identique à l'original). L'analyse et l'allègement utilisent alors ce réglage tel quel.
- 👁 **Aperçu en direct** : le bouton « Comparer avant / après » s'ouvre sans analyse préalable, avec un choix de tome ; changer la largeur, l'éclaircissement ou le curseur recalcule l'image tout de suite (poids de la page avant → après).
- 🪶 **Ligne permanente** sous le titre de la série après une analyse (« Analyse prête : … Comparer et alléger ») : le résultat n'est plus perdu quand on ferme la fenêtre.
- 🔔 **Correction des notifications du téléphone** : la clé de l'appli n'était pas lue correctement (erreur à chaque alerte). Les téléphones dont l'abonnement avait expiré sont oubliés et doivent se réabonner avec le bouton 📱.

## Alléger : comparer avant / après (12 octobre 2026, soir)
- 👁 Après l'analyse, un bouton 👁 sur chaque tome ouvre une comparaison : la même page avant et après, avec exactement les réglages que « Appliquer » utiliserait. Boutons **Avant** / **Après** pour basculer sur place, ◀ ▶ pour changer de page, toucher l'image pour voir un détail à l'échelle réelle, et la taille de la page avant → après.

## Alléger : suivi et notification de fin (12 octobre 2026, soir)
- 🪶 Barre de progression (tomes faits / total) dans la fenêtre Alléger ; le travail tourne sur le serveur, tu peux fermer la fenêtre ou la page.
- 🔔 Une bulle « analyse prête » / « allègement terminé » apparaît à la fin si la page est ouverte, et un message Telegram + notification du téléphone arrive dans tous les cas.

## Alléger fonctionne aussi sur les tomes du torrent (12 octobre 2026, soir)
- 🪶 Les tomes encore partagés par qBittorrent (ex. « Gantz : Perfect ») sont maintenant allégés : la version légère est écrite dans un dossier voisin, puis les dossiers sont échangés (le NAS refuse de renommer le fichier, pas le dossier). Le fichier du torrent n'est jamais touché ; l'ancien dossier va à la corbeille (30 jours). La place du torrent n'est rendue qu'une fois le torrent supprimé dans qBittorrent.

## Dépôt allégé (12 octobre 2026, soir)
- 🧹 Les fichiers qui servent seulement au propriétaire pour travailler avec Claude Code (script d'installation, mémos `CLAUDE.md`) ne sont plus publiés dans le dépôt : ils restent sur son serveur. Rien ne change pour l'installation ou l'utilisation de l'appli.

## Rescan des torrents, fiche avant ajout, noms mieux reconnus (12 octobre 2026, soir)
- 🔄 **Page Importer → Dossier des torrents** : relit le dossier d'arrivée des torrents (`Mouflanga.NOK`), montre le nom de série deviné pour chaque élément (modifiable) et importe ceux que tu coches avec le même traitement automatique qu'un vrai téléchargement (rangement, identification, fiche, couverture, Telegram). Une série qui a déjà ses tomes n'est jamais écrasée. Rien n'est modifié dans le dossier des torrents.
- 👆 **➕ Ajouter une série** : toucher le **nom** d'un résultat ouvre sa fiche dans MouFlanga (la série est ajoutée si besoin) : infos, poster (MouFloster ou image), bouton 🧲 Choisir un torrent.
- 🔎 Identification corrigée d'après le rescan : « NOTAG » et « HYBRID » ne deviennent plus une suite de série (« 20th Century Boys : NOTAG ») ; un titre AniList en thaï ou en japonais n'est plus choisi (« Frieren ») ; un nom d'auteur à la fin est écarté quand le titre seul est connu (« Jujutsu Kaisen Gege Akutami ») ; une seule correction ne fait plus disparaître un mot du titre partout (« Regis »).

## Favorites (12 octobre 2026, soir)
- ⭐ Une étoile sur chaque affiche de la bibliothèque : touche-la pour mettre la série en favorite (elle devient jaune), touche-la encore pour l'enlever. La série ne s'ouvre pas.
- Dans le menu **Ma lecture**, le choix **⭐ Mes favorites** n'affiche que celles-là (cumulable avec Parution et Univers).
- Les favorites sont propres à chaque compte (admin et chaque lecteur) et suivent la série si elle est renommée.

## Icône de l'appli (12 octobre 2026, soir)
- 🎨 L'icône de l'appli sur le téléphone a maintenant un fond noir plein (les coins transparents la rendaient illisible sur fond clair).
- 🔧 Le téléphone gardait l'ancienne icône dans son cache : le cache est renouvelé et les icônes sont toujours demandées au serveur d'abord.

## Correction d'affichage (12 octobre 2026, soir)
- 🔧 Fiche d'une série : le « ? » de la légende des sources est de nouveau un petit rond à côté de la pastille (il apparaissait comme un grand bloc vert en dessous).

## Sommaires stylisés lus par Claude (facultatif) (12 octobre 2026, soir)
- 🤖 📏 Règles → Sources : une clé API de Claude (facultative, payante, quelques centimes par tome) permet de lire les sommaires que la reconnaissance de texte du serveur ne lit pas (texte blanc sur noir, comme Bakuman). Sans clé, rien n'est envoyé.

## Appli sur le téléphone : lecture hors ligne et notifications (12 octobre 2026, soir)
- 📲 MouFlanga s'installe comme une appli (icône, plein écran) depuis Chrome : menu ⋮ → « Ajouter à l'écran d'accueil ».
- ⬇️ **Lire sans réseau** : dans la fenêtre ⓘ d'un tome, « Garder sur ce téléphone ». La taille et la place libre sont affichées avant de confirmer. Le bouton 📱 (en haut) liste les tomes gardés avec leur place, permet de les supprimer, et propose « effacer une fois lu ». La progression notée sans réseau part au retour du réseau.
- 🔔 **Notifications sur le téléphone**, pour l'admin comme pour chaque lecteur, chacun choisissant ses sujets dans 📱 : alertes de l'appli (admin), demande acceptée ou disponible, nouveaux tomes d'une série qu'on lit. Telegram garde toutes les alertes (historique).

## Alléger et nettoyer les tomes (12 octobre 2026, soir)
- 🪶 Menu ⋯ → **Alléger ou nettoyer les tomes** : l'appli analyse d'abord, sans rien modifier, et montre le gain par tome. Chaque tome est recompressé à la qualité la plus légère qui reste invisible à l'écran (vérifiée sur des pages d'essai). Les pages peuvent être ramenées à 1600 px (tablette) ou 1200 px (téléphone). Tu appliques ensuite à toute la série.
- 🧼 **Éclaircir le papier** des scans gris (niveaux automatiques), avec un aperçu avant/après. Les pages en couleur ne sont jamais touchées.
- Structure des tomes intacte (noms des pages, chapitres, ComicInfo). Fichiers partagés par qBittorrent jamais modifiés. Anciens fichiers à la corbeille (30 jours). Résolution et source recalculées ensuite.
- Exemple mesuré : Claymore tome 1 (240 Mo, 1920 px) → environ −28 % en 1600 px, sans différence visible.

## Découper un gros fichier en tomes (12 octobre 2026, soir)
- ✂️ Menu ⋯ → **Découper un gros fichier en tomes** : un écran avec les miniatures de toutes les pages ; tu touches la première page de chaque tome, puis « Découper ». Un fichier par tome, l'original va à la corbeille une fois tout écrit (ou reste tant que qBittorrent le partage).
- 📑 Si le fichier contient un sommaire (index.json des sites de lecture, comme Buyuden : 134 chapitres, 13 tomes), les tomes sont déjà placés et chaque tome garde ses chapitres et leurs titres.
- Les tomes déjà présents ne sont remplacés qu'après confirmation (anciens à la corbeille).

## Même équipe et hors-séries du wiki Fandom (12 octobre 2026, soir)
- ⭐ **Même équipe en priorité** : les propositions de tomes suivants mettent en tête l'équipe de la série (« PRiNTER-PapriKa+ » ≈ « TONER-Paprika »), avec l'étiquette ⭐.
- 🔁 **Remplacement automatique** : quand l'équipe de la série sort enfin un tome que tu as d'une autre équipe (1 à 3 tomes), l'appli le télécharge et remplace l'ancien tout seul (corbeille 30 jours, lu gardé). Message Telegram « NoFace696 → PapriKa ».
- 📚 **Hors-séries : fiche du wiki Fandom** de la série en premier choix (One Piece Blue, Red, Yellow) : titre complet, type (Databook…), sortie en France, éditeur, pages, petit descriptif.
- 📖 **Ordre de lecture** : « à lire après le tome 24 » sous le hors-série, et le groupe Hors-série est trié dans cet ordre (Red, Blue, Yellow).

## Fiches, sources, hors-séries et choix retenus (12 octobre 2026, soir)
- 🔁 **Fusion : « Remplacer toute la série »** : l'ancienne série part entière à la corbeille et l'autre prend sa place (cas Gantz → Gantz Perfect). « Remplacer les tomes en double » ne remplace que les mêmes numéros.
- 🔎 **Choisir la fiche (AniList)** dans le menu ⋯ : tu cherches avec d'autres mots (titre japonais, anglais, auteur), tu vois les couvertures, l'année, le statut et le nombre de tomes, puis tu choisis. La fiche retenue sert partout (statut, tomes, résumé, éditeur…). Tu peux revenir à la recherche automatique.
- 🎨 **Sources en couleur** : Scantrad (rouge), Scan 🥇 (jaune), Scan 🥈 (orange), Digital (vert), « ? » quand l'appli doute. Un petit « ? » ouvre la légende. « Corriger la source » propose ces choix au lieu d'un champ libre.
- 📎 **Rattacher comme hors-série** : un artbook ou databook rangé comme une série à part (Artbook Kenshin) peut rejoindre sa série mère dans le groupe Hors-série. L'appli le propose toute seule quand le nom ressemble à une série existante.
- 🧠 **Choix retenus** : dans Télécharger, « Toujours faire ce choix pour cette série » applique ensuite tout seul remplacer, ajouter les manquants ou ne rien faire. Les règles se suppriment dans ⚙️ Réglages → Général.
- ⚠️ **Nom proche** : envoyer un torrent vers « Breaker » alors que « CØDE BREAKER » existe fait demander dans quelle série le ranger.
- 📄 **ComicInfo.xml plus complet** dans les tomes fabriqués par l'appli : auteur, dessinateur, éditeur, année, nombre de tomes, genres, lien AniList (seulement pour une série identifiée).

## Torrents : vraie copie dans MouFlanga (12 octobre 2026)
- 📋 Les fichiers d'un torrent sont maintenant **copiés** dans la série, au lieu d'être un lien physique vers le fichier de qBittorrent. Ils sont indépendants du torrent : on peut les renommer, les déplacer ou fusionner la série tout de suite.
- Réglage dans ⚙️ Réglages → Connexions → Torrents (coché par défaut). Décoché : lien physique, sans place en plus sur le NAS, mais fichiers bloqués tant que qBittorrent les partage.
- Effacer le torrent et ses fichiers dans qBittorrent ne touche jamais les fichiers de MouFlanga, avec un lien comme avec une copie.

## Fusion de deux séries : choix (12 octobre 2026)
- 🔀 Renommer une série avec le nom d'une série déjà là ouvre une fenêtre de choix au lieu d'un simple OK/Annuler :
  - ➕ ajouter seulement les tomes manquants ;
  - ♻️ tout remplacer (les tomes en double de la série d'arrivée vont à la corbeille, l'état « lu » est gardé) ;
  - ✋ ne rien faire.
- La fenêtre indique les tomes de chaque série et ceux qu'elles ont en commun. Elle prévient quand ce sont deux éditions différentes, et quand les fichiers sont encore partagés par qBittorrent : la fusion est alors refusée avec une explication, au lieu d'une erreur.

## Ré-identification et éditions spéciales (12 octobre 2026)
- 🔄 À la fin d'une ré-identification, la page de la série se recharge toute seule avec les nouvelles infos, même si tu as fermé la fenêtre d'avancement.
- 📚 Éditions spéciales (Perfect, Deluxe, Édition de luxe, Kanzenban…) :
  - Une autre édition d'une série déjà là a son propre dossier, par exemple « Gantz : Perfect Édition » à côté de « Gantz ».
  - Ces séries sont identifiées sous le titre de base : « Gantz : Perfect » est cherchée comme « Gantz », pas comme « Perfect ».
- 🧠 Mémoire des noms : retirer « Édition de luxe » une fois (Cat's Eye) ne fait plus disparaître « Édition » ni les tirets des noms des archives suivantes. C'est ce qui avait transformé « Gantz - Perfect Édition » en « Gantz : Perfect ».

## Sommaire des tomes, résumés et rangement automatique (12 octobre 2026)
- 🔍 **Sommaire lu dans le tome** : pour un tome complet sans liste de chapitres en français, l'appli lit ses premières pages (OCR, tesseract) et trouve la page « Sommaire ». Les chapitres apparaissent dans ⓘ et chacun ouvre le tome à la bonne page. La lecture se lance toute seule à l'ouverture de ⓘ, en arrière-plan, et prend environ une minute. Le bouton « 🔍 Relire le sommaire du tome » la refait. Les sommaires très stylisés (texte blanc sur fond noir, comme Bakuman) restent illisibles.
- 📖 **Résumé du tome** dans ⓘ : celui de Wikipédia, ou sinon la notice Google Books en français.
- 📝 **Résumés de série plus fiables** : une série inconnue d'AniList sous son nom français (« Prisonnier Riku ») est retrouvée par son nom d'origine via MangaUpdates (« Shuujin Riku »). Sans AniList, le résumé vient de Wikipédia, sinon de MangaUpdates. Une série sans résumé est réessayée chaque jour au lieu d'une fois par semaine. Les résumés qui enchaînaient ceux des suites (The Breaker) s'arrêtent à la série.
- 📚 **Tomes de The Breaker** : MangaDex ne prend plus une autre série au titre proche. Un chapitre rangé dans le mauvais tome d'après une ancienne répartition change de tome au rangement suivant.
- 🔄 **Ré-identification complète** : statut et résumé d'abord, puis tomes, fiche et **rangement des chapitres dans leurs tomes**. Chaque étape est affichée.
- 🤖 **Automatique** : une série qui a des chapitres « Hors tome » est re-cherchée tous les 3 jours, en arrière-plan, puis rangée toute seule.
- ✕ **Fiche grisée supprimable** : une série ajoutée (📥 Recherchée) mais encore vide a un bouton ✕ pour retirer sa fiche. Aucun fichier n'est touché.

## Provenance des tomes (9 octobre 2026)
- 🏷 La fenêtre ⓘ d'un tome indique sa **provenance** : l'équipe de scan (lue dans le nom d'origine, ex. « PRiNTER-PapriKa+ ») et l'origine (torrent, rangement).
- Elle est notée au rangement et à l'import d'un torrent, puis ne change plus toute seule.
- ✏️ **Noter la provenance** : tu peux saisir l'équipe et l'origine à la main ; cette note ne sera jamais remplacée automatiquement.

## Lien d'une page pour identifier un hors-série (9 octobre 2026)
- 🔗 Dans la fenêtre 🔎 d'un hors-série, colle le lien d'une page (Glénat, éditeur, boutique) : l'appli lit le titre, l'auteur, l'année et l'éditeur, et tu valides le résultat comme les autres.
- Une page qui refuse la lecture automatique (protection anti-robot) ne déclenche rien : l'appli te le dit et tu saisis les infos à la main.

## Corrections (12 octobre 2026)
- 🗑 Supprimer un hors-série ne plante plus (il est traité comme un fichier entier).
- 🏷 Hors-série : bouton « Renommer » dans la fenêtre 🔎 (change seulement le titre affiché).
- 🚪 Déconnexion possible pour les comptes lecteurs.
- 🔒 Les boutons réservés à l'admin (relance d'identification, couvertures des tomes, univers, identification des hors-série, provenance, couverture) sont cachés aux lecteurs.

## Identification des hors-série (9 octobre 2026)
- 🔎 Chaque hors-série a un bouton 🔎 : l'appli cherche sur AniList, MangaDex et Google Books (avec le nom de la série et de l'auteur), et tu choisis le bon résultat dans la liste.
- ✏️ Si rien ne convient : saisie à la main (titre, année, auteur, lien). « Retirer l'identification » revient au nom du fichier.
- Le titre identifié remplace le nom du fichier dans la liste ; le fichier, lui, n'est jamais renommé.

## Hors-série regroupés (9 octobre 2026)
- 📚 Les hors-série d'une série (HS, Data Book, artbook, one-shot) sont regroupés dans un groupe « Hors-série » en haut de la liste des chapitres, repliable comme un tome. Exemple : One Piece (Blue, Red, Yellow).

## Rapidité et retour (9 octobre 2026)
- ⚡ La bibliothèque s'ouvre plus vite (environ 0,8 s au lieu de 2,2 s) : le cache de lecture des fichiers de tome ne se vide plus à chaque ouverture.
- ↩️ Sur la page des couvertures, « Retour à la série » ramène à la fiche de la série, pas au menu principal.

## Couvertures des tomes (9 octobre 2026)
- 🖼 ⋯ → **Couvertures des tomes** : une page montre, tome par tome, la couverture actuelle et celles trouvées sur MangaDex (en bonne résolution, français en premier).
- Remplacement **une par une** ou **toutes d'un coup** (les anciennes sont gardées). « Retirer le remplacement » revient à la première page du fichier.
- 📷 **Mon image** : envoyer une photo ou une image depuis le téléphone pour un tome précis.
- Le fichier CBZ de chaque tome n'est jamais modifié : les images sont rangées dans « <série>/.couvertures/ ».

## Univers (9 octobre 2026)
- 🌌 Plusieurs œuvres peuvent être regroupées dans un **univers** (ex. Seven Deadly Sins : la série principale, Four Knights, Seven Days, Original Sin, HS). Chaque série garde son dossier, sa fiche et sa progression.
- ⋯ → **🌌 Univers de la série** : nom de l'univers, rang de lecture (1, 2, 3…), description facultative (gardée une fois).
- Filtre **🌌 Univers** dans la bibliothèque, tri **Univers (ordre de lecture)**, et recherche par nom d'univers.
- La fiche ⓘ indique l'univers, le rang de la série et les autres œuvres, dans l'ordre de lecture.

## JoJo et éditeurs (9 octobre 2026)
- 📚 JoJo's Bizarre Adventure : le nombre de tomes attendu est celui de la série complète (131), pas celui de la 8e partie retenue par AniList (27).
- 🏢 L'éditeur de la fiche n'affiche plus les dates entre parenthèses (« J'ai lu · Tonkam »).

## Avancement de la ré-identification (9 octobre 2026)
- 🔄 Relancer l'identification ouvre une fenêtre qui suit chaque étape en direct : cache, tomes, statut AniList, fiche (sources qui ont répondu, éditeur trouvé). Une étape en erreur est signalée sans bloquer les autres ; on peut fermer la fenêtre, le travail continue.

## Sources à la ré-identification et clé Google Books (9 octobre 2026)
- 🔄 Relancer l'identification interroge aussi **MangaUpdates** (éditeurs, auteurs, nombre de volumes) et **Google Books** (éditeur et auteur d'une édition française, plus grand numéro de tome trouvé). La fiche ⓘ indique les sources consultées.
- 🔑 Réglages → **📏 Règles de recherche → 🔑 Sources** : saisie de la clé API Google Books, bouton « Tester » qui la vérifie auprès de Google avant d'enregistrer, et « Retirer la clé ». La clé n'est jamais réaffichée en entier.

## Doublons : ne rien faire (9 octobre 2026)
- 🚫 Troisième choix « Ne rien faire » sur une demande « déjà présent » (Télécharger) : la demande est fermée et ne revient plus.
- 🔕 Une notification n'est envoyée que pour un doublon nouveau ; les doublons refusés ou dont le fichier a disparu ne sont plus signalés.

## Règles de recherche et sources (9 octobre 2026)
- 📏 **Règles de recherche** (menu de la bibliothèque, administrateur) : deux onglets comme dans Sonarr.
  - 🧾 **Profils de version** : un profil refuse les torrents qui ne contiennent pas un de ses mots (« doit contenir »), ou qui contiennent un mot interdit (« ne doit pas contenir »). Il peut se limiter à certaines séries et fixer une taille maximale en Go.
  - 🏷 **Formats personnalisés** : des mots qui ajoutent ou retirent des points ; les torrents avec le plus de points sont proposés en premier.
- 🔤 Tri et recherche par **auteur** et **éditeur** dans la bibliothèque (d'après la fiche de la série).
- ➕ **Ajouter une série** : la recherche interroge aussi **MangaDex** (dont les mangas français) et **MangaUpdates**. Les sources sans réponse sont signalées.
- ✏️ **Saisir un manga à la main** quand il n'est trouvé nulle part : titre, auteur, éditeur et lien vers le site qui le décrit (affiché dans la fiche ⓘ).

## Connexion et liens Telegram (9 octobre 2026)
- 🔗 Un lien ouvert depuis Telegram (« …/#Série ») ouvre bien la fiche demandée après la connexion : le #fragment est reporté dans la page de connexion.

## Lot 1 : identification, éditions, Telegram, bandeau (9 octobre 2026)
- 🔤 Ø traité comme O dans la reconnaissance des noms ; une réécriture (« Code » → « CØDE ») n'apprend plus un mot à retirer.
- 🏷 Les mentions « Édition de luxe », « deluxe », « collector »… sont retirées du nom de la série et affichées sur la fiche.
- 📚 Les doublons d'un rangement à la main gardent le bon chemin après renommage ; une tâche dont les fichiers ont disparu passe en erreur.
- 🔔 Bandeau « N choix à faire » dans la bibliothèque (administrateur).
- 📖 Titres de chapitres cliquables dans la fenêtre ⓘ d'un tome ; accolades parasites retirées.
- 📨 Telegram : noms de torrents sans points (plus de liens faux), lien « Ouvrir dans MouFlanga » explicite.
- 🚫 Plus de propositions de torrents pour une série complète ou déjà en cours de téléchargement.

## Renommage sur dossier seul (9 octobre 2026)
- ✏️ Renommer une série dont les fichiers viennent d'un torrent : seul le dossier est renommé (le NAS refuse de renommer les fichiers partagés avec qBittorrent). Les fichiers gardent leur nom, la progression de lecture suit.

## Relance de l'identification (9 octobre 2026)
- 🔄 **Relancer l'identification** dans le menu ⋯ : efface le cache de la série et refait la recherche (tomes, statut, fiche) avec le nom actuel.
- ✏️ Un renommage relance l'identification tout seul.

## Résolution refaite après remplacement (9 octobre 2026)
- 🔍 Quand des tomes sont remplacés (à la main ou par un torrent), l'analyse de résolution et de source de la fiche est refaite à l'ouverture suivante.

## Choix avant remplacement (8 octobre 2026)
- ❓ **Tomes déjà présents** : un torrent ou un rangement à la main qui contient des tomes déjà là ne remplace plus rien tout seul. La tâche passe « À valider » dans Télécharger, avec deux boutons : remplacer tous les tomes (confirmation, anciens tomes à la corbeille 30 jours) ou ajouter seulement les manquants.
- 🔔 Rappel Telegram à l'arrivée d'une tâche à valider, puis une fois par jour tant qu'il n'y a pas de choix.
- 🗂 Bouton Organiser : les tomes en double sont signalés au lieu d'être laissés en silence.
- ✖ Case « Remplacer les tomes déjà présents » du formulaire de torrent supprimée (remplacée par ce choix).

## Retouches du 7 octobre 2026 (soir)
- ⓘ **Fenêtre d'un tome** : la couverture du tome (première page de son fichier, toucher = grand format) à gauche, titre et sortie en France à droite, titres des chapitres dessous ; plus de résumé (trop long). Les titres français passent avant les titres anglais (« titres en anglais » seulement en dernier recours) ; l'apostrophe doublée (« L''Immortel ») est corrigée.
- ⓘ **Vert ou gris** : vert quand des titres de chapitres existent pour le tome, gris sinon (la fenêtre s'ouvre quand même, avec la couverture).
- 📐 **Couverture de la fiche en taille fixe** (120 × 180) d'une série à l'autre ; titre limité à 3 lignes (complet au toucher) ; ligne d'état raccourcie (« En cours · 15 tomes sortis ») ; source de l'édition avec « ? » orange (devinée) ou « ✓ » vert (sûre).
- ‹ › **Flèches entre séries** : elles parcourent toute la bibliothèque dans l'ordre du tri choisi, même si on est arrivé par une lettre, un filtre ou une recherche.
- 🛡️ **Vérification Japscan** : bandeau « Le site attend ta vérification » et pastille ⚠️ sur « Télécharger » sur toutes les pages ; une fois la vérification passée, retour automatique à la page où tu étais (même si tu l'as ouverte depuis l'alerte Telegram : la dernière page vue est retenue).
- 🛡️ **Captcha Japscan** : la vue de la page Vérification défile toute seule jusqu'au bloc du captcha, bouton « Valider l'ordre » compris.
- 🔍 **Recherche tolérante** : les lettres doublées sont ignorées (« Belzébub » trouve « Beelzebub »).
- 🗑 **Suppression d'une série** : elle n'est plus suivie non plus (avant, elle restait affichée en grisé « Recherchée »).

## 2.0 — Lecteurs, torrents et séries suivies (7 octobre 2026)
- 👥 **Comptes lecteurs** (⚙️ Réglages → Comptes) : lecture seule, vérifiée par le serveur ; progression séparée pour chacun
- 📮 **Demandes de mangas** par les lecteurs (recherche AniList) ; l'admin accepte ou refuse ; Telegram et rappels réglables tant qu'une demande attend
- 🧲 **Torrents** : recherche dans Prowlarr (badges FR, Digital, Intégrale, tomes), envoi à qBittorrent (catégorie « mouflanga » créée toute seule, dossiers NOK → OK comme Radarr/Sonarr), import automatique à la fin, message Telegram ; aussi listés dans l'onglet « En cours »
- ➕ **Séries suivies** comme Sonarr : ajout depuis AniList (ou demande acceptée), affiche grisée « 📥 Recherchée » ; surveillance quotidienne dans Prowlarr : 🆕 tomes absents ou nouveaux, ⬆️ meilleure version (Scan/Web → Digital) ; tout reste à valider à la main, avec rappels
- ⬆️ **Remplacement par une meilleure version** : l'ancien tome va à la corbeille, la lecture reste marquée
- 🏷 **Infos de l'édition** : NFO et archive d'origine gardés à l'import ; résolution et source (Digital, Scan, Web) devinées pour chaque série, corrigeables
- 🔎 **Bibliothèque** : menus cumulables Ma lecture · Parution · Tri (A→Z, Z→A, ajoutées, lues, progression) ; « Il en manque » aussi pour les séries en cours ; ✔ série lue, ⏳ à jour en attente du prochain tome
- ⚙️ **Réglages en onglets** (Général · Dossiers · Connexions · Comptes), communs aux quatre applis
- 🎵 Générique de l'anime (MouFlopening) à écouter et à choisir depuis la fiche ; lecteur : zoom, glisser, doubles pages (entières en paysage), aide
- Noms de séries avec « : » gardés ; import des archives aux noms accentués corrigé ; diverses corrections d'affichage

## Telegram : un sujet par appli
- Alerte Telegram « redémarrage inattendu » : si l'appli a planté ou si le serveur a redémarré, un message part dès qu'elle repart (avec les dernières erreurs du journal en cas de plantage) ; case à cocher dans ⚙️ Réglages
- Messages toujours visibles : quand un message apparaît hors de l'écran après un appui (en haut ou en bas de la page), il s'affiche aussi dans une bulle en bas de l'écran (kit commun `ui/mou-ui.js`)
- ⚙️ Réglages → Alertes Telegram : champ « Sujet du groupe » (groupe Telegram à sujets) et bouton « 🔎 Détecter le groupe et le sujet » ; vide = comportement d'avant (`TELEGRAM_THREAD_ID` dans `data/secrets.env`, propre à MouFlanga)

## Tomes
- Page d'une série : résumé de l'histoire (section « Synopsis » de Wikipédia en français, sinon MangaDex, sinon AniList en anglais), appui pour tout lire ; « ✏️ Renommer la série » dans le menu « ⋯ » (dossier, fichiers de tome, progression et couverture suivent)
- Comptage clair (« 50 tomes », « 43 tomes + 12 chapitres ») ; tomes complets et tomes à chapitres affichés dans l'ordre ; tailles en Go au-delà de 1 000 Mo, Mo arrondis ; pastille « xx à lire » retirée des couvertures
- Pendant un import ou un rangement, la page de la série se met à jour sans remonter en haut et ne te ramène plus dessus si tu vas ailleurs
- Télécharger : les séries trouvées par recherche restent dans la liste ; bouton « 📚 Charger tout le catalogue » (≈ 17 000 séries, 279 pages lues posément en 20 à 30 min, en arrière-plan, gardé un mois, progression et message Telegram) ; liste très longue affichée lettre par lettre
- Import et rangement : progression détaillée sur la page de la série (étape en cours, archive n sur m, tomes écrits, barre de progression)
- Mises à jour : le déploiement automatique attend la fin d'un import, d'un rangement ou d'un téléchargement avant de redémarrer l'appli (adresse interne /api/occupe, réservée au serveur)
- Japscan : séries rangées par volumes (« Volume 22 : FIN », adresse …/volume-22/) reconnues ; un volume téléchargé devient un fichier de tome complet, marqué « déjà téléchargé » si le tome est déjà là (avant, un faux lien piégé « Chapitre 755222 » apparaissait)
- Marque sur chaque couverture : ✅ Fini (série terminée, tout est là), ⚠ Incomplet (terminée mais il manque des tomes ou chapitres), 🔄 En cours, ⏸ En pause ; statut officiel lu sur AniList en arrière-plan (gardé 7 jours) ; la page de la série dit ce qui manque
- Page « 📦 Importer » (bandeau dans la bibliothèque) : les archives .rar/.zip/.7z déposées directement dans le dossier des mangas sont proposées une série par ligne (nom modifiable, archives d'une même série regroupées, série existante complétée) ; « Tout importer » les traite une à une en arrière-plan, message Telegram à la fin
- Import plus malin (appris de 72 vraies archives) : archives et PDF rangés dans l'archive ouverts aussi ; tomes sans le mot « tome » (« MAR.07 », « jojo13 », « volume-1 »), tome écrit dans le nom des images, one-shot, chapitres sans tome rangés ensuite d'après Internet ; suite ou artbook dans la même archive = série à part ; fichiers parasites ignorés ; outil de secours « unar » pour les RAR difficiles
- Téléchargement : bouton « 🔎 Chercher … dans tout Japscan » (ou touche Entrée) pour trouver une série qui n'est pas dans les sorties récentes ; résultats gardés 1 heure
- Téléchargement, étape 1 : une seule ligne par série (la page d'accueil de Japscan donnait plusieurs liens par série, souvent nommés « Chapitre … » ou « OFFICIEL »), en liste alphabétique avec une séparation par lettre, un index des lettres et une recherche (sans tenir compte des accents) ; un appui sur un nom ouvre ses chapitres
- Import : l'extraction des archives échouait sur le NAS (il refuse de redonner aux fichiers leur propriétaire d'origine, simple avertissement pris pour une erreur) ; plus de tentative de couverture sur une archive pas encore importée
- Telegram : sujet de groupe réglable en collant le lien d'un message du sujet (sans détection) ; message clair quand le bot est déjà branché sur une autre application (webhook, ex. Jeedom) ; le sujet « Général » (n° 1) est géré
- Import des séries ajoutées à la main : les grosses archives qui regroupent plusieurs tomes (.rar, .zip, .7z) sont extraites en arrière-plan et donnent un fichier par tome (avec les chapitres quand ils sont dans des dossiers séparés) ; les PDF sont convertis (images d'origine reprises sans perte) ; les originaux vont à la corbeille
- L'appli apprend de tes choix de noms (même dossier → même nom ; mots que tu retires) et met les majuscules (« nanatsu no taizai » → « Nanatsu no Taizai ») ; réglage « Organiser tout seul » dans ⚙️ Réglages
- Série ajoutée à la main (copiée directement dans le dossier des mangas) : bandeau « 🧹 Organiser » sur sa page ; propose un nom propre (« Gintama Integrale T01-77 [FR][CBZ] » → « Gintama », modifiable), range chaque tome complet dans « Tome NN/<Série> - Tome NN.cbz » (simples déplacements) et regroupe les chapitres en tomes ; progression et couverture gardées
- Tomes complets reconnus dans les noms de fichiers (« T01 », « Tome 1 », « Vol. 1 ») : affichés « Tome 01 · chapitres 1 à 8 », tomes manquants signalés, leurs chapitres comptés comme déjà téléchargés ; un tome complet n'est jamais réécrit
- Page d'une série allégée : titre et « ▶ Reprendre » à droite de la couverture ; appui sur la couverture pour la changer (image, MouFloster, automatique) ; « ⋯ » pour tout marquer lu / non lu, ranger en tomes, supprimer ; les chapitres manquants s'affichent tout seuls en une ligne, seulement s'il en manque
- Page d'une série : un appui sur le nom d'un tome ouvre ou ferme sa liste de chapitres (nombre de chapitres et de lus affiché) ; seul le tome en cours de lecture est ouvert au départ
- La répartition des chapitres en tomes est cherchée automatiquement sur Internet : Wikipédia (listes de chapitres, plusieurs mises en page reconnues) puis MangaDex en secours ; gardée 3 jours dans `data/tomes/`
- Rangement : un dossier « Tome NN » par tome avec **un seul .cbz** qui se complète à chaque chapitre téléchargé ; les chapitres pas encore sortis en tome vont dans « Hors tome » et rejoignent leur tome dès qu'il sort ; `ComicInfo.xml` dans chaque tome (lu par Komga, Kavita…)
- Titres : ceux de Japscan, ou ceux de Wikipédia quand Japscan n'en donne pas
- Page d'une série : chapitres groupés par tome ; bouton « 📚 Ranger en tomes » pour les séries déjà téléchargées (les anciens fichiers vont à la corbeille, la progression est gardée)
- Lecteur : passe d'un chapitre à l'autre, et d'un tome à l'autre, sans recharger ; en défilement, bouton « chapitre suivant » en bas ; la position est retenue par chapitre (elle ne bouge pas quand un tome est recomplété)
- Téléchargement : l'étape des tomes n'avait aucun effet ; elle est remplacée par un récapitulatif

## Couverture créée avec MouFloster
- Téléchargement : l'étape « Confirmer les tomes » (qui n'avait aucun effet) est remplacée par un récapitulatif : nombre de chapitres, lesquels, chapitres déjà présents, dossier de rangement
- Alertes Telegram : adresse perso ET adresse locale de l'appli (deux liens dans le message : de l'extérieur et chez soi)
- Deux adresses de MouFloster dans ⚙️ Réglages : réseau local et adresse perso (proxy) ; le bouton prend l'adresse locale quand on est connecté à MouFlanga en local (192.168…), l'adresse perso sinon
- Page d'une série : bouton « 🎨 Créer avec MouFloster » (si l'adresse de MouFloster est réglée) : MouFloster s'ouvre avec la recherche déjà faite, puis propose de revenir ici une fois la couverture envoyée
- ⚙️ Réglages → MouFloster : adresse de MouFloster et **clé API** générée par l'appli (montrée une seule fois, seule son empreinte est gardée) ; les autres applis l'utilisent pour lister les séries et envoyer une couverture (`/api/externe/…`, 10 mauvais essais → blocage 10 minutes)

## Couverture au choix et chapitres manquants
- Page d'une série : bouton « 🖼 Changer la couverture » (choisir une image ou une photo du téléphone, enregistrée en `cover.jpg` dans le dossier de la série) et « ↺ Couverture automatique » pour revenir à la 1re page du 1er chapitre ; l'ancienne couverture va à la corbeille
- Page d'une série : bouton « 🔍 Chapitres manquants » (trous dans la numérotation, ex. « 4–5, 8–9 »)
- Téléchargement : les chapitres déjà dans la bibliothèque sont marqués « ✓ déjà téléchargé » et décochés ; bouton « Cocher les manquants »
- Japscan : le nom de la série ne contient plus le numéro du dernier chapitre (« Dandadan » au lieu de « Dandadan 247 ») ; l'ancien dossier est renommé tout seul au prochain téléchargement, avec la progression de lecture

## Captchas groupés (essai)
- Page « Vérification » : pendant la première passe, elle indique combien de chapitres sont mis de côté et que leurs captchas arriveront à la fin (au lieu de « aucune vérification en attente »)
- Le compteur de captchas ne compte plus que ceux qu'il faut vraiment résoudre (un chapitre mis de côté puis résolu était compté deux fois)
- Nouvelle case « Captchas groupés » dans ⚙️ Réglages → Navigateur du scraper (désactivée par défaut) : les chapitres qui demandent un captcha sont gardés pour la fin du téléchargement, avec une seule alerte Telegram, puis on les fait à la suite
- Onglet « En cours » : nombre de chapitres qui attendent un captcha (avec le lien vers la page Vérification) et, à la fin, nombre total de captchas demandés ; même chiffre dans le rapport, pour comparer les deux modes

## Mémo complet pour Claude Code
- `docs/claude-opt.md` décrit maintenant toute la suite MouFl (la personne, les règles, le serveur, les quatre applis, le kit d'interface partagé, la façon de travailler)
- Il est recopié dans `/opt/CLAUDE.md` à chaque déploiement de MouFlanga et par `scripts/installer-claude-code.sh`, pour que Claude Code lancé sur le serveur connaisse tout dès le départ

## Suppression de mangas
- Alertes Telegram : une alerte part maintenant pour chaque captcha (avant, une alerte Cloudflare faisait taire toutes les suivantes pendant 15 minutes) ; seul le rappel pour une même page reste limité à un par quart d'heure
- Bibliothèque : bouton 🗑 sur chaque chapitre et bouton « Supprimer la série », avec confirmation
- Les fichiers supprimés vont dans un dossier caché `.corbeille` du dossier des mangas (rangés par jour) et sont effacés pour de bon au bout de 30 jours : on peut encore les récupérer en cas d'erreur
- Impossible de supprimer une série pendant son téléchargement ; la progression de lecture des chapitres supprimés est effacée

## Choix du navigateur : Chrome ou Camoufox
- Nouveau panneau « 🧭 Navigateur du scraper » dans ⚙️ Réglages : Google Chrome (par défaut) ou Camoufox (Firefox anti-détection, profil séparé), avec un bouton pour télécharger Camoufox ; si Camoufox ne démarre pas, retour automatique à Chrome
- Chrome : les adresses *.challenges.cloudflare.com sont redirigées vers IPv4 (le serveur n'a pas d'IPv6 et `brunhild.challenges.cloudflare.com` n'existe qu'en IPv6) ; avec Camoufox, la même redirection est écrite dans /etc/hosts si le serveur en a le droit
- Après la vérification, l'appli attend la vraie fiche série (page « Loading… ») avant de chercher les chapitres
- Rapport : historique des échecs réseau du défi, empreinte du navigateur, test DNS et test IPv6
- Téléchargement : l'onglet « ⏳ En cours » fonctionne enfin (liste des téléchargements, avancement, chapitre en cours, bouton Annuler) et reste à jour même après un rechargement de la page ou une vérification Cloudflare
- Pages des chapitres : essai réel réussi (63 pages sur 63, dans le bon ordre de la couverture à « Fin ») ; si le lecteur reste vide juste après un captcha, le chapitre est rechargé une fois au lieu de rendre 0 page
- Tests : deux tests ne dépendent plus des réglages du serveur (jeton Telegram d'une autre appli, dossier des mangas)
- Pages des chapitres : l'appli attend maintenant que toutes les pages annoncées par le lecteur soient arrivées (elle en prenait 4 sur 63 en lisant trop tôt) et « tourne la page » si le chargement s'arrête ; pause de 20 secondes environ entre deux chapitres (réglable avec JAPSCAN_PAUSE) pour limiter les captchas
- Claude Code sur le serveur : script `scripts/installer-claude-code.sh` et mémos `CLAUDE.md` / `docs/claude-opt.md` (règles et état du projet) pour piloter les applis directement depuis le conteneur
- Rapport : section « Carte graphique » (le serveur voit-il /dev/dri, les outils graphiques présents) et rendu WebGL annoncé par le navigateur, pour préparer l'usage de la puce Intel Iris Xe
- Pages des chapitres : elles sont maintenant rangées dans l'ordre où le lecteur les demande (les noms de fichiers du site sont des suites de lettres sans ordre) ; le rapport indique le nombre de pages annoncées et capturées
- Téléchargement : un seul navigateur pour tous les chapitres (au lieu d'un par chapitre) : plus rapide, et le site garde la même session
- Captcha sur téléphone : la capture se recadre automatiquement sur le captcha (zoom), les captures s'enchaînent sans attendre, et le glissement est rejoué d'un seul geste (beaucoup plus rapide)
- Page « Vérification » : on peut maintenant glisser le doigt sur l'image du navigateur du serveur (glisser-déposer), pour remettre en ordre les tranches d'un captcha
- La liste des mangas est gardée 6 heures en mémoire (bouton « 🔄 Actualiser la liste ») et les chapitres d'une série 1 heure : après une vérification, le retour sur la page Télécharger est instantané au lieu de relancer la lecture du site
- Captcha : détection corrigée (Camoufox ne laisse pas lire les variables de la page : on lit maintenant son contenu), ce qui déclenche enfin l'alerte et la page « Vérification »
- Lecteur de chapitres : le site affiche un captcha d'images avant les pages ; l'appli le détecte, met le téléchargement en pause, t'alerte sur Telegram et te laisse le résoudre depuis la page « Vérification » (qui a maintenant des boutons pour faire défiler la page)
- Rapport : description détaillée du lecteur de chapitres (sélecteur de page, boutons, zones de dessin) et essai de passage à la page suivante, pour comprendre comment le site affiche les pages
- Téléchargement : arrêt automatique après 3 chapitres de suite sans aucune page ; lecture des pages telles qu'affichées (canvas ou grandes images) en plus de la capture réseau ; le rapport décrit ce que contient la page du lecteur
- Téléchargement : les boutons « Retour / Suivant » restent collés en bas de l'écran, même au milieu d'une longue liste ; la page recharge maintenant son code à chaque nouvelle version (le navigateur gardait l'ancien, d'où « Tout décocher » sans effet)
- Téléchargement, étape 2 : le bouton « Suivant » restait grisé tant qu'on ne touchait pas une case ; ajout de « Tout cocher », « Tout décocher » et d'une plage « du chapitre … au … », avec le nombre de chapitres sélectionnés
- Fiche série : le site cache la vraie liste sous des leurres (liens cachés, faux « Chapitre 000001 » invisibles) ; l'appli ne lit plus que les éléments réellement visibles de chaque ligne de chapitre
- Fiche série : défilement de la page avant la lecture, et rapport enrichi (familles de liens, première zone « list_chapters », requêtes de données de la page) pour trouver où se cache la liste complète des chapitres

## Vérification Cloudflare à la main et alertes Telegram
- Cloudflare impose une vérification interactive sur les fiches série que le robot ne peut pas passer seul : le téléchargement se met maintenant en pause (10 minutes maximum) et attend l'utilisateur
- Nouvelle page « Vérification » : on voit le navigateur du serveur en direct et on clique dessus (ordinateur ou téléphone) ; le téléchargement reprend dès que c'est passé
- Les clics de vérification passent par la souris de l'écran virtuel (xdotool, installé par le déploiement) : leurs coordonnées d'écran sont cohérentes, ce que le clic d'automatisation ne permet pas et que Cloudflare repère ; retour au clic d'automatisation si xdotool manque ; le scraper tente de l'installer lui-même au premier besoin (une fois par heure au plus)
- Page « Vérification » plus claire : repère vert sur l'endroit du clic, réponse de Cloudflare affichée après chaque clic (titre de la page, autorisation reçue ou non), image plus légère et rafraîchie chaque seconde
- Le rapport de l'appli garde l'historique des vérifications (demande, clics et réponses du site, réussite ou échec) pour comprendre un blocage
- Alerte Telegram envoyée au moment du blocage (une fois toutes les 15 minutes au plus), avec le lien de la page ; bandeau d'avertissement aussi sur la page Télécharger
- Si une autre appli du serveur (sous `/opt`) utilise déjà Telegram, MouFlanga reprend ses réglages tout seul, en lecture seule, sans rien modifier chez elle ; ses propres réglages restent prioritaires
- Reprise Telegram plus large : le jeton est reconnu à sa forme dans les fichiers `.env`, `.json`, `.ini` et `.yml` des autres applis (quel que soit le nom de la clé) ; si l'identifiant manque, il est détecté tout seul à l'envoi
- Le rapport de l'appli contient une section « Telegram » (où l'appli a cherché, quelles clés ont été vues, aucune valeur secrète) ; la même liste est dans ⚙️ Réglages
- Réglages Telegram dans ⚙️ : jeton du bot, détection automatique de l'identifiant, adresse de l'appli, message de test ; le jeton reste dans `data/secrets.env`, n'apparaît jamais dans les journaux et n'est jamais renvoyé à la page
- Le scraper démarre lui-même un écran virtuel (Xvfb) si le service n'en a pas, pour que le navigateur marche aussi depuis l'appli
- Navigateur du scraper : rendu WebGL logiciel et fenêtre adaptée à l'écran virtuel

## Téléchargeur de mangas (Patchright)
- Correction de l'intégration : la liste, les chapitres et le téléchargement fonctionnent de nouveau depuis l'appli (la route des chapitres acceptait GET alors que la page envoie POST)
- L'appli démarre même si Patchright n'est pas installé
- Le service tourne sous écran virtuel (`xvfb-run`) ; le déploiement installe xvfb, Chromium (Patchright) et met à jour le fichier de service
- Attente de la fin du défi Cloudflare sur chaque page ; détection des chapitres propre à la série
- Noms de dossiers et de fichiers nettoyés (plus de `/` ni de `..` venant du site) ; filtre d'images moins agressif
- Contournement de Cloudflare sur les fiches série : profil de navigateur conservé, vrai Google Chrome installé par le déploiement, passage par la page d'accueil, clic automatique sur la case de vérification, fausse identité de navigateur retirée
- Ménage : anciens scripts de test Playwright et documents obsolètes supprimés

## 1.0
- Reconstruction complète de l'appli sur la base commune de la suite MouFl : connexion par identifiant et mot de passe haché, 🩺 Journal de diagnostic, ⚙️ Réglages identiques aux autres applis, explorateur de dossiers
- Bibliothèque par série avec couvertures, recherche, tri, suivi de lecture (chapitres lus, reprise à la page exacte)
- Lecteur : une page à la fois ou défilement, sens manga ou occidental, page entière ou largeur, plein écran, clavier et toucher
- Lecture des `.cbz`, des `.cbr` en ZIP et des vrais `.cbr` en RAR (avec un outil de décompression)
- Déploiement automatique par cron (GitHub vérifié chaque minute), installation en une commande
- Sécurité : lecture seule dans le dossier des mangas, chemins piégés et liens symboliques refusés
- Retrait de l'ancien code de l'appli, qui n'était pas protégé par une connexion
