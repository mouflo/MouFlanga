/* MouFlanga · liste des séries et page d'une série */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  async function api(url, opts) {
    var res = await fetch(url, opts), data = {};
    if (res.status === 401) { location.href = '/login'; throw new Error('Session expirée'); }
    try { data = await res.json(); } catch (e) {}
    if (!res.ok && !data.error) data.error = 'Erreur ' + res.status;
    return data;
  }
  function post(url, body) { return api(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body || {})}); }
  function note(id, text, kind) { $(id).innerHTML = text ? '<div class="mou-note ' + (kind || 'err') + '">' + esc(text) + '</div>' : ''; }
  function pref(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function setPref(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // Marque de la couverture : statut officiel (AniList) comparé à ce qu'il y a sur le NAS
  var ETATS = {fini: ['✅ Fini', 'Série terminée, tout est là'], incomplet: ['⚠ Incomplet', 'Série terminée, mais il manque des tomes ou chapitres'],
    en_cours: ['🔄 En cours', 'Encore en parution'], pause: ['⏸ En pause', 'Parution en pause']};
  // 1234,5 Mo → « 1,2 Go » ; sinon des Mo arrondis
  function taille(mo) {
    mo = +mo || 0;
    return mo >= 1000 ? (mo / 1024).toFixed(1).replace('.', ',') + ' Go' : Math.round(mo) + ' Mo';
  }
  var series = [], current = null, suiviRangement = null, tomesOuverts = {};

  function lue(s) { return s.chapters > 0 && s.read >= s.chapters; }
  function enParution(s) { return s.etat === 'en_cours' || s.etat === 'pause'; }
  // Trois menus cumulables : Ma lecture · Parution · Tri (+ recherche et lettres)
  var FILTRES = {
    lecture: {titre: '📖 Ma lecture', choix: [['', 'Toutes'], ['lecture', 'En cours de lecture', 'En cours'], ['nonlu', 'Pas commencées'], ['lu', 'Déjà lues'], ['favori', '⭐ Mes favorites', '⭐ Favorites']],
      garde: {lecture: function (s) { return s.read > 0 && s.read < s.chapters; }, nonlu: function (s) { return !s.read; }, lu: lue,
              favori: function (s) { return !!s.favori; }}},
    parution: {titre: '🗞 Parution', choix: [['', 'Toutes'], ['fini', 'Complètes'], ['manque', 'Il en manque'], ['parution', 'En cours de parution', 'En parution']],
      garde: {fini: function (s) { return s.etat === 'fini'; }, manque: function (s) { return !!s.manque; }, parution: enParution}},
    univers: {titre: '🌌 Univers', choix: [['', 'Tous']]},
    tri: {titre: '↕ Tri', choix: [['az', 'A → Z'], ['za', 'Z → A'], ['added', 'Ajoutées récemment', 'Ajoutées'], ['recent', 'Lues récemment', 'Lues réc.'], ['progression', 'Progression'], ['univers', 'Univers (ordre de lecture)', 'Univers'], ['auteur', 'Auteur', 'Auteur'], ['editeur', 'Éditeur', 'Éditeur'], ['note', 'Mieux notées', 'Notes'], ['note_bas', 'Moins bien notées', 'Pires notes']]}
  };
  var choixFiltre = {lecture: pref('mfLecture', ''), parution: pref('mfParution', ''), univers: '', tri: pref('mfTri2', 'az')};
  Object.keys(FILTRES).forEach(function (k) {     // ancien choix qui n'existe plus : valeur par défaut
    if (!FILTRES[k].choix.some(function (c) { return c[0] === choixFiltre[k]; })) choixFiltre[k] = FILTRES[k].choix[0][0];
  });
  function libelle(k, court) { var c = FILTRES[k].choix.filter(function (c) { return c[0] === choixFiltre[k]; })[0]; return c ? (court && c[2] || c[1]) : ''; }
  function drawFiltres() {
    document.querySelectorAll('#filtres .filtre').forEach(function (f) {
      var k = f.dataset.filtre, F = FILTRES[k];
      f.querySelector('.filtre-val').textContent = libelle(k, true);
      f.classList.toggle('actif', k !== 'tri' && !!choixFiltre[k]);
      f.querySelector('.filtre-menu').innerHTML = '<div class="filtre-titre">' + F.titre + '</div>' + F.choix.map(function (c) {
        return '<button type="button" data-val="' + c[0] + '"' + (c[0] === choixFiltre[k] ? ' class="on"' : '') + '>' + esc(c[1]) + '</button>';
      }).join('');
    });
  }
  function fermerFiltres(sauf) {
    document.querySelectorAll('#filtres .filtre-menu').forEach(function (m) { if (m !== sauf) m.hidden = true; });
  }
  function sorted(list, toutes) {
    if (!toutes) {                                   // « toutes » = toute la bibliothèque, seul le tri compte (flèches ‹ ›)
      var q = sansAccents($('search').value.trim());
      var qc = compact(q);                              // « belzebub » trouve « Beelzebub » (lettres doublées ignorées)
      list = list.filter(function (s) { return !q || sansAccents(s.title + ' ' + (s.auteur || '') + ' ' + (s.editeur || '') + ' ' + (s.univers || '')).indexOf(q) >= 0 || (qc.length >= 3 && compact(s.title).indexOf(qc) >= 0); });   // recherche aussi par auteur et éditeur
      if (lettre && !q) list = list.filter(function (s) { return lettreDe(s.title) === lettre; });
      if (choixFiltre.univers) list = list.filter(function (s) { return s.univers === choixFiltre.univers; });
      ['lecture', 'parution'].forEach(function (k) {
        var g = FILTRES[k].garde[choixFiltre[k]]; if (g) list = list.filter(g);
      });
    }
    var titre = function (a, b) { return a.title.localeCompare(b.title, 'fr', {numeric: true}); };
    var pc = function (s) { return s.chapters ? s.read / s.chapters : 0; };
    var by = {
      az: titre,
      za: function (a, b) { return titre(b, a); },
      recent: function (a, b) { return (b.last_read || '').localeCompare(a.last_read || '') || titre(a, b); },
      added: function (a, b) { return b.added - a.added || titre(a, b); },
      progression: function (a, b) { return pc(b) - pc(a) || titre(a, b); },
      univers: function (a, b) {                       // d'abord les univers (par nom), dans l'ordre de lecture, puis le reste
        if (!a.univers !== !b.univers) return a.univers ? -1 : 1;
        return (a.univers || '').localeCompare(b.univers || '', 'fr')
          || ((a.ordre_univers || 9999) - (b.ordre_univers || 9999)) || titre(a, b);
      },
      auteur: function (a, b) { return (a.auteur || '\uffff').localeCompare(b.auteur || '\uffff', 'fr') || titre(a, b); },
      editeur: function (a, b) { return (a.editeur || '\uffff').localeCompare(b.editeur || '\uffff', 'fr') || titre(a, b); },
      // séries sans note toujours en dernier, dans les deux sens
      note: function (a, b) { return (b.note || -1) - (a.note || -1) || titre(a, b); },
      note_bas: function (a, b) { return (a.note || 99) - (b.note || 99) || titre(a, b); }
    };
    return list.sort(by[choixFiltre.tri] || titre);
  }

  // Recherche sans accents ni majuscules, et index des lettres (comme la page Télécharger)
  function sansAccents(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function compact(t) { return sansAccents(t).replace(/(.)\1+/g, '$1'); }
  function lettreDe(t) { var c = sansAccents(t).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }
  var lettre = '';
  function drawLettres() {
    var q = $('search').value.trim(), toutes = [];
    series.forEach(function (s) { var l = lettreDe(s.title); if (toutes.indexOf(l) < 0) toutes.push(l); });
    toutes.sort(function (a, b) { return a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b); });
    if (lettre && toutes.indexOf(lettre) < 0) lettre = '';
    $('lettres').hidden = !!q || series.length < 12;
    // Alphabet complet (pour un alignement régulier) ; les lettres sans série sont grisées
    var alphabet = ['#'].concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
    $('lettres').innerHTML = '<button type="button" class="toutes' + (lettre ? '' : ' actif') + '" data-lettre="" title="Toutes les lettres" aria-label="Toutes les lettres">✱</button>' +
      alphabet.map(function (l) {
        var ok = toutes.indexOf(l) >= 0;
        return '<button type="button"' + (ok ? ' data-lettre="' + l + '"' : ' disabled') + (l === lettre ? ' class="actif"' : '') + '>' + l + '</button>';
      }).join('');
  }

  var GRILLE_PAGE = 36, grilleListe = [], grilleRendu = 0, grilleObs = null;     // défilement infini de la bibliothèque

  function drawGrid() {
    var noms = [];
    series.forEach(function (s) { if (s.univers && noms.indexOf(s.univers) < 0) noms.push(s.univers); });
    noms.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
    FILTRES.univers.choix = [['', 'Tous']].concat(noms.map(function (n) { return [n, n]; }));
    if (choixFiltre.univers && noms.indexOf(choixFiltre.univers) < 0) choixFiltre.univers = '';
    drawLettres(); drawFiltres();
    var list = sorted(series.slice());
    // « 12 séries · ✕ Tout remettre » dès qu'un filtre réduit la liste
    var filtre = choixFiltre.lecture || choixFiltre.parution || choixFiltre.univers || lettre;
    $('filtreResume').hidden = !filtre || !series.length;
    $('filtreResume').innerHTML = list.length + ' série' + (list.length > 1 ? 's' : '') + ' · <button type="button" id="filtreRaz">✕ Tout remettre</button>';
    dessinerReprendre(!!filtre || !!$('search').value.trim());
    if (!series.length) { $('grid').innerHTML = ''; return; }
    if (!list.length) {
      var quoi = [choixFiltre.lecture && libelle('lecture').toLowerCase(), choixFiltre.parution && libelle('parution').toLowerCase(), choixFiltre.univers && 'dans l\'univers « ' + choixFiltre.univers + ' »'].filter(Boolean).join(' et ');
      $('grid').innerHTML = '<div class="empty">' + ($('search').value.trim() ? 'Aucune série ne correspond à « ' + esc($('search').value) + ' ».'
        : 'Aucune série' + (quoi ? ' ' + esc(quoi) : '') + (lettre ? ' à la lettre ' + esc(lettre) : '') + '.') + '</div>';
      return;
    }
    // Défilement infini : les premières cartes tout de suite, les suivantes quand on approche du bas de la page
    var rendu = (list.length === grilleListe.length && grilleRendu) ? grilleRendu : GRILLE_PAGE;
    grilleListe = list;
    grilleRendu = 0;
    $('grid').innerHTML = '';
    grilleSuite(Math.max(rendu, GRILLE_PAGE));
  }

  // « Reprendre la lecture » : les séries commencées et pas finies, la dernière lue d'abord (cachée pendant une recherche ou un filtre)
  function dessinerReprendre(cache) {
    var z = $('reprendre'); if (!z) return;
    var l = cache ? [] : series.filter(function (s) { return s.last_read && !s.recherchee && s.read < s.chapters; })
      .sort(function (a, b) { return (b.last_read || '').localeCompare(a.last_read || ''); }).slice(0, 10);
    z.hidden = !l.length;
    z.innerHTML = l.length ? '<h3>▶ Reprendre la lecture</h3><div class="rep-rang">' + l.map(function (s) {
      var pct = s.chapters ? Math.round(100 * s.read / s.chapters) : 0;
      return '<div class="card rep" tabindex="0" data-id="' + esc(s.id) + '"><img class="cv" loading="lazy" alt="" src="' + esc(s.cover) + '">' +
        '<div class="nm">' + esc(s.title) + '</div><div class="bar"><i style="width:' + Math.max(pct, 3) + '%"></i></div></div>';
    }).join('') + '</div>' : '';
  }

  function carteGrille(s) {
      var left = s.chapters - s.read, pct = s.chapters ? Math.round(100 * s.read / s.chapters) : 0;
      if (s.recherchee) return '<div class="card recherchee" tabindex="0" data-id="' + esc(s.id) + '" data-recherchee="1">' +
        (s.cover ? '<img class="cv" loading="lazy" alt="" src="' + esc(s.cover) + '">' : '<div class="cv"></div>') +
        '<span class="etat recherche">📥 Recherchée' + (s.propositions ? ' · ' + s.propositions + ' 🧲' : '') + '</span>' +
        '<button type="button" class="carte-retirer" data-retirer-suivie="' + esc(s.id) + '" title="Supprimer cette fiche" aria-label="Supprimer cette fiche">✕</button>' +
        '<div class="nm">' + esc(s.title) + '</div><div class="st">Appuie pour choisir un torrent</div><div class="bar"><i style="width:0"></i></div></div>';
      return '<div class="card" tabindex="0" data-id="' + esc(s.id) + '">' +
        '<img class="cv" loading="lazy" alt="" src="' + esc(s.cover) + '">' +
        '<button type="button" class="fav' + (s.favori ? ' on' : '') + '" data-favori="' + esc(s.id) + '" aria-pressed="' + (s.favori ? 'true' : 'false') +
        '" title="' + (s.favori ? 'Retirer des favorites' : 'Mettre en favorite') + '" aria-label="Favorite">' + (s.favori ? '★' : '☆') + '</button>' +
        (ETATS[s.etat] ? '<span class="etat ' + s.etat + '" title="' + ETATS[s.etat][1] + '">' + ETATS[s.etat][0] + '</span>' : '') +
        (s.travail_complet ? '<span class="travail-ok" title="Tout est fait sur cette série (résumés, chapitres, allègement, couvertures, réécriture)">✅</span>' : '') +
        (lue(s) ? (enParution(s) ? '<span class="lue attente" title="À jour : en attente du prochain tome">⏳</span>'
                                 : '<span class="lue" title="Déjà lue">✔</span>') : '') +
        '<div class="nm">' + esc(s.title) + '</div>' +
        '<div class="st">' + esc(s.compte || (s.chapters + ' chapitre(s)')) + ' · ' + taille(s.size_mb) +
        (s.note ? ' · <span class="note-serie" title="Note ' + esc(s.note_source) + '">' + String(s.note).replace('.', ',') + '/10</span>' : '') + '</div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div></div>';
  }

  function grilleSuite(jusqua) {
    var fin = Math.min(grilleListe.length, jusqua || grilleRendu + GRILLE_PAGE);
    if (fin > grilleRendu) {
      $('grid').insertAdjacentHTML('beforeend', grilleListe.slice(grilleRendu, fin).map(carteGrille).join(''));
      grilleRendu = fin;
    }
    var sentinelle = document.getElementById('grilleSuite');
    if (grilleRendu >= grilleListe.length) {            // tout est affiché : plus rien à surveiller
      if (sentinelle) sentinelle.remove();
      if (grilleObs) { grilleObs.disconnect(); grilleObs = null; }
      return;
    }
    if (!sentinelle) {
      sentinelle = document.createElement('div');
      sentinelle.id = 'grilleSuite';
      sentinelle.style.cssText = 'height:1px;width:100%';
      $('grid').after(sentinelle);
    }
    if (!('IntersectionObserver' in window)) { grilleSuite(grilleListe.length); return; }       // vieux navigateur : tout
    if (!grilleObs) {
      grilleObs = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) grilleSuite();
      }, {rootMargin: '900px 0px'});
    }
    grilleObs.disconnect();
    grilleObs.observe(sentinelle);                      // si la sentinelle est déjà visible, la suite arrive aussitôt
  }

  // ---------- 📮 Demandes de mangas (lecteur : chercher et demander ; admin : accepter ou refuser) ----------
  var demResultats = [], demListeCourante = [];
  var DEM_STATUT = {attente: '⏳ En attente', accepte: '✅ Acceptée', refuse: '❌ Refusée', dispo: '📚 Disponible'};
  async function chargerDemandes() {
    var r = await api('/api/demandes');
    var n = r.attente || 0;
    $('nbDemandes').hidden = !(r.admin && n); $('nbDemandes').textContent = n;
    var l = r.demandes || [];
    demListeCourante = l;
    $('demListe').innerHTML = l.length ? l.map(function (x, i) {
      return '<div class="dem-ligne ' + x.statut + '">' + (x.couverture ? '<img src="' + esc(x.couverture) + '" alt="" loading="lazy">' : '<span class="dem-vide"></span>') +
        '<div class="dem-info"><b class="dem-nom" role="link" tabindex="0" data-voir-dem="' + i + '" title="Ouvrir la fiche">' + esc(x.titre) + '</b><small>' + (x.annee ? x.annee + ' · ' : '') + (r.admin ? 'par ' + esc(x.par) + ' · ' : '') + esc(x.date.slice(0, 10)) +
        '</small><span class="dem-statut">' + DEM_STATUT[x.statut] + (x.motif ? ' — ' + esc(x.motif) : '') + '</span></div><div class="dem-act">' +
        (x.statut === 'attente' ? (r.admin ? '<button type="button" data-dem="accepter" data-id="' + x.id + '">✅</button><button type="button" class="ghost" data-dem="refuser" data-id="' + x.id + '">❌</button>'
                                           : '<button type="button" class="ghost" data-dem="retirer" data-id="' + x.id + '">Retirer</button>') : '') + '</div></div>';
    }).join('') : '<div class="dem-sous">' + (r.admin ? 'Aucune demande pour l\'instant.' : 'Aucune demande pour l\'instant.') + '</div>';
  }
  function ouvrirDemandes(ouvrir) {
    $('demVue').hidden = !ouvrir;
    if (ouvrir) { chargerDemandes(); if ($('demRecherche')) $('demRecherche').focus(); }
    else if (location.hash === '#demandes') history.replaceState({}, '', location.pathname);
  }
  var demTimer = null;
  async function chercherDemande() {
    var q = $('demRecherche').value.trim();
    if (q.length < 2) { $('demResultats').innerHTML = ''; return; }
    $('demResultats').innerHTML = '<div class="dem-sous">Recherche…</div>';
    var r = await api('/api/demandes/chercher?q=' + encodeURIComponent(q));
    if (r.error) { $('demResultats').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
    demResultats = r.resultats || [];
    var dans = series.map(function (s) { return sansAccents(s.title).replace(/[^a-z0-9]/g, ''); });
    $('demResultats').innerHTML = demResultats.length ? demResultats.map(function (x, i) {
      var cle = sansAccents(x.titre).replace(/[^a-z0-9]/g, ''), cle2 = sansAccents(x.original).replace(/[^a-z0-9]/g, '');
      var deja = dans.indexOf(cle) >= 0 || (cle2 && dans.indexOf(cle2) >= 0);
      return '<div class="dem-ligne">' + (x.couverture ? '<img src="' + esc(x.couverture) + '" alt="" loading="lazy">' : '<span class="dem-vide"></span>') +
        '<div class="dem-info"><b>' + esc(x.titre) + '</b><small>' + [x.source, x.original, x.annee, x.type, x.statut, x.tomes ? x.tomes + ' tome' + (x.tomes > 1 ? 's' : '') : ''].filter(Boolean).map(esc).join(' · ') + '</small></div>' +
        '<div class="dem-act">' + (deja ? '<span class="dem-statut">📚 Déjà là</span>' : x.deja ? '<span class="dem-statut">' + DEM_STATUT[x.deja] + '</span>'
          : (document.body.classList.contains('lecteur') ? '<button type="button" data-demander="' + i + '">📮 Demander</button>'
                                                          : '<button type="button" data-ajouter="' + i + '">➕ Ajouter</button>')) + '</div></div>';
    }).join('') : '<div class="dem-sous">Aucun manga trouvé.</div>';
    if (r.indisponibles && r.indisponibles.length) $('demResultats').innerHTML += '<div class="dem-sous">Sources sans réponse : ' + esc(r.indisponibles.join(', ')) + '</div>';
    if (!document.body.classList.contains('lecteur')) $('demResultats').innerHTML += '<div class="dem-sous"><button type="button" data-manuel="1">✏️ Pas trouvé ? Saisir le manga à la main (titre, auteur, éditeur, lien)</button></div>';
  }

  async function loadList() {
    chargerDemandes();
    var r = await api('/api/library');
    series = r.series || [];
    // Archives déposées à la racine du dossier des mangas : lien vers la page d'import
    var bi = $('bandeauImport');
    bi.hidden = !(r.a_importer || r.import_en_cours);
    bi.textContent = r.import_en_cours ? '⏳ Import en cours : ' + r.import_en_cours + ' — voir l\'avancement'
      : '📦 ' + r.a_importer + ' archive' + (r.a_importer > 1 ? 's' : '') + ' à importer dans la bibliothèque — ouvrir';
    note('listMsg', r.error, 'warn');
    if (!r.error && !series.length) {
      $('grid').innerHTML = '<div class="empty">Aucun manga trouvé dans le dossier configuré.<br>Range des fichiers <b>.cbz</b> ou <b>.cbr</b> dans un sous-dossier par série, ou change le dossier dans ⚙️ Réglages.</div>';
    } else drawGrid();
  }

  async function rafraichirSerie(id) {
    var r = await api('/api/series?id=' + encodeURIComponent(id));
    if (r.error || $('seriesView').style.display === 'none' || !current || current.id !== id) return;
    current = r; drawSeries();
    if (window.MFTraitements) window.MFTraitements.charger(id);
  }

  async function openSeries(id, push) {
    var r = await api('/api/series?id=' + encodeURIComponent(id));
    if (r.error) { note('listMsg', r.error); return; }
    current = r;
    $('listView').style.display = 'none'; $('seriesView').style.display = '';
    if (push !== false) history.pushState({s: id}, '', '#' + encodeURIComponent(id));
    drawSeries();
    window.scrollTo(0, 0);
    majNavSeries();
    if (window.MFTraitements) window.MFTraitements.charger(id);
    if (!document.body.classList.contains('lecteur')) api('/api/optimiser?series=' + encodeURIComponent(id)).then(function (o) { if (!window.MFAllege) return; if (o && o.en_cours) window.MFAllege.veiller(id); window.MFAllege.ligne(id, o); });
    else $('sAllege').hidden = true;
  }

  // ‹ › : série précédente / suivante dans TOUTE la bibliothèque, dans l'ordre du tri choisi (lettre, filtres et recherche ne limitent pas)
  function voisinsSeries() {
    var l = sorted(series.slice(), true).filter(function (s) { return !s.recherchee; });
    var i = current ? l.findIndex(function (s) { return s.id === current.id; }) : -1;
    return {prec: i > 0 ? l[i - 1] : null, suiv: i >= 0 && i < l.length - 1 ? l[i + 1] : null};
  }
  async function majNavSeries() {
    if (!series.length) { var r = await api('/api/library'); series = r.series || []; }
    var v = voisinsSeries(), style = pref('mfNavStyle', 'bas');
    document.body.classList.toggle('nav-bas', style === 'bas'); document.body.classList.toggle('nav-cotes', style === 'cotes');
    $('serPrec').hidden = !v.prec || style === 'aucune'; $('serSuiv').hidden = !v.suiv || style === 'aucune';
    $('serPrec').title = v.prec ? v.prec.title : ''; $('serSuiv').title = v.suiv ? v.suiv.title : '';
    // « bas » : la flèche à part du nom (le nom long est coupé par « … », la flèche reste visible)
    $('serPrec').innerHTML = '<span class="fl">‹</span>' + (style === 'bas' && v.prec ? '<span class="nm">' + esc(v.prec.title) + '</span>' : '');
    $('serSuiv').innerHTML = (style === 'bas' && v.suiv ? '<span class="nm">' + esc(v.suiv.title) + '</span>' : '') + '<span class="fl">›</span>';
  }


  var lecteurGenerique = null, dernierAuto = null;
  // Un seul lecteur audio, « débloqué » au premier appui (les téléphones refusent un son lancé sans appui) :
  // ensuite le générique peut partir tout seul à l'ouverture d'une fiche.
  var audioGen = new Audio(), audioDebloque = false;
  audioGen.addEventListener('ended', function () { if (lecteurGenerique) arreterGenerique(); });
  function debloquerAudio() {
    if (audioDebloque) return;
    audioDebloque = true;
    audioGen.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
    var p = audioGen.play(); if (p && p.catch) p.catch(function () {});
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (t) { document.addEventListener(t, debloquerAudio, {capture: true, passive: true}); });
  function jouerGenerique(auto) {
    lecteurGenerique = audioGen;
    lecteurGenerique.serie = current.id; audioGen.volume = 0.7;
    audioGen.src = '/api/generique?id=' + encodeURIComponent(current.id);
    $('sEcouter').textContent = '⏸'; $('sEcouter').classList.add('joue');
    var p = audioGen.play();
    if (p && p.catch) p.catch(function () {
      arreterGenerique();
      if (auto) {                                   // refusé (aucun appui encore) : il part au premier appui sur la page
        var reessai = function () { document.removeEventListener('pointerdown', reessai, true); if (current && current.id === lecteurGenerique_cible && !lecteurGenerique) jouerGenerique(); };
        lecteurGenerique_cible = current.id;
        document.addEventListener('pointerdown', reessai, true);
      }
    });
  }
  var lecteurGenerique_cible = null;
  // Bouton 🔊 / 🔇 dans l'en-tête : lecture automatique des génériques à l'ouverture d'une fiche
  function boutonAuto() {
    var actions = document.querySelector('.mou-actions');
    if (!actions) { setTimeout(boutonAuto, 200); return; }
    if ($('btnAutoGen')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'btnAutoGen'; b.className = 'mou-btn ghost small';
    var maj = function () { var on = pref('mfAutoGenerique', '1') === '1'; b.textContent = on ? '🔊' : '🔇'; b.title = on ? 'Génériques joués à l\'ouverture d\'une fiche (appuie pour couper)' : 'Lecture automatique des génériques coupée'; };
    b.addEventListener('click', function () { setPref('mfAutoGenerique', pref('mfAutoGenerique', '1') === '1' ? '0' : '1'); maj(); if (pref('mfAutoGenerique', '1') !== '1') arreterGenerique(); });
    maj(); actions.insertBefore(b, actions.firstChild);
    // 🎛 Affichage (admin et lecteurs) : style des flèches entre séries, générique automatique
    var r = document.createElement('button');
    r.type = 'button'; r.id = 'btnAffichage'; r.className = 'mou-btn ghost small'; r.textContent = '🎛'; r.title = 'Affichage';
    r.addEventListener('click', function () { $('affNav').value = pref('mfNavStyle', 'bas'); $('affAuto').value = pref('mfAutoGenerique', '1'); $('affVue').hidden = false; });
    actions.insertBefore(r, b.nextSibling);
    window._majBoutonAuto = maj;
  }
  boutonAuto();
  function arreterGenerique() {
    if (lecteurGenerique) { lecteurGenerique.pause(); lecteurGenerique = null; }
    lecteurGenerique_cible = null;
    $('sEcouter').textContent = '🎵'; $('sEcouter').classList.remove('joue');
  }

  // Coche « tout le tome lu / non lu » : les clés des chapitres de chaque tome affiché (index = data-tout)
  var toutsTomes = [];
  function boutonTout(chapitres) {
    var fini = chapitres.length > 0 && chapitres.every(function (c) { return c.read; });
    toutsTomes.push(chapitres.map(function (c) { return c.key; }));
    return '<span class="tog tout-tome' + (fini ? ' fait' : '') + '" role="button" tabindex="0" data-tout="' + (toutsTomes.length - 1) + '" title="' +
      (fini ? 'Marquer ce tome non lu' : 'Marquer tout ce tome comme lu') + '">' + (fini ? '☑ Lu' : '☐ Lu') + '</span>';
  }
  async function marquerTome(keys) {
    if (!keys || !keys.length) return;
    var tous = current.chapters.filter(function (c) { return keys.indexOf(c.key) >= 0; });
    var v = !tous.every(function (c) { return c.read; });
    await post('/api/mark', {series: current.id, paths: keys, read: v});
    tous.forEach(function (c) { c.read = v; });
    drawSeries();
  }

  function drawSeries() {
    var s = current, read = s.chapters.filter(function (c) { return c.read; }).length;
    $('sTitle').textContent = s.title; $('sTitle').classList.remove('deplie');
    $('sCover').src = s.cover_externe && !s.cover_perso ? s.cover_externe : '/api/cover?id=' + encodeURIComponent(s.id) + '&v=' + (s.cover_v || 0);
    var perso = s.id !== '(Sans série)';
    $('sCoverPick').hidden = !perso;
    $('sCoverAuto').hidden = !s.cover_perso;
    // MouFloster s'ouvre avec la recherche déjà faite ; une fois le poster envoyé, il propose de revenir ici
    var mfs = adresseMoufloster(s);
    $('sCoverMfs').hidden = !(perso && mfs);
    if (mfs) $('sCoverMfs').href = mfs.replace(/\/$/, '') + '/?mouflanga=' + encodeURIComponent(s.id) +
      '&q=' + encodeURIComponent(s.id) + '&retour=' + encodeURIComponent(location.origin + location.pathname + '#' + encodeURIComponent(s.id));
    // Chapitres manquants : une ligne discrète, seulement s'il en manque
    var nbLus = s.chapters.filter(function (c) { return c.read; }).length;
    $('sMeta').textContent = (s.compte || '') + ' · ' + nbLus + ' lu' + (nbLus > 1 ? 's' : '');
    $('sPitchTexte').textContent = s.resume || 'Aucun synopsis trouvé sur Internet. Appuie sur ✏️ pour en écrire un.';
    $('sPitchTexte').classList.toggle('vide', !s.resume);
    $('sPitchSource').hidden = !(s.resume && s.resume_source);
    $('sPitchSource').textContent = s.resume_source ? 'Source : ' + s.resume_source : '';
    $('sPitchNautiljon').href = 'https://www.nautiljon.com/search.php?q=' + encodeURIComponent(s.title);
    $('sPitch').classList.remove('ouvert');
    $('sPitchEdit').hidden = true; $('sPitchTexte').hidden = false; $('sPitchModif').hidden = false;
    $('sPitchAuto').hidden = s.resume_langue !== 'perso';
    $('sPitchZone').value = s.resume || '';
    // Édition : « 📐 1600 × 2400 · Digital ✓ » (✓ vert si sûr : NFO, nom de l'archive ou ton choix ; ? orange si deviné)
    $('sDoute').hidden = !(s.doute && (s.doute.propositions || []).length) || !!s.identite_choisie;
    if (!$('sDoute').hidden) $('sDoute').innerHTML = '❓ Je ne suis pas sûre de reconnaître cette série (' + s.doute.propositions.length + ' possibilité(s)). ' +
      '<button type="button" class="mou-btn" id="sDouteVoir">Choisir la bonne</button>';
    $('sRattacherSuggere').hidden = !s.rattacher_a;
    if (s.rattacher_a) $('sRattacherSuggere').innerHTML = '📎 Ça ressemble à un hors-série de « ' + esc(s.rattacher_a) + ' ». ' +
      '<button type="button" class="mou-btn" data-rattacher="' + esc(s.rattacher_a) + '">Le rattacher</button>';
    var ed = s.edition || {};
    var cat = categorieSource(ed.source, ed.devine);
    var src = (ed.source || ed.resolution) ? '<span class="src-pastille" style="--c:' + cat.couleur + '">' + esc(cat.nom) + '</span>' +
      '<button type="button" class="src-aide" data-legende="1" aria-label="Légende des sources">?</button>' : '';
    var tr = s.travail || {fait: [], total: 0};
    var pense = (s.recherchee || !tr.total || document.body.classList.contains('lecteur')) ? '' : '<button type="button" class="travail-pastille' + (tr.complet ? ' complet' : '') + '" data-travail="1" ' +
      'title="Ce que tu as déjà fait à la main sur cette série">' + (tr.complet ? '✅ Tout est fait' : '📋 ' + tr.fait.length + '/' + tr.total) + '</button>';
    var bouts = [ed.edition ? '🏷 ' + esc(ed.edition) : '', ed.resolution ? '📐 ' + esc(ed.resolution) : '', src,
      ed.sources_tomes ? '<small title="Source de chaque tome">📚 ' + esc(ed.sources_tomes) + '</small>' : '',
      ed.editions_tomes ? '<small class="ed-mixte" title="Édition de chaque tome, d\'après l\'ISBN ou le nombre de pages : deux éditions sont mélangées">📖 ' + esc(ed.editions_tomes) + '</small>' : '', pense].filter(Boolean);
    $('sEdition').hidden = !bouts.length; $('sEdition').innerHTML = bouts.join(' · ');
    $('sEdition').onclick = function (e) {
      var b = e.target.closest('[data-travail]');
      if (b && window.MFGerer) window.MFGerer.ouvrir('etat');
    };
    $('sEdition').title = ed.pourquoi ? 'Indice : ' + ed.pourquoi : '';
    $('sNfo').hidden = !(ed.nfo || (ed.archives || []).length);
    $('sNfoArchives').textContent = (ed.archives || []).length ? 'Archive' + (ed.archives.length > 1 ? 's' : '') + ' d\'origine : ' + ed.archives.join(', ') : '';
    $('sNfoTexte').textContent = ed.nfo || ''; $('sNfoTexte').hidden = !ed.nfo;
    var sv = s.suivi;
    $('sSurveiller').textContent = sv && sv.surveiller ? '👁 Ne plus surveiller' : '👁 Surveiller les nouveaux tomes';
    var props = ((sv && sv.propositions) || []).filter(function (p) { return p.statut === 'attente'; });
    $('sProps').hidden = !(sv && sv.surveiller);
    $('sAuto').checked = !!(sv && sv.auto);
    $('sAutoRemp').checked = !!(sv && sv.auto_remplacer);
    var partis = ((sv && sv.propositions) || []).filter(function (p) { return p.auto && p.statut === 'telecharge'; }).slice(-6);
    $('sAutoAide').innerHTML = sv && sv.auto
      ? 'Un seul torrent par tome, le mieux noté d\'après tes préférences ; jamais d\'anglais.' +
        (partis.length ? '<br>📥 Partis tout seuls : ' + partis.map(function (p) { return esc(p.date || '') + ' ' + ((p.tomes || []).length ? 'T' + p.tomes.join(', T') : esc(p.titre.slice(0, 40))); }).join(' · ') : '')
      : 'Éteint : les torrents trouvés restent des propositions à valider.';
    if (sv && sv.auto_remplacer) $('sAutoAide').innerHTML += '<br>🔁 Remplacement : un tome en scan est remplacé tout seul par une version officielle bien notée par la règle de la série (l\'ancien va à la corbeille ; une autre édition au découpage différent attend ton accord).';
    $('sPropsListe').innerHTML = props.length ? props.map(function (p) {
      var url = '/telecharger?torrent=' + encodeURIComponent(p.titre) + '&serie=' + encodeURIComponent(s.id) + '&proposition=' + p.id + (p.type === 'meilleur' || p.type === 'equipe' ? '&remplacer=1' : '');
      var tracker = window.MouPageTracker, lu = tracker ? tracker.ligne(p.lu) : '';
      return '<div class="prop"><div class="dem-info"><b>' + ({meilleur: '⬆️ ', equipe: '🔁 '}[p.type] || '🆕 ') + esc(p.titre) + '</b><small>' +
        (p.type === 'meilleur' ? 'Meilleure version' : p.type === 'equipe' ? 'Même équipe que la série pour les tomes ' + esc((p.tomes || []).join(', ')) : 'Tomes absents : ' + esc((p.tomes || []).join(', '))) + ' · ' + (p.badges || []).map(esc).join(' · ') + '</small>' +
        (lu ? '<small class="prop-lu">' + lu + '</small>' : '') +
        (tracker && tracker.https(p.page) ? '<div class="pt-liens">' + tracker.lien(p.page) +
          '<button type="button" class="ghost pt-lire" data-lire="' + esc(p.id) + '" title="Lire la présentation et le NFO du torrent sur son tracker">📄 Lire la page</button></div>' : '') + '</div>' +
        '<div class="dem-act"><button type="button" class="mou-btn small" data-dl="' + esc(p.id) + '" title="Télécharger maintenant">⬇️</button><button type="button" class="ghost" data-ignorer="' + p.id + '">✕</button></div></div>';
    }).join('') : '<div class="dem-sous">Rien de nouveau' + (sv && sv.derniere_verif ? ' (vérifié le ' + esc(sv.derniere_verif) + ')' : '') + '.</div>';
    $('sEtat').hidden = !s.etat_texte;
    $('sEtat').className = 'etat-ligne ' + (s.etat || '');
    $('sEtat').textContent = s.etat_texte || '';
    $('sMissingLine').hidden = !(s.manquants && s.manquants.length);
    if (s.manquants && s.manquants.length) {
      $('sMissingLine').textContent = '⚠ ' + (s.type_manquants === 'tomes' ? 'Tomes manquants' : 'Manquants') + ' : ' + s.manquants.join(', ') + ' ›';
      $('sMissingLine').href = '/telecharger?q=' + encodeURIComponent(s.title);   // la page Télécharger ouvre la série sur Japscan
    }
    // Version animée dans Emby : lien discret vers MouFlopening (menu « ⋯ ») et bouton 🎵 pour écouter le générique
    var mfo = adresseMoufloster({moufloster: s.mouflopening, moufloster_externe: s.mouflopening_externe});
    $('sGenerique').hidden = !(s.anime && mfo);
    if (s.anime && mfo) $('sGenerique').href = mfo.replace(/\/$/, '') + '/?dossier=' + encodeURIComponent(s.anime.dossier) +
      '&de=MouFlanga&retour=' + encodeURIComponent(location.origin + location.pathname + '#' + encodeURIComponent(s.id));
    $('sGeneriqueListe').hidden = !!(s.anime && s.anime.dossier) || s.id === '(Sans série)';   // anime absent d'Emby : liste AnimeThemes
    $('sEcouter').hidden = !(s.anime && s.anime.generique);
    if (lecteurGenerique && lecteurGenerique.serie !== s.id) arreterGenerique();   // une autre série : on coupe
    if (s.anime && s.anime.generique && !lecteurGenerique && pref('mfAutoGenerique', '1') === '1' && dernierAuto !== s.id) {
      dernierAuto = s.id; jouerGenerique(true);            // comme Emby : le générique part à l'ouverture de la fiche
    }
    fermerMenus();
    // Série ajoutée à la main : proposition de rangement (nom propre, un dossier par tome)
    var o = s.organiser;
    $('sOrga').hidden = !o || !!(s.rangement && s.rangement.en_cours);
    if (o) {
      var quoi = [];
      if (o.tomes) quoi.push(o.tomes + ' tome' + (o.tomes > 1 ? 's' : '') + ' complet' + (o.tomes > 1 ? 's' : '') + (o.premier_tome != null && o.tomes > 1 ? ' (' + o.premier_tome + ' à ' + o.dernier_tome + ')' : '') + ' rangé' + (o.tomes > 1 ? 's' : '') + ' chacun dans son dossier « Tome NN »');
      if (o.archives) quoi.push(o.archives + ' archive' + (o.archives > 1 ? 's' : '') + ' (' + String(o.taille_go).replace('.', ',') + ' Go) extraite' + (o.archives > 1 ? 's' : '') + ' : un fichier par tome, avec les chapitres quand ils sont séparés (plusieurs minutes, en arrière-plan)');
      if (o.pdf) quoi.push(o.pdf + ' PDF converti' + (o.pdf > 1 ? 's' : '') + ' en fichier de tome');
      if (o.chapitres) quoi.push(o.chapitres + ' chapitre' + (o.chapitres > 1 ? 's' : '') + ' regroupé' + (o.chapitres > 1 ? 's' : '') + ' en tomes (répartition cherchée sur Internet)');
      $('sOrgaTexte').innerHTML = '<b>Série ajoutée à la main.</b> « Organiser » la renomme' + (quoi.length ? ', puis : ' + esc(quoi.join(' ; ')) : '') + '. Ta progression et ta couverture sont gardées.';
      if (document.activeElement !== $('sOrgaNom')) $('sOrgaNom').value = o.nom;
    }
    var rg = s.rangement || {};
    $('sTomes').hidden = !(s.a_ranger || rg.en_cours);
    $('sTomes').disabled = !!rg.en_cours;
    $('sTomes').textContent = rg.en_cours ? '⏳ Rangement en tomes… ' + (rg.total ? rg.fait + ' / ' + rg.total : '') : '📚 Ranger en tomes';
    if (rg.message && !rg.en_cours) note('sMsg', rg.message, 'ok');
    // Import ou rangement en cours : ce qui se passe, depuis combien de temps, combien de tomes sont faits
    $('sProgres').hidden = !rg.en_cours;
    if (rg.en_cours) {
      var duree = rg.etape_depuis ? Math.round(Date.now() / 1000 - rg.etape_depuis) : 0;
      var fmt = duree >= 60 ? Math.floor(duree / 60) + ' min ' + (duree % 60) + ' s' : duree + ' s';
      var archives = rg.total ? 'Archive ' + Math.min(rg.fait + 1, rg.total) + ' sur ' + rg.total + ' · ' : '';
      var tomesTxt = rg.sous_total ? rg.sous_fait + ' tome(s) sur ' + rg.sous_total + ' écrit(s)' : '';
      var pct = rg.sous_total ? Math.round(100 * rg.sous_fait / rg.sous_total) : null;
      $('sProgres').innerHTML = '<div class="pg-titre">⏳ ' + esc(rg.message || 'Travail en cours…') + '</div>' +
        '<div class="pg-detail">' + esc(archives + (tomesTxt || ('depuis ' + fmt))) + '</div>' +
        (pct !== null ? '<div class="pg-barre"><i style="width:' + pct + '%"></i></div>' : '<div class="pg-barre indet"><i></i></div>');
      if ($('sMsg').textContent.indexOf('Rangement des fichiers') >= 0) note('sMsg', '');
    }
    clearTimeout(suiviRangement);
    if (rg.en_cours) suiviRangement = setTimeout(function () {
      if ($('seriesView').style.display === 'none' || !current || current.id !== s.id) return;   // tu es allé ailleurs
      rafraichirSerie(s.id);
    }, 2500);
    var next = s.current || (s.chapters.find(function (c) { return !c.read; }) || s.chapters[0] || {}).key;
    $('sResume').textContent = (s.current ? '▶ Reprendre' : read ? '▶ Continuer' : '▶ Commencer');
    $('sResume').dataset.path = next || '';
    // Série ajoutée mais encore sans tomes : pas de lecture, un accès direct au choix du torrent
    $('sResume').hidden = !!s.recherchee; $('sMore').parentNode.hidden = !!s.recherchee;
    var lt = $('sTorrent');
    if (!lt) {
      lt = document.createElement('a'); lt.id = 'sTorrent'; lt.className = 'mou-btn'; lt.textContent = '🧲 Choisir un torrent';
      $('sResume').parentNode.insertBefore(lt, $('sResume'));
    }
    lt.hidden = !s.recherchee;
    lt.href = '/telecharger?torrent=' + encodeURIComponent(s.id) + '&serie=' + encodeURIComponent(s.id);
    // Chapitres groupés par tome (« Tome 02 », « Hors tome ») : un appui sur le titre ouvre ou ferme le tome.
    // Au départ, seul le tome en cours de lecture (ou le premier avec des chapitres à lire) est ouvert.
    var autresEd = (s.edition && s.edition.autres_editions) || [];       // tomes d'une autre édition que celle choisie
    var marqueAutre = '<small class="tome-autre" title="Ce tome vient d\'une autre édition que celle que tu as choisie">autre édition</small>';
    function ligne(c) {
      return '<div class="chap' + (c.read ? ' read' : '') + (c.key === s.current ? ' cur' : '') + '" data-path="' + esc(c.key) + '">' +
        '<span class="dot"></span><span class="ct">' + esc(c.title) + (c.tome != null && c.hs == null && autresEd.indexOf(c.tome) >= 0 ? marqueAutre : '') + (c.sous ? '<small class="ct2">' + esc(c.sous) + '</small>' : '') + '</span>' +
        (c.tome != null || c.hs != null ? '<button class="tog tinfo' + (c.titres_ch ? ' vert' : '') + '" data-tinfo="' + (c.tome != null ? c.tome : c.hs) + '" title="Infos du tome">ⓘ</button>' : '') +
        '<span class="cs">' + taille(c.size_mb) + '</span>' +
        '<button class="tog" data-tog="' + esc(c.key) + '" title="Marquer ' + (c.read ? 'non lu' : 'lu') + '">' + (c.read ? '↺' : '✔') + '</button>' +
        '<button class="tog del" data-del="' + esc(c.key) + '" title="Supprimer ce chapitre">🗑</button></div>';
    }
    var groupes = [];
    s.chapters.forEach(function (c) {
      // hors-série « à lire après le tome 72 » : à sa place de lecture, dans un groupe à part (comme les spéciaux d'Emby)
      var nomG = c.groupe === 'Hors-série' && c.apres_tome ? 'Hors-série · après le tome ' + c.apres_tome : (c.groupe || '');
      var g = groupes[groupes.length - 1];
      if (!g || g.nom !== nomG) groupes.push(g = {nom: nomG, titre: c.groupe_titre || '', chapitres: []});
      g.chapitres.push(c);
    });
    var tousHs = s.chapters.filter(function (c) { return c.groupe === 'Hors-série'; });
    if (tousHs.some(function (c) { return c.apres_tome; })) {   // … et tous ensemble en haut, dans « Hors-série »
      groupes = groupes.filter(function (g) { return g.nom !== 'Hors-série'; });
      groupes.unshift({nom: 'Hors-série', titre: '', chapitres: tousHs});
    }
    if (!tomesOuverts[s.id] && groupes.some(function (g) { return g.nom; })) {
      var actuel = s.chapters.find(function (c) { return c.key === s.current; }) || s.chapters.find(function (c) { return !c.read; }) || {};
      tomesOuverts[s.id] = {}; tomesOuverts[s.id][actuel.groupe || ''] = true;
    }
    // Couvertures des tomes : une carte par tome (groupe « Tome NN » ou fichier d'un tome entier) ; le reste (hors-série, chapitres seuls) en liste
    var cartes = [], reste = [];
    groupes.forEach(function (g) {
      if (/^Tome \d+/.test(g.nom)) cartes.push({n: parseInt(g.nom.slice(5), 10), titre: g.titre, chapitres: g.chapitres});
      else if (!g.nom) {
        var seuls = [];
        g.chapitres.forEach(function (c) {
          if (c.tome != null && c.hs == null) cartes.push({n: c.tome, titre: c.sous || '', chapitres: [c]});
          else seuls.push(c);
        });
        if (seuls.length) reste.push({nom: '', titre: '', chapitres: seuls});
      } else reste.push(g);
    });
    var vueGrille = cartes.length > 0 && pref('mfVueTomes', 'grille') === 'grille';
    toutsTomes = [];
    function carteTome(t) {
      var lus = t.chapitres.filter(function (c) { return c.read; }).length, total = t.chapitres.length;
      var cur = t.chapitres.find(function (c) { return c.key === s.current; });
      var cible = cur || t.chapitres.find(function (c) { return !c.read; }) || t.chapitres[0];
      var fini = lus === total, pct = cur && s.page_pct ? Math.max(4, s.page_pct) : Math.round(100 * lus / total);
      return '<div class="tcarte' + (fini ? ' lu' : '') + (cur ? ' cur' : '') + '" role="button" tabindex="0" data-path="' + esc(cible.key) + '" aria-label="Lire le tome ' + t.n + '">' +
        '<div class="tc-img"><img loading="lazy" alt="" src="/api/tome/couverture?id=' + encodeURIComponent(s.id) + '&tome=' + t.n + '">' +
        (fini ? '<span class="tc-etat">✔</span>' : cur ? '<span class="tc-etat cours">▶ en cours</span>' : '') +
        '<button type="button" class="tc-info' + (t.chapitres.some(function (c) { return c.titres_ch; }) ? ' vert' : '') + '" data-tinfo="' + t.n + '" title="Infos du tome" aria-label="Infos du tome ' + t.n + '">i</button></div>' +
        '<div class="tc-nom"><b>Tome ' + t.n + '</b>' + (autresEd.indexOf(t.n) >= 0 ? marqueAutre : '') + boutonTout(t.chapitres) + '</div>' +
        (t.titre ? '<div class="tc-titre">' + esc(t.titre) + '</div>' : '') +
        '<div class="bar"><i style="width:' + (fini ? 100 : pct) + '%"></i></div></div>';
    }
    var entete = cartes.length ? '<div class="vue-tomes"><span>' + cartes.length + ' tome' + (cartes.length > 1 ? 's' : '') + '</span>' +
      '<span class="vt-choix"><button type="button" data-vue-tomes="grille" class="' + (vueGrille ? 'actif' : '') + '" aria-pressed="' + vueGrille + '">▦ Couvertures</button>' +
      '<button type="button" data-vue-tomes="liste" class="' + (vueGrille ? '' : 'actif') + '" aria-pressed="' + !vueGrille + '">☰ Liste</button></span></div>' : '';
    if (vueGrille) groupes = reste;
    $('chapters').classList.toggle('en-grille', vueGrille);
    $('seriesView').style.setProperty('--fond', 'url("' + $('sCover').src.replace(/"/g, '%22') + '")');
    $('chapters').innerHTML = entete + (vueGrille ? '<div class="tomes-grille">' + cartes.map(carteTome).join('') + '</div>' : '') + groupes.map(function (g) {
      if (!g.nom) return g.chapitres.map(ligne).join('');
      var lus = g.chapitres.filter(function (c) { return c.read; }).length, ouvert = !!tomesOuverts[s.id][g.nom];
      var cur = g.chapitres.some(function (c) { return c.key === s.current; });
      return '<div class="tome' + (ouvert ? ' ouvert' : '') + '">' +
        '<button class="tome-titre" data-tome="' + esc(g.nom) + '" aria-expanded="' + ouvert + '">' +
        '<span class="fleche">▸</span><span class="tn">📚 ' + esc(g.nom) + (cur ? ' <small>· en cours</small>' : '') + (/^Tome \d+/.test(g.nom) && autresEd.indexOf(parseInt(g.nom.slice(5), 10)) >= 0 ? marqueAutre : '') +
        (g.titre ? '<small class="tome-nom">« ' + esc(g.titre) + ' »</small>' : '') + '</span>' +
        (/^Tome \d+/.test(g.nom) ? '<span class="tog tinfo' + (g.chapitres.some(function (c) { return c.titres_ch; }) ? ' vert' : '') + '" role="button" data-tinfo="' + parseInt(g.nom.slice(5), 10) + '" title="Infos du tome">ⓘ</span>' : '') +
        boutonTout(g.chapitres) +
        '<span class="tc">' + g.chapitres.length + ' ch. · ' + (lus === g.chapitres.length ? 'lu ✔' : lus + ' lu' + (lus > 1 ? 's' : '')) + '</span></button>' +
        '<div class="tome-chaps">' + g.chapitres.map(ligne).join('') + '</div></div>';
    }).join('');
    if (window.MFTraitements) window.MFTraitements.appliquer();
    if (!(s.rangement && s.rangement.message)) note('sMsg', (!s.rar && s.chapters.some(function (c) { return /\.(cbr|rar)$/i.test(c.path); })) ? 'Les vrais fichiers RAR (.cbr) ne s\'ouvrent que si le serveur a « rarfile » et un outil de décompression : voir le Journal si une page refuse de s\'ouvrir.' : '', 'warn');
  }

  // Adresse de MouFloster : celle du réseau local si on est connecté à MouFlanga en local (192.168…),
  // sinon l'adresse perso (proxy) ; à défaut, celle qui existe
  function adresseMoufloster(s) {
    var h = location.hostname;
    var local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || /\.(local|lan|home)$/.test(h);
    return local ? (s.moufloster || s.moufloster_externe) : (s.moufloster_externe || s.moufloster);
  }

  // Titre d'un chapitre de la fenêtre ⓘ : cliquable quand le chapitre est dans la série (même numéro, même tome)
  // Sources : nom + couleur (légende au point 3.20) ; « ? » = l'appli a un doute, à vérifier
  var SOURCES = [
    {nom: 'Scantrad', couleur: '#e05252', quoi: 'scan du Weekly Jump, nettoyé et traduit'},
    {nom: 'Scan 🥇', couleur: '#e6c229', quoi: 'scan de la version officielle, nettoyé, recadré, simple et double page'},
    {nom: 'Scan 🥈', couleur: '#e08a2c', quoi: 'scan de la version officielle brute'},
    {nom: 'Digital', couleur: '#52b54b', quoi: 'ebook officiel'},
    {nom: '?', couleur: '#8a8a8a', quoi: 'à vérifier : l\'appli n\'est pas sûre'},
    {nom: 'Mixte', couleur: '#9b7be0', quoi: 'les tomes n\'ont pas tous la même source (voir le détail par tome)'}];
  function categorieSource(source, devine) {
    var s = String(source || '').toLowerCase();
    var trouve = SOURCES.find(function (x) { return x.nom.toLowerCase() === s; }) ||
      (/digital|ebook|e-book/.test(s) ? SOURCES[3] : /trad|web|jump/.test(s) ? SOURCES[0] : /🥇|clean|nettoy/.test(s) ? SOURCES[1] : /🥈|brut|raw/.test(s) ? SOURCES[2] : null);
    if (!trouve || devine) return {nom: trouve ? trouve.nom + ' ?' : (source ? source + ' ?' : '?'), couleur: SOURCES[4].couleur};
    return trouve;
  }
  function legendeSources() {
    var o = document.createElement('div'); o.className = 'choix-fond';
    o.innerHTML = '<div class="choix-boite"><h3>Légende des sources</h3>' + SOURCES.map(function (x) {
      return '<p><span class="src-pastille" style="--c:' + x.couleur + '">' + esc(x.nom) + '</span> ' + esc(x.quoi) + '</p>'; }).join('') +
      '<button type="button" class="mou-btn ghost">Fermer</button></div>';
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('button')) o.remove(); });
    document.body.appendChild(o);
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-legende]')) { e.stopPropagation(); legendeSources(); } });

  function sansDoublon(ligne) {                    // « 1. Kill 1 : Les ténèbres » → « Kill 1 : Les ténèbres » (le numéro est déjà dans le mot)
    var m = /^(\d+)\.\s*(.*)$/.exec(String(ligne));
    if (m && new RegExp('^[A-Za-zÀ-ÿ]{1,15}\\s*[:.\\-–—]?\\s*0*' + parseInt(m[1], 10) + '(?!\\d)').test(m[2])) return m[2];
    return String(ligne);
  }
  function lienChapitre(texte, tome) {
    var propre = String(texte).replace(/[{}]+/g, '');
    var m = /^([\d.]+)\./.exec(propre);
    var groupe = 'Tome ' + String(tome).padStart(2, '0');
    var e = m ? (current.chapters || []).find(function (x) { return Math.abs(x.num - parseFloat(m[1])) < 1e-6 && (x.groupe === groupe || String(x.tome) === String(Number(tome))); }) : null;
    return e ? '<a href="#" class="tchap-lien" data-cle="' + esc(e.key) + '">' + esc(sansDoublon(propre)) + '</a>' : esc(sansDoublon(propre));
  }

  function readChapter(path) {
    location.href = '/lire?s=' + encodeURIComponent(current.id) + '&c=' + encodeURIComponent(path) +
      (path === current.current ? '&p=' + (current.page || 0) : '');
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('search').addEventListener('input', drawGrid);
    $('btnDemandes').addEventListener('click', function () { ouvrirDemandes(true); });
    $('demFermer').addEventListener('click', function () { ouvrirDemandes(false); });
    $('demVue').addEventListener('click', async function (e) {
      if (e.target === $('demVue')) { ouvrirDemandes(false); return; }
      var b = e.target.closest('[data-demander]');
      if (b) {
        b.disabled = true;
        var r = await post('/api/demandes', {action: 'creer', serie: demResultats[+b.dataset.demander]});
        note('demMsg', r.message || r.error, r.ok ? 'ok' : 'err');
        if (r.ok) { chargerDemandes(); chercherDemande(); } else b.disabled = false;
        return;
      }
      if (e.target.closest('[data-manuel]')) {
        var titre = await MouPrompt('Titre du manga (obligatoire) :', $('demRecherche').value.trim());
        if (!titre || !titre.trim()) return;
        var auteur = await MouPrompt('Auteur (facultatif) :', '') || '';
        var editeur = await MouPrompt('Éditeur (facultatif) :', '') || '';
        var lien = await MouPrompt('Lien vers le site qui décrit le manga (facultatif) :', '') || '';
        var rm = await post('/api/suivies', {action: 'ajouter', nom: titre.trim(), serie: {titre: titre.trim(), auteur: auteur.trim(), editeur: editeur.trim(), lien: lien.trim(), source: 'Saisie manuelle'}});
        note('demMsg', rm.message || rm.error, rm.ok ? 'ok' : 'err');
        if (rm.ok) loadList();
        return;
      }
      var vo = e.target.closest('[data-voir],[data-voir-dem]');
      if (vo && !document.body.classList.contains('lecteur')) {      // toucher le nom : la fiche dans MouFlanga (la série est ajoutée si besoin)
        var xv = vo.dataset.voirDem !== undefined ? demListeCourante[+vo.dataset.voirDem] : demResultats[+vo.dataset.voir];
        if (!xv) return;
        var cv = sansAccents(xv.titre).replace(/[^a-z0-9]/g, '');
        var ex = series.filter(function (z) { return sansAccents(z.title).replace(/[^a-z0-9]/g, '') === cv; })[0];
        var nomv = ex ? ex.id : xv.titre.trim();
        if (!ex) {
          var rv = await post('/api/suivies', {action: 'ajouter', nom: nomv, serie: xv});
          if (!rv.ok) { note('demMsg', rv.error || 'Ajout impossible', 'err'); return; }
          await loadList();
        }
        ouvrirDemandes(false);
        openSeries(nomv);
        return;
      }
      var aj = e.target.closest('[data-ajouter]');
      if (aj) {
        var x = demResultats[+aj.dataset.ajouter];
        var nom = await MouPrompt('Nom de la série dans ta bibliothèque :', x.titre);
        if (!nom) return;
        var ra = await post('/api/suivies', {action: 'ajouter', nom: nom, serie: x});
        note('demMsg', ra.message || ra.error, ra.ok ? 'ok' : 'err');
        if (ra.ok) loadList();
        return;
      }
      var a = e.target.closest('[data-dem]'); if (!a) return;
      var corps = {action: a.dataset.dem, id: a.dataset.id};
      if (corps.action === 'refuser') { var m = await MouPrompt('Refuser cette demande ? Motif (facultatif, visible par le lecteur) :', ''); if (m === null) return; corps.motif = m; }
      var r2 = await post('/api/demandes', corps);
      note('demMsg', r2.message || r2.error, r2.ok ? 'ok' : 'err');
      chargerDemandes();
    });
    if ($('demRecherche')) $('demRecherche').addEventListener('input', function () { clearTimeout(demTimer); demTimer = setTimeout(chercherDemande, 450); });
    $('filtres').addEventListener('click', function (e) {
      var f = e.target.closest('.filtre'); if (!f) return;
      var menu = f.querySelector('.filtre-menu'), b = e.target.closest('[data-val]');
      if (b) {
        var k = f.dataset.filtre; choixFiltre[k] = b.dataset.val;
        setPref({lecture: 'mfLecture', parution: 'mfParution', tri: 'mfTri2'}[k], b.dataset.val);
        menu.hidden = true; drawGrid(); return;
      }
      if (e.target.closest('.filtre-btn')) { fermerFiltres(menu); menu.hidden = !menu.hidden; }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('#filtres')) fermerFiltres(); });
    $('filtreResume').addEventListener('click', function (e) {
      if (e.target.id !== 'filtreRaz') return;
      choixFiltre.lecture = choixFiltre.parution = ''; lettre = '';
      setPref('mfLecture', ''); setPref('mfParution', ''); drawGrid();
    });
    $('lettres').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lettre]'); if (!b) return;
      lettre = b.dataset.lettre; drawGrid();
    });
    function ouvrirCarte(c) {
      if (c.dataset.recherchee) location.href = '/telecharger?torrent=' + encodeURIComponent(c.dataset.id) + '&serie=' + encodeURIComponent(c.dataset.id);
      else openSeries(c.dataset.id);
    }
    if ($('reprendre')) {
      $('reprendre').addEventListener('click', function (e) { var c = e.target.closest('.card'); if (c) ouvrirCarte(c); });
      $('reprendre').addEventListener('keydown', function (e) { var c = e.target.closest('.card'); if (c && e.key === 'Enter') ouvrirCarte(c); });
    }
    $('grid').addEventListener('click', async function (e) {
      var fv = e.target.closest('[data-favori]');
      if (fv) {                                             // ⭐ cocher / décocher sans ouvrir la série
        e.stopPropagation();
        var sf = series.filter(function (s) { return s.id === fv.dataset.favori; })[0]; if (!sf) return;
        var veut = !sf.favori; sf.favori = veut; drawGrid();
        var rf = await post('/api/favori', {series: sf.id, favori: veut});
        if (!rf.ok) { sf.favori = !veut; drawGrid(); MouAlert(rf.error || 'Favori impossible'); }
        return;
      }
      var x = e.target.closest('[data-retirer-suivie]');
      if (x) {                                              // fiche grisée (série ajoutée, encore rien sur le NAS) : on la supprime
        e.stopPropagation();
        if (!await MouConfirm('Supprimer la fiche « ' + x.dataset.retirerSuivie + ' » ? Elle n\'est plus suivie (aucun fichier n\'est touché).')) return;
        var r = await post('/api/suivies', {action: 'retirer', nom: x.dataset.retirerSuivie});
        if (r.ok) { series = series.filter(function (s) { return s.id !== x.dataset.retirerSuivie; }); drawGrid(); }
        else MouAlert(r.error || 'Suppression impossible');
        return;
      }
      var c = e.target.closest('.card'); if (c) ouvrirCarte(c);
    });
    $('grid').addEventListener('keydown', function (e) { if (e.key === 'Enter') { if (e.target.closest('[data-favori]')) return; var c = e.target.closest('.card'); if (c) ouvrirCarte(c); } });
    $('backList').addEventListener('click', function (e) { e.preventDefault(); history.pushState({}, '', location.pathname); showList(); });
    $('sResume').addEventListener('click', function () { if ($('sResume').dataset.path) readChapter($('sResume').dataset.path); });
    $('chapters').addEventListener('keydown', function (e) {
      var tc = e.target.closest('.tcarte');
      if (tc && e.key === 'Enter' && !e.target.closest('[data-tinfo]')) readChapter(tc.dataset.path);
    });
    $('chapters').addEventListener('click', async function (e) {
      var vt = e.target.closest('[data-vue-tomes]');
      if (vt) { setPref('mfVueTomes', vt.dataset.vueTomes); drawSeries(); return; }
      var tout = e.target.closest('[data-tout]');
      if (tout) { e.stopPropagation(); e.preventDefault(); await marquerTome(toutsTomes[parseInt(tout.dataset.tout, 10)]); return; }
      var tca = e.target.closest('.tcarte');
      if (tca) { if (!e.target.closest('[data-tinfo]')) readChapter(tca.dataset.path); return; }
      var tt = e.target.closest('[data-tome]');
      if (tt) {
        var bloc = tt.parentElement, ouvert = !bloc.classList.contains('ouvert');
        bloc.classList.toggle('ouvert', ouvert); tt.setAttribute('aria-expanded', ouvert);
        tomesOuverts[current.id][tt.dataset.tome] = ouvert;
        return;
      }
      var t = e.target.closest('[data-tog]');
      if (t) {
        e.stopPropagation();
        var c = current.chapters.find(function (x) { return x.key === t.dataset.tog; });
        await post('/api/mark', {series: current.id, path: c.key, read: !c.read});
        c.read = !c.read; drawSeries(); return;
      }
      var d = e.target.closest('[data-del]');
      if (d) {
        e.stopPropagation();
        var ch = current.chapters.find(function (x) { return x.key === d.dataset.del; });
        if (!await MouConfirm('Supprimer « ' + ch.title + ' » ?\n\nLe fichier va dans la corbeille du dossier des mangas (' + corb() + ').')) return;
        var r = await post('/api/delete', {series: current.id, path: ch.key});
        if (!r.ok) { note('sMsg', r.error); return; }
        if (current.chapters.length <= 1) { history.pushState({}, '', location.pathname); showList(); }
        else await openSeries(current.id, false);
        return;
      }
      var hs = e.target.closest('[data-hs]');
      if (hs) {
        e.stopPropagation();
        var rang = hs.closest('.chap'), titre = rang ? (rang.querySelector('.ct') || {}).textContent : '';
        ouvrirHorsSerie(hs.dataset.hs, titre || 'hors-série');
        return;
      }
      var row = e.target.closest('.chap');
      if (row && current.chapters.some(function (c) { return c.key === row.dataset.path && c.a_importer; })) {
        note('sMsg', 'Ce fichier doit d\'abord être converti : appuie sur « 🧹 Organiser » en haut de la page.', 'warn'); return;
      }
      if (row) readChapter(row.dataset.path);
    });
    async function markAll(v) { await post('/api/mark', {series: current.id, all: true, read: v}); await openSeries(current.id, false); }
    $('sAllRead').addEventListener('click', function () { markAll(true); });
    $('sCoverPick').addEventListener('click', function () { $('sCoverFile').value = ''; $('sCoverFile').click(); });
    $('sCoverFile').addEventListener('change', async function () {
      var f = $('sCoverFile').files[0]; if (!f) return;
      note('sMsg', 'Envoi de la couverture…', 'warn');
      var fd = new FormData(); fd.append('id', current.id); fd.append('image', f);
      var r = await api('/api/cover/choisir', {method: 'POST', body: fd});
      if (!r.ok) { note('sMsg', r.error); return; }
      note('sMsg', 'Couverture changée.', 'ok');
      await openSeries(current.id, false);
    });
    $('sCoverAuto').addEventListener('click', async function () {
      if (!await MouConfirm('Revenir à la couverture automatique (1re page du 1er chapitre) ?\n\nTa couverture va dans la corbeille.')) return;
      var r = await post('/api/cover/automatique', {id: current.id});
      if (!r.ok) { note('sMsg', r.error); return; }
      await openSeries(current.id, false);
    });
    document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('.tchap-lien');
    if (l) { e.preventDefault(); readChapter(l.dataset.cle); }
  });
  $('sCouvertures').addEventListener('click', function () { location.href = '/couvertures?id=' + encodeURIComponent(current.id); });
  $('sRogner').addEventListener('click', function () { location.href = '/rogner?id=' + encodeURIComponent(current.id); });

  // 🔎 Identification d'un hors-série : résultats AniList / MangaDex, saisie à la main, ou retrait
  var hsCandidats = [], hsCle = '', hsDernier = null;
  function ouvrirHorsSerie(cle, titre) {
    hsCle = cle;
    $('infosTitre').textContent = '🔎 Hors-série : ' + titre;
    $('infosCorps').innerHTML = '<div class="dem-sous">Recherche sur AniList et MangaDex…</div>';
    $('infosVue').hidden = false;
    api('/api/hors-serie/candidats?id=' + encodeURIComponent(current.id) + '&key=' + encodeURIComponent(cle)).then(function (r) {
      if (r.error) { $('infosCorps').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      hsCandidats = r.candidats || [];
      hsDernier = r;
      hsAffiche(r);
    });
  }
  function hsAffiche(r) {
      var lien = '<div class="ident-lien"><label for="hsLien">Lien d\'une page du hors-série (Glénat, éditeur, boutique…)</label>' +
        '<input type="url" id="hsLien" placeholder="https://…" autocomplete="off" autocapitalize="off">' +
        '<button type="button" class="mou-btn" data-hs-lire="1">📖 Lire les infos de cette page</button></div>';
      var actuel = r.identifie ? '<p class="dem-sous">Actuellement : <b>' + esc(r.identifie.titre) + '</b>' +
        (r.identifie.annee ? ' · ' + esc(r.identifie.annee) : '') + (r.identifie.auteur ? ' · ' + esc(r.identifie.auteur) : '') + '</p>' : '';
      var lignes = hsCandidats.map(function (c, i) {
        return '<li class="ident-ligne"><div><b>' + esc(c.titre) + '</b><small>' + [c.type, c.annee, c.auteur, c.editeur, c.pages ? c.pages + ' pages' : '', c.source, c.statut, c.apres_tome ? 'à lire après le tome ' + c.apres_tome : ''].filter(Boolean).map(esc).join(' · ') + '</small>' +
          (c.descriptif ? '<small class="hs-desc">' + esc(c.descriptif) + '</small>' : '') + '</div>' +
          '<button type="button" class="mou-btn" data-hs-choix="' + i + '">Choisir</button></li>';
      }).join('');
      $('infosCorps').innerHTML = lien + actuel + (hsCandidats.length ? '<ul class="ident-liste">' + lignes + '</ul>'
        : '<div class="dem-sous">Rien trouvé sur ces sources pour « ' + esc(r.titre) + ' ».</div>') +
        '<div class="ident-actions"><button type="button" class="mou-btn ghost" data-hs-manuel="1">✏️ Saisir le hors-série à la main</button>' +
        ' <button type="button" class="mou-btn ghost" data-hs-renommer="1">🏷 Renommer</button>' +
        (r.identifie ? ' <button type="button" class="mou-btn ghost" data-hs-retirer="1">Retirer l\'identification</button>' : '') + '</div>';
  }
  async function enregistrerHorsSerie(corps) {
    var r = await post('/api/hors-serie', Object.assign({series: current.id, key: hsCle}, corps));
    note('listMsg', r.message || r.error, r.ok ? 'ok' : 'err');
    if (r.ok) { $('infosVue').hidden = true; openSeries(current.id, false); }
  }
  $('infosCorps').addEventListener('click', async function (e) {
    var b = e.target.closest('[data-hs-choix],[data-hs-manuel],[data-hs-retirer],[data-hs-lire],[data-hs-renommer]'); if (!b) return;
    if (b.dataset.hsRenommer) {
      var nouveau = await MouPrompt('Nouveau nom affiché pour ce hors-série :', ($('infosTitre').textContent || '').replace(/^🔎 Hors-série : /, ''));
      if (!nouveau || !nouveau.trim()) return;
      return enregistrerHorsSerie({action: 'renommer', titre: nouveau.trim()});
    }
    if (b.dataset.hsLire) {
      var adresse = ($('hsLien').value || '').trim();
      if (!adresse) { note('listMsg', 'Colle d\'abord le lien de la page.', 'err'); return; }
      b.disabled = true;
      api('/api/hors-serie/lien?id=' + encodeURIComponent(current.id) + '&key=' + encodeURIComponent(hsCle) + '&url=' + encodeURIComponent(adresse)).then(function (r) {
        b.disabled = false;
        if (r.error) { note('listMsg', r.error, 'err'); return; }
        hsCandidats = [r.candidat].concat(hsCandidats.filter(function (c) { return c.lien !== r.candidat.lien; }));
        hsAffiche(hsDernier || {titre: r.candidat.titre});
        note('listMsg', 'Infos lues sur la page : vérifie puis choisis-les.', 'ok');
      });
      return;
    }
    if (b.dataset.hsRetirer) return enregistrerHorsSerie({action: 'retirer'});
    if (b.dataset.hsManuel) {
      var titre = await MouPrompt('Titre du hors-série (obligatoire) :', '');
      if (!titre || !titre.trim()) return;
      var annee = await MouPrompt('Année (facultatif) :', '') || '';
      var auteur = await MouPrompt('Auteur (facultatif) :', '') || '';
      var lien = await MouPrompt('Lien vers le site qui le décrit (facultatif) :', '') || '';
      return enregistrerHorsSerie({action: 'choisir', titre: titre.trim(), annee: annee.trim(), auteur: auteur.trim(), source: 'Saisie manuelle', lien: lien.trim()});
    }
    var c = hsCandidats[+b.dataset.hsChoix];
    if (c) enregistrerHorsSerie({action: 'choisir', titre: c.titre, annee: c.annee || '', auteur: c.auteur || '', editeur: c.editeur || '', source: c.source, lien: c.lien || '',
      descriptif: c.descriptif || '', type: c.type || '', sortie: c.sortie || '', pages: c.pages || '', apres_tome: c.apres_tome || ''});
  });


  $('sUnivers').addEventListener('click', async function () {
      var actuel = current.univers || '';
      var nom = await MouPrompt('Univers de « ' + current.title + ' » (ex. Seven Deadly Sins). Laisse vide pour la sortir de son univers :', actuel);
      if (nom === null) return;
      nom = nom.trim();
      var ordre = '', description = '';
      if (nom) {
        ordre = await MouPrompt('Rang de lecture dans l\'univers (1, 2, 3…) — facultatif :', current.ordre_univers || '') || '';
        description = await MouPrompt('Description de l\'univers (facultatif, gardée une fois pour toutes) :', '') || '';
      }
      var r = await post('/api/univers', {series: current.id, univers: nom, ordre: ordre.trim(), description: description.trim()});
      note('listMsg', r.message || r.error, r.ok ? 'ok' : 'err');
      if (r.ok) loadList();
    });

  $('sIdentifier').addEventListener('click', async function () {
      var serie = current.id, r = await post('/api/identifier', {series: serie});
      if (!r.ok) { note('listMsg', r.error); return; }
      suivreIdentification(serie);
    });

    // 📎 Rattacher une série (artbook, databook…) comme hors-série d'une autre
    async function rattacher(cible) {
      if (!cible || !await MouConfirm('Rattacher « ' + current.title + ' » comme hors-série de « ' + cible + ' » ? Ses fichiers rejoignent cette série (groupe Hors-série).')) return;
      var r = await post('/api/rattacher', {series: current.id, cible: cible});
      if (!r.ok) { note('sMsg', r.error, 'err'); return; }
      series = []; history.replaceState({s: r.id}, '', '#' + encodeURIComponent(r.id));
      await openSeries(r.id, false); note('sMsg', r.message, 'ok');
    }
    $('sRattacherSuggere').addEventListener('click', function (e) { var b = e.target.closest('[data-rattacher]'); if (b) rattacher(b.dataset.rattacher); });
    $('sRattacher').addEventListener('click', async function () {
      fermerMenus();
      if (!series.length) { var l = await api('/api/library'); series = l.series || []; }
      var noms = series.filter(function (x) { return !x.recherchee && x.id !== current.id; }).map(function (x) { return x.id; });
      var tape = await MouPrompt('Nom de la série dont « ' + current.title + ' » est un hors-série :', current.rattacher_a || '');
      if (!tape) return;
      var cle = function (t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
      var cible = noms.find(function (n) { return cle(n) === cle(tape); }) || noms.find(function (n) { return cle(n).indexOf(cle(tape)) === 0; });
      if (!cible) { note('sMsg', 'Aucune série « ' + tape + ' » dans la bibliothèque.', 'err'); return; }
      rattacher(cible);
    });

    // 🪶 Alléger (sans perte visible) / 🧼 éclaircir le papier : analyse d'abord, puis application après accord
    var suiviAllege = null;
    $('sAllege').addEventListener('click', function (e) { if (e.target.closest('#sAllegeVoir')) $('sAlleger').click(); });
    $('sAlleger').addEventListener('click', function () {
      fermerMenus();
      $('infosTitre').textContent = '✨ Améliorer « ' + current.title + ' »';
      var carte = function (titre, aide, corps, id) {              // même carte pour tous les réglages : titre, une phrase, les champs
        return '<section class="reg"' + (id ? ' id="' + id + '"' : '') + '><h3>' + titre + '</h3>' + (aide ? '<div class="reg-aide">' + aide + '</div>' : '') + corps + '</section>';
      };
      var champ = function (etiquette, controle) { return '<label class="reg-champ"><span>' + etiquette + '</span>' + controle + '</label>'; };
      $('infosCorps').innerHTML =
        '<section class="reg" id="regTomes"><h3>📚 Tomes à traiter <span id="allCompte" class="reg-valeur"></span></h3>' +
        '<div class="reg-aide">Pour l\'image et l\'uniformité (les doubles pages se choisissent tome par tome). « Tout cocher » ou « Tout décocher » d\'un geste ; ouvre la liste pour toucher les tomes un par un.</div>' +
        '<div class="reg-boutons"><button type="button" class="mou-btn ghost small" id="allTout">Tout cocher</button>' +
        '<button type="button" class="mou-btn ghost small" id="allRien">Tout décocher</button>' +
        '<button type="button" class="mou-btn ghost small" id="allUnif" hidden>🎨 Seulement ceux à uniformiser</button></div>' +
        '<details id="allListe"><summary id="allResume">Choisir les tomes</summary><div id="allTomes" class="all-puces">…</div></details></section>' +
        '<section class="reg" id="regRetour"><h3>↩️ Revenir en arrière</h3>' +
        '<div class="reg-aide">Les anciens fichiers sont gardés à la corbeille (' + corb() + '). Ce bouton remet la <b>toute première version</b> (celle d\'avant tes modifications) des tomes sélectionnés ci-dessus. Les versions actuelles vont à leur tour à la corbeille : rien n\'est perdu.</div>' +
        '<div id="retourEtat" class="dem-sous">…</div>' +
        '<div class="ident-actions"><button type="button" class="mou-btn" id="retourBouton" disabled>↩️ Remettre les tomes d\'origine</button></div></section>' +
        '<div class="onglets onglets-4" role="tablist">' + [['image', '✨ Image'], ['doubles', '📖 Doubles'], ['uniforme', '🎨 Uniformité'], ['parasites', '🧹 Parasites']].map(function (o, i) {
          return '<button type="button" class="mou-btn' + (i ? ' ghost' : '') + '" role="tab" data-onglet="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +

        '<div data-panneau="image"><div id="allCmp"></div>' +
        carte('✨ Améliorer l\'image', 'Vieux scans : papier gris, trames, escaliers, noirs délavés. Rien n\'est fait tout seul : choisis un niveau, regarde l\'aperçu, puis applique. Une page en couleur (couverture, illustration) ne reçoit que la restauration IA.',
          champ('Niveau', '<select id="allProfil">' + PROFILS_AMEL.map(function (p) { return '<option value="' + p[0] + '">' + p[1] + '</option>'; }).join('') + '<option value="perso">Personnalisé</option></select>') +
          '<details id="allFin"><summary>Réglage fin</summary>' + REGLAGES_AMEL.map(function (r) {
            return '<div class="amel-ligne"><label for="am_' + r[0] + '">' + r[1] + '<small>' + r[2] + '</small></label><select id="am_' + r[0] + '" data-am="' + r[0] + '">' +
              (r[3] || ['Non', 'Léger', 'Moyen', 'Fort']).map(function (n, i) { return '<option value="' + i + '">' + n + '</option>'; }).join('') + '</select></div>';
          }).join('') + '<div class="reg-aide" id="amelIaNote" hidden>🧠 Avec la restauration IA, « Enlever le grain », « Adoucir les trames », « Lisser les traits » et « Agrandir ×2 » sont faits par l\'IA : ils sont grisés. Les réglages de papier, de noirs, de poussières et de netteté restent actifs (appliqués après l\'IA). Sur une page de plus de 1700 px de haut, l\'IA ne s\'applique pas : ces quatre réglages ne servent alors à rien.</div></details>') +
        carte('📐 Taille des pages', 'Par défaut les pages gardent leur taille. Pour alléger, on peut réduire les pages plus larges que l\'écran (une page déjà plus étroite ne change pas).',
          champ('Largeur', '<select id="allLargeur"><option value="" selected>Garder la largeur d\'origine</option><option value="1600">Réduire à 1600 px (tablette)</option><option value="1200">Réduire à 1200 px (téléphone)</option></select>')) +
        carte('🗜 Compression', 'Toute modification réécrit les images. « Automatique » choisit la qualité la plus légère qui reste invisible (le poids du tome change, souvent en mieux) ; « Même qualité que l\'original » garde le poids à peu près identique. Les tomes encore partagés par qBittorrent sont traités à part : le torrent n\'est jamais touché. Anciens fichiers à la corbeille — ' + corb() + '.',
          champ('Qualité', '<select id="allQualMode"><option value="">Automatique : plus léger</option><option value="o">Même qualité que l\'original</option><option value="m">Réglage fin (curseur)</option></select>') +
          '<div id="allQualManuelle" hidden><input type="range" id="allQual" min="40" max="98" step="1" value="85" style="width:100%"><div class="dem-sous"><b id="allQualVal">85</b> / 100 : 100 = identique à l\'original. 90 et plus : aucune différence visible ; 80-88 : visible seulement en zoomant ; sous 70 : défauts qui se voient.</div></div>') +
        '<section class="reg" id="allRecap"></section>' +
        '<div class="ident-actions"><button type="button" class="mou-btn" id="allComparer" hidden>👁 Afficher l\'aperçu en direct</button></div>' +
        '<div class="ident-actions"><label><input type="checkbox" id="allInfos" checked> 📝 Écrire aussi les infos du tome (résumé, chapitres, provenance, ISBN…) dans la même passe</label></div>' +
        rappelSelection() + '<div class="ident-actions"><button type="button" class="mou-btn" data-alleger="0">🔍 Analyser les tomes cochés (rien n\'est modifié)</button> <a class="mou-btn" href="/historique-allegement">📜 Historique de tous les tomes</a></div><div id="allRes"></div>' +
        '</div>' +

        '<div data-panneau="doubles" hidden>' +
        carte('📖 Sens de lecture', 'Décide de l\'ordre des deux moitiés d\'une double page (manga : la page qu\'on lit en premier est à droite).',
          champ('Sens', '<select id="dblSens"><option value="manga">Manga (droite → gauche)</option><option value="occidental">Occidental (gauche → droite)</option></select>')) +
        carte('✂️ Couper les doubles pages', 'Chaque image plus large que haute est coupée en deux pages (pour tout le monde, pas seulement à l\'écran). Les vraies doubles (une seule grande image) restent entières : touche-les dans la planche pour les garder.',
          '<div class="ident-actions"><button type="button" class="mou-btn" id="dblVoir">🔍 Voir les doubles pages</button></div><div id="dblPlanche"></div>') +
        carte('🔗 Assembler deux pages simples', 'L\'inverse, pour un scan où une double page a été coupée en deux : choisis un tome, laisse l\'appli 🔎 repérer les paires (ou touche la première page de chaque paire) ; la double page s\'assemble sous tes yeux, alignée automatiquement, avec la confiance de l\'alignement.',
          '<div class="ident-actions"><button type="button" class="mou-btn" id="asmVoir">🔍 Choisir un tome</button></div><div id="asmPlanche"></div>') +
        '</div>' +

        '<div data-panneau="uniforme" hidden>' +
        carte('🎨 Uniformité des tomes', 'Mesure le noir, le blanc et la teinte de chaque tome, repère ceux qui ne ressemblent pas aux autres (noirs moins profonds, papier gris, léger ton violet ou jaune) et propose le réglage qui les ramène au même niveau.',
          '<div id="unifZone" class="dem-sous">…</div>') +
        '</div>' +

        '<div data-panneau="parasites" hidden>' +
        '<div class="dem-sous">Les pages qui reviennent à l\'identique dans plusieurs chapitres (crédits de l\'équipe, « on recrute », pubs) sont regroupées. ' +
        'Coche les groupes à jeter : ils sont retirés de tous les tomes, l\'ancien fichier part à la corbeille (' + corb() + '), ' +
        'et les prochains tomes de la série seront nettoyés tout seuls.</div><div id="parZone"><div class="dem-sous">…</div></div></div>';
      $('infosVue').hidden = false;
      try { var sens = localStorage.getItem('mfDblSens'); if (sens) $('dblSens').value = sens; } catch (e) {}
      Promise.all([api('/api/optimiser/fichiers?series=' + encodeURIComponent(current.id)), api('/api/uniformite?series=' + encodeURIComponent(current.id))]).then(function (rs) {
        var z = $('allTomes'); if (!z) return;
        var f = rs[0].fichiers || [];
        unif = rs[1] && !rs[1].error ? rs[1] : null;
        var signales = {};
        ((unif && unif.tomes) || []).forEach(function (t) { if (t.a_uniformiser) signales[t.fichier] = t.ecarts.join(', '); });
        z.innerHTML = f.length ? f.map(function (x) {
            return '<label class="all-tome" title="' + esc(x.libelle) + ' · ' + String(x.taille_mo).replace('.', ',') + ' Mo' + (x.hors ? ' · hors série, décoché d\'avance' : '') +
              (signales[x.nom] ? ' · 🎨 ' + esc(signales[x.nom]) : '') + '"><input type="checkbox" class="all-coche" value="' + esc(x.nom) + '"' + (x.hors ? '' : ' checked') + '><span>' +
              esc(nomCourt(x.libelle, x.hors)) + (signales[x.nom] ? ' <i class="unif-flag">🎨</i>' : '') + '</span></label>';
          }).join('') : 'Aucun tome à alléger.';
        majCompteTomes();
        unifDessiner();
      });
      majRecap();
      suivreAllegement();
      ouvrirComparaison('');                                         // l'aperçu en direct est là dès l'ouverture, collé en haut
      retourAttend = false; suivreRetour();
      posOnglets();
    });
    function posOnglets() {                                          // l'aperçu se colle juste sous la rangée d'onglets, quelle que soit sa hauteur
      var o = document.querySelector('.onglets');
      if (o) document.documentElement.style.setProperty('--h-onglets', o.offsetHeight + 'px');
    }
    window.addEventListener('resize', posOnglets);
    function dureeCourte(s) {
      s = Math.max(0, Math.round(s));
      return s < 90 ? s + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + String(Math.round((s % 3600) / 60)).padStart(2, '0');
    }
    function avancementAllege(r) {                                  // pourcentage réel (pages et taille des tomes), tome et page en cours, temps écoulé et restant, alerte si plus rien n'avance
      var pct = r.pourcent == null ? 0 : r.pourcent, tome = (r.tome || '').replace(/\.(cbz|zip)$/i, '');
      var etape = r.phase === 'analyse' ? 'analyse des pages d\'essai' : r.phase === 'verification' ? 'vérification du fichier écrit' : (r.pages ? 'page ' + (r.page || 0) + ' / ' + r.pages : 'préparation');
      var temps = 'écoulé ' + dureeCourte(r.ecoule_s || 0) + (r.reste_s != null ? ' · reste environ ' + dureeCourte(r.reste_s) : ' · estimation du temps restant dans un instant');
      var bloque = (r.depuis_signe_s || 0) > 120
        ? '<div class="all-bloque" role="alert">⚠ Aucune page traitée depuis ' + dureeCourte(r.depuis_signe_s) + ' : le travail est peut-être bloqué. Une page très lourde ou le NAS lent peuvent l\'expliquer ; sinon, dis-le-moi, le journal dira où ça s\'est arrêté.</div>' : '';
      return '<div class="dem-sous"><b>' + pct + ' %</b> · ' + esc(r.message || '') + ' tome ' + Math.min((r.fait || 0) + 1, r.total || 1) + ' sur ' + (r.total || '?') +
        (tome ? ' (' + esc(tome) + ')' : '') + ' · ' + etape + '<br>' + temps + ' · dernière page il y a ' + dureeCourte(r.depuis_signe_s || 0) +
        '<br><small>Ça continue en arrière-plan, tu peux fermer cette fenêtre : une notification arrive à la fin.</small></div>' +
        '<progress max="100" value="' + pct + '" style="width:100%"></progress>' + bloque;
    }
    function actionsAmelioration() {                                // ce qui sera fait, en groupes de mots courts (aussi pour la confirmation)
      var am = amelioration(), uniq = $('am_uniformiser') && $('am_uniformiser').value === '1';
      var autres = REGLAGES_AMEL.some(function (r) { return r[0] !== 'uniformiser' && $('am_' + r[0]) && $('am_' + r[0]).value !== '0'; });
      var l = $('allLargeur').value, q = $('allQualMode').value, parts = [];
      if (am !== PROFILS_AMEL[0][0]) parts.push(uniq && !autres ? 'uniformiser les noirs et les blancs' : 'améliorer l\'image' + (uniq ? ' et uniformiser les noirs et les blancs' : ''));
      if (l) parts.push('réduire les pages plus larges que ' + l + ' px');
      if (q === 'm') parts.push('recompresser à la qualité ' + $('allQual').value + ' / 100');
      else if (q === '') parts.push('alléger (recompression automatique)');
      return {parts: parts, fidele: q === 'o'};
    }
    function majRecap() {                                           // « ce qui va être fait », en toutes lettres, avant d'appuyer sur quoi que ce soit
      var z = $('allRecap'); if (!z) return;
      var n = document.querySelectorAll('.all-coche:checked').length, am = amelioration(), prof = PROFILS_AMEL.filter(function (p) { return p[0] === am; })[0];
      var lignes = [];
      var uniq = $('am_uniformiser') && $('am_uniformiser').value === '1';
      var autres = REGLAGES_AMEL.some(function (r) { return r[0] !== 'uniformiser' && $('am_' + r[0]) && $('am_' + r[0]).value !== '0'; });
      lignes.push('✨ Image : ' + (am === PROFILS_AMEL[0][0] ? 'aucune amélioration' : uniq && !autres ? 'seulement les noirs et blancs alignés sur la référence (la teinte disparaît)' : (prof ? prof[1].toLowerCase() : 'réglage personnalisé') + (uniq ? ', noirs et blancs alignés' : '')));
      var l = $('allLargeur').value;
      var recad = $('am_recadrer') && $('am_recadrer').value === '1';
      lignes.push('📐 Taille : ' + (l ? 'pages plus larges que ' + l + ' px réduites' : 'inchangée') + (recad ? ' ; toutes les pages recadrées à la même taille (bandes du bord coupées)' : ''));
      var q = $('allQualMode').value;
      lignes.push('🗜 Compression : ' + (q === 'o' ? 'chaque page garde sa qualité d\'origine (une double page assemblée est en 95, les autres pages en 70, par exemple) : le poids reste à peu près le même, et peut baisser un peu quand la teinte retirée pesait dans le fichier' : q === 'm' ? 'qualité fixée à ' + $('allQual').value + ' / 100' : 'automatique, le poids des fichiers va changer (en général plus léger)'));
      var touche = l || q === '' || q === 'm';                      // ce qui peut encore s'appliquer à une page en couleur
      var iaCouleur = $('am_ia') && $('am_ia').value !== '0';        // la restauration IA sait traiter une page en couleur (couverture, illustration) ; les autres réglages non
      var suite = touche ? (iaCouleur ? ', puis ' : ' ; seuls ') + (l ? 'la réduction' + (q !== 'o' ? ' et ' : '') : '') + (q !== 'o' ? 'l\'allègement' : '') + (iaCouleur ? ' s\'appliquent' : ' leur sont appliqués') : '';
      lignes.push('🌈 Pages en couleur : ' + (iaCouleur
        ? 'restaurées par l\'IA (agrandies ×2, teintes gardées, seulement celles de moins de 1700 px de haut), jamais passées en gris ; les autres réglages d\'image ne les touchent pas' + suite
        : 'elles restent en couleur, jamais passées en gris ; seule la restauration IA les améliore (choisissez-la pour les couvertures)' + suite + (touche ? '' : ' ; sinon rien ne leur est fait')));
      z.innerHTML = '<h3>📝 Ce qui sera fait sur les ' + n + ' tome' + (n > 1 ? 's' : '') + ' cochés</h3><ul class="reg-recap"><li>' + lignes.join('</li><li>') + '</li></ul>';
    }
    function nomCourt(libelle, hors) {                                  // « Nori Taka - Tome 05 » → « T05 » ; un hors-série garde le début de son titre
      var m = /(?:tome|t\.?)\s*0*(\d+)\s*$/i.exec(libelle || '');
      return m ? 'T' + (m[1].length < 2 ? '0' + m[1] : m[1]) : (hors ? 'HS ' : '') + String(libelle || '').replace(/^.*?[:\-–]\s*/, '').slice(0, 9);
    }
    var retourInfos = {}, retourEnCours = false, retourAttend = false, suiviRetour = null;
    function jourFr(j) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(j || ''); return m ? m[3] + '/' + m[2] : (j || ''); }
    function majRetour() {                                         // « 17 tomes ont une version d'origine… » d'après les tomes cochés
      var b = $('retourBouton'), e = $('retourEtat'); if (!b || !e || retourEnCours) return;
      var coches = [].slice.call(document.querySelectorAll('.all-coche:checked')).map(function (c) { return c.value; });
      var a = coches.filter(function (n) { return retourInfos[n] && retourInfos[n].origine && !retourInfos[n].origine.deja; });
      var deja = coches.filter(function (n) { return retourInfos[n] && retourInfos[n].origine && retourInfos[n].origine.deja; }).length;
      var sans = coches.length - a.length - deja;
      var jours = []; a.forEach(function (n) { var j = jourFr(retourInfos[n].origine.jour); if (jours.indexOf(j) < 0) jours.push(j); });
      e.textContent = !coches.length ? 'Aucun tome sélectionné.' :
        (a.length ? a.length + ' tome' + (a.length > 1 ? 's ont' : ' a') + ' une version plus ancienne à la corbeille (rangée le ' + jours.join(', ') + ')' : 'Aucun tome sélectionné n\'a de version plus ancienne à la corbeille') +
        (deja ? ' · ' + deja + ' déjà d\'origine' : '') + (sans > 0 ? ' · ' + sans + ' sans version gardée' : '') + '.';
      b.disabled = !a.length;
      b.textContent = a.length ? '↩️ Remettre l\'original de ' + (a.length > 1 ? 'ces ' + a.length + ' tomes' : 'ce tome') : '↩️ Rien à remettre';
      b.dataset.fichiers = JSON.stringify(a);
    }
    async function suivreRetour() {
      clearTimeout(suiviRetour);
      if (!$('retourEtat') || !current) return;
      var r = await api('/api/versions?series=' + encodeURIComponent(current.id));
      if (!$('retourEtat')) return;
      retourInfos = {}; (r.tomes || []).forEach(function (t) { retourInfos[t.nom] = t; });
      var et = r.etat || {};
      retourEnCours = !!et.en_cours;
      if (retourEnCours) {
        $('retourEtat').innerHTML = esc(et.message || 'En cours…') + ' ' + (et.fait || 0) + ' / ' + (et.total || '?') + ' tomes · tu peux fermer cette fenêtre, ça continue.<progress max="' + (et.total || 1) + '" value="' + (et.fait || 0) + '" style="width:100%"></progress>';
        $('retourBouton').disabled = true;
        suiviRetour = setTimeout(suivreRetour, 2000); return;
      }
      majRetour();
      if (retourAttend && et.message) {
        retourAttend = false;
        window.MouToast && window.MouToast('↩️ ' + et.message, et.ok === false ? 'err' : 'ok');
        if (current) rafraichirSerie(current.id);
        if (cmp) majComparaison();
      }
    }
    function resumeSelection(n, total) {
      if (!total) return 'Aucun tome';
      if (n === total) return 'Tous les ' + total + ' tomes';
      if (!n) return 'Aucun tome coché';
      var nums = [], autres = 0;
      document.querySelectorAll('.all-coche:checked').forEach(function (c) {
        var m = /^T(\d+)/.exec(((c.nextElementSibling || {}).textContent || '').replace(/^\s*✓?\s*/, ''));
        if (m) nums.push(parseInt(m[1], 10)); else autres++;
      });
      nums.sort(function (a, b) { return a - b; });
      var p2 = function (x) { return x < 10 ? '0' + x : '' + x; }, plages = [], i = 0;
      while (i < nums.length) { var j = i; while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++; plages.push(j > i ? 'T' + p2(nums[i]) + '–' + p2(nums[j]) : 'T' + p2(nums[i])); i = j + 1; }
      var txt = plages.join(', ') + (autres ? (plages.length ? ' + ' : '') + autres + ' hors-série' + (autres > 1 ? 's' : '') : '');
      return n + ' sur ' + total + ' : ' + (txt.length > 38 ? txt.slice(0, 36) + '…' : txt);
    }
    function rappelSelection() {                                        // « 📚 18 tomes sélectionnés · changer » au-dessus des boutons qui agissent sur la sélection
      return '<div class="all-rappel">📚 <b class="all-compte-txt"></b> · <button type="button" class="lien" data-changer>changer la sélection</button></div>';
    }
    function majCompteTomes() {
      var cs = [].slice.call(document.querySelectorAll('.all-coche')), n = cs.filter(function (c) { return c.checked; }).length;
      var quoi = n === 1 ? 'le tome coché' : 'les ' + n + ' tomes cochés';
      if ($('allCompte')) $('allCompte').textContent = n + ' sur ' + cs.length + ' cochés';
      if ($('allResume')) $('allResume').textContent = '📋 ' + resumeSelection(n, cs.length) + ' · changer';
      document.querySelectorAll('.all-compte-txt').forEach(function (b) { b.textContent = n ? n + ' tome' + (n > 1 ? 's' : '') + ' sélectionné' + (n > 1 ? 's' : '') : 'aucun tome sélectionné'; });
      document.querySelectorAll('[data-alleger]').forEach(function (b) {
        b.disabled = !n;
        b.textContent = !n ? 'Aucun tome coché : touche les tomes en haut' : b.dataset.alleger === '1' ? '🪶 Appliquer à ' + quoi : '🔍 Analyser ' + quoi + ' (rien n\'est modifié)';
      });
      majRetour();
      majRecap();
    }
    ['change', 'input', 'click'].forEach(function (ev) {            // le « ce qui sera fait » suit chaque réglage et chaque case cochée
      $('infosCorps').addEventListener(ev, function () { setTimeout(majRecap, 0); });
    });
    function ongletAmelioration(nom) {
      document.querySelectorAll('[data-onglet]').forEach(function (b) { b.classList.toggle('ghost', b.dataset.onglet !== nom); });
      document.querySelectorAll('[data-panneau]').forEach(function (p) { p.hidden = p.dataset.panneau !== nom; });
      if ($('regRetour')) $('regRetour').hidden = nom === 'doubles' || nom === 'parasites';
      if ($('regTomes')) $('regTomes').hidden = nom === 'doubles' || nom === 'parasites';          // les doubles pages se choisissent tome par tome ; les parasites se cherchent dans toute la série
      if (nom === 'uniforme') unifCharger();
      if (nom === 'parasites') demarrerParasites();
    }
    // ✨ Profils d'amélioration (ordre d'optimiser.AMELIORATIONS ; 0 = non … 3 = fort)
    var PROFILS_AMEL = [['0,0,0,0,0,0,0,0,0,0,0,0,0,0,0', 'Non (image d\'origine)'], ['1,1,1,1,0,1,0,0,0,0,0,0,0,0,0', 'Légère (scan un peu gris)'],
      ['2,2,2,1,1,2,0,0,0,0,0,0,0,0,0', 'Vieux scan (papier gris, trames, escaliers)'], ['3,3,3,2,2,3,0,0,0,0,0,0,0,0,0', 'Très abîmé (crado, délavé)'],
      ['0,0,0,0,0,0,0,0,0,1,0,0,0,0,0', '🧠 IA Naturel (petit scan : dégradés fidèles, ≈ 1,5 s par page sur la carte graphique)'],
      ['0,0,0,0,0,0,0,0,0,2,0,0,0,0,0', '🧠 IA Net (petit scan : texte et contours francs, ≈ 1,5 s par page)'],
      ['0,0,0,0,0,0,0,0,0,3,0,0,0,0,0', '🧠 IA Maximum (8 passes : ≈ 10 s par page)'],
      ['0,0,0,0,0,0,0,0,0,0,2,1,1,1,0', '📖 Reliure seule (ombre du dos, page redressée, bords noirs enlevés, pages recadrées à la même taille)'],
      ['0,0,0,0,0,0,0,0,0,2,2,1,1,1,0', '📖🧠 Reliure + IA Net'],
      ['0,0,0,0,0,0,0,0,1,0,0,0,0,0,0', '🎨 Uniformiser (même noir et même blanc que les autres tomes)']];
    var REGLAGES_AMEL = [['debruit', '🌫 Enlever le grain', 'le grain et les petits carrés de compression'],
      ['trames', '▦ Adoucir les trames', 'aplats gris pointillés → gris uni ; fort = textures fines aussi lissées'],
      ['papier', '🧼 Blanchir le papier', 'fond gris ou jauni, bulles comprises ; fort = gris très pâles effacés'],
      ['noirs', '⬛ Noirs plus francs', 'encre et texte délavés'],
      ['taches', '🧽 Effacer les poussières', 'petits points isolés sur le papier'],
      ['lisser', '〰 Lisser les traits', 'fini l\'effet escalier (bords arrondis), même taille de page'],
      ['nettete', '🔪 Plus net', 'à éviter avec « Lisser » ; fort = peut faire des contours'],
      ['agrandir', '🔍 Agrandir ×2', 'petits scans seulement : plus fin en zoomant, mais fichier 2 à 3 fois plus lourd', ['Non', '×2']],
      ['uniformiser', '🎨 Aligner sur les autres tomes', 'même noir, même blanc, sans teinte ; demande la mesure de l\'onglet 🎨 Uniformité', ['Non', 'Oui']],
      ['ia', '🧠 Restauration IA', 'petits scans (moins de 1700 px de haut) : agrandi ×2 par un réseau de neurones pour mangas, texte et contours francs, remplace grain, trames, lisser et agrandir', ['Non', 'Naturel', 'Net', 'Maximum']],
      ['dos', '📖 Ombre du dos', 'le papier assombri vers la reliure est éclairci (double page : chaque moitié) ; fort = jusqu\'à 50 % de gain', ['Non', 'Léger', 'Moyen', 'Fort']],
      ['redresser', '📐 Redresser la page', 'page penchée ou de travers (jusqu\'à 3°), mesurée sur les bords de cases ; une page sans repère sûr n\'est pas touchée', ['Non', 'Oui']],
      ['bords', '🧽 Bords noirs du scan', 'bandes sombres et étroites le long du bord de la page', ['Non', 'Oui']],
      ['recadrer', '✂️ Recadrer et aligner', 'toutes les pages à la même taille (aucun zoom) ; coupe les bandes d\'ombre des pages voisines et les bords du scan, sur les bords gauche, droit, haut et bas. Pages simples : découpez d\'abord les doubles', ['Non', 'Oui']],
      ['flashback', '🌑 Noir uni des flash-backs', 'pages sur fond noir (noir aussi entre les cases) : le fond délavé redevient noir, les cases ne sont pas touchées ; les autres pages non plus', ['Non', 'Oui']]];
    var REMPLACES_PAR_IA = ['debruit', 'trames', 'lisser', 'agrandir'];       // ce que la restauration IA fait déjà à leur place (voir optimiser.ameliorer)
    function griserIA() {                                           // IA choisie : ces quatre réglages sont remis à « Non » et grisés ; papier, noirs, poussières, netteté… restent libres
      var ia = $('am_ia') && $('am_ia').value !== '0';
      REMPLACES_PAR_IA.forEach(function (k) {
        var e = $('am_' + k); if (!e) return;
        if (ia) e.value = '0';
        e.disabled = ia;
        if (e.parentNode) e.parentNode.classList.toggle('amel-grise', ia);
      });
      var n = $('amelIaNote'); if (n) n.hidden = !ia;
    }
    function amelioration() {
      return REGLAGES_AMEL.map(function (r) { var e = $('am_' + r[0]); return e ? e.value : '0'; }).join(',');
    }
    function optionsAllegement() {
      var coches = [].slice.call(document.querySelectorAll('.all-coche'));
      var o = {largeur: $('allLargeur').value, amelio: amelioration(), qualite: $('allQualMode').value === 'm' ? $('allQual').value : $('allQualMode').value === 'o' ? 'o' : ''};
      o.infos = !!($('allInfos') && $('allInfos').checked);
      if (coches.length) o.fichiers = coches.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      return o;
    }
    async function suivreAllegement() {
      clearTimeout(suiviAllege);
      if ($('infosVue').hidden || !$('allRes')) return;
      var r = await api('/api/optimiser?series=' + encodeURIComponent(current.id));
      if (!$('allRes')) return;
      var mo = function (n) { return String(Math.round(n * 10) / 10).replace('.', ','); };
      var lignes = (r.rapport || []).map(function (x) {
        var detail;
        if (x.note) detail = esc(x.note);
        else {
          var apres = x.gagne_mo != null ? x.taille_mo - x.gagne_mo : x.taille_mo * (1 - x.gain);
          var pct = x.taille_mo ? Math.round(100 * (apres - x.taille_mo) / x.taille_mo) : 0;
          detail = mo(x.taille_mo) + ' Mo → ' + (r.appliquer || x.gagne_mo != null ? '' : 'environ ') + mo(apres) + ' Mo (' + (pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct) + ' %)' +
            (x.fidele ? ' · qualité de chaque page conservée' : x.qualite ? ' · enregistré en qualité ' + x.qualite + '/100' : '');
        }
        return '<li>' + esc(x.fichier.replace(/\.(cbz|zip)$/i, '')) + (!r.appliquer && !r.en_cours && x.qualite ? ' <button type="button" class="tog" data-comparer="' + esc(x.fichier) + '" title="Comparer avant / après">👁</button>' : '') +
          ' <small>' + (x.alerte ? '⚠ ' + esc(x.alerte) + ' · ' : '') + detail + '</small></li>';
      }).join('');
      $('allRes').innerHTML = (r.en_cours ? avancementAllege(r) : (r.message ? '<div class="dem-sous"><b>' + esc(r.message) + '</b></div>' : '')) +
        (lignes ? '<ol class="tchap">' + lignes + '</ol>' : '') +
        (!r.en_cours && r.message && !r.appliquer && (r.gain > 0 || r.eclairer) ? rappelSelection() + '<div class="ident-actions"><button type="button" class="mou-btn" data-alleger="1">🪶 Appliquer aux tomes cochés</button></div>' : '');
      majCompteTomes();
      if (r.en_cours) suiviAllege = setTimeout(suivreAllegement, 3000);
    }
    // Bulle « terminé » même si la fenêtre est fermée (le travail, lui, tourne sur le serveur)
    // Ligne permanente sous le titre : le résultat d'une analyse reste accessible après fermeture de la fenêtre
    async function majLigneAllege(id, o) {
      var l = $('sAllege'); if (!l) return;
      if (!o) o = await api('/api/optimiser?series=' + encodeURIComponent(id));
      if (!current || current.id !== id) return;
      var pret = o && !o.en_cours && o.message && (o.rapport || []).length && !o.appliquer && (o.gain > 0 || o.eclairer);
      l.hidden = !pret;
      if (pret) l.innerHTML = '🪶 Analyse prête : ' + esc(o.message) + ' <button type="button" class="mou-btn small" id="sAllegeVoir">👁 Comparer et alléger</button>';
    }
    window.MFAllege = {ligne: function (id, o) { return majLigneAllege(id, o); }, veiller: function (id) { veillerAllegement(id); }};   // appelé à l'ouverture d'une série (autre bloc)
    var veilleAllege = {};
    function veillerAllegement(id) {
      if (veilleAllege[id]) return;
      veilleAllege[id] = true;
      (async function boucle() {
        var r = await api('/api/optimiser?series=' + encodeURIComponent(id));
        if (r && r.en_cours) { setTimeout(boucle, 4000); return; }
        delete veilleAllege[id];
        if (r && r.message) {
          window.MouToast('🪶 ' + id + ' : ' + (r.appliquer ? 'traitement terminé. ' : 'analyse prête. ') + r.message, 'ok');
          if (current && current.id === id && !$('infosVue').hidden) suivreAllegement();
          else if (current && current.id === id) rafraichirSerie(id);
          majLigneAllege(id, r);
        }
      })();
    }
    // 👁 Comparer avant / après EN DIRECT : mêmes réglages que « Appliquer » (largeur, éclaircir, qualité) ; toucher l'image = détail à l'échelle réelle
    var cmp = null, cmpMinuterie = null;
    var NIVEAUX_ZOOM = [1.5, 2, 2.5, 3.5, 5];                       // zoom du détail : N pixels d'écran pour un pixel de l'image
    function tailleZoom() {                                         // un morceau de l'image qui, agrandi ×N, remplit toute la largeur de l'écran
      var boite = $('allCmp'), n = NIVEAUX_ZOOM[cmp.niveau == null ? 2 : cmp.niveau];
      var w = (boite && boite.clientWidth) || window.innerWidth;    // la largeur réelle de l'aperçu (sur PC il n'a qu'une colonne) : sinon le détail servi
                                                                    // n'avait pas sa forme et l'image, recadrée au centre, montrait une autre zone
      var cw = Math.max(120, Math.min(1800, Math.round(w * (window.devicePixelRatio || 1) / n)));
      return {cw: cw, ch: Math.max(80, Math.round(cw * cmp.zoom[4] / w)), n: n};
    }
    function urlCmp(cote) {
      var o = optionsAllegement();
      return '/api/optimiser/comparer?series=' + encodeURIComponent(current.id) + '&fichier=' + encodeURIComponent(cmp.fichier) + '&page=' + cmp.page +
        '&largeur=' + encodeURIComponent(o.largeur) + '&am=' + encodeURIComponent(o.amelio) + '&q=' + encodeURIComponent(o.qualite) +
        (cmp.zoom ? '&fx=' + cmp.zoom[0].toFixed(3) + '&fy=' + cmp.zoom[1].toFixed(3) + '&cw=' + tailleZoom().cw + '&ch=' + tailleZoom().ch : '') + '&cote=' + cote;
    }
    function ouvrirComparaison(fichier) {
      cmp = {fichier: fichier || '', page: 5, cote: 'rideau', rideau: 50, zoom: null, pages: 0, tomes: []};
      dessinerComparaison();
    }
    function majComparaison() {                                   // un réglage a bougé : l'image se recalcule (après une courte pause)
      if (!cmp) return;
      clearTimeout(cmpMinuterie);
      cmpMinuterie = setTimeout(function () {
        if (!$('cmpImg') || !cmp) return;
        $('cmpInfo').textContent = 'Calcul…';
        imagesCmp();
        chargerInfoCmp();
      }, 350);
    }
    function chargerInfoCmp() {
      var cible = cmp.fichier;                                      // une réponse arrivée après un changement de tome n'est pas la bonne : on l'ignore
      api(urlCmp('info')).then(function (i) {
        if (!$('cmpInfo') || !cmp || cmp.fichier !== cible) return;
        if (i.error) { $('cmpInfo').textContent = i.error; return; }
        cmp.pages = i.pages; cmp.fichier = i.fichier; cmp.tomes = i.tomes;
        var sel = $('cmpTome');
        if (sel && !sel.options.length) { sel.innerHTML = i.tomes.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join(''); }
        if (sel) sel.value = i.fichier;
        $('cmpPage').textContent = (i.page + 1) + ' / ' + i.pages;
        var al = $('cmpAller'); if (al && al.options.length !== i.pages + 1) { al.innerHTML = pagesCmp(); }
        var nu = $('cmpNum'); if (nu) { nu.max = i.pages; nu.value = i.page + 1; }
        var gain = i.avant_ko ? Math.round(100 * (1 - i.apres_ko / i.avant_ko)) : 0;
        $('cmpInfo').textContent = (i.ia_indisponible ? '⚠ La restauration IA n\'est pas installée sur ce serveur : ce réglage est ignoré (voir INSTALL.md). ' : '') + (i.uniformise === false ? '⚠ Ce tome n\'est pas encore mesuré : l\'alignement des noirs est ignoré (onglet 🎨 Uniformité → Mesurer). ' : '') + (i.couleur ? (i.ameliore ? '🎨 Page en couleur : seule la restauration IA lui est appliquée. ' : '🎨 Page en couleur : l\'amélioration ne la touche pas (seule la restauration IA le fait). ') : i.ameliore ? '✨ Amélioration appliquée. ' : '') + (i.inchange ? 'Cette page garde ses octets d\'origine (' + i.avant_ko + ' Ko) : rien à gagner à ce réglage.'
          : 'Qualité ' + i.qualite + '/100 (' + (i.origine ? 'comme l\'original' : i.auto ? 'choisie automatiquement' : 'manuelle') + ') · Avant ' + i.avant_ko + ' Ko (' + i.dimensions[0][0] + '×' + i.dimensions[0][1] + ') → Après ' + i.apres_ko + ' Ko (' + i.dimensions[1][0] + '×' + i.dimensions[1][1] + ') · ' + (gain >= 0 ? '−' : '+') + Math.abs(gain) + ' % sur cette page');
      });
    }
    function pagesCmp() {                                         // liste déroulante de toutes les pages du tome
      var h = '<option value="">Page…</option>';
      for (var p = 1; p <= (cmp.pages || 0); p++) h += '<option value="' + p + '"' + (p === cmp.page + 1 ? ' selected' : '') + '>Page ' + p + '</option>';
      return h;
    }
    function allerPageCmp(v) {
      var p = parseInt(v, 10); if (!cmp || !p) return;
      cmp.page = Math.max(0, Math.min((cmp.pages || p) - 1, p - 1)); cmp.zoom = null; dessinerComparaison();
    }
    function dessinerComparaison() {
      var z = $('allCmp'); if (!z || !cmp) return;
      var choixOuvert = !!($('cmpChoix') && $('cmpChoix').open);
      z.className = (cmp.grand ? 'cmp-grand ' : '') + (cmp.zoom ? 'cmp-zoom' : '');
      if (cmp.zoom) z.style.setProperty('--h-zoom', cmp.zoom[4] + 'px');
      if ($('allComparer')) $('allComparer').hidden = true;
      z.innerHTML = '<div class="cmp"><div class="cmp-barre cmp-haut">' +
        '<span class="cmp-modes">' + [['avant', 'Avant'], ['rideau', '↔'], ['apres', 'Après']].map(function (c) {
          return '<button type="button" class="mou-btn small' + (cmp.cote === c[0] ? '' : ' ghost') + '" data-cmp="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</span>' +
        (cmp.zoom ? '<span class="cmp-nav"><button type="button" class="mou-btn ghost small" data-cmp="moins" aria-label="Zoom arrière">−</button>' +
          '<button type="button" class="mou-btn ghost small" data-cmp="plus" aria-label="Zoom avant">+</button>' +
          '<button type="button" class="mou-btn ghost small" data-cmp="dezoomer" aria-label="Revenir à la page entière" title="Revenir à la page entière">⤡</button></span></div>'
        : '<span class="cmp-nav"><button type="button" class="mou-btn ghost small" data-cmp="prec" aria-label="Page précédente">◀</button>' +
          '<button type="button" class="mou-btn ghost small" data-cmp="suiv" aria-label="Page suivante">▶</button>' +
          '<button type="button" class="mou-btn ghost small" data-cmp="taille" aria-label="Agrandir ou réduire l\'aperçu">' + (cmp.grand ? '⤡' : '⤢') + '</button></span></div>') +
        '<div class="cmp-boite" id="cmpBoite"><img id="cmpImg" class="cmp-img" alt="">' +
        '<img id="cmpImg2" class="cmp-img cmp-dessus" alt=""><div class="cmp-trait" id="cmpTrait"></div>' +
        '<span class="cmp-et g">Avant</span><span class="cmp-et d">Après</span></div>' +
        '<input type="range" id="cmpRideau" min="0" max="100" value="' + cmp.rideau + '" aria-label="Rideau avant / après">' +
        '<div class="dem-sous" id="cmpInfo">Calcul…</div>' +
        '<details id="cmpChoix"' + (choixOuvert ? ' open' : '') + '><summary>📄 Page <span id="cmpPage">' + (cmp.page + 1) + (cmp.pages ? ' / ' + cmp.pages : '') + '</span> · changer</summary>' +
        '<select id="cmpTome" class="mou-field" style="width:100%">' + (cmp.tomes || []).map(function (n) { return '<option' + (n === cmp.fichier ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>' +
        '<div class="cmp-barre"><label>Aller à la page : <input type="number" id="cmpNum" class="mou-field" inputmode="numeric" min="1"' + (cmp.pages ? ' max="' + cmp.pages + '"' : '') +
        ' value="' + (cmp.page + 1) + '" style="width:5.5em"></label> <select id="cmpAller" class="mou-field" aria-label="Choisir la page">' + pagesCmp() + '</select></div>' +
        '<div class="dem-sous">' + (cmp.zoom ? 'Détail à l\'échelle réelle, sur toute la largeur : touche l\'image pour revenir à la page entière.' : 'Rideau : glisse le doigt sur l\'image (ou la barre) : à gauche l\'original, à droite le résultat. Touche un endroit pour le voir de près. L\'aperçu reste en haut et se met à jour à chaque réglage.') + '</div>' +
        '<div class="ident-actions"><button type="button" class="mou-btn ghost small" data-cmp="fermer">✕ Fermer l\'aperçu</button></div></details></div>';
      imagesCmp();
      chargerInfoCmp();
      if (typeof posOnglets === 'function') posOnglets();       // la fenêtre a pu s'élargir (grand écran) : les onglets changent de hauteur
    }
    // Avant, Après, ou les deux superposés avec un rideau (l'original à gauche du trait, le résultat à droite)
    function imagesCmp() {
      var a = $('cmpImg'), b = $('cmpImg2'); if (!a || !cmp) return;
      var rideau = cmp.cote === 'rideau';
      a.onload = function () { if (cmp && cmp.cote === 'rideau') poserRideau(cmp.rideau); };
      a.src = urlCmp(rideau ? 'avant' : cmp.cote);
      b.hidden = $('cmpTrait').hidden = $('cmpRideau').hidden = !rideau;
      document.querySelectorAll('.cmp-et').forEach(function (x) { x.hidden = !rideau; });
      if (rideau) { b.src = urlCmp('apres'); poserRideau(cmp.rideau); }
      else (new Image()).src = urlCmp(cmp.cote === 'avant' ? 'apres' : 'avant');   // l'autre côté se charge déjà
      document.querySelectorAll('[data-cmp=avant],[data-cmp=apres],[data-cmp=rideau]').forEach(function (x) { x.classList.toggle('ghost', x.dataset.cmp !== cmp.cote); });
    }
    function poserRideau(v) {
      cmp.rideau = Math.max(0, Math.min(100, v));
      var b = $('cmpImg2'), t = $('cmpTrait'), a = $('cmpImg'); if (!b) return;
      // le trait suit l'image réellement affichée (elle peut être centrée avec des bandes noires)
      var bw = a.clientWidth, dw = a.naturalWidth && a.naturalHeight ? Math.min(bw, a.naturalWidth * a.clientHeight / a.naturalHeight) : bw,
          x = (bw - dw) / 2 + dw * cmp.rideau / 100;
      b.style.clipPath = 'inset(0 0 0 ' + x + 'px)';
      t.style.left = x + 'px';
      var barre = $('cmpRideau');
      if (barre) { barre.style.width = Math.round(dw) + 'px'; barre.style.marginLeft = Math.round((bw - dw) / 2) + 'px'; }
      if ($('cmpRideau')) $('cmpRideau').value = Math.round(cmp.rideau);
    }
    var glisse = null;                          // doigt qui fait glisser le rideau (sinon : simple toucher = zoom)
    function xRideau(e) {
      var a = $('cmpImg'), r = a.getBoundingClientRect(),
          dw = a.naturalWidth ? Math.min(r.width, a.naturalWidth * r.height / a.naturalHeight) : r.width;
      return 100 * (e.clientX - r.left - (r.width - dw) / 2) / dw;
    }
    $('infosCorps').addEventListener('pointerdown', function (e) {
      if (!cmp || cmp.cote !== 'rideau' || !e.target.closest('#cmpBoite')) return;
      glisse = {x: e.clientX, bouge: false};
    });
    $('infosCorps').addEventListener('pointermove', function (e) {
      if (!glisse) return;
      if (!glisse.bouge && Math.abs(e.clientX - glisse.x) < 8) return;
      glisse.bouge = true; poserRideau(xRideau(e));
    });
    document.addEventListener('pointerup', function () { if (glisse) setTimeout(function () { glisse = null; }, 0); });
    document.addEventListener('pointercancel', function () { glisse = null; });
    window.addEventListener('resize', function () { if (cmp && cmp.cote === 'rideau') poserRideau(cmp.rideau); });
    $('infosCorps').addEventListener('input', function (e) {
      if (e.target.id === 'allQual') { $('allQualVal').textContent = e.target.value; majComparaison(); }
      else if (e.target.id === 'cmpRideau' && cmp) poserRideau(+e.target.value);
    });
    $('infosCorps').addEventListener('change', function (e) {
      if (e.target.id === 'allQualMode') { $('allQualManuelle').hidden = e.target.value !== 'm'; majComparaison(); }
      else if (e.target.id === 'allLargeur') majComparaison();
      else if (e.target.id === 'allProfil') {
        if (e.target.value !== 'perso') { var v = e.target.value.split(','); REGLAGES_AMEL.forEach(function (r, i) { $('am_' + r[0]).value = v[i] || '0'; }); }
        else $('allFin').open = true;
        griserIA();
        if (e.target.value === PROFILS_AMEL[PROFILS_AMEL.length - 1][0]) {        // « seulement uniformiser » : ni la taille ni le poids ne bougent
          $('allLargeur').value = ''; $('allQualMode').value = 'o'; $('allQualManuelle').hidden = true;
        }
        if (!cmp) ouvrirComparaison(''); else majComparaison();
      }
      else if (e.target.dataset && e.target.dataset.am) {
        griserIA();
        var am = amelioration(); $('allProfil').value = PROFILS_AMEL.some(function (p) { return p[0] === am; }) ? am : 'perso';
        if (!cmp) ouvrirComparaison(''); else majComparaison();
      }
      else if ((e.target.id === 'cmpAller' || e.target.id === 'cmpNum') && cmp) allerPageCmp(e.target.value);
      else if (e.target.id === 'cmpTome' && cmp) { cmp.fichier = e.target.value; cmp.zoom = null; dessinerComparaison(); }
    });
    $('infosCorps').addEventListener('click', function (e) {
      if (e.target.closest('#allComparer')) { ouvrirComparaison(''); return; }
      var c = e.target.closest('[data-comparer]');
      if (c) { ouvrirComparaison(c.dataset.comparer); return; }
      var b = e.target.closest('[data-cmp]');
      if (b && cmp) {
        var a = b.dataset.cmp;
        if (a === 'fermer') { cmp = null; $('allCmp').innerHTML = ''; $('allCmp').className = ''; if ($('allComparer')) $('allComparer').hidden = false; return; }
        if (a === 'taille') { cmp.grand = !cmp.grand; dessinerComparaison(); return; }
        if (a === 'dezoomer') { cmp.zoom = null; dessinerComparaison(); return; }
        if (a === 'plus' || a === 'moins') {
          var ni = (cmp.niveau == null ? 2 : cmp.niveau) + (a === 'plus' ? 1 : -1);
          cmp.niveau = Math.max(0, Math.min(NIVEAUX_ZOOM.length - 1, ni)); dessinerComparaison(); return;
        }
        if (a === 'avant' || a === 'apres' || a === 'rideau') { cmp.cote = a; imagesCmp(); return; }
        cmp.page = Math.max(0, Math.min((cmp.pages || 1) - 1, cmp.page + (a === 'suiv' ? 1 : -1))); cmp.zoom = null; dessinerComparaison(); return;
      }
      var img = e.target.closest('#cmpBoite') && $('cmpImg');
      if (img && cmp && glisse && glisse.bouge) return;               // c'était un glissement du rideau, pas un toucher
      if (img && cmp) {
        if (cmp.zoom) cmp.zoom = null;
        else {                                   // position réelle dans l'image (elle est centrée dans son cadre)
          var r = img.getBoundingClientRect(), sc = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight),
              dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
          var haut = Math.round(Math.min(0.27 * window.innerHeight, 0.62 * window.innerWidth));       // bande pleine largeur, un peu plus d'un quart de l'écran
          if (window.matchMedia('(min-width:1100px) and (hover:hover)').matches)                 // grand écran : l'aperçu a toute la hauteur de la fenêtre
            haut = Math.max(300, Math.round(window.innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h-onglets')) || 56) - 200));
          cmp.zoom = [(e.clientX - r.left - (r.width - dw) / 2) / dw, (e.clientY - r.top - (r.height - dh) / 2) / dh, 0, 0, haut];
        }
        dessinerComparaison();
      }
    });
    // 🎨 Uniformité : noir, blanc et teinte de chaque tome mesurés, groupes, référence, tomes à uniformiser
    var unif = null, suiviUnif = null, unifAttend = false;
    function plagesDeTomes(libelles) {                                  // « Tome 01 … Tome 04, Tome 06 » → « 1-4, 6 »
      var n = libelles.map(function (l) { var m = /(\d+)\s*$/.exec(l); return m ? parseInt(m[1], 10) : null; });
      if (n.some(function (x) { return x === null; })) return libelles.join(', ');
      n.sort(function (a, b) { return a - b; });
      var out = [], i = 0;
      while (i < n.length) { var j = i; while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++; out.push(j > i ? n[i] + '-' + n[j] : '' + n[i]); i = j + 1; }
      return 'tomes ' + out.join(', ');
    }
    var unifToutAttend = false;
    function unifAuto(u) {                                      // « tout d'un coup » et « les prochains tomes tout seuls »
      var tt = u.tout || {};
      return '<div class="auto-bloc">' + (tt.message && !tt.en_cours ? '<div class="dem-sous">Dernier passage : ' + esc(tt.message) + '</div>' : '') +
        '<div class="ident-actions"><button type="button" class="mou-btn" id="unifTout">🤖 Tout faire d\'un coup</button></div>' +
        '<div class="dem-sous">Mesure tous les tomes, garde la famille la plus nombreuse comme référence, uniformise ceux qui s\'en écartent (seuls les noirs et les blancs changent, les pages en couleur ne sont pas touchées), puis vérifie. Les anciens fichiers vont à la corbeille. Un message Telegram arrive à la fin.</div>' +
        '<label class="auto-case"><input type="checkbox" id="unifAuto"' + (u.auto ? ' checked' : '') + '><span>Uniformiser aussi les prochains tomes de cette série, tout seuls, dès qu\'ils arrivent</span></label></div>';
    }
    async function unifCharger() {
      clearTimeout(suiviUnif);
      if (!$('unifZone') || !current) return;
      var r = await api('/api/uniformite?series=' + encodeURIComponent(current.id));
      if (!$('unifZone')) return;
      if (r.error) { $('unifZone').textContent = r.error; return; }
      unif = r; unifDessiner();
      var e = r.etat || {}, tt = r.tout || {};
      if (tt.en_cours) suiviUnif = setTimeout(unifCharger, 4000);
      else if (unifToutAttend && tt.message) { unifToutAttend = false; window.MouToast && window.MouToast('🎨 ' + tt.message, tt.ok === false ? 'err' : 'ok'); }
      if (e.en_cours) suiviUnif = setTimeout(unifCharger, 2000);
      else if (unifAttend && e.message) { unifAttend = false; window.MouToast && window.MouToast('🎨 ' + e.message, 'ok'); }
    }
    function unifDessiner() {
      var z = $('unifZone'), u = unif; if (!z || !u) return;
      var e = u.etat || {}, h = '';
      var boutonMesure = function (txt) { return '<div class="ident-actions"><button type="button" class="mou-btn" id="unifMesurer">' + txt + '</button></div>'; };
      if ((u.tout || {}).en_cours) {
        z.innerHTML = '<div class="unif-bilan attention">🤖 ' + esc(u.tout.message || 'En cours…') + '</div><div class="dem-sous">Tu peux fermer cette fenêtre : tout continue, un message arrive à la fin.</div>' +
          (e.en_cours ? '<progress max="' + (e.total || 1) + '" value="' + (e.fait || 0) + '" style="width:100%"></progress>' : '<progress style="width:100%"></progress>');
      } else if (e.en_cours) {
        z.innerHTML = '<div class="dem-sous">' + esc(e.message || 'Mesure…') + ' ' + (e.fait || 0) + ' / ' + (e.total || '?') + ' tomes · tu peux fermer cette fenêtre, la mesure continue.</div>' +
          '<progress max="' + (e.total || 1) + '" value="' + (e.fait || 0) + '" style="width:100%"></progress>';
      } else if (!u.tomes.length) {
        z.innerHTML = '<div class="dem-sous">Aucun tome mesuré. Environ une seconde par tome, rien n\'est modifié.</div>' + boutonMesure('📊 Mesurer les tomes') + unifAuto(u);
      } else {
        var nb = u.tomes.length, fl = u.a_uniformiser.length;
        h += unifAuto(u);
        h += '<div class="unif-bilan ' + (fl ? 'attention' : 'ok') + '">' + (fl ? '⚠ ' + esc(u.proposition) : '✅ Les ' + nb + ' tomes mesurés se ressemblent (même noir, même blanc, pas de teinte) : rien à uniformiser.') + '</div>';
        if (u.mesures < u.tomes_total) h += '<div class="dem-sous">' + u.mesures + ' tomes mesurés sur ' + u.tomes_total + '.</div>' + boutonMesure('📊 Mesurer les ' + (u.tomes_total - u.mesures) + ' autres');
        if (u.groupes.length > 1 && u.groupes[1].tomes.length >= 0.6 * u.groupes[0].tomes.length) h += '<div class="dem-sous">⚖ Deux familles de tomes de taille proche : choisis ci-dessous celle qui sert de référence.</div>';
        h += '<label class="reg-champ"><span>Référence</span><select id="unifRef">' + u.groupes.map(function (g) {
          return '<option value="groupe:' + g.id + '"' + (u.reference && u.reference.ref === 'groupe:' + g.id ? ' selected' : '') + '>Groupe ' + g.id + ' (' + g.tomes.length + ' tomes) : ' + esc(g.resume) + '</option>'; }).join('') +
          '<optgroup label="Un tome précis">' + u.tomes.map(function (t) {
            return '<option value="tome:' + esc(t.fichier) + '"' + (u.reference && u.reference.ref === 'tome:' + t.fichier ? ' selected' : '') + '>' + esc(t.libelle) + '</option>'; }).join('') + '</optgroup></select></label>';
        var lib = {}; u.tomes.forEach(function (t) { lib[t.fichier] = t.libelle; });
        h += '<div class="unif-groupes">' + u.groupes.map(function (g) {
          return '<div><b>Groupe ' + g.id + '</b> · ' + g.tomes.length + ' tome' + (g.tomes.length > 1 ? 's' : '') + ' · ' + esc(g.resume) + '<br><small>' + esc(plagesDeTomes(g.tomes.map(function (n) { return lib[n]; }))) + '</small></div>'; }).join('') + '</div>';
        h += '<div class="unif-liste">' + u.tomes.map(function (t) {
          return '<div class="unif-ligne' + (t.a_uniformiser ? ' signale' : '') + '"><span class="unif-pastilles"><i class="unif-pastille" style="background:' + t.couleur_encre + '" title="encre"></i>' +
            '<i class="unif-pastille" style="background:' + t.couleur_papier + '" title="papier"></i></span><span class="unif-nom">' + esc(t.libelle) + '</span>' +
            '<small>noir ' + Math.round(t.encre) + ' · blanc ' + Math.round(t.blanc) + ' · ' + esc(t.teinte) + '</small>' +
            (t.a_uniformiser ? '<small class="unif-flag">⚠ ' + esc(t.ecarts.join(', ')) + '</small>' : '') + '</div>'; }).join('') + '</div>';
        if (fl) h += '<div class="ident-actions"><button type="button" class="mou-btn" id="unifAppliquer">✨ Uniformiser les ' + fl + ' tome' + (fl > 1 ? 's' : '') + ' signalé' + (fl > 1 ? 's' : '') + '</button></div>' +
          '<div class="dem-sous">Ça coche ces tomes, choisit le niveau « 🎨 Uniformiser » et ouvre l\'aperçu avant / après : rien n\'est modifié avant que tu appuies sur « Appliquer ».</div>';
        z.innerHTML = h;
      }
      var b = $('allUnif'); if (b) { var n = u.a_uniformiser ? u.a_uniformiser.length : 0; b.hidden = !n; b.textContent = '🎨 Seulement ceux à uniformiser (' + n + ')'; }
      document.querySelectorAll('.all-tome').forEach(function (l) {           // les tomes signalés portent leur pastille dans la liste du haut
        var c = l.querySelector('.all-coche'), t = u.tomes.filter(function (x) { return x.fichier === (c && c.value); })[0];
        var f = l.querySelector('.unif-flag'); if (f) f.remove();
        if (t && t.a_uniformiser) l.querySelector('span').insertAdjacentHTML('beforeend', ' <i class="unif-flag">🎨</i>');
      });
    }
    $('infosCorps').addEventListener('click', async function (e) {
      if (e.target.closest('#unifMesurer')) {
        var r = await post('/api/uniformite', {series: current.id, action: 'analyser'});
        if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
        unifAttend = true; setTimeout(unifCharger, 600); return;
      }
      if (e.target.closest('#unifTout')) {
        if (!await MouConfirm('Uniformiser toute la série d\'un coup ?\n\nLes tomes qui s\'écartent des autres sont réécrits (noirs et blancs seulement). Les anciens fichiers vont à la corbeille. Ça peut durer longtemps : tu peux fermer la page.')) return;
        var rt = await post('/api/uniformite/tout', {series: current.id});
        if (!rt.ok) { MouAlert(rt.error || 'Impossible'); return; }
        unifToutAttend = true; window.MouToast && window.MouToast(rt.message, 'ok'); setTimeout(unifCharger, 800); return;
      }
      if (e.target.closest('#unifAppliquer')) {
        var f = (unif && unif.a_uniformiser) || []; if (!f.length) return;
        [].forEach.call(document.querySelectorAll('.all-coche'), function (c) { c.checked = f.indexOf(c.value) >= 0; });
        majCompteTomes();
        ongletAmelioration('image');
        $('allProfil').value = '0,0,0,0,0,0,0,0,1';
        $('allProfil').dispatchEvent(new Event('change', {bubbles: true}));
        ouvrirComparaison(f[0]);
      }
    });
    $('infosCorps').addEventListener('change', async function (e) {
      if (e.target.id === 'unifAuto') {
        var rau = await post('/api/uniformite', {series: current.id, action: 'auto', actif: e.target.checked});
        if (unif) unif.auto = !!rau.auto;
        window.MouToast && window.MouToast(rau.message || rau.error || 'Impossible', rau.ok ? 'ok' : 'err'); return;
      }
      if (e.target.id !== 'unifRef') return;
      var r = await post('/api/uniformite', {series: current.id, action: 'reference', ref: e.target.value});
      if (r && r.tomes) { r.etat = (unif && unif.etat) || {}; unif = r; unifDessiner(); if (cmp) majComparaison(); }
    });
    // 📖 Doubles pages : un tome à la fois ; planche de vignettes, tout est coupé par défaut, on touche les vraies doubles pour les garder
    var dblGardees = {}, dblTomes = [], dblCourant = '', dblCol = 2;
    try { dblCol = Math.max(1, Math.min(3, parseInt(localStorage.getItem('mfDblCol'), 10) || 2)); } catch (e) {}
    function dblSerie() { return encodeURIComponent(current.id); }
    function dblTome() { return dblTomes.filter(function (t) { return t.fichier === dblCourant; })[0]; }
    async function voirDoubles() {
      var ancien = $('dblEtat') ? $('dblEtat').innerHTML : '';          // le message de la dernière découpe reste affiché
      $('dblPlanche').innerHTML = '<div class="dem-sous">Recherche des doubles pages…</div>';
      var r = await api('/api/doubles?series=' + dblSerie());
      if (r.error) { $('dblPlanche').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      dblTomes = r.tomes || []; dblGardees = {}; dblCourant = '';
      if (!dblTomes.length) { $('dblPlanche').innerHTML = '<div class="dem-sous">Aucune double page dans cette série.</div>'; return; }
      $('dblPlanche').innerHTML = '<div class="dem-sous">Choisis un tome :</div><div class="dbl-liste">' + dblTomes.map(function (t) {
        return '<button type="button" class="mou-btn ghost" data-dbl-tome="' + esc(t.fichier) + '">' + (t.fait ? '<span class="dbl-point" title="Déjà découpé"></span>' : '') +
          esc(t.fichier.replace(/\.(cbz|zip)$/i, '')) + ' · ' + (t.fait ? 'déjà découpé' + (t.date ? ' le ' + esc(t.date) : '') + (t.pages.length ? ' · ' + t.pages.length + ' double(s) gardée(s)' : '') : t.pages.length + ' double(s)') + '</button>';
      }).join('') + '<div id="dblTome"></div></div><div id="dblEtat">' + ancien + '</div>';
    }
    function grilleDoubles() {
      var t = dblTome(); if (!t || !$('dblGrille')) return;
      var w = {1: 700, 2: 450, 3: 300}[dblCol];
      $('dblGrille').style.gridTemplateColumns = 'repeat(' + dblCol + ', 1fr)';
      $('dblGrille').innerHTML = t.pages.map(function (pg, i) {
        var c = t.fichier + '|' + pg.index;
        return '<button type="button" class="dbl-tuile' + (dblGardees[c] ? ' garde' : '') + '" data-dbl-tuile="' + esc(c) + '">' +
          '<img loading="lazy" alt="" src="/api/doubles/image?series=' + dblSerie() + '&fichier=' + encodeURIComponent(t.fichier) + '&n=' + pg.index + '&w=' + w + '">' +
          '<span>' + (i + 1) + '</span></button>';
      }).join('');
    }
    function planchesDoubles(fichier) {
      dblCourant = fichier; dblGardees = {};
      document.querySelectorAll('[data-dbl-tome]').forEach(function (b) {
        b.classList.toggle('ghost', b.dataset.dblTome !== fichier);
        if (b.dataset.dblTome === fichier) { b.insertAdjacentElement('afterend', $('dblTome')); setTimeout(function () { b.scrollIntoView({block: 'start', behavior: 'smooth'}); }, 50); }   // les vignettes s'ouvrent sous le tome, la suite des tomes en dessous
      });
      var deja = dblTome();
      if (deja && deja.fait && !deja.pages.length) { $('dblTome').innerHTML = '<div class="dem-sous">🟢 Ce tome est déjà découpé : plus aucune double page.</div>'; return; }
      $('dblTome').innerHTML = (deja && deja.fait ? '<div class="dem-sous">🟢 Ce tome est déjà découpé : les doubles ci-dessous sont celles que tu avais gardées entières.</div>' : '') +
        '<div class="ident-actions"><label>Vignettes par ligne : <select id="dblCols">' +
        [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (n === dblCol ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label></div>' +
        '<div class="dbl-grille" id="dblGrille"></div><div class="ident-actions" id="dblBilan"></div>';
      grilleDoubles(); majBilanDoubles();
    }
    function majBilanDoubles() {
      var t = dblTome(); if (!t || !$('dblBilan')) return;
      var gardees = Object.keys(dblGardees).length;
      $('dblBilan').innerHTML = '<div class="dem-sous">' + (t.pages.length - gardees) + ' double(s) seront coupées, ' + gardees + ' gardée(s) entière(s).</div>' +
        '<button type="button" class="mou-btn" id="dblCouper">✂️ Découper ce tome en simples pages</button>';
    }
    $('infosCorps').addEventListener('change', function (e) {
      if (e.target.id === 'dblSens') { try { localStorage.setItem('mfDblSens', e.target.value); } catch (x) {} asmGrille(); return; }
      if (e.target.classList && e.target.classList.contains('all-coche')) { majCompteTomes(); return; }
      if (e.target.id !== 'dblCols') return;
      dblCol = parseInt(e.target.value, 10) || 2;
      try { localStorage.setItem('mfDblCol', String(dblCol)); } catch (x) {}
      grilleDoubles(); asmGrille();
    });
    $('infosCorps').addEventListener('click', async function (e) {
      if (e.target.closest('#dblVoir')) { voirDoubles(); return; }
      var tm = e.target.closest('[data-dbl-tome]');
      if (tm) { planchesDoubles(tm.dataset.dblTome); return; }
      var t = e.target.closest('[data-dbl-tuile]');
      if (t) {
        var c = t.dataset.dblTuile;
        if (dblGardees[c]) delete dblGardees[c]; else dblGardees[c] = true;
        t.classList.toggle('garde', !!dblGardees[c]); majBilanDoubles(); return;
      }
      if (e.target.closest('#dblCouper')) {
        var tome = dblTome(); if (!tome) return;
        var indices = tome.pages.filter(function (pg) { return !dblGardees[tome.fichier + '|' + pg.index]; }).map(function (pg) { return pg.index; });
        if (!indices.length) { MouAlert('Toutes les doubles sont gardées entières : rien à couper.'); return; }
        enquete = true;
        if (!await MouConfirm('Couper ' + indices.length + ' double(s) en deux dans « ' + tome.fichier + ' » ? L\'ancien fichier va à la corbeille (' + corb() + ').')) { enquete = false; return; }
        var r = await post('/api/doubles/couper', {series: current.id, sens: $('dblSens').value, plan: [{fichier: tome.fichier, indices: indices}]});
        if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
        enquete = true; suivreDoubles();
      }
    });
    // 🔗 Assembler deux pages simples en une double page : planche de toutes les pages du tome, on touche la 1re de chaque paire
    // Enquête : si la fenêtre des infos se ferme pendant une découpe / un assemblage, la cause (pile d'appels) est envoyée au journal du serveur
    var enquete = false;
    (function () {
      var el = $('infosVue'), d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
      var envoyer = function (t) { try { fetch('/api/clientlog', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({message: 'Enquête doubles pages : ' + t, where: 'mouflanga.js'})}); } catch (e) {} };
      Object.defineProperty(el, 'hidden', {configurable: true, get: function () { return d.get.call(this); },
        set: function (v) { if (v && enquete && !d.get.call(this)) envoyer('fenêtre des infos fermée par ' + String(new Error().stack).split('\n').slice(1, 5).join(' | ')); d.set.call(this, v); }});
      window.addEventListener('popstate', function () { if (enquete) envoyer('popstate, état=' + JSON.stringify(history.state) + ', hash=' + location.hash); });
      window.addEventListener('pagehide', function () { if (enquete) envoyer('la page se décharge'); });
    })();
    var asmTomes = [], asmCourant = '', asmPaires = {}, asmAjust = {}, asmPossibles = {}, asmInfo = {}, aRedessiner = false;
    new MutationObserver(function () {                                // fiche remise à jour une fois la fenêtre des doubles pages fermée
      if ($('infosVue').hidden && aRedessiner) { aRedessiner = false; if (current) rafraichirSerie(current.id); }
    }).observe($('infosVue'), {attributes: true, attributeFilter: ['hidden']});
    function asmTome() { return asmTomes.filter(function (t) { return t.fichier === asmCourant; })[0]; }
    async function asmListe() {
      $('asmPlanche').innerHTML = '<div class="dem-sous">Recherche des tomes…</div>';
      var r = await api('/api/doubles/tomes?series=' + dblSerie());
      if (r.error) { $('asmPlanche').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      asmTomes = r.tomes || []; asmCourant = ''; asmPaires = {}; asmAjust = {};
      $('asmPlanche').innerHTML = asmTomes.length ? '<div class="dbl-liste">' + asmTomes.map(function (t) {
        return '<button type="button" class="mou-btn ghost" data-asm-tome="' + esc(t.fichier) + '">' + (t.fait ? '✅ ' : '') + esc(t.fichier.replace(/\.(cbz|zip)$/i, '')) + (t.fait ? ' · assemblé' : ' · ' + t.pages + ' pages') + '</button>';
      }).join('') + '<div id="asmTome"></div></div><div id="asmEtat"></div>' : '<div class="dem-sous">Aucun tome utilisable.</div>';
    }
    function asmGrille() {
      var t = asmTome(); if (!t || !$('asmGrille')) return;
      var manga = $('dblSens').value === 'manga', w = {1: 700, 2: 450, 3: 300}[dblCol], h = '';
      var img = function (n, w2) {
        return '<img loading="lazy" alt="" src="/api/doubles/image?series=' + dblSerie() + '&fichier=' + encodeURIComponent(t.fichier) + '&n=' + n + '&w=' + w2 + '">';
      };
      for (var i = 0; i < t.pages; i++) {
        if (asmPaires[i]) {                                           // paire : les deux pages déjà collées, comme elles seront
          h += '<button type="button" class="dbl-tuile garde asm-paire" style="grid-column:span ' + Math.min(2, dblCol) + '" data-asm-tuile="' + i + '" title="Touche pour défaire">' +
            '<span class="asm-duo"><img alt="" src="/api/doubles/paire?series=' + dblSerie() + '&fichier=' + encodeURIComponent(t.fichier) + '&n=' + i + '&sens=' + (manga ? 'manga' : 'occidental') + '&a=' + (asmAjust[i] || 0) + '&w=' + (w * 2) + '"></span><span>' + (i + 1) + '–' + (i + 2) + ' 🔗 (touche pour défaire)</span>' +
            '<span class="asm-aj"><i data-asm-aj="' + i + '" data-pas="-5" title="5 px plus haut">⏫</i><i data-asm-aj="' + i + '" data-pas="-1" title="1 px plus haut">▲</i><b>' + ((asmAjust[i] || 0) > 0 ? '+' : '') + (asmAjust[i] || 0) + ' px</b><i data-asm-aj="' + i + '" data-pas="1" title="1 px plus bas">▼</i><i data-asm-aj="' + i + '" data-pas="5" title="5 px plus bas">⏬</i></span>' +
            '<span class="asm-conf" data-asm-conf="' + i + '">' + asmPastille(asmInfo[i]) + '</span></button>';
          i++;
        } else {
          h += '<button type="button" class="dbl-tuile' + (asmPossibles[i] ? ' asm-possible' : '') + '" data-asm-tuile="' + i + '">' + img(i, w) + '<span>' + (i + 1) + (asmPossibles[i] ? ' · paire possible ?' : '') + '</span></button>';
        }
      }
      $('asmGrille').style.direction = manga ? 'rtl' : 'ltr';        // manga : la page 1 est à droite, comme dans le livre
      $('asmGrille').style.gridTemplateColumns = 'repeat(' + dblCol + ', 1fr)';
      $('asmGrille').innerHTML = h;
      var n = Object.keys(asmPaires).length;
      $('asmBilan').innerHTML = '<div class="dem-sous">Touche une page pour la coller à la suivante : elles s\'assemblent tout de suite. ' + n + ' paire(s).</div>' +
        (n ? '<button type="button" class="mou-btn" id="asmGo">🔗 Assembler ces pages</button>' : '');
      Object.keys(asmPaires).forEach(function (k) { asmInfoPaire(parseInt(k, 10)); });
    }
    function asmPastille(i) {                                         // la confiance de l'alignement automatique, à côté de l'aperçu
      if (!i) return '⏳ alignement…';
      var dy = (i.dy > 0 ? '+' : '') + i.dy + ' px';
      return i.niveau === 'sur' ? '✅ alignement sûr (auto ' + dy + ')' : i.niveau === 'probable' ? '🟡 alignement à vérifier (auto ' + dy + ')' : '🔴 alignement incertain : laissé à 0, ajuste avec ▲ ▼';
    }
    async function asmInfoPaire(i) {
      var t = asmTome(); if (!t) return;
      var cle = t.fichier + '|' + i + '|' + $('dblSens').value;
      if (asmInfo[i] && asmInfo[i].cle === cle) return;
      var r = await api('/api/doubles/paire?info=1&series=' + dblSerie() + '&fichier=' + encodeURIComponent(t.fichier) + '&n=' + i + '&sens=' + ($('dblSens').value === 'manga' ? 'manga' : 'occidental') + '&w=300');
      if (!r || r.dy === undefined) return;
      r.cle = cle; asmInfo[i] = r;
      var el = document.querySelector('[data-asm-conf="' + i + '"]'); if (el) el.textContent = asmPastille(r);
    }
    async function asmRepererPaires() {
      var t = asmTome(); if (!t || !$('asmRepere')) return;
      $('asmRepere').innerHTML = '<div class="dem-sous">Recherche des paires dans ' + t.pages + ' pages… (quelques secondes)</div>';
      var r = await api('/api/doubles/paires?series=' + dblSerie() + '&fichier=' + encodeURIComponent(t.fichier) + '&sens=' + ($('dblSens').value === 'manga' ? 'manga' : 'occidental'));
      if (!$('asmRepere') || asmCourant !== t.fichier) return;
      if (r.error) { $('asmRepere').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      var np = 0, nq = 0;
      (r.paires || []).forEach(function (p) {
        if (p.niveau === 'probable') { asmPaires[p.index] = true; delete asmPossibles[p.index]; np++; } else if (!asmPaires[p.index]) { asmPossibles[p.index] = true; nq++; }
      });
      $('asmRepere').innerHTML = '<div class="dem-sous">' + (np + nq ? '🔎 ' + np + ' paire(s) probable(s) déjà collées, ' + nq + ' possible(s) au contour pointillé (touche-les pour les coller). Regarde chaque aperçu avant d\'assembler : le repérage peut se tromper.' : 'Aucune paire repérée : touche les pages à la main.') + '</div>';
      asmGrille();
    }
    function asmOuvrir(fichier) {
      asmCourant = fichier; asmPaires = {}; asmAjust = {}; asmPossibles = {}; asmInfo = {};
      document.querySelectorAll('[data-asm-tome]').forEach(function (b) {
        b.classList.toggle('ghost', b.dataset.asmTome !== fichier);
        if (b.dataset.asmTome === fichier) { b.insertAdjacentElement('afterend', $('asmTome')); setTimeout(function () { b.scrollIntoView({block: 'start', behavior: 'smooth'}); }, 50); }
      });
      $('asmTome').innerHTML = '<div class="ident-actions"><label>Vignettes par ligne : <select id="dblCols">' +
        [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (n === dblCol ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
        '</select></label> <button type="button" class="mou-btn ghost small" id="asmRepererBtn">🔎 Repérer les paires</button></div><div id="asmRepere"></div>' +
        '<div class="dbl-grille" id="asmGrille"></div><div class="ident-actions" id="asmBilan"></div>';
      asmGrille();
    }
    async function suivreAssemblage() {
      var r = await api('/api/doubles/etat?series=' + dblSerie());
      if (!$('asmEtat')) return;
      if (r.en_cours) { $('asmEtat').innerHTML = '<div class="dem-sous">Assemblage en cours…</div>'; setTimeout(suivreAssemblage, 3000); return; }
      if (r.message) {
        $('asmEtat').innerHTML = '<div class="dem-sous"><b>' + esc(r.message) + '</b></div>' + (r.rapport || []).map(function (x) {
          return '<div class="dem-sous">' + esc(x.fichier) + (x.pages ? ' : ' + x.pages_avant + ' → ' + x.pages + ' pages' : '') + (x.note ? ' (' + esc(x.note) + ')' : '') + '</div>';
        }).join('');
        window.MouToast && window.MouToast('🔗 ' + r.message, 'ok');
        aRedessiner = true;
        var fini = asmCourant, i = asmTomes.map(function (t) { return t.fichier; }).indexOf(fini), suiv = asmTomes[i + 1];
        var btn = document.querySelector('[data-asm-tome="' + (window.CSS && CSS.escape ? CSS.escape(fini) : fini) + '"]');
        if (btn) btn.innerHTML = '✅ ' + esc(fini.replace(/\.(cbz|zip)$/i, '')) + ' · assemblé';
        if (suiv) asmOuvrir(suiv.fichier);                           // on enchaîne sur le tome suivant, sans quitter la liste
        else { asmPaires = {}; $('asmTome').innerHTML = '<div class="dem-sous">🎉 Dernier tome traité.</div>'; }
      }
    }
    $('infosCorps').addEventListener('click', async function (e) {
      if (e.target.closest('#asmVoir')) { asmListe(); return; }
      if (e.target.closest('#asmRepererBtn')) { asmRepererPaires(); return; }
      var tm = e.target.closest('[data-asm-tome]');
      if (tm) { asmOuvrir(tm.dataset.asmTome); return; }
      var aj = e.target.closest('[data-asm-aj]');
      if (aj) {                                                      // retouche à la main : la page de droite monte ou descend de 1 ou 5 px
        var k = parseInt(aj.dataset.asmAj, 10);
        asmAjust[k] = Math.max(-80, Math.min(80, (asmAjust[k] || 0) + parseInt(aj.dataset.pas, 10)));
        asmGrille(); return;
      }
      var t = e.target.closest('[data-asm-tuile]');
      if (t) {
        var i = parseInt(t.dataset.asmTuile, 10), tome = asmTome();
        if (asmPaires[i]) delete asmPaires[i];
        else if (i >= tome.pages - 1) { MouAlert('La dernière page n\'a pas de suivante à coller.'); return; }
        else if (asmPaires[i + 1]) { MouAlert('La page suivante est déjà dans une paire : défais-la d\'abord.'); return; }
        else { asmPaires[i] = true; delete asmPossibles[i]; }
        asmGrille(); return;
      }
      if (e.target.closest('#asmGo')) {
        var tm2 = asmTome(), indices = Object.keys(asmPaires).map(Number).sort(function (a, b) { return a - b; });
        if (!tm2 || !indices.length) return;
        enquete = true;
        if (!await MouConfirm('Coller ' + indices.length + ' paire(s) de pages en doubles pages dans « ' + tm2.fichier + ' » ? L\'ancien fichier va à la corbeille (' + corb() + ').')) { enquete = false; return; }
        var r = await post('/api/doubles/assembler', {series: current.id, sens: $('dblSens').value, plan: [{fichier: tm2.fichier, indices: indices, ajust: asmAjust}]});
        if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
        enquete = true; suivreAssemblage();
      }
    });
    async function suivreDoubles() {
      var r = await api('/api/doubles/etat?series=' + dblSerie());
      if (!$('dblEtat')) return;
      if (r.en_cours) {
        $('dblEtat').innerHTML = '<div class="dem-sous">Découpe en cours : ' + (r.fait || 0) + ' / ' + (r.total || '?') + ' tome(s)…</div>';
        setTimeout(suivreDoubles, 3000); return;
      }
      if (r.message) {
        $('dblEtat').innerHTML = '<div class="dem-sous"><b>' + esc(r.message) + '</b></div>' + (r.rapport || []).map(function (x) {
          return '<div class="dem-sous">' + esc(x.fichier) + (x.pages ? ' : ' + x.pages_avant + ' → ' + x.pages + ' pages' : '') + (x.note ? ' (' + esc(x.note) + ')' : '') + '</div>';
        }).join('');
        window.MouToast && window.MouToast('📖 ' + r.message, 'ok');
        aRedessiner = true;                                          // la fiche est remise à jour à la fermeture, pas pendant qu'on enchaîne les tomes
        var fini = dblCourant, apres = dblTomes.filter(function (t) { return !t.fait && t.fichier !== fini; });
        var suiv = dblTomes.slice(dblTomes.map(function (t) { return t.fichier; }).indexOf(fini) + 1).filter(function (t) { return !t.fait && t.pages.length; })[0] || apres[0];
        var btn = document.querySelector('[data-dbl-tome="' + (window.CSS && CSS.escape ? CSS.escape(fini) : fini) + '"]');
        var cur = dblTome(); if (cur) cur.fait = true;
        if (btn) btn.innerHTML = '<span class="dbl-point" title="Déjà découpé"></span>' + esc(fini.replace(/\.(cbz|zip)$/i, '')) + ' · découpé ✓';
        if (suiv) planchesDoubles(suiv.fichier);                       // on enchaîne sur le tome suivant, sans quitter la liste
        else { $('dblTome').innerHTML = '<div class="dem-sous">🎉 Dernier tome traité.</div>'; }
      }
    }
    $('infosCorps').addEventListener('click', async function (e) {
      var rb = e.target.closest('#retourBouton'); if (!rb) return;
      var fichiers = JSON.parse(rb.dataset.fichiers || '[]'); if (!fichiers.length) return;
      if (!await MouConfirm('Remettre ' + (fichiers.length > 1 ? 'les ' + fichiers.length + ' tomes' : 'ce tome') + ' à leur version d\'origine (celle d\'avant toutes tes modifications) ?\n\nLes versions actuelles vont à la corbeille (' + corb() + ') : tu pourras encore les récupérer.')) return;
      var r = await post('/api/versions/origine', {series: current.id, fichiers: fichiers});
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      retourAttend = true; retourEnCours = true; window.MouToast && window.MouToast('↩️ ' + r.message, 'ok'); suivreRetour();
    });
    $('infosCorps').addEventListener('click', function (e) {          // cocher / décocher tous les tomes, ne garder que ceux à uniformiser, changer d'onglet
      var ch = e.target.closest('[data-changer]');
      if (ch) { if ($('allListe')) $('allListe').open = true; var carte = $('regTomes'); if (carte) carte.scrollIntoView({behavior: 'smooth', block: 'start'}); return; }
      var o = e.target.closest('[data-onglet]');
      if (o) { ongletAmelioration(o.dataset.onglet); return; }
      var t = e.target.closest('#allTout, #allRien, #allUnif'); if (!t) return;
      var signales = {};
      ((unif && unif.tomes) || []).forEach(function (x) { if (x.a_uniformiser) signales[x.fichier] = true; });
      [].forEach.call(document.querySelectorAll('.all-coche'), function (c) { c.checked = t.id === 'allTout' ? true : t.id === 'allRien' ? false : !!signales[c.value]; });
      majCompteTomes();
    });
    $('infosCorps').addEventListener('click', async function (e) {
      var b = e.target.closest('[data-alleger]'); if (!b) return;
      var appliquer = b.dataset.alleger === '1';
      var opt = optionsAllegement();
      if (opt.fichiers && !opt.fichiers.length) { MouAlert('Coche au moins un tome.'); return; }
      var nb = opt.fichiers ? opt.fichiers.length : null;
      var quoi = actionsAmelioration();
      if (appliquer && !await MouConfirm('Appliquer à ' + (nb ? nb + ' tome' + (nb > 1 ? 's' : '') : 'tous les tomes') + ' de « ' + current.title + ' » : ' + (quoi.parts.length ? quoi.parts.join(', ') : 'rien à changer') + ' ?' +
        (quoi.fidele ? '\n\nLa taille et la qualité des pages sont gardées (une page en couleur n\'est pas touchée).' : '') +
        '\n\nLes anciens fichiers vont à la corbeille (' + corb() + ').')) return;
      var r = await post('/api/optimiser', Object.assign({series: current.id, appliquer: appliquer}, opt));
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      if (appliquer) { cmp = null; if ($('allCmp')) { $('allCmp').innerHTML = ''; $('allCmp').className = ''; } if ($('allComparer')) $('allComparer').hidden = false; }
      setTimeout(suivreAllegement, 800);
      veillerAllegement(current.id);
    });

    // 📱 Tomes gardés sur ce téléphone (lecture sans réseau) et notifications
    function fichierDuTome(n) {
      var es = (current.chapters || []).filter(function (c) { return String(c.tome) === String(Number(n)) || String(c.hs) === String(Number(n)) || c.groupe === 'Tome ' + String(n).padStart(2, '0'); });
      if (!es.length) return null;
      var path = es[0].path;
      return {path: path, mo: es.filter(function (c) { return c.path === path; }).reduce(function (t, c) { return t + (c.size_mb || 0); }, 0), cle: es[0].key};
    }
    function boutonGarder(n) {
      var f = fichierDuTome(n), hl = window.MFHorsLigne;
      if (!f || !hl || !('caches' in window)) return '';
      return '<div class="ident-actions" id="garderZone">' + (hl.estGarde(current.id, f.path)
        ? '<span class="dem-sous">📱 Ce tome est sur ce téléphone.</span> <button type="button" class="mou-btn ghost" data-oublier="' + n + '">Le retirer</button>'
        : '<button type="button" class="mou-btn ghost" data-garder="' + n + '">⬇️ Garder sur ce téléphone (' + Math.round(f.mo) + ' Mo)</button>') + '</div>';
    }
    $('infosCorps').addEventListener('click', async function (e) {
      var b = e.target.closest('[data-garder],[data-oublier]'); if (!b) return;
      var n = b.dataset.garder || b.dataset.oublier, f = fichierDuTome(n), hl = window.MFHorsLigne;
      if (b.dataset.oublier) { await hl.retirer(current.id, f.path); afficherTome(n, false); return; }
      var p = await hl.place();
      if (!await MouConfirm('Garder ce tome sur le téléphone pour le lire sans réseau ?\nTaille : ' + Math.round(f.mo) + ' Mo' +
        (p ? '\nPlace libre pour l\'appli : ' + (p.libre / 1073741824).toFixed(1) + ' Go' : ''))) return;
      b.disabled = true;
      try {
        await hl.garder({serie: current.id, path: f.path, cle: f.cle, titre: current.title + ' · ' + nomTome(n), tailleMo: f.mo},
          function (k, total) { b.textContent = '⬇️ ' + k + ' / ' + total + ' pages…'; });
        afficherTome(n, false);
      } catch (x) { b.disabled = false; MouAlert(x.message); }
    });
    $('btnTelephone').addEventListener('click', async function () {
      var hl = window.MFHorsLigne;
      $('infosTitre').textContent = '📱 Sur ce téléphone';
      $('infosVue').hidden = false;
      if (!hl) { $('infosCorps').innerHTML = '<div class="dem-sous">Indisponible dans ce navigateur.</div>'; return; }
      var l = hl.liste(), p = await hl.place(), total = l.reduce(function (t, x) { return t + (x.octets || 0); }, 0);
      var tomes = l.length ? '<ol class="tchap">' + l.map(function (x) {
        return '<li><a href="/lire?s=' + encodeURIComponent(x.serie) + '&c=' + encodeURIComponent(x.cle) + '">' + esc(x.titre) + '</a> <small>' +
          Math.round((x.octets || 0) / 1048576) + ' Mo · ' + esc(x.date) + '</small> <button type="button" class="tog" data-retirer-tel="' + esc(x.serie) + '|' + esc(x.path) + '">🗑</button></li>';
      }).join('') + '</ol>' : '<div class="dem-sous">Aucun tome gardé. Dans la fenêtre ⓘ d\'un tome : « ⬇️ Garder sur ce téléphone ».</div>';
      $('infosCorps').innerHTML = '<div class="dem-titre">Tomes lisibles sans réseau</div>' + tomes +
        '<div class="dem-sous">' + Math.round(total / 1048576) + ' Mo utilisés' + (p ? ' · ' + (p.libre / 1073741824).toFixed(1) + ' Go encore disponibles' : '') + '</div>' +
        '<div class="ident-actions"><label><input type="checkbox" id="telEffacerLu"' + (hl.effacerSiLu() ? ' checked' : '') + '> Effacer un tome du téléphone une fois lu</label></div>' +
        '<div class="dem-titre">🔔 Notifications sur ce téléphone</div><div id="telNotif" class="dem-sous">…</div>';
      dessinerNotifications();
    });
    async function dessinerNotifications() {
      var hl = window.MFHorsLigne, z = $('telNotif'); if (!z) return;
      var e;
      try { e = await hl.etatNotifications(); } catch (x) { z.textContent = 'Indisponible : ' + x.message; return; }
      if (!e.possible) { z.textContent = 'Ce navigateur ne gère pas les notifications. Sur iPhone, ajoute d\'abord MouFlanga à l\'écran d\'accueil.'; return; }
      z.innerHTML = (e.sujets || []).map(function (s) {
        return '<label class="tel-sujet"><input type="checkbox" data-sujet="' + s.id + '"' + (!e.abonne || e.choisis.indexOf(s.id) >= 0 ? ' checked' : '') + '> ' + esc(s.nom) + '</label>';
      }).join('') + '<div class="ident-actions">' +
        (e.abonne ? '<button type="button" class="mou-btn" data-notif="maj">Enregistrer</button><button type="button" class="mou-btn ghost" data-notif="essai">Essai</button><button type="button" class="mou-btn ghost" data-notif="couper">Couper</button>'
          : '<button type="button" class="mou-btn" data-notif="maj">🔔 Activer sur ce téléphone</button>') + '</div>' +
        '<small>Telegram continue de recevoir les alertes (historique).</small>';
    }
    $('infosCorps').addEventListener('change', function (e) {
      if (e.target.id === 'telEffacerLu') { try { localStorage.setItem('mfEffacerLu', e.target.checked ? '1' : '0'); } catch (x) {} }
    });
    $('infosCorps').addEventListener('click', async function (e) {
      var r = e.target.closest('[data-retirer-tel]');
      if (r) { var p = r.dataset.retirerTel.split('|'); await window.MFHorsLigne.retirer(p[0], p.slice(1).join('|')); $('btnTelephone').click(); return; }
      var b = e.target.closest('[data-notif]'); if (!b) return;
      var hl = window.MFHorsLigne;
      try {
        if (b.dataset.notif === 'couper') await hl.couperNotifications();
        else if (b.dataset.notif === 'essai') { var x = await hl.essaiNotification(); MouAlert(x.message || x.error); }
        else await hl.activerNotifications([].slice.call(document.querySelectorAll('[data-sujet]')).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.sujet; }));
      } catch (x) { MouAlert(x.message); }
      dessinerNotifications();
    });

    $('sDecouper').addEventListener('click', function () { fermerMenus(); location.href = '/decouper?id=' + encodeURIComponent(current.id); });

    // ❓ Quelle série est-ce ? : les séries qui peuvent correspondre (AniList, Vega Livres, Ankama), la plus probable en tête
    var STATUTS_AL = {FINISHED: 'terminée', RELEASING: 'en cours', HIATUS: 'en pause', CANCELLED: 'arrêtée', NOT_YET_RELEASED: 'à paraître'};
    var SOURCES_ID = {anilist: 'AniList', vega: 'Vega Livres (éditeur)', ankama: 'Ankama (éditeur)'};
    function ouvrirChoixFiche() {
      fermerMenus();
      var choisie = current.identite_choisie;
      $('infosTitre').textContent = '❓ Quelle série est-ce ? « ' + current.title + ' »';
      $('infosCorps').innerHTML = '<div class="dem-sous">Voici les séries qui peuvent correspondre à tes fichiers, la plus probable en premier. Choisis la bonne : ce choix est gardé et plus jamais remis en cause. ' +
        'Tu peux aussi taper un autre titre (japonais, anglais, français, auteur).' +
        (choisie ? ' <b>Choix actuel : ' + esc(choisie.libelle) + '.</b>' : (current.anilist ? ' Fiche trouvée automatiquement : AniList n° ' + esc(current.anilist) + '.' : ' Aucune fiche trouvée pour l\'instant.')) + '</div>' +
        '<div class="ident-actions"><input type="search" id="ficheQ" class="fiche-q" value="" placeholder="' + esc(current.title) + '" style="flex:1;min-width:0"><button type="button" class="mou-btn" id="ficheGo">Chercher</button></div>' +
        '<div class="ident-actions">' + (choisie ? '<button type="button" class="mou-btn ghost" data-src-auto="1">↺ Revenir à la recherche automatique</button>' : '') +
        '<button type="button" class="mou-btn ghost" data-src="aucune">🚫 Aucune de ces séries</button></div>' +
        '<div id="ficheRes"></div>';
      $('infosVue').hidden = false;
      var chercher = async function () {
        $('ficheRes').innerHTML = '<div class="dem-sous">Recherche dans AniList et chez les éditeurs…</div>';
        var q = $('ficheQ').value.trim();
        var r = await api('/api/identifier/propositions?series=' + encodeURIComponent(current.id) + (q ? '&q=' + encodeURIComponent(q) : ''));
        if (r.error) { $('ficheRes').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
        var pannes = (r.pannes || []).length ? '<div class="dem-sous">⚠ Sans réponse : ' + esc(r.pannes.join(', ')) + ' (réessaie plus tard).</div>' : '';
        $('ficheRes').innerHTML = pannes + ((r.propositions || []).map(function (m) {
          var actuelle = (m.source === 'anilist' && m.id === (current.anilist_choisi || current.anilist));
          return '<div class="fiche-choix' + (actuelle ? ' actuelle' : '') + '">' + (m.couverture ? '<img src="' + esc(m.couverture) + '" alt="">' : '<div></div>') +
            '<div><b>' + esc(m.titre) + '</b><small>' + esc(SOURCES_ID[m.source] || m.source) + '</small>' +
            (m.anglais && m.anglais !== m.titre ? '<small>' + esc(m.anglais) + '</small>' : '') + (m.natif ? '<small>' + esc(m.natif) + '</small>' : '') +
            '<small>' + [m.annee, STATUTS_AL[m.statut] || '', m.tomes ? m.tomes + ' tomes' : '', m.format === 'NOVEL' ? 'roman' : ''].filter(Boolean).join(' · ') +
            (m.lien ? ' · <a href="' + esc(m.lien) + '" target="_blank" rel="noopener">voir ↗</a>' : '') + '</small>' +
            (m.raison ? '<small>' + (m.ok ? '✅ ' : '⚠ ') + esc(m.raison) + '</small>' : '') +
            '<button type="button" class="mou-btn" data-src="' + esc(m.source) + '" data-id="' + esc(m.id) + '">C\'est celle-ci</button></div></div>';
        }).join('') || '<div class="dem-sous">Aucune proposition : essaie un autre titre.</div>');
      };
      $('ficheGo').addEventListener('click', chercher);
      $('ficheQ').addEventListener('keydown', function (e) { if (e.key === 'Enter') chercher(); });
      chercher();
    }
    $('sChoisirFiche').addEventListener('click', ouvrirChoixFiche);
    $('sDoute').addEventListener('click', function (e) { if (e.target.closest('#sDouteVoir')) ouvrirChoixFiche(); });
    $('infosCorps').addEventListener('click', async function (e) {
      var b = e.target.closest('[data-src],[data-src-auto]'); if (!b) return;
      var corps = {series: current.id};
      if (b.dataset.src) {
        corps.source = b.dataset.src;
        if (b.dataset.src === 'anilist') corps.anilist = b.dataset.id;
        else if (b.dataset.src !== 'aucune') corps.nom = b.dataset.id;
      }
      var r = await post('/api/identifier/choisir', corps);
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      suivreIdentification(current.id);
    });

    // 🧹 Pages parasites : pages qui se répètent d'un chapitre à l'autre (crédits, recrutement), cochées puis retirées
    var parCoches = {}, parSerie = null;
    $('sParasites').addEventListener('click', function () {            // les pages parasites sont un onglet de la fenêtre ✨
      fermerMenus();
      $('sAlleger')._passe = true;                                       // le clic ne repasse pas par la fermeture de la fenêtre « Gérer »
      $('sAlleger').click();
      ongletAmelioration('parasites');
    });
    function demarrerParasites() {                                     // appelé quand on ouvre l'onglet « 🧹 Parasites »
      if (!$('parZone') || parSerie === current.id && $('parZone').dataset.demarre) return;
      parSerie = current.id; parCoches = {};
      $('parZone').dataset.demarre = '1';
      suivreParasites(true);
    }
    async function suivreParasites(lancer) {
      var serie = parSerie;
      var r = await api('/api/parasites?series=' + encodeURIComponent(serie));
      if (!$('parZone') || serie !== parSerie) return;
      if (r.error) { $('parZone').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      if (r.en_cours) {
        $('parZone').innerHTML = '<div class="dem-sous">⏳ ' + esc(r.message || '') + ' ' + (r.fait || 0) + ' / ' + (r.total || '?') + ' tome(s)…</div>';
        setTimeout(function () { suivreParasites(false); }, 2000); return;
      }
      if (r.rapport && !r.groupes.length) {                    // fin d'un nettoyage
        $('parZone').innerHTML = '<div class="dem-sous"><b>' + esc(r.message) + '</b></div>' + r.rapport.map(function (x) {
          return '<div class="dem-sous">' + esc(x.fichier) + (x.pages ? ' : ' + x.pages_avant + ' → ' + x.pages + ' pages' : '') + (x.note ? ' (' + esc(x.note) + ')' : '') + '</div>';
        }).join('') + '<div class="ident-actions"><button type="button" class="mou-btn ghost" id="parChercher">🔎 Chercher à nouveau</button></div>';
        window.MouToast && window.MouToast('🧹 ' + r.message, 'ok');
        rafraichirSerie(serie);
        return;
      }
      if (!r.groupes.length && lancer) {
        var l = await post('/api/parasites/analyser', {series: serie});
        if (!l.ok) { $('parZone').innerHTML = '<div class="dem-sous">' + esc(l.error || 'Impossible') + '</div>'; return; }
        setTimeout(function () { suivreParasites(false); }, 1000); return;
      }
      var tete = (r.refusees ? '<div class="dem-sous">🧹 ' + r.refusees + ' sorte(s) de page parasite déjà refusée(s) pour cette série : les nouveaux tomes en sont nettoyés tout seuls.</div>' : '') +
        (r.cbr ? '<div class="dem-sous">⚠️ ' + r.cbr + ' tome(s) en .cbr ne sont pas examinés : convertis-les d\'abord en .cbz (menu ⋯).</div>' : '');
      if (!r.groupes.length) {
        $('parZone').innerHTML = tete + '<div class="dem-sous">✅ Aucune page ne se répète au moins 3 fois' + (r.pages ? ' (' + r.pages + ' pages comparées)' : '') + '.</div>' +
          '<div class="ident-actions"><button type="button" class="mou-btn ghost" id="parChercher">🔎 Chercher à nouveau</button></div>';
        return;
      }
      r.groupes.forEach(function (g) { if (!(g.empreinte in parCoches)) parCoches[g.empreinte] = g.refusee || ((g.tomes > 1 || g.nb >= 5) && !g.unie); });
      $('parZone').innerHTML = tete + '<div class="dem-sous">' + esc(r.message || '') + ' Touche un groupe pour le cocher ou le décocher.</div>' +
        r.groupes.map(function (g) {
          return '<button type="button" class="par-groupe' + (parCoches[g.empreinte] ? ' coche' : '') + '" data-par="' + g.empreinte + '">' +
            '<div class="par-vignettes">' + g.exemples.map(function (x) {
              return '<img loading="lazy" alt="" src="/api/doubles/image?series=' + encodeURIComponent(serie) + '&fichier=' + encodeURIComponent(x.fichier) + '&n=' + x.index + '&w=200">';
            }).join('') + '</div><div class="par-texte"><b>' + g.nb + ' pages</b> dans ' + g.tomes + ' tome(s)' +
            (g.unie ? ' · page unie (blanche ou noire)' : '') + (g.refusee ? ' · déjà refusée' : '') +
            '<span class="par-etat">' + (parCoches[g.empreinte] ? '🗑 à retirer' : 'gardée') + '</span></div></button>';
        }).join('') + '<div class="ident-actions" id="parBilan"></div>';
      bilanParasites(r.groupes);
    }
    var parGroupes = [];
    function bilanParasites(groupes) {
      if (groupes) parGroupes = groupes;
      var n = 0; parGroupes.forEach(function (g) { if (parCoches[g.empreinte]) n += g.nb; });
      $('parBilan').innerHTML = '<div class="dem-sous">' + n + ' page(s) seront retirées.</div>' +
        '<button type="button" class="mou-btn" id="parRetirer"' + (n ? '' : ' disabled') + '>🧹 Retirer les pages cochées</button>' +
        '<button type="button" class="mou-btn ghost" id="parChercher">🔎 Chercher à nouveau</button>';
    }
    $('infosCorps').addEventListener('click', async function (e) {
      var g = e.target.closest('[data-par]');
      if (g) {
        var k = g.dataset.par; parCoches[k] = !parCoches[k];
        g.classList.toggle('coche', parCoches[k]);
        g.querySelector('.par-etat').textContent = parCoches[k] ? '🗑 à retirer' : 'gardée';
        bilanParasites(); return;
      }
      if (e.target.closest('#parChercher')) {
        parCoches = {};
        var l = await post('/api/parasites/analyser', {series: parSerie});
        if (!l.ok) { MouAlert(l.error || 'Impossible'); return; }
        setTimeout(function () { suivreParasites(false); }, 800); return;
      }
      if (e.target.closest('#parRetirer')) {
        var choisies = Object.keys(parCoches).filter(function (k) { return parCoches[k]; });
        var n = 0; parGroupes.forEach(function (x) { if (parCoches[x.empreinte]) n += x.nb; });
        if (!choisies.length || !await MouConfirm('Retirer ' + n + ' page(s) parasite(s) des tomes ? Les anciens fichiers vont à la corbeille (' + corb() + ').')) return;
        var r = await post('/api/parasites/retirer', {series: parSerie, empreintes: choisies});
        if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
        setTimeout(function () { suivreParasites(false); }, 1000);
      }
    });

    // 🎵 Changer le générique (anime absent d'Emby) : tous les openings et endings, écoutés avant d'en choisir un
    var ecouteGen = new Audio();
    function arreterEcouteGen() { ecouteGen.pause(); document.querySelectorAll('[data-ecoute].joue').forEach(function (b) { b.classList.remove('joue'); b.textContent = '▶️'; }); }
    $('sGeneriqueListe').addEventListener('click', async function () {
      fermerMenus();
      if (lecteurGenerique) arreterGenerique();
      var serie = current.id;
      $('infosTitre').textContent = '🎵 Générique de « ' + current.title + ' »';
      $('infosCorps').innerHTML = '<div class="dem-sous">Recherche des génériques de l\'anime…</div>';
      $('infosVue').hidden = false;
      var r = await api('/api/generique/liste?id=' + encodeURIComponent(serie));
      if (!current || current.id !== serie) return;
      if (r.error) { $('infosCorps').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      var ligne = function (t) {
        var actuel = r.actuel === t.slug;
        return '<div class="gen-choix' + (actuel ? ' actuelle' : '') + '"><button type="button" class="mou-btn ghost" data-ecoute="' + esc(t.lien) + '" aria-label="Écouter">▶️</button>' +
          '<div><b>' + esc(t.slug) + (t.titre ? ' · ' + esc(t.titre) : '') + '</b>' + (t.episodes ? '<small>épisodes ' + esc(t.episodes) + '</small>' : '') + '</div>' +
          (actuel ? '<span class="gen-actuel">✓ actuel</span>' : '<button type="button" class="mou-btn" data-gen="' + esc(t.slug) + '">Choisir</button>') + '</div>';
      };
      $('infosCorps').innerHTML = '<div class="dem-sous">Anime : <b>' + esc(r.anime || '?') + '</b> · ' + r.themes.length + ' générique(s). ▶️ pour écouter, puis « Choisir ». ' +
        'Le son est mis au même volume que les génériques de MouFlopening.</div>' +
        '<div class="ident-actions"><button type="button" class="mou-btn ghost" data-gen="aucun"' + (r.actuel === 'aucun' ? ' disabled' : '') + '>🔇 Aucun générique</button>' +
        (r.manuel ? '<button type="button" class="mou-btn ghost" data-gen="">↺ Revenir à l\'automatique</button>' : '') + '</div>' +
        '<div id="genMsg"></div>' + (r.themes.map(ligne).join('') || '<div class="dem-sous">Aucun générique connu pour cet anime.</div>');
    });
    $('infosCorps').addEventListener('click', async function (e) {
      var ec = e.target.closest('[data-ecoute]');
      if (ec) {
        var jouait = ec.classList.contains('joue');
        arreterEcouteGen();
        if (jouait) return;
        ecouteGen.src = ec.dataset.ecoute; ecouteGen.volume = 0.7;
        ec.classList.add('joue'); ec.textContent = '⏸';
        var p = ecouteGen.play(); if (p && p.catch) p.catch(function () { arreterEcouteGen(); });
        return;
      }
      var b = e.target.closest('[data-gen]'); if (!b) return;
      arreterEcouteGen();
      var serie = current.id;
      document.querySelectorAll('[data-gen]').forEach(function (x) { x.disabled = true; });
      $('genMsg').innerHTML = '<div class="dem-sous">⏳ Téléchargement et réglage du volume…</div>';
      var r = await post('/api/generique/choisir', {series: serie, slug: b.dataset.gen});
      if (!r.ok) {
        $('genMsg').innerHTML = '<div class="dem-sous">⚠️ ' + esc(r.error || 'Impossible') + '</div>';
        document.querySelectorAll('[data-gen]').forEach(function (x) { x.disabled = false; });
        return;
      }
      $('infosVue').hidden = true;
      dernierAuto = null;
      if (current && current.id === serie) await openSeries(serie, false);   // le nouveau générique part à l'ouverture
    });
    new MutationObserver(function () { if ($('infosVue').hidden) arreterEcouteGen(); }).observe($('infosVue'), {attributes: true, attributeFilter: ['hidden']});

    // 🔄 Fenêtre d'avancement : chaque étape de la ré-identification, mise à jour toutes les 1,5 s
    var ICONE_ETAPE = {attente: '⏳', en_cours: '🔄', ok: '✅', vide: '➖', reprise: '🕒', echec: '⚠️'};
    function suivreIdentification(serie) {
      var nom = serie;
      $('infosTitre').textContent = '🔄 Identification : ' + nom;
      $('infosVue').hidden = false;
      function dessiner(r) {
        var lignes = (r.etapes || []).map(function (e) {
          return '<li class="ident-' + e.etat + '"><span>' + (ICONE_ETAPE[e.etat] || '•') + '</span><div><b>' + esc(e.nom) + '</b>'
            + (e.detail ? '<small>' + esc(e.detail) + '</small>' : '') + '</div></li>';
        }).join('');
        var enAttente = (r.etapes || []).some(function (e) { return e.etat === 'reprise'; });
        var fin = r.fini ? '<p class="dem-sous"><b>Terminé.</b> La fiche de la série a été rechargée avec les nouvelles infos.'
            + (enAttente ? ' Ce qui attend un service (🕒) sera repris tout seul à l\'heure indiquée : rien de ce qu\'on savait n\'a été effacé.' : '') + '</p>'
          : '<p class="dem-sous">En cours… tu peux fermer cette fenêtre : la fiche se rechargera toute seule à la fin.</p>';
        $('infosCorps').innerHTML = '<ul class="ident-liste">' + lignes + '</ul>' + fin;
      }
      var visible = function () { return !$('infosVue').hidden && $('infosTitre').textContent === '🔄 Identification : ' + nom; };
      async function boucle() {
        // fenêtre fermée : on continue d'interroger (sans rien dessiner) pour recharger la fiche à la fin
        var r = await api('/api/identifier/etat?series=' + encodeURIComponent(serie));
        if (r.error) { if (visible()) $('infosCorps').innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
        if (visible()) dessiner(r);
        if (r.fini) {
          loadList();
          if (current && current.id === serie) await openSeries(serie, false);   // la page de la série affiche les nouvelles infos
          return;
        }
        setTimeout(boucle, 1500);
      }
      $('infosCorps').innerHTML = '<div class="dem-sous">Démarrage…</div>';
      boucle();
    }

    $('sRenommer').addEventListener('click', async function () {
      var nom = await MouPrompt('Nouveau nom de la série :', current.title);
      if (!nom || nom.trim() === current.title) return;
      var r = await post('/api/renommer', {series: current.id, nom: nom.trim()});
      if (!r.ok && r.existe) {
        var choix = await choixFusion(r, current.title, nom.trim());
        if (!choix) return;
        r = await post('/api/renommer', {series: current.id, nom: nom.trim(), fusionner: choix});
      }
      if (!r.ok) { note('sMsg', r.error); return; }
      history.replaceState({s: r.id}, '', '#' + encodeURIComponent(r.id));
      await openSeries(r.id, false);
      note('sMsg', r.message || 'Série renommée.', 'ok');
    });
    // Fusion avec une série déjà là : ajouter seulement les tomes manquants, tout remplacer, ou ne rien faire
    function choixFusion(r, source, cible) {
      return new Promise(function (fin) {
        var o = document.createElement('div'); o.className = 'choix-fond';
        o.innerHTML = '<div class="choix-boite" role="dialog"><h3>' + esc(r.error) + '</h3>' +
          '<p>« ' + esc(source) + ' » : ' + r.tomes_source + ' tome(s) · « ' + esc(cible) + ' » : ' + r.tomes_cible + ' tome(s)<br>' +
          r.communs + ' tome(s) en commun · ' + r.manquants + ' tome(s) que « ' + esc(cible) + ' » n\'a pas.</p>' +
          (r.communs ? '<p class="dem-sous">⚠️ Si ce sont deux éditions différentes (Perfect, Deluxe…), leurs tomes ne contiennent pas les mêmes chapitres : mieux vaut garder deux séries.</p>' : '') +
          (r.partage ? '<p class="dem-sous">⚠️ Fichiers encore partagés par qBittorrent : la fusion sera refusée tant que le torrent n\'est pas retiré.</p>' : '') +
          '<button type="button" class="mou-btn" data-choix="manquants">➕ Ajouter seulement les tomes manquants</button>' +
          '<button type="button" class="mou-btn" data-choix="remplacer">♻️ Remplacer les tomes en double (mêmes numéros seulement)</button>' +
          '<button type="button" class="mou-btn" data-choix="serie">🔁 Remplacer toute la série (« ' + esc(cible) + ' » entière à la corbeille)</button>' +
          '<button type="button" class="mou-btn ghost" data-choix="">✋ Ne rien faire</button></div>';
        o.addEventListener('click', function (e) {
          var b = e.target.closest('[data-choix]');
          if (!b && e.target !== o) return;
          o.remove(); fin(b ? b.dataset.choix : '');
        });
        document.body.appendChild(o);
      });
    }
    $('sPitchTexte').addEventListener('click', function () { $('sPitch').classList.toggle('ouvert'); });
    // Modifier le résumé : ton texte remplace celui d'Internet (et n'est jamais écrasé par une mise à jour)
    function editionResume(ouvrir) {
      $('sPitchEdit').hidden = !ouvrir; $('sPitchTexte').hidden = ouvrir; $('sPitchModif').hidden = ouvrir;
      if (ouvrir) { $('sPitchZone').value = $('sPitchTexte').classList.contains('vide') ? '' : $('sPitchTexte').textContent; $('sPitchZone').focus(); }
    }
    async function enregistrerResume(texte) {
      var r = await post('/api/resume', {series: current.id, texte: texte});
      if (!r.ok) { note('sMsg', r.error); return; }
      await openSeries(current.id, false);
      note('sMsg', r.message, 'ok');
    }
    $('sPitchModif').addEventListener('click', function () { editionResume(true); });
    $('serPrec').addEventListener('click', function () { var v = voisinsSeries(); if (v.prec) openSeries(v.prec.id); });
    $('affFermer').addEventListener('click', function () { $('affVue').hidden = true; });
    $('affVue').addEventListener('click', function (e) { if (e.target === $('affVue')) $('affVue').hidden = true; });
    $('affNav').addEventListener('change', function () { setPref('mfNavStyle', $('affNav').value); if (current) majNavSeries(); });
    $('affAuto').addEventListener('change', function () { setPref('mfAutoGenerique', $('affAuto').value); if (window._majBoutonAuto) window._majBoutonAuto(); if ($('affAuto').value !== '1') arreterGenerique(); });
    $('serSuiv').addEventListener('click', function () { var v = voisinsSeries(); if (v.suiv) openSeries(v.suiv.id); });
    $('sInfos').addEventListener('click', async function () {
      $('infosTitre').textContent = 'ℹ️ ' + current.title; $('infosCorps').innerHTML = '<div class="dem-sous">Recherche des infos…</div>'; $('infosVue').hidden = false;
      var f = await api('/api/fiche?id=' + encodeURIComponent(current.id));
      var ed = f.edition || {}, st = {RELEASING: 'en cours', FINISHED: 'terminée', HIATUS: 'en pause', CANCELLED: 'arrêtée'}[f.statut] || '';
      var lignes = [
        ['Titre original', [f.titre_original, f.romaji].filter(Boolean).join(' · ')],
        ['Parution', f.debut ? f.debut + (f.fin ? ' → ' + f.fin : ' → ' + (st || '…')) + (f.fin && st ? ' (' + st + ')' : '') : st],
        ['Note', f.note ? String(f.note).replace('.', ',') + ' / 10 (' + f.note_source + ')' : ''], ['Scénario', f.scenario], ['Dessin', f.dessin && f.dessin !== f.scenario ? f.dessin : (f.dessin ? '(même auteur)' : '')],
        ['Genres', f.genres], ['Éditeur japonais', f.editeur_jp], ['Éditeur français', f.editeur_fr], ['Autres éditeurs (MangaUpdates)', f.editeurs_mu], ['Tomes de ton édition', f.volumes_edition ? String(f.volumes_edition) : ''], ['Volumes (MangaUpdates)', f.volumes_mu ? String(f.volumes_mu) : ''], ['Sources consultées', (f.sources || []).join(', ')],
        ['Univers', f.univers ? f.univers + (f.ordre_univers ? ' · tome ' + f.ordre_univers + ' de la lecture' : '') : ''], ['Autres œuvres de l\'univers', (f.membres_univers || []).join(' → ')],
        ['Trouvée sur', f.source_suivi], ['Version', (f.versions || []).join(', ')], ['Source', [ed.source ? ed.source + (ed.devine ? ' (deviné)' : '') : '', ed.resolution].filter(Boolean).join(' · ')]
      ].filter(function (l) { return l[1]; });
      $('infosCorps').innerHTML = (lignes.length ? '<dl>' + lignes.map(function (l) { return '<dt>' + l[0] + '</dt><dd>' + esc(l[1]) + '</dd>'; }).join('') + '</dl>'
        : '<div class="dem-sous">Aucune info trouvée.</div>') + (f.wikipedia ? '<a class="infos-lien" href="https://fr.wikipedia.org/wiki/' + encodeURIComponent(f.wikipedia) + '" target="_blank" rel="noopener">Wikipédia ↗</a>' : '') + (/^https?:\/\//.test(f.lien_source || '') ? '<a class="infos-lien" href="' + esc(f.lien_source) + '" target="_blank" rel="noopener">Site source ↗</a>' : '');
    });
    $('sTitle').addEventListener('click', function () { this.classList.toggle('deplie'); });         // titre complet au toucher
    $('infosFermer').addEventListener('click', function () { $('infosVue').hidden = true; });
    // ⓘ d'un tome : titre, sortie en France, couverture, résumé, chapitres (Wikipédia)
    $('chapters').addEventListener('click', async function (e) {
      var b = e.target.closest('[data-tinfo]'); if (!b) return;
      e.stopPropagation(); e.preventDefault();
      afficherTome(b.dataset.tinfo, true);
    }, true);
    var suiviSommaire = null;
    function nomTome(n) {                    // un hors-série a un numéro à lui (1000 et plus) : on montre son titre
      var h = Number(n) >= 1000 && (current.chapters || []).find(function (c) { return String(c.hs) === String(Number(n)); });
      return h ? 'Hors-série : ' + h.title : 'Tome ' + String(n).padStart(2, '0');
    }
    function blocTraitementsTome(n) {                       // « Ce qui a été fait sur ce tome » : une ligne par étape d'image (administrateur seulement)
      var r = current && etatSerie[current.id];
      if (!r || document.body.classList.contains('lecteur')) return '';
      var t = r.tomes.filter(function (x) { return x.tome === Number(n); })[0];
      if (!t) return '';
      return '<div class="dem-titre">🛠 Ce qui a été fait sur ce tome</div><div class="trt-bloc">' + Object.keys(ICONES_IMAGES).map(function (k) {
        var c = t.cases[k] || {etat: 'manque'}, e = r.etapes.filter(function (x) { return x.cle === k; })[0];
        return '<div class="trt-l e-' + c.etat + '">' + symboleCase(c) + ' ' + e.icone + ' ' + esc(e.nom) + ' <small>' + esc(texteCase(c)) + '</small></div>';
      }).join('') + '</div>';
    }
    async function afficherTome(n, premier) {
      clearTimeout(suiviSommaire);
      if (premier) { $('infosTitre').textContent = 'ℹ️ ' + nomTome(n); $('infosCorps').innerHTML = '<div class="dem-sous">…</div>'; $('infosVue').hidden = false; }
      if ($('infosVue').hidden) return;
      var d = await api('/api/tome?id=' + encodeURIComponent(current.id) + '&tome=' + n);
      if ($('infosVue').hidden || $('infosTitre').textContent !== 'ℹ️ ' + nomTome(n)) return;
      var som = d.sommaire || {};
      var cov = '/api/tome/couverture?id=' + encodeURIComponent(current.id) + '&tome=' + n;
      var prov = d.provenance || {};
      var provOrigine = String(prov.origine || '').replace(/[.\s]+$/, '');
      var equipeDejaLa = prov.equipe && provOrigine.toLowerCase().indexOf(String(prov.equipe).toLowerCase()) >= 0;   // le nom du torrent contient déjà l'équipe : pas de doublon
      var provTexte = (prov.equipe && !equipeDejaLa ? 'Équipe : ' + prov.equipe + ' · ' : '') + provOrigine + (prov.manuel ? ' (saisi à la main)' : '');
      var champs = [['Titre', d.titre], ['Infos', d.infos_hs], ['Sortie en France', d.sortie], ['ISBN', d.isbn ? d.isbn + (d.isbn_source ? ' (' + d.isbn_source + ')' : '') : ''], ['Autres ISBN connus', (d.isbn_autres || []).join(', ')], ['Provenance', provTexte.trim() ? provTexte : ''], ['Source du tome', d.source_tome || '']].filter(function (x) { return x[1]; });
      var chap = d.chapitres || [], pagesCh = d.chapitres_pages || [];
      var lien = function (c, i) {                    // chapitre lu dans le sommaire d'un tome complet : ouvert à sa page
        if (d.fichier && pagesCh[i] != null) return '<a href="/lire?s=' + encodeURIComponent(current.id) + '&c=' + encodeURIComponent(d.fichier) + '&p=' + pagesCh[i] + '">' + esc(sansDoublon(c)) + '</a>';
        return lienChapitre(c, n);
      };
      $('infosCorps').innerHTML = '<div class="tome-fiche"><img class="tome-couv" src="' + cov + '" alt="" data-grand="' + cov + '&grand=1">' +
        '<div class="tome-champs">' + (champs.length ? champs.map(function (x) { return '<div class="champ"><small>' + x[0] + '</small><div>' + esc(x[1]) + '</div></div>'; }).join('')
          : (chap.length ? '' : '<div class="dem-sous">Pas d\'infos sur ce tome.</div>')) + '</div></div>' +
        blocTraitementsTome(n) +
        (d.resume ? '<div class="dem-titre">Résumé' + (d.resume_source ? ' <small>(' + esc(d.resume_source) + ')</small>' : '') + '</div><p class="tome-resume" id="tomeResumeTexte">' + esc(d.resume) + '</p>' : '') +
        '<div class="ident-actions admin-seul"><button type="button" class="mou-btn ghost" id="tomeResumeModif" data-tome="' + n + '">✏️ ' + (d.resume ? 'Modifier' : 'Écrire') + ' le résumé du tome</button></div>' +
        '<div id="tomeResumeEdit" hidden><textarea id="tomeResumeZone" class="mou-field" rows="8" style="width:100%" maxlength="5000"></textarea>' +
        '<div class="ident-actions"><button type="button" class="mou-btn" id="tomeResumeSave" data-tome="' + n + '">💾 Enregistrer</button>' +
        '<button type="button" class="mou-btn ghost" id="tomeResumeAuto" data-tome="' + n + '"' + (d.resume_manuel ? '' : ' hidden') + '>↩️ Remettre le résumé automatique</button>' +
        '<button type="button" class="mou-btn ghost" id="tomeResumeCancel">Annuler</button></div></div>' +
        (som.en_cours ? '<div class="dem-sous">🔍 ' + (som.attente ? 'En attente d\'une place : d\'autres lectures de fond sont en cours, la tienne démarre dès qu\'une se termine.'
            : 'Lecture du sommaire en cours — ' + (som.pages || 0) + ' page(s) différente(s) lue(s) depuis ' + (som.secondes || 0) + ' s. ' +
              ((som.secondes || 0) > 240 ? 'C\'est long mais ça avance tant que ce nombre monte.' : 'Compte une à cinq minutes ; ça avance tant que ce nombre monte.')) + '</div>'
          : (som.message && !chap.length ? '<div class="dem-sous">' + esc(som.message) + '</div>' : '')) +
        (som.fond ? '<div class="dem-sous">⚙️ ' + esc(som.fond) + '</div>' : '') +
        (som.manquants && som.manquants.length ? '<div class="tome-statut verif">⚠️ Il manque dans la liste le' + (som.manquants.length > 1 ? 's chapitres ' : ' chapitre ') +
          esc(som.manquants.join(', ')) + ' : le sommaire du tome les compte-t-il ? Corrige la liste (✏️) ou relis le sommaire.</div>' : '') +
        (som.lu ? '<div class="tome-statut ' + (som.valide_le || (som.fichier && !som.saisie) ? 'ok' : 'verif') + '">' +
          (som.valide_le ? '✅ Validé le ' + esc(som.valide_le) + ' : l\'appli n\'y touche plus' :
           som.fichier && !som.saisie ? '✅ Chapitres écrits dans le fichier' :
           (som.saisie ? '✏️ Enregistré, pas encore validé : tu peux revenir le compléter. Quand la liste et les pages sont complètes, valide le tome.'
             : '⚠️ Lu automatiquement : titres fiables, pages approximatives. À vérifier, puis valider.') +
           '<div class="ident-actions admin-seul"><button type="button" class="mou-btn" data-valider="' + n + '">✅ Valider le tome</button></div>') + '</div>' : '') +
        (chap.length ? '<div class="dem-titre">Chapitres' + (d.chapitres_langue === 'en' ? ' <small>(titres en anglais)</small>' : '') +
          (d.chapitres_source ? ' <small>(' + esc(d.chapitres_source) + ')</small>' : '') + '</div><ol class="tchap">' + chap.map(function (c, i) { return '<li>' + lien(c, i) + '</li>'; }).join('') + '</ol>' : '') +
        (true ? '<div class="ident-actions admin-seul">' +
          (d.fichier && pagesCh.some(function (p) { return p != null; }) ? '<a class="mou-btn" href="/lire?s=' + encodeURIComponent(current.id) + '&c=' + encodeURIComponent(d.fichier) +
            '&verif=1" title="Le lecteur s\'ouvre sur chaque chapitre : ✅ bonne page, ou 📍 le chapitre commence ici. Tout est enregistré au fur et à mesure.">🎯 Vérifier les pages au lecteur</a>' : '') +
          '<button type="button" class="mou-btn ghost" id="chapEditer">✏️ ' + (chap.length ? 'Corriger les chapitres' : 'Saisir les chapitres à la main') + '</button>' +
          '</div>' +
          '<div id="chapEdition" hidden><textarea id="chapTexte" class="mou-field" rows="' + Math.max(5, Math.min(14, chap.length + 2)) + '" spellcheck="false" style="width:100%"' + (chap.length ? '' : ' placeholder="1. Titre du chapitre\n2. Titre du chapitre @64"') + '></textarea>' +
          '<div class="dem-sous">Une ligne par chapitre, avec son numéro : « 2. La valeur de la vie ». Après <b>@</b> : la page du lecteur où le chapitre commence (« 2. La valeur de la vie @64 »). Un @ resté vide ou absent : la page déjà connue est gardée.<br>💾 Enregistrer garde ta saisie sans la valider : tu peux revenir la compléter. Un tome validé qu\'on modifie redevient « pas encore validé ».</div>' +
          '<div class="ident-actions"><label>Décaler toutes les pages de <input type="number" id="chapDecalage" value="0" style="width:4.5em"></label>' +
          '<button type="button" class="mou-btn ghost" id="chapDecaler">↔ Appliquer</button></div>' +
          '<div class="ident-actions"><button type="button" class="mou-btn" id="chapEnregistrer" data-tome="' + n + '">💾 Enregistrer</button>' +
          '<button type="button" class="mou-btn ghost" id="chapAnnuler">Annuler</button></div></div>' : '') +
        (d.hors_serie ? '<div class="ident-actions admin-seul"><button type="button" class="mou-btn ghost" data-hs-ident="' + n + '">🔎 Identifier ce hors-série</button></div>' : '') +
        boutonGarder(n) +
        '<div class="ident-actions"><button type="button" class="mou-btn ghost" data-prov="' + n + '">✏️ Noter la provenance (équipe, origine)</button>' +
        '<button type="button" class="mou-btn ghost admin-seul" data-src-tome="' + n + '">🏷 Source du tome</button>' +
        '<button type="button" class="mou-btn ghost admin-seul" data-isbn="' + n + '">📚 Noter les ISBN de la série</button>' +
        (som.possible && !som.en_cours ? '<button type="button" class="mou-btn ghost admin-seul" data-sommaire="' + n + '"' + (som.manuel || som.valide_le || som.saisie ? ' data-manuel="1"' : '') + '>🔍 ' + (som.lu ? 'Relire' : 'Lire') + ' le sommaire du tome</button>' : '') + '</div>' +
        (d.ecriture_possible ? '<div class="ident-actions admin-seul"><button type="button" class="mou-btn ghost" id="chapEcrire" data-tome="' + n + '" title="Résumé, chapitres, provenance… suivent le fichier quand tu le partages">📝 Écrire les infos dans le fichier</button></div>' : '') +
        '<div id="chapEcrireMsg" class="dem-sous"></div>' ;
      var zone = $('chapTexte');
      if (zone) zone.value = chap.map(function (c, i) { return sansDoublon(c) + (d.fichier && pagesCh[i] != null ? ' @' + (pagesCh[i] + 1) : ' @'); }).join('\n');
      var im = $('infosCorps').querySelector('.tome-couv');
      if (im) im.addEventListener('error', function () { im.style.display = 'none'; });
      if (som.en_cours || som.fond) suiviSommaire = setTimeout(function () { afficherTome(n, false); }, som.en_cours ? 4000 : 10000);
    }
    $('infosCorps').addEventListener('click', async function (e) {         // 📚 ISBN collés (Tome 01 : 978…, Tome 02 : 978…)
      var bi = e.target.closest('[data-isbn]'); if (!bi) return;
      var t = await MouPrompt('Colle les ISBN de la série (ex. « Tome 01 : 9782756058061 Tome 02 : 9782756058078 … »)', '');
      if (!t) return;
      var r = await post('/api/serie/isbn', {series: current.id, texte: t});
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      window.MouToast('✅ ' + r.message, 'ok');
      afficherTome(bi.dataset.isbn, false);
    });
    $('infosCorps').addEventListener('click', async function (e) {         // ✏️ résumé du tome écrit à la main
      var m = e.target.closest('#tomeResumeModif');
      if (m) {
        var t = $('tomeResumeTexte'); $('tomeResumeZone').value = t ? t.textContent : '';
        $('tomeResumeEdit').hidden = false; m.hidden = true; $('tomeResumeZone').focus(); return;
      }
      if (e.target.closest('#tomeResumeCancel')) { $('tomeResumeEdit').hidden = true; $('tomeResumeModif').hidden = false; return; }
      var sv = e.target.closest('#tomeResumeSave, #tomeResumeAuto'); if (!sv) return;
      var texte = sv.id === 'tomeResumeAuto' ? '' : $('tomeResumeZone').value;
      sv.disabled = true;
      var r = await post('/api/tome/resume', {series: current.id, tome: sv.dataset.tome, texte: texte});
      if (!r.ok) { sv.disabled = false; MouAlert(r.error || 'Impossible'); return; }
      window.MouToast('✅ ' + r.message, 'ok');
      afficherTome(sv.dataset.tome, false);
    });
    $('infosCorps').addEventListener('click', async function (e) {         // 🔍 relire le sommaire imprimé du tome (OCR)
      var b = e.target.closest('[data-sommaire]'); if (!b) return;
      if (b.dataset.manuel && !await MouConfirm('Tu as saisi ou validé ces chapitres à la main. Relire le sommaire peut les remplacer par la lecture automatique. Continuer ?')) return;
      b.disabled = true;
      var r = await post('/api/tome/sommaire', {series: current.id, tome: b.dataset.sommaire, force: !!b.dataset.manuel});
      if (!r.ok) { b.disabled = false; MouAlert(r.error || 'Impossible'); return; }
      afficherTome(b.dataset.sommaire, false);
    });
    $('infosCorps').addEventListener('click', async function (e) {         // ✅ chapitres lus automatiquement : vérifiés, validés
      var v = e.target.closest('[data-valider]'); if (!v) return;
      v.disabled = true;
      var r = await post('/api/tome/valider', {series: current.id, tome: v.dataset.valider});
      if (!r.ok) { v.disabled = false; MouAlert(r.error || 'Impossible'); return; }
      window.MouToast('✅ ' + r.message, 'ok');
      if (r.ranger_possible && await MouConfirm('Chapitres validés. Ranger ce tome par chapitre et écrire ses infos dans le fichier ? Les pages sont renommées (le tome se déroule en chapitres, comme Buyuden), rien n\'est perdu. Le fichier est réécrit : l\'ancien va à la corbeille — ' + corb() + '.')) {
        var rg = await post('/api/tome/chapitres/ecrire', {series: current.id, tome: v.dataset.valider});
        if (!rg.ok) MouAlert(rg.error || 'Impossible');
        else (async function suivre() {
          var st = await api('/api/tome/chapitres/ecrire?series=' + encodeURIComponent(current.id) + '&tome=' + v.dataset.valider);
          if (st && st.en_cours) { setTimeout(suivre, 2000); return; }
          if (st && st.message) window.MouToast((st.ok ? '📑 ' : '⚠️ ') + st.message, st.ok ? 'ok' : 'err');
          afficherTome(v.dataset.valider, false);
        })();
        return;
      }
      afficherTome(v.dataset.valider, false);
    });
    $('infosCorps').addEventListener('click', async function (e) {         // ✏️ corriger la liste des chapitres à la main
      if (e.target.closest('#chapEditer')) { $('chapEdition').hidden = false; $('chapEditer').hidden = true; $('chapTexte').focus(); return; }
      var w = e.target.closest('#chapEcrire');
      if (w) {                                                              // 📝 chapitres écrits dans le .cbz (partage de la série)
        if (!await MouConfirm('Écrire les infos du tome (résumé, chapitres, provenance…) dans son fichier ? Si ses chapitres sont validés, les pages sont aussi rangées par chapitre (le tome se déroule en chapitres). Le fichier est réécrit (l\'ancien va à la corbeille — ' + corb() + ').')) return;
        w.disabled = true;
        var rr = await post('/api/tome/chapitres/ecrire', {series: current.id, tome: w.dataset.tome});
        if (!rr.ok) { w.disabled = false; MouAlert(rr.error || 'Impossible'); return; }
        var msg = $('chapEcrireMsg'); if (msg) msg.textContent = '📝 ' + rr.message + ' (ça continue même si tu fermes la fenêtre)';
        (async function suivre() {
          var st = await api('/api/tome/chapitres/ecrire?series=' + encodeURIComponent(current.id) + '&tome=' + w.dataset.tome);
          if (st && st.en_cours) { setTimeout(suivre, 3000); return; }
          if (st && st.message) { window.MouToast((st.ok ? '📝 ' : '⚠️ ') + st.message, st.ok ? 'ok' : 'err'); var m2 = $('chapEcrireMsg'); if (m2) m2.textContent = st.message; }
          if (st && st.ok && !$('infosVue').hidden) afficherTome(w.dataset.tome, false);
        })();
        return;
      }
      if (e.target.closest('#chapAnnuler')) { $('chapEdition').hidden = true; $('chapEditer').hidden = false; return; }
      if (e.target.closest('#chapDecaler')) {                               // même décalage pour tous les « @page »
        var dec = parseInt($('chapDecalage').value, 10) || 0;
        $('chapTexte').value = $('chapTexte').value.split('\n').map(function (l) {
          return l.replace(/@\s*(\d+)\s*$/, function (_, v) { return '@' + Math.max(1, parseInt(v, 10) + dec); });
        }).join('\n');
        return;
      }
      var b = e.target.closest('#chapEnregistrer'); if (!b) return;
      b.disabled = true;
      var r = await post('/api/tome/chapitres', {series: current.id, tome: b.dataset.tome, texte: $('chapTexte').value});
      b.disabled = false;
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      window.MouToast('✏️ ' + r.message, 'ok');
      afficherTome(b.dataset.tome, false);
    });
    $('infosVue').addEventListener('click', function (e) { if (e.target === $('infosVue')) $('infosVue').hidden = true; });
    $('infosCorps').addEventListener('click', async function (e) {         // source d'un tome (Scantrad, Scan, Digital…)
      var st = e.target.closest('[data-src-tome]');
      if (!st) return;
      var v = await choisirSource('Source du ' + nomTome(st.dataset.srcTome).toLowerCase(), {tomes: false, effacer: '↺ Effacer la source de ce tome'});
      if (v === null) return;
      var rs = await post('/api/tome/source', {series: current.id, tomes: st.dataset.srcTome, source: v});
      note('sMsg', rs.message || rs.error, rs.ok ? 'ok' : 'err');
      if (rs.ok) await openSeries(current.id, false);
    });
    $('infosCorps').addEventListener('click', async function (e) {         // provenance d'un tome : équipe et origine notées à la main
      var pv = e.target.closest('[data-prov]'); if (!pv) return;
      var equipe = await MouPrompt('Équipe de scan de ce tome (ex. PapriKa+). Tu peux aussi coller le nom complet du torrent : l\'équipe en sera tirée.', '');
      if (equipe === null) return;
      var origine = await MouPrompt('Origine (torrent, Japscan, achat…) — facultatif :', '') || '';
      var r = await post('/api/tome/provenance', {series: current.id, tome: pv.dataset.prov, equipe: equipe.trim(), origine: origine.trim()});
      note('listMsg', r.message || r.error, r.ok ? 'ok' : 'err');
      if (r.ok) $('infosVue').hidden = true;
    });
    $('infosCorps').addEventListener('click', function (e) {              // 🔎 identifier un hors-série (depuis sa fiche ⓘ)
      var b = e.target.closest('[data-hs-ident]'); if (!b) return;
      var h = (current.chapters || []).find(function (c) { return String(c.hs) === b.dataset.hsIdent; });
      if (h) ouvrirHorsSerie(h.key, h.title);
    });
    $('infosCorps').addEventListener('click', function (e) {              // toucher la couverture du tome = grand format
      var im = e.target.closest('.tome-couv'); if (!im) return;
      var o = document.createElement('div'); o.className = 'couv-grand';
      o.innerHTML = '<img src="' + im.dataset.grand + '" alt="">';
      o.addEventListener('click', function () { o.remove(); });
      document.body.appendChild(o);
    });
    $('sSurveiller').addEventListener('click', async function () {
      fermerMenus();
      var r = await post('/api/suivies', {action: 'surveiller', nom: current.id, actif: !(current.suivi && current.suivi.surveiller)});
      note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err'); if (r.ok) await openSeries(current.id, false);
    });
    $('sAuto').addEventListener('change', async function () {
      var actif = $('sAuto').checked;
      if (actif && !await MouConfirm('🤖 Les tomes manquants de « ' + current.id + ' » partiront tout seuls dès qu\'un torrent qui respecte tes préférences est trouvé (un seul par tome, le mieux noté, au plus 40 torrents par jour pour toute la bibliothèque). Activer ?')) { $('sAuto').checked = false; return; }
      var r = await post('/api/suivies', {action: 'auto', nom: current.id, actif: actif});
      note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err'); if (r.ok) await openSeries(current.id, false); else $('sAuto').checked = !actif;
    });
    $('sAutoRemp').addEventListener('change', async function () {
      var actif = $('sAutoRemp').checked;
      if (actif && !await MouConfirm('🤖 Les tomes en scan de « ' + current.id + ' » seront remplacés tout seuls par une version officielle quand la règle de la série la juge meilleure. L\'ancien tome va à la corbeille. Seulement si une règle nomme cette série. Activer ?')) { $('sAutoRemp').checked = false; return; }
      var r = await post('/api/suivies', {action: 'auto_remplacer', nom: current.id, actif: actif});
      note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err'); if (r.ok) await openSeries(current.id, false); else $('sAutoRemp').checked = !actif;
    });
    $('sVerifier').addEventListener('click', async function () {
      $('sVerifier').disabled = true; note('sMsg', 'Recherche dans Prowlarr… (jusqu\'à une minute)', 'warn');
      var r = await post('/api/suivies', {action: 'verifier', nom: current.id});
      $('sVerifier').disabled = false; note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err'); if (r.ok) await openSeries(current.id, false);
    });
    $('sPropsListe').addEventListener('click', async function (e) {
      var dl = e.target.closest('[data-dl]');
      if (dl && current) {                                  // ⬇️ : le téléchargement part tout de suite, sans changer de page
        dl.disabled = true; dl.textContent = '⏳';
        note('sMsg', 'Envoi à qBittorrent… (jusqu\'à une minute)', 'warn');
        var rd = await post('/api/suivies', {action: 'telecharger', nom: current.id, id: dl.dataset.dl});
        note('sMsg', rd.message || rd.error, rd.ok ? 'ok' : 'err');
        if (rd.ok) await openSeries(current.id, false); else { dl.disabled = false; dl.textContent = '⬇️'; }
        return;
      }
      var l = e.target.closest('[data-lire]');
      if (l && window.MouPageTracker && current) {
        var p = ((current.suivi && current.suivi.propositions) || []).filter(function (x) { return x.id === l.dataset.lire; })[0];
        if (!p) return;
        MouPageTracker.ouvrir(l.closest('.prop'), {serie: current.id, proposition: p.id, page: p.page, titre: p.titre}, function (r) {
          p.lu = Object.assign({}, p.lu, MouPageTracker.depuisPage(r.page));         // la ligne de la proposition dit ce qui vient d'être lu
          var rang = l.closest('.prop'), ligne = rang.querySelector('.prop-lu');
          if (!ligne) {
            ligne = document.createElement('small'); ligne.className = 'prop-lu';
            rang.querySelector('.pt-liens').insertAdjacentElement('beforebegin', ligne);
          }
          ligne.innerHTML = MouPageTracker.ligne(p.lu);
          if ((r.applique || []).indexOf('synopsis') >= 0 && !current.resume && r.page.infos.synopsis) {   // le synopsis qui manquait vient d'être ajouté
            current.resume = r.page.infos.synopsis;
            $('sPitchTexte').textContent = current.resume; $('sPitchTexte').classList.remove('vide');
            $('sPitchSource').hidden = false; $('sPitchSource').textContent = 'Source : présentation du torrent sur ' + r.page.tracker;
          }
        });
        return;
      }
      var b = e.target.closest('[data-ignorer]'); if (!b) return;
      var r = await post('/api/suivies', {action: 'ignorer', nom: current.id, id: b.dataset.ignorer});
      if (r.ok) await openSeries(current.id, false);
    });
    // 📝 Réécrire les infos de chaque tome complet dans son fichier (résumé, provenance, sommaire, chapitres lus)
    async function suivreInfosTous(serie) {
      var st = await api('/api/tomes/infos-ecrire?series=' + encodeURIComponent(serie));
      if (st && st.en_cours) { setTimeout(function () { suivreInfosTous(serie); }, 3000); return; }
      if (st && st.message) window.MouToast('📝 ' + st.message, /Erreurs|Échec/.test(st.message) ? 'err' : 'ok');
    }
    // 🔄 Convertir les .cbr en .cbz (mêmes pages, vérifiées) pour pouvoir y écrire les infos
    async function suivreConversion(serie) {
      var st = await api('/api/serie/convertir?series=' + encodeURIComponent(serie));
      if (st && st.en_cours) { setTimeout(function () { suivreConversion(serie); }, 3000); return; }
      if (st && st.message) window.MouToast('🔄 ' + st.message, /Erreurs|Échec/.test(st.message) ? 'err' : 'ok');
      if (current && current.id === serie) await openSeries(serie, false);
    }
    // 🔍 Lire les ISBN de tous les tomes de la série (OCR sur les dernières puis les premières pages)
    async function suivreIsbn(serie) {
      var st = await api('/api/serie/isbn/lire?series=' + encodeURIComponent(serie));
      if (st && st.en_cours) { setTimeout(function () { suivreIsbn(serie); }, 4000); return; }
      if (st && st.message) window.MouToast('🔍 ' + st.message, /Échec|Introuvables/.test(st.message) ? 'warn' : 'ok');
      if (current && current.id === serie) await openSeries(serie, false);
    }
    // ✏️ Provenance de tous les tomes d'un coup : nom du torrent (l'équipe en est tirée) ou équipe seule
    $('sProvenance').addEventListener('click', async function () {
      fermerMenus();
      var t = await MouPrompt('Nom du torrent (ex. « Video Girl - Ai (01-15) (Katsura) (2008) [Digital-1482] (PapriKa+) [CBZ] ») ou équipe seule (ex. PapriKa+).\n\n' +
        'L\'équipe est tirée du nom ; le nom complet est gardé comme origine. S\'applique à TOUS les tomes de « ' + current.title + ' ».', '');
      if (t === null || !t.trim()) return;
      var r = await post('/api/serie/provenance', {series: current.id, texte: t.trim()});
      if (r.ok) await openSeries(current.id, false);          // recharge d'abord : le message reste affiché
      note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err');
    });
    async function envoyerNfo(texte) {
      var r = await post('/api/serie/nfo', {series: current.id, texte: texte});
      if (!r.ok) { MouAlert(r.error || 'Impossible'); return; }
      window.MouToast('✅ ' + r.message, 'ok');
      await openSeries(current.id, false);
    }
    $('sNfoImport').addEventListener('click', function () {              // 📄 NFO reçu à part : le fichier .nfo ou .txt est choisi ici
      fermerMenus();
      $('sNfoFichier').value = '';
      $('sNfoFichier').click();
    });
    $('sNfoFichier').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      var lecteur = new FileReader();
      lecteur.onload = function () { envoyerNfo(String(lecteur.result || '')); };
      lecteur.readAsText(f);
    });
    $('sIsbnLire').addEventListener('click', async function () {
      fermerMenus();
      var etat = await api('/api/serie/isbn/lire?series=' + encodeURIComponent(current.id));
      if (etat && etat.disponible === false) { note('sMsg', 'Le lecteur de texte (tesseract) est absent du serveur.', 'err'); return; }
      if (etat && etat.en_cours) { note('sMsg', 'Une lecture des ISBN est déjà en cours pour cette série.'); suivreIsbn(current.id); return; }
      if (!etat || !etat.total) { note('sMsg', 'Tous les tomes de cette série ont déjà leur ISBN.', 'ok'); return; }
      if (!await MouConfirm('Lire par OCR l\'ISBN de ' + etat.total + ' tome(s) de « ' + current.title + ' » ?\n\n' +
          'Les dernières pages (achevé d\'imprimer, 4e de couverture) puis les premières sont lues, tome après tome. ' +
          'Seul un ISBN à somme de contrôle valide est gardé. Aucun fichier n\'est modifié.\n\nLe travail continue même si tu fermes la page.')) return;
      var r = await post('/api/serie/isbn/lire', {series: current.id});
      if (!r.ok) { note('sMsg', r.error, 'err'); return; }
      note('sMsg', '🔍 Lecture des ISBN de ' + etat.total + ' tome(s) en cours…', 'ok');
      suivreIsbn(current.id);
    });
    $('sConvertir').addEventListener('click', async function () {
      fermerMenus();
      var etat = await api('/api/serie/convertir?series=' + encodeURIComponent(current.id));
      if (!etat || !etat.total) {
        note('sMsg', 'Aucun .cbr à convertir pour cette série.' + ((etat && etat.exclus && etat.exclus.length) ? ' Non convertibles : ' + etat.exclus.map(function (x) { return x.fichier + ' (' + x.raison + ')'; }).join(', ') + '.' : ''), 'err');
        return;
      }
      if (etat.en_cours) { note('sMsg', 'Une conversion est déjà en cours pour cette série.'); suivreConversion(current.id); return; }
      var exclus = (etat.exclus || []).map(function (x) { return x.fichier + ' (' + x.raison + ')'; });
      var question = 'Convertir ' + etat.total + ' fichier(s) .cbr de « ' + current.title + ' » en .cbz ?\n\n' +
        'Les pages sont recopiées telles quelles, puis comparées une à une avant tout remplacement. Ta progression de lecture est gardée.\n' +
        'L\'ancien fichier part à la corbeille (' + corb() + '). Un fichier partagé par qBittorrent est copié à part : le torrent n\'est pas touché.' +
        (exclus.length ? '\n\nNon convertis : ' + exclus.join(', ') + '.' : '') + '\n\nLe travail continue même si tu fermes la page.';
      if (!await MouConfirm(question)) return;
      var r = await post('/api/serie/convertir', {series: current.id});
      if (!r.ok) { note('sMsg', r.error, 'err'); return; }
      note('sMsg', '🔄 Conversion de ' + etat.total + ' fichier(s) en cours…', 'ok');
      suivreConversion(current.id);
    });
    $('sInfosTous').addEventListener('click', async function () {
      fermerMenus();
      var etat = await api('/api/tomes/infos-ecrire?series=' + encodeURIComponent(current.id));
      if (!etat || !etat.total) { note('sMsg', 'Aucun tome complet en .cbz à réécrire pour cette série.', 'err'); return; }
      if (etat.en_cours) { note('sMsg', 'Une réécriture est déjà en cours pour cette série.'); suivreInfosTous(current.id); return; }
      var exclus = (etat.exclus || []).map(function (x) { return 'tome ' + x.tome + ' (' + x.raison + ')'; });
      var question = 'Réécrire DANS LE FICHIER de ' + etat.total + ' tome(s) de « ' + current.title + ' » ?\n\n' +
        'Pour chaque tome : le résumé, la date de sortie, la provenance, l\'état du sommaire et les chapitres lus sont écrits dans le fichier du tome.\n' +
        'Chaque fichier est réécrit ; l\'ancien part à la corbeille (' + corb() + ').\n' +
        'Les fichiers partagés par qBittorrent ne sont pas touchés dans le torrent.' +
        (exclus.length ? '\n\nNon réécrits : ' + exclus.join(', ') + '.' : '') + '\n\nLe travail continue même si tu fermes la page.';
      if (!await MouConfirm(question)) return;
      var r = await post('/api/tomes/infos-ecrire', {series: current.id});
      if (!r.ok) { note('sMsg', r.error, 'err'); return; }
      note('sMsg', '📝 Réécriture de ' + etat.total + ' tome(s) en cours…', 'ok');
      suivreInfosTous(current.id);
    });
    // Boîte de choix d'une source : renvoie le nom, « » (effacer / détection automatique), « __tomes » (choisir des tomes) ou null (annulé)
    function choisirSource(titre, options) {
      return new Promise(function (fin) {
        var o = document.createElement('div'); o.className = 'choix-fond';
        o.innerHTML = '<div class="choix-boite"><h3>' + esc(titre) + '</h3>' + SOURCES.filter(function (x) { return x.nom !== 'Mixte' && x.nom !== '?'; }).map(function (x) {
          return '<button type="button" class="mou-btn ghost src-choix" data-src="' + esc(x.nom) + '"><span class="src-pastille" style="--c:' + x.couleur + '">' + esc(x.nom) + '</span> <small>' + esc(x.quoi) + '</small></button>'; }).join('') +
          (options.tomes ? '<button type="button" class="mou-btn ghost" data-src="__tomes">🔢 Seulement certains tomes… (ex. 1-10)</button>' : '') +
          '<button type="button" class="mou-btn ghost" data-src="">' + esc(options.effacer) + '</button><button type="button" class="mou-btn ghost" data-annuler="1">Annuler</button></div>';
        o.addEventListener('click', function (e) {
          var b = e.target.closest('[data-src],[data-annuler]');
          if (!b && e.target !== o) return;
          o.remove(); fin(b && !b.dataset.annuler ? b.dataset.src : null);
        });
        document.body.appendChild(o);
      });
    }
    window.choisirSource = choisirSource;
    $('sSource').addEventListener('click', async function () {
      fermerMenus();
      var v = await choisirSource('Source de « ' + current.title + ' »', {tomes: true, effacer: '↺ Détection automatique'});
      if (v === null) return;
      if (v === '__tomes') {                                  // la source varie d'un tome à l'autre (ex. 1-10 scantrad, 11-13 officiels)
        var t = await MouPrompt('Quels tomes ? (ex. 1-10 ou 1,3,5 ou « tous »)');
        if (!t) return;
        var v2 = await choisirSource('Source des tomes ' + t, {tomes: false, effacer: '↺ Effacer la source de ces tomes'});
        if (v2 === null) return;
        var rt = await post('/api/tome/source', {series: current.id, tomes: t, source: v2});
        note('sMsg', rt.message || rt.error, rt.ok ? 'ok' : 'err');
        if (rt.ok) await openSeries(current.id, false);
        return;
      }
      var r = await post('/api/edition', {series: current.id, source: v});
      note('sMsg', r.message || r.error, r.ok ? 'ok' : 'err');
      if (r.ok) await openSeries(current.id, false);
    });
    // ✏️ Mon édition : le nom (Deluxe, Ultime, Édition originale…), le nombre de tomes et la page de l'éditeur au même endroit, avec les
    // ISBN que les tomes portent (lus dans le tome ou sur la page du torrent) : ils servent de preuve quand on donne la page de l'éditeur.
    $('sVolumes').addEventListener('click', async function () {
      fermerMenus();
      var serie = current.id, etat;
      try { etat = await (await fetch('/api/edition/mon-edition?series=' + encodeURIComponent(serie))).json(); } catch (e) { etat = null; }
      if (!etat || etat.error) { note('sMsg', (etat && etat.error) || 'Pas de réponse de l\'appli.', 'err'); return; }
      var isbn = (etat.isbn || []).map(function (x) { return '<li>T' + x.tome + ' · ' + esc(x.isbn) + ' <small>(' + esc(x.source) + ')</small></li>'; }).join('');
      var o = document.createElement('div'); o.className = 'choix-fond';
      o.innerHTML = '<div class="choix-boite ed-boite"><h3>✏️ Mon édition · ' + esc(current.title) + '</h3>' +
        '<p>Tout ce qui aide à reconnaître ton édition. Laisse vide ce que tu ne sais pas : l\'appli le cherchera seule.</p>' +
        '<label>Nom de l\'édition<input type="text" id="edNom" maxlength="80" placeholder="ex. Deluxe, Ultime, Édition originale"' + (etat.detecte ? ' title="Repéré : ' + esc(etat.detecte) + '"' : '') + '></label>' +
        '<label>Nombre de tomes<input type="number" id="edVol" inputmode="numeric" min="1" max="999" placeholder="ex. 18 (si tu ne le sais pas, laisse vide)"></label>' +
        '<label>Page de l\'éditeur<input type="url" id="edLien" placeholder="adresse d\'un tome sur glenat.com"></label>' +
        '<p class="ed-note">' + (etat.standard ? 'AniList annonce ' + etat.standard + ' tomes pour l\'édition standard. ' : '') +
          'Seules les pages de tomes de <b>glenat.com</b> sont lues pour l\'instant : ISBN, résumé et nombre de pages de chaque tome de ton édition.</p>' +
        (isbn ? '<details class="ed-isbn" open><summary>ISBN trouvés dans tes tomes</summary><ul>' + isbn + '</ul><p class="ed-note">Avec une page d\'éditeur, ils servent de preuve : s\'ils ne sont pas ceux de la page, l\'appli te le dit.</p></details>'
              : '<p class="ed-note">Aucun ISBN trouvé dans tes tomes (ni imprimé, ni sur la page de leur torrent).</p>') +
        '<div id="edMsg" class="ed-msg"></div>' +
        '<button type="button" class="mou-btn" id="edOk">✅ Enregistrer</button>' +
        '<button type="button" class="mou-btn ghost" id="edEfface">↺ Tout effacer (détection automatique)</button>' +
        '<button type="button" class="mou-btn ghost" id="edAnnule">Annuler</button></div>';
      document.body.appendChild(o);
      o.querySelector('#edNom').value = etat.nom || ''; o.querySelector('#edVol').value = etat.volumes || ''; o.querySelector('#edLien').value = etat.lien || '';
      var msg = function (t, cls) { var m = o.querySelector('#edMsg'); m.className = 'ed-msg ' + (cls || ''); m.textContent = t; };
      var fermer = function () { o.remove(); };
      o.querySelector('#edAnnule').addEventListener('click', fermer);
      o.addEventListener('click', function (e) { if (e.target === o) fermer(); });
      async function envoyer(corps) {
        var boutons = o.querySelectorAll('button'); boutons.forEach(function (b) { b.disabled = true; });
        msg(corps.lien ? '⏳ Lecture de la page de l\'éditeur… (quelques secondes)' : '⏳ Enregistrement…');
        var r;
        try { r = await post('/api/edition/mon-edition', Object.assign({series: serie}, corps)); } catch (e) { r = {ok: false, error: 'Pas de réponse de l\'appli : réessaie.'}; }
        boutons.forEach(function (b) { b.disabled = false; });
        if (r.confirmer) {
          if (await MouConfirm(r.error + '\n\nEnregistrer quand même ?')) return envoyer(Object.assign({confirme: true}, corps));
          msg(r.error, 'err'); return;
        }
        if (!r.ok) { msg(r.error || 'Échec.', 'err'); return; }
        fermer(); await openSeries(serie, false); note('sMsg', r.message, 'ok');
      }
      o.querySelector('#edOk').addEventListener('click', function () {
        envoyer({nom: o.querySelector('#edNom').value.trim(), volumes: o.querySelector('#edVol').value.trim(), lien: o.querySelector('#edLien').value.trim()});
      });
      o.querySelector('#edEfface').addEventListener('click', async function () {
        if (await MouConfirm('Effacer ce que tu as indiqué (nom, nombre de tomes, page de l\'éditeur) ? L\'appli reprendra sa détection automatique.')) envoyer({nom: '', volumes: '', lien: ''});
      });
    });
    $('sEcouter').addEventListener('click', function () {
      if (lecteurGenerique) { arreterGenerique(); return; }
      jouerGenerique();
    });
    $('sPitchAnnuler').addEventListener('click', function () { editionResume(false); });
    $('sPitchOk').addEventListener('click', function () { enregistrerResume($('sPitchZone').value); });
    $('sPitchAuto').addEventListener('click', async function () {
      if (await MouConfirm('Effacer ton synopsis et reprendre celui trouvé sur Internet ?')) enregistrerResume('');
    });
    $('sTomes').addEventListener('click', async function () {
      if (!await MouConfirm('Ranger « ' + current.title + ' » en tomes ?\n\nL\'appli cherche sur Internet (Wikipédia, MangaDex) quels chapitres vont dans quel tome, puis regroupe les chapitres : un fichier par tome, les chapitres pas encore sortis en tome dans « Hors tome ». Ta progression de lecture est gardée ; les anciens fichiers vont dans la corbeille.')) return;
      var r = await post('/api/tomes/ranger', {series: current.id});
      if (!r.ok) { note('sMsg', r.error); return; }
      await openSeries(current.id, false);
    });
    $('sTitres').addEventListener('click', async function () {
      // Aperçu d'abord : le nom appris sur les tomes bien nommés, puis confirmation avant d'écrire
      var prefixe = await MouPrompt('Mot à mettre devant le numéro de CHAQUE chapitre (ex. « Kill » donne « Kill 12 : La nuit… »).\n\nLaisse vide pour que l\'appli reprenne le nom le plus courant de la série.\n\nPour TOUT RETIRER (revenir aux vrais titres), tape un tiret : -', '');
      if (prefixe === null || prefixe === undefined) return;
      prefixe = String(prefixe).trim();
      var retirer = (prefixe === '-' || prefixe === '–');
      if (retirer) prefixe = '';
      var a = await api('/api/titres-chapitres?series=' + encodeURIComponent(current.id) + (prefixe ? '&prefixe=' + encodeURIComponent(prefixe) : '') + (retirer ? '&retirer=1' : ''));
      if (!a.ok) { note('sMsg', a.error); return; }
      if (!a.changements.length) { note('sMsg', a.retrait ? 'Aucun chapitre n\'a de mot devant son numéro : rien à retirer.' : 'Tous les titres de chapitres suivent déjà le modèle « ' + a.modele + ' ».', 'ok'); return; }
      var exemples = a.changements.slice(0, 5).map(function (c) { return 'Tome ' + c.tome + ' : « ' + (c.avant || '(vide)') + ' » → « ' + c.apres + ' »'; }).join('\n');
      if (!await MouConfirm((a.retrait ? 'Retrait des mots devant les numéros.' : a.choisi ? 'Modèle choisi : « ' + a.modele + ' ».' : 'Modèle appris : « ' + a.modele + ' » (d\'après ' + a.nb_appris + ' chapitres bien nommés).') + '\n\n' + a.changements.length + ' titre(s) à écrire, par exemple :\n' + exemples + (a.retrait ? '\n\nSeul le mot devant le numéro disparaît ; les vrais titres sont gardés. Appliquer ?' : a.choisi ? '\n\nLe vrai titre de chaque chapitre est gardé après le numéro. Appliquer ?' : '\n\nLes vrais titres ne sont pas touchés. Appliquer ?'))) return;
      var r = await post('/api/titres-chapitres', {series: current.id, confirmer: true, prefixe: prefixe, retirer: retirer});
      if (!r.ok) { note('sMsg', r.error); return; }
      note('sMsg', r.ecrits + ' titre(s) de chapitres écrit(s).', 'ok');
    });
    $('sOrgaGo').addEventListener('click', async function () {
      var nom = $('sOrgaNom').value.trim(); if (!nom) return;
      $('sOrgaGo').disabled = true; note('sMsg', 'Rangement des fichiers…', 'warn');
      var r = await post('/api/organiser', {series: current.id, nom: nom});
      $('sOrgaGo').disabled = false;
      if (!r.ok) { note('sMsg', r.error); return; }
      tomesOuverts[r.id] = null;
      history.replaceState({s: r.id}, '', '#' + encodeURIComponent(r.id));
      await openSeries(r.id, false);
    });
    // 🛠 Gérer la série : une fenêtre à onglets (État · Identité · Tomes · Images) à la place du long menu « ⋯ ».
    // Les boutons d'action gardent leur identifiant et leur code ; un appui ferme la fenêtre puis lance l'action.
    var etatSerie = {};                                       // série → dernière réponse de /api/series/etat (badges des tomes, ligne de la fiche)
    var gererOnglet = 'etat';
    var ICONES_IMAGES = {doubles: '📖', parasites: '🧹', image: '✨', uniformise: '🎨', allegement: '🗜'};
    var AIDES_ETAPES = {
      doubles: 'Fait : doubles pages coupées ou assemblées par l\'appli (ou cochées à la main).',
      parasites: 'Fait : pages d\'équipe retirées, ou tome vérifié sans page parasite.',
      image: 'Fait : amélioration de l\'image appliquée (✨).',
      uniformise: '✅ mêmes noirs et blancs que la référence (mesuré ou uniformisé) · ⚠️ s\'en écarte · ? pas encore mesuré. Se règle dans ✨ → 🎨 Uniformité.',
      allegement: 'Fait : tome recompressé ou pages réduites (🗜), d\'après ce que l\'appli a fait.',
      couvertures: 'Fait : couverture remplacée (sinon c\'est la 1re page du tome).',
      resumes: 'Fait : le tome a un résumé (trouvé, écrit à la main ou dans son fichier).',
      isbn: 'Fait : l\'ISBN du tome est connu.',
      titres: 'Fait : sommaire du tome VALIDÉ (✅ dans la fenêtre ⓘ du tome).',
      liens: 'Fait : sommaire validé et chaque chapitre a sa page de départ.',
      reecriture: 'Fait : les infos de l\'appli sont écrites dans le fichier du tome.'
    };
    function dateFr(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
    function symboleCase(c) { return c.etat === 'fait' ? (c.manuel ? '☑' : '✅') : c.etat === 'a_faire' ? '⚠️' : c.etat === 'inconnu' ? '?' : '·'; }
    function petitTome(t) { return String(t.libelle || '').replace(/^Tome\s*/i, 'T'); }
    function texteCase(c) {
      var d = [c.detail, c.date ? dateFr(c.date) : '', c.manuel ? 'coché par toi' : ''].filter(Boolean).join(' · ');
      return c.etat === 'fait' ? (d || 'fait') : c.etat === 'a_faire' ? 'À faire : ' + (c.detail || '') : c.etat === 'inconnu' ? (c.detail || 'pas encore mesuré') : 'pas fait, ou pas noté';
    }
    function ouvrirGerer(onglet) {
      if (!current || current.id === '(Sans série)') return;
      $('gererTitre').textContent = '🛠 ' + current.title;
      $('gererVue').hidden = false;
      gererChoisir(onglet || pref('mfGerer', 'etat'));
      var cbr = (current.chapters || []).some(function (c) { return /\.(cbr|rar)$/i.test(c.path); });
      $('sConvertir').hidden = !cbr;                          // « Convertir les .cbr » seulement s'il y en a
    }
    function fermerGerer() { $('gererVue').hidden = true; }
    function gererChoisir(nom) {
      gererOnglet = nom; setPref('mfGerer', nom);
      document.querySelectorAll('[data-gerer]').forEach(function (b) { b.classList.toggle('ghost', b.dataset.gerer !== nom); });
      document.querySelectorAll('[data-gerer-panneau]').forEach(function (p) { p.hidden = p.dataset.gererPanneau !== nom; });
      if (nom === 'etat') gererEtat(); else if (nom === 'identite') gererIdentite();
    }
    async function gererIdentite() {
      var s = current, ed = s.edition || {}, z = $('gererIdentiteEtat');
      var lignes = ['<div>📚 Fiche : ' + (s.etat_source ? esc(s.etat_source) : '<i>non reconnue</i>') + '</div>',
        '<div>🏷 Édition : ' + (ed.edition ? esc(ed.edition) : 'standard') + (ed.resolution ? ' · 📐 ' + esc(ed.resolution) : '') + (ed.source ? ' · ' + esc(categorieSource(ed.source, ed.devine).nom) : '') + '</div>'];
      z.innerHTML = lignes.join('') + '<div id="gererIdentiteCompte" class="dem-sous">…</div>';
      var r = etatSerie[s.id], id = s.id;
      if (!r || !r.tomes.length || !(r.comptes.isbn !== undefined || r.tomes[0].cases.isbn)) {
        try { r = await api('/api/series/etat?tout=1&series=' + encodeURIComponent(id)); } catch (e) { r = null; }
        if (r && !r.error) etatSerie[id] = r;
      }
      if (!$('gererIdentiteCompte') || !current || current.id !== id) return;
      if (!r || r.error || !r.total) { $('gererIdentiteCompte').textContent = ''; return; }
      var c = r.comptes || {};
      $('gererIdentiteCompte').innerHTML = '📝 Résumés ' + (c.resumes || 0) + '/' + r.total + ' · 🔢 ISBN ' + (c.isbn || 0) + '/' + r.total + ' · 🖼 couvertures remplacées ' + (c.couvertures || 0);
    }
    async function gererEtat() {
      var z = $('gererEtat'), id = current.id;
      z.innerHTML = '<div class="dem-sous">Lecture des tomes…</div>';
      var r;
      try { r = await api('/api/series/etat?tout=1&series=' + encodeURIComponent(id)); } catch (e) { r = {error: 'Pas de réponse de l\'appli.'}; }
      if (!current || current.id !== id || gererOnglet !== 'etat' || $('gererVue').hidden) return;
      if (r.error) { z.innerHTML = '<div class="dem-sous">' + esc(r.error) + '</div>'; return; }
      etatSerie[id] = r;
      gererEtatDessiner(r);
      appliquerTraitements();
    }
    function gererEtatDessiner(r) {
      var z = $('gererEtat');
      if (!r.total) { z.innerHTML = '<div class="dem-sous">Aucun tome complet en .cbz dans cette série : rien à suivre tome par tome.</div>'; return; }
      var groupes = ['images', 'identite', 'fichiers'];
      var html = blocChapitres(r) + '<div class="etat-detail" id="etatDetail"><span class="dem-sous">' + r.total + ' tome' + (r.total > 1 ? 's' : '') +
        '. Touche une case pour le détail d\'un tome, une icône de colonne pour toute la série.</span></div>';
      groupes.forEach(function (g) {
        var cols = r.etapes.filter(function (e) { return e.groupe === g; });
        if (!cols.length) return;
        html += '<details class="etat-groupe"' + (g === 'images' ? ' open' : '') + '><summary>' + esc(r.groupes[g]) + '</summary><div class="etat-defile"><table class="etat-tab"><thead><tr><th></th>' +
          cols.map(function (e) { return '<th><button type="button" class="etat-col" data-etape="' + e.cle + '" title="' + esc(e.nom) + '">' + e.icone + '</button></th>'; }).join('') + '</tr></thead><tbody>' +
          r.tomes.map(function (t) {
            return '<tr><th>' + esc(petitTome(t)) + '</th>' + cols.map(function (e) {
              var c = t.cases[e.cle] || {etat: 'manque'};
              return '<td><button type="button" class="etat-case e-' + c.etat + (c.manuel ? ' e-main' : '') + '" data-tome="' + t.tome + '" data-etape="' + e.cle + '">' + symboleCase(c) + '</button></td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody><tfoot><tr><th>Faits</th>' + cols.map(function (e) {
            var n = (r.comptes || {})[e.cle] || 0;
            return '<td class="' + (n >= r.total ? 'e-tout' : n ? 'e-part' : '') + '">' + n + '/' + r.total + '</td>';
          }).join('') + '</tr></tfoot></table></div></details>';
      });
      z.innerHTML = html;
    }
    function blocChapitres(r) {                                 // 🤖 ce que l'appli a trouvé toute seule, et ce qui reste à regarder
      var c = r.chapitres || {}, av = c.a_verifier || [], id = current.id;
      if (!c.phrase && !c.file && !c.en_cours) return '';
      var h = '<div class="auto-bloc"><b>' + esc(c.phrase || '📑 Chapitres') + '</b>';
      if (c.en_cours) h += '<div class="dem-sous">🤖 En ce moment : ' + esc(c.en_cours) + '</div>';
      else if (c.file) h += '<div class="dem-sous">🤖 ' + c.file + ' tome' + (c.file > 1 ? 's' : '') + ' en attente : ça se fait tout seul, tu peux fermer.</div>';
      if (av.length) h += '<div class="dem-sous">À vérifier au lecteur (✅ bonne page, ou 📍 « il commence ici ») :</div><div class="auto-liens">' + av.map(function (t) {
        return '<a class="mou-btn ghost" href="/lire?s=' + encodeURIComponent(id) + '&c=' + encodeURIComponent(t.fichier) + '&verif=1">🎯 T' + t.tome + '</a>'; }).join('') + '</div>';
      h += '<div class="ident-actions"><button type="button" class="mou-btn" id="autoChapitres">🤖 Refaire les chapitres tout seul</button></div>' +
        '<div class="dem-sous">Sommaire lu, place vérifiée avec les numéros de page, titres posés : deux à trois minutes par tome, en fond. Les tomes que tu as validés ou saisis ne sont jamais touchés.</div>';
      if ((c.journal || []).length) h += '<details class="auto-journal"><summary>🤖 Fait tout seul récemment</summary>' + c.journal.map(function (j) {
        return '<div><small>' + esc(j.date) + '</small> T' + esc(j.tome) + ' : ' + esc((j.fait || []).join(' ; ') || j.erreur || '') + (j.attend && j.attend.length ? ' <small>(à voir : ' + esc(j.attend.join(' ; ')) + ')</small>' : '') + '</div>'; }).join('') + '</details>';
      return h + '</div>';
    }
    function detailEtat(html) { var d = $('etatDetail'); if (d) { d.innerHTML = html; d.classList.add('actif'); } }
    $('gererEtat').addEventListener('click', async function (e) {
      var r = etatSerie[current.id]; if (!r) return;
      if (e.target.closest('#autoChapitres')) {
        var ra = await post('/api/series/automatiser', {series: current.id, quoi: 'chapitres'});
        window.MouToast && window.MouToast(ra.message || ra.error || 'Impossible', ra.ok ? 'ok' : 'err');
        if (ra.ok) gererEtat();
        return;
      }
      var cl = e.target.closest('.etat-case'), co = e.target.closest('.etat-col'), id = current.id;
      var cible = e.target.closest('[data-marquer]');
      if (e.target.closest('[data-vers-uniformite]')) {         // la mesure et l'uniformisation se font dans ✨ → 🎨 Uniformité
        fermerGerer();
        setTimeout(function () { $('sAlleger')._passe = true; $('sAlleger').click(); ongletAmelioration('uniforme'); }, 160);
        return;
      }
      if (cible) {                                              // ☑ cocher ou ↺ retirer sa coche, pour un tome ou pour tous ceux qui manquent
        var tomes = cible.dataset.tomes.split(',').map(Number);
        var rep = await post('/api/series/etat/marquer', {series: id, etape: cible.dataset.etape, tomes: tomes, fait: cible.dataset.marquer === '1'});
        if (!rep.ok) { MouAlert(rep.error || 'Impossible'); return; }
        window.MouToast && window.MouToast(rep.changes ? '☑ Noté' : 'Rien à changer', 'ok');
        await gererEtat(); return;
      }
      if (e.target.closest('[data-travail-cle]')) {              // « J'ai terminé cette étape pour toute la série » (ancienne liste cochée à la main)
        var cb = e.target.closest('[data-travail-cle]');
        var tr = await post('/api/series/travail', {series: id, cle: cb.dataset.travailCle, fait: cb.checked});
        if (!tr.ok) { cb.checked = !cb.checked; return; }
        r.travail = tr; current.travail = tr; return;
      }
      if (cl) {
        var t = r.tomes.filter(function (x) { return String(x.tome) === cl.dataset.tome; })[0], et = r.etapes.filter(function (x) { return x.cle === cl.dataset.etape; })[0];
        var c = t.cases[et.cle] || {etat: 'manque'};
        var h = '<b>' + esc(t.libelle) + ' · ' + et.icone + ' ' + esc(et.nom) + '</b><div>' + symboleCase(c) + ' ' + esc(texteCase(c)) + '</div>';
        if (et.cochable && c.etat !== 'fait') h += '<button type="button" class="mou-btn small" data-marquer="1" data-etape="' + et.cle + '" data-tomes="' + t.tome + '">☑ Marquer ce tome comme fait</button>';
        if (et.cochable && c.etat === 'fait' && c.manuel) h += '<button type="button" class="mou-btn ghost small" data-marquer="0" data-etape="' + et.cle + '" data-tomes="' + t.tome + '">↺ Retirer ma coche</button>';
        detailEtat(h); return;
      }
      if (co) {
        var etp = r.etapes.filter(function (x) { return x.cle === co.dataset.etape; })[0];
        var manque = r.tomes.filter(function (x) { return (x.cases[etp.cle] || {}).etat !== 'fait'; }), deja = r.tomes.length - manque.length;
        var coches = r.tomes.filter(function (x) { return (x.cases[etp.cle] || {}).manuel; });
        var hh = '<b>' + etp.icone + ' ' + esc(etp.nom) + ' : ' + deja + '/' + r.total + '</b><div class="dem-sous">' + esc(AIDES_ETAPES[etp.cle] || '') + '</div>' +
          (manque.length ? '<div>Pas encore : ' + manque.map(petitTome).map(esc).join(', ') + '</div>' : '<div>✅ Tous les tomes.</div>');
        if (etp.cochable && manque.length) hh += '<button type="button" class="mou-btn small" data-marquer="1" data-etape="' + etp.cle + '" data-tomes="' + manque.map(function (x) { return x.tome; }).join(',') + '">☑ Marquer ces ' + manque.length + ' tome(s) comme faits</button>';
        if (etp.cochable && coches.length) hh += '<button type="button" class="mou-btn ghost small" data-marquer="0" data-etape="' + etp.cle + '" data-tomes="' + coches.map(function (x) { return x.tome; }).join(',') + '">↺ Retirer mes ' + coches.length + ' coche(s)</button>';
        if (etp.cle === 'uniformise') hh += '<button type="button" class="mou-btn small" data-vers-uniformite="1">📊 Mesurer et uniformiser (✨ → 🎨)</button>';
        var fait = ((r.travail || {}).fait || []).indexOf(etp.cle) >= 0;
        hh += '<label class="etat-tick"><input type="checkbox" data-travail-cle="' + etp.cle + '"' + (fait ? ' checked' : '') + '> J\'ai terminé cette étape pour toute la série</label>';
        detailEtat(hh);
      }
    });
    // Ligne discrète sous le titre de la fiche + petites icônes dans l'en-tête de chaque tome : ce qui est déjà fait, sans ouvrir quoi que ce soit
    function appliquerTraitements() {
      var r = current && etatSerie[current.id], l = $('sTraitements');
      if (document.body.classList.contains('lecteur') || !l) return;
      if (!r || !r.total) { l.hidden = true; return; }
      var t = traitementsResume(r);
      l.hidden = !t; l.textContent = t ? '🛠 ' + t : '';
      var ch = r.chapitres || {}, lc = $('sChapitres');
      if (lc) { var tc = (ch.phrase || '') + (ch.en_cours ? ' · 🤖 ' + ch.en_cours : ch.file ? ' · 🤖 ' + ch.file + ' en attente' : ''); lc.hidden = !tc; lc.textContent = tc; }
      document.querySelectorAll('#chapters [data-tinfo]').forEach(function (el) {        // en-tête d'un groupe « Tome NN » ou ligne d'un tome complet
        var tome = r.tomes.filter(function (x) { return x.tome === parseInt(el.dataset.tinfo, 10); })[0];
        var groupe = el.closest('.tome-titre'), ligne = el.closest('.chap');
        var carte = el.closest('.tcarte');
        var hote = carte ? carte.querySelector('.tc-nom') : groupe ? groupe.querySelector('.tn') : ligne && ligne.querySelector('.ct');
        if (!hote) return;
        var vieux = hote.querySelector('.trt'); if (vieux) vieux.remove();
        if (!tome) return;
        var faits = Object.keys(ICONES_IMAGES).filter(function (k) { return (tome.cases[k] || {}).etat === 'fait'; });
        var conf = (ch.par_tome || {})[String(tome.tome)], past = conf && conf.niveau !== 'aucun' ? conf.pastille : '';
        if (!faits.length && !past) return;
        var sp = document.createElement('small'); sp.className = 'trt'; sp.textContent = (past ? past + ' ' : '') + faits.map(function (k) { return ICONES_IMAGES[k]; }).join('');
        sp.title = (past ? 'Chapitres : ' + conf.libelle + (conf.raisons && conf.raisons.length ? ' (' + conf.raisons.join(' ; ') + ')' : '') + '\n' : '') +
          faits.map(function (k) { return ICONES_IMAGES[k] + ' ' + texteCase(tome.cases[k]); }).join('\n');
        hote.appendChild(sp);
      });
    }
    function traitementsResume(r) { return r.resume || ''; }
    async function chargerTraitements(id) {                     // en arrière-plan, sans rien bloquer : seulement les étapes d'images (rapide)
      if (document.body.classList.contains('lecteur')) return;
      var r;
      try { r = await api('/api/series/etat?series=' + encodeURIComponent(id)); } catch (e) { return; }
      if (!r || r.error) return;
      etatSerie[id] = r;
      if (current && current.id === id) appliquerTraitements();
    }
    window.MFTraitements = {charger: chargerTraitements, appliquer: appliquerTraitements};
    window.MFGerer = {ouvrir: ouvrirGerer};
    $('sGerer').addEventListener('click', function () { fermerMenus(); ouvrirGerer(); });
    $('sTraitements').addEventListener('click', function () { ouvrirGerer('etat'); });
    $('sChapitres').addEventListener('click', function () { ouvrirGerer('etat'); });
    $('gererFermer').addEventListener('click', fermerGerer);
    $('gererVue').addEventListener('click', function (e) {
      if (e.target === $('gererVue')) { fermerGerer(); return; }
      var o = e.target.closest('[data-gerer]'); if (o) { gererChoisir(o.dataset.gerer); return; }
    });
    $('gererVue').addEventListener('click', function (e) {       // une action : la fenêtre se ferme d'abord (le retour du téléphone s'y remet), puis l'action part
      var b = e.target.closest('.gerer-liste button, .gerer-liste a'); if (!b) return;
      if (b._passe) { b._passe = false; return; }
      e.stopImmediatePropagation(); e.preventDefault();
      fermerGerer();
      setTimeout(function () { b._passe = true; b.click(); }, 160);
    }, true);
    // Menus : appui sur la couverture (couverture) et sur « ⋯ » (actions moins courantes)
    function basculer(menu, e) {
      e.stopPropagation();
      var ouvrir = $(menu).hidden;
      fermerMenus();
      $(menu).hidden = !ouvrir;
    }
    $('sCoverBtn').addEventListener('click', function (e) { if (current.id !== '(Sans série)') basculer('menuCover', e); });
    $('sMore').addEventListener('click', function (e) { basculer('menuMore', e); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.menu')) fermerMenus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermerMenus(); });
    ['menuCover', 'menuMore'].forEach(function (m) { $(m).addEventListener('click', function () { setTimeout(fermerMenus, 0); }); });
    $('sDelete').addEventListener('click', async function () {
      var n = current.chapters.length;
      if (!await MouConfirm('Supprimer toute la série « ' + current.title + ' » (' + n + ' chapitre' + (n > 1 ? 's' : '') + ') ?\n\nLes fichiers vont dans la corbeille du dossier des mangas (' + corb() + ').')) return;
      var r = await post('/api/delete', {series: current.id, all: true});
      if (!r.ok) { note('sMsg', r.error); return; }
      history.pushState({}, '', location.pathname); showList();
    });
    $('sAllUnread').addEventListener('click', async function () { if (await MouConfirm('Tout marquer comme non lu pour cette série ?')) markAll(false); });
    // Bouton retour du téléphone : une fenêtre ouverte (ⓘ d'un tome, infos, affichage…) se ferme et on reste sur la fiche
    ['gererVue', 'infosVue', 'affVue'].forEach(function (id) {
      var el = $(id); if (!el) return;
      new MutationObserver(function () {
        if (!el.hidden && !el._pousse) { history.pushState({modal: id}, '', location.href); el._pousse = true; }
        else if (el.hidden && el._pousse) {
          el._pousse = false;
          if (history.state && history.state.modal === id) { window._retourModal = true; history.back(); }
        }
      }).observe(el, {attributes: true, attributeFilter: ['hidden']});
    });
    window.addEventListener('popstate', function (e) {
      if (window._retourModal) { window._retourModal = false; e.stopImmediatePropagation(); return; }   // fermeture par le code
      var ferme = false;
      ['gererVue', 'infosVue', 'affVue'].forEach(function (id) {
        var el = $(id);
        if (el && !el.hidden && el._pousse && !(history.state && history.state.modal === id)) { el._pousse = false; el.hidden = true; ferme = true; }   // pas quand on revient seulement d'une fenêtre de confirmation posée par-dessus
      });
      if (ferme) e.stopImmediatePropagation();
    });
    window.addEventListener('popstate', route);
    route();
  });

  function fermerMenus() { $('menuCover').hidden = true; $('menuMore').hidden = true; }

  function showList() { arreterGenerique(); $('seriesView').style.display = 'none'; $('listView').style.display = ''; loadList(); verifierChoix(); }
  // Bandeau : les tâches qui attendent un choix (remplacer tout / ajouter les manquants) — admin seulement
  async function verifierChoix() {
    if (document.body.classList.contains('lecteur')) return;
    try {
      var r = await (await fetch('/api/torrents?leger=1')).json();
      var n = (r.torrents || []).filter(function (t) { return t.etat === 'a_valider'; }).length;
      var b = $('choixBandeau');
      if (!b) { b = document.createElement('a'); b.id = 'choixBandeau'; b.className = 'verif-bandeau'; b.href = '/telecharger'; $('listView').prepend(b); }
      b.hidden = !n;
      b.textContent = n ? '❓ ' + n + ' choix à faire : remplacer tous les tomes ou ajouter les manquants (ouvrir Télécharger)' : '';
    } catch (e) { /* lecteur ou réseau indisponible : rien à afficher */ }
  }
  function route() {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (h === 'demandes') { showList(); ouvrirDemandes(true); }          // lien des messages Telegram
    else if (h) openSeries(h, false); else showList();
  }
})();
