// Finds a short order to visit a list of places in (the "traveling salesman
// problem"). Used by the trip planner, and tested by tests/route.test.js.
//
// Up to 12 stops the answer is the best one there is. Beyond that, checking
// everything takes too long, so a good route is built and then improved.
(function(root){
  var EXACT_LIMIT = 13; // places, counting the extra one described below
  var MUST = 1e6;       // km, a discount no real detour can beat

  // points: [{lat, lng}]. options.start: index to start from, if it matters.
  // options.loop: come back to the start. Returns the indexes in visiting order.
  function shortestRoute(points, distance, options){
    var n = points.length, start = options && options.start, loop = !!(options && options.loop);
    var fixed = start !== undefined && start !== null;
    if(n < 2) return points.map(function(p, i){ return i; });

    var d = points.map(function(a){
      return points.map(function(b){ return distance(a.lat, a.lng, b.lat, b.lng); });
    });
    // Everything below works on round trips. For a one-way trip, add an imaginary
    // place that is 0 km from all others: cutting the loop there leaves the best
    // one-way route. A fixed start is pulled next to it by a huge discount.
    if(!loop){
      d.forEach(function(row, i){ row.push(fixed && i === start ? -MUST : 0); });
      d.push(d.map(function(row){ return row[n]; }).concat(0));
    }

    var tour = d.length <= EXACT_LIMIT ? exact(d) : improved(d, n);

    var first = tour.indexOf(loop ? (fixed ? start : 0) : n);
    tour = tour.slice(first).concat(tour.slice(0, first));
    if(loop) return tour;
    tour.shift();
    if(fixed && tour[0] !== start) tour.reverse();
    return tour;
  }

  // Held-Karp: the shortest way to visit each set of places and end at each of
  // them, built up from smaller sets. The last place is where the loop begins.
  function exact(d){
    var n = d.length - 1, home = n, sets = 1 << n;
    var best = new Float64Array(sets * n).fill(Infinity), from = new Int8Array(sets * n).fill(-1);
    for(var i = 0; i < n; i++) best[(1 << i) * n + i] = d[home][i];
    for(var set = 1; set < sets; set++){
      for(var end = 0; end < n; end++){
        var km = best[set * n + end];
        if(km === Infinity) continue;
        for(var next = 0; next < n; next++){
          if(set & (1 << next)) continue;
          var to = (set | (1 << next)) * n + next;
          if(km + d[end][next] < best[to]){ best[to] = km + d[end][next]; from[to] = end; }
        }
      }
    }
    var all = sets - 1, last = 0;
    for(var j = 1; j < n; j++){
      if(best[all * n + j] + d[j][home] < best[all * n + last] + d[last][home]) last = j;
    }
    var tour = [home];
    while(last !== -1){
      tour.push(last);
      var before = from[all * n + last];
      all ^= 1 << last;
      last = before;
    }
    return tour;
  }

  // Always go to the closest place left, from a few different beginnings, then
  // untangle each of those routes and keep the shortest
  function improved(d, n){
    var tries = Math.max(1, Math.min(n, Math.floor(600 / n)));
    var best, bestKm = Infinity;
    for(var t = 0; t < tries; t++){
      var tour = nearestFirst(d, n, Math.floor(t * n / tries));
      if(d.length > n) tour.push(n);
      var changed = true;
      while(changed){
        changed = uncross(tour, d);
        changed = moveStops(tour, d) || changed;
      }
      var km = tour.reduce(function(sum, p, i){ return sum + d[p][tour[(i + 1) % tour.length]]; }, 0);
      if(km < bestKm){ bestKm = km; best = tour; }
    }
    return best;
  }

  function nearestFirst(d, n, first){
    var tour = [first], left = [];
    for(var i = 0; i < n; i++) if(i !== first) left.push(i);
    while(left.length){
      var here = d[tour[tour.length - 1]], next = 0;
      left.forEach(function(p, i){ if(here[p] < here[left[next]]) next = i; });
      tour.push(left.splice(next, 1)[0]);
    }
    return tour;
  }

  // 2-opt: when two legs cross, reversing the part between them is shorter
  function uncross(tour, d){
    var n = tour.length, changed = false;
    for(var i = 0; i < n - 2; i++){
      for(var j = i + 2; j < n; j++){
        if(i === 0 && j === n - 1) continue;
        var a = tour[i], b = tour[i + 1], c = tour[j], e = tour[(j + 1) % n];
        if(d[a][c] + d[b][e] - d[a][b] - d[c][e] > -1e-6) continue;
        for(var x = i + 1, y = j; x < y; x++, y--){ var swap = tour[x]; tour[x] = tour[y]; tour[y] = swap; }
        changed = true;
      }
    }
    return changed;
  }

  // Or-opt: move 1 to 3 stops in a row to a better place in the route
  function moveStops(tour, d){
    var n = tour.length, changed = false;
    for(var size = 1; size <= 3; size++){
      for(var i = 0; i + size <= n; i++){
        var part = tour.slice(i, i + size), rest = tour.slice(0, i).concat(tour.slice(i + size));
        var m = rest.length, first = part[0], last = part[size - 1];
        var a = rest[(i - 1 + m) % m], b = rest[i % m];
        var saved = d[a][first] + d[last][b] - d[a][b];
        var bestCost = saved - 1e-6, at = -1, flip = false;
        for(var j = 0; j < m; j++){
          var p = rest[j], q = rest[(j + 1) % m];
          var same = d[p][first] + d[last][q] - d[p][q], turned = d[p][last] + d[first][q] - d[p][q];
          if(Math.min(same, turned) < bestCost){ bestCost = Math.min(same, turned); at = j; flip = turned < same; }
        }
        if(at === -1) continue;
        if(flip) part.reverse();
        rest.splice.apply(rest, [at + 1, 0].concat(part));
        for(var k = 0; k < n; k++) tour[k] = rest[k];
        changed = true;
      }
    }
    return changed;
  }

  // Google Maps links for a route. Each link takes a limited number of places,
  // so long trips are split, and each part starts where the one before ended.
  // fromHere: no starting point, so Google starts from the visitor's location.
  function directionLinks(places, perLink, fromHere){
    var links = [], at = function(p){ return p.lat + ',' + p.lng; };
    var first = fromHere ? -1 : 0;
    while(first < places.length - 1){
      var last = Math.min(first + perLink - 1, places.length - 1);
      var url = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(at(places[last]));
      if(first >= 0) url += '&origin=' + encodeURIComponent(at(places[first]));
      var between = places.slice(first + 1, last);
      if(between.length) url += '&waypoints=' + encodeURIComponent(between.map(at).join('|'));
      links.push({url:url, from:first, to:last});
      first = last;
    }
    return links;
  }

  var api = {shortestRoute:shortestRoute, directionLinks:directionLinks};
  if(typeof module !== 'undefined') module.exports = api; else root.Route = api;
})(this);
