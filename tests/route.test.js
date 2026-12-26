// Run with: node --test
var test = require('node:test');
var assert = require('node:assert');
var route = require('../route.js');
var distanceKm = require('../shared.js').distanceKm;

global.window = {};
require('../data.js');
var lids = window.ALL_MANHOLES;

// Repeatable "random" numbers, so a failure can be run again
function randomizer(seed){
  return function(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}
function pick(random, count){
  var left = lids.slice(), picked = [];
  while(picked.length < count) picked.push(left.splice(Math.floor(random() * left.length), 1)[0]);
  return picked;
}
function length(points, order, loop){
  var km = 0;
  for(var i = 1; i < order.length; i++) km += leg(points[order[i - 1]], points[order[i]]);
  return loop ? km + leg(points[order[order.length - 1]], points[order[0]]) : km;
}
function leg(a, b){ return distanceKm(a.lat, a.lng, b.lat, b.lng); }
function bruteForce(points, start, loop){
  var best = Infinity;
  (function go(order){
    if(order.length === points.length){ best = Math.min(best, length(points, order, loop)); return; }
    points.forEach(function(p, i){ if(order.indexOf(i) === -1) go(order.concat(i)); });
  })(start === undefined ? [] : [start]);
  return best;
}
function assertVisitsAll(order, count){
  assert.deepStrictEqual(order.slice().sort(function(a, b){ return a - b; }), Array.from({length:count}, function(_, i){ return i; }));
}
var KINDS = [{}, {start:2}, {loop:true}, {start:2, loop:true}];

test('tiny trips', function(){
  assert.deepStrictEqual(route.shortestRoute([], distanceKm), []);
  assert.deepStrictEqual(route.shortestRoute([lids[0]], distanceKm, {start:0}), [0]);
  assert.deepStrictEqual(route.shortestRoute([lids[0], lids[1]], distanceKm, {start:1}), [1, 0]);
  assertVisitsAll(route.shortestRoute([lids[0], lids[1]], distanceKm, {loop:true}), 2);
  assertVisitsAll(route.shortestRoute([lids[0], lids[0], lids[0]], distanceKm), 3);
});

test('short trips are the best possible, checked against every order', function(){
  var random = randomizer(7);
  for(var round = 0; round < 12; round++){
    var points = pick(random, 3 + round % 5);
    KINDS.forEach(function(kind){
      var order = route.shortestRoute(points, distanceKm, kind);
      assertVisitsAll(order, points.length);
      if(kind.start !== undefined) assert.strictEqual(order[0], kind.start);
      var best = bruteForce(points, kind.start, kind.loop);
      assert.ok(Math.abs(length(points, order, kind.loop) - best) < 1e-6, JSON.stringify(kind));
    });
  }
});

test('long trips visit everything, start where asked and beat always going to the closest', function(){
  var random = randomizer(42);
  [14, 25, 60].forEach(function(count){
    var points = pick(random, count);
    KINDS.forEach(function(kind){
      var order = route.shortestRoute(points, distanceKm, kind);
      assertVisitsAll(order, count);
      if(kind.start !== undefined) assert.strictEqual(order[0], kind.start);
      var greedy = [kind.start || 0];
      while(greedy.length < count){
        var here = points[greedy[greedy.length - 1]], next = -1;
        points.forEach(function(p, i){
          if(greedy.indexOf(i) === -1 && (next === -1 || leg(here, p) < leg(here, points[next]))) next = i;
        });
        greedy.push(next);
      }
      assert.ok(length(points, order, kind.loop) <= length(points, greedy, kind.loop) + 1e-6);
    });
  });
});

test('direction links cover every leg once', function(){
  var links = route.directionLinks(lids.slice(0, 12), 5, false);
  assert.deepStrictEqual(links.map(function(l){ return [l.from, l.to]; }), [[0, 4], [4, 8], [8, 11]]);
  var first = new URL(links[0].url).searchParams;
  assert.strictEqual(first.get('origin'), lids[0].lat + ',' + lids[0].lng);
  assert.strictEqual(first.get('waypoints').split('|').length, 3);
  assert.strictEqual(first.get('destination'), lids[4].lat + ',' + lids[4].lng);
});

test('directions from the visitor\'s location never contain a starting point', function(){
  var links = route.directionLinks(lids.slice(0, 6), 5, true);
  assert.deepStrictEqual(links.map(function(l){ return [l.from, l.to]; }), [[-1, 3], [3, 5]]);
  assert.strictEqual(new URL(links[0].url).searchParams.get('origin'), null);
  assert.strictEqual(route.directionLinks([lids[0]], 5, true).length, 1);
  assert.strictEqual(route.directionLinks([lids[0]], 5, false).length, 0);
});
