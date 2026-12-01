"""Bac à sable des tests et des scripts d'essai : JAMAIS une écriture dans les vraies données.

Incident du 14/11/2026 : un script d'essai (captures d'écran « vue lecteur ») a écrit un faux compte
dans le vrai data/utilisateurs.json et effacé les comptes lecteurs. Cause : app.py prenait bien un dossier
jetable en mode test, mais auth.py (et d'autres modules) gardaient leurs chemins vers le vrai data/.

Deux protections :
1. `isoler(dossier_jetable)` : en mode test, tout chemin d'un module de l'appli qui pointe dans le vrai
   data/ est redirigé vers le dossier jetable (même nom de fichier).
2. `verifier_ecriture(chemin)` : appelé avant d'écrire un fichier sensible ; en mode test, une écriture
   dans le vrai data/ lève une erreur au lieu d'écraser quoi que ce soit.
"""
import sys
from pathlib import Path

import reseau

BASE_DIR = Path(__file__).resolve().parent
VRAIES_DONNEES = BASE_DIR / "data"


class EcritureInterdite(RuntimeError):
    pass


def _dans_vraies_donnees(p):
    try:
        Path(p).resolve().relative_to(VRAIES_DONNEES)
        return True
    except (ValueError, OSError, TypeError):
        return False


def verifier_ecriture(chemin):
    if reseau.EN_TEST and _dans_vraies_donnees(chemin):
        raise EcritureInterdite(f"Essai ou test : écriture refusée dans les vraies données ({Path(chemin).name}).")


def _modules_de_l_appli():
    for nom, m in list(sys.modules.items()):
        f = getattr(m, "__file__", None)
        if not f or nom == __name__:
            continue
        try:
            Path(f).resolve().relative_to(BASE_DIR)
        except ValueError:
            continue
        if "venv" in Path(f).parts or "tests" in Path(f).parts:
            continue
        yield m


def isoler(dossier):
    """Redirige vers `dossier` tous les chemins (Path ou texte) des modules de l'appli qui visent le vrai data/."""
    if not reseau.EN_TEST:
        return []
    dossier = Path(dossier)
    changes = []
    for m in _modules_de_l_appli():
        for attr, val in list(vars(m).items()):
            if attr.startswith("__") or not isinstance(val, (Path, str)) or isinstance(val, bool):
                continue
            if isinstance(val, str) and ("/" not in val or len(val) > 4096):
                continue
            if not _dans_vraies_donnees(val):
                continue
            rel = Path(val).resolve().relative_to(VRAIES_DONNEES)
            neuf = dossier / rel
            setattr(m, attr, neuf if isinstance(val, Path) else str(neuf))
            changes.append(f"{m.__name__}.{attr}")
    return changes


def restants():
    """Chemins encore dirigés vers le vrai data/ (pour le test qui vérifie la protection)."""
    out = []
    for m in _modules_de_l_appli():
        for attr, val in vars(m).items():
            if attr.startswith("__") or not isinstance(val, (Path, str)):
                continue
            if isinstance(val, str) and "/" not in val:
                continue
            if _dans_vraies_donnees(val):
                out.append(f"{m.__name__}.{attr}")
    return out
