// The zoomable street map with every lid. Loaded by prefectures.html the first
// time someone opens it, together with MapLibre.
//
// The map is drawn at a third of the screen's resolution and scaled back up, so
// it has the same 3px pixels as the rest of the app. Text would be unreadable
// that way, so pins and place names are normal elements in a layer on top.
window.LidMap = (function(){
  var PIXEL = 3;
  var COVER_ZOOM = 8; // from here on, markers show the lids' covers
  var MAIN_ISLANDS = [[129, 31], [146, 45.6]];
  // Rough outline of Japan, to leave out the names and borders of its neighbors
  var JAPAN = {type:'Polygon', coordinates:[[[122, 23], [155, 23], [155, 41], [145.9, 43.3], [145.4, 44.6], [142.5, 45.7], [140.5, 45.7],
    [138.5, 41], [133, 37.8], [130.3, 35.2], [128.9, 34.7], [127.5, 32], [122, 25.5], [122, 23]]]};
  var LIGHT = {land:'#efece3', coast:'#2b2020', road:'#ffffff', minor:'#fbfaf6', rail:'#8a8378', water:'#a8dcf5', park:'#a9d991', built:'#d8d2c4', regions:1, regionsNear:.3};
  var DARK = {land:'#262626', coast:'#000000', road:'#666666', minor:'#454545', rail:'#777777', water:'#17324a', park:'#2f4a2b', built:'#3a3a3a', regions:.8, regionsNear:.16};

  var lids = window.ALL_MANHOLES;
  var map, layer, card, status, onMove, onSelect, onTrip;
  var trip = [], tripLine = []; // the stops in order, and the places the route passes
  var markers = {}, names = {}, groups = {}, selected = null, you = null;

  function colors(){
    return document.documentElement.getAttribute('data-theme') === 'dark' ? DARK : LIGHT;
  }

  function tripShape(){
    return {type:'LineString', coordinates:tripLine.map(function(p){ return [p.lng, p.lat]; })};
  }

  function lineWidth(stops){
    return ['interpolate', ['exponential', 1.5], ['zoom']].concat(stops);
  }

  function mapStyle(){
    var c = colors();
    var regionColor = ['match', ['get', 'id']];
    window.JAPAN_MAP.regions.forEach(function(r){ regionColor.push(r.id, r.color); });
    regionColor.push(c.land);
    function road(id, classes, minzoom, width, color){
      return {id:id, type:'line', source:'streets', 'source-layer':'transportation', minzoom:minzoom,
        filter:['in', ['get', 'class'], ['literal', classes]],
        layout:{'line-cap':'square'}, paint:{'line-color':color, 'line-width':lineWidth(width)}};
    }
    return {
      version: 8,
      sources: {
        streets: {type:'vector', url:'https://tiles.openfreemap.org/planet'},
        regions: {type:'geojson', data:new URL('regions.json', document.baseURI).href},
        trip: {type:'geojson', data:tripShape()},
        abroad: {type:'geojson', data:{type:'Polygon', coordinates:[[[60, -20], [180, -20], [180, 75], [60, 75], [60, -20]], JAPAN.coordinates[0]]}}
      },
      layers: [
        {id:'land', type:'background', paint:{'background-color':c.land}},
        {id:'regions', type:'fill', source:'regions', paint:{'fill-antialias':false, 'fill-color':regionColor,
          'fill-opacity':['interpolate', ['linear'], ['zoom'], 8, c.regions, 13, c.regionsNear]}},
        {id:'borders', type:'line', source:'streets', 'source-layer':'boundary', filter:['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
          paint:{'line-color':c.coast, 'line-opacity':.45, 'line-width':3}},
        // Plain land over the neighboring countries, to hide their borders
        {id:'abroad', type:'fill', source:'abroad', paint:{'fill-antialias':false, 'fill-color':c.land}},
        {id:'parks', type:'fill', source:'streets', 'source-layer':'landcover', minzoom:11, filter:['in', ['get', 'class'], ['literal', ['wood', 'grass']]],
          paint:{'fill-antialias':false, 'fill-color':c.park, 'fill-opacity':.45}},
        // Under the sea, so only its land side shows: the data cuts the sea into
        // pieces, and their edges would show up as straight lines in the water
        {id:'coast', type:'line', source:'streets', 'source-layer':'water', filter:['==', ['get', 'class'], 'ocean'], paint:{'line-color':c.coast, 'line-width':6}},
        {id:'sea', type:'fill', source:'streets', 'source-layer':'water', paint:{'fill-antialias':false, 'fill-color':c.water}},
        {id:'rivers', type:'line', source:'streets', 'source-layer':'waterway', minzoom:9, paint:{'line-color':c.water, 'line-width':lineWidth([9, 3, 16, 9])}},
        {id:'buildings', type:'fill', source:'streets', 'source-layer':'building', minzoom:14, paint:{'fill-antialias':false, 'fill-color':c.built}},
        road('small-roads', ['minor', 'service', 'track'], 13, [13, 3, 18, 18], c.minor),
        {id:'rail', type:'line', source:'streets', 'source-layer':'transportation', minzoom:11, filter:['==', ['get', 'class'], 'rail'],
          paint:{'line-color':c.rail, 'line-width':3, 'line-dasharray':[3, 2]}},
        road('roads', ['secondary', 'tertiary'], 12, [12, 3, 18, 27], c.road),
        road('main-roads', ['trunk', 'primary'], 10, [10, 3, 18, 33], c.road),
        road('highways', ['motorway'], 7, [7, 3, 12, 5, 18, 33], c.road),
        {id:'trip-edge', type:'line', source:'trip', layout:{'line-join':'round'}, paint:{'line-color':'#2b2020', 'line-width':12}},
        {id:'trip', type:'line', source:'trip', layout:{'line-join':'round'}, paint:{'line-color':'#ee4b3a', 'line-width':6}},
        // Invisible: only used to work out which place names fit (see showNames)
        {id:'places', type:'symbol', source:'streets', 'source-layer':'place',
          filter:['all', ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'quarter', 'neighbourhood']]], ['within', JAPAN]],
          layout:{'text-field':['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font':['PokemonGB'],
            'text-size':13, 'text-padding':14, 'text-max-width':30, 'symbol-sort-key':['coalesce', ['get', 'rank'], 99]},
          paint:{'text-opacity':0}}
      ]
    };
  }

  // Lids whose markers would overlap at a whole zoom level, grouped. Each zoom level is
  // worked out once: a lid takes every ungrouped lid within reach. Stops of the trip
  // stay on their own, with their number, and show their cover when there is room.
  // Where they are packed together, only some have a number and the rest are dots.
  function groupsAt(zoom){
    if(groups[zoom]) return groups[zoom];
    var size = 512 * Math.pow(2, zoom);
    var reach = zoom >= COVER_ZOOM ? 78 : 58;
    var points = lids.map(function(m){
      var p = maplibregl.MercatorCoordinate.fromLngLat([m.lng, m.lat]);
      return {lid:m, x:p.x * size, y:p.y * size};
    });
    var result = [], stops = [];
    trip.forEach(function(m, i){ stops[i] = points.find(function(p){ return p.lid === m; }); });
    points = points.filter(function(p){ return stops.indexOf(p) === -1; });
    // The first and last stop get their number before the others
    var numbered = [];
    stops.slice(0, 1).concat(stops.slice(-1), stops).forEach(function(p){
      if(numbered.every(function(q){ return Math.hypot(p.x - q.x, p.y - q.y) > 34; })) numbered.push(p);
    });
    stops.forEach(function(p, i){
      var room = zoom >= COVER_ZOOM && stops.every(function(q){ return q === p || Math.hypot(p.x - q.x, p.y - q.y) > reach; });
      var dot = numbered.indexOf(p) === -1;
      result.push({covers:room, stop:i + 1, dot:dot, key:'stop' + (i + 1) + (room ? 'c' : dot ? 'd' : '') + p.lid.id, lids:[p.lid], at:{lng:p.lid.lng, lat:p.lid.lat}});
    });
    while(points.length){
      var first = points[0], near = [], rest = [];
      points.forEach(function(p){ (Math.hypot(p.x - first.x, p.y - first.y) <= reach ? near : rest).push(p); });
      points = rest;
      var x = 0, y = 0;
      near.forEach(function(p){ x += p.x / near.length; y += p.y / near.length; });
      var center = new maplibregl.MercatorCoordinate(x / size, y / size).toLngLat();
      var members = near.map(function(p){ return p.lid; });
      result.push({covers:zoom >= COVER_ZOOM, key:(zoom >= COVER_ZOOM ? 'c' : '') + members.map(function(m){ return m.id; }).join(), lids:members, at:center});
    }
    return groups[zoom] = result;
  }

  function place(item){
    var p = map.project(item.at);
    item.el.style.transform = 'translate(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px)';
  }

  function addItem(tag, className, at){
    var el = document.createElement(tag);
    el.className = className;
    layer.appendChild(el);
    return {el:el, at:at};
  }

  function drawMarker(item){
    var list = item.group.lids;
    var visited = list.filter(function(m){ return isVisited(m.id); }).length;
    var done = visited === list.length;
    var single = list.length === 1;
    var content = single ? icon(done ? 'ball' : 'pin') : list.length;
    var type = single ? 'lid-pin' : 'lid-group', stop = item.group.stop;
    if(stop){ type = item.group.dot ? 'trip-stop dot' : 'trip-stop'; content = item.group.dot ? '' : stop; }
    if(item.group.covers){
      type = 'lid-cover';
      if(!item.cover){
        // the ball shows until the cover has loaded on top of it
        item.el.innerHTML = icon('ball') + '<img ' + smallCoverAttrs(list[0]) + ' alt="" draggable="false"><span class="badge"></span>';
        item.cover = true;
      }
      var badge = item.el.querySelector('.badge');
      badge.hidden = single && !done && !stop;
      badge.innerHTML = stop || (single ? icon('ball') : list.length);
    } else {
      item.el.innerHTML = content;
    }
    item.el.className = type + (stop ? ' stop' : '') + (done ? ' visited' : '') + (single && selected === list[0] ? ' selected' : '');
    item.el.setAttribute('aria-label', (stop ? 'Stop ' + stop + ': ' : '') + (single ? list[0].name + ', ' + list[0].prefecture + (done ? ', visited' : '') :
      list.length + ' lids, ' + visited + ' visited. Zoom in'));
  }

  // Adds the markers on screen and removes the others
  function showMarkers(){
    var box = map.getContainer(), wanted = {};
    groupsAt(Math.floor(map.getZoom())).forEach(function(group){
      var p = map.project(group.at);
      if(p.x < -40 || p.y < -40 || p.x > box.clientWidth + 40 || p.y > box.clientHeight + 80) return;
      wanted[group.key] = true;
      if(markers[group.key]) return;
      var item = addItem('button', '', group.at);
      item.el.type = 'button';
      item.group = group;
      item.el.addEventListener('click', function(){ openGroup(group); });
      markers[group.key] = item;
      drawMarker(item);
    });
    Object.keys(markers).forEach(function(key){
      if(wanted[key]) return place(markers[key]);
      markers[key].el.remove();
      delete markers[key];
    });
  }

  function openGroup(group){
    if(group.lids.length === 1) return select(group.lids[0], true);
    fit(group.lids);
  }

  // Would this name run into a marker?
  function isCovered(text, at){
    var p = map.project(at), half = text.length * 5 + 24;
    return Object.keys(markers).some(function(key){
      var q = map.project(markers[key].at);
      var group = markers[key].group;
      var middle = group.covers ? q.y - 40 : group.lids.length === 1 ? q.y - 18 : q.y;
      return Math.abs(p.x - q.x) < half + (group.covers ? 14 : 0) && Math.abs(p.y - middle) < (group.covers ? 50 : 30);
    });
  }

  function showNames(){
    if(!map.getLayer('places')) return;
    var wanted = {};
    map.queryRenderedFeatures({layers:['places']}).forEach(function(f){
      var text = f.properties['name:en'] || f.properties['name:latin'] || f.properties.name;
      var at = f.geometry.coordinates;
      var key = text + at.map(function(n){ return n.toFixed(1); });
      if(wanted[key] || isCovered(text, at)) return;
      wanted[key] = true;
      if(names[key]) return;
      names[key] = addItem('div', 'place-name' + (f.properties.class === 'city' ? ' city' : ''), at);
      names[key].el.textContent = text;
      place(names[key]);
    });
    Object.keys(names).forEach(function(key){
      if(wanted[key]) return;
      names[key].el.remove();
      delete names[key];
    });
  }

  function redrawMarkers(){
    Object.keys(markers).forEach(function(key){ drawMarker(markers[key]); });
    if(selected) showCard();
  }

  function showCard(){
    var m = selected, visited = isVisited(m.id), added = inTrip(m.id);
    card.hidden = false;
    card.innerHTML = '<a class="lid-card-link" href="' + lidPath(m) + '"><img ' + coverAttrs(m, DEPLOYED) + ' style="background-image:url(' + smallCover(m) + ')" alt="' + m.name + ' manhole cover">' +
      '<strong>' + m.name + '</strong><small>' + m.prefecture + '</small></a>' +
      '<a class="detail-btn secondary" href="' + lidPath(m) + '">See details</a>' +
      '<button type="button" class="detail-btn ' + (visited ? 'visited' : 'primary') + '" data-visit>' +
      icon(visited ? 'check' : 'ball') + (visited ? 'Visited' : 'Mark visited') + '</button>' +
      '<button type="button" class="detail-btn ' + (added ? 'visited' : 'secondary') + '" data-trip>' +
      icon(added ? 'check' : 'route') + (added ? 'In your trip' : 'Add to trip') + '</button>' +
      '<button type="button" class="lid-card-close" data-close aria-label="Close">' + icon('close') + '</button>';
    placeCard();
  }

  // The preview stands on the lid's spot and moves with the map
  function placeCard(){
    if(!selected) return;
    var p = map.project([selected.lng, selected.lat]);
    card.style.transform = 'translate(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px) translate(-50%, -100%)';
  }

  function select(m, move){
    if(m) onSelect();
    selected = m;
    if(m) showCard(); else card.hidden = true;
    Object.keys(markers).forEach(function(key){ drawMarker(markers[key]); });
    if(m && move) map.easeTo({center:[m.lng, m.lat], offset:cardOffset(), duration:350});
    onMove();
  }

  // Puts the preview in the middle of the map, or of the part beside the trip
  function cardOffset(){
    return [panelWidth() / 2, Math.min(card.offsetHeight / 2 + 25, map.getContainer().clientHeight / 2 - 30)];
  }

  // Space the open trip panel takes from the map: its left side, or on phones its bottom
  function panelBox(){ return document.querySelector('.trip').getBoundingClientRect(); }
  function isSmall(){ return map.getContainer().clientWidth <= 700; }
  function panelWidth(){ return isSmall() ? 0 : panelBox().width; }

  function fit(list, instant, maxZoom){
    var bounds = new maplibregl.LngLatBounds();
    // The Ogasawara islands are in Tokyo, but 1,000 km out at sea
    var near = list.filter(function(m){ return !(m.lat < 30 && m.lng > 140); });
    (near.length ? near : list).forEach(function(m){ bounds.extend([m.lng, m.lat]); });
    var options = {padding:padding(), maxZoom:maxZoom || 17, animate:!instant};
    if(maxZoom){ options.linear = true; options.duration = 700; }
    map.fitBounds(bounds, options);
  }
  function padding(){
    return isSmall() ? {top:100, bottom:40 + panelBox().height, left:50, right:50} :
      {top:110, bottom:60, left:100 + panelWidth(), right:100};
  }

  function say(text){
    status.textContent = text;
    status.hidden = !text;
  }

  function locate(button){
    if(!navigator.geolocation) return say('Your browser cannot share your location.');
    button.disabled = true;
    navigator.geolocation.getCurrentPosition(function(pos){
      button.disabled = false;
      say('');
      var at = [pos.coords.longitude, pos.coords.latitude];
      if(you) you.el.remove();
      you = addItem('div', 'you', at);
      place(you);
      var inJapan = at[0] > 122 && at[0] < 154 && at[1] > 20 && at[1] < 46;
      if(!inJapan) return say('You are outside Japan, so there are no lids around you.');
      map.easeTo({center:at, zoom:Math.max(map.getZoom(), 11)});
    }, function(err){
      button.disabled = false;
      say(err.code === 1 ? 'Location is blocked. Allow it in your browser settings.' : 'Could not find your location. Please try again.');
    }, {timeout:15000, maximumAge:60000});
  }

  // Big pixels can only move 3px at a time, which makes slow drags look choppy.
  // So, like scrolling in old games, the map is drawn on the nearest whole pixel
  // and the finished picture slides by the remainder (at most half a pixel).
  // This wraps a MapLibre internal: check it when updating the library.
  function smoothPixels(){
    var painter = map.painter, render = painter.render, canvas = map.getCanvas();
    painter.render = function(){
      var real = painter.transform, size = 512 * Math.pow(2, real.zoom);
      var center = maplibregl.MercatorCoordinate.fromLngLat(real.center);
      var x = center.x * size, y = center.y * size;
      var snapX = Math.round(x / PIXEL) * PIXEL, snapY = Math.round(y / PIXEL) * PIXEL;
      var snapped = real.clone();
      snapped.setCenter(new maplibregl.MercatorCoordinate(snapX / size, snapY / size).toLngLat());
      painter.transform = snapped;
      try { render.apply(painter, arguments); } finally { painter.transform = real; }
      canvas.style.transform = 'translate(' + (snapX - x).toFixed(2) + 'px,' + (snapY - y).toFixed(2) + 'px)';
    };
  }

  // options.view: {center, zoom} to start from. options.onMove, onSelect, onTrip: called
  // when the view changes, a lid's preview opens, and a lid joins or leaves the trip
  function create(root, options){
    onMove = options.onMove;
    onSelect = options.onSelect;
    onTrip = options.onTrip;
    card = root.querySelector('.lid-card');
    status = root.querySelector('.street-status');
    map = new maplibregl.Map({
      container: root.querySelector('.street-canvas'),
      style: mapStyle(),
      pixelRatio: 1 / PIXEL,
      bounds: MAIN_ISLANDS,
      fitBoundsOptions: {padding:20},
      maxBounds: [[100, 5], [175, 58]],
      minZoom: 3, maxZoom: 18,
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
      attributionControl: false,
      fadeDuration: 0,
      clickTolerance: 8 // a slightly shaky click is still a click
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    if(options.view) map.jumpTo(options.view);
    smoothPixels();

    layer = document.createElement('div');
    layer.className = 'street-markers';
    map.getCanvasContainer().appendChild(layer);

    var lastNames = 0;
    map.on('render', function(){
      Object.keys(names).forEach(function(key){ place(names[key]); });
      if(performance.now() - lastNames > 200){ lastNames = performance.now(); showNames(); }
    });
    map.on('move', function(){
      showMarkers();
      placeCard();
      if(you) place(you);
    });
    map.on('resize', function(){ showMarkers(); placeCard(); });
    map.on('idle', showNames);
    map.on('moveend', function(){ onMove(); });
    map.on('error', function(e){ if(e.sourceId === 'streets') say('Some of the map could not load. Check your connection.'); });
    map.on('dragstart', function(){ say(''); });
    map.on('click', function(e){ if(!e.originalEvent.target.closest('button')) select(null); });
    showMarkers();

    root.addEventListener('click', function(e){
      var button = e.target.closest('button');
      if(!button) return;
      if(button.dataset.zoom) map.zoomTo(Math.round(map.getZoom()) + Number(button.dataset.zoom));
      if('locate' in button.dataset) locate(button);
      if('close' in button.dataset) select(null);
      if('visit' in button.dataset){ toggleVisited(selected.id); redrawMarkers(); card.querySelector('[data-visit]').focus(); }
      if('trip' in button.dataset){ toggleTrip(selected.id); onTrip(); showCard(); card.querySelector('[data-trip]').focus(); }
    });
    // The colors follow the light/dark switch
    new MutationObserver(function(){ map.setStyle(mapStyle()); })
      .observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  }

  return {
    create: create,
    resize: function(){ map.resize(); },
    refresh: redrawMarkers,
    showLid: function(m){
      map.jumpTo({center:[m.lng, m.lat], zoom:14});
      select(m, false);
      map.panBy(cardOffset().map(function(n){ return -n; }), {animate:false});
    },
    showLids: function(list){ select(null); fit(list, true); },
    select: function(m){ select(m, false); },
    goTo: function(m){
      select(m, false);
      map.easeTo({center:[m.lng, m.lat], zoom:Math.max(map.getZoom(), 13), offset:cardOffset(), duration:600});
    },
    showPlaces: function(places){ if(places.length) fit(places, false, 14); },
    drawTrip: function(stops, line){
      trip = stops;
      tripLine = line;
      groups = {};
      showMarkers();
      var draw = function(){ map.getSource('trip').setData(tripShape()); };
      if(map.getSource('trip')) draw(); else map.once('style.load', draw);
    },
    state: function(){ return {center:map.getCenter().toArray(), zoom:map.getZoom(), lid:selected && selected.id}; }
  };
})();
