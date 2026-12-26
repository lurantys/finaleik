// Runs on every lid page. The page itself is written by build.js; this adds
// what depends on the visitor.
var visitButton = byId('toggleVisit');
var tripButton = byId('toggleTrip');
var lidId = visitButton.dataset.id;

function showLidVisits(){
  var visited = isVisited(lidId);
  visitButton.className = 'detail-btn ' + (visited ? 'visited' : 'primary');
  visitButton.innerHTML = icon(visited ? 'check' : 'ball') + (visited ? 'Visited' : 'Mark visited');
  if(byId('nearby')) showVisited(byId('nearby'));
}
visitButton.addEventListener('click', function(){
  toggleVisited(lidId);
  showLidVisits();
});

function showLidTrip(){
  var added = inTrip(lidId), count = getTrip().stops.length;
  tripButton.className = 'detail-btn ' + (added ? 'visited' : 'secondary');
  tripButton.innerHTML = icon(added ? 'check' : 'route') + (added ? 'In your trip' : 'Add to trip');
  byId('tripLink').hidden = !count;
  byId('tripLink').firstElementChild.textContent = 'See your trip (' + count + (count === 1 ? ' stop)' : ' stops)');
}
tripButton.addEventListener('click', function(){
  toggleTrip(lidId);
  showLidTrip();
});

if(byId('nearby')) showSmallCovers(byId('nearby'));

function showAll(){ showLidVisits(); showLidTrip(); }
showAll();
onReturn(showAll);

// Return to the previous list (keeps the prefecture filter and scroll position)
byId('back').addEventListener('click', function(e){
  if(document.referrer.indexOf(window.location.origin + '/') === 0 && history.length > 1){
    e.preventDefault();
    history.back();
  }
});
