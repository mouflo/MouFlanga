"""Incident du 14/11/2026 : un essai a écrasé le vrai fichier des comptes lecteurs. Plus jamais."""
import unittest
from pathlib import Path

import app  # noqa: F401  (le mode test isole tout à l'import)
import auth
import bac_a_sable


class BacASableTest(unittest.TestCase):
    def test_aucun_module_ne_vise_le_vrai_dossier_data(self):
        self.assertEqual(bac_a_sable.restants(), [])

    def test_fichier_des_comptes_redirige(self):
        self.assertFalse(bac_a_sable._dans_vraies_donnees(auth.USERS_FILE))
        self.assertTrue(str(auth.USERS_FILE).startswith(str(app.DATA_DIR)))

    def test_ecriture_dans_les_vraies_donnees_refusee(self):
        ancien = auth.USERS_FILE
        auth.USERS_FILE = bac_a_sable.VRAIES_DONNEES / "utilisateurs.json"
        try:
            avant = auth.USERS_FILE.read_bytes() if auth.USERS_FILE.exists() else None
            with self.assertRaises(bac_a_sable.EcritureInterdite):
                auth.ecrire_utilisateurs({"essai": {"hash": "x", "actif": True}})
            apres = auth.USERS_FILE.read_bytes() if auth.USERS_FILE.exists() else None
            self.assertEqual(avant, apres)
        finally:
            auth.USERS_FILE = ancien

    def test_hors_test_rien_n_est_redirige(self):
        import reseau
        ancien = reseau.EN_TEST
        reseau.EN_TEST = False
        try:
            self.assertEqual(bac_a_sable.isoler(Path("/tmp/x")), [])
            bac_a_sable.verifier_ecriture(bac_a_sable.VRAIES_DONNEES / "utilisateurs.json")  # ne lève rien
        finally:
            reseau.EN_TEST = ancien


if __name__ == "__main__":
    unittest.main()
