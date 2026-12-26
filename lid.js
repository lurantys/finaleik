// Runs on every lid page. The page itself is written by build.js; this adds
// what depends on the visitor.
var visitButton = byId('toggleVisit');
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
showLidVisits();
onReturn(showLidVisits);

// Return to the previous list (keeps the prefecture filter and scroll position)
byId('back').addEventListener('click', function(e){
  if(document.referrer.indexOf(window.location.origin + '/') === 0 && history.length > 1){
    e.preventDefault();
    history.back();
  }
});
