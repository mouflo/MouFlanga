"""Sommaire lu sur un fichier remplacé depuis par une autre édition (cas de Rave, 13/11/2026) : à relire."""
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

import app


def _cbz(chemin: Path, pages: int):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(chemin, "w") as z:
        for i in range(pages):
            z.writestr(f"{i:03d}.jpg", b"x")


class SommaireAncienFichierTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.racine = Path(self.tmp.name)
        self.actuels = {}
        for t, pages in ((1, 380), (2, 380), (3, 380), (4, 100)):
            f = self.racine / "Rave" / f"Tome {t:02d}" / f"Rave - Tome {t:02d}.cbz"
            _cbz(f, pages)
            self.actuels[t] = f
        # anciens fichiers à la corbeille : tomes 1, 2, 4 le 13/11, tome 3 le 01/10 (avant la lecture)
        for jour, t, pages in (("2026-11-13", 1, 95), ("2026-11-13", 2, 95), ("2026-10-01", 3, 95), ("2026-11-13", 4, 98)):
            _cbz(self.racine / ".corbeille" / jour / "Rave" / f"Tome {t:02d}" / f"Rave - Tome {t:02d}.cbz", pages)
        self.sommaires = {
            "1": {"chapitres": [{"num": 1, "image": 3}], "date": "2026-10-19"},                     # à relire
            "2": {"chapitres": [{"num": 9, "image": 3}], "date": "2026-10-19", "valide_le": "2026-10-20"},  # validé AVANT : refait
            "3": {"chapitres": [{"num": 17, "image": 3}], "date": "2026-10-19"},                    # remplacé avant la lecture
            "4": {"chapitres": [{"num": 25, "image": 3}], "date": "2026-10-19"},                    # même découpage (allègement)
        }

    def tearDown(self):
        self.tmp.cleanup()

    def test_seul_le_tome_d_une_autre_edition_est_a_relire(self):
        with mock.patch.object(app, "MANGA_DIR", self.racine), \
                mock.patch.object(app, "_fichiers_des_tomes", return_value=self.actuels), \
                mock.patch("edition.lire", return_value={"sommaires": self.sommaires}):
            self.assertEqual(app._sommaires_d_un_ancien_fichier("Rave"), [1, 2])

    def test_relu_depuis_le_remplacement_plus_rien(self):
        self.sommaires["1"]["date"] = "2026-12-09"
        self.sommaires["2"]["valide_le"] = "2026-11-20"                 # validé sur le nouveau fichier : intouchable
        with mock.patch.object(app, "MANGA_DIR", self.racine), \
                mock.patch.object(app, "_fichiers_des_tomes", return_value=self.actuels), \
                mock.patch("edition.lire", return_value={"sommaires": self.sommaires}):
            self.assertEqual(app._sommaires_d_un_ancien_fichier("Rave"), [])


    def _infos(self, **plus):
        return dict({"sommaires": self.sommaires}, **plus)

    def test_validation_sans_date_suit_le_changement_d_edition(self):
        self.sommaires["1"] = {"chapitres": [{"num": 1, "image": 3}], "date": "2026-12-09", "manuel": True, "valide_le": ""}
        with mock.patch.object(app, "MANGA_DIR", self.racine), \
                mock.patch.object(app, "_fichiers_des_tomes", return_value=self.actuels), \
                mock.patch("edition.lire", return_value=self._infos()):
            self.assertIn(1, app._sommaires_d_un_ancien_fichier("Rave"))

    def test_nombre_de_pages_note_fait_foi(self):
        self.sommaires["1"]["pages_fichier"] = 380                      # déjà relu pour ce fichier
        with mock.patch.object(app, "MANGA_DIR", self.racine), \
                mock.patch.object(app, "_fichiers_des_tomes", return_value=self.actuels), \
                mock.patch("edition.lire", return_value=self._infos()):
            self.assertNotIn(1, app._sommaires_d_un_ancien_fichier("Rave"))

    def test_reecriture_par_l_appli_n_est_pas_une_autre_edition(self):
        # doubles pages coupées le 13/11 : l'ancien fichier est à la corbeille, mais le sommaire a été recalé (pas une édition)
        travaux = {"Rave - Tome 01.cbz": {"etapes": {"doubles": {"date": "2026-11-13", "detail": "doubles pages coupées"}}}}
        with mock.patch.object(app, "MANGA_DIR", self.racine), \
                mock.patch.object(app, "_fichiers_des_tomes", return_value=self.actuels), \
                mock.patch("edition.lire", return_value=self._infos(traitements=travaux)):
            self.assertNotIn(1, app._sommaires_d_un_ancien_fichier("Rave"))


if __name__ == "__main__":
    unittest.main()
