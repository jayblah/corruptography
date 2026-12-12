// The landing page's one script (it loads in the head, so the theme is set before the first paint).
// 1. Applies a saved light/dark choice. Keep the storage key in step with STORE.theme in app.js.
// 2. The Trump map used to be this page, and a map keeps its state in the address after the # (#card=Carr, #filter=pardon), so an old link with one goes on to that map.
try { var t = localStorage.getItem('corruptographyTheme'); if (t === 'light' || t === 'dark' || t === 'system') document.documentElement.dataset.theme = t; } catch (e) { /* storage blocked */ }
if (/^#(card|filter|q)=/.test(location.hash)) location.replace('maps/trump.html' + location.search + location.hash);
