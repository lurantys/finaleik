// The trip planner on the map page: a list of stops, put in a short order by
// route.js and drawn on the street map by lidmap.js.
window.TripPlanner = (function(){
  // How many places Google Maps accepts in one link
  var PER_LINK = window.matchMedia('(pointer: coarse)').matches ? 5 : 11;
  var panel, button, options, here = null, message = '';

  // The Ogasawara islands belong to Tokyo, but are a day away by ship
  function easyToReach(m){ return !(m.lat < 30 && m.lng > 140); }

  function toAdd(prefecture){
    var trip = getTrip();
    return prefecture.list.filter(function(m){
      return easyToReach(m) && !isVisited(m.id) && trip.stops.indexOf(m.id) === -1;
    });
  }

  // The stops in visiting order, with the km from the one before
  function plan(){
    var trip = getTrip(), fromHere = trip.start === 'here' && here;
    var stops = trip.stops.map(function(id){ return window.ALL_MANHOLES.find(function(m){ return m.id === id; }); }).filter(Boolean);
    var points = fromHere ? [here].concat(stops) : stops;
    var start = fromHere ? 0 : stops.findIndex(function(m){ return m.id === trip.start; });
    var order = Route.shortestRoute(points, distanceKm, {start:start === -1 ? null : start, loop:trip.loop})
      .map(function(i){ return points[i]; });
    var line = trip.loop && order.length > 1 ? order.concat(order[0]) : order;
    var legs = line.map(function(p, i){ return i ? distanceKm(line[i - 1].lat, line[i - 1].lng, p.lat, p.lng) : 0; });
    return {
      stops: fromHere ? order.slice(1) : order,
      legs: fromHere ? legs.slice(1) : legs,
      line: line, fromHere: !!fromHere, loop: trip.loop,
      km: legs.reduce(function(sum, km){ return sum + km; }, 0)
    };
  }

  function km(value){ return formatKm(value).replace(' away', ''); }

  function startSelect(stops){
    var trip = getTrip();
    function option(value, label){
      return '<option value="' + value + '"' + (String(trip.start) === String(value) ? ' selected' : '') + '>' + label + '</option>';
    }
    return '<label class="trip-field">Start from<select data-start>' + option('', 'Anywhere') + option('here', 'My location') +
      stops.map(function(m){ return option(m.id, m.name + ', ' + m.prefecture); }).join('') + '</select></label>';
  }

  function prefectureSelect(){
    return '<label class="trip-field">Add a prefecture<select data-prefecture><option value="">Choose one</option>' +
      getPrefectures().map(function(p){
        var count = toAdd(p).length;
        return count ? '<option value="' + p.name + '">' + p.name + ' (' + count + ')</option>' : '';
      }).join('') + '</select></label>';
  }

  function stopRow(m, i, route){
    var note = route.legs[i] || (i || route.fromHere) ? km(route.legs[i]) + (i ? ' from stop ' + i : ' from you') : 'Start';
    return '<li><button type="button" class="trip-stop-link" data-show="' + m.id + '"><b>' + (i + 1) + '</b><img ' + smallCoverAttrs(m) + ' alt="">' +
      '<span><strong>' + m.name + '</strong><small>' + note + '</small></span></button>' +
      '<button type="button" class="trip-remove" data-remove="' + m.id + '" aria-label="Remove ' + m.name + '">' + icon('close') + '</button></li>';
  }

  function directions(route){
    // A single stop gets directions from wherever the visitor is.
    // With a loop, the last leg goes back to the first stop
    var places = route.loop && !route.fromHere && route.stops.length > 1 ? route.stops.concat(route.stops[0]) : route.stops;
    var links = Route.directionLinks(places, PER_LINK, route.fromHere || places.length === 1);
    return links.map(function(link){
      var label = 'Directions';
      if(links.length > 1){
        var to = link.to === route.stops.length ? 'back to 1' : 'to ' + (link.to + 1);
        label = link.from < 0 ? 'You ' + to : 'Stop ' + (link.from + 1) + ' ' + to;
      }
      return '<a class="detail-btn ' + (links.length > 1 ? 'secondary' : 'primary') + '" href="' + link.url.replace(/&/g, '&amp;') +
        '" target="_blank" rel="noopener">' + icon('out') + label + '</a>';
    }).join('');
  }

  function render(){
    var route = plan(), count = route.stops.length;
    button.querySelector('span').textContent = count;
    button.querySelector('span').hidden = !count;
    button.setAttribute('aria-label', 'Trip, ' + count + (count === 1 ? ' stop' : ' stops'));
    options.draw(route.stops, route.line);
    if(panel.hidden) return;

    var list = panel.querySelector('.trip-body'), top = list ? list.scrollTop : 0;
    panel.innerHTML = '<div class="trip-head"><div><h2>My trip</h2><p>' + (count ? count + (count === 1 ? ' stop' : ' stops') +
        (route.km ? ', ' + km(route.km) + ' in straight lines' : '') : 'No stops yet') + '</p></div>' +
      '<button type="button" class="detail-btn secondary" data-close-trip aria-label="Close">' + icon('close') + '</button></div>' +
      '<div class="trip-body"><p class="trip-message" role="status">' + message + '</p>' +
      (count ? startSelect(route.stops) + '<label class="trip-check"><input type="checkbox" data-loop' + (route.loop ? ' checked' : '') + '>End where I started</label>' +
        '<ol>' + route.stops.map(function(m, i){ return stopRow(m, i, route); }).join('') + '</ol>'
        : '<p class="trip-empty">Tap lids on the map and add them, or start with a whole prefecture. Meguri finds a short route between them.</p>') +
      prefectureSelect() +
      (count ? '<div class="trip-actions">' + directions(route) + '<button type="button" class="detail-btn danger" data-clear>' + icon('trash') + 'Clear trip</button></div>' : '') +
      '</div>';
    panel.querySelector('.trip-body').scrollTop = top;
    message = '';
  }

  // Rebuilding the panel loses the keyboard focus, so put it back
  function update(focus){
    render();
    var el = focus && panel.querySelector(focus);
    if(el) el.focus({preventScroll:true});
  }

  function useLocation(){
    message = 'Finding you...';
    update('[data-start]');
    function fail(text){
      changeTrip(function(trip){ if(trip.start === 'here') trip.start = ''; });
      message = text;
      update('[data-start]');
    }
    if(!navigator.geolocation) return fail('Your browser cannot share your location.');
    navigator.geolocation.getCurrentPosition(function(pos){
      here = {lat:pos.coords.latitude, lng:pos.coords.longitude};
      if(here.lng < 122 || here.lng > 154 || here.lat < 20 || here.lat > 46){
        here = null;
        return fail('You are outside Japan, so the trip cannot start from you.');
      }
      update('[data-start]');
      options.fit(plan().line);
    }, function(err){
      fail(err.code === 1 ? 'Location is blocked. Allow it in your browser settings.' : 'Could not find your location. Please try again.');
    }, {timeout:15000, maximumAge:60000});
  }

  function open(yes){
    panel.hidden = !yes;
    button.setAttribute('aria-expanded', yes);
    render();
    options.onToggle();
  }

  // options: draw(stops, line), fit(places), show(lid), onToggle()
  function create(panelEl, buttonEl, opts){
    panel = panelEl; button = buttonEl; options = opts;
    // The location is never saved, so it has to be asked for again on each visit
    changeTrip(function(trip){ if(trip.start === 'here') trip.start = ''; });

    button.addEventListener('click', function(){
      open(panel.hidden);
      if(!panel.hidden) options.fit(plan().line);
    });
    panel.addEventListener('click', function(e){
      var el = e.target.closest('button');
      if(!el) return;
      if('closeTrip' in el.dataset){ open(false); button.focus(); }
      if('clear' in el.dataset){
        if(!confirm('Remove every stop from this trip?')) return;
        changeTrip(function(trip){ trip.stops = []; trip.start = ''; trip.loop = false; });
        update('[data-close-trip]');
      }
      if(el.dataset.remove){ toggleTrip(el.dataset.remove); update('[data-close-trip]'); }
      if(el.dataset.show) options.show(window.ALL_MANHOLES.find(function(m){ return m.id == el.dataset.show; }));
    });
    panel.addEventListener('change', function(e){
      var data = e.target.dataset, value = e.target.value;
      if('loop' in data){
        changeTrip(function(trip){ trip.loop = e.target.checked; });
        update('[data-loop]');
      }
      if('start' in data){
        changeTrip(function(trip){ trip.start = value === 'here' ? value : Number(value) || ''; });
        if(value === 'here') useLocation(); else update('[data-start]');
      }
      if('prefecture' in data && value){
        var added = toAdd(getPrefectures().find(function(p){ return p.name === value; }));
        changeTrip(function(trip){ added.forEach(function(m){ trip.stops.push(m.id); }); });
        message = 'Added ' + added.length + (added.length === 1 ? ' lid' : ' lids') + ' you haven\'t visited in ' + value + '.';
        panel.querySelector('.trip-body').scrollTop = 0;
        update('[data-start]');
        options.fit(plan().line);
      }
    });
    render();
  }

  return {
    create: create,
    open: open,
    isOpen: function(){ return !panel.hidden; },
    render: render,
    fit: function(){ options.fit(plan().line); }
  };
})();
