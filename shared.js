// Helpers used both by the pages and by build.js, which writes the lid pages.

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
  plus: ['............','.....##.....','.....##.....','.....##.....','.....##.....','.##########.','.##########.','.....##.....','.....##.....','.....##.....','.....##.....','............'],
  minus: ['............','............','............','............','............','.##########.','.##########.','............','............','............','............','............'],
  target: ['.....##.....','.....##.....','...######...','..##....##..','..#......#..','###..##..###','###..##..###','..#......#..','..##....##..','...######...','.....##.....','.....##.....'],
  route: ['.######.....','##....##....','.#.....#....','......##....','..#####.....','.##.........','.#..........','.##......##.','..##########','.......#####','.........##.','............'],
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


// "Kochi", "Sakawa", 495 -> "/lids/kochi/sakawa-495"
function slug(text){
  return text.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function lidPath(m){
  return '/lids/' + slug(m.prefecture) + '/' + slug(m.name) + '-' + m.id;
}

// optimized: use Vercel's smaller WebP, and the original if that fails
function coverAttrs(m, optimized){
  if(!optimized) return 'src="'+m.image+'" decoding="async"';
  return 'src="/_vercel/image?url='+encodeURIComponent(m.image)+'&amp;w=384&amp;q=75" decoding="async"' +
    ' onerror="this.onerror=null;this.src=\''+m.image+'\'"';
}

// The 128px copy of a cover made by covers.py: about 7 KB, and on our own site.
// "https://.../5dba_m.png" -> "/covers/5dba_m.webp"
function smallCover(m){
  return '/covers/' + m.image.split('/').pop().replace(/\.\w+$/, '') + '.webp';
}
// For covers shown small. A new lid may not have its copy yet: use the original
function smallCoverAttrs(m){
  return 'src="'+smallCover(m)+'" decoding="async" onerror="this.onerror=null;this.src=\''+m.image+'\'"';
}

function lidCard(m, optimized, notes, deferImage){
  // Static nearby cards still work without JavaScript.
  var attrs = coverAttrs(m, optimized);
  if(deferImage) attrs = attrs.replace(/^src=/, 'data-src=');
  return '<a class="card" data-id="'+m.id+'" href="'+lidPath(m)+'">' +
    '<img loading="lazy" data-small="'+smallCover(m)+'" '+attrs+' alt="">' +
    '<div class="info"><div class="name">'+m.name+'</div>' +
    '<div class="pref">'+m.prefecture+'</div>' +
    notes.map(function(n){return '<div class="note">'+n+'</div>'}).join('') +
    '</div></a>';
}

if(typeof module !== 'undefined'){
  module.exports = {icon:icon, distanceKm:distanceKm, formatKm:formatKm, lidPath:lidPath, coverAttrs:coverAttrs, smallCover:smallCover, lidCard:lidCard};
}
