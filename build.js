// Builds the site into dist/: copies the files, writes one page per lid from
// lid.html, and lists every page in sitemap.xml. Run with: node build.js
var fs = require('fs');
var path = require('path');
var shared = require('./shared.js');

// The site's address. Change it here when it moves to another domain.
var SITE = 'https://meguri-murex.vercel.app';
var OUT = path.join(__dirname, 'dist');
var STATIC = ['data.js', 'shared.js', 'app.js', 'lid.js', 'lidmap.js', 'route.js', 'trip.js', 'map.js', 'regions.json', 'sw.js',
  'style.css', 'fonts.css', 'fonts', 'covers', 'assets', 'vendor'];
var PAGES = ['index.html', 'prefectures.html', 'collection.html', 'about.html', 'detail.html'];
// Vercel sets VERCEL while building. Its smaller covers only exist there.
var ON_VERCEL = !!process.env.VERCEL;

global.window = {};
require('./data.js');
var lids = window.ALL_MANHOLES;

function read(file){ return fs.readFileSync(path.join(__dirname, file), 'utf8'); }
function write(file, text){
  var target = path.join(OUT, file);
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, text);
}
function escapeHtml(text){
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
// Replaces each {{key}}, and stops the build if one has no value
function fill(template, values){
  return template.replace(/\{\{(\w+)\}\}/g, function(match, key){
    if(values[key] === undefined) throw new Error('No value for ' + match);
    return values[key];
  });
}

// Up to 6 lids within 100 km, nearest first. A few remote islands have none.
function nearbyLids(lid){
  return lids.filter(function(m){ return m !== lid; })
    .map(function(m){ return {lid:m, km:shared.distanceKm(lid.lat, lid.lng, m.lat, m.lng)}; })
    .filter(function(n){ return n.km <= 100; })
    .sort(function(a, b){ return a.km - b.km; })
    .slice(0, 6);
}

function sentenceList(items){
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

function lidPage(template, m){
  var nearby = nearbyLids(m);
  // Some towns have several lids: name the Pokemon too, to tell them apart
  var shares = lids.some(function(o){ return o !== m && o.name === m.name && o.prefecture === m.prefecture; });
  return fill(template, {
    id: m.id,
    name: escapeHtml(m.name),
    prefecture: escapeHtml(m.prefecture),
    shareTitle: escapeHtml(m.name + ' Poké Lid in ' + m.prefecture + (shares ? ': ' + m.pokemon.join(', ') : '') + ' | Meguri'),
    description: escapeHtml('The ' + m.name + ' Poké Lid in ' + m.prefecture + ', Japan, features ' + sentenceList(m.pokemon) + '. See its exact location' + (nearby.length ? ' and other lids nearby.' : '.')),
    url: SITE + shared.lidPath(m),
    image: escapeHtml(m.image),
    cover: shared.coverAttrs(m, ON_VERCEL),
    smallCover: shared.smallCover(m),
    position: m.lat + ',' + m.lng,
    pokemon: m.pokemon.map(function(name){
      return '<li><a href="/index.html?q=' + encodeURIComponent(name) + '">' + escapeHtml(name) + '</a></li>';
    }).join(''),
    nearby: nearby.length ? '<section class="nearby"><h2 class="page-title">Nearby lids</h2><div id="nearby" class="nearby-grid">' +
      nearby.map(function(n){ return shared.lidCard(n.lid, ON_VERCEL, [shared.formatKm(n.km)]); }).join('') + '</div></section>' : ''
  });
}

fs.rmSync(OUT, {recursive:true, force:true});
fs.mkdirSync(OUT);
STATIC.forEach(function(file){ fs.cpSync(path.join(__dirname, file), path.join(OUT, file), {recursive:true}); });
PAGES.forEach(function(file){ write(file, fill(read(file), {site:SITE})); });

var template = read('lid.html');
lids.forEach(function(m){ write(shared.lidPath(m) + '/index.html', lidPage(template, m)); });

var urls = ['/', '/prefectures.html', '/about.html'].concat(lids.map(shared.lidPath));
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(function(url){ return '  <url><loc>' + SITE + url + '</loc></url>\n'; }).join('') + '</urlset>\n');
write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + '/sitemap.xml\n');

console.log('Built ' + lids.length + ' lid pages into dist/');
