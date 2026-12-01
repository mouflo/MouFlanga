"""
🧲 Torrents : recherche dans Prowlarr, téléchargement par qBittorrent, puis import habituel dans la bibliothèque.

Circuit (comme Radarr/Sonarr) : catégorie qBittorrent « mouflanga » (créée toute seule) → dossier d'arrivée
« …NOK » ; une fois fini, le contenu est COPIÉ dans la bibliothèque (lien physique quand c'est possible : aucune
place en plus) et importé (tomes, nom, couverture) ; puis qBittorrent déplace le torrent dans « …OK » où il continue
à partager. MouFlanga ne touche qu'aux torrents de sa catégorie, jamais à ceux de Sonarr/Radarr.

Réglages (data/secrets.env, page Réglages → Connexions) : PROWLARR_URL, PROWLARR_API_KEY, QBIT_URL, QBIT_USER,
QBIT_PASSWORD, TORRENTS_NOK, TORRENTS_OK, et facultatif TORRENTS_CHEMINS « chemin_qbittorrent=>chemin_local ».
"""
import hashlib
import json
import logging
import os
import re
import shutil
import threading
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path

import requests

import regles

logger = logging.getLogger(__name__)

CATEGORIE = "mouflanga"
EXT_IMPORT = {".cbz", ".cbr", ".zip", ".rar", ".7z", ".pdf", ".nfo", ".txt", ".jpg", ".jpeg", ".png", ".webp"}
_ETAT = {"fichier": Path("torrents.json")}
HISTORIQUE = 1000                  # torrents gardés dans torrents.json (au-delà, les plus anciens sont oubliés)
EN_COURS = ("telechargement", "import", "a_valider")
# États de qBittorrent où un torrent devrait avancer : s'il ne bouge plus, il est bloqué. En pause ou en file d'attente : on attend.
ETATS_ACTIFS = {"stalledDL", "metaDL", "forcedMetaDL", "downloading", "forcedDL", "missingFiles", "error", "unknown"}
ATTENTE_AJOUT_MIN = 3              # minutes pendant lesquelles un torrent pas encore apparu dans qBittorrent est attendu
_verrou = threading.Lock()


def _minutes_depuis(debut) -> float:
    try:
        return (datetime.now() - datetime.strptime(str(debut), "%Y-%m-%d %H:%M")).total_seconds() / 60
    except ValueError:
        return 1e9


def reglages():
    g = lambda k, d="": os.getenv(k, d).strip()
    return {"prowlarr": g("PROWLARR_URL").rstrip("/"), "prowlarr_cle": g("PROWLARR_API_KEY"),
            "qbit": g("QBIT_URL").rstrip("/"), "qbit_user": g("QBIT_USER"), "qbit_mdp": _mdp(),
            "nok": g("TORRENTS_NOK"), "ok": g("TORRENTS_OK"), "chemins": g("TORRENTS_CHEMINS"), "copie": copie_active()}


def copie_active() -> bool:
    """Réglage « vraie copie » (oui par défaut) : les fichiers rangés dans MouFlanga ne sont pas liés au torrent."""
    return os.getenv("TORRENTS_COPIE", "1").strip() != "0"


def _mdp():
    """Mot de passe qBittorrent : rangé codé en base64 (QBIT_PASSWORD_B64) pour accepter tous les caractères."""
    import base64
    b = os.getenv("QBIT_PASSWORD_B64", "").strip()
    if b:
        try:
            return base64.b64decode(b).decode("utf-8")
        except (ValueError, UnicodeDecodeError):
            pass
    return os.getenv("QBIT_PASSWORD", "")


def configure():
    r = reglages()
    return bool(r["prowlarr"] and r["prowlarr_cle"] and r["qbit"] and r["nok"])


def chemin_local(p: str) -> Path:
    """Chemin vu par qBittorrent → chemin vu par MouFlanga (réglage facultatif « qbit=>local »)."""
    m = reglages()["chemins"]
    if "=>" in m:
        a, b = (x.strip().rstrip("/") for x in m.split("=>", 1))
        if a and p.startswith(a):
            return Path(b + p[len(a):])
    return Path(p)


# ---------------------------------------------------------------- Prowlarr

def badges(titre: str) -> list[str]:
    t = titre.lower()
    out = []
    if re.search(r"\b(french|fr|vf|truefrench|multi)\b", t):
        out.append("🇫🇷 FR")
    if re.search(r"digital|num[ée]rique|web[ -]?dl", t):
        out.append("Digital")
    elif re.search(r"\bscan", t):
        out.append("Scan")
    if re.search(r"int[ée]grale|complete|complet\b", t):
        out.append("Intégrale")
    m = re.search(r"\bt(?:omes?)?\.?\s?(\d{1,3})\s?(?:-|à|a|to)\s?t?(\d{1,3})\b", t)
    if m:
        out.append(f"T{int(m.group(1))}–{int(m.group(2))}")
    elif re.search(r"(\d{1,3})\s*tomes", t):
        out.append(re.search(r"(\d{1,3})\s*tomes", t).group(1) + " tomes")
    return out


def _brut(q: str, toutes_categories=False) -> list[dict]:
    """Résultats de Prowlarr tels quels (sans profil). Une recherche vide donne les derniers torrents parus sur chaque tracker."""
    r = reglages()
    params = [("query", q), ("type", "search"), ("limit", "100")]
    if not toutes_categories:
        params += [("categories", "7000"), ("categories", "7030"), ("categories", "8000")]
    rep = requests.get(r["prowlarr"] + "/api/v1/search", params=params, headers={"X-Api-Key": r["prowlarr_cle"]}, timeout=90)
    if rep.status_code == 401:
        raise RuntimeError("Prowlarr refuse la clé API (Réglages → Connexions).")
    rep.raise_for_status()
    out = []
    for x in rep.json():
        if x.get("protocol", "torrent") != "torrent" or not (x.get("downloadUrl") or x.get("magnetUrl")):
            continue
        titre = x.get("title") or "?"
        out.append({"titre": titre, "taille": x.get("size") or 0, "sources": x.get("seeders") or 0,
                    "indexeur": x.get("indexer") or "", "date": (x.get("publishDate") or "")[:10],
                    "page": x.get("infoUrl") or "", "lien": x.get("downloadUrl") or x.get("magnetUrl"),
                    "badges": badges(titre)})
    return out


def chercher(q: str, toutes_categories=False, serie: str = "", avec_rejets: bool = False, profil="auto") -> list[dict]:
    """Résultats de Prowlarr, jugés par le profil de la série (`serie`, sinon la recherche). Les refusés ne sont rendus qu'avec
    `avec_rejets` (marqués `rejet`, en fin de liste). `profil` : "auto" = celui de la série, None = aucun, ou un profil donné."""
    out = _brut(q, toutes_categories)
    # Règles de recherche (profils) : score des formats personnalisés, refus du profil de la série
    out = regles.filtrer(out, serie or q, avec_rejets, profil)
    # refusés en dernier, puis les torrents sans aucune source (rien à télécharger), puis le score des formats ;
    # à score égal : VF, intégrale, digital, et nombre de sources
    out.sort(key=lambda x: (bool(x.get("rejet")), not x["sources"], -x.get("score", 0), "🇫🇷 FR" not in x["badges"],
                            "Intégrale" not in x["badges"], "Digital" not in x["badges"], -x["sources"]))
    return out


def flux() -> list[dict]:
    """📡 Derniers torrents parus sur tous les trackers, en une seule demande à Prowlarr (comme le flux RSS de Sonarr). Sans profil :
    le flux sert seulement à repérer qu'une série surveillée a du nouveau ; sa vraie recherche juge ensuite les torrents."""
    return _brut("")


_LIENS = {}                       # numéro → (lien de téléchargement, instant) : gardés ici, jamais envoyés au navigateur
_LIENS_MAX, _LIENS_DUREE = 1000, 2 * 3600


def publier(resultats: list) -> list:
    """Résultats de recherche pour le navigateur : sans lien de téléchargement (celui de Prowlarr contient sa clé API) mais avec un numéro
    (`id`) que `lien_de` retrouve pendant deux heures. Les liens magnet, qui ne contiennent aucune clé, restent tels quels."""
    maintenant, out = time.time(), []
    with _verrou:
        for k in [k for k, (_, t) in _LIENS.items() if maintenant - t > _LIENS_DUREE]:
            del _LIENS[k]
        for r in resultats:
            lien = r.get("lien") or ""
            ident = hashlib.sha1(lien.encode("utf-8")).hexdigest()[:16]
            _LIENS[ident] = (lien, maintenant)
            out.append({**{k: v for k, v in r.items() if k != "lien"}, "id": ident, **({"lien": lien} if lien.startswith("magnet:") else {})})
        while len(_LIENS) > _LIENS_MAX:
            del _LIENS[min(_LIENS, key=lambda k: _LIENS[k][1])]
    return out


def lien_de(ident: str) -> str:
    """Lien de téléchargement d'un résultat publié (« » s'il est inconnu ou trop ancien : relancer la recherche)."""
    with _verrou:
        e = _LIENS.get(str(ident or ""))
    return e[0] if e and time.time() - e[1] <= _LIENS_DUREE else ""


# ---------------------------------------------------------------- qBittorrent

class Qbit:
    def __init__(self):
        r = reglages()
        self.url, self.s = r["qbit"], requests.Session()
        self.s.headers["Referer"] = self.url
        rep = self.s.post(self.url + "/api/v2/auth/login", data={"username": r["qbit_user"], "password": r["qbit_mdp"]}, timeout=15)
        if rep.status_code != 200 or rep.text.strip() != "Ok.":
            raise RuntimeError("qBittorrent refuse l'identifiant ou le mot de passe (Réglages → Connexions).")

    def appel(self, chemin, **data):
        rep = self.s.post(self.url + "/api/v2/" + chemin, data=data, timeout=30)
        if rep.status_code >= 400 and not (chemin == "torrents/createCategory" and rep.status_code == 409):
            raise RuntimeError(f"qBittorrent : {chemin} → erreur {rep.status_code} {rep.text[:100]}")
        return rep

    def info(self, **params):
        return self.s.get(self.url + "/api/v2/torrents/info", params=params, timeout=30).json()

    def preparer_categorie(self):
        r = reglages()
        cats = self.s.get(self.url + "/api/v2/torrents/categories", timeout=15).json()
        if CATEGORIE not in cats:
            self.appel("torrents/createCategory", category=CATEGORIE, savePath=r["nok"])
        elif (cats[CATEGORIE].get("savePath") or "").rstrip("/") != r["nok"].rstrip("/"):
            self.appel("torrents/editCategory", category=CATEGORIE, savePath=r["nok"])


def tester() -> list[str]:
    """Vérifie Prowlarr, qBittorrent (et la catégorie), et les dossiers. Renvoie des lignes lisibles."""
    r, lignes = reglages(), []
    try:
        rep = requests.get(r["prowlarr"] + "/api/v1/indexer", headers={"X-Api-Key": r["prowlarr_cle"]}, timeout=15)
        rep.raise_for_status()
        actifs = [i for i in rep.json() if i.get("enable")]
        lignes.append(f"✅ Prowlarr : {len(actifs)} indexeur(s) actif(s)")
    except Exception as e:
        lignes.append(f"❌ Prowlarr : {e}")
    try:
        q = Qbit()
        version = q.s.get(q.url + "/api/v2/app/version", timeout=15).text
        q.preparer_categorie()
        lignes.append(f"✅ qBittorrent {version} : catégorie « {CATEGORIE} » prête")
    except Exception as e:
        lignes.append(f"❌ qBittorrent : {e}")
    for nom, d in (("arrivée (NOK)", r["nok"]), ("partage (OK)", r["ok"])):
        if not d:
            lignes.append(f"⚠ Dossier {nom} : pas réglé")
            continue
        p = chemin_local(d)
        try:
            p.mkdir(parents=True, exist_ok=True)
            lignes.append(f"✅ Dossier {nom} : {p}" if os.access(p, os.W_OK) else f"❌ Dossier {nom} : {p} en lecture seule")
        except OSError as e:
            lignes.append(f"❌ Dossier {nom} : {e}")
    return lignes


# ---------------------------------------------------------------- suivi des téléchargements

def _lire():
    try:
        d = json.loads(_ETAT["fichier"].read_text(encoding="utf-8"))
        return d if isinstance(d, list) else []
    except (OSError, ValueError):
        return []


def _ecrire(d):
    f = _ETAT["fichier"]
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(d[-HISTORIQUE:], ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, f)


def _maj(jid, **kw):
    with _verrou:
        d = _lire()
        for j in d:
            if j["id"] == jid:
                j.update(kw)
        _ecrire(d)


def deja_pris() -> set:
    """Noms des torrents déjà envoyés à qBittorrent (en cours, importés, ratés ou supprimés à la main) : jamais repris tout seuls,
    jamais reproposés. Un torrent raté sert ainsi de liste noire : la recherche passe au suivant. Sauf un ajout qui n'a jamais abouti
    (qBittorrent n'a pas pu récupérer le fichier chez Prowlarr) : rien n'a été téléchargé, il reste proposable."""
    return {j.get("titre") for j in _lire() if j.get("titre") and not j.get("ajout_echoue")}


def en_cours_de(serie: str) -> list:
    """Torrents de cette série pas encore finis (téléchargement, import, choix à faire)."""
    return [j for j in _lire() if j.get("serie") == serie and j.get("etat") in EN_COURS]


def stagnation_heures() -> float:
    """Au bout de combien d'heures sans aucun progrès un téléchargement est déclaré raté (réglage TORRENTS_STAGNATION_H, 24 par défaut)."""
    try:
        return max(1.0, float(os.getenv("TORRENTS_STAGNATION_H", "24").replace(",", ".")))
    except ValueError:
        return 24.0


def suivre_avance(j: dict, t: dict, maintenant: datetime) -> tuple:
    """({avance, avance_le} à garder, raison du blocage ou « »). Un torrent qui avance, en pause ou en file d'attente repart à zéro ;
    un torrent actif qui n'a pas avancé depuis stagnation_heures() est bloqué (sources mortes, fichiers disparus…)."""
    fmt = "%Y-%m-%d %H:%M"
    avance = round(float(t.get("progress") or 0), 4)
    neuf = {"avance": avance, "avance_le": maintenant.strftime(fmt)}
    if avance > float(j.get("avance") or 0) or t.get("state") not in ETATS_ACTIFS:
        return neuf, ""
    try:
        depuis = datetime.strptime(j.get("avance_le") or j.get("debut") or "", fmt)
    except ValueError:
        return neuf, ""
    heures = (maintenant - depuis).total_seconds() / 3600
    if heures < stagnation_heures():
        return {}, ""
    duree = f"{int(heures // 24)} jours" if heures >= 48 else f"{int(heures)} h"
    return {}, f"aucun progrès depuis {duree}" + ("" if t.get("num_seeds") else ", aucune source")


def rater(q, j: dict, t: dict, raison: str):
    """Téléchargement bloqué : retiré de qBittorrent (seulement un torrent de la catégorie de MouFlanga, avec ses fichiers incomplets)
    et marqué « raté » : il ne sera plus jamais proposé ni repris."""
    retire = False
    if (t.get("category") or CATEGORIE) == CATEGORIE and t.get("hash"):
        try:
            q.appel("torrents/delete", hashes=t["hash"], deleteFiles="true")
            retire = True
        except Exception as e:
            logger.warning("Retrait du torrent bloqué %s impossible : %s", j.get("titre"), e)
    _maj(j["id"], etat="rate", rate_le=datetime.now().strftime("%Y-%m-%d %H:%M"),
         message=f"Raté : {raison}." + (" Retiré de qBittorrent." if retire else "") + " Il ne sera plus proposé.")
    logger.info("Torrent raté (%s) : %s", raison, j.get("titre"))


def demander_choix(jid, tomes) -> str:
    """Message d'une tâche « à valider » : les tomes qui existent déjà, et la question posée."""
    liste = ", ".join(f"{t:02d}" for t in sorted(tomes))
    return f"Tomes déjà présents : {liste}. À toi de choisir."


def decider_torrent(jid, remplacer: bool):
    _maj(jid, remplacer=remplacer, etat="telechargement", decoupage_confirme=True,         # choix fait en connaissance de cause : plus de question
         message="Choix enregistré : remplacer les tomes" if remplacer else "Choix enregistré : ajouter les manquants")


def reprendre_choix_perdus() -> int:
    """Répare ce que l'ancien défaut a laissé (13/11/2026) : un torrent lancé depuis l'appli, tombé sur des tomes déjà là, était
    mis en « erreur : fichiers introuvables » dès qu'on touchait Remplacer ou Ajouter les manquants. Il retrouve son choix."""
    n = 0
    with _verrou:
        d = _lire()
        for j in d:
            if (j.get("etat") == "erreur" and not j.get("paires") and j.get("remplacer") is None
                    and str(j.get("message", "")).startswith("Fichiers introuvables (dossier renommé")):
                j.update(etat="a_valider", progression=100, message="Des tomes sont déjà présents. À toi de choisir.")
                n += 1
        if n:
            _ecrire(d)
    return n


def rappeler_a_valider(envoyer):
    """Une tâche en attente de choix est rappelée une fois par jour (Telegram), jusqu'à la décision."""
    fmt = "%Y-%m-%d %H:%M"
    maintenant = datetime.now()
    for j in _lire():
        if j.get("etat") != "a_valider":
            continue
        if maintenant - datetime.strptime(j.get("rappel_le") or j["debut"], fmt) < timedelta(hours=24):
            continue
        envoyer(f"🧲 MouFlanga : « {j['serie']} » attend ton choix (remplacer tout ou ajouter les manquants) dans Télécharger → ⏳ En cours.")
        _maj(j["id"], rappel_le=maintenant.strftime(fmt))


def _forcer_demarrage(q, jid):
    """Un torrent fraîchement ajouté reste parfois « bloqué » en attendant sa première annonce au tracker :
    on le force à démarrer dès qu'il apparaît, pour éviter qu'il ne stagne sans intervention manuelle."""
    for _ in range(5):
        time.sleep(1)
        infos = q.info(tag=f"mf-{jid}")
        if infos:
            try:
                q.appel("torrents/setForceStart", hashes=infos[0]["hash"], value="true")
            except Exception as e:
                logger.warning("Forçage du démarrage impossible : %s", e)
            return True
    return False


def lancer(lien: str, titre: str, serie: str, remplacer: bool | None = None, page: str = "", manuel: bool = False) -> dict:
    r = reglages()
    q = Qbit()
    q.preparer_categorie()
    jid = uuid.uuid4().hex[:10]
    q.appel("torrents/add", urls=lien, category=CATEGORIE, tags=f"mouflanga,mf-{jid}", savepath=r["nok"], autoTMM="false")
    apparu = _forcer_demarrage(q, jid)
    # « torrents/add » répond « Ok. » dès que la demande est prise : qBittorrent va ensuite chercher le fichier .torrent chez Prowlarr,
    # et peut échouer plus tard (« L'opération a été annulée » : Rave, 13/11). Tant qu'il n'est pas apparu, on le sait (attend_ajout).
    j = {"id": jid, "titre": titre, "serie": serie, "remplacer": remplacer, "etat": "telechargement", "progression": 0, "debut": datetime.now().strftime("%Y-%m-%d %H:%M"),
         "message": "Envoyé à qBittorrent" if apparu else "Envoyé à qBittorrent : en attente du fichier de Prowlarr…",
         **({} if apparu else {"attend_ajout": True}), **({"manuel": True} if manuel else {}), "lien_empreinte": empreinte_lien(lien), **({"page": page} if str(page).startswith("https://") and len(page) <= 600 else {})}
    with _verrou:
        d = _lire()
        d.append(j)
        _ecrire(d)
    logger.info("Torrent envoyé à qBittorrent : %s → série « %s »", titre, serie)
    return j


def empreinte_lien(lien: str) -> str:
    """Empreinte du lien de Prowlarr (qui contient sa clé : jamais gardé tel quel) pour le reconnaître dans le journal de qBittorrent."""
    return hashlib.sha256(str(lien or "").encode()).hexdigest()[:16]


_DOUBLON = re.compile(r"(?:en double|duplicate)", re.I)
_EXISTANT = re.compile(r"(?:Torrent existant|Existing torrent)\s*:\s*(.+?)(?:\.\s*(?:Résultat|Result)\b|$)", re.I)


def doublon_dans_journal(q, empreinte: str) -> str | None:
    """qBittorrent a refusé ce lien parce que le MÊME torrent (même contenu) y est déjà : renvoie le nom du torrent existant
    (« » s'il n'est pas écrit), None sinon. Lu dans son journal, la ligne étant reconnue par l'empreinte du lien (jamais affiché)."""
    if not empreinte:
        return None
    try:
        log = q.s.get(q.url + "/api/v2/log/main", params={"normal": "true", "info": "true", "warning": "true", "critical": "true"},
                      timeout=30).json()
    except Exception:
        return None
    for e in reversed(log[-500:] if isinstance(log, list) else []):
        m = str(e.get("message") or "")
        if not _DOUBLON.search(m):
            continue
        if any(empreinte_lien(u.rstrip('".,;')) == empreinte for u in re.findall(r"https?://[^\s\"]+", m)):
            x = _EXISTANT.search(m)
            return x.group(1).strip() if x else ""
    return None


def liste():
    return list(reversed(_lire()))


_SIGNATURES = {".cbz": b"PK", ".zip": b"PK", ".cbr": b"Rar!", ".rar": b"Rar!", ".7z": b"7z\xbc\xaf", ".pdf": b"%PDF"}


def _ext_cachee(f: Path) -> str:
    """« Tome 01.cbz.part » : extension laissée par l'auteur du torrent sur un fichier pourtant complet. Renvoie la vraie
    extension (« .cbz ») si le contenu est bien une archive de ce type, sinon ""."""
    if f.suffix.lower() != ".part":
        return ""
    ext = Path(f.stem).suffix.lower()
    if ext not in _SIGNATURES:
        return ""
    try:
        with open(f, "rb") as h:
            debut = h.read(8)
    except OSError:
        return ""
    if debut.startswith(_SIGNATURES[ext]):
        return ext
    # « .cbz » qui contient en fait du RAR (ou l'inverse) : le contenu décide
    bd = ext in (".cbz", ".cbr")
    for vraie, sig in _SIGNATURES.items():
        if debut.startswith(sig) and (vraie in (".cbz", ".cbr")) == bd and vraie not in (".7z", ".pdf"):
            return vraie
    return ""


def suffixe(f: Path) -> str:
    """Extension utile d'un fichier de torrent (« .cbz » même pour « Tome 01.cbz.part » complet)."""
    return _ext_cachee(f) or f.suffix.lower()


def nom_sans_ext(f: Path) -> str:
    """« Tokyo Revengers T01 - Ken Wakui » pour « Tokyo Revengers T01 - Ken Wakui.cbz.part »."""
    return Path(f.stem).stem if _ext_cachee(f) else f.stem


def fichiers_du_torrent(source: Path) -> list[Path]:
    fichiers = [source] if source.is_file() else [f for f in sorted(source.rglob("*")) if f.is_file()]
    return [f for f in fichiers if suffixe(f) in EXT_IMPORT]


def lier(f: Path, cible: Path):
    """Place un fichier du torrent DIRECTEMENT sous son nom définitif.
    Par défaut une vraie copie (réglage TORRENTS_COPIE) : le fichier de MouFlanga est indépendant du torrent, on peut le
    renommer, le déplacer ou fusionner la série tout de suite ; effacer le torrent et ses fichiers ne le touche pas.
    Sinon un lien physique (aucune place en plus, mais le NAS refuse de le renommer tant que qBittorrent le partage)."""
    cible.parent.mkdir(parents=True, exist_ok=True)
    if not copie_active():
        try:
            os.link(f, cible)
            return
        except OSError:
            pass
    tmp = cible.with_name("." + cible.name + ".copie")          # copie à moitié faite (coupure) : jamais prise pour un tome
    try:
        shutil.copyfile(f, tmp)
        os.replace(tmp, cible)
    finally:
        if tmp.exists():
            tmp.unlink()


def corriger_series():
    """« Kurokos Basket Extra Game » rangé à tort dans « Kurokos Basket » : un torrent en attente ou à valider dont le nom
    est en fait celui d'une suite (« Kurokos Basket : Extra Game ») change de série ; s'il est déjà rangé à part, il est clos."""
    if not _ETAT.get("nom_serie"):
        return
    with _verrou:
        d = _lire()
    for j in d:
        if j.get("etat") not in ("telechargement", "a_valider") or j.get("manuel"):
            continue
        try:
            nouveau = _ETAT["nom_serie"](j.get("titre") or "")
        except Exception:
            continue
        if not nouveau or not nouveau.startswith(j["serie"] + " : "):
            continue
        existantes = _ETAT["existantes"]() if _ETAT.get("existantes") else []
        deja = next((e for e in existantes if e == nouveau or e.startswith(nouveau + " - ") or e.startswith(nouveau + " (")), None)
        if deja:
            logger.info("Torrent %s : déjà rangé dans « %s »", j.get("titre"), deja)
            _maj(j["id"], serie=deja, etat="fini", progression=100, message=f"Déjà rangé à part dans « {deja} » (suite de « {j['serie']} »).")
            continue
        logger.info("Torrent %s : série corrigée « %s » → « %s »", j.get("titre"), j["serie"], nouveau)
        _maj(j["id"], serie=nouveau, etat="telechargement", remplacer=None,
             message=f"Série corrigée : suite de « {j['serie']} », rangée à part.")


def surveiller(importer_serie, envoyer, manga_dir):
    """Boucle (toutes les minutes) : téléchargement fini → copie, import, puis déplacement vers « OK »."""
    with _verrou:                                 # import coupé par un redémarrage : on le reprend
        d = _lire()
        for j in d:
            if j.get("etat") == "import":
                j.update(etat="telechargement", message="Reprise après redémarrage")
        _ecrire(d)
    try:
        if reprendre_choix_perdus():
            logger.info("Torrents remis en attente de ton choix (erreur « fichiers introuvables » due à un ancien défaut)")
    except Exception as e:
        logger.warning("Reprise des choix perdus : %s", e)
    while True:
        time.sleep(60)
        if not configure():
            continue
        try:
            q = Qbit()
            adopter(q)
        except Exception as e:
            logger.warning("Suivi des torrents : %s", e)
            continue
        try:
            corriger_series()
        except Exception as e:
            logger.warning("Correction des séries de torrents : %s", e)
        try:
            if _ETAT.get("appliquer_regles"):
                _ETAT["appliquer_regles"]()          # choix retenus (« toujours faire ce choix ») : aussi pour les demandes déjà en attente
        except Exception as e:
            logger.warning("Application des choix retenus : %s", e)
        en_cours = [j for j in _lire() if j["etat"] in ("telechargement", "import")]
        if en_cours:
            traiter(q, en_cours, importer_serie, envoyer, manga_dir)
        rappeler_a_valider(envoyer)


def adopter(q):
    """Torrents ajoutés à la main dans qBittorrent avec la catégorie « mouflanga » : suivis et importés comme les autres.
    Le nom de la série est déduit du nom du torrent (même nettoyage que l'import des archives, série existante reconnue)."""
    for t in q.info(category=CATEGORIE):
        etiquettes = [x.strip() for x in (t.get("tags") or "").split(",")]
        if any(x.startswith("mf-") for x in etiquettes):
            continue
        jid = uuid.uuid4().hex[:10]
        nom = _ETAT["nom_serie"](t.get("name") or "") if _ETAT.get("nom_serie") else (t.get("name") or "manga")
        q.appel("torrents/addTags", hashes=t["hash"], tags=f"mouflanga,mf-{jid}")
        with _verrou:
            d = _lire()
            remplacer = True if _ETAT.get("remplacer_auto") and _ETAT["remplacer_auto"](nom, t.get("name") or "") else None
            d.append({"id": jid, "titre": t.get("name") or "?", "serie": nom, "remplacer": remplacer, "etat": "telechargement",
                      "progression": round((t.get("progress") or 0) * 100), "debut": datetime.now().strftime("%Y-%m-%d %H:%M"),
                      "manuel": True, "message": "Ajouté à la main dans qBittorrent"})
            _ecrire(d)
        logger.info("Torrent ajouté à la main repris : %s → série « %s »", t.get("name"), nom)


def traiter(q, en_cours, importer_serie, envoyer, manga_dir):
    """Un passage du suivi : progression, ou copie + import + déplacement vers « OK » quand c'est fini."""
    rates, echecs, doublons = [], [], []
    if True:
        for j in en_cours:
            if j["etat"] != "telechargement":
                continue
            try:
                infos = q.info(tag=f"mf-{j['id']}")
                if not infos and j.get("attend_ajout"):
                    # jamais apparu dans qBittorrent : il peut encore être en train de chercher le fichier chez Prowlarr, puis il abandonne
                    if _minutes_depuis(j.get("debut")) < ATTENTE_AJOUT_MIN:
                        continue
                    existant = doublon_dans_journal(q, j.get("lien_empreinte"))
                    if existant is not None:
                        # même contenu qu'un torrent déjà dans qBittorrent : rien de nouveau à télécharger, plus jamais proposé
                        _maj(j["id"], etat="erreur", doublon=True, attend_ajout=False,
                             message="Rien à télécharger : qBittorrent a déjà exactement ce contenu"
                                     + (f" (« {existant[:90]} »)" if existant else "") + ", seul le nom du torrent change. Il ne sera plus proposé.")
                        doublons.append({**j, "existant": existant})
                        continue
                    _maj(j["id"], etat="erreur", ajout_echoue=True, attend_ajout=False,
                         message="qBittorrent n'a pas pu récupérer le fichier .torrent chez Prowlarr (ajout annulé ou trop lent) : "
                                 "rien n'a été téléchargé. Tu peux le relancer.")
                    echecs.append(j)
                    continue
                if not infos:
                    _maj(j["id"], etat="rate", rate_le=datetime.now().strftime("%Y-%m-%d %H:%M"),
                         message="Introuvable dans qBittorrent (supprimé à la main ?) : il ne sera plus proposé.")
                    rates.append({**j, "raison": "supprimé de qBittorrent", "chercher": False})
                    continue
                t = infos[0]
                if j.get("attend_ajout"):
                    _maj(j["id"], attend_ajout=False)
                if t.get("progress", 0) < 1:
                    garder, bloque = suivre_avance(j, t, datetime.now())
                    if bloque and j.get("manuel"):      # ajouté à la main : jamais retiré pour lenteur, c'est son choix
                        bloque, garder = "", {}
                    if bloque:
                        rater(q, j, t, bloque)
                        rates.append({**j, "raison": bloque, "chercher": True})
                        continue
                    _maj(j["id"], progression=round(t.get("progress", 0) * 100), message=t.get("state", ""), **garder)
                    continue
                source = chemin_local(t.get("content_path") or str(Path(t["save_path"]) / t["name"]))
                if _ETAT.get("decoupage") and j.get("remplacer") is not False and not j.get("decoupage_confirme"):
                    try:                                      # remplacer un tome par un autre découpage mélangerait deux éditions : on demande
                        diff = _ETAT["decoupage"](j["serie"], source, j)
                    except Exception as e:
                        logger.warning("Contrôle du découpage de %s : %s", j.get("titre"), e)
                        diff = []
                    if diff:
                        msg = ("Autre découpage ? " + ", ".join(f"T{t:02d} : {n} pages dans le torrent, {a} dans ton tome" for t, n, a in diff[:4])
                               + (" …" if len(diff) > 4 else "") + ". Remplacer mélangerait deux éditions. À toi de choisir.")
                        _maj(j["id"], etat="a_valider", progression=100, decoupage=True, message=msg[:300])
                        envoyer(f"🧲 MouFlanga : « {j['serie']} » : ce torrent n'a pas le même découpage que tes tomes ({msg[:150]}) "
                                "Choisis dans Télécharger → ⏳ En cours.")
                        continue
                if j.get("remplacer") is None and _ETAT.get("doublons"):
                    deja = _ETAT["doublons"](j["serie"], source)
                    regle = _ETAT["regle"](j["serie"]) if deja and _ETAT.get("regle") else None
                    if regle == "ignorer":           # choix retenu pour cette série : appliqué sans redemander
                        _maj(j["id"], etat="fini", progression=100, message="Tomes déjà là : ton choix retenu « ne rien faire » appliqué.")
                        continue
                    if regle:
                        j["remplacer"] = regle == "remplacer"
                        _maj(j["id"], remplacer=j["remplacer"], message=f"Choix retenu appliqué tout seul : {regle}")
                        deja = None
                    if deja:
                        msg = demander_choix(j["id"], deja)
                        _maj(j["id"], etat="a_valider", progression=100, message=msg)
                        envoyer(f"🧲 MouFlanga : « {j['serie']} » contient déjà des tomes ({msg}). "
                                "Choisis dans Télécharger → ⏳ En cours : remplacer tout ou ajouter les manquants.")
                        continue
                _maj(j["id"], etat="import", progression=100, message="Rangement dans la bibliothèque…")
                fin = importer_serie(j["serie"], source, bool(j.get("remplacer")))
                if reglages()["ok"]:
                    q.appel("torrents/setLocation", hashes=t["hash"], location=reglages()["ok"])
                _maj(j["id"], etat="fini", message=(fin or "Importé").split("\n")[0][:200])
                if _ETAT.get("volumes"):
                    _ETAT["volumes"](j["serie"], j["titre"])
                rapport = None
                if _ETAT.get("rapport"):
                    try:
                        rapport = _ETAT["rapport"](j["serie"], j["titre"])      # compte rendu complet (app.py)
                    except Exception as e:
                        logger.warning("Compte rendu de %s : %s", j["serie"], e)
                envoyer(rapport or f"🧲 MouFlanga : « {j['serie']} » importé depuis le torrent {j['titre'][:80]}\n{fin or ''}".strip())
            except Exception as e:
                logger.warning("Torrent %s : %s", j["titre"], e)
                _maj(j["id"], etat="erreur", message=str(e)[:200])
                envoyer(f"⚠️ MouFlanga : import du torrent {j['titre'][:80]} impossible : {e}")
    if doublons:
        envoyer(f"ℹ️ MouFlanga : {len(doublons)} torrent(s) déjà présents dans qBittorrent sous un autre nom (même contenu) : rien de nouveau, "
                "ils ne seront plus proposés.\n" + "\n".join(f"• {j['serie']} : {j['titre'][:70]} = {(j.get('existant') or '?')[:60]}" for j in doublons[:10]))
    if echecs:
        envoyer(f"⚠️ MouFlanga : {len(echecs)} torrent(s) n'ont pas pu être envoyés à qBittorrent (Prowlarr n'a pas livré le fichier ; rien n'a été "
                "téléchargé). Relance-les depuis la fiche de la série.\n" + "\n".join(f"• {j['serie']} : {j['titre'][:80]}" for j in echecs[:10]))
    if rates:
        if _ETAT.get("apres_rate"):
            try:
                _ETAT["apres_rate"](rates)          # app.py : un seul message, puis une autre version cherchée pour les séries surveillées
                return
            except Exception as e:
                logger.warning("Suite des torrents ratés : %s", e)
        envoyer("⛔ MouFlanga : téléchargement raté, retiré de qBittorrent\n"
                + "\n".join(f"• {j['serie']} : « {j['titre'][:80]} » ({j['raison']})" for j in rates))
