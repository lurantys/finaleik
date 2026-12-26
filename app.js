function qs(s){return document.querySelector(s)}
function qsa(s){return document.querySelectorAll(s)}
function byId(s){return document.getElementById(s)}

qsa('[data-icon]').forEach(function(el){ el.outerHTML = icon(el.dataset.icon); });

function getUrlParam(name){
  var p = new URLSearchParams(window.location.search);
  return p.get(name);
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

// The trip: ids of its stops, the stop to start from ('' = any, 'here' = the
// visitor's location) and whether it ends where it started
function getTrip(){
  var t = localStorage.getItem('trip');
  return t ? JSON.parse(t) : {stops:[], start:'', loop:false};
}
function changeTrip(change){
  var trip = getTrip();
  change(trip);
  localStorage.setItem('trip', JSON.stringify(trip));
}
function toggleTrip(id){
  id = Number(id);
  changeTrip(function(trip){
    var i = trip.stops.indexOf(id);
    if(i === -1) trip.stops.push(id); else trip.stops.splice(i, 1);
    if(trip.stops.indexOf(trip.start) === -1 && trip.start !== 'here') trip.start = '';
  });
}
function inTrip(id){
  return getTrip().stops.indexOf(Number(id)) !== -1;
}

// "Farfetch'd", "farfetchd" and "Flabébé", "flabebe" should all match
function searchKey(text){
  return text.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Covers are ~150 KB PNGs. Once deployed, Vercel serves them as ~30 KB WebPs
// (see vercel.json) and sw.js keeps them on the device. Locally the original is used.
var DEPLOYED = window.location.protocol === 'https:' &&
  ['localhost', '127.0.0.1'].indexOf(window.location.hostname) === -1;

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
  container.querySelectorAll('img[data-small]').forEach(function(img){ nearScreen.unobserve(img); });
  container.innerHTML = list.map(function(m){
    return lidCard(m, DEPLOYED, getNotes ? getNotes(m) : [], true);
  }).join('');
  showVisited(container, true);
  showSmallCovers(container);
}

// Puts the small cover behind the full one, to look at while that loads or if it fails. Only for
// cards on or near the screen, so long lists don't load hundreds at once.
var nearScreen = new IntersectionObserver(function(entries){
  entries.forEach(function(entry){
    if(!entry.isIntersecting || !entry.target.isConnected) return;
    nearScreen.unobserve(entry.target);
    if(entry.target.dataset.src) entry.target.src = entry.target.dataset.src;
    if(!entry.target.naturalWidth) entry.target.style.backgroundImage = 'url(' + entry.target.dataset.small + ')';
  });
}, {rootMargin:'180px'});
function showSmallCovers(container){
  container.querySelectorAll('img[data-small]').forEach(function(img){ nearScreen.observe(img); });
}

// Adds or removes the "visited" badge on the lid cards inside a container
function showVisited(container, fresh){
  var visited = new Set(getVisited());
  if(fresh && !visited.size) return;
  container.querySelectorAll('.card').forEach(function(card){
    var v = visited.has(card.dataset.id);
    var badge = card.querySelector('.caught');
    card.classList.toggle('visited', v);
    if(v && !badge) card.insertAdjacentHTML('afterbegin', '<span class="caught" role="img" aria-label="Visited">'+icon('ball')+'</span>');
    if(!v && badge) badge.remove();
  });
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
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  var el = byId('themeToggle');
  if (el) el.querySelector('img').src = theme === 'dark' ? '/assets/lightmode.png' : '/assets/darkmode.png';
}

function toggleTheme() {
  var current = document.documentElement.getAttribute('data-theme') || 'light';
  var theme = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', theme);
  applyTheme(theme);
}

(function() {
  function syncTheme(){ applyTheme(localStorage.getItem('theme') || 'light'); }
  syncTheme();
  onReturn(syncTheme);
  window.addEventListener('storage', function(e){
    if(e.key === 'theme' || e.key === null) syncTheme();
  });
  var el = byId('themeToggle');
  if (el) el.addEventListener('click', toggleTheme);
})();
