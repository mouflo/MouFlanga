"""Tomes nommés sans le mot « tome » (« Big order - 01 », « Nura Le seigneur des Yôkai 01 »).
Ne touche à aucune donnée : fonctions pures sur des noms."""
import unittest

import importer


BIG_ORDER = [f"Manga.FR.-.Big.order.-.{n:02d}.-.(Sakae.ESUNO).-.[Webrip-1386]" for n in range(1, 6)]
NURA = [f"Nura Le seigneur des Yôkai {n:02d}" for n in range(1, 26)]


class TomesSansMotTest(unittest.TestCase):
    def test_big_order_est_en_tomes(self):
        self.assertTrue(importer.modele_tomes_serie(BIG_ORDER))
        self.assertEqual([importer.numero_tome_serie(n, True) for n in BIG_ORDER], [1, 2, 3, 4, 5])

    def test_nura_est_en_tomes(self):
        self.assertTrue(importer.modele_tomes_serie(NURA))
        self.assertEqual(importer.numero_tome_serie(NURA[11], True), 12)

    def test_spin_off_numerote_dans_le_meme_dossier_refuse(self):
        noms = ["L'attaque des Titans 33", "L'attaque des Titans 34",
                "Attaque des Titans - Before the Fall - Édition colossale 01"]
        self.assertFalse(importer.modele_tomes_serie(noms))
        self.assertIsNone(importer.numero_tome_serie("Attaque des Titans - Before the Fall - Édition colossale 01", False))

    def test_hors_serie_numerote_refuse(self):
        noms = ["Terra Formars HS - Terra Formars - Gaiden: Asimov - 01", "Terra Formars HS - Terra Formars - Gaiden: Asimov - 02"]
        self.assertFalse(importer.modele_tomes_serie(noms))
        self.assertIsNone(importer.numero_tome_serie("Terra Formars HS - Gaiden: Asimov - 01", True))

    def test_guide_sans_numero_ne_bloque_pas(self):
        noms = ["Vinland Saga - Guide Book", "Vinland Saga 01", "Vinland Saga 02"]
        self.assertTrue(importer.modele_tomes_serie(noms))

    def test_mot_tome_inchange(self):
        self.assertEqual(importer.numero_tome_serie("Gintama T01 (x)", False), 1)

    def test_sans_modele_pas_de_tome(self):
        self.assertIsNone(importer.numero_tome_serie("Nura Le seigneur des Yôkai 01", False))

    def test_chapitres_style_japscan_refuses(self):
        noms = [f"{n:03d} - Titre du chapitre {n}" for n in range(1, 6)]
        self.assertFalse(importer.modele_tomes_serie(noms))

    def test_mot_chapitre_refuse(self):
        noms = ["Serie chapitre 1", "Serie chapitre 2", "Serie 03"]
        self.assertFalse(importer.modele_tomes_serie(noms))
        self.assertIsNone(importer.numero_tome_serie("Serie chapitre 1", True))

    def test_un_seul_fichier_ne_suffit_pas(self):
        self.assertFalse(importer.modele_tomes_serie(["One Piece 1000"]))

    def test_plage_ne_compte_pas(self):
        self.assertIsNone(importer._numero_final("Serie 01-10"))
        self.assertEqual(importer._numero_final("Serie 07"), 7)

    def test_crochets_et_separateurs_de_fin(self):
        self.assertEqual(importer._numero_final("Serie - 06 - (Sakae) [Digital] -"), 6)


class VolumeUniqueTest(unittest.TestCase):
    def test_un_seul_fichier_sans_numero(self):
        self.assertTrue(importer.volume_unique(["Dr Stone - Reboot Byakuya (Boichi) (2021) [Digital-1920] [Manga FR] (PRiNTER-PapriKa+)"]))

    def test_pas_un_volume_unique(self):
        self.assertFalse(importer.volume_unique(["Bleach 12"]))
        self.assertFalse(importer.volume_unique(["One Piece Chapitre 1000"]))
        self.assertFalse(importer.volume_unique(["Akira", "Akira bis"]))
        self.assertFalse(importer.volume_unique(["Ikigami 01-10"]))

    def test_hors_serie_ignore(self):
        self.assertTrue(importer.volume_unique(["Byakuya", "Byakuya artbook"]))


if __name__ == "__main__":
    unittest.main()
