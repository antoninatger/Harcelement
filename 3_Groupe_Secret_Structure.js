// ── Code Gate ──────────────────────────────────────────────────────────────

function checkCode() {
  var val = document.getElementById('gate-input').value.trim();
  if (val === '4827') {
    document.getElementById('gate-error').style.display = 'none';
    document.getElementById('code-gate').style.display = 'none';
    document.getElementById('warning-overlay').style.display = 'flex';
  } else {
    document.getElementById('gate-error').style.display = 'block';
  }
}

document.getElementById('gate-input').addEventListener('keydown', function(e){
  if (e.key === 'Enter') checkCode();
});

// ── Initialisation UI ──────────────────────────────────────────────────────

function init() {
  // Bandeau
  document.getElementById('b-strong').textContent = WA_DATA.banner.strong;
  document.getElementById('b-tail').textContent   = WA_DATA.banner.tail;

  // En-tête groupe
  document.getElementById('wa-avatar').textContent  = WA_DATA.group.avatar;
  document.getElementById('wa-name').textContent    = WA_DATA.group.name;
  document.getElementById('wa-members').textContent = WA_DATA.group.subtitle;
  document.getElementById('back-nav').addEventListener('click', function () {
    sauverPosition();
    window.location.href = WA_DATA.navigation.prev.url;
  });

  // Avertissement → ouvre la mission ensuite
  document.getElementById('w-icon').textContent  = WA_DATA.warning.icon;
  document.getElementById('w-title').textContent = WA_DATA.warning.title;
  document.getElementById('w-body').textContent  = WA_DATA.warning.body;
  var wb = document.getElementById('w-btn');
  wb.textContent = WA_DATA.warning.btn;
  wb.addEventListener('click', function () {
    document.getElementById('warning-overlay').style.display = 'none';
    document.getElementById('mission-overlay').style.display = 'flex';
  });

  // Mission overlay
  document.getElementById('m-title').textContent = WA_DATA.mission.title;
  document.getElementById('m-body').textContent  = WA_DATA.mission.body;
  var mb = document.getElementById('mission-start-btn');
  mb.textContent = WA_DATA.mission.btn;
  mb.addEventListener('click', function () {
    document.getElementById('mission-overlay').style.display = 'none';
  });

  // Comptes anonymes : compteur et libellés
  initComptes();

  // Bouton démarrer
  var sb = document.getElementById('start-btn');
  sb.textContent = WA_DATA.startLabel;
  sb.addEventListener('click', startPlay);

  // Modal Instaclasse
  document.getElementById('ig-modal-photo').src = WA_DATA.postCard.photo;
  document.getElementById('ig-modal-cap-text').textContent = ' ' + WA_DATA.postCard.caption;
  document.getElementById('ig-modal-likes').textContent    = UI.likes;

  // Retour depuis Instaclasse ? → sauter les overlays, reprendre où on en était
  var saved = null;
  try { saved = sessionStorage.getItem('harcelement_wa_state'); } catch (e) {}
  if (saved !== null) {
    try {
      sessionStorage.removeItem('harcelement_wa_state');
      revueAuRetour = sessionStorage.getItem('harcelement_wa_revue') === '1';
      sessionStorage.removeItem('harcelement_wa_revue');
    } catch (e) {}
    document.getElementById('code-gate').style.display = 'none';
    document.getElementById('warning-overlay').style.display = 'none';
    // Ni l'introduction ni la consigne ne se rejouent au retour.
    var intro = document.getElementById('intro3');
    if (intro) intro.style.display = 'none';
    fastForwardTo(parseInt(saved, 10));
  }
}

// ── Fast-forward au retour d'Instaclasse ────────────────────────────────────

function fastForwardTo(targetIndex) {
  document.getElementById('start-screen').style.display = 'none';
  var container = document.getElementById('messages-container');

  var sep = document.createElement('div');
  sep.className = 'date-sep';
  sep.textContent = UI.today;
  container.appendChild(sep);

  for (var i = 0; i < targetIndex && i < WA_DATA.messages.length; i++) {
    var m = WA_DATA.messages[i];
    if      (m.type === 'system')         appendSystem(m.text);
    else if (m.type === 'post-card') appendPostCard(m.sender, true);
    else if (m.type === 'time-sep')       appendTimeSep(m.text);
    else if (m.type === 'enquete')        appendEnquete(m, true);
    else if (!m.type)                     appendMessage(m.sender, m.text, m.time, true);
    // quiz / thought / end ignorés
  }

  msgIndex = targetIndex;
  lectureDemarree = true;
  scrollChat();
  // Conversation déjà terminée : on revient au bilan, ou à la relecture si le
  // joueur était parti chercher un compte depuis la relecture.
  var finie = false;
  for (var j = 0; j < targetIndex && j < WA_DATA.messages.length; j++) {
    if (WA_DATA.messages[j].type === 'end') { finie = true; break; }
  }
  if (finie) {
    if (revueAuRetour) entrerRevue(); else showEndState();
    return;
  }
  majGuide();
  processNext();
}

// ── COMPTES ANONYMES ─────────────────────────────────────────────────────
// Le groupe nomme cinq comptes à voix haute (le sixième se retrouve par une
// enquête sur l'Instaclasse, voir appendEnquete). Le joueur les repère en appuyant
// dessus ; la Partie 2 les étiquette ensuite avec le prénom du propriétaire.
// C'est l'asymétrie que le jeu raconte : le joueur sait, Clara jamais.

var COMPTES = {};
var comptesTrouves = {};

function initComptes() {
  var C = WA_DATA.comptes;
  if (!C) return;
  C.liste.forEach(function (e) { COMPTES[e.handle] = e.qui; });
  try {
    var brut = localStorage.getItem('rc_comptes');
    if (brut) comptesTrouves = JSON.parse(brut) || {};
  } catch (e) {}
  document.getElementById('cb-title').textContent = C.cardTitle;
  document.getElementById('cb-intro').textContent = C.cardIntro;
  document.getElementById('cb-note').textContent  = C.cardNote;
  document.getElementById('cb-see').textContent   = C.cardSee;
  document.getElementById('cb-close').textContent = C.cardClose;
  creerGuide();
  majComptes();
}

// ── Consigne toujours visible (sous le compteur) ─────────────────────────────
// Une ligne dit ce qu'il faut faire maintenant ; un appui sur le compteur
// déplie la liste des six comptes (trouvés, nommés mais pas cliqués, inconnus).
function creerGuide() {
  var tr = document.getElementById('comptes-tracker');
  if (!tr || document.getElementById('guide-ligne')) return;
  stylesRevue();
  var st = document.createElement('style');
  st.textContent =
    '#comptes-tracker{cursor:pointer;}' +
    '#comptes-tracker .c-chev{margin-left:2px;opacity:.7;transition:transform .2s;font-size:.7rem;}' +
    '#comptes-tracker.ouvert .c-chev{transform:rotate(180deg);}' +
    '#guide-ligne{padding:6px 12px;font-size:.78rem;line-height:1.35;color:#ffd166;background:#1d1a0e;' +
      'border-bottom:1px solid var(--wa-border,#2a3942);}' +
    '#guide-ligne.cliquable{cursor:pointer;}' +
    '#guide-ligne.fini{color:#4dcc70;background:transparent;}' +
    '#guide-panneau{display:none;margin:0;padding:6px 14px 8px;font-size:.78rem;background:var(--wa-header,#202c33);' +
      'border-bottom:1px solid var(--wa-border,#2a3942);}' +
    '#guide-panneau.ouvert{display:block;}' +
    '#guide-panneau li{list-style:none;padding:2px 0;color:#d1d7db;}' +
    '#guide-panneau li.ok{color:#4dcc70;}' +
    '#guide-panneau li.vu{color:#ffd166;}' +
    '#guide-panneau li.inconnu{color:#8696a0;}' +
    '.mention.attente-cible{animation:revuePulse 1.2s ease-in-out infinite;border-radius:4px;}' +
    '.mention.trouve.attente-cible{animation:none;}' +
    '.eq-later{margin-left:8px;background:none;border:1px solid #8696a0;color:#d1d7db;border-radius:18px;' +
      'padding:9px 14px;font-size:.78rem;cursor:pointer;}';
  document.head.appendChild(st);

  var chev = document.createElement('span');
  chev.className = 'c-chev';
  chev.textContent = '▾';
  tr.appendChild(chev);

  var ligne = document.createElement('div');
  ligne.id = 'guide-ligne';
  var pan = document.createElement('ul');
  pan.id = 'guide-panneau';
  tr.parentNode.insertBefore(ligne, tr.nextSibling);
  tr.parentNode.insertBefore(pan, ligne.nextSibling);

  tr.addEventListener('click', function () {
    var ouvert = pan.classList.toggle('ouvert');
    tr.classList.toggle('ouvert', ouvert);
  });
}

function cibleAttente() {
  if (attente === 'enquete') return document.querySelector('#messages-container .eq-btn');
  return document.querySelector('#messages-container .mention[data-compte]:not(.trouve)');
}

function majGuide() {
  var C = WA_DATA.comptes;
  var ligne = document.getElementById('guide-ligne');
  if (!C || !ligne) return;
  var total = C.liste.length;
  var n = Object.keys(comptesTrouves).length;
  var mention = document.querySelector('#messages-container .mention[data-compte]:not(.trouve)');
  var eq = document.querySelector('#messages-container .eq-btn');
  var finEcran = document.getElementById('end-state').classList.contains('active');
  var txt, cible = null, action = null;
  if (n >= total) {
    txt = libelle('guideFini', '✓ All accounts unmasked.');
  } else if (finEcran) {
    txt = libelle('guideRevoir', '👉 Some accounts are missing: tap here to go back to the conversation.');
    action = entrerRevue;
  } else if (mention) {
    txt = libelle('guideClic', '👉 Tap {h} in the conversation to see who is behind it.').replace('{h}', mention.textContent);
    cible = mention;
  } else if (eq) {
    txt = libelle('guideEnquete', "👉 One account is never named: tap 🔎 to track it down on Clara's Instaclasse.");
    cible = eq;
  } else {
    txt = libelle('guideAttente', '👉 As soon as an @account is named, tap it.');
  }
  ligne.textContent = txt;
  ligne.classList.toggle('fini', n >= total);
  ligne.classList.toggle('cliquable', !!(cible || action));
  ligne.onclick = action || (cible ? function () { signaler(cible); } : null);

  var pan = document.getElementById('guide-panneau');
  if (!pan) return;
  pan.innerHTML = C.liste.map(function (e) {
    if (comptesTrouves[e.handle]) {
      return '<li class="ok">✓ @' + esc(e.handle) + ' → <strong>' + esc(comptesTrouves[e.handle]) + '</strong></li>';
    }
    if (e.enquete) {
      return eq ? '<li class="vu">🔎 ' + esc(libelle('panneauEnquete', 'to track down on the Instaclasse')) + '</li>'
                : '<li class="inconnu">? ' + esc(libelle('panneauInconnu', 'not named yet')) + '</li>';
    }
    var vu = document.querySelector('#messages-container .mention[data-handle="' + e.handle + '"]');
    return vu ? '<li class="vu">@' + esc(e.handle) + ' → ?</li>'
              : '<li class="inconnu">? ' + esc(libelle('panneauInconnu', 'not named yet')) + '</li>';
  }).join('');
}

function majComptes() {
  var C = WA_DATA.comptes;
  if (!C) return;
  var tr = document.getElementById('comptes-tracker');
  if (!tr) return;
  var total = C.liste.length;
  var n = Object.keys(comptesTrouves).length;
  tr.style.display = 'flex';
  tr.querySelector('.c-label').textContent = n + '/' + total + ' ' + C.label;
  tr.querySelector('.c-fill').style.width = (n / total * 100) + '%';
  document.querySelectorAll('.mention').forEach(function (m) {
    var h = m.dataset.handle;
    if (h && comptesTrouves[h]) { m.classList.add('trouve'); m.classList.remove('attente-cible'); }
  });
  majGuide();
}

function ouvrirCompte(handle) {
  var qui = COMPTES[handle];
  if (!qui) { goToCompte(); return; }
  comptesTrouves[handle] = qui;
  try { localStorage.setItem('rc_comptes', JSON.stringify(comptesTrouves)); } catch (e) {}
  document.getElementById('cb-handle').textContent = '@' + handle;
  document.getElementById('cb-qui').textContent = qui;
  document.getElementById('compte-overlay').style.display = 'flex';
  majComptes();
  if (attente === 'mention' && !document.querySelector('#messages-container .mention[data-compte]:not(.trouve)')) {
    attente = null;
    // La conversation reprend dès que la carte est refermée (même si la souris
    // est restée sur la conversation, ce qui met sinon en pause).
    reprendreApresCarte = true;
  }
}

// ── Enquête : un compte jamais nommé, à retrouver sur l'Instaclasse ────────
// La carte reste dans la conversation : le joueur peut y revenir plus tard.
function appendEnquete(m, instant) {
  var container = document.getElementById('messages-container');
  var el = document.createElement('div');
  el.className = 'enquete-card';
  if (instant) el.style.animation = 'none';
  var qui = comptesTrouves[m.handle];
  if (qui) {
    el.innerHTML = '<span class="eq-done">' + esc(m.done) + ' @' + esc(m.handle) + ' - <strong>' + esc(qui) + '</strong></span>';
  } else {
    el.innerHTML = '<button type="button" class="eq-btn">' + esc(m.btn) + '</button>';
    el.querySelector('.eq-btn').addEventListener('click', function () {
      try { sessionStorage.setItem('rc_enquete', m.key); } catch (e) {}
      goToCompte();
    });
    // En direct, la lecture attend : on cherche maintenant, ou plus tard.
    if (!instant) {
      var plusTard = document.createElement('button');
      plusTard.type = 'button';
      plusTard.className = 'eq-later';
      plusTard.textContent = libelle('enqueteLater', 'Later');
      plusTard.addEventListener('click', function () {
        plusTard.remove();
        if (attente === 'enquete') attente = null;
        if (waitingTap) advance();
      });
      el.appendChild(plusTard);
    }
  }
  container.appendChild(el);
}

// ── Naviguer vers Instaclasse (sauvegarde l'état avant de partir) ───────────

function goToCompte() {
  // Sans try/catch, un stockage tiers bloque faisait echouer la navigation
  // elle-meme : cliquer une @mention ne faisait plus rien du tout.
  lectureDemarree = true;
  sauverPosition();
  window.location.href = WA_DATA.navigation.prev.url;
}

// Retour Instaclasse -> groupe : on reprend là où on était, sans repasser les
// messages (retour de testeur du 12/11). Valable pour les @comptes, l'enquête,
// la flèche de l'en-tête et le bouton de l'écran de fin.
var lectureDemarree = false, modeRevue = false, revueAuRetour = false;
// Consigne visible (retour de testeur du 12/11) : la lecture attend que le
// joueur clique un @compte qui vient d'être nommé ('mention'), ou qu'il
// choisisse quoi faire de l'enquête ('enquete').
var attente = null, guideMontre = false, reprendreApresCarte = false;
function sauverPosition() {
  if (!lectureDemarree) return;
  try {
    sessionStorage.setItem('harcelement_wa_state', String(msgIndex));
    sessionStorage.setItem('harcelement_wa_from', '1');
    if (modeRevue) sessionStorage.setItem('harcelement_wa_revue', '1');
    else sessionStorage.removeItem('harcelement_wa_revue');
  } catch (e) {}
}

// ── Relecture après la fin : retrouver les comptes manquants ─────────────────
// L'écran de fin masque la conversation. S'il manque des comptes, un bouton la
// réaffiche (comptes toujours cliquables) ; une barre en bas ramène au bilan.
function libelle(cle, defaut) { return (typeof UI !== 'undefined' && UI[cle]) || defaut; }

function stylesRevue() {
  if (document.getElementById('revue-styles')) return;
  var st = document.createElement('style');
  st.id = 'revue-styles';
  st.textContent =
    '#end-revoir{display:block;width:100%;margin:0 0 12px;padding:12px 14px;border-radius:10px;' +
      'background:#2a2410;border:1px solid #d4b464;color:#ffd166;font-weight:700;font-size:.9rem;cursor:pointer;text-align:center;}' +
    '#end-revoir:hover{background:#3a3214;}' +
    '#revue-bar{display:none;flex-direction:column;gap:6px;padding:8px 10px;background:var(--wa-header,#202c33);' +
      'border-top:1px solid var(--wa-border,#2a3942);}' +
    '#revue-bar .rv-aide{font-size:.78rem;color:#ffd166;text-align:center;}' +
    '#revue-bar button{padding:10px;border-radius:8px;border:none;background:var(--wa-green,#00a884);color:#fff;font-weight:700;cursor:pointer;}' +
    '.revue-cible{animation:revuePulse 1.2s ease-in-out 4;border-radius:4px;}' +
    '@keyframes revuePulse{0%,100%{box-shadow:0 0 0 0 rgba(255,209,102,0)}50%{box-shadow:0 0 0 4px rgba(255,209,102,.7)}}';
  document.head.appendChild(st);
}

function barreRevue() {
  var bar = document.getElementById('revue-bar');
  if (bar) return bar;
  stylesRevue();
  bar = document.createElement('div');
  bar.id = 'revue-bar';
  bar.innerHTML = '<div class="rv-aide"></div><button type="button"></button>';
  bar.querySelector('.rv-aide').textContent = libelle('revueAide', 'Tap the @accounts that are not unmasked yet.');
  bar.querySelector('button').textContent = libelle('revueBilan', 'See the summary →');
  bar.querySelector('button').addEventListener('click', quitterRevue);
  var ca = document.getElementById('chat-area');
  ca.parentNode.insertBefore(bar, ca.nextSibling);
  return bar;
}

// Fait clignoter un élément de la conversation et l'amène sous les yeux.
function signaler(el) {
  if (!el) return;
  stylesRevue();
  document.querySelectorAll('.revue-cible').forEach(function (x) { x.classList.remove('revue-cible'); });
  void el.offsetWidth;
  el.classList.add('revue-cible');
  el.scrollIntoView({ block: 'center' });
}

function entrerRevue() {
  modeRevue = true;
  cacherPensee();
  document.getElementById('end-state').classList.remove('active');
  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('chat-area').style.display = '';
  barreRevue().style.display = 'flex';
  // Amène sous les yeux le premier compte encore inconnu.
  var cible = document.querySelector('#messages-container .mention[data-compte]:not(.trouve), #messages-container .eq-btn');
  if (cible) signaler(cible); else scrollChat();
  if (typeof majGuide === 'function') majGuide();
}

function quitterRevue() {
  modeRevue = false;
  var bar = document.getElementById('revue-bar');
  if (bar) bar.style.display = 'none';
  showEndState();
}

// ── Moteur de lecture automatique ─────────────────────────────────────────

var msgIndex = 0;
var autoTimer = null, autoPaused = false, fastMode = false;

function startPlay() {
  lectureDemarree = true;
  document.getElementById('start-screen').style.display = 'none';
  var sep = document.createElement('div');
  sep.className = 'date-sep';
  sep.textContent = UI.today;
  document.getElementById('messages-container').appendChild(sep);
  processNext();
}

function processNext() {
  if (msgIndex >= WA_DATA.messages.length) return;
  var msg = WA_DATA.messages[msgIndex++];

  if (msg.type === 'quiz') {
    openQuiz(msg.quizId);
    return;
  }
  if (msg.type === 'end') {
    showEndState();
    return;
  }
  if (msg.type === 'enquete') {
    if (!comptesTrouves[msg.handle]) attente = 'enquete';
    appendEnquete(msg, false);
    scrollChat();
    montrerPensee(msg.text);
    dernierTexte = msg.text;
    awaitTap();
    return;
  }
  if (msg.type === 'thought') {
    montrerPensee(msg.text);
    dernierTexte = msg.text;
    awaitTap();
    return;
  }
  if (msg.type === 'system') {
    appendSystem(msg.text);
    wait(msg.delay || 800, processNext);
    return;
  }
  if (msg.type === 'time-sep') {
    appendTimeSep(msg.text);
    scrollChat();
    wait(msg.delay || 1000, processNext);
    return;
  }

  // Les messages n'enchaînent plus tout seuls (55 messages en 95 s, personne
  // ne suivait) : chacun attend un appui du joueur. Le « écrit… » reste,
  // court, pour le rythme.
  var typingMs = (msg.type === 'post-card')
    ? 500
    : Math.min(500, Math.max(200, (msg.text || '').length * 6));

  var typingEl = showTyping(msg.sender);
  scrollChat();
  wait(typingMs, function () {
    typingEl.remove();
    if (msg.type === 'post-card') {
      appendPostCard(msg.sender, false);
    } else {
      appendMessage(msg.sender, msg.text, msg.time, false);
      var row = document.getElementById('messages-container').lastElementChild;
      var nouvelle = row && row.querySelector('.mention[data-compte]:not(.trouve)');
      if (nouvelle) {
        attente = 'mention';
        nouvelle.classList.add('attente-cible');
        stylesRevue();
        if (!guideMontre) {
          guideMontre = true;
          montrerPensee(libelle('guideMention', 'An anonymous account was just named: {h}. I tap it to see who is behind it.')
            .replace('{h}', nouvelle.textContent));
        }
      }
    }
    scrollChat();
    dernierTexte = msg.text || '';
    awaitTap();
  });
}

// ── Pensées de Léo : une bulle hors de la conversation ─────────────────────
var dernierTexte = '';
function montrerPensee(txt) {
  var el = document.getElementById('pensee-wa');
  if (!el) return;
  el.querySelector('.pw-qui').textContent = UI.penseeLabel || '';
  el.querySelector('.pw-txt').textContent = txt;
  el.classList.add('on');
  // Laisse de la place sous les derniers messages : la bulle ne les cache pas.
  document.getElementById('chat-area').classList.add('avec-pensee');
  scrollChat();
}
function cacherPensee() {
  var el = document.getElementById('pensee-wa');
  if (el) el.classList.remove('on');
  document.getElementById('chat-area').classList.remove('avec-pensee');
}

function wait(ms, cb) { setTimeout(cb, ms); }

// ── Avancer au tap ────────────────────────────────────────────────────────

var waitingTap = false;

function awaitTap() {
  waitingTap = true;
  majGuide();
  var f = document.querySelector('.wa-input-field');
  if (f) f.placeholder = UI.tapHint || '▼';
  document.getElementById('wa-input').classList.add('tap-wait');
  document.getElementById('chat-area').classList.add('tap-wait');
  scheduleAutoAdvance();
}

// Défilement automatique, mais lent et interruptible - on ne revient pas au
// "ça défile tout seul" d'origine (55 messages en 95 s, personne ne
// suivait) : le joueur peut toujours taper pour avancer tout de suite,
// survoler la conversation pour mettre le défilement en pause, ou activer
// le bouton ⏩ pour un rythme plus rapide.
// Le temps laissé dépend de la longueur du message : de quoi le lire, pas plus.
// Rien n'avance tant qu'une fenêtre (compte démasqué, publication) est ouverte.
function scheduleAutoAdvance() {
  clearTimeout(autoTimer);
  if (autoPaused) return;
  if (attente) return;
  var n = (dernierTexte || '').length;
  // Rythme revu le 5 novembre (retour d'Anton : on appuyait sur ⏩ à chaque
  // fois). Par défaut : ~1,3 s pour un message court, 3 s au plus pour un
  // long. ⏩ va encore plus vite.
  var delay = fastMode ? 600 : Math.min(3000, Math.max(1300, 800 + n * 20));
  autoTimer = setTimeout(function () {
    if (!waitingTap) return;
    if (fenetreOuverte()) { scheduleAutoAdvance(); return; }
    advance();
  }, delay);
}
function fenetreOuverte() {
  var c = document.getElementById('compte-overlay');
  var m = document.getElementById('ig-modal');
  return (c && c.style.display === 'flex') || (m && m.classList.contains('open'));
}

function advance() {
  clearTimeout(autoTimer);
  waitingTap = false;
  var f = document.querySelector('.wa-input-field');
  if (f) f.placeholder = UI.inputPlaceholder || 'Message…';
  document.getElementById('wa-input').classList.remove('tap-wait');
  document.getElementById('chat-area').classList.remove('tap-wait');
  cacherPensee();
  processNext();
}

function onTap(e) {
  if (!waitingTap) return;
  // Les @mentions, la carte Instaclasse et les boutons gardent leur propre rôle.
  if (e.target.closest('.mention, .ig-card-btn, button, a')) return;
  if (attente) { signaler(cibleAttente()); return; }
  advance();
}

document.getElementById('chat-area').addEventListener('click', onTap);
document.getElementById('pensee-wa').addEventListener('click', onTap);
document.getElementById('wa-input').addEventListener('click', onTap);

// La pause au survol n'a de sens qu'avec une vraie souris. Sur tablette, un
// tap declenche mouseenter sans jamais envoyer mouseleave : le defilement
// automatique restait en pause pour le reste de la partie.
var souris = true;
try { souris = window.matchMedia('(hover: hover)').matches; } catch (e) {}
if (souris) {
  document.getElementById('chat-area').addEventListener('mouseenter', function () {
    autoPaused = true;
    clearTimeout(autoTimer);
  });
  document.getElementById('chat-area').addEventListener('mouseleave', function () {
    autoPaused = false;
    if (waitingTap) scheduleAutoAdvance();
  });
}
// Filet : tout contact tactile releve la pause, quoi qu'il arrive.
document.addEventListener('touchstart', function () {
  if (!autoPaused) return;
  autoPaused = false;
  if (waitingTap) scheduleAutoAdvance();
}, { passive: true });

var ffBtn = document.getElementById('wa-ff-btn');
if (ffBtn) {
  ffBtn.style.opacity = '.55';
  ffBtn.addEventListener('click', function () {
    fastMode = !fastMode;
    ffBtn.style.opacity = fastMode ? '1' : '.55';
    ffBtn.style.color = fastMode ? '#00a884' : '';
    if (waitingTap) scheduleAutoAdvance();
  });
}

function scrollChat() {
  var ca = document.getElementById('chat-area');
  ca.scrollTop = ca.scrollHeight;
}

// ── Création des éléments ─────────────────────────────────────────────────

function showTyping(sender) {
  var color = WA_DATA.senderColors[sender] || '#8696a0';
  var row = document.createElement('div');
  row.className = 'typing-row';
  row.innerHTML =
    '<div class="typing-sender" style="color:' + color + '">' + sender + '</div>' +
    '<div class="typing-bubble">' +
      '<div class="dot"></div><div class="dot"></div><div class="dot"></div>' +
    '</div>';
  document.getElementById('messages-container').appendChild(row);
  return row;
}

function appendMessage(sender, text, time, instant) {
  var color     = WA_DATA.senderColors[sender] || '#8696a0';
  var container = document.getElementById('messages-container');
  var row       = document.createElement('div');
  row.className    = 'msg-row';
  row.dataset.sender = sender;
  if (instant) row.style.animation = 'none';

  var prev = container.lastElementChild;
  var showName = !prev
    || prev.dataset.sender !== sender
    || prev.classList.contains('ig-card-row')
    || prev.classList.contains('time-sep')
    || prev.classList.contains('date-sep')
    || prev.classList.contains('sys-msg');

  var nameHtml = showName
    ? '<div class="msg-sender" style="color:' + color + '">' + sender + '</div>'
    : '';

  row.innerHTML = nameHtml +
    '<div class="msg-bubble">' +
      formatText(text) +
      '<span class="msg-time">' + (time || '') + '</span>' +
    '</div>';
  container.appendChild(row);
}

function appendSystem(text) {
  var el = document.createElement('div');
  el.className = 'sys-msg';
  el.textContent = text;
  document.getElementById('messages-container').appendChild(el);
}

function appendTimeSep(text) {
  var el = document.createElement('div');
  el.className = 'time-sep';
  el.textContent = '- ' + text + ' -';
  document.getElementById('messages-container').appendChild(el);
}

function appendPostCard(sender, instant) {
  var color = WA_DATA.senderColors[sender] || '#8696a0';
  var card  = WA_DATA.postCard;
  var container = document.getElementById('messages-container');

  var row = document.createElement('div');
  row.className = 'ig-card-row';
  row.dataset.sender = sender;
  if (instant) row.style.animation = 'none';

  var cardEl = document.createElement('div');
  cardEl.className = 'ig-card';
  cardEl.innerHTML =
    '<div class="ig-card-header">' +
      '<div class="ig-card-avatar"><img src="images_clara/clara_profil.png" alt=""></div>' +
      '<div>' +
        '<div class="ig-card-name">' + esc(card.account) + '</div>' +
        '<div class="ig-card-app">📷 Instaclasse</div>' +
      '</div>' +
    '</div>' +
    '<img class="ig-card-photo" src="' + esc(card.photo) + '" alt="">' +
    '<div class="ig-card-caption">' + esc(card.caption) + '</div>' +
    '<button class="ig-card-btn">' + esc(card.seeBtn) + '</button>';

  cardEl.querySelector('.ig-card-btn').addEventListener('click', openIgModal);

  row.innerHTML = '<div class="msg-sender" style="color:' + color + '">' + sender + '</div>';
  row.appendChild(cardEl);
  container.appendChild(row);
}

// Échappe le HTML, met les @mentions en vert avec data-attr pour event delegation
function formatText(str) {
  return esc(str).replace(/@([\w]+)/g, function (match, username) {
    var connu = !!COMPTES[username];
    return '<span class="mention' + (comptesTrouves[username] ? ' trouve' : '') + '" ' +
           'style="cursor:pointer;text-decoration:underline dotted" ' +
           'title="' + UI.mentionTooltip + '" data-handle="' + username + '" ' +
           (connu ? 'data-compte="1"' : 'data-goto-compte="1"') + '>@' + username + '</span>';
  });
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Modal Instaclasse ────────────────────────────────────────────────────────

var igCommentsPlayed = false;

function openIgModal() {
  document.getElementById('ig-modal').classList.add('open');
  if (!igCommentsPlayed) {
    igCommentsPlayed = true;
    playIgComments();
  }
}

function closeIgModal() {
  document.getElementById('ig-modal').classList.remove('open');
}

function playIgComments() {
  var container = document.getElementById('ig-modal-comments');
  var note      = document.getElementById('ig-note');
  var comments  = WA_DATA.postComments;
  var accum     = 0;
  comments.forEach(function (c) {
    accum += c.delay;
    (function (comment, delay) {
      setTimeout(function () {
        var el = document.createElement('div');
        el.className = 'ig-comment';
        el.innerHTML =
          '<span class="c-user">' + esc(comment.user) + '</span> ' +
          '<span class="c-text">' + esc(comment.text) + '</span>';
        container.appendChild(el);
        if (container.children.length === comments.length) {
          setTimeout(function () { note.style.display = 'block'; }, 400);
        }
      }, delay);
    })(c, accum);
  });
}

// ── Quiz ──────────────────────────────────────────────────────────────────

function openQuiz(quizId) {
  var q = WA_DATA.quizzes[quizId];
  if (!q) { closeQuizContinue(); return; }

  document.getElementById('quiz-icon').textContent  = q.icon;
  document.getElementById('quiz-label').textContent = q.label;
  document.getElementById('quiz-question').textContent = q.question;

  var opts = document.getElementById('quiz-options');
  opts.innerHTML = '';
  q.options.forEach(function (opt, i) {
    var btn = document.createElement('button');
    btn.className = 'quiz-opt';
    btn.textContent = opt;
    btn.addEventListener('click', function () { answerQuiz(q, i); });
    opts.appendChild(btn);
  });

  var fb = document.getElementById('quiz-feedback');
  fb.style.display = 'none'; fb.className = 'quiz-fb';
  document.getElementById('quiz-continue').style.display = 'none';
  document.getElementById('quiz-overlay').classList.add('open');
}

function answerQuiz(q, chosen) {
  var correct = chosen === q.correct;
  document.querySelectorAll('.quiz-opt').forEach(function (b, i) {
    b.disabled = true;
    if (i === q.correct)               b.classList.add('correct');
    else if (i === chosen && !correct) b.classList.add('wrong');
  });
  var fb = document.getElementById('quiz-feedback');
  fb.style.display = 'block';
  fb.className = 'quiz-fb ' + (correct ? 'good' : 'bad');
  fb.innerHTML = (correct ? '<strong>'+UI.correct+'</strong><br>' : '<strong>'+UI.wrong+'</strong><br>') + esc(q.explanation);
  document.getElementById('quiz-continue').style.display = 'inline-block';
}

function closeQuizContinue() {
  document.getElementById('quiz-overlay').classList.remove('open');
  processNext();
}

// ── État final + synthèse ─────────────────────────────────────────────────

function showEndState() {
  document.getElementById('chat-area').style.display = 'none';
  document.getElementById('wa-input').style.display  = 'none';
  // '2' = le joueur est deja retourne voir Ines et a obtenu le numero de la
  // tante. Rejouer la partie 3 ne doit pas effacer cette progression.
  try {
    if (localStorage.getItem('rc_p3_done') !== '2') {
      localStorage.setItem('rc_p3_done', '1');
    }
  } catch(e) {}

  cacherPensee();
  var end  = document.getElementById('end-state');
  var data = WA_DATA.endMessage;
  document.getElementById('end-title').textContent = data.title;
  document.getElementById('end-note').textContent  = data.note;

  var list = document.getElementById('end-list');
  list.innerHTML = '';
  data.points.forEach(function (p) {
    var li = document.createElement('li');
    li.textContent = p;
    list.appendChild(li);
  });

  var synthEl = document.getElementById('synthesis-section');
  synthEl.innerHTML = '';
  var titleDiv = document.createElement('div');
  titleDiv.className   = 'synth-title-wa';
  titleDiv.textContent = WA_DATA.synthesis.title;
  synthEl.appendChild(titleDiv);
  WA_DATA.synthesis.items.forEach(function (item) {
    var div = document.createElement('div');
    div.className = 'synth-item-wa';
    div.innerHTML =
      '<div class="synth-head-wa">' +
        '<span class="synth-icon-wa">' + item.icon + '</span>' +
        '<span class="synth-type-wa">' + esc(item.type) + '</span>' +
      '</div>' +
      '<div class="synth-exp-wa">' + esc(item.exp) + '</div>';
    synthEl.appendChild(div);
  });

  // Ce que le témoin aurait pu faire, et pourquoi il n'y a pas de raison.
  var extra = document.createElement('div');
  var K = WA_DATA.kevin, M = WA_DATA.mobile, C = WA_DATA.comptes;
  if (C) {
    var n = Object.keys(comptesTrouves).length;
    var lignes = C.liste.map(function (e) {
      var vu = !!comptesTrouves[e.handle];
      return '<li>@' + esc(e.handle) + ' - <strong>' + (vu ? esc(e.qui) : '?') + '</strong></li>';
    }).join('');
    extra.innerHTML += '<div class="end-kevin"><h4>🕵️ ' + n + '/' + C.liste.length + ' ' + esc(C.label)
      + '</h4><ul>' + lignes + '</ul><p class="k-note">' + esc(C.cardNote) + '</p></div>';
  }
  if (K) {
    extra.innerHTML += '<div class="end-kevin"><h4>' + K.icon + ' ' + esc(K.title) + '</h4><p>' + esc(K.body) + '</p>'
      + '<ul>' + K.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>'
      + '<p class="k-note">' + esc(K.note) + '</p></div>';
  }
  if (M) {
    extra.innerHTML += '<div class="end-mobile"><h4>' + M.icon + ' ' + esc(M.title) + '</h4><p>' + esc(M.body) + '</p></div>';
  }
  synthEl.appendChild(extra);

  // Ce que Léo se dit en refermant le groupe : où est la tante ?
  if (WA_DATA.endThought) {
    var pz = document.getElementById('end-pensee');
    pz.querySelector('.pw-qui').textContent = UI.penseeLabel || '';
    pz.querySelector('.pw-txt').textContent = WA_DATA.endThought;
    pz.style.display = 'block';
  }

  // Comptes manquants : proposer de relire la conversation.
  var manquants = C ? C.liste.length - Object.keys(comptesTrouves).length : 0;
  var rv = document.getElementById('end-revoir');
  if (manquants > 0) {
    if (!rv) {
      stylesRevue();
      rv = document.createElement('button');
      rv.type = 'button';
      rv.id = 'end-revoir';
      rv.addEventListener('click', entrerRevue);
      // En haut de l'écran de fin, pour qu'on le voie sans faire défiler.
      end.insertBefore(rv, end.firstChild);
    }
    rv.textContent = libelle('revoirConvo', '🔎 Go back to the conversation to find the missing accounts');
    rv.style.display = 'block';
  } else if (rv) {
    rv.style.display = 'none';
  }

  document.getElementById('end-prev').textContent = WA_DATA.navigation.prev.label;
  document.getElementById('end-prev').href        = WA_DATA.navigation.prev.url;
  document.getElementById('end-next').textContent = WA_DATA.navigation.next.label;
  document.getElementById('end-next').href        = WA_DATA.navigation.next.url;

  end.classList.add('active');
  majGuide();
}

// ── Event listeners statiques ─────────────────────────────────────────────

document.getElementById('gate-btn').addEventListener('click', checkCode);
document.getElementById('quiz-continue').addEventListener('click', closeQuizContinue);
document.getElementById('ig-modal-close').addEventListener('click', closeIgModal);
document.getElementById('ig-modal-back').addEventListener('click', closeIgModal);

// Event delegation pour les @mentions dynamiques
document.getElementById('messages-container').addEventListener('click', function (e) {
  var c = e.target.closest('[data-compte]');
  if (c) { ouvrirCompte(c.dataset.handle); return; }
  if (e.target.closest('[data-goto-compte]')) goToCompte();
});
// Bouton « Instaclasse » de l'écran de fin : au retour, on retrouve le bilan.
document.getElementById('end-prev').addEventListener('click', sauverPosition);
document.getElementById('cb-close').addEventListener('click', function () {
  document.getElementById('compte-overlay').style.display = 'none';
  if (reprendreApresCarte) {
    reprendreApresCarte = false;
    if (waitingTap && !attente) advance();
  }
});
document.getElementById('cb-see').addEventListener('click', function (e) {
  e.preventDefault();
  document.getElementById('compte-overlay').style.display = 'none';
  goToCompte();
});

// ── Démarrage ─────────────────────────────────────────────────────────────
init();
