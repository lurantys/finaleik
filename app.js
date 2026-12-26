function qs(s){return document.querySelector(s)}
function qsa(s){return document.querySelectorAll(s)}
function byId(s){return document.getElementById(s)}

// Pixel icons. # = outline, r = red, y = yellow, w = white.
// Single-color icons follow the text color; multicolor ones keep a dark outline.
var ICONS = {
  ball: ['....####....','..##rrrr##..','.#rrrrrrrr#.','.#rrrrrrrr#.','#rrrr##rrrr#','#####ww#####','#####ww#####','#wwww##wwww#','.#wwwwwwww#.','.#wwwwwwww#.','..##wwww##..','....####....'],
  pin: ['....####....','..##rrrr##..','..#rrrrrr#..','.#rrr##rrr#.','.#rr#ww#rr#.','.#rr#ww#rr#.','.#rrr##rrr#.','..#rrrrrr#..','...#rrrr#...','...#rrrr#...','....#rr#....','.....##.....'],
  bag: ['....####....','...#....#...','..########..','.#yyyyyyyy#.','.#yyyyyyyy#.','.##########.','.#yyy##yyy#.','.#yyy##yyy#.','.#yyyyyyyy#.','.#yyyyyyyy#.','.#yyyyyyyy#.','..########..'],
  dex: ['.##########.','#rrrrrrrrrr#','#rwwryrrrrr#','#rwwrrrrrrr#','#rrrrrrrrrr#','#r########r#','#r#wwwwww#r#','#r#wwwwww#r#','#r#wwwwww#r#','#r########r#','#rrrrrrrrrr#','.##########.'],
  search: ['...####.....','.##....##...','.#......#...','#........#..','#........#..','#........#..','#........#..','.#......#...','.##....###..','...####.###.','.........###','..........#.'],
  check: ['............','..........##','.........###','........###.','.......###..','##....###...','###..###....','.######.....','..####......','...##.......','............','............'],
  back: ['............','.....##.....','....###.....','...###......','..###.......','.###########','.###########','..###.......','...###......','....###.....','.....##.....','............'],
  out: ['.....#######','.....#######','.........###','........####','.......###.#','##....###...','##...###....','##..###.....','##...#...##.','##.......##.','###########.','###########.'],
  close: ['............','.##......##.','.###....###.','..###..###..','...######...','....####....','....####....','...######...','..###..###..','.###....###.','.##......##.','............'],
  trash: ['....####....','....#..#....','############','............','.##########.','.#.##.##.##.','.#.##.##.##.','.#.##.##.##.','.#.##.##.##.','.#.##.##.##.','.##########.','..########..']
};
var ICON_COLORS = {'#':'#2b2020', r:'#ee4b3a', y:'#ffd84d', w:'#fff'};

function icon(name){
  var paths = {};
  ICONS[name].forEach(function(row, y){
    row.split('').forEach(function(c, x){
      if(c !== '.') paths[c] = (paths[c] || '') + 'M'+x+' '+y+'h1v1h-1z';
    });
  });
  return '<svg class="icon" viewBox="0 0 12 12" aria-hidden="true">' +
    Object.keys(paths).map(function(c, i, all){
      return '<path fill="'+(all.length === 1 ? 'currentColor' : ICON_COLORS[c])+'" d="'+paths[c]+'"/>';
    }).join('') + '</svg>';
}
qsa('[data-icon]').forEach(function(el){ el.outerHTML = icon(el.dataset.icon); });

function getUrlParam(name){
  var p = new URLSearchParams(window.location.search);
  return p.get(name);
}

function getManholeById(id){
  return window.ALL_MANHOLES.find(function(m){return m.id == id});
}

function getPrefectures(){
  var map = {};
  window.ALL_MANHOLES.forEach(function(m){
    if(!map[m.prefecture]) map[m.prefecture] = [];
    map[m.prefecture].push(m);
  });
  return Object.keys(map).sort().map(function(name){
    return {name:name,list:map[name],count:map[name].length};
  });
}

function getVisited(){
  var v = localStorage.getItem('v');
  return v ? JSON.parse(v) : [];
}
function toggleVisited(id){
  var v = getVisited();
  var i = v.indexOf(String(id));
  if(i === -1) v.push(String(id)); else v.splice(i, 1);
  localStorage.setItem('v', JSON.stringify(v));
}
function isVisited(id){
  return getVisited().indexOf(String(id)) !== -1;
}

// "Farfetch'd", "farfetchd" and "Flabébé", "flabebe" should all match
function searchKey(text){
  return text.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Distance in km between two points (haversine)
function distanceKm(lat1, lng1, lat2, lng2){
  var rad = Math.PI / 180;
  var a = Math.pow(Math.sin((lat2 - lat1) * rad / 2), 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.pow(Math.sin((lng2 - lng1) * rad / 2), 2);
  return 12742 * Math.asin(Math.sqrt(a));
}
function formatKm(km){
  if(km < 1) return Math.round(km * 1000) + ' m away';
  return (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-US')) + ' km away';
}

// Up to `count` lids within `maxKm` of a given one, nearest first
function nearbyLids(lid, count, maxKm){
  return window.ALL_MANHOLES.filter(function(m){ return m.id !== lid.id; })
    .map(function(m){ return {lid:m, km:distanceKm(lid.lat, lid.lng, m.lat, m.lng)}; })
    .filter(function(n){ return n.km <= maxKm; })
    .sort(function(a, b){ return a.km - b.km; })
    .slice(0, count);
}

// Covers are ~150 KB PNGs. Once deployed, Vercel serves them as ~30 KB WebPs
// (see vercel.json) and sw.js keeps them on the device. Locally, or if that
// fails, the original is used.
var DEPLOYED = window.location.protocol === 'https:' &&
  ['localhost', '127.0.0.1'].indexOf(window.location.hostname) === -1;

function coverAttrs(m){
  if(!DEPLOYED) return 'src="'+m.image+'" decoding="async"';
  return 'src="/_vercel/image?url='+encodeURIComponent(m.image)+'&amp;w=384&amp;q=75" decoding="async"' +
    ' onerror="this.onerror=null;this.src=\''+m.image+'\'"';
}

if(DEPLOYED && 'serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').catch(function(){});
}

// Browsers may show the page exactly as it was left when the user comes back to
// it, so anything that depends on visited lids has to be drawn again
function onReturn(update){
  window.addEventListener('pageshow', function(e){ if(e.persisted) update(); });
}

// getNotes (optional) returns extra lines to show on a lid's card
function renderGrid(container, list, getNotes){
  var visited = getVisited();
  container.innerHTML = list.map(function(m){
    var v = visited.indexOf(String(m.id)) !== -1;
    return '<a class="card'+(v?' visited':'')+'" href="detail.html?id='+m.id+'">' +
      (v?'<span class="caught" role="img" aria-label="Visited">'+icon('ball')+'</span>':'') +
      '<img loading="lazy" '+coverAttrs(m)+' alt="">' +
      '<div class="info"><div class="name">'+m.name+'</div>' +
      '<div class="pref">'+m.prefecture+'</div>' +
      (getNotes ? getNotes(m).map(function(n){return '<div class="note">'+n+'</div>'}).join('') : '') +
      '</div></a>';
  }).join('');
}

function renderStats(el, filtered, total){
  el.textContent = filtered + ' of ' + total + ' (' + getVisited().length + ' visited)';
}

// Prefecture filter dropdown builder
function buildPrefFilter(select, selected){
  select.innerHTML = '<option value="">All Prefectures</option>' +
    getPrefectures().map(function(p){
      var s = p.name === selected ? ' selected' : '';
      return '<option value="'+p.name+'"'+s+'>'+p.name+' ('+p.count+')</option>';
    }).join('');
}

// Theme toggle
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  var el = byId('themeToggle');
  if (el) el.querySelector('img').src = theme === 'dark' ? 'assets/lightmode.png' : 'assets/darkmode.png';
}

function toggleTheme() {
  var current = document.documentElement.getAttribute('data-theme') || 'light';
  setTheme(current === 'dark' ? 'light' : 'dark');
}

(function() {
  var saved = localStorage.getItem('theme') || 'light';
  setTheme(saved);
  var el = byId('themeToggle');
  if (el) el.addEventListener('click', toggleTheme);
})();
