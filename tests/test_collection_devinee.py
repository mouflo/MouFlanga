"""Collection Glénat reconnue par le nom de la série quand aucun ISBN utile n'est connu (Docteur Slump Perfect, 12/12/2026)."""
import unittest
from unittest import mock

import editeurs

CAT = {
    "9782723472272": "https://www.glenat.com/glenat-manga/docteur-slump-perfect-edition-tome-01-9782723472272/",
    "9782723472289": "https://www.glenat.com/glenat-manga/docteur-slump-perfect-edition-tome-02-9782723472289/",
    "9782723448413": "https://www.glenat.com/glenat-manga/dragon-ball-tome-01-9782723448413/",
    "9782723448420": "https://www.glenat.com/glenat-manga/dragon-ball-tome-02-9782723448420/",
    "9782723478861": "https://www.glenat.com/glenat-manga/dragon-ball-perfect-edition-tome-01-9782723478861/",
    "9782344000001": "https://www.glenat.com/glenat-manga/dragon-ball-super-tome-01-9782344000001/",
}


class CollectionDevineeTest(unittest.TestCase):
    def setUp(self):
        p = mock.patch.object(editeurs, "index", return_value=CAT)
        p.start()
        self.addCleanup(p.stop)

    def test_une_seule_collection(self):
        self.assertEqual(editeurs.collection_devinee(["Docteur Slump"], 2), {1: "9782723472272", 2: "9782723472289"})

    def test_bibliotheque_plus_grande_que_la_collection(self):
        self.assertEqual(editeurs.collection_devinee(["Docteur Slump"], 18), {})

    def test_plusieurs_collections_choix_par_nombre_de_tomes(self):
        self.assertEqual(editeurs.collection_devinee(["Dragon Ball"], 1), {1: "9782723478861"})
        self.assertEqual(editeurs.collection_devinee(["Dragon Ball"], 2), {1: "9782723448413", 2: "9782723448420"})

    def test_jamais_une_autre_serie(self):
        r = editeurs.collection_devinee(["Dragon Ball"], 2)
        self.assertNotIn("9782344000001", r.values())

    def test_isbn_absents_du_catalogue(self):
        with mock.patch("notices.isbn_du_tome", side_effect=lambda p: (p.get("i"), [], [])):
            self.assertTrue(editeurs._isbn_a_remplacer({"1": {"i": "9782723419031"}}))
            self.assertFalse(editeurs._isbn_a_remplacer({"1": {"i": "9782723472272"}}))
            self.assertFalse(editeurs._isbn_a_remplacer({"1": {"i": "9782505000000"}}))     # Kana : pas Glénat


if __name__ == "__main__":
    unittest.main()
