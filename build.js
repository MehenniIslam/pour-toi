// Fabrique la version « en ligne » du site, verrouillée par le lien secret.
//
//   node build.js
//
// Tout le site (textes, photos, code) est chiffré dans docs/coffre.bin.
// La clé n'est QUE dans le lien (après le #) : sans le lien, la page affiche
// « site privé » et personne ne peut lire le contenu, même en fouillant le code.
// La clé est gardée dans cle-secrete.txt pour que le lien ne change jamais.
// Ne mets jamais le dossier source/ ni cle-secrete.txt sur GitHub (.gitignore s'en occupe).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Mets ici l'adresse du site une fois en ligne (avec le / à la fin)
const ADRESSE_EN_LIGNE = 'https://mehenniislam.github.io/pour-toi/';

const ICI = __dirname;
const SOURCE = path.join(ICI, 'source');
const SORTIE = path.join(ICI, 'docs');
const FICHIER_CLE = path.join(ICI, 'cle-secrete.txt');
const lire = (f) => fs.readFileSync(path.join(SOURCE, f), 'utf8');

// 1) la clé secrète (créée une seule fois)
let cle;
if (fs.existsSync(FICHIER_CLE)) {
  cle = Buffer.from(fs.readFileSync(FICHIER_CLE, 'utf8').trim(), 'base64url');
} else {
  cle = crypto.randomBytes(16);
  fs.writeFileSync(FICHIER_CLE, cle.toString('base64url') + '\n');
  console.log('Nouvelle clé secrète créée (cle-secrete.txt).');
}

// 2) tout le site dans une seule page
const html = lire('index.html')
  .replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)">/g, (_, f) => '<style>' + lire(f) + '</style>')
  .replace(/<script src="(?!https?:)([^"]+)"><\/script>/g, (_, f) => '<script>' + lire(f).replace(/<\/script/gi, '<\\/script') + '</script>');

// 3) les photos (chacune n'est stockée qu'une fois)
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
const img = {};
const dossierImages = path.join(SOURCE, 'images');
if (fs.existsSync(dossierImages)) {
  for (const f of fs.readdirSync(dossierImages)) {
    const ext = path.extname(f).toLowerCase();
    if (!MIME[ext]) continue;
    const nom = 'images/' + f;
    if (!html.includes(nom)) { console.log('  (photo pas utilisée dans le site : ' + nom + ')'); continue; }
    const octets = fs.readFileSync(path.join(dossierImages, f));
    if (octets.length > 700 * 1024) console.warn('  attention : ' + nom + ' est lourde (' + Math.round(octets.length / 1024) + ' Ko)');
    img[nom] = 'data:' + MIME[ext] + ';base64,' + octets.toString('base64');
  }
}
const manquantes = [...new Set(html.match(/images\/[\w.-]+\.(?:jpe?g|png|webp|gif)/gi) || [])].filter((n) => !img[n]);
if (manquantes.length) console.log('  photos pas encore ajoutées (cadre vide) : ' + manquantes.join(', '));

// 4) chiffrement (AES-GCM)
const iv = crypto.randomBytes(12);
const chiffreur = crypto.createCipheriv('aes-128-gcm', cle, iv);
const donnees = Buffer.concat([chiffreur.update(JSON.stringify({ html, img }), 'utf8'), chiffreur.final(), chiffreur.getAuthTag()]);

fs.mkdirSync(SORTIE, { recursive: true });
fs.writeFileSync(path.join(SORTIE, 'coffre.bin'), Buffer.concat([iv, donnees]));
fs.writeFileSync(path.join(SORTIE, 'index.html'), PORTE());
fs.writeFileSync(path.join(SORTIE, '.nojekyll'), '');

const k = cle.toString('base64url');
const lien = (ADRESSE_EN_LIGNE || 'https://<adresse-du-site>/') + '#' + k;
fs.writeFileSync(path.join(ICI, 'LIEN-SECRET.txt'),
  'Lien secret à envoyer (ne le donne à personne d’autre) :\n' + lien + '\n\n' +
  'Pour tester sur ton PC (serveur local lancé) :\nhttp://localhost:8123/docs/#' + k + '\n\n' +
  'Aperçu avec toutes les cases ouvertes (pour toi) : ajoute ?apercu avant le #\n');
console.log('\nOK : docs/ est prêt (' + Math.round((iv.length + donnees.length) / 1024) + ' Ko chiffrés).');
console.log('Lien secret : ' + lien);
console.log('(aussi écrit dans LIEN-SECRET.txt)\n');

// ---------------------------------------------------------------
// La « porte » : la seule page lisible sans la clé.
function PORTE() {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f6eee3">
<title>Pour toi</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,700;0,9..144,900;1,9..144,400;1,9..144,700;1,9..144,900&display=swap" rel="stylesheet">
<style>
  html,body{margin:0;height:100%}
  body{display:grid;place-items:center;background:#f6eee3;color:#2a1b18;font-family:Fraunces,Georgia,serif;text-align:center;padding:1.5rem;box-sizing:border-box}
  .porte{max-width:26rem}
  .cadenas{width:96px;height:auto;animation:secoue 3.5s ease-in-out infinite;transform-origin:50% 0}
  h1{font-weight:900;font-style:italic;font-size:clamp(2.2rem,9vw,3.2rem);line-height:1;margin:1.2rem 0 .5rem}
  p{font-family:Caveat,'Segoe Print',cursive;font-size:1.7rem;line-height:1.2;margin:0;color:#6e5852}
  .attente svg{width:46px;height:42px;fill:#c1121f;stroke:#2a1b18;stroke-width:2;animation:bat 1s ease-in-out infinite}
  [hidden]{display:none!important}
  @keyframes secoue{0%,88%,100%{transform:none}91%{transform:rotate(-8deg)}94%{transform:rotate(7deg)}97%{transform:rotate(-3deg)}}
  @keyframes bat{0%,100%{transform:scale(1)}20%{transform:scale(1.15)}40%{transform:scale(.97)}}
</style>
</head>
<body>
<div class="attente" id="attente"><svg viewBox="0 0 32 29"><path d="M16 28.5S1 19.6 1 9.2C1 4.6 4.6 1 9 1c3 0 5.6 1.7 7 4.2C17.4 2.7 20 1 23 1c4.4 0 8 3.6 8 8.2 0 10.4-15 19.3-15 19.3z"/></svg></div>
<main class="porte" id="porte" hidden>
  <svg class="cadenas" viewBox="0 0 64 78" aria-hidden="true">
    <path d="M16 34V22a16 16 0 0 1 32 0v12" fill="none" stroke="#2a1b18" stroke-width="7" stroke-linecap="round"/>
    <rect x="5" y="32" width="54" height="42" rx="8" fill="#c1121f" stroke="#2a1b18" stroke-width="4"/>
    <path d="M32 64s-11-6.5-11-14.2c0-3.4 2.6-6 5.8-6 2.2 0 4.1 1.2 5.2 3.1 1-1.9 3-3.1 5.2-3.1 3.2 0 5.8 2.6 5.8 6C43 57.5 32 64 32 64z" fill="#fffaf3" stroke="#2a1b18" stroke-width="2.5"/>
  </svg>
  <h1>Ce site est privé.</h1>
  <p id="texte">Sans le bon lien, tu rentres pas.</p>
</main>
<script>
(function () {
  var attente = document.getElementById('attente');
  function fermer(msg) {
    attente.hidden = true;
    document.getElementById('porte').hidden = false;
    if (msg) document.getElementById('texte').textContent = msg;
  }
  var k = location.hash.slice(1);
  if (!k) return fermer();
  if (!window.crypto || !crypto.subtle) return fermer('Ouvre ce lien dans Safari ou Chrome.');
  try {
    var b64 = k.replace(/-/g, '+').replace(/_/g, '/');
    b64 += '===='.slice(0, (4 - b64.length % 4) % 4);
    var brut = Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); });
  } catch (e) { return fermer(); }
  Promise.all([
    crypto.subtle.importKey('raw', brut, 'AES-GCM', false, ['decrypt']),
    fetch('coffre.bin', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r; return r.arrayBuffer(); })
  ]).then(function (res) {
    var tout = new Uint8Array(res[1]);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: tout.slice(0, 12) }, res[0], tout.slice(12));
  }).then(function (clair) {
    var p = JSON.parse(new TextDecoder().decode(clair));
    var html = p.html;
    Object.keys(p.img).forEach(function (nom) { html = html.split(nom).join(p.img[nom]); });
    document.open();
    document.write(html);
    document.close();
  }).catch(function () { fermer(); });
})();
</script>
</body>
</html>
`;
}
