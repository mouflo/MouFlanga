"""Lecture sans réseau : la page « Sur ce téléphone » s'ouvre sans connexion et le service worker la sert hors ligne."""
import os
import unittest
from pathlib import Path

os.environ.setdefault("MOUFLANGA_TEST", "1")
import app  # noqa: E402

ICI = Path(__file__).resolve().parent.parent


class PageHorsLigneTest(unittest.TestCase):
    def test_page_ouverte_sans_connexion_et_sans_donnees(self):
        r = app.app.test_client().get("/hors-ligne")
        self.assertEqual(r.status_code, 200)        # pas de renvoi vers /login : elle doit pouvoir être gardée
        html = r.get_data(as_text=True)
        self.assertIn("mfHorsLigne", html)           # la liste vient du téléphone
        self.assertIn("/lire?s=", html)
        self.assertNotIn("/api/", html)              # rien à demander au serveur

    def test_service_worker(self):
        sw = (ICI / "ui" / "sw.js").read_text(encoding="utf-8")
        self.assertIn("'/hors-ligne'", sw)
        self.assertIn("caches.match('/hors-ligne')", sw)
        # le lecteur et la liste sont gardés dans la réserve des tomes, jamais effacée par une mise à jour
        self.assertIn("caches.open(PAGES)", sw)
        js = (ICI / "ui" / "hors-ligne.js").read_text(encoding="utf-8")
        self.assertNotIn("mf-appli-v3", js)
        self.assertIn("c.put('/hors-ligne'", js)


if __name__ == "__main__":
    unittest.main()
