// Classic (non-module) script: runs even when ES modules are blocked, e.g. when index.html is opened from disk (file://).
(function () {
  var main = document.getElementById('app');
  if (!main) return;
  function show(title, lines) {
    while (main.firstChild) main.removeChild(main.firstChild);
    var box = document.createElement('div');
    box.className = 'state state-error';
    box.setAttribute('role', 'alert');
    var h = document.createElement('h1');
    h.textContent = title;
    box.appendChild(h);
    lines.forEach(function (t) { var p = document.createElement('p'); p.textContent = t; box.appendChild(p); });
    main.appendChild(box);
  }
  if (location.protocol === 'file:') {
    show('Open this site through a web server', [
      'Browsers block JavaScript modules and data files on file:// pages, so this page cannot load its data when opened directly from disk.',
      'Windows: double-click start-site.cmd in the project folder (or run tools\\serve.ps1), then open http://127.0.0.1:8000/ . Any static server works (VS Code Live Server, nginx, ...).',
      'On GitHub Pages this is already a normal web server, so no extra step is needed.',
    ]);
    return;
  }
  // If the app has not replaced the loading text after a while, say so instead of staying blank.
  setTimeout(function () {
    if (main.querySelector('[data-boot-loading]') && !document.getElementById('page-title')) {
      show('The site did not start', ['The JavaScript modules failed to load. Open the browser console for the error, and check that the server serves .js files as text/javascript and the data files under data/published/.']);
    }
  }, 8000);
})();
