/* PTA To-dos: project checklists for Michael and Melissa. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var C = window.PTA_TODOS;
  var root = document.getElementById('pta-todos');
  if (!C || !root) return;

  // On the Dashboard, sit right under the "Dashboard" title.
  var wrap = root.closest('.pta-todos-on-dashboard');
  var h1 = document.querySelector('#wpbody-content .wrap > h1');
  if (wrap && h1) h1.insertAdjacentElement('afterend', wrap);

  // Phones viewing the Dashboard: offer the home-screen app.
  if (wrap && !C.inApp) installNotice(wrap);
  function installNotice(anchor) {
    var mobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    var hidden = false;
    try { hidden = !!localStorage.getItem('ptaTodosAppNotice'); } catch (e) {}
    if (!mobile || standalone || hidden) return;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var deferred = null;
    var n = document.createElement('div');
    n.className = 'pta-td-install';
    n.innerHTML = '<img src="' + C.icon + '" alt="" width="44" height="44">'
      + '<div class="pta-td-install-text"><strong>Install the To-dos app</strong><span>Puts the checkmark icon on your home screen. Tap it to open your list full screen, like an app.</span></div>'
      + '<button type="button" class="pta-td-install-btn">Install</button>'
      + '<button type="button" class="pta-td-install-x" aria-label="Hide this notice">&times;</button>';
    anchor.insertAdjacentElement('beforebegin', n);
    function done() { try { localStorage.setItem('ptaTodosAppNotice', '1'); } catch (e) {} n.remove(); }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', done);
    n.querySelector('.pta-td-install-btn').onclick = function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (c) { if (c && c.outcome === 'accepted') done(); deferred = null; });
        return;
      }
      // iPhone (Share > Add to Home Screen) and browsers without a prompt: open the app page with the steps showing.
      window.location.href = C.appUrl + (C.appUrl.indexOf('?') > -1 ? '&' : '?') + 'install=1';
    };
    n.querySelector('.pta-td-install-x').onclick = done;
  }

  var people = Object.keys(C.people);
  var state = { projects: [], tasks: [], files: [] };
  var person = pickPerson();
  var editing = null;      // 'task:<id>' or 'project:<id>'
  var showDone = {};       // project id -> bool
  var adding = false;      // new-project input open

  // Your own list opens first. Other logins (e.g. the shared admin) reopen the list they looked at last.
  function myPerson() {
    var me = (C.me || '').toLowerCase();
    for (var i = 0; i < people.length; i++) if (me.indexOf(people[i]) === 0) return people[i];
    return null;
  }
  function pickPerson() {
    var mine = myPerson(); if (mine) return mine;
    var saved = null;
    try { saved = localStorage.getItem('ptaTodosPerson'); } catch (e) {}
    if (saved && C.people[saved]) return saved;
    return people[0];
  }
  function setPerson(p) { person = p; try { localStorage.setItem('ptaTodosPerson', p); } catch (e) {} render(); }

  function api(method, path, body) {
    return fetch(C.api + path, {
      method: method, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': C.nonce },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message ? j.message : 'Something went wrong.'); return j; });
    });
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(name) {
    var p = {
      check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
      trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
      cal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
      chev: '<path d="M9 6l6 6-6 6"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
      swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
      clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
      clip: '<path d="M20.5 11.5l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/>',
      down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'
    }[name];
    return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  function toast(msg) {
    var t = el('div', 'pta-td-toast', msg); document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 2400);
  }
  function dueLabel(due) {
    if (!due) return null;
    var diff = Math.round((new Date(due + 'T12:00:00') - new Date(C.today + 'T12:00:00')) / 86400000);
    var text = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday'
      : new Date(due + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return { text: text, state: diff < 0 ? 'overdue' : diff === 0 ? 'today' : diff <= 3 ? 'soon' : '' };
  }
  function filesOf(pid) {
    return (state.files || []).filter(function (f) { return f.project === pid; })
      .sort(function (a, b) { return ((a.order || 0) - (b.order || 0)) || (a.created_at < b.created_at ? -1 : 1); });
  }
  function fmtSize(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return Math.round(b / 1024) + ' KB';
    return (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
  }

  /* ---------- files ---------- */

  // One file picker for the whole app, so a re-render while the picker is open can't lose the selection.
  var picker = document.createElement('input');
  picker.type = 'file'; picker.multiple = true; picker.hidden = true;
  picker.accept = '.pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.rtf,.zip';
  document.body.appendChild(picker);
  var pickFor = null, picking = false;
  picker.addEventListener('change', function () {
    picking = false;
    var files = Array.prototype.slice.call(picker.files || []);
    picker.value = '';
    if (pickFor && files.length) uploadFiles(pickFor, files);
  });
  function pickFiles(pid) { pickFor = pid; picking = true; picker.click(); }

  var tmpId = 0;
  function uploadFiles(pid, files) {
    var queue = files.filter(function (file) {
      if (C.maxUpload && file.size > C.maxUpload) { toast('"' + file.name + '" is too big (limit ' + fmtSize(C.maxUpload) + ').'); return false; }
      return true;
    }).map(function (file) {
      var temp = { id: 'tmp' + (++tmpId), project: pid, name: file.name, size: file.size, ext: '', pending: true };
      state.files.push(temp);
      return { file: file, temp: temp };
    });
    render();
    queue.reduce(function (chain, job) {
      return chain.then(function () {
        var fd = new FormData(); fd.append('file', job.file, job.file.name);
        return fetch(C.api + '/projects/' + pid + '/files', { method: 'POST', credentials: 'same-origin', headers: { 'X-WP-Nonce': C.nonce }, body: fd })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message ? j.message : 'Upload failed.'); return j; }); })
          .then(function (saved) {
            var i = state.files.indexOf(job.temp); if (i > -1) state.files[i] = saved; else state.files.push(saved);
            render();
          })
          .catch(function (e) {
            state.files = state.files.filter(function (f) { return f !== job.temp; }); render();
            toast('"' + job.file.name + '": ' + e.message);
          });
      });
    }, Promise.resolve());
  }

  function removeFile(f) {
    if (!confirm('Remove "' + f.name + '" from this card?')) return;
    var before = state.files.slice();
    state.files = state.files.filter(function (x) { return x.id !== f.id; }); render();
    api('DELETE', '/files/' + f.id).catch(function (e) { state.files = before; render(); toast(e.message); });
  }

  function fileList(p) {
    var files = filesOf(p.id);
    if (!files.length) return null;
    var ul = el('ul', 'pta-td-files');
    files.forEach(function (f) {
      var all = /^print all/i.test(f.name);
      var li = el('li', 'pta-td-file' + (f.pending ? ' is-pending' : '') + (all ? ' is-all' : ''));
      var ext = (f.ext || (f.name.split('.').pop() || '')).toLowerCase();
      var kind = ext === 'pdf' ? 'pdf' : /^(jpe?g|png|gif|webp|heic)$/.test(ext) ? 'img' : /^(docx?|rtf|txt)$/.test(ext) ? 'doc' : /^(xlsx?|csv)$/.test(ext) ? 'xls' : 'other';
      li.appendChild(el('span', 'pta-td-file-badge kind-' + (all ? 'all' : kind), f.pending ? '' : all ? 'ALL' : (ext || 'file').slice(0, 4).toUpperCase()));
      var info = el('span', 'pta-td-file-info');
      if (f.pending) {
        info.appendChild(el('span', 'pta-td-file-name', f.name));
        info.appendChild(el('span', 'pta-td-file-meta', 'Uploading…'));
      } else {
        var a = el('a', 'pta-td-file-name', f.name); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Open to view or print';
        info.appendChild(a);
        info.appendChild(el('span', 'pta-td-file-meta', fmtSize(f.size)));
      }
      li.appendChild(info);
      if (!f.pending) {
        var acts = el('span', 'pta-td-file-acts');
        var dl = el('a', 'pta-td-act'); dl.href = f.url + '?download=1'; dl.setAttribute('download', f.name); dl.title = 'Download'; dl.setAttribute('aria-label', 'Download ' + f.name); dl.innerHTML = icon('down');
        var rm = el('button', 'pta-td-act pta-td-del'); rm.type = 'button'; rm.title = 'Remove file'; rm.setAttribute('aria-label', 'Remove ' + f.name); rm.innerHTML = icon('trash');
        rm.onclick = function () { removeFile(f); };
        acts.appendChild(dl); acts.appendChild(rm); li.appendChild(acts);
      }
      ul.appendChild(li);
    });
    return ul;
  }

  function attachRow(p) {
    var b = el('button', 'pta-td-attach'); b.type = 'button';
    b.innerHTML = '<span class="pta-td-add-plus">' + icon('clip') + '</span><span>Attach a file</span>';
    b.onclick = function () { pickFiles(p.id); };
    return b;
  }

  function tasksOf(pid) { return state.tasks.filter(function (t) { return t.project === pid; }); }
  function projectsOf(p) {
    return state.projects.filter(function (x) { return x.owner === p; })
      .sort(function (a, b) { return (a.order - b.order) || (a.created_at < b.created_at ? -1 : 1); });
  }
  function openCount(p) {
    var ids = projectsOf(p).map(function (x) { return x.id; });
    return state.tasks.filter(function (t) { return !t.done && ids.indexOf(t.project) > -1; }).length;
  }
  function overdueCount(p) {
    var ids = projectsOf(p).map(function (x) { return x.id; });
    return state.tasks.filter(function (t) { var d = dueLabel(t.due); return !t.done && d && d.state === 'overdue' && ids.indexOf(t.project) > -1; }).length;
  }

  /* ---------- render ---------- */

  var TIPS = {
    melissa: '<strong>How this works:</strong> start with the cards marked <b>Do now</b>, top to bottom. Tap the circle when a step is done. '
      + 'The papers for each card are listed at the top of it, numbered in the order you need them. Tap a paper to open it, then print it from there.'
  };
  function tipFor(p) {
    if (!TIPS[p]) return null;
    try { if (localStorage.getItem('ptaTodosTip-' + p)) return null; } catch (e) {}
    var box = el('div', 'pta-td-tip'); box.innerHTML = '<div>' + TIPS[p] + '</div>';
    var x = el('button', 'pta-td-tip-x'); x.type = 'button'; x.setAttribute('aria-label', 'Hide'); x.innerHTML = '&times;';
    x.onclick = function () { try { localStorage.setItem('ptaTodosTip-' + p, '1'); } catch (e) {} box.remove(); };
    box.appendChild(x); return box;
  }

  function render() {
    root.innerHTML = '';
    root.appendChild(topbar());
    var tip = tipFor(person); if (tip) root.appendChild(tip);
    var list = projectsOf(person);
    var main = list.filter(function (p) { return !p.section; });
    var apps = list.filter(function (p) { return p.section === 'applications'; });
    var grid = el('div', 'pta-td-grid');
    main.forEach(function (p, i) { grid.appendChild(card(p, i)); });
    grid.appendChild(newProjectCard());
    root.appendChild(grid);
    if (apps.length) {
      var sec = el('section', 'pta-td-section');
      var sh = el('h2', 'pta-td-section-title', 'Applications');
      sec.appendChild(sh);
      var ag = el('div', 'pta-td-grid');
      apps.forEach(function (p, i) { ag.appendChild(card(p, main.length + i)); });
      sec.appendChild(ag);
      root.appendChild(sec);
    }
    if (editing) {
      var inp = root.querySelector('[data-edit="' + editing + '"]');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  }

  function topbar() {
    var bar = el('div', 'pta-td-top');
    var seg = el('div', 'pta-td-seg'); seg.setAttribute('role', 'tablist');
    people.forEach(function (p) {
      var b = el('button', 'pta-td-seg-btn' + (p === person ? ' active' : '')); b.type = 'button';
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', p === person ? 'true' : 'false');
      var av = el('span', 'pta-td-avatar pta-td-avatar-' + p, C.people[p].charAt(0));
      b.appendChild(av); b.appendChild(el('span', 'pta-td-seg-name', C.people[p]));
      var n = openCount(p); b.appendChild(el('span', 'pta-td-count', String(n)));
      var od = overdueCount(p); if (od) { var dot = el('span', 'pta-td-od-dot'); dot.title = od + ' overdue'; b.appendChild(dot); }
      b.onclick = function () { setPerson(p); };
      seg.appendChild(b);
    });
    bar.appendChild(seg);
    var nb = el('button', 'pta-td-btn'); nb.type = 'button'; nb.innerHTML = icon('plus') + '<span>New project</span>';
    nb.onclick = function () { adding = true; render(); var i = root.querySelector('.pta-td-newproj input'); if (i) i.focus(); };
    if (!C.inApp && C.appUrl) {
      var right = el('div', 'pta-td-top-right');
      var ga = el('a', 'pta-td-btn pta-td-getapp'); ga.href = C.appUrl; ga.target = '_blank'; ga.rel = 'noopener';
      ga.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg><span>Get the app</span>';
      ga.title = 'Open the To-dos app (install it on your phone)';
      right.appendChild(ga); right.appendChild(nb); bar.appendChild(right);
    } else {
      bar.appendChild(nb);
    }
    return bar;
  }

  function card(p, i) {
    var all = tasksOf(p.id);
    var open = all.filter(function (t) { return !t.done; }).sort(function (a, b) {
      if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
      if (!!a.due !== !!b.due) return a.due ? -1 : 1;
      return a.created_at < b.created_at ? -1 : 1;
    });
    var done = all.filter(function (t) { return t.done; }).sort(function (a, b) { return a.done_at < b.done_at ? 1 : -1; });
    var pct = all.length ? Math.round(done.length / all.length * 100) : 0;

    var c = el('section', 'pta-td-card pta-td-tint-' + ((i || 0) % 6) + (all.length && !open.length ? ' is-complete' : ''));
    var head = el('header', 'pta-td-card-head');
    if (editing === 'project:' + p.id) {
      var ti = el('input', 'pta-td-edit pta-td-edit-title'); ti.value = p.title; ti.maxLength = 120; ti.setAttribute('data-edit', 'project:' + p.id);
      var fin = function (save) {
        if (editing !== 'project:' + p.id) return; editing = null;
        var v = ti.value.trim(); if (save && v && v !== p.title) patchProject(p, { title: v }); else render();
      };
      ti.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fin(true); } if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
      ti.addEventListener('blur', function () { fin(true); });
      head.appendChild(ti);
    } else {
      var h = el('h3', 'pta-td-card-title', p.title); h.title = 'Click to rename';
      h.onclick = function () { editing = 'project:' + p.id; render(); };
      head.appendChild(h);
    }
    var menu = el('div', 'pta-td-card-actions');
    var others = people.filter(function (x) { return x !== p.owner; });
    if (others.length) {
      var mv = el('button', 'pta-td-act'); mv.type = 'button'; mv.title = 'Move project to ' + C.people[others[0]]; mv.innerHTML = icon('swap');
      mv.onclick = function () { patchProject(p, { owner: others[0] }, 'Moved to ' + C.people[others[0]]); };
      menu.appendChild(mv);
    }
    var inApps = p.section === 'applications';
    var sx = el('button', 'pta-td-act'); sx.type = 'button'; sx.title = inApps ? 'Move out of Applications' : 'Move to Applications'; sx.innerHTML = icon('folder');
    sx.onclick = function () { patchProject(p, { section: inApps ? '' : 'applications' }, inApps ? 'Moved out of Applications' : 'Moved to Applications'); };
    menu.appendChild(sx);
    var del = el('button', 'pta-td-act pta-td-del'); del.type = 'button'; del.title = 'Delete project'; del.innerHTML = icon('trash');
    del.onclick = function () {
      var nf = filesOf(p.id).length;
      if (!confirm('Delete "' + p.title + '" and its ' + all.length + ' item' + (all.length === 1 ? '' : 's') + (nf ? ' and ' + nf + ' file' + (nf === 1 ? '' : 's') : '') + '?')) return;
      var before = JSON.parse(JSON.stringify(state));
      state.projects = state.projects.filter(function (x) { return x.id !== p.id; });
      state.tasks = state.tasks.filter(function (t) { return t.project !== p.id; });
      state.files = state.files.filter(function (f) { return f.project !== p.id; }); render();
      api('DELETE', '/projects/' + p.id).catch(function (e) { state = before; render(); toast(e.message); });
    };
    menu.appendChild(del);
    head.appendChild(menu);
    c.appendChild(head);

    if (p.when && open.length) {
      var now = /^now$/i.test(p.when);
      var wc = el('div', 'pta-td-when ' + (now ? 'is-now' : 'is-wait'));
      wc.innerHTML = now ? '<span class="pta-td-when-dot"></span>Do now' : icon('clock');
      if (!now) wc.appendChild(document.createTextNode('Wait: ' + p.when.charAt(0).toLowerCase() + p.when.slice(1)));
      c.appendChild(wc);
    }

    var prog = el('div', 'pta-td-progress');
    prog.appendChild(el('span', 'pta-td-progress-text', all.length ? done.length + ' of ' + all.length + ' done' : 'No items yet'));
    var bar = el('div', 'pta-td-bar'); var fill = el('span'); fill.style.width = pct + '%'; bar.appendChild(fill); prog.appendChild(bar);
    c.appendChild(prog);

    var fl = fileList(p); if (fl) c.appendChild(fl);

    var ul = el('ul', 'pta-td-list');
    open.forEach(function (t) { ul.appendChild(row(t)); });
    if (all.length && !open.length) ul.appendChild(el('li', 'pta-td-empty', 'All done.'));
    c.appendChild(ul);
    c.appendChild(addItem(p));
    c.appendChild(attachRow(p));

    // Drop files onto a card to attach them.
    var depth = 0;
    c.addEventListener('dragenter', function (e) { if (!hasFiles(e)) return; e.preventDefault(); depth++; c.classList.add('is-drop'); });
    c.addEventListener('dragover', function (e) { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    c.addEventListener('dragleave', function () { if (--depth <= 0) { depth = 0; c.classList.remove('is-drop'); } });
    c.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return; e.preventDefault(); depth = 0; c.classList.remove('is-drop');
      uploadFiles(p.id, Array.prototype.slice.call(e.dataTransfer.files || []));
    });

    if (done.length) {
      var tg = el('button', 'pta-td-done-toggle' + (showDone[p.id] ? ' open' : '')); tg.type = 'button';
      tg.innerHTML = icon('chev') + '<span>Completed</span><span class="pta-td-count">' + done.length + '</span>';
      tg.onclick = function () { showDone[p.id] = !showDone[p.id]; render(); };
      c.appendChild(tg);
      if (showDone[p.id]) { var dl = el('ul', 'pta-td-list pta-td-list-done'); done.forEach(function (t) { dl.appendChild(row(t)); }); c.appendChild(dl); }
    }
    return c;
  }

  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1; }

  function addItem(p) {
    var f = el('form', 'pta-td-add');
    f.innerHTML = '<span class="pta-td-add-plus">' + icon('plus') + '</span>';
    var input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = 'Add an item'; input.setAttribute('aria-label', 'New item in ' + p.title);
    var dw = el('label', 'pta-td-datewrap'); dw.innerHTML = icon('cal'); dw.title = 'Due date (optional)';
    var date = el('input', 'pta-td-date'); date.type = 'date'; date.setAttribute('aria-label', 'Due date');
    date.addEventListener('change', function () { dw.classList.toggle('has', !!date.value); });
    dw.appendChild(date);
    f.appendChild(input); f.appendChild(dw);
    f.onsubmit = function (e) {
      e.preventDefault();
      var text = input.value.trim(); if (!text) return;
      input.disabled = true;
      api('POST', '/tasks', { project: p.id, text: text, due: date.value }).then(function (t) {
        state.tasks.push(t); render();
        var again = root.querySelector('.pta-td-card [aria-label="New item in ' + CSS.escape(p.title) + '"]'); if (again) again.focus();
      }).catch(function (err) { input.disabled = false; toast(err.message); });
    };
    return f;
  }

  // Phone numbers, emails and web addresses become tappable.
  var LINK_RE = /(https?:\/\/[^\s)]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)|(\b\d{3}-\d{3}-\d{4}\b)|(\b[a-z0-9-]+\.(?:com|org|us|gov|net)\b(?:\/[^\s)]*)?)/gi;
  function linkText(span, text) {
    var last = 0, m; LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(text))) {
      if (m.index > last) span.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = el('a', 'pta-td-link', m[0]); a.rel = 'noopener';
      var href = m[1] ? m[1] : m[2] ? 'mailto:' + m[2] : m[3] ? 'tel:+1' + m[3].replace(/-/g, '') : 'https://' + m[4];
      a.href = href.replace(/[.,;:]$/, ''); if (!m[2] && !m[3]) a.target = '_blank';
      a.addEventListener('click', function (e) { e.stopPropagation(); });
      span.appendChild(a); last = m.index + m[0].length;
    }
    if (last < text.length) span.appendChild(document.createTextNode(text.slice(last)));
  }

  function row(t) {
    var li = el('li', 'pta-td-item' + (t.done ? ' is-done' : ''));
    var cb = el('button', 'pta-td-check'); cb.type = 'button'; cb.setAttribute('role', 'checkbox');
    cb.setAttribute('aria-checked', t.done ? 'true' : 'false'); cb.setAttribute('aria-label', t.done ? 'Mark as not done' : 'Mark as done');
    cb.innerHTML = icon('check'); cb.onclick = function () { patchTask(t, { done: !t.done }); };
    li.appendChild(cb);

    var body = el('div', 'pta-td-body');
    if (editing === 'task:' + t.id) {
      var inp = el('input', 'pta-td-edit'); inp.value = t.text; inp.maxLength = 500; inp.setAttribute('data-edit', 'task:' + t.id);
      var fin = function (save) {
        if (editing !== 'task:' + t.id) return; editing = null;
        var v = inp.value.trim(); if (save && v && v !== t.text) patchTask(t, { text: v }); else render();
      };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fin(true); } if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
      inp.addEventListener('blur', function () { fin(true); });
      body.appendChild(inp);
    } else {
      var txt = el('span', 'pta-td-text'); linkText(txt, t.text);
      if (!t.done) { txt.title = 'Click to edit'; txt.onclick = function () { editing = 'task:' + t.id; render(); }; }
      body.appendChild(txt);
    }
    var due = dueLabel(t.due);
    if (due && !t.done) {
      var chip = el('span', 'pta-td-due ' + due.state); chip.innerHTML = icon('cal'); chip.appendChild(document.createTextNode(due.text));
      var sub = el('div', 'pta-td-sub'); sub.appendChild(chip); body.appendChild(sub);
    }
    li.appendChild(body);

    var actions = el('div', 'pta-td-actions');
    if (!t.done) {
      var db = el('label', 'pta-td-act'); db.title = t.due ? 'Change due date' : 'Add due date'; db.innerHTML = icon('cal');
      var di = el('input', 'pta-td-date'); di.type = 'date'; di.value = t.due || '';
      di.addEventListener('change', function () { patchTask(t, { due: di.value }); });
      db.appendChild(di); actions.appendChild(db);
    }
    var del = el('button', 'pta-td-act pta-td-del'); del.type = 'button'; del.title = 'Delete item'; del.innerHTML = icon('trash');
    del.onclick = function () {
      var before = state.tasks.slice();
      state.tasks = state.tasks.filter(function (x) { return x.id !== t.id; }); render();
      api('DELETE', '/tasks/' + t.id).then(function () { toast('Item deleted'); }).catch(function (e) { state.tasks = before; render(); toast(e.message); });
    };
    actions.appendChild(del);
    li.appendChild(actions);
    return li;
  }

  function newProjectCard() {
    if (!adding) {
      var b = el('button', 'pta-td-newproj-btn'); b.type = 'button';
      b.innerHTML = icon('plus') + '<span>New project for ' + C.people[person] + '</span>';
      b.onclick = function () { adding = true; render(); var i = root.querySelector('.pta-td-newproj input'); if (i) i.focus(); };
      return b;
    }
    var f = el('form', 'pta-td-card pta-td-newproj');
    var i = el('input', 'pta-td-edit pta-td-edit-title'); i.placeholder = 'Project name, e.g. Opening the bank account'; i.maxLength = 120;
    var row2 = el('div', 'pta-td-newproj-row');
    var ok = el('button', 'pta-td-btn pta-td-btn-primary', 'Create project'); ok.type = 'submit';
    var cancel = el('button', 'pta-td-btn', 'Cancel'); cancel.type = 'button'; cancel.onclick = function () { adding = false; render(); };
    row2.appendChild(ok); row2.appendChild(cancel);
    f.appendChild(i); f.appendChild(row2);
    i.addEventListener('keydown', function (e) { if (e.key === 'Escape') { adding = false; render(); } });
    f.onsubmit = function (e) {
      e.preventDefault(); var title = i.value.trim(); if (!title) { i.focus(); return; }
      ok.disabled = true;
      api('POST', '/projects', { owner: person, title: title }).then(function (p) {
        state.projects.push(p); adding = false; render();
        var add = root.querySelector('[aria-label="New item in ' + CSS.escape(p.title) + '"]'); if (add) add.focus();
      }).catch(function (err) { ok.disabled = false; toast(err.message); });
    };
    return f;
  }

  /* ---------- updates ---------- */

  function patchTask(t, changes) {
    var before = JSON.parse(JSON.stringify(t));
    Object.keys(changes).forEach(function (k) { t[k] = changes[k]; });
    if ('done' in changes) t.done_at = changes.done ? new Date().toISOString() : '';
    render();
    api('POST', '/tasks/' + t.id, changes).then(function (saved) {
      var i = state.tasks.findIndex(function (x) { return x.id === saved.id; }); if (i > -1) state.tasks[i] = saved; render();
    }).catch(function (e) { Object.keys(before).forEach(function (k) { t[k] = before[k]; }); render(); toast(e.message); });
  }
  function patchProject(p, changes, msg) {
    var before = JSON.parse(JSON.stringify(p));
    Object.keys(changes).forEach(function (k) { p[k] = changes[k]; }); render();
    api('POST', '/projects/' + p.id, changes).then(function () { if (msg) toast(msg); })
      .catch(function (e) { Object.keys(before).forEach(function (k) { p[k] = before[k]; }); render(); toast(e.message); });
  }

  // Pick up changes the other person made when the app/tab comes back into view.
  var lastLoad = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || editing || adding || picking || Date.now() - lastLoad < 15000) return;
    if ((state.files || []).some(function (f) { return f.pending; })) return;
    api('GET', '/data').then(function (d) { lastLoad = Date.now(); d.files = d.files || []; state = d; render(); }).catch(function () {});
  });

  api('GET', '/data').then(function (d) { d.files = d.files || []; state = d; render(); })
    .catch(function (err) { root.innerHTML = ''; root.appendChild(el('p', 'pta-td-error', 'Could not load to-dos: ' + err.message)); });
})();
