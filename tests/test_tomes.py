"""Tomes : répartition lue sur Wikipédia, fichiers de tome, rangement d'une série, lecture et téléchargement."""
import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import tomes  # noqa: E402
import tomes_cbz  # noqa: E402


def _jpeg(couleur):
    from PIL import Image
    b = io.BytesIO()
    Image.new("RGB", (40, 60), couleur).save(b, "JPEG")
    return b.getvalue()


def _pages(n, base=0):
    return [_jpeg(((base * 40 + k * 7) % 255, 10, 10)) for k in range(n)]


WIKI_NUMBERED = """
{{Graphic novel list/header}}
{{Graphic novel list
| VolumeNumber = 1
| ChapterList =
{{Numbered list|start = 1
| {{Nihongo|"Love Starts"|x|y}}
| {{Nihongo|"Space Alien"|x|y}}
}}
| ChapterListCol2 =
{{Numbered list|start = 3
| {{Nihongo|"Granny Clash"|x|y}}
}}
| Summary = Résumé
}}
{{Graphic novel list
| VolumeNumber = 2
| ChapterList =
{{Numbered list|start = 4
| "Toilets"
| "Turbo"
}}
}}
<!--{{Graphic novel list
| VolumeNumber = 3
| ChapterList =
{{Numbered list|start = 6
| "Futur"
}}
}}-->
{{Graphic novel list/footer}}

== Chapters not yet in ''tankōbon'' format ==
{{Numbered list|start = 6
| "Nouveau 6"
| "Nouveau 7"
}}

== References ==
"""

WIKI_ETOILES = """
{{Graphic novel list
|VolumeNumber = 1
|ChapterListCol1 =
*1. {{nihongo|"Dream"|夢|Yume}}
*2. "Moving In"
|ChapterListCol2 =
*Days 3: {{Nihongo|"Monster"|x|y}}
}}
{{Graphic novel list
|VolumeNumber = 2
|ChapterList =
* Chapter: 4–6
}}
{{Graphic novel list/footer}}

=== Chapters not yet in ''tankōbon'' format ===
*7. "Origin"
"""

WIKI_DIESES = """
{{Graphic novel list
|VolumeNumber = 1
|ChapterList =
# {{nihongo|"To You"|x|y}}
# {{nihongo|"That Day"|x|y}}
}}
{{Graphic novel list
|VolumeNumber = 2
|ChapterList =
# "Third"
}}
"""


class WikipediaTest(unittest.TestCase):
    def _lire(self, texte):
        with mock.patch.object(tomes, "_pages_wiki", return_value=["List of X chapters"]), \
                mock.patch.object(tomes, "_wiki", return_value={"parse": {"wikitext": texte}}):
            return tomes._wikipedia(["X"])

    def test_listes_numerotees_et_hors_tome(self):
        info = self._lire(WIKI_NUMBERED)
        self.assertEqual(info["tomes"], {1.0: 1, 2.0: 1, 3.0: 1, 4.0: 2, 5.0: 2, 6.0: None, 7.0: None})
        self.assertEqual(info["titres"][3.0], "Granny Clash")
        self.assertEqual(info["titres"][4.0], "Toilets")

    def test_tome_en_commentaire_ignore(self):
        info = self._lire(WIKI_NUMBERED)
        self.assertIsNone(tomes.tome_de(6.0, info))            # le tome 3 « en préparation » est en commentaire

    def test_lignes_etoile_et_plages(self):
        info = self._lire(WIKI_ETOILES)
        self.assertEqual(info["tomes"], {1.0: 1, 2.0: 1, 3.0: 1, 4.0: 2, 5.0: 2, 6.0: 2, 7.0: None})
        self.assertEqual(info["titres"][1.0], "Dream")
        self.assertEqual(info["titres"][3.0], "Monster")

    def test_liste_implicite(self):
        info = self._lire(WIKI_DIESES)
        self.assertEqual(info["tomes"], {1.0: 1, 2.0: 1, 3.0: 2})
        self.assertEqual(info["titres"][2.0], "That Day")

    def test_chapitre_decimal_suit_son_tome(self):
        info = {"tomes": {12.0: 3, 13.0: None}, "titres": {}}
        self.assertEqual(tomes.tome_de(12.5, info), 3)
        self.assertIsNone(tomes.tome_de(13.5, info))
        self.assertIsNone(tomes.tome_de(99.0, info))

    def test_garde_en_memoire(self):
        with tempfile.TemporaryDirectory() as t, mock.patch.object(tomes, "DOSSIER", Path(t)), \
                mock.patch.object(tomes, "_wikipedia", return_value={"source": "Wikipédia", "tomes": {1.0: 1}, "titres": {}}) as w, \
                mock.patch.object(tomes, "_mangadex", return_value=None):
            self.assertEqual(tomes.chercher("Série")["tomes"], {1.0: 1})
            tomes.chercher("Série")
            self.assertEqual(w.call_count, 1)


class FichierTomeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name) / "Serie"

    def tearDown(self):
        self.tmp.cleanup()

    def test_ajout_dans_le_desordre_et_lecture(self):
        f = tomes_cbz.ajouter(self.dir, "Serie", 1, 3.0, "Trois", _pages(2, 3))
        tomes_cbz.ajouter(self.dir, "Serie", 1, 1.0, "Un", _pages(3, 1))
        tomes_cbz.ajouter(self.dir, "Serie", 1, 2.5, "", _pages(1, 2))
        self.assertEqual(f, self.dir / "Tome 01" / "Serie - Tome 01.cbz")
        ch = tomes_cbz.chapitres(f)
        self.assertEqual([(c["num"], c["titre"], c["debut"], c["nb"]) for c in ch],
                         [(1.0, "Un", 0, 3), (2.5, "", 3, 1), (3.0, "Trois", 4, 2)])
        with zipfile.ZipFile(f) as zf:
            self.assertIn("ComicInfo.xml", zf.namelist())
            self.assertIn("<Volume>1</Volume>", zf.read("ComicInfo.xml").decode())

    def test_remplacer_puis_retirer(self):
        f = tomes_cbz.ajouter(self.dir, "Serie", None, 5.0, "A", _pages(2))
        tomes_cbz.ajouter(self.dir, "Serie", None, 5.0, "B", _pages(4))
        self.assertEqual([(c["titre"], c["nb"]) for c in tomes_cbz.chapitres(f)], [("B", 4)])
        self.assertEqual(f.parent.name, "Hors tome")
        self.assertEqual(tomes_cbz.retirer(f, {5.0}), 0)
        self.assertFalse(f.exists())
        self.assertFalse(f.parent.exists())

    def test_nettoyer_titre(self):
        n = tomes_cbz.nettoyer_titre
        self.assertEqual(n("​Chapitre 3: La vieille"), "La vieille")
        self.assertEqual(n("003 - ​Chapitre 3 La vieille et la vielle"), "La vieille et la vielle")
        self.assertEqual(n("Chapitre 12"), "")
        self.assertEqual(n("Un titre"), "Un titre")


class BibliothequeTest(unittest.TestCase):
    """Série téléchargée « un fichier par chapitre », rangée en tomes, puis lue."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        self.root = t / "mangas"
        for n in (1, 2, 3, 4, 6):
            p = self.root / "Serie" / f"{n:03d} - ​Chapitre {n} Titre {n}.cbz"
            p.parent.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(p, "w") as z:
                for k, d in enumerate(_pages(2, n), 1):
                    z.writestr(f"page_{k:03d}.jpg", d)
        os.environ["MANGA_DIR"] = str(self.root)
        sys.modules.pop("app", None)
        import app as A
        self.A = A
        A.MANGA_DIR = self.root
        A.PROGRESS_FILE = t / "progress.json"
        A.CHOIX = t / "choix.json"                       # pas la vraie mémoire des choix
        A.RESUMES = t / "resumes.json"                   # ni les vrais résumés écrits à la main
        A.PROGRESS_FILE.write_text(json.dumps({"Serie": {
            "current": "Serie/003 - ​Chapitre 3 Titre 3.cbz", "page": 1,
            "read": ["Serie/001 - ​Chapitre 1 Titre 1.cbz", "Serie/002 - ​Chapitre 2 Titre 2.cbz"]}}))
        self._env = {k: os.environ.get(k) for k in ("APP_USER", "APP_PASSWORD_HASH")}
        os.environ.update(APP_USER="test", APP_PASSWORD_HASH="x")
        self.client = A.app.test_client()
        import auth
        with self.client.session_transaction() as sess:
            sess["u"], sess["f"] = "test", auth._fingerprint()
        self.info = {"source": "test", "tomes": {1.0: 1, 2.0: 1, 3.0: 2, 4.0: 2, 5.0: None, 6.0: None}, "titres": {5.0: "Wiki 5"}}

    def tearDown(self):
        for k, v in self._env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def test_rangement_et_progression(self):
        self.assertEqual(self.A._ranger_en_tomes("Serie", self.info), 5)
        noms = sorted(str(p.relative_to(self.root / "Serie")) for p in (self.root / "Serie").rglob("*.cbz"))
        self.assertEqual(noms, ["Hors tome/Serie - Hors tome.cbz", "Tome 01/Serie - Tome 01.cbz", "Tome 02/Serie - Tome 02.cbz"])
        self.assertEqual(len(list((self.root / ".corbeille").rglob("*.cbz"))), 5)    # anciens fichiers gardés 30 jours
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual([c["key"] for c in s["chapters"]], ["#1", "#2", "#3", "#4", "#6"])
        self.assertEqual([c["groupe"] for c in s["chapters"]], ["Tome 01", "Tome 01", "Tome 02", "Tome 02", "Hors tome"])
        self.assertEqual(s["chapters"][2]["title"], "Chapitre 3 : Titre 3")
        self.assertEqual([c["read"] for c in s["chapters"]], [True, True, False, False, False])
        self.assertEqual((s["current"], s["page"]), ("#3", 1))                         # position gardée
        self.assertEqual(s["manquants"], ["5"])
        self.assertFalse(s["a_ranger"])

    def test_lecture_d_un_chapitre_dans_le_tome(self):
        self.A._ranger_en_tomes("Serie", self.info)
        c4 = next(c for c in self.client.get("/api/series?id=Serie").json["chapters"] if c["key"] == "#4")
        self.assertEqual((c4["debut"], c4["nb"]), (2, 2))
        page = self.client.get(f"/api/page?path={c4['path']}&n={c4['debut']}").data
        self.assertEqual(page, _pages(2, 4)[0])
        self.assertTrue(self.client.post("/api/progress", json={"series": "Serie", "path": "#4", "page": 1}).json["ok"])
        self.assertEqual(self.client.post("/api/progress", json={"series": "Serie", "path": "#x"}).status_code, 400)

    def test_position_enregistree_pour_un_numero_repete_dans_un_autre_tome(self):
        """20th Century Boys : les chapitres repartent à 1 dans chaque tome, clé « #3@Tome 06 » : la page doit être gardée."""
        self.A._ranger_en_tomes("Serie", self.info)
        vraies = self.A._entrees
        def entrees(files):
            es = vraies(files)
            es[-1]["key"] = "#4@Tome 02"
            return es
        with mock.patch.object(self.A, "_entrees", entrees):
            self.assertTrue(self.client.post("/api/progress", json={"series": "Serie", "path": "#4@Tome 02", "page": 15}).json["ok"])
            self.assertEqual(self.client.post("/api/progress", json={"series": "Serie", "path": "#9@Tome 02"}).status_code, 400)
            s = self.client.get("/api/series?id=Serie").json
        self.assertEqual((s["current"], s["page"]), ("#4@Tome 02", 15))

    def test_marquer_tout_un_tome_lu_puis_non_lu(self):
        """Coche « tout le tome » : plusieurs chapitres d'un coup (paths), les autres tomes ne bougent pas."""
        self.A._ranger_en_tomes("Serie", self.info)
        r = self.client.post("/api/mark", json={"series": "Serie", "paths": ["#3", "#4"], "read": True})
        self.assertTrue(r.json["ok"])
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual([c["read"] for c in s["chapters"]], [True, True, True, True, False])
        self.client.post("/api/mark", json={"series": "Serie", "paths": ["#3", "#4"], "read": False})
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual([c["read"] for c in s["chapters"]], [True, True, False, False, False])

    def test_position_gardee_quand_le_tome_est_recomplete(self):
        self.A._ranger_en_tomes("Serie", self.info)
        self.client.post("/api/progress", json={"series": "Serie", "path": "#4", "page": 1})
        # Le chapitre 6 sort en tome 2 : il quitte « Hors tome » et rejoint le tome 2
        self.info["tomes"][6.0] = 2
        self.A._ranger_en_tomes("Serie", self.info)
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual([c["groupe"] for c in s["chapters"]], ["Tome 01", "Tome 01", "Tome 02", "Tome 02", "Tome 02"])
        self.assertFalse((self.root / "Serie" / "Hors tome").exists())
        self.assertEqual((s["current"], s["page"]), ("#4", 1))

    def test_chapitre_mal_place_change_de_tome(self):
        """The Breaker : tomes faits d'après une mauvaise répartition ; la bonne (re-identification) déplace les chapitres."""
        self.A._ranger_en_tomes("Serie", self.info)
        self.info["tomes"].update({2.0: 2, 6.0: 2})
        self.A._ranger_en_tomes("Serie", self.info)
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual([(c["key"], c["groupe"]) for c in s["chapters"]],
                         [("#1", "Tome 01"), ("#2", "Tome 02"), ("#3", "Tome 02"), ("#4", "Tome 02"), ("#6", "Tome 02")])
        c2 = next(c for c in s["chapters"] if c["key"] == "#2")
        self.assertEqual(self.client.get(f"/api/page?path={c2['path']}&n={c2['debut']}").data, _pages(2, 2)[0])
        self.assertFalse(self.A._a_ranger("Serie"))

    def test_supprimer_un_chapitre_du_tome(self):
        self.A._ranger_en_tomes("Serie", self.info)
        r = self.client.post("/api/delete", json={"series": "Serie", "path": "#3"})
        self.assertTrue(r.json["ok"], r.json)
        keys = [c["key"] for c in self.client.get("/api/series?id=Serie").json["chapters"]]
        self.assertEqual(keys, ["#1", "#2", "#4", "#6"])
        self.assertTrue(list((self.root / ".corbeille").rglob("Chapitre 3.cbz")))

    def test_deja_telecharges_par_numero(self):
        self.A._ranger_en_tomes("Serie", self.info)
        marques = self.A._marquer_deja([{"title": "x", "chapter_id": "4"}, {"title": "y", "chapter_id": "5"}], "Serie")
        self.assertEqual([c["deja"] for c in marques], [True, False])


class TelechargementTomesTest(unittest.TestCase):
    def test_chapitre_range_dans_son_tome(self):
        import japscan_scraper as js
        with tempfile.TemporaryDirectory() as t:
            dossier = Path(t) / "Serie"
            sc = js.JapscanScraper(dossier)

            class Faux:
                async def __aenter__(self):
                    return object()

                async def __aexit__(self, *a):
                    return False

            async def ouvrir(p):
                return ("n", "c")

            async def fermer(s):
                pass

            async def lire(url, **kw):
                return _pages(3)
            chapitres = [{"title": "​Chapitre 2: Deux", "url": "u/2/", "chapter_id": "2", "num": 2},
                         {"title": "Chapitre 9", "url": "u/9/", "chapter_id": "9", "num": 3}]
            info = {"source": "test", "tomes": {2.0: 1, 9.0: None}, "titres": {9.0: "Titre wiki"}}
            with mock.patch.object(sc, "_ouvrir_session", ouvrir), mock.patch.object(sc, "_fermer_session", fermer), \
                    mock.patch.object(js, "async_playwright", lambda: Faux()), \
                    mock.patch.object(sc, "download_chapter_pages", lire), mock.patch.dict(os.environ, {"JAPSCAN_PAUSE": "0"}):
                sc.download_manga_sync("tt", "Serie", chapitres, preparer=lambda: info)
            self.assertEqual(js.download_jobs["tt"]["status"], "completed")
            t1 = tomes_cbz.chapitres(dossier / "Tome 01" / "Serie - Tome 01.cbz")
            hors = tomes_cbz.chapitres(dossier / "Hors tome" / "Serie - Hors tome.cbz")
            self.assertEqual([(c["num"], c["titre"], c["nb"]) for c in t1], [(2.0, "Deux", 3)])
            self.assertEqual([(c["num"], c["titre"]) for c in hors], [(9.0, "Titre wiki")])


if __name__ == "__main__":
    unittest.main()


class OrganiserTest(BibliothequeTest):
    """Série ajoutée à la main, avec des tomes complets au nom encombré."""

    def setUp(self):
        super().setUp()
        self.vrac = self.root / "Gintama Integrale T01-03 [eBooks officiels][FR][CBZ]"
        for t in (1, 2, 4):
            p = self.vrac / f"Gintama T{t:02d} (Sorachi) (2007) [Digital-1700] [Manga FR].cbz"
            p.parent.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(p, "w") as z:
                for k, d in enumerate(_pages(3, t), 1):
                    z.writestr(f"{k:03d}.jpg", d)
        (self.vrac / "cover.jpg").write_bytes(_jpeg((1, 2, 3)))
        ancien = self.vrac.name + "/Gintama T02 (Sorachi) (2007) [Digital-1700] [Manga FR].cbz"
        data = json.loads(self.A.PROGRESS_FILE.read_text())
        data[self.vrac.name] = {"current": ancien, "page": 7, "read": [self.vrac.name + "/Gintama T01 (Sorachi) (2007) [Digital-1700] [Manga FR].cbz"]}
        self.A.PROGRESS_FILE.write_text(json.dumps(data))

    def test_plan_propose(self):
        s = self.client.get("/api/series?id=" + self.vrac.name).json
        self.assertEqual({k: s["organiser"][k] for k in ("nom", "tomes", "a_deplacer", "chapitres", "premier_tome", "dernier_tome", "archives", "pdf")},
                         {"nom": "Gintama", "tomes": 3, "a_deplacer": 3, "chapitres": 0, "premier_tome": 1, "dernier_tome": 4,
                          "archives": 0, "pdf": 0})
        self.assertEqual([c["title"] for c in s["chapters"]], ["Tome 01", "Tome 02", "Tome 04"])
        self.assertEqual((s["type_manquants"], s["manquants"]), ("tomes", ["3"]))

    def test_nom_valide_et_fichiers_du_torrent_ne_redemandent_rien(self):
        """Série nommée « Gantz » par toi, tomes déjà dans « Tome NN » mais nommés « Gantz : Perfect - Tome NN » : pas d'encart."""
        serie = self.root / "Gantz"
        for t in (1, 2):
            p = serie / f"Tome {t:02d}" / f"Gantz : Perfect - Tome {t:02d}.cbz"
            p.parent.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(p, "w") as z:
                for k, d in enumerate(_pages(3, t), 1):
                    z.writestr(f"{k:03d}.jpg", d)
        self.A._write_json(self.A.CHOIX, [{"dossier": "Gantz : Perfect", "propose": "Gantz : Perfect", "choisi": "Gantz"}])
        self.assertIsNone(self.A._plan_organiser("Gantz", [f for f in serie.rglob("*.cbz")]))

    def test_volumes_de_l_edition_lus_dans_le_nom(self):
        import edition
        self.assertEqual(edition.volumes_du_titre("Gantz - Perfect Édition (01-18) (Oku) (2017) [Digital-1920u] (PapriKa+)"), 18)
        self.assertEqual(edition.volumes_du_titre("Bleach T01-T74"), 74)
        self.assertIsNone(edition.volumes_du_titre("Serie (2017-2019)"))
        self.assertEqual(edition.edition_du_titre("Gantz - Perfect Édition (01-18)"), "Perfect édition")

    def test_corriger_les_chapitres_a_la_main(self):
        import edition
        infos = edition.lire(self.root / "Serie")
        infos["sommaires"] = {"1": {"chapitres": [{"num": 1.0, "titre": "Les deux", "page": 5, "image": 9},
                                                  {"num": 2.0, "titre": "€} Lawvaleur de la vie", "page": 59, "image": 63}]}}
        edition.ecrire(self.root / "Serie", infos)
        r = self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Les deux alchimistes\n2. La valeur de la vie\n3 - Nouveau"})
        self.assertTrue(r.json["ok"], r.json)
        som = edition.lire(self.root / "Serie")["sommaires"]["1"]
        self.assertTrue(som["manuel"])
        self.assertEqual([(c["num"], c["titre"]) for c in som["chapitres"]], [(1.0, "Les deux alchimistes"), (2.0, "La valeur de la vie"), (3.0, "Nouveau")])
        self.assertEqual(som["chapitres"][1]["image"], 63)               # le lien de lecture est gardé
        r = self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Les deux alchimistes @10\n2. La valeur de la vie @70"})
        som = edition.lire(self.root / "Serie")["sommaires"]["1"]
        self.assertEqual([c["image"] for c in som["chapitres"]], [9, 69])    # « @10 » = 10e page du lecteur = image 9
        r = self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Les deux alchimistes @10\n2. La valeur de la vie @"})
        self.assertEqual(edition.lire(self.root / "Serie")["sommaires"]["1"]["chapitres"][1]["titre"], "La valeur de la vie")
        mauvais = self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "pas de numéro"})
        self.assertEqual(mauvais.status_code, 400)
        double = self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. A\n1. B"})
        self.assertEqual(double.status_code, 400)

    def test_chapitres_saisis_a_la_main_jamais_remplaces_par_la_lecture(self):
        import edition
        import sommaire
        self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Mon titre\n2. Autre titre"})
        pris = {}
        vrai, vraies_pages = sommaire.lancer, self.A.archives.pages
        self.A.archives.pages = lambda c: []
        sommaire.lancer = lambda n, t, c, lire, nb, enreg, **k: pris.setdefault("enreg", enreg)
        try:
            self.A._lire_sommaire("Serie", 1, {"path": "Serie/x.cbz"})
            pris["enreg"]({"chapitres": [{"num": 1.0, "titre": "OCR n'importe quoi"}, {"num": 2.0, "titre": "gl AourrEs"}], "version": 99})
        finally:
            sommaire.lancer, self.A.archives.pages = vrai, vraies_pages
        som = edition.lire(self.root / "Serie")["sommaires"]["1"]
        self.assertEqual([c["titre"] for c in som["chapitres"]], ["Mon titre", "Autre titre"])

    def test_enregistrer_ne_valide_pas_et_le_tome_valide_n_est_jamais_relu(self):
        import edition
        import sommaire
        self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Mon titre @5"})
        som = edition.lire(self.root / "Serie")["sommaires"]["1"]
        self.assertTrue(som["saisie"])
        self.assertNotIn("valide_le", som)                               # enregistré seulement : pas encore validé
        self.client.post("/api/tome/valider", json={"series": "Serie", "tome": 1})
        self.assertTrue(edition.lire(self.root / "Serie")["sommaires"]["1"]["valide_le"])
        self.client.post("/api/tome/chapitres", json={"series": "Serie", "tome": 1, "texte": "1. Mon titre @6"})
        self.assertNotIn("valide_le", edition.lire(self.root / "Serie")["sommaires"]["1"])   # modifié : à revalider
        # tome validé (titres identiques à Wikipédia, ancienne version du lecteur) : aucune relecture, aucun changement
        infos = edition.lire(self.root / "Serie")
        infos["sommaires"]["1"] = {"chapitres": [{"num": 1.0, "titre": "Mon titre", "image": 4}], "manuel": True,
                                   "valide_le": "2026-10-13", "version": 1}
        edition.ecrire(self.root / "Serie", infos)
        lance = []
        vrai = self.A._lire_sommaire
        self.A._lire_sommaire = lambda *a, **k: lance.append(a)
        try:
            self.A._sommaire_du_tome("Serie", 1, {"chapitres": ["1. Mon titre"]})
        finally:
            self.A._lire_sommaire = vrai
        self.assertEqual(lance, [])
        pris = {}
        vrai, vraies_pages = sommaire.lancer, self.A.archives.pages
        self.A.archives.pages = lambda c: []
        sommaire.lancer = lambda n, t, c, lire, nb, enreg, **k: pris.setdefault("enreg", enreg)
        try:
            self.A._lire_sommaire("Serie", 1, {"path": "Serie/x.cbz"})
            pris["enreg"]({"chapitres": [{"num": 1.0, "titre": "Mon titre", "image": 9}], "version": 99})
        finally:
            sommaire.lancer, self.A.archives.pages = vrai, vraies_pages
        self.assertEqual(edition.lire(self.root / "Serie")["sommaires"]["1"]["chapitres"][0]["image"], 4)

    def test_valider_les_chapitres_lus_automatiquement(self):
        import edition
        infos = edition.lire(self.root / "Serie")
        infos["sommaires"] = {"1": {"chapitres": [{"num": 1.0, "titre": "Début", "page": 5, "image": 8}], "decalage": 3}}
        edition.ecrire(self.root / "Serie", infos)
        sans = self.client.post("/api/tome/valider", json={"series": "Serie", "tome": 2})
        self.assertEqual(sans.status_code, 400)                          # rien de lu pour ce tome
        r = self.client.post("/api/tome/valider", json={"series": "Serie", "tome": 1})
        self.assertTrue(r.json["ok"], r.json)
        som = edition.lire(self.root / "Serie")["sommaires"]["1"]
        self.assertTrue(som["manuel"])                                    # validé : une relecture demandera confirmation
        self.assertTrue(som["valide_le"])
        self.assertEqual(som["chapitres"][0]["image"], 8)                 # les pages ne sont pas touchées

    def test_chapitres_ecrits_dans_le_fichier(self):
        import signets
        f = self.root / "Tome complet.cbz"
        with zipfile.ZipFile(f, "w", zipfile.ZIP_STORED) as z:
            for k, d in enumerate(_pages(2, 7), 1):
                z.writestr(f"{k:03d}.jpg", d)
            z.writestr("ComicInfo.xml", "<ComicInfo><Series>X</Series></ComicInfo>")
        chap = [{"num": 1.0, "titre": "Début", "image": 0}, {"num": 2.0, "titre": "Suite", "image": 1}, {"num": 3.0, "titre": "Sans page", "image": None}]
        dest = self.root / "copie.cbz"
        self.assertEqual(signets.ecrire(f, chap, dest), 2)
        with zipfile.ZipFile(dest) as z:
            self.assertIn("001.jpg", z.namelist())
            self.assertNotIn("chapitres.json", z.namelist())                 # jamais : ce nom est réservé aux tomes assemblés par l'appli
            self.assertIn("<Series>X</Series>", z.read("ComicInfo.xml").decode())
        self.assertEqual([(c["num"], c["titre"], c["image"]) for c in signets.lire(dest)], [(1.0, "Début", 0), (2.0, "Suite", 1)])

    def test_integrale_remplace_aussi_les_tomes_absents(self):
        serie = self.root / "Serie"
        for t in (1, 2, 19):
            p = serie / f"Tome {t:02d}" / f"Serie - Tome {t:02d}.cbz"
            p.parent.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(p, "w") as z:
                z.writestr("001.jpg", _pages(2, t)[0])
        A = self.A
        self.assertEqual(A._tomes_hors_integrale("Serie", "Serie.Perfect.INTEGRALE.Arakawa.2020", {1, 2}), set())   # pas de N tomes annoncé
        self.assertEqual(A._tomes_hors_integrale("Serie", "Serie - Perfect Édition (01-02) (Oku)", {1, 2}), {19})
        self.assertEqual(A._tomes_hors_integrale("Serie", "Serie - Perfect Édition (01-03) (Oku)", {1, 2}), set())  # tome 3 manque : rien retiré
        self.assertEqual(A._tomes_hors_integrale("Serie", "Serie - Tome 01 (2005) [Digital]", {1}), set())            # pas une intégrale

    def test_organiser(self):
        with mock.patch.object(tomes, "chercher", return_value=None):
            r = self.client.post("/api/organiser", json={"series": self.vrac.name, "nom": "Gintama"})
        self.assertEqual(r.json, {"ok": True, "id": "Gintama"})
        self.assertFalse(self.vrac.exists())
        g = self.root / "Gintama"
        self.assertEqual(sorted(str(p.relative_to(g)) for p in g.rglob("*") if p.is_file() and not p.name.startswith(".")),
                         ["Tome 01/Gintama - Tome 01.cbz", "Tome 02/Gintama - Tome 02.cbz",
                          "Tome 04/Gintama - Tome 04.cbz", "cover.jpg"])
        s = self.client.get("/api/series?id=Gintama").json
        self.assertIsNone(s["organiser"])
        self.assertEqual((s["current"], s["page"]), ("Gintama/Tome 02/Gintama - Tome 02.cbz", 7))
        self.assertEqual([c["read"] for c in s["chapters"]], [True, False, False])
        self.assertTrue(s["cover_perso"])

    def test_nom_deja_pris(self):
        r = self.client.post("/api/organiser", json={"series": self.vrac.name, "nom": "Serie"})
        self.assertEqual(r.status_code, 409)
        self.assertTrue(self.vrac.exists())

    def test_tome_complet_jamais_reecrit(self):
        with mock.patch.object(tomes, "chercher", return_value=None):
            self.client.post("/api/organiser", json={"series": self.vrac.name, "nom": "Gintama"})
        complet = self.root / "Gintama" / "Tome 01" / "Gintama - Tome 01.cbz"
        avant = complet.read_bytes()
        with self.assertRaises(FileExistsError):
            tomes_cbz.ajouter(self.root / "Gintama", "Gintama", 1, 3.0, "", _pages(1))
        self.assertEqual(complet.read_bytes(), avant)

    def test_chapitres_couverts_par_un_tome_complet(self):
        with mock.patch.object(tomes, "chercher", return_value=None):
            self.client.post("/api/organiser", json={"series": self.vrac.name, "nom": "Gintama"})
        with mock.patch.object(tomes, "_charger", return_value={"tomes": {1.0: 1, 2.0: 1, 3.0: 2, 9.0: 5}}):
            self.A._MEMO_ENTREES.clear()                    # la mémoire des chapitres ne connaît pas la fiche simulée
            s = self.client.get("/api/series?id=Gintama").json
            self.assertEqual((s["chapters"][0]["title"], s["chapters"][0]["sous"]), ("Tome 01", "Chapitres 1 à 2"))
            marques = self.A._marquer_deja([{"chapter_id": "2"}, {"chapter_id": "9"}], "Gintama")
        self.assertEqual([c["deja"] for c in marques], [True, False])


class ImportTest(BibliothequeTest):
    """Archives de plusieurs tomes et PDF ajoutés à la main."""

    def _attendre(self, nom):
        import time
        for _ in range(200):
            if not (self.A._RANGEMENTS.get(nom) or {}).get("en_cours"):
                return self.A._RANGEMENTS.get(nom)
            time.sleep(0.05)
        self.fail("import trop long")

    def setUp(self):
        super().setUp()
        self.A.LOT_MIN = 1                                # dans les tests, toute archive .zip est un « paquet »
        d = self.root / "nanatsu no taizai"
        d.mkdir()
        with zipfile.ZipFile(d / "nanatsu no taizai.zip", "w") as z:
            z.writestr("Nanatsu No Taizai Tome 29/00.png", _jpeg((9, 9, 9)))          # couverture hors chapitre
            for ch in (232, 233):
                for k in (1, 2):
                    z.writestr(f"Nanatsu No Taizai Tome 29/{ch}/{ch}-{k:03d}.png", _jpeg((ch % 255, k, 0)))
            for k in (1, 2, 3):
                z.writestr(f"Nanatsu No Taizai Tome 30/Nanatsu.Tome 30.P{k:03d}.jpg", _jpeg((k, 30, 0)))
        import pymupdf
        g = self.root / "Gamaran" / "Gamaran.T01.FRENCH.HYBRiD.eBook-X"
        g.mkdir(parents=True)
        doc = pymupdf.open()
        for k in range(3):
            page = doc.new_page(width=300, height=450)
            page.insert_image(page.rect, stream=_jpeg((k * 50, 0, 0)))
        doc.save(g / "Gamaran.T01.FRENCH.HYBRiD.eBook-X.pdf")

    def test_reconnaissance(self):
        import importer
        self.assertEqual([importer.numero_tome(n) for n in ("Kenichi.t01-29", "Toriko.Tome.38", "tome 07", "Chapitre 3")],
                         [None, 38, 7, None])
        s = self.client.get("/api/series?id=nanatsu no taizai").json
        self.assertEqual(s["organiser"]["nom"], "Nanatsu no Taizai")
        self.assertEqual(s["organiser"]["archives"], 1)
        self.assertTrue(s["chapters"][0]["a_importer"])
        self.assertEqual(self.client.get("/api/series?id=Gamaran").json["organiser"]["pdf"], 1)

    def test_archive_de_tomes(self):
        r = self.client.post("/api/organiser", json={"series": "nanatsu no taizai", "nom": "Nanatsu no Taizai"})
        self.assertTrue(r.json["ok"], r.json)
        with mock.patch.object(tomes, "chercher", return_value=None):
            etat = self._attendre("Nanatsu no Taizai")
        self.assertIn("2 tome(s) importé(s)", etat["message"])
        s = self.client.get("/api/series?id=Nanatsu no Taizai").json
        self.assertEqual([(c["title"], c.get("nb")) for c in s["chapters"]],
                         [("Chapitre 232", 3), ("Chapitre 233", 2), ("Tome 30", None)])  # couverture en tête du 232
        self.assertFalse(list((self.root / "Nanatsu no Taizai").glob("*.zip")))     # original à la corbeille
        self.assertTrue(list((self.root / ".corbeille").rglob("nanatsu no taizai.zip")))
        self.assertFalse((self.root / "Nanatsu no Taizai" / ".import").exists())

    def test_pdf(self):
        with mock.patch.object(tomes, "chercher", return_value=None):
            self.client.post("/api/organiser", json={"series": "Gamaran", "nom": "Gamaran"})
            self._attendre("Gamaran")
        f = self.root / "Gamaran" / "Tome 01" / "Gamaran - Tome 01.cbz"
        self.assertEqual(len(__import__("archives").pages(f)), 3)
        self.assertEqual(sorted(p.name for p in (self.root / "Gamaran").iterdir()), ["Tome 01"])   # dossier du PDF vidé

    def test_apprend_des_choix(self):
        self.A._noter_choix("Toriko [Scan-FR]", "Toriko Scan", "Toriko")
        self.assertEqual(self.A._appris("Autre", "One Piece Scan"), "One Piece")          # mot que tu retires
        self.assertEqual(self.A._appris("Toriko [Scan-FR]", "peu importe"), "Toriko")       # même dossier, même nom

    def test_organisation_automatique(self):
        with mock.patch.dict(os.environ, {"ORGANISER_AUTO": "1"}), mock.patch.object(tomes, "chercher", return_value=None):
            self.A._AUTO["dernier"] = 0
            self.client.get("/api/library")
            nom = next(n for n in self.A._RANGEMENTS)
            self._attendre(nom)
        self.assertIn(nom, ("Gamaran", "Nanatsu no Taizai"))


class CasArchivesTest(unittest.TestCase):
    """Formats rencontrés dans de vraies archives."""

    def _archive(self, dossier, noms):
        p = Path(dossier) / "x.zip"
        with zipfile.ZipFile(p, "w") as z:
            for n in noms:
                z.writestr(n, _jpeg((len(n) % 255, 0, 0)))
        return p

    def test_suite_dans_la_meme_archive(self):
        import importer
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            lot = self._archive(t, ["20th-century-boys/Tome.01/001.jpg", "20th-century-boys/Tome.01/002.jpg",
                                    "20th-century-boys/Tome.02/001.jpg", "21st-century-boys/volume-1/001.jpg"])
            serie = t / "20th Century Boys"
            serie.mkdir()
            crees = importer.importer_lot(lot, serie, "20th Century Boys", {})
            self.assertEqual(sorted(str(c.relative_to(t)) for c in crees),
                             ["20th Century Boys/Tome 01/20th Century Boys - Tome 01.cbz",
                              "20th Century Boys/Tome 02/20th Century Boys - Tome 02.cbz",
                              "21st Century Boys/Tome 01/21st Century Boys - Tome 01.cbz"])

    def test_numero_sans_le_mot_tome_et_parentheses(self):
        import importer
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            lot = self._archive(t, ["MAR/MAR.07/a.jpg", "MAR/MAR.08/a.jpg", "tome 01 (ch. 01 - 07)/b.jpg"])
            importer.extraire(lot, t / "x")
            series, _ = importer.repartir(t / "x")
            # numéros à la suite (1 et 7-8) : une seule série
            self.assertEqual({p: sorted(v) for p, v in series.items()}, {"": [1, 7, 8]})

    def _repartir(self, noms, fichiers_en_plus=()):
        import importer
        t = Path(self.tmp.name) / "r"
        if t.exists():
            import shutil
            shutil.rmtree(t)
        t.mkdir(parents=True)
        lot = self._archive(t.parent, noms)
        importer.extraire(lot, t)
        importer.deplier(t)
        return importer.repartir(t)

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def test_one_shot_et_tome_dans_le_nom_des_images(self):
        series, _ = self._repartir(["Jaco/Jaco.p001.jpg", "Jaco/Jaco.p002.jpg"])
        self.assertEqual({k: sorted(v) for k, v in series.items()}, {"": [1]})
        series, _ = self._repartir(["Side/Side story.Tome 02.P001.jpg"])
        self.assertEqual({k: sorted(v) for k, v in series.items()}, {"": [2]})

    def test_chapitres_sans_tome_et_plages(self):
        series, _ = self._repartir(["green/001/1_01.jpg", "green/002/2_01.jpg"])
        self.assertEqual(sorted(series[""][None]["chapitres"]), [1.0, 2.0])          # « Hors tome »
        import importer
        self.assertIsNone(importer._tome_souple("the breaker 01 à 10"))

    def test_archives_et_pdf_interieurs(self):
        import importer, pymupdf
        t = Path(self.tmp.name)
        interieur = t / "Slam Dunk - T02.zip"
        with zipfile.ZipFile(interieur, "w") as z:
            z.writestr("p1.jpg", _jpeg((1, 2, 3)))
        doc = pymupdf.open(); page = doc.new_page(width=200, height=300); page.insert_image(page.rect, stream=_jpeg((9, 9, 9)))
        pdf = t / "Slam.T03.FRENCH.pdf"; doc.save(pdf)
        lot = t / "lot.zip"
        with zipfile.ZipFile(lot, "w") as z:
            z.write(interieur, "Slam Dunk/Slam Dunk - T02.zip")
            z.write(pdf, "Slam Dunk/Slam.T03.FRENCH/Slam.T03.FRENCH.pdf")
            z.writestr("Slam Dunk/Slam Dunk - T01/a.jpg", _jpeg((5, 5, 5)))
        dest = t / "x"
        importer.extraire(lot, dest); importer.deplier(dest)
        series, _ = importer.repartir(dest)
        self.assertEqual(sorted(series[""]), [1, 2, 3])


class EtatSerieTest(OrganiserTest):
    """Marque fini / incomplet / en cours sur la couverture."""

    def _etat(self, statut):
        with mock.patch.object(tomes, "chercher", return_value=None):
            self.client.post("/api/organiser", json={"series": self.vrac.name, "nom": "Gintama"})
        with mock.patch.object(tomes, "_charger", return_value={"statut_officiel": statut, "tomes": {}}), \
                mock.patch.object(self.A, "_remplir_statuts"):
            lib = {s["id"]: s for s in self.client.get("/api/library").json["series"]}
            serie = self.client.get("/api/series?id=Gintama").json
        return lib["Gintama"]["etat"], serie["etat_texte"]

    def test_incomplet(self):                      # tomes 1, 2 et 4 sur 4
        etat, texte = self._etat({"statut": "FINISHED", "volumes": 4, "chapitres": 30, "titre": "Gintama"})
        self.assertEqual(etat, "incomplet")
        self.assertIn("il te manque le tome 3", texte)

    def test_fini(self):                           # 2 tomes officiels, les tomes 1 et 2 sont là
        etat, texte = self._etat({"statut": "FINISHED", "volumes": 2, "chapitres": 10, "titre": "Gintama"})
        self.assertEqual(etat, "fini")
        self.assertIn("tout est là", texte)

    def test_en_cours(self):
        etat, texte = self._etat({"statut": "RELEASING", "volumes": None, "chapitres": None, "titre": "Gintama"})
        self.assertEqual((etat, texte), ("en_cours", "En cours"))


class VolumeTest(unittest.TestCase):
    def test_volume_devient_un_tome(self):
        import japscan_scraper as js
        with tempfile.TemporaryDirectory() as t:
            dossier = Path(t) / "Gamaran"
            sc = js.JapscanScraper(dossier)

            class Faux:
                async def __aenter__(self):
                    return object()

                async def __aexit__(self, *a):
                    return False

            async def ouvrir(p):
                return ("n", "c")

            async def fermer(s):
                pass

            async def lire(url, **kw):
                return _pages(4)
            vols = [{"title": "Volume 21", "url": "u/volume-21/", "chapter_id": "volume-21", "volume": 21, "num": 1},
                    {"title": "Volume 22: FIN", "url": "u/volume-22/", "chapter_id": "volume-22", "volume": 22, "num": 2}]
            with mock.patch.object(sc, "_ouvrir_session", ouvrir), mock.patch.object(sc, "_fermer_session", fermer), \
                    mock.patch.object(js, "async_playwright", lambda: Faux()), \
                    mock.patch.object(sc, "download_chapter_pages", lire), mock.patch.dict(os.environ, {"JAPSCAN_PAUSE": "0"}):
                sc.download_manga_sync("vv", "Gamaran", vols, preparer=lambda: {"source": "t", "tomes": {}, "titres": {}})
            self.assertTrue((dossier / "Tome 21" / "Gamaran - Tome 21.cbz").is_file())
            self.assertTrue((dossier / "Tome 22" / "Gamaran - Tome 22.cbz").is_file())


class OccupeTest(BibliothequeTest):
    def test_occupe(self):
        c = self.A.app.test_client()                     # sans connexion, depuis le serveur lui-même
        self.assertEqual(c.get("/api/occupe").json, {"occupe": False, "raisons": []})
        self.A._RANGEMENTS["Serie"] = {"en_cours": True}
        try:
            self.assertEqual(c.get("/api/occupe").json["raisons"], ["rangement de Serie"])
        finally:
            self.A._RANGEMENTS.pop("Serie")
        self.assertEqual(c.get("/api/occupe", environ_base={"REMOTE_ADDR": "192.168.1.50"}).status_code, 401)


class RenommerEtOrdreTest(BibliothequeTest):
    def test_ordre_et_compte_melange(self):
        """Tomes complets 1-2 et tome 3 à chapitres (cas de Karate) : dans l'ordre, et « 3 tomes »."""
        d = self.root / "Karate"
        for t in (1, 2):
            p = d / f"Tome {t:02d}" / f"Karate - Tome {t:02d}.cbz"
            p.parent.mkdir(parents=True)
            with zipfile.ZipFile(p, "w") as z:
                z.writestr("001.jpg", _jpeg((t, 0, 0)))
        tomes_cbz.ajouter(d, "Karate", 3, 21.0, "", _pages(2))
        tomes_cbz.ajouter(d, "Karate", 3, 22.0, "", _pages(2))
        s = self.client.get("/api/series?id=Karate").json
        self.assertEqual([c["title"] for c in s["chapters"]], ["Tome 01", "Tome 02", "Chapitre 21", "Chapitre 22"])
        self.assertEqual(s["compte"], "3 tomes")

    def test_renommer(self):
        self.A._ranger_en_tomes("Serie", self.info)
        r = self.client.post("/api/renommer", json={"series": "Serie", "nom": "Nouvelle Série"})
        self.assertEqual((r.json["ok"], r.json["id"]), (True, "Nouvelle Série"))
        noms = sorted(p.name for p in (self.root / "Nouvelle Série").rglob("*.cbz"))
        self.assertEqual(noms, ["Nouvelle Série - Hors tome.cbz", "Nouvelle Série - Tome 01.cbz", "Nouvelle Série - Tome 02.cbz"])
        s = self.client.get("/api/series?id=Nouvelle Série").json
        self.assertEqual((s["current"], [c["read"] for c in s["chapters"]][:2]), ("#3", [True, True]))
        self.assertEqual(self.client.post("/api/renommer", json={"series": "Nouvelle Série", "nom": "Nouvelle Série"}).status_code, 400)

    def test_meilleure_version_remplace_le_tome(self):
        """Tome Japscan (chapitres 21-22, lus) remplacé par un tome Digital : ancien à la corbeille, tome marqué lu."""
        d = self.root / "Karate"
        tomes_cbz.ajouter(d, "Karate", 3, 21.0, "", _pages(2))
        tomes_cbz.ajouter(d, "Karate", 3, 22.0, "", _pages(2))
        self.A._write_json(self.A.PROGRESS_FILE, {"Karate": {"read": ["#21", "#22"]}})
        src = self.root.parent / "NOK" / "Karate T03 Digital"; src.mkdir(parents=True)
        with zipfile.ZipFile(src / "Karate T03 Digital.cbz", "w") as z:
            z.writestr("001.jpg", _jpeg((1, 2, 3)))
        self.A._lancer_import = lambda nom, attendre=False, lots_forces=None: "ok"
        self.assertEqual(self.A._importer_torrent("Karate", src, remplacer=True), "ok")
        self.assertTrue(list((self.root / ".corbeille").rglob("Karate - Tome 03.cbz")))
        cle = "Karate/Tome 03/Karate - Tome 03.cbz"
        self.assertTrue((self.root / cle).exists())
        self.assertIsNone(tomes_cbz.lire_info(self.root / cle))
        self.assertEqual(self.A._read_json(self.A.PROGRESS_FILE, {})["Karate"]["read"], [cle])

    def test_generique_de_l_anime(self):
        """« Serie » a un anime « SERIE (2020) » avec theme.mp3 : lien MouFlopening et générique à écouter."""
        animes = self.root.parent / "animes"
        (animes / "SERIE (2020)").mkdir(parents=True)
        (animes / "SERIE (2020)" / "theme.mp3").write_bytes(b"ID3son")
        (animes / "Autre chose").mkdir()
        os.environ["MOUFLOPENING_ANIMES"] = str(animes)
        self.A._ANIMES["date"] = 0
        try:
            self.assertEqual(self.A._cle_titre("DAN DA DAN (2024)"), self.A._cle_titre("Dandadan"))
            s = self.client.get("/api/series?id=Serie").json
            self.assertEqual((s["anime"]["nom"], s["anime"]["generique"]), ("SERIE (2020)", True))
            r = self.client.get("/api/generique?id=Serie")
            self.assertEqual((r.status_code, r.data), (200, b"ID3son"))
            r.close()
            self.assertEqual(self.client.get("/api/generique?id=Inconnue").status_code, 404)
        finally:
            os.environ.pop("MOUFLOPENING_ANIMES", None)
            self.A._ANIMES["date"] = 0

    def test_resume_modifie_a_la_main(self):
        r = self.client.post("/api/resume", json={"series": "Serie", "texte": "  Mon résumé.  "})
        self.assertTrue(r.json["ok"])
        s = self.client.get("/api/series?id=Serie").json
        self.assertEqual((s["resume"], s["resume_langue"]), ("Mon résumé.", "perso"))
        self.client.post("/api/renommer", json={"series": "Serie", "nom": "Autre"})        # le résumé suit
        self.assertEqual(self.client.get("/api/series?id=Autre").json["resume"], "Mon résumé.")
        self.client.post("/api/resume", json={"series": "Autre", "texte": ""})              # retour à l'automatique
        self.assertNotEqual(self.client.get("/api/series?id=Autre").json["resume_langue"], "perso")
        self.assertEqual(self.client.post("/api/resume", json={"series": "Inconnue", "texte": "x"}).status_code, 404)

    def test_renommer_vers_serie_existante_propose_la_fusion(self):
        """Cas d'« Alice-in-borderland » (tomes 1-5, 7) renommée en « Alice in Borderland » (tome 6, et un tome 7 en double)."""
        for serie, ts in (("Alice-in-borderland", (1, 7)), ("Alice in Borderland", (6, 7))):
            for t in ts:
                f = self.root / serie / f"Tome {t:02d}" / f"{serie} - Tome {t:02d}.cbz"
                f.parent.mkdir(parents=True)
                with zipfile.ZipFile(f, "w") as z:
                    z.writestr("001.jpg", _jpeg((t, 0, 0)))
        self.A._write_json(self.A.PROGRESS_FILE, {
            "Alice-in-borderland": {"read": ["Alice-in-borderland/Tome 01/Alice-in-borderland - Tome 01.cbz"], "last": "2026-10-01 10:00"},
            "Alice in Borderland": {"read": [], "current": "Alice in Borderland/Tome 06/Alice in Borderland - Tome 06.cbz", "page": 4, "last": "2026-10-05 10:00"}})
        r = self.client.post("/api/renommer", json={"series": "Alice-in-borderland", "nom": "Alice in Borderland"})
        self.assertEqual((r.status_code, r.json.get("existe")), (409, True))
        self.assertEqual((r.json["communs"], r.json["manquants"], r.json["tomes_source"], r.json["tomes_cible"]), (1, 1, 2, 2))
        r = self.client.post("/api/renommer", json={"series": "Alice-in-borderland", "nom": "Alice in Borderland", "fusionner": True})
        self.assertTrue(r.json["ok"], r.json)
        self.assertIn("1 fichier(s) déjà présents", r.json["message"])
        self.assertFalse((self.root / "Alice-in-borderland").exists())
        noms = sorted(p.name for p in (self.root / "Alice in Borderland").rglob("*.cbz"))
        self.assertEqual(noms, ["Alice in Borderland - Tome 01.cbz", "Alice in Borderland - Tome 06.cbz", "Alice in Borderland - Tome 07.cbz"])
        self.assertEqual(len(list((self.root / ".corbeille").rglob("*.cbz"))), 1)
        prog = self.A._read_json(self.A.PROGRESS_FILE, {})
        self.assertNotIn("Alice-in-borderland", prog)
        p = prog["Alice in Borderland"]
        self.assertEqual((p["read"], p["page"]), (["Alice in Borderland/Tome 01/Alice in Borderland - Tome 01.cbz"], 4))


    def test_fusion_tout_remplacer(self):
        """« Tout remplacer » : le tome 7 de la série renommée prend la place de celui de la série d'arrivée."""
        for serie, ts, rouge in (("Source", (1, 7), 200), ("Cible", (6, 7), 10)):
            for t in ts:
                f = self.root / serie / f"Tome {t:02d}" / f"{serie} - Tome {t:02d}.cbz"
                f.parent.mkdir(parents=True)
                with zipfile.ZipFile(f, "w") as z:
                    z.writestr("001.jpg", _jpeg((rouge, 0, 0)))
        r = self.client.post("/api/renommer", json={"series": "Source", "nom": "Cible", "fusionner": "remplacer"})
        self.assertTrue(r.json["ok"], r.json)
        self.assertIn("1 tome(s) remplacé(s)", r.json["message"])
        t7 = self.root / "Cible" / "Tome 07" / "Cible - Tome 07.cbz"
        with zipfile.ZipFile(t7) as z:
            self.assertEqual(z.read("001.jpg"), _jpeg((200, 0, 0)))
        self.assertEqual(sorted(p.name for p in (self.root / "Cible").rglob("*.cbz")), ["Cible - Tome 01.cbz", "Cible - Tome 06.cbz", "Cible - Tome 07.cbz"])
        self.assertEqual(len(list((self.root / ".corbeille").rglob("*.cbz"))), 1)


    def test_artbook_rattache_comme_hors_serie(self):
        f = self.root / "Artbook Serie" / "Tome 01" / "Artbook Serie - Tome 01.cbz"
        f.parent.mkdir(parents=True)
        with zipfile.ZipFile(f, "w") as z:
            z.writestr("001.jpg", _jpeg((1, 2, 3)))
        self.assertEqual(self.A._serie_mere("Artbook Serie"), "Serie")
        self.assertEqual(self.A._serie_mere("Serie"), "")
        r = self.client.post("/api/rattacher", json={"series": "Artbook Serie", "cible": "Serie"})
        self.assertTrue(r.json["ok"], r.json)
        self.assertTrue((self.root / "Serie" / "Serie HS - Artbook Serie.cbz").exists())
        self.assertFalse((self.root / "Artbook Serie").exists())
        s = self.client.get("/api/series?id=Serie").json
        self.assertIn(self.A.HORS_SERIE, [c["groupe"] for c in s["chapters"]])

    def test_fusion_remplacer_toute_la_serie(self):
        for serie, ts in (("Perfect", (1, 2)), ("Ancienne", (1, 2, 3, 4))):
            for t in ts:
                f = self.root / serie / f"Tome {t:02d}" / f"{serie} - Tome {t:02d}.cbz"
                f.parent.mkdir(parents=True)
                with zipfile.ZipFile(f, "w") as z:
                    z.writestr("001.jpg", _jpeg((t, 0, 0)))
        r = self.client.post("/api/renommer", json={"series": "Perfect", "nom": "Ancienne", "fusionner": "serie"})
        self.assertTrue(r.json["ok"], r.json)
        self.assertEqual(sorted(p.name for p in (self.root / "Ancienne").rglob("*.cbz")), ["Ancienne - Tome 01.cbz", "Ancienne - Tome 02.cbz"])
        self.assertFalse((self.root / "Perfect").exists())
        self.assertEqual(len(list((self.root / ".corbeille").rglob("*.cbz"))), 4)


class MangadexFormesTest(unittest.TestCase):
    """MangaDex renvoie les tomes en objet ou en liste (cas de « Kenichi » : plantait avec « float() … dict »)."""
    def _avec(self, volumes):
        from unittest import mock
        rep = [mock.Mock(json=mock.Mock(return_value={"data": [{"id": "x", "attributes": {"title": {"en": "Essai"}}}]})),
               mock.Mock(json=mock.Mock(return_value={"volumes": volumes}))]
        with mock.patch.object(tomes._SESSION, "get", side_effect=rep):
            return tomes._mangadex(["Essai"])

    def test_objet(self):
        r = self._avec({"1": {"volume": "1", "chapters": {"1": {"chapter": "1"}, "2": {"chapter": "2"}}},
                        "none": {"volume": "none", "chapters": {"3": {"chapter": "3"}}}})
        self.assertEqual(r["tomes"], {1.0: 1, 2.0: 1, 3.0: None})

    def test_jamais_une_autre_serie(self):
        """« The Breaker » : la 1re réponse est « … Rule Breaker » ; sans titre identique, on ne prend rien."""
        from unittest import mock
        rep = mock.Mock(json=mock.Mock(return_value={"data": [{"id": "y", "attributes": {"title": {"ja-ro": "Saikyou Rule Breaker"}}}]}))
        with mock.patch.object(tomes._SESSION, "get", return_value=rep) as g:
            self.assertIsNone(tomes._mangadex(["The Breaker"]))
        self.assertEqual(g.call_count, 1)

    def test_liste(self):
        r = self._avec([{"volume": "1", "chapters": [{"chapter": "1"}, {"chapter": "2"}]},
                        {"volume": "2", "chapters": {"3": {"chapter": "3"}}}])
        self.assertEqual(r["tomes"], {1.0: 1, 2.0: 1, 3.0: 2})


class ResumesTest(unittest.TestCase):
    """Résumés : retentés chaque jour quand ils manquent, sans les suites, nom d'origine trouvé par MangaUpdates."""

    def test_statut_a_jour(self):
        import time as t
        self.assertFalse(tomes.statut_a_jour(None))
        self.assertTrue(tomes.statut_a_jour({"date": t.time() - 3 * 86400, "statut": "FINISHED", "resume": "x" * 60,
                                             "resume_v": tomes.RESUME_VERSION, "synonymes": []}))
        self.assertFalse(tomes.statut_a_jour({"date": t.time() - 2 * 86400, "statut": None, "resume": ""}))
        self.assertFalse(tomes.statut_a_jour({"date": t.time() - 2 * 86400, "statut": "FINISHED", "resume": ""}))
        self.assertTrue(tomes.statut_a_jour({"date": t.time() - 3600, "statut": None, "resume": ""}))

    def test_sans_suites(self):
        texte = "Shi-Woon est un lycéen.\n\nIl apprend.\n\n\nThe Breaker: New Waves est la suite directe de The Breaker.\n\nAutre."
        self.assertEqual(tomes._sans_suites(texte), "Shi-Woon est un lycéen.\n\nIl apprend.")

    def test_titres_mangaupdates(self):
        from unittest import mock
        rep = mock.Mock(json=mock.Mock(return_value={"results": [
            {"record": {"title": "Shuujin Riku"}, "hit_title": "Prisonnier Riku"},
            {"record": {"title": "Toriko (Taneichi)"}, "hit_title": "Prisonnier"}]}))
        with mock.patch.object(tomes._SESSION, "post", return_value=rep):
            self.assertEqual(tomes._titres_mangaupdates("Prisonnier Riku"), ["Shuujin Riku"])

    def test_anilist_par_le_nom_d_origine(self):
        """AniList ne connaît pas « Prisonnier Riku » : on le recherche sous « Shuujin Riku »."""
        from unittest import mock
        media = {"id": 78257, "title": {"romaji": "Shuujin Riku", "english": "Prisoner Riku"}, "synonyms": [],
                 "status": "FINISHED", "volumes": 38, "chapters": 337, "format": "MANGA", "description": "en"}
        vide = mock.Mock(status_code=200, json=mock.Mock(return_value={"data": {"Page": {"media": []}}}))
        trouve = mock.Mock(status_code=200, json=mock.Mock(return_value={"data": {"Page": {"media": [media]}}}))
        def post(url, json=None, timeout=None):
            return trouve if json["variables"]["s"] == "Shuujin Riku" else vide
        with tempfile.TemporaryDirectory() as d, mock.patch.object(tomes, "DOSSIER", Path(d)), \
                mock.patch.object(tomes._SESSION, "post", side_effect=post), \
                mock.patch.object(tomes, "_titres_mangaupdates", return_value=["Shuujin Riku"]), \
                mock.patch.object(tomes, "_resume", return_value=("Une météorite…", "fr", [], "MangaDex")):
            st = tomes.statut_officiel("Prisonnier Riku", forcer=True)
        self.assertEqual((st["anilist"], st["resume"], st["resume_langue"]), (78257, "Une météorite…", "fr"))

    def test_sans_anilist_resume_ailleurs(self):
        from unittest import mock
        with mock.patch.object(tomes, "_wikipedia_fr", return_value=""), \
                mock.patch.object(tomes, "_titres_mangaupdates", return_value=[]), \
                mock.patch.object(tomes, "_mangaupdates", return_value={"description": "A story."}):
            self.assertEqual(tomes._resume_sans_anilist("Inconnu"), ("A story.", "en", [], "MangaUpdates"))


class NomSerieTest(unittest.TestCase):
    def test_deux_points_gardes(self):
        import app as A
        self.assertEqual(A._nom_serie("L'Attaque des Titans : Before the Fall"), "L'Attaque des Titans : Before the Fall")
        self.assertEqual(A._nom_serie(" a/b*c : "), "a b c")


class EditionTest(unittest.TestCase):
    def test_nfo_et_detection(self):
        import edition
        from PIL import Image
        with tempfile.TemporaryDirectory() as t:
            t = Path(t); (t / "tmp").mkdir(); (t / "serie").mkdir()
            (t / "tmp" / "infos.nfo").write_bytes("Source : Digital 1600p\nÉquipe : X".encode("cp1252"))
            edition.noter_import(t / "serie", "Serie.Integrale.FR.CBZ-Digital.zip", t / "tmp")
            d = edition.lire(t / "serie")
            self.assertIn("Équipe : X", d["nfo"]); self.assertEqual(d["archives"], ["Serie.Integrale.FR.CBZ-Digital.zip"])
            for nom, taille in (("hd.cbz", (1600, 2400)), ("double.cbz", (1400, 1000))):
                with zipfile.ZipFile(t / nom, "w") as z:
                    for k in range(4):
                        b = io.BytesIO(); Image.new("L", taille, 255).save(b, "JPEG"); z.writestr(f"{k:03d}.jpg", b.getvalue())
            self.assertEqual(edition.analyser([t / "hd.cbz"], "")["source"], "Digital")
            self.assertEqual(edition.analyser([t / "double.cbz"], "")["source"], "Scan")
            self.assertEqual(edition.analyser([t / "double.cbz"], "Serie CBZ-Digital")["devine"], False)

    def test_remplacement_complet_oublie_l_ancienne_source(self):
        import edition
        with tempfile.TemporaryDirectory() as t:
            t = Path(t); (t / "tmp").mkdir(); (t / "serie").mkdir()
            (t / "tmp" / "a.nfo").write_bytes(b"ancienne source")
            edition.noter_import(t / "serie", "Ancienne.T01-T28.zip", t / "tmp")
            edition.oublier_source(t / "serie")
            d = edition.lire(t / "serie")
            self.assertNotIn("archives", d); self.assertNotIn("nfo", d)
            edition.noter_import(t / "serie", "Nouvelle.Integrale.zip", t / "tmp")
            self.assertEqual(edition.lire(t / "serie")["archives"], ["Nouvelle.Integrale.zip"])

    def test_torrent_de_dossiers_d_images_devient_un_zip(self):
        import app as A
        with tempfile.TemporaryDirectory() as t:
            t = Path(t); src = t / "Arago.T01"; (src / "Arago Tome 01").mkdir(parents=True)
            for k in range(3):
                (src / "Arago Tome 01" / f"{k:03d}.jpg").write_bytes(b"x")
            fichiers = [f for f in sorted(src.rglob("*")) if f.is_file()]
            z = A._zip_images_du_torrent(src, fichiers, t / "serie" / ".torrent")
            self.assertEqual(sorted(zipfile.ZipFile(z).namelist()), [f"Arago Tome 01/{k:03d}.jpg" for k in range(3)])
            (src / "Arago-T01.cbz").write_bytes(b"x")                     # avec une archive : pas de zip d'images
            fichiers = [f for f in sorted(src.rglob("*")) if f.is_file()]
            self.assertIsNone(A._zip_images_du_torrent(src, fichiers, t / "autre" / ".torrent"))

    def test_regroupement_d_edition_repere_par_les_chapitres(self):
        import edition
        standard = {"1": [1, 2, 3, 4], "2": [5, 6, 7, 8], "3": [9, 10, 11, 12]}
        perfect = {"1": {"chapitres": [{"num": n} for n in range(1, 9)]}}
        r = edition.detecter_regroupement(perfect, standard)
        self.assertEqual(r["tomes"], ["1"]); self.assertEqual(r["exemple"], ("1", ["1", "2"]))
        normale = {"1": {"chapitres": [{"num": n} for n in range(1, 5)]}, "2": {"chapitres": [{"num": n} for n in range(5, 9)]}}
        self.assertIsNone(edition.detecter_regroupement(normale, standard))
        self.assertIsNone(edition.detecter_regroupement({}, standard))


class NomsArchivesTest(unittest.TestCase):
    def test_noms_nettoyes(self):
        import app as A
        A._titre_officiel = lambda t: {"AirGear": "Air Gear", "Air Gear": "Air Gear"}.get(t, t)   # sans Internet
        A._appris = lambda dossier, propose: propose
        self.assertEqual(A._nom_depuis_archive("AirGear.37.Tomes.Integral._FR__CBZ_-Digital-1417.zip", []), "Air Gear")
        self.assertEqual(A._nom_depuis_archive("Bakuman.20.Tomes.2010.Integral._FR__CBZ_-TONER-PapriKa.zip", []), "Bakuman")
        self.assertEqual(A._nom_depuis_archive("20th_Century_boys__Intégrale___Digital_1920___CBZ__NOTAG.zip", ["20th Century Boys"]), "20th Century Boys")


class GeneriquesTest(unittest.TestCase):
    def test_choix_de_l_anime_et_de_l_opening(self):
        import generiques
        from unittest import mock
        rel = {"data": {"Media": {"relations": {"edges": [
            {"relationType": "ADAPTATION", "node": {"id": 2, "type": "ANIME", "format": "TV", "title": {"romaji": "S2"}, "startDate": {"year": 2026}}},
            {"relationType": "ADAPTATION", "node": {"id": 1, "type": "ANIME", "format": "TV", "title": {"romaji": "S1"}, "startDate": {"year": 2023}}},
            {"relationType": "ADAPTATION", "node": {"id": 3, "type": "ANIME", "format": "MOVIE", "title": {"romaji": "Film"}, "startDate": {"year": 2020}}}]}}}}
        with mock.patch.object(generiques._session, "post", return_value=mock.Mock(status_code=200, json=lambda: rel)):
            self.assertEqual(generiques.anime_du_manga(9), (1, "S1"))
        th = {"anime": [{"animethemes": [
            {"type": "ED", "sequence": 1, "slug": "ED1", "animethemeentries": [{"videos": [{"audio": {"link": "ed.ogg"}}]}]},
            {"type": "OP", "sequence": 2, "slug": "OP2", "animethemeentries": [{"videos": [{"audio": {"link": "op2.ogg"}}]}]},
            {"type": "OP", "sequence": 1, "slug": "OP1", "animethemeentries": [{"videos": [{"audio": {"link": "op1.ogg"}}]}]}]}]}
        with mock.patch.object(generiques._session, "get", return_value=mock.Mock(json=lambda: th)):
            self.assertEqual(generiques.opening_1(1), "op1.ogg")


class RangementTomesCompletsTest(unittest.TestCase):
    def test_tomes_complets_jamais_pris_pour_des_chapitres(self):
        """« 20th Century Boys - Tome 01 » : le « 20 » n'est pas un chapitre ; les tomes ne vont pas dans « Hors tome »."""
        with tempfile.TemporaryDirectory() as t:
            import app as A
            racine = Path(t) / "mangas"; A.MANGA_DIR = racine; A.PROGRESS_FILE = Path(t) / "p.json"
            for n in (1, 2):
                f = racine / "20th Century Boys" / f"Tome {n:02d}" / f"20th Century Boys - Tome {n:02d}.cbz"
                f.parent.mkdir(parents=True)
                with zipfile.ZipFile(f, "w") as z:
                    z.writestr("001.jpg", _jpeg((n, 0, 0)))
            info = {"source": "essai", "tomes": {float(c): 1 for c in range(1, 30)}, "titres": {}}
            self.assertEqual(A._ranger_en_tomes("20th Century Boys", info), 0)
            restes = sorted(p.name for p in (racine / "20th Century Boys").rglob("*.cbz"))
            self.assertEqual(restes, ["20th Century Boys - Tome 01.cbz", "20th Century Boys - Tome 02.cbz"])


class DetailsTomeTest(unittest.TestCase):
    """Fenêtre ⓘ d'un tome : résumé de Wikipédia, titres français d'abord, anglais en dernier, jamais de simples numéros."""

    def _details(self, memoire):
        with mock.patch.object(tomes, "_charger", return_value=memoire):
            return tomes.details_tome("Gintama", 1)

    def test_resume_mais_pas_de_couverture_texte(self):
        d = self._details({"titres_tomes": {"details": {"1": {"titre": "Tome un", "sortie": "2007", "resume": "Un pavé", "couverture": "Gin"}}}})
        self.assertEqual(d, {"titre": "Tome un", "sortie": "2007", "resume": "Un pavé", "resume_source": "Wikipédia"})

    def test_titres_anglais_en_dernier_recours(self):
        d = self._details({"tomes": {1.0: 1, 2.0: 1}, "titres": {1.0: "Immortal Sugimoto", 2.0: "Second"}})
        self.assertEqual(d["chapitres"], ["1. Immortal Sugimoto", "2. Second"])
        self.assertEqual(d["chapitres_langue"], "en")

    def test_simples_numeros_pas_listes(self):
        d = self._details({"tomes": {8.0: 1, 9.0: 1}, "titres": {}})
        self.assertNotIn("chapitres", d)

    def test_apostrophe_doublee_corrigee(self):
        d = self._details({"titres_tomes": {"details": {"1": {"chapitres": ["1. Sugimoto L''Immortel"]}}}})
        self.assertEqual(d["chapitres"], ["1. Sugimoto L'Immortel"])


class NumerosManquantsTest(unittest.TestCase):
    def test_trous_dans_la_suite_des_chapitres(self):
        sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
        import app as A
        self.assertEqual(A._numeros_manquants([55.0, 56.0, 57.0, 60.0]), [58, 59])
        self.assertEqual(A._numeros_manquants([67.0, 68.0, 69.0]), [])
        self.assertEqual(A._numeros_manquants([1.0, 2.0, 40.0]), [])          # trop grand : autre découpage, pas d'alerte
        self.assertEqual(A._numeros_manquants([5.0, 6.0, 6.5, 7.0]), [])      # chapitre bonus « 6,5 » : rien ne manque
        self.assertEqual(A._numeros_manquants([5.0, 6.5, 7.0]), [6])


class TestFinalEdition(unittest.TestCase):
    """« Saint Seiya Final Edition » (Kana) : une édition à part, cherchée sous son vrai nom et non sous « Édition en 20 tomes »."""

    def test_mention_reconnue(self):
        import edition
        self.assertEqual(edition.edition_du_titre("Saint Seiya Final Edition - Tome 5 (French Edition)_nodrm"), "Final edition")

    def test_nom_d_edition_ignore_le_texte_de_l_appli(self):
        import edition
        d = {"edition": "Édition en 20 tomes (indiquée à la main)", "archives": ["Saint Seiya - Les Chevaliers du Zodiaque Final Edition"]}
        self.assertEqual(edition.nom_d_edition(d), "Final edition")
        self.assertEqual(edition.nom_d_edition({"edition": "Perfect édition"}), "Perfect édition")
        self.assertEqual(edition.nom_d_edition({"edition": "Édition en 20 tomes (indiquée à la main)"}), "")

    def test_titres_acceptes_ou_refuses(self):
        import correspondance
        noms = ["Saint Seiya", "Les Chevaliers du Zodiaque"]
        self.assertTrue(correspondance.titre_de_la_serie("Saint Seiya - Final Edition - Tome 1", noms, [], "Final edition"))
        self.assertFalse(correspondance.titre_de_la_serie("Saint Seiya - Tome 7", noms, [], "Final edition"))
