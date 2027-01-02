/*
 * Client Desk: the CRM screen in the WordPress admin (design: "CRM Redesign" handoff).
 * Screens: Dashboard, Leads & Onboarding, Active Jobs, To-dos, Hosting, Completed, Archive and a
 * full Client page. Everything is saved through the dwd/v1/crm REST routes in includes/crm.php.
 */
(function () {
	'use strict';
	var app = document.getElementById('dwdc-app');
	if (!app || !window.DWDC) { return; }

	var S = { contacts: [], tasks: [], clients: [], full: {}, q: '', leadFilter: 'all', back: 'home', modal: null, edit: false, more: {}, cardTodo: 0, prev: '' };
	try { S.psort = JSON.parse(localStorage.getItem('dwdc-psort') || '{}') || {}; } catch (er) { S.psort = {}; }

	/* ---------- helpers ---------- */
	function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
	// A page left open overnight has an expired REST nonce: fetch a fresh one (once) and retry.
	function apiNonce() {
		return fetch(location.origin + '/wp-admin/admin-ajax.php?action=rest-nonce', { credentials: 'same-origin' })
			.then(function (r) { return r.text(); })
			.then(function (t) { t = String(t).trim(); if (!/^[a-f0-9]{10}$/.test(t)) { throw new Error('Please sign in again'); } DWDC.nonce = t; });
	}
	function api(path, method, body, again) {
		return fetch(DWDC.api + path, {
			method: method || 'GET', credentials: 'same-origin',
			headers: { 'X-WP-Nonce': DWDC.nonce, 'Content-Type': 'application/json' },
			body: body ? JSON.stringify(body) : undefined
		}).then(function (r) { return r.json().then(function (j) { if (!r.ok && j && j.code === 'rest_cookie_invalid_nonce' && !again) { return apiNonce().then(function () { return api(path, method, body, true); }); } if (!r.ok) { var er = new Error(j.message || 'Something went wrong'); er.code = j.code; er.data = j.data || {}; throw er; } return j; }); });
	}
	function num(v) { return parseFloat(String(v || '').replace(/[^\d.]/g, '')) || 0; }
	function money(n) { return '$' + Math.round(num(n)).toLocaleString(); }
	function d(s) { return s ? new Date(/T|Z/.test(s) ? s : (s.length === 10 ? s + 'T12:00:00' : s.replace(' ', 'T') + 'Z')) : null; }
	function ago(s) {
		var t = d(s); if (!t || isNaN(t)) { return ''; }
		var m = Math.round((Date.now() - t) / 60000);
		if (m < 1) { return 'just now'; } if (m < 60) { return m + 'm ago'; }
		var h = Math.round(m / 60); if (h < 24) { return h + 'h ago'; }
		var dd = Math.round(h / 24); if (dd === 1) { return 'Yesterday'; } if (dd < 30) { return dd + 'd ago'; }
		return fmt(s, true);
	}
	function fmt(s, year) {
		var t = d(s); if (!t || isNaN(t)) { return s || ''; }
		var o = { month: 'short', day: 'numeric' }; if (year && t.getFullYear() !== new Date().getFullYear()) { o.year = 'numeric'; }
		return t.toLocaleDateString('en-US', o);
	}
	function daysTo(s) { return Math.round((new Date(s + 'T12:00:00') - new Date(DWDC.today + 'T12:00:00')) / 864e5); }
	function initials(n) { return String(n || '?').replace(/[^\w\s'-]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase() || '?'; }
	function contact(id) { for (var i = 0; i < S.contacts.length; i++) { if (S.contacts[i].id === id) { return S.contacts[i]; } } return null; }
	// Total billed: the jobs logged here, or the Upwork lifetime total if that's higher (it already includes those jobs).
	function logged(c) { return num(c.price) + (c.jobs || []).reduce(function (s, j) { return s + num(j.price); }, 0); }
	// Upwork, Stripe and PayPal are separate payment channels, so they add up; jobs logged by hand overlap them.
	function paidIn(c) { return num(c.billed) + num(c.stripe) + num(c.paypal) + num(c.manual); }
	function allIncome() { return S.contacts.filter(function (c) { return ['active', 'hold', 'limbo', 'complete'].indexOf(c.list) > -1; }).reduce(function (a, c) { return a + num(c.billed) + num(c.stripe) + num(c.paypal) + num(c.manual); }, 0); }
	function lifetime(c) { return Math.max(logged(c), paidIn(c)); }
	function paidPct(c) { var p = num(c.price); return p ? Math.max(0, Math.min(100, Math.round((p - num(c.balance)) / p * 100))) : (num(c.balance) ? 0 : 100); }
	function url(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : 'https://' + u; }
	// The project's website under its name, as a link (falls back to what the job is).
	function siteLine(c) {
		var w = site(c);
		return w ? '<a class="dwdc-url" href="https://' + esc(w) + '" target="_blank" rel="noopener">' + esc(w) + '</a>' : (c.job ? '<small>' + esc(c.job) + '</small>' : '');
	}
	function site(c) { return String(c.website || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); }
	// Project lists: the title is the company; with no company, the website; only then the project's own name.
	// The client's (person's) name goes underneath. "(on behalf of …)" notes are left off for a clean title.
	function cleanNm(s) { return String(s || '').split(/\s*\((?:on behalf of|for)\b/i)[0].replace(/\s+/g, ' ').trim(); }
	// Project title = the website's domain as words: brightside.now → "Bright Side", junkninjallc.com → "Junk Ninja LLC".
	// Run-together domains are split using the project's own names (company, client, project) plus common words.
	// No website: the company, then the project name.
	var DOMW = ('the a an and of for to in on at by my our your we us it all one new best pro top real true first prime big blue green red gold golden black white bright side light star sun sky moon sea bay lake river ocean coast north south east west city town country home homes house land solution solutions service services group company co studio studios design designs digital media marketing web site sites tech labs lab works shop store market supply care health fitness life living wellness spa beauty salon law legal firm attorney attorneys tax taxes course courses school academy learning finder find exam license realty real estate property properties capital finance financial consulting consultants partners agency foundation alliance center institute inn hotel cafe kitchen food farm farms garden gardens pet pets dog dogs auto car cars truck trucks clean cleaning painting paint roof roofing build builders construction plumbing electric energy solar power fossil free cyber buyers smart spun laundry junk ninja notch rapid pro quick fast easy simple modern classic vintage urban family kids art arts music sound photo photography video film travel tours event events wedding weddings growth soar block management therapy dream vending goods street chapman wealth horizon ria fashion team weave factory bagel ny parking college advice support inspect inspects inspection maintenance advisors advisor venture joint roasters coffee security fractional mall elegance point owner owners preferred great charter hill focus building buildings provident bio health pasadena mentor money invest investing investment investments insurance mortgage loans loan bank trust wealth planning plan tutor tutoring test prep training coach coaching yoga gym sport sports golf boat boats marine yacht dental dentist medical clinic doctor vet animal hair nail nails skin glow body mind soul spirit faith church ministry nonprofit global world national american local community').split(' ');
	function domWords(c) {
		var host = String(c.website || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/?#]/)[0];
		var parts = host.split('.'); if (parts.length < 2) { return ''; }
		var stem = parts.length > 2 && /^(co|com|org|net|gov|edu)$/.test(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[parts.length - 2];
		if (!stem) { return ''; }
		var k = clientOf(c), vocab = {};
		DOMW.forEach(function (w) { vocab[w] = 1; });
		var caps = {}; // words the project already writes in capitals (CIS, OCM, VDS…)
		[c.company, c.person, c.name, k && k.name, k && k.company].join(' ').split(/[^A-Za-z0-9]+/).forEach(function (w) { if (w.length > 1) { vocab[w.toLowerCase()] = 2; if (w.length <= 5 && w === w.toUpperCase() && /[A-Z]/.test(w)) { caps[w.toLowerCase()] = w; } } });
		var kw = function (w) { return !!(vocab[w] || /^\d+$/.test(w) || /^(llc|inc)$/.test(w) || (w.length > 4 && vocab[w.replace(/(ings|ing|ers|er|es|s|ed)$/, '')])); };
		var seg = function (s) { // fewest pieces, known words preferred; unknown runs stay together
			var n = s.length, best = [[0, []]];
			for (var i = 1; i <= n; i++) {
				best[i] = null;
				for (var j = Math.max(0, i - 24); j < i; j++) {
					if (!best[j]) { continue; }
					var w = s.slice(j, i), known = kw(w);
					var cost = best[j][0] + (known ? (vocab[w] === 2 ? 0.8 : w.length <= 2 ? 1.7 : 1) : 3 + w.length * 0.6);
					if (!best[i] || cost < best[i][0]) { best[i] = [cost, best[j][1].concat([w])]; }
				}
			}
			// join neighbouring unknown pieces back into one word
			var out = [];
			best[n][1].forEach(function (w) { var kn = kw(w); if (!kn && out.length && !out[out.length - 1].k) { out[out.length - 1].w += w; } else { out.push({ w: w, k: !!kn }); } });
			return out.map(function (o) { return o.w; });
		};
		var words = [];
		stem.split(/[-_]+/).forEach(function (p) { if (p) { words = words.concat(seg(p)); } });
		return words.map(function (w, i) { return caps[w] ? caps[w] : i > 0 && /^(of|and|by|for|the|a|an|in|on|at|to)$/.test(w) ? w : /^(llc|inc|pc|pllc|usa|ai|it|hvac|ny|ria|ca|la)$/.test(w) || (w.length <= 3 && !kw(w)) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
	}
	function projTitleAuto(c) { return domWords(c) || cleanNm(c.company) || c.name; }
	// A title typed in Edit ("Project title") wins; blank = the automatic one from the website.
	function projTitle(c) { return String(c.ptitle || '').trim() || projTitleAuto(c); }
	function projPerson(c) { var k = clientOf(c); return cleanNm(c.person) || (k && k.name) || ''; }
	function projSite(c) { return site(c); } // the website still shows under the title, next to the client's name
	// A toast with an Undo button (stays a little longer).
	function toastUndo(msg, undo) {
		var t = document.createElement('div'); t.className = 'dwdc-toast dd-toastu'; t.innerHTML = '<span></span><button type="button">Undo</button>'; t.firstChild.textContent = msg;
		t.querySelector('button').addEventListener('click', function () { t.remove(); undo(); });
		document.body.appendChild(t); setTimeout(function () { t.classList.add('out'); }, 5000); setTimeout(function () { t.remove(); }, 5500);
	}
	function toast(msg, bad) {
		var t = document.createElement('div'); t.className = 'dwdc-toast' + (bad ? ' bad' : ''); t.textContent = msg;
		document.body.appendChild(t); setTimeout(function () { t.classList.add('out'); }, 2200); setTimeout(function () { t.remove(); }, 2700);
	}
	function fail(e) { toast(e.message || 'Something went wrong', true); }
	// Deletes that wait a few seconds with an Undo button. The real delete runs when the toast goes,
	// or right away if the page is hidden or closed first.
	var PEND_DEL = [];
	function delUndo(msg, undo, commit) {
		var job = { commit: commit, done: false }, run = function () { if (job.done) { return; } job.done = true; PEND_DEL = PEND_DEL.filter(function (j) { return j !== job; }); commit(); };
		PEND_DEL.push(job);
		[].forEach.call(document.querySelectorAll('.dwdc-toast.undo'), function (o) { o.remove(); });
		var el = document.createElement('div'); el.className = 'dwdc-toast undo'; el.setAttribute('role', 'status');
		el.innerHTML = '<span></span><button type="button">Undo</button>'; el.firstChild.textContent = msg;
		document.body.appendChild(el);
		var tm = setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 400); run(); }, 6000);
		el.querySelector('button').addEventListener('click', function () { if (job.done) { return; } job.done = true; clearTimeout(tm); PEND_DEL = PEND_DEL.filter(function (j) { return j !== job; }); el.remove(); undo(); toast('Restored'); });
	}
	document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { PEND_DEL.slice().forEach(function (j) { if (!j.done) { j.done = true; j.commit(); } }); PEND_DEL = []; } });

	var ICON = {
		link: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
		mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/>',
		star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
		grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
		user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
		users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
		brief: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
		todo: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
		server: '<rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><line x1="6" y1="7" x2="6.01" y2="7"/><line x1="6" y1="17" x2="6.01" y2="17"/>',
		done: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
		archive: '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5" rx="1"/><line x1="10" y1="12" x2="14" y2="12"/>',
		search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
		plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
		logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
		check: '<polyline points="20 6 9 17 4 12"/>',
		down: '<path d="m6 9 6 6 6-6"/>',
		right: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
		left: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
		menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
		x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
		home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
		filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
		mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
		bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
		clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
		pause: '<circle cx="12" cy="12" r="10"/><line x1="10" y1="15" x2="10" y2="9"/><line x1="14" y1="15" x2="14" y2="9"/>',
		card: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
		dollar: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
		refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
		list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
		wp: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'
	};
	function ic(n, size) { return '<svg class="dwdc-ic" width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; }

	// Status colors: blue active, violet limbo, green done/paid, teal hosting, orange leads/owed, red overdue.
	// Dream Desk statuses: "Pending" is the old "In limbo" (waiting on the client).
	var TONE = { active: 'blue', limbo: 'red', hold: 'steel', complete: 'green', leads: 'deep', archive: 'steel', hosting: 'navy' };
	var LABEL = { active: 'Active', limbo: 'Limbo', hold: 'On hold', complete: 'Completed', leads: 'Lead', archive: 'Archived' };
	function avatar() { return ''; } // client avatars removed: names carry the rows
	function avatarOld(c, size, tone) { return '<span class="dwdc-av t-' + (tone || TONE[c.list] || 'blue') + (size ? ' s' + size : '') + '">' + esc(initials(c.name)) + '</span>'; }
	var STATUS = [['active', 'Active'], ['hold', 'On hold'], ['limbo', 'Limbo'], ['complete', 'Completed']];
	function statusSelect(c) {
		return '<select class="dwdc-stage t-' + (TONE[c.list] || 'gray') + '" data-status-of="' + c.id + '" title="Change status">' + STATUS.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === c.list ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>';
	}
	function pill(text, tone) { return '<span class="dwdc-pill t-' + tone + '">' + esc(text) + '</span>'; }

	/* ---------- derived ---------- */
	function by(list) { return S.contacts.filter(function (c) { return c.list === list; }); }
	function hosting() { return S.contacts.filter(function (c) { return num(c.hosting) > 0 && c.list !== 'archive'; }); }
	// When a completed job finished: the date it was marked complete, else the last payment, else the latest dated job.
	function doneDate(c) {
		if (c.completed) { return c.completed; }
		var best = c.last_paid || '';
		(c.jobs || []).forEach(function (j) { var t = j.date ? new Date(/^\d{4}-/.test(j.date) ? j.date : '1 ' + j.date) : null; if (t && !isNaN(t)) { var iso = t.toISOString().slice(0, 10); if (iso > best) { best = iso; } } });
		if (!best && c.deadline) { best = c.deadline; }
		return best;
	}
	function byDone(a, b) { var x = doneDate(a), y = doneDate(b); return x === y ? (a.name < b.name ? -1 : 1) : (x < y ? 1 : -1); }
	function working() { return S.contacts.filter(function (c) { return c.list === 'active' || c.list === 'hold' || c.list === 'limbo'; }); }
	function stageOf(c) { return c.list === 'leads' ? (c.stage || 'new') : (c.stage === 'onboarding' && c.list !== 'complete' ? 'onboarding' : 'active'); }
	function leadRows() {
		return S.contacts.filter(function (c) { return c.list === 'leads' || ((c.onboarded || c.stage === 'onboarding') && (c.list === 'active' || c.list === 'hold' || c.list === 'limbo')); })
			.sort(function (a, b) { return (received(a) < received(b)) ? 1 : -1; });
	}
	function received(c) { return c.onboarded || c.last_entry_date || c.created; }
	function openLeads() { return leadRows().filter(function (c) { var s = stageOf(c); return s !== 'lost' && s !== 'active'; }); }
	// Lists Mike reorders by dragging: saved ids first in his order, anything new on top.
	// Price sort for the Active and Leads lists: click the Price header → high to low → low to high → back to your order.
	// Column sort: S.psort[key] is "desc"/"asc" (price) or "col:desc"/"col:asc" for any other column (PCOLS).
	var PCOLS = {
		price: function (c) { return num(c.price); },
		name: function (c) { return String(clientName(c) || c.name || '').toLowerCase(); },
		contact: function (c) { return String(c.email || c.phone || '').toLowerCase(); },
		source: function (c) { return String(c.last_entry || String(c.source || 'Added by hand').replace(/^Website form: /, '')).toLowerCase(); },
		stage: function (c) { return ['new', 'contacted', 'active', 'lost'].indexOf(c.stage && c.stage !== 'onboarding' ? c.stage : 'new'); },
		received: function (c) { return String(received(c) || ''); },
		followup: function (c) { return String(c.followup || ''); }
	};
	function psplit(d) { d = String(d || ''); var i = d.indexOf(':'); return i < 0 ? { col: d ? 'price' : '', dir: d } : { col: d.slice(0, i), dir: d.slice(i + 1) }; }
	function psort(key, list) {
		var d = psplit((S.psort || {})[key]), get = PCOLS[d.col];
		if (!get) { return list; }
		return list.slice().sort(function (a, b) {
			var x = get(a), y = get(b);
			if (x === '' && y !== '') { return 1; } // blanks always last
			if (y === '' && x !== '') { return -1; }
			var r = typeof x === 'number' ? x - y : (x < y ? -1 : x > y ? 1 : 0);
			return d.dir === 'asc' ? r : -r;
		});
	}
	function phead(key, label, col) {
		col = col || 'price';
		var d = psplit((S.psort || {})[key]), on = d.col === col ? d.dir : '';
		return '<button type="button" class="dwdc-sorth' + (on ? ' on' : '') + '" data-psort="' + key + '" data-pcol="' + col + '" title="Sort by ' + esc(label.toLowerCase()) + '">' + label + ' <i>' + (on === 'asc' ? '↑' : on === 'desc' ? '↓' : '↕') + '</i></button>';
	}
	function inOrder(key, list) {
		var ids = (S.order && S.order[key]) || [], pos = {};
		ids.forEach(function (id, i) { pos[id] = i; });
		var fresh = list.filter(function (c) { return !(c.id in pos); }), kept = list.filter(function (c) { return c.id in pos; }).sort(function (a, b) { return pos[a.id] - pos[b.id]; });
		return fresh.concat(kept);
	}
	// Paid = the rest of the balance came in today: logged as a payment so it counts in "Made in <month>".
	// Upwork money is stored after Upwork's 10% fee (like the Upwork file), and the whole balance is cleared.
	function markPaid(id, btn) {
		var c = S.full[id] || contact(id), gross = c ? num(c.balance) : 0;
		if (c && c.upwork_hold) { // Upwork money just reached the bank: count it from today
			if (btn) { btn.disabled = true; }
			api('/contact/' + id + '/upwork-release', 'POST', {}).then(function (x) { upsert(x.project); S.full[id] = x.project; return reload(); })
				.then(function () { render(); toast('Marked paid · Upwork money added to this month'); }).catch(function (er) { if (btn) { btn.disabled = false; } fail(er); });
			return;
		}
		if (!gross) { if (btn) { btn.disabled = true; } allPaid(id).then(function (x) { upsert(x); S.full[x.id] = x; return reload(); }).then(function () { render(); toast('Marked paid'); }).catch(function (er) { if (btn) { btn.disabled = false; } fail(er); }); return; }
		var pm = ['Upwork', 'Stripe', 'PayPal'].indexOf(c.pay_method) > -1 ? c.pay_method : 'Other', up = pm === 'Upwork';
		var amt = up ? Math.round(gross * 90) / 100 : gross;
		// Upwork: the fee isn't always 10%, so the payment form opens (Upwork, pending in Upwork) for the real amount.
		if (up) { S.modal = { type: 'pay', project: id, markpaid: 1, vals: { amount: String(amt), date: DWDC.today, upstage: 0, note: 'Upwork · final payment' } }; render(); return; } // Paid = all paid: defaults to "in my bank"
		if (btn) { btn.disabled = true; }
		api('/contact/' + id + '/payment', 'POST', { amount: amt, method: pm, date: DWDC.today, note: 'Marked paid' + (up ? ' · after Upwork fee (' + money(gross) + ' gross)' : '') })
			.then(function () { return allPaid(id); })
			.then(function (x) { upsert(x); S.full[x.id] = x; return reload(); })
			.then(function () { render(); toast(money(amt) + ' paid · added to this month'); })
			.catch(function (er) { if (btn) { btn.disabled = false; } fail(er); });
	}
	// "Paid" means the whole project is paid (Mike's rule): any of its payments still marked "in Upwork" move to
	// In bank (counted today), nothing is left owed and the Pending mark comes off. Resolves with the saved project.
	function allPaid(id) {
		var c = S.full[id] || contact(id), held = c && (c.payments || []).some(function (p) { return p.status === 'held'; });
		var rel = (held || (c && c.upwork_hold) || num(upOf(c).pend) || num(upOf(c).avail)) ? api('/contact/' + id + '/upwork-release', 'POST', {}) : Promise.resolve();
		return rel.then(function () { return api('/contact/' + id, 'POST', { balance: '0', paymark: '' }); });
	}
	// What a project will actually deposit: Upwork money arrives after Upwork's 10% fee.
	function netOf(c) { var b = num(c.balance); return c.pay_method === 'Upwork' ? Math.round(b * 90) / 100 : b; }
	function pendDeposit(list) { return list.filter(function (c) { return c.paymark === 'pending'; }).reduce(function (a, c) { return a + netOf(c); }, 0); }
	/* 'Paid' only when there's a price or a payment; a project with no price yet says so. */
	// Shown when nothing is owed: 'Paid' only if money was actually recorded; never just because a price is set.
	function paidWord(c) { var uw = upOf(c); if (!num(c.billed) && !num(c.stripe) && !num(c.paypal) && !num(c.manual) && (num(uw.pend) || num(uw.avail))) { return 'In Upwork'; } return num(c.billed) || num(c.stripe) || num(c.paypal) || num(c.manual) || (c.payments || []).some(function (x) { return x.status === 'paid'; }) ? 'Paid' : num(c.price) ? 'Unpaid' : 'No price yet'; }
	function owed(list) { return list.reduce(function (s, c) { return s + num(c.balance); }, 0); }
	// Upwork money stages (Mike moves each payment himself): owed → pending in Upwork (5-day hold) → ready to withdraw → in bank.
	function upOf(c) { return (c && c.up) || { pend: 0, avail: 0, pnext: '', items: [] }; }
	function inBankOf(c) { return num(c.billed) + num(c.stripe) + num(c.paypal) + num(c.manual); }
	function upTotals() {
		var t = { pend: 0, avail: 0, pnext: '', items: [] };
		S.contacts.forEach(function (c) { var u = upOf(c); t.pend += num(u.pend); t.avail += num(u.avail); if (u.pnext && (!t.pnext || u.pnext < t.pnext)) { t.pnext = u.pnext; } (u.items || []).forEach(function (x) { t.items.push({ c: c, x: x }); }); });
		return t;
	}
	// Coloured bar + words: where a project's money sits.
	function stageBar(c) {
		var u = upOf(c), ow = num(c.balance), bank = inBankOf(c), pe = num(u.pend), av = num(u.avail), tot = ow + bank + pe + av;
		if (!tot || !(pe || av || (bank && ow))) { return ''; }
		var seg = function (v, cls, tip) { return v > 0 ? '<i class="' + cls + '" style="width:' + (v / tot * 100).toFixed(1) + '%" title="' + tip + ': ' + money(v) + '"></i>' : ''; };
		var words = [pe ? money(pe) + ' pending' + (u.pnext ? ' · ' + fmt(u.pnext) : '') : '', av ? money(av) + ' ready to withdraw' : ''].filter(Boolean).join(' · ');
		return '<span class="dd-sbar">' + seg(bank, 'b', 'In bank') + seg(av, 'a', 'Ready to withdraw') + seg(pe, 'p', 'Pending in Upwork') + seg(ow, 'o', 'Owed') + '</span>' + (words ? '<small class="dd-swords">' + words + '</small>' : '');
	}
	function payNo(n) { return n ? ' <em class="dd-payno" title="Payment #' + n + ' on this project">#' + n + '</em>' : ''; } // which payment of the project (display only)
	function paySeq(c, i) { var s = c && c.pay_seq; return s && s[String(i)] ? payNo(+s[String(i)]) : ''; }
	function payNext(c) { return c ? payNo((+c.pay_n || 0) + 1) : ''; }
	function upChip(x) {
		if ((x.source || '') !== 'Upwork' && x.status !== 'held') { return x.status === 'paid' || !x.status ? '<em class="dd-schip b">In bank</em>' : ''; }
		if (x.status === 'held') {
			var free = new Date(Date.parse(String(x.date).slice(0, 10) + 'T12:00:00') + 5 * 864e5).toISOString().slice(0, 10);
			return free > DWDC.today ? '<em class="dd-schip p">Pending in Upwork · available ' + fmt(free) + '</em>' : '<em class="dd-schip a">Ready to withdraw</em>';
		}
		return x.status === 'paid' ? '<em class="dd-schip b">In bank</em>' + (x.earned ? '<em class="dd-schip-s">client paid ' + fmt(x.earned) + '</em>' : '') : '';
	}
	// "In bank" checkbox for one Upwork payment, with a date row once ticked.
	function bankChk(pid, i, x) {
		if ((x.source || '') !== 'Upwork' || ['held', 'paid'].indexOf(x.status || 'paid') < 0) { return ''; }
		var k = pid + ':' + i;
		if (S.pbank === k) {
			return '<span class="dd-bankf"><span>Reached your bank on</span><input type="date" data-pbankdate value="' + DWDC.today + '" max="' + DWDC.today + '"><button type="button" class="dd-btn primary sm" data-pbanksave="' + k + '">Save</button><button type="button" class="dd-btn ghost sm" data-pbankx>Cancel</button></span>';
		}
		return '<label class="dd-bankchk" title="Tick when this money has been transferred to your bank"><input type="checkbox" data-pbank="' + k + '"' + (x.status === 'paid' ? ' checked' : '') + '>In bank</label>';
	}
	function openTasks() { return S.tasks.filter(function (t) { return !t.done; }); }
	function match(c) {
		var q = S.q.toLowerCase().trim();
		return !q || [c.name, c.person, clientName(c), c.email, c.phone, c.company, c.website, c.job].join(' ').toLowerCase().indexOf(q) > -1;
	}
	/* clients (people) and their projects */
	function clientRec(id) { for (var i = 0; i < S.clients.length; i++) { if (S.clients[i].id === id) { return S.clients[i]; } } return null; }
	function clientOf(c) { return c && c.client ? clientRec(c.client) : null; }
	function clientName(c) { var k = clientOf(c); return k ? k.name : (c.person || ''); }
	function projectsOf(cid) { return S.contacts.filter(function (c) { return c.client === cid; }); }
	function clientCell(c) {
		var k = clientOf(c), em = (k && k.email) || c.email;
		return '<span class="dwdc-nm"><span>' + (k ? '<a class="dwdc-clink" href="#cl/' + k.id + '">' + esc(k.name) + '</a>' : '<b class="nm2">' + esc(c.person || '—') + '</b>') + (em ? '<small>' + esc(em) + '</small>' : '') + '</span></span>';
	}
	// New-lead alarm: check right away and every minute; pop the window whenever an unconfirmed lead is waiting.
	function nlCheck() {
		api('/new-leads').then(function (x) {
			S.newLeads = (x && x.leads) || [];
			if (S.newLeads.length && (!S.modal || S.modal.type === 'newlead') && !(S.nlLater && Date.now() - S.nlLater < 180000)) { S.modal = { type: 'newlead' }; render(); }
			else if (!S.newLeads.length && S.modal && S.modal.type === 'newlead') { S.modal = null; render(); }
		}).catch(function () {});
	}
	setTimeout(nlCheck, 2500); setInterval(nlCheck, 60000);
	function reload() {
		return api('').then(function (r) { S.health = r.health || null; S.tax = r.tax || null; S.madeM = r.made_month || null; S.contacts = r.contacts.filter(Boolean); S.tasks = r.tasks.filter(Boolean); S.clients = (r.clients || []).filter(Boolean); S.money = r.money || {}; S.upfeed = r.upfeed || null; S.costs = r.costs || {}; S.trends = r.trends || null; S.wins = r.wins || { list: [], undated: 0 }; S.ads = r.ads || null; S.meet = r.meetings || null; S.order = r.order || {}; });
	}

	/* ---------- routing ---------- */
	var TITLES = {
		home: ['', '', 'Dream Web Digital'], leads: ['Clients', 'All', 'Leads'], onboarding: ['Clients', 'Onboarding', 'Forms'],
		todos: ['Plan', '', 'To-Dos'], goals: ['Plan', '', 'Goals'], mindfulness: ['Plan', '', 'Mindfulness'], fitness: ['Plan', '', 'Fitness'], travel: ['Plan', '', 'Travel'], connections: ['Settings', 'Connections', ''], hosting: ['Clients', 'Hosting', 'Clients'], archive: ['More', 'Archive', ''],
		search: ['Search', 'Search', 'Results'], personal: ['Personal', 'To-Do', 'List'], money: ['Money', 'Business', 'Revenue'], income: ['Money', 'Income', 'Overview'], reviews: ['Clients', 'Get', 'Reviews'], claude: ['', 'Claude', ''], clients: ['Clients', 'All', 'Clients'], projects: ['Projects', 'All', 'Projects']
	};
	var OLD = { dashboard: 'home', jobs: 'projects/active', completed: 'projects/complete', forms: 'leads' };
	function route() {
		var h = location.hash.replace(/^#/, '').replace(/^clients\/active$/, 'projects/active').split('/'); // Clients → Active opens the active projects list
		if (OLD[h[0]]) { return { view: OLD[h[0]].split('/')[0], arg: OLD[h[0]].split('/')[1] || '', id: 0 }; }
		if (h[0] === 'todos' && !h[1]) { return { view: 'personal', arg: 'calendar', id: 0 }; } // Calendar and To-dos are one page
		if (h[0] === 'personal' && !h[1]) { return { view: 'home', arg: '', id: 0 }; } // one dashboard now
		return { view: TITLES[h[0]] || h[0] === 'client' || h[0] === 'cl' || h[0] === 'host' ? h[0] : 'home', arg: h[1] || '', id: +h[1] || 0 };
	}
	// Newer Dream Desk live? Reload on the next page change (never while typing or with a pop-up open).
	var verNew = false, verAt = Date.now();
	function verCheck() { if (verNew || !DWDC.ver || Date.now() - verAt < 5 * 60000) { return; } verAt = Date.now(); api('/version').then(function (x) { if (x && x.ver && x.ver !== DWDC.ver) { verNew = true; } }).catch(function () {}); }
	setInterval(verCheck, 5 * 60000);
	document.addEventListener('visibilitychange', function () { if (!document.hidden) { verAt = 0; verCheck(); } });
	window.addEventListener('hashchange', function () { if (verNew && !S.modal) { location.reload(); } });
	window.addEventListener('hashchange', function () {
		var r = route();
		if (r.view !== 'search' && S.prev !== r.view + r.arg) { S.q = ''; }
		if (r.view !== 'client' && r.view !== 'search' && r.view !== 'cl' && r.view !== 'host') { S.back = r.view + (r.arg ? '/' + r.arg : ''); }
		S.edit = false; S.cardTodo = 0; document.body.classList.remove('dwdc-menu-open');
		if ((r.view === 'client' || r.view === 'host') && !S.full[r.id]) { load(r.id); }
		render(true); window.scrollTo(0, 0);
	});
	function go(h) { if (location.hash === '#' + h) { render(true); } else { location.hash = h; } }

	/* ---------- Get-the-app notice (hidden inside the installed app) ---------- */
	var INSTALL = null;
	window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); INSTALL = e; if (S.contacts.length) { render(); } });
	window.addEventListener('appinstalled', function () { INSTALL = null; try { localStorage.setItem('dwdcAppOff', '1'); } catch (er) {} render(); });
	function isInstalled() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
	function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
	function isPhone() { return /android|iphone|ipod|mobile/i.test(navigator.userAgent); }
	// Display-only tidy-up of calendar titles synced from ClickUp (Google keeps the original).
	function ptx(s) { var m = /^🔄\s*(.+?)\s*::.*Hosting Client List\s*$/.exec(String(s || '')); return m ? 'Hosting renewal: ' + m[1] : String(s || ''); }
	// Google sync health: connected, or stopped (no sync for 2+ hours).
	function gStale(GL) { if (!GL || !GL.at) { return false; } var t = new Date(GL.at.replace(' ', 'T') + 'Z').getTime(); return Date.now() - t > 2 * 3600 * 1000; }
	/* ---------- Personal: bank spending, subscriptions, connections ---------- */
	var PTAGS = { urgent: 'Urgent', important: 'Important', errand: 'Errand', birthday: 'Birthday', home: 'Home', work: 'Work', health: 'Health', bills: 'Bills' };
	function isFlight(t) { return /\bflights?\b|✈|\bairlines?\b|\bairways\b|\b(AA|DL|UA|WN|B6|AS|NK|F9|G4)\s?\d{2,4}\b/.test(String(t || '')); }
	// A flight on the calendar: buttons that open the booking email in Gmail (boarding pass, confirmation), searched by
	// flight number, in the Google account the event came from (gacct: '' = work, 'personal'), plus the other account.
	function flightMail(pt) {
		var t = String(pt.text || ''), fn = /\b([A-Z][A-Z0-9]|[A-Z0-9][A-Z])\s?(\d{1,4})\b/.exec(t), dest = /flight (?:to|from) ([^()]+?)\s*(?:\(|$)/i.exec(t);
		var q = fn ? '"' + fn[1] + ' ' + fn[2] + '" OR "' + fn[1] + fn[2] + '"' : '(flight OR itinerary OR "boarding pass" OR confirmation)' + (dest ? ' "' + dest[1].trim() + '"' : '');
		// Whose Gmail: the calendar's own account when the sync knows it (gowner); otherwise flights are personal by default.
		var G = DWDC.gmail || {}, own = String(pt.gowner || '').toLowerCase();
		var mine = own && own.indexOf('@') > 0 ? own : (pt.gacct === 'work' ? G.work : G.personal || G.work);
		var other = [G.personal, G.work].filter(function (a) { return a && a.toLowerCase() !== String(mine).toLowerCase(); })[0];
		var url = function (acct, extra) { return 'https://mail.google.com/mail/' + (acct ? '?authuser=' + encodeURIComponent(acct) : '') + '#search/' + encodeURIComponent(q + (extra || '')); };
		var direct = /^https:\/\/mail\.google\.com\//.test(pt.gsrc || '') ? pt.gsrc + (pt.gsrc.indexOf('authuser=') < 0 && mine ? (pt.gsrc.indexOf('?') < 0 ? '?' : '&') + 'authuser=' + encodeURIComponent(mine) : '') : '';
		var label = function (a) { return a === G.personal ? 'personal' : a === G.work ? 'work' : a; };
		// Each search opens BOTH Gmail accounts (one tab each): the link itself plus data-also for the other account.
		var known = own && own.indexOf('@') > 0; // the calendar sync says which account the flight is on: open only that one
		var both = function (extra) { return 'href="' + esc(url(mine, extra)) + '" target="_blank" rel="noopener"'; }; // one tab, the right account only (opening the other account too left the WORK tab on top)
		return '<div class="dd-flm">' + (direct ? '<a class="dwdc-btn sm" href="' + esc(direct) + '" target="_blank" rel="noopener">' + lu('mail', 14) + 'Open the booking email</a>' : '')
			+ '<a class="' + (direct ? 'dwdc-btn2' : 'dwdc-btn') + ' sm" ' + both('') + '>' + (direct ? '' : lu('mail', 14)) + 'Find the booking email</a>'
			+ '<a class="dwdc-btn2 sm" ' + both(' "boarding pass"') + '>Boarding pass</a>'
			+ (other ? '<a class="dd-hlink" href="' + esc(url(other)) + '" target="_blank" rel="noopener">Not there? Search ' + label(other) + ' Gmail</a>' : '')
			+ '<small>' + (direct ? 'Opens the email Google made this flight from. ' : '') + 'Opens your ' + label(mine) + ' Gmail (' + esc(mine) + ') for ' + esc(fn ? 'flight ' + fn[1] + ' ' + fn[2] : 'this flight') + '.</small></div>';
	}
	function tagOf(x) { return x.tag || (/birthday|bday/i.test(x.text || '') ? 'birthday' : ''); }
	function money2(v) { return '$' + (+v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
	function bData() {
		if (!S.bank && !S.bankLoading) { S.bankLoading = true; api('/bank').then(function (d) { S.bank = d; S.bankLoading = false; render(); }).catch(function () { S.bankLoading = false; }); }
		return S.bank;
	}
	function plData() {
		if (!S.plaid && !S.plaidLoading) { S.plaidLoading = true; api('/plaid').then(function (d) { S.plaid = d; S.plaidLoading = false; render(); }).catch(function () { S.plaidLoading = false; }); }
		return S.plaid;
	}
	function bankUpload(file) {
		var rd = new FileReader();
		rd.onload = function () {
			toast('Reading ' + file.name + '…');
			api('/bank', 'POST', { csv: String(rd.result || ''), name: file.name, account: /credit|card|visa|mastercard/i.test(file.name) ? 'Bank of America · Credit card' : 'Bank of America' })
				.then(function (d) { S.bank = d; render(); toast(d.added + ' new transactions added (' + d.read + ' read)'); }).catch(fail);
		};
		rd.readAsText(file);
	}
	function plaidConnect() {
		toast('Opening Plaid…');
		var go = function () {
			api('/plaid', 'POST', { action: 'link' }).then(function (x) {
				var h = window.Plaid.create({
					token: x.link_token,
					onSuccess: function (pt, meta) {
						toast('Connected — pulling your transactions…');
						api('/plaid', 'POST', { action: 'exchange', public_token: pt, institution: (meta && meta.institution && meta.institution.name) || 'Bank' })
							.then(function (s) { S.plaid = s; S.bank = null; render(); toast((s.sync && s.sync.added || 0) + ' transactions imported'); }).catch(fail);
					},
					onExit: function (err) { if (err) { toast(err.display_message || err.error_message || 'Plaid closed', true); } }
				});
				h.open();
			}).catch(fail);
		};
		if (window.Plaid) { go(); return; }
		var sc = document.createElement('script'); sc.src = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js'; sc.onload = go; sc.onerror = function () { toast('Couldn’t load Plaid', true); }; document.head.appendChild(sc);
	}
	function spendingView() {
		var B = bData();
		if (!B) { return emptyRow('Loading…'); }
		var months = Object.keys(B.months || {});
		var upl = '<label class="dwdc-btn2 dwdc-upbtn sm">' + ic('plus', 13) + 'Upload Bank of America CSV<input type="file" accept=".csv,text/csv" data-bankcsv hidden></label>';
		if (!B.count) {
			return '<section class="dwdc-card pad dwdc-bankempty"><div class="dwdc-cardh"><h2>Connect your bank</h2></div><p>No bank transactions yet. Connect Bank of America through Plaid (automatic, daily) or upload a download from bankofamerica.com. Steps are in <a href="#personal" data-openconn>Personal → Connections</a>.</p><div class="dwdc-farow">' + upl + '<button class="dwdc-btn" data-openconn>' + ic('link', 14) + 'See connection steps</button></div></section>';
		}
		var ym = S.bMonth && B.months[S.bMonth] ? S.bMonth : months[0], mo = B.months[ym] || { in: 0, out: 0, cats: {} };
		var idx = months.indexOf(ym), prev = B.months[months[idx + 1]];
		var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		var label = function (k) { return MN[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); };
		var diff = prev ? mo.out - prev.out : 0;
		var cats = Object.keys(mo.cats || {});
		var maxC = cats.length ? mo.cats[cats[0]] : 1;
		var bSide = S.bSide === 'business' || S.bSide === 'personal' ? S.bSide : '';
		var tx = (B.tx || []).filter(function (t) { return t.date.slice(0, 7) === ym && (!S.bCat || t.cat === S.bCat) && (!bSide || (bSide === 'business') === !!t.biz); });
		var wentBox = function (sk) {
			var X = mo[sk === 'business' ? 'b' : 'p'] || { out: 0, cats: {} }, ks = Object.keys(X.cats || {}), mxc = ks.length ? X.cats[ks[0]] : 1, on = bSide === sk;
			return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>' + (sk === 'business' ? 'Business' : 'Personal') + ' · ' + money(X.out) + '</h2>' + (on ? '<button class="dwdc-lnk sm2" data-bside="" data-bcat="">Show all</button>' : '<button class="dwdc-lnk sm2" data-bside="' + sk + '">See transactions</button>') + '</div><div class="dwdc-pcats">' + (ks.length ? ks.map(function (c) { return '<div class="' + (on && S.bCat === c ? 'on' : '') + '" data-bside="' + sk + '" data-bcat="' + esc(c) + '"><span>' + esc(c) + '</span><i style="width:' + Math.max(3, Math.round(X.cats[c] / mxc * 100)) + '%"></i><b>' + money(X.cats[c]) + '</b></div>'; }).join('') : '<p class="dwdc-mutp">No ' + sk + ' spending this month.</p>') + '</div></section>';
		};
		var trend = months.slice(0, 12).reverse(), maxT = Math.max.apply(null, trend.map(function (k) { return B.months[k].out; }).concat([1]));
		return '<div class="dwdc-pmonth"><button class="dwdc-btn2 sm" data-bmonth="' + (months[idx + 1] || '') + '"' + (months[idx + 1] ? '' : ' disabled') + '>‹</button><b>' + label(ym) + '</b><button class="dwdc-btn2 sm" data-bmonth="' + (months[idx - 1] || '') + '"' + (idx > 0 ? '' : ' disabled') + '>›</button></div>'
			+ (function () {
				// 1. Total balance across the bank accounts (live from Plaid). 2. Money in this month. 3. Ad spend.
				var BL = (B.balances && B.balances.accounts ? B.balances.accounts : []).filter(function (x) { return x.type === 'checking'; }), bv = function (x) { return x.available != null ? x.available : (x.current || 0); }, tot = BL.reduce(function (a, x) { return a + bv(x); }, 0);
				var bname = function (x) { return (x.business ? 'Business' : 'Personal') + ' ••' + esc(x.mask); };
				var bal = '<div class="dwdc-kpi navy"><small>Total balance · available</small><strong>' + (BL.length ? money2(tot) : '—') + '</strong><span>' + (BL.length ? BL.slice().sort(function (a, b) { return (b.business ? 1 : 0) - (a.business ? 1 : 0); }).map(function (x) { return bname(x) + ' ' + money2(bv(x)); }).join(' · ') + (B.balances.at ? '<br>Updated ' + fmt(B.balances.at.slice(0, 10)) + ' ' + B.balances.at.slice(11, 16) : '') : 'Balances show once Bank of America syncs through Plaid') + '</span></div>';
				var inBox = '<div class="dwdc-kpi"><small>Money in</small><strong>' + money(mo.in) + '</strong><span>Deposits &amp; income in ' + label(ym).split(' ')[0] + ' (not transfers between accounts)</span></div>';
				var AS = (B.adspend && B.adspend.months && B.adspend.months[ym]) || {}, cn = AS.connects || 0, gg = AS.google || 0;
				var ads = '<div class="dwdc-kpi coral wide"><small>Advertising spend · ' + label(ym) + '</small><strong>' + money(cn + gg) + '</strong><span>Upwork Connects ' + money(cn) + ' · Google Ads ' + (B.adspend && B.adspend.google_on ? money(gg) : 'not connected') + '</span></div>';
				return '<div class="dwdc-kpis two">' + bal + inBox + '</div><div class="dwdc-kpis one">' + ads + '</div>';
			})()
			+ '<div class="dwdc-prow2 top">'
			+ wentBox('personal') + wentBox('business') + '</div><div class="dd-sp-trend">'
			+ '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Spending by month</h2><button class="dwdc-askbtn sm" data-askai="personal">' + ic('bolt', 13) + 'Ask AI</button></div><div class="dwdc-btrend">' + trend.map(function (k) { return '<button class="' + (k === ym ? 'on' : '') + '" data-bmonth="' + k + '" title="' + label(k) + ': ' + money(B.months[k].out) + '"><i style="height:' + Math.max(4, Math.round(B.months[k].out / maxT * 100)) + '%"></i><small>' + MN[+k.slice(5, 7) - 1].slice(0, 3) + '</small></button>'; }).join('') + '</div></section>'
			+ '</div>'
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2 split"><h2>' + (bSide ? (bSide === 'business' ? 'Business · ' : 'Personal · ') : '') + (S.bCat ? esc(S.bCat) + ' · ' : '') + label(ym) + ' transactions</h2>' + upl + '</div>' + (tx.length ? tx.map(function (t) {
				return '<div class="dwdc-prow"><span class="d">' + fmt(t.date) + '</span><span class="w"><b>' + esc(t.desc) + '</b><small>' + (t.biz ? 'Business' : 'Personal') + ' · ' + esc(t.cat) + ' · ' + esc(t.acct) + '</small></span><span class="a ' + (t.amt > 0 ? 'in' : 'out') + '">' + (t.amt > 0 ? '+' : '−') + money(Math.abs(t.amt)) + '</span><span></span></div>';
			}).join('') : emptyRow('No transactions here.')) + '</section>'
			+ '<p class="dwdc-mutp sm">' + B.count + ' transactions on file · latest ' + (B.last ? fmt(B.last) : '—') + '</p>';
	}
	function subsView() {
		var B = bData();
		if (!B) { return emptyRow('Loading…'); }
		var subs = (B.subs || []).filter(function (s) { return s.status !== 'ignore'; });
		if (!B.count) { return spendingView(); }
		var act = subs.filter(function (s) { return !s.stopped; }), mo = act.reduce(function (a, s) { return a + s.monthly; }, 0);
		var cancel = act.filter(function (s) { return s.status === 'cancel'; }), save = cancel.reduce(function (a, s) { return a + s.yearly; }, 0);
		var raised = act.filter(function (s) { return s.raised > 0; });
		var row = function (s) {
			return '<div class="dwdc-subr' + (s.status ? ' ' + s.status : '') + (s.stopped ? ' stopped' : '') + '"><div class="w"><b>' + esc(s.name) + '</b><small>' + money(s.amount) + ' ' + s.cycle + ' · ' + s.count + ' charges since ' + fmt(s.first, true) + (s.stopped ? ' · <em>looks stopped</em>' : ' · next ~' + fmt(s.next)) + (s.raised ? ' · <em class="up">price up ' + money(s.raised) + '</em>' : '') + '</small></div>'
				+ '<span class="a">' + money(s.monthly) + '<small>/mo</small></span>'
				+ '<div class="dwdc-subact"><button class="' + (s.status === 'keep' ? 'on' : '') + '" data-sub="' + esc(s.merchant) + '" data-st="keep">Keep</button><button class="' + (s.status === 'cancel' ? 'on bad' : '') + '" data-sub="' + esc(s.merchant) + '" data-st="cancel">Cancel</button><button data-sub="' + esc(s.merchant) + '" data-st="ignore" title="Not a subscription">' + ic('x', 12) + '</button></div></div>';
		};
		return '<div class="dwdc-kpis"><div class="dwdc-kpi navy"><small>Recurring charges</small><strong>' + money(mo) + '<small>/mo</small></strong><span>' + act.length + ' active · ' + money(mo * 12) + ' a year</span></div><div class="dwdc-kpi coral"><small>Marked to cancel</small><strong>' + money(save) + '<small>/yr</small></strong><span>' + cancel.length + ' subscription' + (cancel.length === 1 ? '' : 's') + '</span></div><div class="dwdc-kpi"><small>Price increases</small><strong>' + raised.length + '</strong><span>' + (raised.length ? raised.map(function (s) { return esc(s.name); }).slice(0, 3).join(', ') : 'None spotted') + '</span></div></div>'
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2 split"><h2>Recurring charges &amp; subscriptions</h2><button class="dwdc-askbtn sm" data-askai="personal">' + ic('bolt', 13) + 'Ask AI what to cut</button></div>'
			+ (act.length ? act.map(row).join('') : emptyRow('No repeating charges found yet — they show up after two or more months of transactions.')) + '</section>'
			+ (subs.filter(function (s) { return s.stopped; }).length ? '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>Stopped or paused</h2></div>' + subs.filter(function (s) { return s.stopped; }).map(row).join('') + '</section>' : '')
			+ '<p class="dwdc-mutp sm">Found by looking for the same merchant charging a similar amount on a regular schedule. Tap ✕ on anything that isn’t a subscription. Dream Desk can’t cancel for you — “Cancel” is your reminder list.</p>';
	}
	function connPanel() {
		var G = S.pGoogle, GL = G && G.last, P = plData(), B = S.bank;
		if (!G && !S.pGoogleLoading) { S.pGoogleLoading = true; api('/personal/google').then(function (x) { S.pGoogle = x; render(); }).catch(function () {}); }
		var st = function (on, txt) { return '<span class="dwdc-conn-st ' + (on ? 'on' : 'off') + '">' + (txt || (on ? 'Connected' : 'Not set up')) + '</span>'; };
		var banks = P && P.banks && P.banks.length;
		var google = '<div class="dwdc-conn"><h3>' + ic('todo', 16) + 'Google Tasks &amp; Calendar' + st(!!GL && !gStale(GL), GL && gStale(GL) ? 'Stopped syncing' : '') + '</h3>' + (GL ? '<small class="dwdc-conn-last">Last synced ' + fmt(GL.at, true) + ' ' + esc(GL.at.slice(11, 16)) + ' UTC · every 15 minutes</small>' : '') + (gStale(GL) ? '<p class="dwdc-warn">No sync for over 2 hours. Open the script at script.google.com and press Run on <b>setup</b> again (it re-creates the 15-minute timer).</p>' : '')
			+ '<p>Two-way: to-dos ↔ Google Tasks, and your Google Calendar ↔ the Personal calendar (edits and deletes included).</p>'
			+ '<ol><li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener"><b>script.google.com → New project</b></a> as mike@dreamwebdigital.com.</li><li>Click <b>Services +</b> on the left, add <b>Google Tasks API</b>, then click <b>Services +</b> again and add <b>Google Calendar API</b>.</li><li>Delete what’s in the editor and paste the script:' + (G ? '<div class="dwdc-conn-url"><code>Dream Desk personal sync script</code><button class="dwdc-lnk sm2" data-copy="' + esc(G.script) + '">Copy script</button></div>' : ' <i>loading…</i>') + '</li><li>Save, choose <b>setup</b> next to Run, press <b>Run</b>, and allow access.</li></ol></div>';
		var bank = '<div class="dwdc-conn"><h3>' + ic('dollar', 16) + 'Bank of America' + st(banks || (B && B.count), banks ? 'Connected via Plaid' : (B && B.count ? 'CSV uploads' : '')) + '</h3>'
			+ (banks ? '<ul class="dwdc-files">' + P.banks.map(function (b) { return '<li><span><b>' + esc(b.institution) + '</b><small>' + esc((b.accounts || []).join(', ') || 'Accounts') + (b.synced ? ' · synced ' + fmt(b.synced, true) : '') + (b.error ? ' · <em class="bad">' + esc(b.error) + '</em>' : '') + '</small></span><button class="dwdc-lnk sm2" data-plremove="' + esc(b.id) + '">Disconnect</button></li>'; }).join('') + '</ul><div class="dwdc-farow"><button class="dwdc-btn2 sm" data-plsync>' + ic('refresh', 13) + 'Sync now</button><button class="dwdc-btn2 sm" data-plconnect>' + ic('plus', 13) + 'Add another account</button></div>' : '')
			+ '<p><b>Option 1 — automatic (Plaid), like Rocket Money.</b> Plaid is the service banks use to share transactions with apps. It syncs daily. Your bank login happens on Plaid’s own screen; Dream Desk never sees it.</p>'
			+ '<ol><li>Create a free account at <a href="https://dashboard.plaid.com/signup" target="_blank" rel="noopener"><b>dashboard.plaid.com</b></a> (choose “personal / building for myself”).</li><li>In the Plaid dashboard go to <b>Developers → Keys</b> and copy your <b>client_id</b> and your <b>Production secret</b>. If Production isn’t available yet, click <b>Request access</b> (Plaid’s free/limited production is enough for one person). Bank of America also needs Plaid’s <b>OAuth</b> registration, which the dashboard walks you through.</li><li>Paste them here and save:<div class="dwdc-conn-f col"><input placeholder="Plaid client_id" data-plk="client_id" autocomplete="off"><input type="password" placeholder="Plaid Production secret" data-plk="secret" autocomplete="off"><button class="dwdc-btn sm" data-plkeys>Save Plaid keys</button></div>' + (P && P.ready ? '<small class="dwdc-ok">Keys saved (' + esc(P.env) + ').</small>' : '') + '</li><li>Click <button class="dwdc-btn sm coral" data-plconnect' + (P && P.ready ? '' : ' disabled') + '>' + ic('link', 13) + 'Connect Bank of America</button>, pick Bank of America and sign in.</li></ol>'
			+ '<p><b>Option 2 — upload a file (works today).</b> On bankofamerica.com open your account → <b>Download</b> → pick a date range (up to 18 months) → <b>File type: Microsoft Excel (.csv)</b>. Do it for checking and for each credit card, then add the files here. Re-uploading overlaps is fine — duplicates are skipped.</p>'
			+ '<label class="dwdc-btn2 dwdc-upbtn sm">' + ic('plus', 13) + 'Upload Bank of America CSV<input type="file" accept=".csv,text/csv" data-bankcsv hidden></label>'
			+ (B && B.files && B.files.length ? '<ul class="dwdc-files">' + B.files.slice().reverse().slice(0, 6).map(function (f) { return '<li><span><b>' + esc(f.name) + '</b><small>' + fmt(f.from, true) + ' – ' + fmt(f.to, true) + ' · ' + f.rows + ' rows · ' + f.new + ' new · added ' + fmt(f.uploaded, true) + '</small></span></li>'; }).join('') + '</ul>' : '')
			+ '<p class="dwdc-mutp sm">ChatGPT’s link to your bank belongs to OpenAI’s account, so Dream Desk can’t borrow it — but it’s the same kind of connection as Option 1.</p></div>';
		var ai = '<div class="dwdc-conn"><h3>' + ic('bolt', 16) + 'Claude AI (finance chatbot)' + st(!CHAT.needKey) + '</h3><p>Powers “Ask AI” on your Personal pages: spending trends, subscriptions to cut, “how much did I spend on dining last month?”, upcoming bills. It uses the same Claude key as the business Ask AI.</p>'
			+ (CHAT.needKey ? '<ol><li>Get a key at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener"><b>console.anthropic.com → API Keys</b></a>.</li><li>Click <b>Ask AI</b> below and paste it in the box that appears (it’s stored on your server only).</li></ol>' : '') + '<button class="dwdc-btn sm" data-askai="personal">' + ic('bolt', 13) + 'Ask AI about my money</button></div>';
		return '<section class="dwdc-card pad dwdc-mcard wide dwdc-collapse dwdc-pconn' + (S.pConnOpen ? ' open' : '') + '"><button class="dwdc-cardh dwdc-colh" data-pconnopen aria-expanded="' + !!S.pConnOpen + '"><h2>Connections</h2><span class="dwdc-pconn-sum">' + [GL ? 'Google ✓' : 'Google —', banks ? 'Bank ✓' : (B && B.count ? 'Bank (CSV)' : 'Bank —'), CHAT.needKey ? 'AI —' : 'AI ✓'].join(' · ') + '</span>' + ic('right', 16) + '</button>'
			+ (S.pConnOpen ? '<div class="dwdc-conns">' + google + bank + ai + '</div>' : '') + '</section>';
	}

	/* ---------- Personal: to-dos, finances, bills (Mike's own, not the business) ---------- */
	function pData() {
		if (!S.pers && !S.persLoading) { S.persLoading = true; api('/personal').then(function (d) { S.pers = d; S.persLoading = false; render(); }).catch(function (e) { S.persLoading = false; fail(e); }); }
		return S.pers;
	}
	function pSave(kind, item, msg) {
		return api('/personal', 'POST', { kind: kind, item: item }).then(function (d) { S.pers = d; render(); if (msg) { toast(msg); } }).catch(fail);
	}
	function pDel(kind, id, msg) {
		return api('/personal', 'POST', { kind: kind, 'delete': id }).then(function (d) { S.pers = d; render(); if (msg) { toast(msg); } }).catch(fail);
	}
	function pMonthKey(d) { return (d || DWDC.today).slice(0, 7); }
	// Next due date of a bill on/after today, and whether this period is paid.
	function billNext(b) {
		var t = DWDC.today, y = +t.slice(0, 4), m = +t.slice(5, 7);
		var pad = function (n) { return ('0' + n).slice(-2); };
		var dim = function (yy, mm) { return new Date(yy, mm, 0).getDate(); };
		var due, key;
		if (b.freq === 'yearly') {
			due = y + '-' + pad(b.month) + '-' + pad(Math.min(b.day, dim(y, b.month)));
			key = String(y);
			if (due < t && b.paid && b.paid[key]) { due = (y + 1) + '-' + pad(b.month) + '-' + pad(Math.min(b.day, dim(y + 1, b.month))); key = String(y + 1); }
		} else if (b.freq === 'weekly') {
			var dt = new Date(t + 'T12:00:00'), wd = (b.day - 1) % 7; // day 1 = Monday
			var diff = (wd + 1 - dt.getDay() + 7) % 7; dt.setDate(dt.getDate() + diff);
			due = dt.toISOString().slice(0, 10); key = due;
		} else {
			due = y + '-' + pad(m) + '-' + pad(Math.min(b.day, dim(y, m)));
			key = y + '-' + pad(m);
			if (due < t && b.paid && b.paid[key]) { var ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1; due = ny + '-' + pad(nm) + '-' + pad(Math.min(b.day, dim(ny, nm))); key = ny + '-' + pad(nm); }
		}
		var paid = !!(b.paid && b.paid[key]);
		return { due: due, key: key, paid: paid, late: !paid && !b.autopay && due < t };
	}
	function billMonthly(b) { return b.freq === 'yearly' ? b.amount / 12 : b.freq === 'weekly' ? b.amount * 52 / 12 : b.amount; }
	function ptSend() {
		var m = S.modal; if (!m || m.type !== 'paddtask' || m.busy) { return; }
		var q = String(m.draft || '').trim(); if (!q) { return; }
		m.msgs.push({ role: 'user', content: q }); m.draft = ''; m.busy = true; render();
		api('/personal/plan', 'POST', { messages: m.msgs.concat(m.tasks && m.tasks.length ? [] : []), smart: m.smart ? 1 : 0 }).then(function (r) {
			if (S.modal !== m) { return; }
			m.msgs.push({ role: 'assistant', content: r.reply || (r.tasks.length ? 'Here’s what I’ll add.' : 'Got it.') });
			if (r.tasks && r.tasks.length) { m.tasks = r.tasks; }
		}).catch(function (e) { m.msgs.push({ role: 'assistant', content: 'Sorry — ' + e.message }); }).then(function () { m.busy = false; render(); setTimeout(function () { var x = document.querySelector('.dwdc-addlog'); if (x) { x.scrollTop = x.scrollHeight; } var ta = document.querySelector('[data-ptdraft]'); if (ta && window.innerWidth > 768) { ta.focus(); } }, 30); });
	}
	function ptMic() {
		var m = S.modal, SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!m || !SR) { return; }
		if (m.rec) { m.rec.stop(); return; }
		var rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false;
		var base = (m.draft ? m.draft + ' ' : '');
		rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; } m.draft = base + t; var ta = document.querySelector('[data-ptdraft]'); if (ta) { ta.value = m.draft; } };
		rec.onend = function () { m.rec = null; m.listening = false; render(); if (String(m.draft || '').trim()) { ptSend(); } };
		rec.onerror = function (e) { m.rec = null; m.listening = false; render(); if (e.error === 'not-allowed') { toast('Allow the microphone to talk to it', true); } };
		m.rec = rec; m.listening = true; render(); rec.start();
	}
	function pTodoRow(t) {
		var src = t.source ? '<span class="dwdc-psrc ' + (t.source === 'Google Calendar' ? 'cal' : 'gt') + '">' + esc(t.source === 'Google Calendar' ? 'Calendar' : 'Google Tasks') + '</span>' : '';
		var meta = [t.due ? (t.due === DWDC.today ? 'Today' : fmt(t.due)) + (t.time ? ' · ' + t.time : '') : '', t.note ? 'Has notes' : ''].filter(Boolean).join(' · ');
		return '<div class="dwdc-todo' + (t.done ? ' done' : '') + (t.due && t.due < DWDC.today && !t.done ? ' late' : '') + '" data-ptask="' + t.id + '"><span class="dwdc-chk" data-ptoggle="' + t.id + '">' + ic('check', 12) + '</span>'
			+ '<span class="dwdc-tt"><b>' + esc(ptx(t.text)) + '</b><small>' + src + esc(meta) + '</small></span>'
			+ (t.link && !t.done ? '<a class="dwdc-btn sm coral" href="' + esc(t.link) + '" target="_blank" rel="noopener">Join</a>' : '') + '<button class="dwdc-del" data-pdel="todos:' + t.id + '" title="Delete">' + ic('x', 14) + '</button></div>';
	}
	function personalView(r) {
		var D = pData(), tab = r.arg || 'home';
		if (!D) { return emptyRow('Loading…'); }
		var kpi = function (label, val, sub, tone) { return '<div class="dwdc-kpi' + (tone ? ' ' + tone : '') + '"><small>' + label + '</small><strong>' + val + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; };
		if (tab === 'finances') {
			var ym = S.pMonth || pMonthKey(), MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
			var rows = D.money.filter(function (x) { return x.date.slice(0, 7) === ym; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
			var inc = rows.filter(function (x) { return x.type === 'income'; }).reduce(function (a, x) { return a + x.amount; }, 0);
			var out = rows.filter(function (x) { return x.type !== 'income'; }).reduce(function (a, x) { return a + x.amount; }, 0);
			var billsMo = D.bills.reduce(function (a, b) { return a + billMonthly(b); }, 0);
			var yy = +ym.slice(0, 4), mm = +ym.slice(5, 7), shift = function (n) { var d = new Date(yy, mm - 1 + n, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); };
			var cats = {}; rows.filter(function (x) { return x.type !== 'income'; }).forEach(function (x) { var c = x.cat || 'Other'; cats[c] = (cats[c] || 0) + x.amount; });
			var catList = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
			return '<div class="dwdc-pmonth"><button class="dwdc-btn2 sm" data-pmonth="' + shift(-1) + '">‹</button><b>' + MN[mm - 1] + ' ' + yy + '</b><button class="dwdc-btn2 sm" data-pmonth="' + shift(1) + '">›</button></div>'
				+ '<div class="dwdc-kpis">' + kpi('Money in', money(inc), rows.filter(function (x) { return x.type === 'income'; }).length + ' entries', 'navy') + kpi('Money out', money(out), rows.filter(function (x) { return x.type !== 'income'; }).length + ' entries', 'coral') + kpi('Left over', money(inc - out), 'Bills run about ' + money(billsMo) + ' / month') + '</div>'
				+ '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Add money in or out</h2></div>'
				+ '<form class="dwdc-pform" data-pform="money"><select name="type"><option value="expense">Money out</option><option value="income">Money in</option></select><input name="label" placeholder="What was it? (e.g. Groceries)" required><input name="amount" inputmode="decimal" placeholder="$0.00" required><input name="cat" placeholder="Category" list="dwdc-pcats"><input name="date" type="date" value="' + (ym === pMonthKey() ? DWDC.today : ym + '-01') + '"><button class="dwdc-btn">' + ic('plus', 14) + 'Add</button></form>'
				+ '<datalist id="dwdc-pcats">' + ['Groceries', 'Dining', 'Gas', 'Car', 'Home', 'Health', 'Shopping', 'Travel', 'Fun', 'Gifts', 'Paycheck', 'Side job', 'Other'].map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist></section>'
				+ (catList.length ? '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Where it went</h2></div><div class="dwdc-pcats">' + catList.map(function (c) { return '<div><span>' + esc(c) + '</span><i style="width:' + Math.max(4, Math.round(cats[c] / out * 100)) + '%"></i><b>' + money(cats[c]) + '</b></div>'; }).join('') + '</div></section>' : '')
				+ '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>' + MN[mm - 1] + ' entries</h2></div>' + (rows.length ? rows.map(function (x) {
					return '<div class="dwdc-prow"><span class="d">' + fmt(x.date) + '</span><span class="w"><b>' + esc(x.label || (x.type === 'income' ? 'Money in' : 'Money out')) + '</b>' + (x.cat ? '<small>' + esc(x.cat) + '</small>' : '') + '</span><span class="a ' + (x.type === 'income' ? 'in' : 'out') + '">' + (x.type === 'income' ? '+' : '−') + money(x.amount) + '</span><button class="dwdc-del" data-pdel="money:' + x.id + '" title="Delete">' + ic('x', 14) + '</button></div>';
				}).join('') : emptyRow('Nothing logged this month yet.')) + '</section>';
		}
		if (tab === 'bills') {
			var bl = D.bills.map(function (b) { return { b: b, n: billNext(b) }; }).sort(function (a, b) { return a.n.paid - b.n.paid || (a.n.due < b.n.due ? -1 : 1); });
			var mo = D.bills.reduce(function (a, b) { return a + billMonthly(b); }, 0);
			var dueSoon = bl.filter(function (x) { return !x.n.paid && x.n.due <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); });
			var late = bl.filter(function (x) { return x.n.late; });
			return '<div class="dwdc-kpis">' + kpi('Bills per month', money(mo), D.bills.length + ' bills · ' + money(mo * 12) + ' a year', 'navy') + kpi('Due in 7 days', String(dueSoon.length), money(dueSoon.reduce(function (a, x) { return a + x.b.amount; }, 0)), dueSoon.length ? 'coral' : '') + kpi('Late', String(late.length), late.length ? 'Mark them paid once done' : 'All caught up') + '</div>'
				+ '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Add a bill</h2></div>'
				+ '<form class="dwdc-pform" data-pform="bills"><input name="name" placeholder="Bill (e.g. Rent, Phone)" required><input name="amount" inputmode="decimal" placeholder="$0.00" required><select name="freq"><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="weekly">Weekly</option></select><label class="dwdc-pday"><span>Due day</span><input name="day" type="number" min="1" max="31" value="1"></label><label class="dwdc-pchk"><input type="checkbox" name="autopay"> Autopay</label><button class="dwdc-btn">' + ic('plus', 14) + 'Add</button></form>'
				+ '<p class="dwdc-mutp sm">Yearly bills use the due day of the month you add them in; weekly bills use 1 = Monday … 7 = Sunday.</p></section>'
				+ '<section class="dwdc-card">' + (bl.length ? bl.map(function (x) {
					var b = x.b, n = x.n;
					return '<div class="dwdc-prow bill' + (n.paid ? ' paid' : '') + (n.late ? ' late' : '') + '"><span class="dwdc-chk" data-pbillpaid="' + b.id + '" title="' + (n.paid ? 'Mark not paid' : 'Mark paid') + '">' + ic('check', 12) + '</span><span class="w"><b>' + esc(b.name) + '</b><small>' + (b.freq === 'yearly' ? 'Yearly' : b.freq === 'weekly' ? 'Weekly' : 'Monthly') + (b.autopay ? ' · Autopay' : '') + '</small></span><span class="d2">' + (n.paid ? 'Paid' : n.late ? 'Late · ' + fmt(n.due) : 'Due ' + fmt(n.due)) + '</span><span class="a">' + money(b.amount) + '</span><button class="dwdc-del" data-pdel="bills:' + b.id + '" title="Delete">' + ic('x', 14) + '</button></div>';
				}).join('') : emptyRow('No bills yet. Add your first one above.')) + '</section>';
		}
		if (tab === 'spending') { return spendingView(); }
		if (tab === 'subs') { return subsView(); }
		if (tab === 'home') {
			var today = DWDC.today, addD = function (n) { var d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
			var tmin = function (x) { if (!x.time) { return -1; } var q = /^(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(x.time) || [0, 0, 0]; return (+q[1] % 12 + (/p/i.test(q[3] || '') ? 12 : 0)) * 60 + +q[2]; };
			var openT = D.todos.filter(function (x) { return !x.done; });
			var late = openT.filter(function (x) { return x.due && x.due < today && !x.gevent; });
			var todayT = openT.filter(function (x) { return x.due === today || (!x.due && !x.gevent); }).sort(function (a, b) { return tmin(a) - tmin(b); });
			var nodate = openT.filter(function (x) { return !x.due; });
			var soon = openT.filter(function (x) { return x.due > today && x.due <= addD(14); }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : tmin(a) - tmin(b); });
			var bdays = D.todos.filter(function (x) { return /birthday/i.test(x.text) && x.due >= today && x.due <= addD(60); }).sort(function (a, b) { return a.due < b.due ? -1 : 1; });
			var mk = pMonthKey(), mrows = D.money.filter(function (x) { return x.date.slice(0, 7) === mk; });
			var inc = mrows.filter(function (x) { return x.type === 'income'; }).reduce(function (a, x) { return a + x.amount; }, 0), out = mrows.filter(function (x) { return x.type !== 'income'; }).reduce(function (a, x) { return a + x.amount; }, 0);
			var BK = bData(), bm = BK && BK.months && BK.months[mk];
			if (bm) { inc += bm.in; out += bm.out; }
			var subsMo = BK && BK.subs ? BK.subs.filter(function (x) { return !x.stopped && x.status !== 'ignore'; }).reduce(function (a, x) { return a + x.monthly; }, 0) : 0;
			var bl = D.bills.map(function (b) { return { b: b, n: billNext(b) }; }).filter(function (x) { return !x.n.paid; }).sort(function (a, b) { return a.n.due < b.n.due ? -1 : 1; });
			var billsMo = D.bills.reduce(function (a, b) { return a + billMonthly(b); }, 0);
			var row = function (x, showDate) {
				var when = showDate ? (x.due === addD(1) ? 'Tomorrow' : new Date(x.due + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })) : (x.time || (x.gevent ? 'All day' : ''));
				return '<button type="button" class="dwdc-ph-row ' + (x.gevent ? 'ev' : 'td') + (isFlight(x.text) ? ' flight' : '') + '" data-ptask="' + x.id + '">' + (x.gevent ? '<i class="dot"></i>' : '<span class="dwdc-chk" data-ptoggle="' + x.id + '">' + ic('check', 11) + '</span>') + '<span class="tx"><b>' + esc(ptx(x.text)) + '</b>' + (when ? '<small>' + esc(when) + (showDate && x.time ? ' · ' + esc(x.time) : '') + '</small>' : '') + '</span></button>';
			};
			// this week strip
			var wk = '', start = new Date(today + 'T12:00:00'); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
			for (var wi = 0; wi < 7; wi++) {
				var wd = new Date(start); wd.setDate(start.getDate() + wi); var ws = wd.toISOString().slice(0, 10);
				var its = D.todos.filter(function (x) { return x.due === ws && !x.done; });
				wk += '<div class="dwdc-wk-d' + (ws === today ? ' today' : '') + (ws < today ? ' past' : '') + '" data-pday="' + ws + '"><small>' + wd.toLocaleDateString('en-US', { weekday: 'short' }) + '</small><b>' + wd.getDate() + '</b>' + its.slice(0, 3).map(function (x) { return '<span class="' + (x.gevent ? 'ev' : 'td') + '">' + esc(ptx(x.text)) + '</span>'; }).join('') + (its.length > 3 ? '<em>+' + (its.length - 3) + ' more</em>' : '') + '</div>';
			}
			var greet = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
			// Combined checking balance (business + personal), live from Plaid (refreshed at most every 30 min).
			var bbox = (function () {
				var BA = BK && BK.balances && BK.balances.accounts ? BK.balances.accounts.filter(function (x) { return x.type === 'checking'; }) : [];
				var bv = function (x) { return x.available != null ? x.available : (x.current || 0); }, tot = BA.reduce(function (a, x) { return a + bv(x); }, 0);
				if (!BK) { return '<a class="dwdc-pbal" href="#personal/spending"><small>Bank balance today</small><strong>…</strong></a>'; }
				if (!BA.length) { return '<a class="dwdc-pbal" href="#personal/spending"><small>Bank balance today</small><strong>—</strong><span>Connect your bank in Personal → Spending to see it here.</span></a>'; }
				return '<a class="dwdc-pbal" href="#personal/spending"><div><small>Bank balance today · business + personal</small><strong>' + money2(tot) + '</strong><span>Available in checking' + (BK.balances.at ? (function () { var u = new Date(BK.balances.at.replace(' ', 'T') + 'Z'), sameDay = u.toDateString() === new Date().toDateString(); return ' · updated ' + (sameDay ? '' : u.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ') + u.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); })() : '') + '</span></div>'
					+ '<ul>' + BA.slice().sort(function (a, b) { return (b.business ? 1 : 0) - (a.business ? 1 : 0); }).map(function (x) { return '<li><small>' + (x.business ? 'Business' : 'Personal') + ' ••' + esc(x.mask) + '</small><b>' + money2(bv(x)) + '</b></li>'; }).join('') + '</ul></a>';
			})();
			// One to-do list, in order: Today → Overdue → To-do (no date) → Upcoming. Filter by category pill.
			var ftag = S.pTag || '', okTag = function (x) { return !ftag || tagOf(x) === ftag; };
			var trow = function (x, showDate) { var tg = tagOf(x); return row(x, showDate).replace('</b>', '</b>' + (tg ? '<em class="dwdc-ptag t-' + tg + '">' + PTAGS[tg] + '</em>' : '')); };
			// Sections: Overdue → Today → Tomorrow → This week (to Sunday) → This month → No date.
			var isoOf = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
			var t0 = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
			var tmr = isoOf(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 1));
			var wkEnd = isoOf(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + (7 - (t0.getDay() || 7))));
			var byDue = function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : tmin(a) - tmin(b); };
			var secs = [
				['Overdue', late.slice().sort(function (a, b) { return a.due < b.due ? 1 : -1; }), true],
				['Today', todayT.filter(function (x) { return x.due === today; }), false],
				['Tomorrow', openT.filter(function (x) { return x.due === tmr; }).sort(byDue), false],
				['This week', openT.filter(function (x) { return x.due > tmr && x.due <= wkEnd; }).sort(byDue), true],
				['This month', openT.filter(function (x) { return x.due > wkEnd && x.due > tmr && x.due.slice(0, 7) === today.slice(0, 7); }).sort(byDue).slice(0, 80), true],
				['No date', openT.filter(function (x) { return !x.due && !x.gevent; }), false]
			];
			var allOpen = openT.filter(function (x) { return !x.gevent; });
			var pills = '<div class="dwdc-ptagf"><button type="button" class="' + (!ftag ? 'on' : '') + '" data-ptagf="">All <b>' + allOpen.length + '</b></button>' + Object.keys(PTAGS).map(function (k) { var n = allOpen.filter(function (x) { return tagOf(x) === k; }).length; return n || ftag === k ? '<button type="button" class="t-' + k + (ftag === k ? ' on' : '') + '" data-ptagf="' + k + '">' + PTAGS[k] + ' <b>' + n + '</b></button>' : ''; }).join('') + '</div>';
			var listHtml = secs.map(function (sc) {
				var its = sc[1].filter(okTag).filter(function (x) { return !S.pNoEv || !x.gevent; });
				return its.length ? '<p class="dwdc-ptl-h' + (sc[0] === 'Overdue' ? ' late' : '') + '">' + sc[0] + ' <b>' + its.length + '</b></p>' + its.map(function (x) { return trow(x, sc[2]); }).join('') : '';
			}).join('');
			var todoCard = card('cd-ptodo1', '<header class="dwdc-dhead"><span class="dwdc-dic">' + ic('todo', 18) + '</span><h2>' + (S.pNoEv ? 'Personal' : 'To-Do List') + ' <span class="dwdc-cnt">' + allOpen.length + '</span></h2>' + (S.pNoEv ? '<a href="#todos">Open ' + ic('right', 14) + '</a>' : '') + '<button type="button" class="dwdc-btn coral sm dwdc-addtask" data-addtask>' + ic('plus', 14) + 'Add task</button></header>',
				pills + '<div class="dwdc-ptl">' + (listHtml || emptyRow(ftag ? 'Nothing tagged ' + PTAGS[ftag] + '.' : 'Nothing on your list. Nice.')) + '</div>');
			// Right side: bank balance, then the month calendar (day squares; clicking a day opens that day).
			var calHtml = personalView({ view: 'personal', arg: 'calendar' });
			S.pParts = { todo: todoCard, bank: bbox };
			return '<p class="dwdc-pgreet">' + greet + ', Michael. Here’s your day.</p>'
				+ '<div class="dwdc-phome"><div class="dwdc-phl">' + todoCard + '</div><div class="dwdc-phr">'
				+ bbox
				+ '<div class="dwdc-phcal">' + calHtml + '</div>'
				+ '</div></div>' + connPanel();
		}
		if (tab === 'calendar') { return calPage(D); }
		if (tab === 'done') {
			var dn = D.todos.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.done_at || '') < (a.done_at || '') ? -1 : 1; });
			return '<section class="dwdc-card">' + (dn.length ? '<div class="dwdc-todos donelist">' + dn.map(pTodoRow).join('') + '</div>' : emptyRow('Nothing completed yet.')) + '</section>';
		}
		// To-do
		var open = D.todos.filter(function (t) { return !t.done && (!S.pNoEv || !t.gevent); }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
		var done = D.todos.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.done_at || '') < (a.done_at || '') ? -1 : 1; });
		var G = S.pGoogle, GL = G && G.last;
		if (!G && !S.pGoogleLoading) { S.pGoogleLoading = true; api('/personal/google').then(function (x) { S.pGoogle = x; render(); }).catch(function () {}); }
		return '<section class="dwdc-card dwdc-ptodo"><div class="dwdc-cardh pad2"><h2>My To-Dos <span class="dwdc-cnt">' + open.length + '</span></h2></div><div class="dwdc-ptadd btnonly"><button type="button" class="dwdc-btn coral dwdc-addtask" data-addtask>' + ic('plus', 16) + 'Add task</button></div>'
			+ (open.length ? '<div class="dwdc-todos">' + open.map(pTodoRow).join('') + '</div>' : emptyRow('Nothing on your list.'))
			+ (done.length ? '<button class="dwdc-donebtn" data-pshowdone>' + (S.pShowDone ? 'Hide' : 'Show') + ' completed <b>' + done.length + '</b></button>' + (S.pShowDone ? '<div class="dwdc-todos donelist">' + done.slice(0, 40).map(pTodoRow).join('') + '</div>' : '') : '')
			+ '</section>'
			+ '<p class="dwdc-mutp sm dwdc-pgnote">' + (GL ? 'Google Tasks &amp; Calendar connected · last synced ' + fmt(GL.at, true) : 'Connect Google Tasks &amp; Calendar in <a href="#personal" data-openconn>Personal → Connections</a>.') + '</p>';
	}

	/* ---------- Quote of the day (non-dual teachers) — same quote all day, a new one each morning ---------- */
	var QUOTES = [
		['We’re all just walking each other home.', 'Ram Dass'],
		['The quieter you become, the more you can hear.', 'Ram Dass'],
		['Treat everyone you meet like God in drag.', 'Ram Dass'],
		['If you think you’re enlightened, go spend a week with your family.', 'Ram Dass'],
		['I would like my life to be a statement of love and compassion — and where it isn’t, that’s where my work lies.', 'Ram Dass'],
		['Love everyone, serve everyone, remember God.', 'Neem Karoli Baba (Maharaj-ji)'],
		['It is better to see God in everything than to try to figure it out.', 'Neem Karoli Baba (Maharaj-ji)'],
		['Wisdom tells me I am nothing. Love tells me I am everything. Between the two my life flows.', 'Sri Nisargadatta Maharaj'],
		['The mind creates the abyss, the heart crosses it.', 'Sri Nisargadatta Maharaj'],
		['All you need is already within you, only you must approach your self with reverence and love.', 'Sri Nisargadatta Maharaj'],
		['To know that you are a prisoner of your mind, that you live in an imaginary world of your own creation, is the dawn of wisdom.', 'Sri Nisargadatta Maharaj'],
		['This is the real secret of life — to be completely engaged with what you are doing in the here and now.', 'Alan Watts'],
		['The only way to make sense out of change is to plunge into it, move with it, and join the dance.', 'Alan Watts'],
		['You are an aperture through which the universe is looking at and exploring itself.', 'Alan Watts'],
		['Muddy water is best cleared by leaving it alone.', 'Alan Watts'],
		['Trying to define yourself is like trying to bite your own teeth.', 'Alan Watts'],
		['Nature loves courage. You make the commitment and nature will respond to that commitment by removing impossible obstacles.', 'Terence McKenna'],
		['The cost of sanity in this society is a certain level of alienation.', 'Terence McKenna'],
		['You are a divine being. You matter, you count. You come from realms of unimaginable power and light.', 'Terence McKenna'],
		['Enlightenment is a destructive process. It has nothing to do with becoming better or being happier.', 'Adyashanti'],
		['The present moment is filled with joy and happiness. If you are attentive, you will see it.', 'Thich Nhat Hanh'],
		['Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.', 'Thich Nhat Hanh'],
		['Walk as if you are kissing the Earth with your feet.', 'Thich Nhat Hanh'],
		['Because you are alive, everything is possible.', 'Thich Nhat Hanh'],
		['Smile, breathe, and go slowly.', 'Thich Nhat Hanh'],
		['Happiness is your nature. It is not wrong to desire it. What is wrong is seeking it outside when it is inside.', 'Ramana Maharshi'],
		['Your own Self-Realization is the greatest service you can render the world.', 'Ramana Maharshi'],
		['Realize deeply that the present moment is all you have.', 'Eckhart Tolle'],
		['Life is the dancer and you are the dance.', 'Eckhart Tolle']
	];
	// One quote a day: random, never repeating until every quote has been shown. X (or a swipe) hides it until tomorrow.
	function quoteBar() {
		var d = DWDC.today || new Date().toISOString().slice(0, 10), st = {};
		try { if (localStorage.getItem('dwdcQuoteHide') === d) { return ''; } st = JSON.parse(localStorage.getItem('dwdcQuote') || '{}') || {}; } catch (e) { st = {}; }
		if (st.day !== d || typeof st.i !== 'number' || !QUOTES[st.i]) {
			var used = (st.used || []).filter(function (i) { return i < QUOTES.length; });
			if (used.length >= QUOTES.length) { used = typeof st.i === 'number' ? [st.i] : []; }
			var left = QUOTES.map(function (q, i) { return i; }).filter(function (i) { return used.indexOf(i) < 0 && i !== st.i; });
			st = { day: d, i: left[Math.floor(Math.random() * left.length)], used: used.concat([]) };
			st.used.push(st.i);
			try { localStorage.setItem('dwdcQuote', JSON.stringify(st)); } catch (e) {}
		}
		// Two main quotes, taking turns day by day (by date, so phone and computer agree)
		var q = Math.round(Date.parse(d + 'T12:00:00Z') / 864e5) % 2 ? ['How you live today, is how you live your life.', 'Me'] : ['I’m curious to see what happens when I consistently show up for myself for an entire year.', 'Me'];
		return '<div class="dwdc-quote" data-quote><span class="dwdc-quote-q">“' + esc(q[0]) + '”</span><span class="dwdc-quote-a">— ' + esc(q[1]) + '</span><button type="button" class="dwdc-quote-x" data-quotex aria-label="Hide until tomorrow" title="Hide until tomorrow">' + ic('x', 14) + '</button></div>';
	}
	function hideQuote(el) {
		try { localStorage.setItem('dwdcQuoteHide', DWDC.today || new Date().toISOString().slice(0, 10)); } catch (e) {}
		if (el) { el.classList.add('gone'); setTimeout(function () { render(); }, 260); } else { render(); }
	}

	function appBanner() {
		if (DWDC.appOff) { return ''; } // closed with the X or a swipe: never shown again
		try { if (localStorage.getItem('dwdcAppOff3')) { return ''; } } catch (e) {}
		if (isInstalled()) {
			// Inside the installed app (e.g. on the phone): on Home, a way to get Dream Desk onto the computer too.
			if (route().view !== 'home') { return ''; }
			var dl = DWDC.app || (location.origin + '/desk/');
			return '<div class="dwdc-appb"><img src="' + esc(DWDC.appIcon) + '" alt=""><div><b>Install Dream Desk on your computer</b><span>Open ' + esc(dl.replace(/^https?:\/\//, '')) + ' in Chrome on your computer and click Install in the address bar.</span></div>'
				+ '<button class="dwdc-appb-go" data-copy="' + esc(dl) + '">Copy link</button><button class="dwdc-appb-go dwdc-appb-alt" data-appmail>Email me the link</button><button class="dwdc-appb-x" data-appoff aria-label="Close" title="Close">' + ic('x', 16) + '</button></div>';
		}
		try { if (localStorage.getItem('dwdcAppOff2')) { return ''; } } catch (e) {} // new key: shows again for anyone who hid the old banner
		// Install right here when the browser offers it; on a computer otherwise open /desk/, where Chrome shows its Install button.
		var btn = INSTALL ? '<button class="dwdc-appb-go" data-appinstall>Install app</button>'
			: isPhone() ? '<button class="dwdc-appb-go" data-appinfo>How to install</button>'
			: '<a class="dwdc-appb-go" href="' + esc(DWDC.app || '/desk/') + '?install=1" target="_blank" rel="noopener">Install on this computer</a><button class="dwdc-appb-go dwdc-appb-alt" data-appinfo>Get it on your phone</button>';
		return '<div class="dwdc-appb"><img src="' + esc(DWDC.appIcon) + '" alt=""><div><b>Get the Dream Desk app</b><span>Open your clients, projects and payments from your desktop or your phone’s home screen.</span></div>' + btn + '<button class="dwdc-appb-x" data-appoff aria-label="Hide">' + ic('x', 16) + '</button></div>';
	}
	// Close the install banner for good (this device right away, and every device through the account).
	function appOff() {
		DWDC.appOff = true;
		try { localStorage.setItem('dwdcAppOff2', '1'); localStorage.setItem('dwdcAppOff3', '1'); } catch (er) {}
		render();
		api('/app-off', 'POST', {}).catch(function () {});
	}
	// Swipe the banner sideways to close it.
	(function () {
		var sx = 0, sy = 0, el = null, dx = 0;
		document.addEventListener('touchstart', function (e) { el = e.target.closest && e.target.closest('.dwdc-appb'); if (!el || e.target.closest('button,a')) { el = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; el.style.transition = 'none'; }, { passive: true });
		document.addEventListener('touchmove', function (e) { if (!el) { return; } dx = e.touches[0].clientX - sx; if (Math.abs(e.touches[0].clientY - sy) > Math.abs(dx)) { return; } el.style.transform = 'translateX(' + dx + 'px)'; el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 300)); }, { passive: true });
		document.addEventListener('touchend', function () {
			if (!el) { return; }
			var b = el; el = null; b.style.transition = 'transform .2s, opacity .2s';
			if (Math.abs(dx) > 90) { b.style.transform = 'translateX(' + (dx > 0 ? 120 : -120) + '%)'; b.style.opacity = '0'; setTimeout(appOff, 200); }
			else { b.style.transform = ''; b.style.opacity = ''; }
		});
	})();
	function appModal() {
		var ios = '<li><b>iPhone:</b> open <a href="' + esc(DWDC.app) + '">' + esc(DWDC.app.replace(/^https?:\/\//, '')) + '</a> in <b>Safari</b>, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li>';
		var and = '<li><b>Android:</b> open the link in <b>Chrome</b>, tap the <b>⋮</b> menu, then <b>Install app</b> (or <b>Add to Home screen</b>).</li>';
		return '<div class="dwdc-appm">'
			+ (isPhone() ? '' : '<div class="dwdc-appqr"><img src="' + esc(DWDC.appQr) + '" alt="QR code for the Dream Desk app"><small>Scan with your phone camera</small></div>')
			+ '<div><ol>' + (isPhone() ? (isIOS() ? ios : and) : ios + and) + '<li>Sign in once. Dream Desk keeps you signed in.</li></ol>'
			+ '<p class="dwdc-mutp">App link: <a href="' + esc(DWDC.app) + '" target="_blank" rel="noopener">' + esc(DWDC.app) + '</a></p></div></div>';
	}
	/* ================= Dream Desk 1c shell (design handoff): tokens, sidebar, top bar, Home ================= */
	var LU = {
		snooze: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/>',
		lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
		dumbbell: '<path d="M14.4 14.4 9.6 9.6"/><path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z"/>',
		'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
		target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
		leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
		flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
		quote: '<path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/>',
		history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
		'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
		eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
		'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
		scale: '<circle cx="12" cy="5" r="3"/><path d="M6.5 8a2 2 0 0 0-1.905 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.925-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z"/>',
		pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
		'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
		footprints: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
		cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
		mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
		trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
		'dollar-sign': '<line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
		smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
		image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
		video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
		'sticky-note': '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',
		'list-checks': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
		'file-text': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
		hammer: '<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
		'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
		paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
		upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
		download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
		'file': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
		'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
		home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
		calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
		'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
		plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
		bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
		map: '<path d="M14.1 5.6 9.9 3.4a2 2 0 0 0-1.8 0L3.6 5.7A1 1 0 0 0 3 6.6v13.8a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.2a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9V4.6a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0zM9 3.2v15M15 5.8v15"/>',
		train: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16M12 3v8M8 19l-2 3M18 22l-2-3M8 15h.01M16 15h.01"/>',
		utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
		play: '<polygon points="6 3 20 12 6 21 6 3"/>',
		'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
		'clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
		pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
		check: '<path d="M20 6 9 17l-5-5"/>',
		users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
		cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
		star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
		'bar-chart-3': '<path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3"/>',
		'pie-chart': '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
		repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
		link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
		'layout-dashboard': '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
		sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
		'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
		copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
		globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
		'external-link': '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
		'panel-left': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
		search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
		plus: '<path d="M5 12h14M12 5v14"/>',
		sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
		moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
		mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
		'more-horizontal': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
		'list-filter': '<path d="M3 6h18M7 12h10M10 18h4"/>',
		bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
		'arrow-up-down': '<path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16"/>',
		zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
		x: '<path d="M18 6 6 18M6 6l12 12"/>',
		'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
		'chevron-down': '<path d="m6 9 6 6 6-6"/>',
		'chevron-right': '<path d="m9 18 6-6-6-6"/>',
		'chevron-left': '<path d="m15 18-6-6 6-6"/>',
		'chevrons-right': '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/>',
		menu: '<path d="M4 12h16M4 6h16M4 18h16"/>',
		grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
		'chevrons-down': '<path d="m7 6 5 5 5-5M7 13l5 5 5-5"/>',
		'chevrons-up': '<path d="m17 11-5-5-5 5M17 18l-5-5-5 5"/>',
		columns: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
		'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
		'alert-circle': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
		user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
		activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'
	};
	function lu(n, s) { return '<svg class="lu" width="' + (s || 16) + '" height="' + (s || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (LU[n] || '') + '</svg>'; }
	function ddGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
	function ddSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
	// Project page boxes, open or closed per project, kept in this browser until changed (survives refresh).
	// { projectId: { boxKey: 1 = closed, 0 = open } }. null = never touched, so the box uses its usual default.
	function pboxAll() { try { return JSON.parse(ddGet('dreamdesk-pbox', '{}')) || {}; } catch (e) { return {}; } }
	// One layout for every project: opening or closing a box is saved and every project page opens the same way next time.
	function pboxGet(pid, key) { var a = pboxAll()['*']; return a && a[key] != null ? !!a[key] : null; }
	function pboxSet(pid, key, closed) { var a = pboxAll(); a['*'] = a['*'] || {}; a['*'][key] = closed ? 1 : 0; ddSet('dreamdesk-pbox', JSON.stringify(a)); }
	// Every project box without its own open/close heading gets a close button; closed boxes show just their heading.
	function pboxDecorate(pid) {
		[].forEach.call(app.querySelectorAll('.dwdc-screen section.dd-card'), function (sec) {
			var hd = sec.querySelector(':scope > header');
			if (!hd || hd.classList.contains('dd-ntog') || sec.classList.contains('k-assets') || hd.querySelector('.dd-boxtog')) { return; }
			var km = String(sec.className).match(/\bk-([a-z0-9]+)/), key = km ? km[1] : sec.classList.contains('dd-ptoday') ? 'today' : sec.classList.contains('dd-zoom') ? 'zoom' : '';
			if (!key) { return; }
			// Summary, emails and website logins start closed; every other box starts open. Opening one by hand is remembered.
			var shut = ['sum', 'mail', 'acc', 'txt'].indexOf(key) > -1 ? pboxGet(pid, key) !== false : pboxGet(pid, key) === true;
			// Meetings: closed unless a meeting with this client is coming up (opening it by hand lasts until you leave the page).
			if (key === 'meet' && pboxGet(pid, 'meet') === null) { var pc = contact(+pid) || S.full[pid]; shut = !nextMeetingFor(pc); }
			sec.classList.toggle('dd-boxshut', shut);
			hd.insertAdjacentHTML('beforeend', '<button type="button" class="dd-boxtog" data-boxtog="' + key + '" aria-expanded="' + !shut + '" aria-label="' + (shut ? 'Open' : 'Close') + ' this box" title="' + (shut ? 'Open' : 'Close') + '">' + lu('chevron-down', 16) + '</button>');
		});
	}
	function ddTheme() { return ddGet('dreamdesk-theme', 'dark') === 'light' ? 'light' : 'dark'; }
	function ddInitials(n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
	function ddAgo(iso) {
		var t = Date.parse(iso); if (!t) { return ''; }
		var m = Math.max(0, Math.round((Date.now() - t) / 60000));
		return m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago';
	}
	// Sidebar (1c): groups in a fixed order; counts are the plugin's own.
	function ddSide(r) {
		var cur = r.view === 'client' || r.view === 'cl' ? S.back : r.view + (r.arg ? '/' + r.arg : '');
		if (cur === 'projects' || cur === 'projects/all') { cur = 'projects/active'; }
		var shut = []; try { shut = JSON.parse(ddGet('dreamdesk-nav-collapsed', '[]')) || []; } catch (e) { shut = []; }
		var pOpen = S.pers ? S.pers.todos.filter(function (x) { return !x.done && !x.gevent && !((x.source === 'Fitness' || x.source === 'Travel') && x.due > DWDC.today); }).length : 0;
		var item = function (h, icon, label, count) { var on = cur === h; return '<a class="dd-nav' + (on ? ' on' : '') + '" href="#' + h + '" data-tip="' + esc(label) + (count ? ' · ' + count : '') + '">' + lu(icon) + '<span class="dd-nav-l">' + label + '</span>' + (count ? '<em>' + count + '</em>' : '') + '</a>'; };
		var group = function (id, label, items) { var closed = shut.indexOf(id) > -1; return '<div class="dd-grp' + (closed ? ' closed' : '') + '"><button type="button" class="dd-grp-h" data-ddgrp="' + id + '"><span>' + label + '</span>' + lu('chevron-down', 12) + '</button><div class="dd-grp-b">' + items + '</div></div>'; };
		return '<aside class="dd-side">'
			+ '<div class="dd-brand"><a href="#home" class="dd-brand-a"><img class="dd-fav" src="' + esc((DWDC.fav || String(DWDC.mark))) + '" alt="" width="32" height="32"><b>Dream Desk</b></a><button type="button" class="dd-ibtn dd-collapse" data-ddcollapse aria-label="Collapse sidebar">' + lu('panel-left') + '</button><button type="button" class="dd-ibtn dd-mclose" data-ddmenu aria-label="Close menu">' + lu('x', 18) + '</button></div>'
			+ '<nav class="dd-navs">' + item('home', 'home', 'Home')
			+ group('plan', 'Plan', item('personal/calendar', 'calendar', 'Calendar & to-dos', openTasks().length + pOpen) + item('mindfulness', 'leaf', 'Mindfulness') + item('fitness', 'dumbbell', 'Fitness') + item('goals', 'target', 'Goals'))
			+ group('projects', 'Projects', item('projects/active', 'play', 'Active', by('active').length) + item('leads', 'user-plus', 'Leads', leadList().length) + item('onboarding', 'clipboard-list', 'Onboarding', onboardList().length) + item('projects/paused', 'pause', 'Paused', by('hold').length + by('limbo').length) + item('projects/complete', 'check', 'Completed', by('complete').length))
			+ group('clients', 'Clients', item('clients', 'users', 'All clients', S.clients.length) + item('hosting', 'cloud', 'Hosting', hosting().length) + item('reviews', 'star', 'Get reviews'))
			+ group('money', 'Money', item('income', 'dollar-sign', 'Income overview') + item('money', 'bar-chart-3', 'Business revenue') + item('personal/spending', 'pie-chart', 'Spending') + item('personal/bills', 'repeat', 'Bills & subscriptions') + item('personal/suggestions', 'zap', 'Suggestions'))
			+ group('settings', 'Settings', item('connections', 'link', 'Connections'))
			+ '</nav><div class="dd-side-f">' + item('claude', 'sparkles', 'Claude') + '<a class="dd-nav" href="' + esc(DWDC.wpadmin || DWDC.wp) + '" data-tip="WordPress admin">' + lu('layout-dashboard') + '<span class="dd-nav-l">WordPress admin</span></a>'
				+ '<a class="dd-nav" href="' + esc(DWDC.home || '/') + '" target="_blank" rel="noopener" data-tip="Website">' + lu('globe') + '<span class="dd-nav-l">Website</span><i class="dd-ext">' + lu('external-link', 14) + '</i></a>'
			+ '<button type="button" class="dd-nav dd-expand" data-ddcollapse data-tip="Expand">' + lu('chevrons-right') + '<span class="dd-nav-l">Expand</span></button></div></aside>';
	}
	// Top bar: breadcrumb · Search · + New · Log payment | theme · avatar
	function ddTop(r, t) {
		var crumbs = r.view === 'home' ? '<b>Home</b>' : (t[0] ? '<span>' + esc(t[0]) + '</span>' + lu('chevron-right', 14) : '') + '<b>' + esc(ddTitle(r, t)) + '</b>';
		var open = !!S.newOpen, dark = ddTheme() === 'dark';
		return '<header class="dd-top"><button type="button" class="dd-ibtn dd-burger" data-ddmenu aria-label="Menu">' + lu('menu', 18) + '</button><a href="#home" class="dd-tbrand"><img class="dd-fav" src="' + esc((DWDC.fav || String(DWDC.mark))) + '" alt="" width="32" height="32"><b>Dream Desk</b></a><div class="dd-crumbs">' + crumbs + '</div>'
			+ '<label class="dd-search dwdc-ssearch">' + lu('search') + '<input type="search" name="dwdc-find" placeholder="Search" aria-label="Search" value="" autocomplete="off" readonly data-lpignore="true" data-1p-ignore data-form-type="other"><kbd>⌘K</kbd></label>'
			+ '<div class="dd-new dwdc-ph-menu' + (open ? ' open' : '') + '"><button type="button" class="dd-btn primary" data-newmenu aria-haspopup="menu" aria-expanded="' + open + '">' + lu('plus') + '<span>New</span>' + lu('chevron-down', 14) + '</button>'
			+ '<ul role="menu" class="dd-menu"><li class="dd-menu-top"><b>Add new</b><button type="button" class="dd-ibtn" data-newmenu aria-label="Close">' + lu('x', 20) + '</button></li>'
			+ '<li class="dd-menu-sec">Work</li><li><button role="menuitem" type="button" data-act="job">' + lu('play') + 'Project</button></li><li><button role="menuitem" type="button" data-act="lead">' + lu('user-plus') + 'Lead</button></li><li><button role="menuitem" type="button" data-act="newclient">' + lu('users') + 'Client</button></li><li><button role="menuitem" type="button" data-act="hosting">' + lu('cloud') + 'Website hosting</button></li><li class="dd-mob"><button role="menuitem" type="button" data-act="pay">' + lu('credit-card') + 'Log payment</button></li><li><button role="menuitem" type="button" data-zoommodal>' + lu('video') + esc(DWDC.meetName || 'Zoom') + ' meeting</button></li>'
			+ '<li class="dd-menu-sec">Personal</li><li><button role="menuitem" type="button" data-addtask="smart">' + lu('mic') + 'To-do or reminder</button></li><li><a role="menuitem" href="#mindfulness">' + lu('leaf') + 'Meditation session</a></li><li><a role="menuitem" href="#fitness/' + (S.fit && fitDay(S.fit.plan, DWDC.today).kind === 'lift' ? DWDC.today : '') + '">' + lu('dumbbell') + 'Log a workout</a></li><li><a role="menuitem" href="#fitness/progress">' + lu('scale') + 'Weigh-in</a></li></ul></div>'
			+ '<button type="button" class="dd-btn secondary dd-logpay" data-act="pay">' + lu('credit-card') + 'Log payment</button>'
			+ '<span class="dd-div"></span>'
			+ '<button type="button" class="dd-ibtn dd-refresh" data-ddrefresh aria-label="Refresh" title="Refresh">' + lu('refresh-cw', 18) + '</button>'
			+ '<button type="button" class="dd-ibtn dd-themebtn" data-ddtheme aria-label="' + (dark ? 'Light theme' : 'Dark theme') + '">' + lu(dark ? 'sun' : 'moon', 18) + '</button>'
			+ '<div class="dd-me"><button type="button" class="dd-avatar" data-ddme aria-label="Profile">' + esc(ddInitials(DWDC.user || 'M')[0]) + '</button>'
			+ '<ul class="dd-menu' + (S.meOpen ? ' open' : '') + '"><li class="dd-menu-h">' + esc(DWDC.user || 'Michael Tarr') + '</li><li><a href="' + esc(DWDC.logout) + '">' + lu('log-out') + 'Sign out</a></li></ul></div></header>';
	}
	function ddTitle(r, t) { if (r.view === 'client') { var pc = contact(r.id); if (pc) { return pc.name; } } return r.view === 'home' ? 'Home' : [t[1], t[2]].filter(Boolean).join(' ').replace(/\s+/g, ' ').replace(/^(.)/, function (m) { return m.toUpperCase(); }).replace(/ (\S)/g, function (m) { return m.toLowerCase(); }); }
	var SELFQ = ['You don’t have to earn rest. You don’t have to earn love. Not even your own.', 'Talk to yourself today the way you’d talk to someone you love.', 'Your worth was never up for negotiation.', 'Be as patient with yourself as you are with your clients.', 'You can be a work in progress and a masterpiece at the same time.', 'Mistakes are proof you’re trying, not proof you’re failing.', 'Accept where you are. It’s the only place you can start from.', 'Treat the voice in your head like a friend’s voice, not a critic’s.', 'You are allowed to be proud of how far you’ve come.', 'Compassion for others starts with compassion for yourself.', 'Nothing about today has to be perfect for you to be okay.', 'Whatever you feel right now is allowed. Let it be here.', 'You are not behind. You are on your own path.', 'Forgive yourself for what you didn’t know back then.', 'Self-love isn’t selfish. It’s the fuel for everything else you give.', 'Slow down. You are allowed to take up space and time.', 'Being kind to yourself is a skill. Practice it today.', 'You are more than your to-do list.', 'Radical acceptance: this moment is exactly as it is, and you can meet it gently.', 'Notice one thing you did well today, and let yourself feel it.', 'The way you treat yourself sets the standard for everyone else.', 'You can hold high standards and still hold yourself with care.', 'Rest is productive. A calm mind does better work.', 'You’ve survived every hard day so far. Give yourself credit for that.', 'Let go of who you think you should be. Embrace who you are.', 'It’s okay to not have it all figured out.', 'Your feelings are messengers, not enemies.', 'Love yourself enough to set the boundaries you need.', 'Today, choose understanding over judgment, starting with you.', 'Growth is quiet. Trust that it’s happening.', 'Breathe in: I am here. Breathe out: I am enough.'];
	function selfQuote() { var d = Math.floor(Date.parse(DWDC.today + 'T12:00:00Z') / 864e5); return SELFQ[((d % SELFQ.length) + SELFQ.length) % SELFQ.length]; }
	function ddHead(r, t) {
		if (r.view === 'home') {
			var h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
			var q = quoteBar(), qm = /dwdc-quote-q">(.*?)<\/span><span class="dwdc-quote-a">— (.*?)<\/span>/.exec(q);
			var hOk = S.health && S.health.items && S.health.ok && !S.health.setup; // all syncing: the small notice sits next to the date
			return '<div class="dd-ph home"><div><div class="dd-ph-t"><h1>' + new Date(DWDC.today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '</h1>' + (hOk ? healthStrip() : '') + '</div><p>' + greet + ', ' + esc(String(DWDC.user || 'Michael').split(' ')[0]) + '. Remember, you are enough as you are. <span class="dd-selfq">' + esc(selfQuote()) + '</span></p></div>'
				+ (qm ? '<div class="dd-quote"><span>' + qm[1] + ' <i>— ' + qm[2] + '</i></span><button type="button" class="dd-ibtn sm" data-quotex aria-label="Hide for today">' + lu('x', 14) + '</button></div>' : '')
				// Talk (or type) a to-do or reminder: Claude puts it on the work or personal list with its date and time.
				+ '</div>';
		}
		if (r.view === 'client' || r.view === 'cl' || r.view === 'host' || r.view === 'todos' || r.view === 'reviews' || (r.view === 'projects' && (!r.arg || r.arg === 'active' || r.arg === 'all')) || (r.view === 'personal' && (r.arg === 'calendar' || r.arg === 'bills' || r.arg === 'suggestions'))) { return ''; }
		return '<div class="dd-ph"><h1>' + esc(ddTitle(r, t)) + '</h1></div>';
	}
	// Home (design 4.1): schedule + recent activity | stat list + to-dos.
	function schedHidden() { var m = {}; try { m = JSON.parse(ddGet('dreamdesk-sched-hidden', '{}')) || {}; } catch (e) { m = {}; } return m[DWDC.today] || []; }
	function schedHide(key) { var m = {}; try { m = JSON.parse(ddGet('dreamdesk-sched-hidden', '{}')) || {}; } catch (e) { m = {}; } var l = m[DWDC.today] || []; if (l.indexOf(key) < 0) { l.push(key); } m = {}; m[DWDC.today] = l; ddSet('dreamdesk-sched-hidden', JSON.stringify(m)); }
	/* Email a client straight from Dream Desk: sent from mike@ with Mike's Gmail signature, saved to the project's notes. */
	/* Date / date-time picker in Dream Desk's own style, used for every date and date-time box
	   instead of the browser's. The real input keeps its value, so forms work the same. */
	var DTP = null;
	function dtpPad(n) { return (n < 10 ? '0' : '') + n; }
	function dtpIso(d) { return d.getFullYear() + '-' + dtpPad(d.getMonth() + 1) + '-' + dtpPad(d.getDate()); }
	function dtpClose() { if (DTP) { DTP.el.remove(); DTP = null; document.removeEventListener('mousedown', dtpOut, true); } }
	function dtpOut(e) { if (DTP && !DTP.el.contains(e.target) && e.target !== DTP.input && !(DTP.anchor && DTP.anchor.contains(e.target))) { dtpClose(); } }
	function dtpSet(v, done) {
		var inp = DTP.input; inp.value = v;
		inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
		if (done) { dtpClose(); } else { dtpDraw(); }
	}
	function dtpDraw() {
		var s = DTP, v = s.input.value || '', dt = s.input.type === 'datetime-local';
		var selD = v.slice(0, 10), selT = dt ? v.slice(11, 16) : '', today = DWDC.today || dtpIso(new Date());
		var y = s.y, m = s.m, first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay());
		var days = '';
		for (var i = 0; i < 42; i++) {
			var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), iso = dtpIso(d);
			days += '<button type="button" class="dtp-d' + (d.getMonth() !== m ? ' out' : '') + (iso === today ? ' today' : '') + (iso === selD ? ' sel' : '') + '" data-dtpd="' + iso + '">' + d.getDate() + '</button>';
		}
		var mn = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
		var add = function (n) { var d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() + n); return dtpIso(d); };
		var quick = '<div class="dtp-q"><button type="button" data-dtpd="' + today + '">Today</button><button type="button" data-dtpd="' + add(1) + '">Tomorrow</button><button type="button" data-dtpd="' + add(7) + '">Next week</button></div>';
		var cal = '<div class="dtp-cal"><div class="dtp-h"><b>' + mn + '</b><span><button type="button" class="dtp-nav" data-dtpm="-1" aria-label="Previous month">' + lu('chevron-left', 16) + '</button><button type="button" class="dtp-nav" data-dtpm="1" aria-label="Next month">' + lu('chevron-right', 16) + '</button></span></div>'
			+ '<div class="dtp-w">' + ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="dtp-g">' + days + '</div>' + quick + '</div>';
		var times = '';
		if (dt) {
			for (var mi = 7 * 60; mi <= 21 * 60; mi += 15) {
				var hh = Math.floor(mi / 60), mm = mi % 60, val = dtpPad(hh) + ':' + dtpPad(mm);
				times += '<button type="button" class="dtp-t' + (val === selT ? ' sel' : '') + '" data-dtpt="' + val + '">' + ((hh % 12) || 12) + ':' + dtpPad(mm) + ' ' + (hh < 12 ? 'AM' : 'PM') + '</button>';
			}
			times = '<div class="dtp-times"><p>Time</p><div class="dtp-tl">' + times + '</div></div>';
		}
		var foot = '<div class="dtp-f"><button type="button" class="dtp-clear" data-dtpclear>Clear</button>' + (dt ? '<span class="dtp-val">' + (v ? new Date(v).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Pick a day and time') + '</span><button type="button" class="dd-btn primary sm" data-dtpdone>Done</button>' : '') + '</div>';
		s.el.className = 'dtp' + (dt ? ' wide' : '');
		s.el.innerHTML = '<div class="dtp-b">' + cal + times + '</div>' + foot;
		var st = s.el.querySelector('.dtp-t.sel') || s.el.querySelector('[data-dtpt="09:00"]');
		if (st) { var tl = s.el.querySelector('.dtp-tl'); tl.scrollTop = st.offsetTop - tl.offsetTop - 60; }
	}
	function dtpPlace() {
		var r = (DTP.anchor || DTP.input).getBoundingClientRect(), el = DTP.el, w = el.offsetWidth, h = el.offsetHeight;
		var left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8), top = r.bottom + 6;
		if (top + h > window.innerHeight - 8 && r.top - h - 6 > 8) { top = r.top - h - 6; }
		el.style.left = left + 'px'; el.style.top = Math.max(8, top) + 'px';
	}
	function openDtp(input, anchor) {
		if (DTP && DTP.input === input) { dtpClose(); return; }
		dtpClose();
		var v = input.value, base = v ? new Date(v.slice(0, 10) + 'T12:00:00') : new Date((DWDC.today || dtpIso(new Date())) + 'T12:00:00');
		var el = document.createElement('div');
		el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pick a date');
		document.body.appendChild(el);
		DTP = { input: input, anchor: anchor || null, el: el, y: base.getFullYear(), m: base.getMonth() };
		dtpDraw(); dtpPlace();
		document.addEventListener('mousedown', dtpOut, true);
		el.addEventListener('mousedown', function (e) { e.preventDefault(); }); // keep focus where it was
		el.addEventListener('click', function (e) {
			var b = e.target.closest('button'); if (!b || !DTP) { return; }
			e.stopPropagation();
			var dt = DTP.input.type === 'datetime-local', cur = DTP.input.value;
			if (b.hasAttribute('data-dtpm')) { var nm = new Date(DTP.y, DTP.m + +b.getAttribute('data-dtpm'), 1); DTP.y = nm.getFullYear(); DTP.m = nm.getMonth(); dtpDraw(); return; }
			if (b.hasAttribute('data-dtpd')) {
				var day = b.getAttribute('data-dtpd'), nd = new Date(day + 'T12:00:00'); DTP.y = nd.getFullYear(); DTP.m = nd.getMonth();
				if (dt) { dtpSet(day + 'T' + (cur.slice(11, 16) || '09:00'), false); } else { dtpSet(day, true); }
				return;
			}
			if (b.hasAttribute('data-dtpt')) { dtpSet((cur.slice(0, 10) || DWDC.today || dtpIso(new Date())) + 'T' + b.getAttribute('data-dtpt'), false); return; }
			if (b.hasAttribute('data-dtpclear')) { dtpSet('', true); return; }
			if (b.hasAttribute('data-dtpdone')) { dtpClose(); }
		});
	}
	document.addEventListener('mousedown', function (e) {
		var t = e.target;
		if (t && t.matches && t.matches('input[type=date], input[type=datetime-local]') && !t.disabled && !t.readOnly && t.closest('#dwdc-app, .dd, .dwdc-modal')) {
			e.preventDefault(); var tdb = t.closest('[data-tdpick]'); if (!tdb) { t.focus(); } openDtp(t, tdb);
		}
	}, true);
	document.addEventListener('keydown', function (e) {
		if (DTP && e.key === 'Escape') { dtpClose(); return; }
		var t = e.target;
		if (t && t.matches && t.matches('input[type=date], input[type=datetime-local]') && (e.key === 'Enter' || e.key === ' ' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); openDtp(t); }
	}, true);
	window.addEventListener('resize', dtpClose);
	document.addEventListener('scroll', function (e) { if (DTP && !DTP.el.contains(e.target)) { dtpPlace(); } }, true);

	/* Emails to and from the client (from the Gmail sync). New (unread) ones show; the rest open on demand.
	   key: 'p<projectId>' or 'k<clientId>'; data: { owner, total, new: [], list: [] (all, once loaded) }. */
	function mailData(key) {
		var D = S.mailD || (S.mailD = {});
		if (key.charAt(0) === 'p') { var pc = S.full[+key.slice(1)]; if (pc && pc.mail && !D[key]) { return pc.mail; } }
		if (!D[key] && !(S.mailBusy || {})[key]) {
			(S.mailBusy = S.mailBusy || {})[key] = 1;
			api(key.charAt(0) === 'p' ? '/contact/' + key.slice(1) + '/mail' : '/client/' + key.slice(1) + '/mail').then(function (x) { D[key] = x; render(); }).catch(function () {});
		}
		return D[key] || null;
	}
	// Copy one or more meeting transcripts (the whole dialogue) to the clipboard.
	function meetCopy(ids, el) {
		S.meetTx = S.meetTx || {};
		var by = S.meetBy || {};
		var put = function (txt) {
			var done = function () { toast(ids.length > 1 ? ids.length + ' transcripts copied' : 'Transcript copied'); };
			var old = function () {
				var ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select();
				var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove();
				if (ok) { done(); } else { toast('Transcript is ready. Press Copy once more.'); }
			};
			if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, old); } else { old(); }
		};
		var build = function () {
			return ids.map(function (id) { var m = by[id] || {}; return (m.title || 'Meeting') + '\n' + String(m.date || '').slice(0, 10) + (m.mins ? ' · ' + m.mins + ' minutes' : '') + '\n\n' + S.meetTx[id]; }).join('\n\n\n==========\n\n\n');
		};
		var need = ids.filter(function (id) { return S.meetTx[id] == null; });
		if (!need.length) { put(build()); return; }
		var was = el.innerHTML; el.textContent = 'Getting transcript…'; el.disabled = true;
		Promise.all(need.map(function (id) { return api('/fireflies?transcript=' + encodeURIComponent(id)).then(function (x) { S.meetTx[id] = x.text; }); }))
			.then(function () { el.innerHTML = was; el.disabled = false; put(build()); })
			.catch(function (e) { el.innerHTML = was; el.disabled = false; fail(e); });
	}
	// Meetings: recorded calls from Fireflies filed on this project.
	function meetBox(c) {
		var L = c.meetings || [], open = S.meetOpen || {};
		S.meetBy = S.meetBy || {}; L.forEach(function (m) { S.meetBy[m.id] = m; });
		if (!L.length) { return ''; }
		return '<section class="dd-card dd-pc2 k-meet"><header><h2>' + lu('video', 16) + 'Meetings</h2><span class="sum">' + L.length + ' recorded</span><span class="dd-sp"></span><button type="button" class="dd-btn secondary sm" data-meetcopy="' + esc(L.map(function (m) { return m.id; }).join(',')) + '">' + (L.length > 1 ? 'Copy all transcripts' : 'Copy transcript') + '</button></header><div class="dd-mtl">' + L.map(function (m) {
			var on = !!open[m.id];
			return '<div class="dd-mtg' + (on ? ' open' : '') + '"><button type="button" class="dd-mtgh" data-meetopen="' + esc(m.id) + '" aria-expanded="' + on + '"><b>' + esc(m.title) + '</b><small>' + fmt(String(m.date).slice(0, 10)) + ' · ' + m.mins + ' min</small></button>'
				+ (on ? '<div class="dd-mtgb">' + (m.summary ? '<p>' + esc(m.summary) + '</p>' : '<p>No summary from Fireflies for this call.</p>') + (m.actions ? '<h4>Action items</h4><pre>' + esc(String(m.actions).replace(/\*\*/g, '')) + '</pre>' : '') + '<div class="dd-inva"><a class="dd-hlink" href="' + esc(m.url) + '" target="_blank" rel="noopener">Open in Fireflies</a><button type="button" class="dd-hlink" data-meettx="' + esc(m.id) + '" data-t="' + esc(m.title) + '">Read the transcript</button><span class="dd-sp"></span><button type="button" class="dd-btn ghost sm" data-meetdel="' + esc(m.id) + '" data-pid="' + c.id + '" data-t="' + esc(m.title) + '">' + lu('trash-2', 14) + 'Remove</button><button type="button" class="dd-btn secondary sm" data-meetcopy="' + esc(m.id) + '">' + lu('copy', 14) + 'Copy transcript</button></div></div>' : '') + '</div>';
		}).join('') + '</div></section>';
	}
	// Texts: the Quo conversation with this project's phone number, and a box to send a new text.
	function txtData(c, ph) {
		S.txt = S.txt || {}; S.txtLoad = S.txtLoad || {};
		if (!S.txt[c.id] && !S.txtLoad[c.id]) { S.txtLoad[c.id] = 1; api('/contact/' + c.id + '/texts?phone=' + encodeURIComponent(ph)).then(function (x) { S.txt[c.id] = x; S.txtLoad[c.id] = 0; render(); }).catch(function () { S.txt[c.id] = { connected: true, error: 'Could not load texts.', list: [] }; S.txtLoad[c.id] = 0; render(); }); }
		return S.txt[c.id];
	}
	function textsBox(c) {
		var k = clientOf(c) || {}, ph = c.phone || k.phone || '', who = (c.person || k.name || c.name || '').split(' ')[0];
		var hd = function (sum, btn) { return '<header><h2>' + lu('smartphone', 16) + 'Texts</h2><span class="sum">' + sum + '</span><span class="dd-sp"></span>' + (btn || '') + '</header>'; };
		if (!ph) { return '<section class="dd-card dd-pc2 k-txt dd-boxempty" title="Add a phone number to this project or its client to text them from here.">' + hd('No phone number') + '</section>'; }
		var T = txtData(c, ph);
		if (!T) { return '<section class="dd-card dd-pc2 k-txt">' + hd('Loading…') + '</section>'; }
		if (T.connected === false) { return '<section class="dd-card dd-pc2 k-txt">' + hd('Not connected') + '<p class="dd-pempty">Connect Quo under <a href="#connections">Settings → Connections</a> to text clients from here.</p></section>'; }
		var L = T.list || [], dr = (S.txtDraft || {})[c.id] || '', busy = (S.txtBusy || {})[c.id];
		var when = function (d) { var t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
		// No texts yet: just the title bar with a "New text" button that opens the send box.
		if (!L.length && !T.error && !(S.txtOpen || {})[c.id]) { return '<section class="dd-card dd-pc2 k-txt dd-boxempty">' + hd(esc(ph) + ' · none yet', '<button type="button" class="dd-hlink" data-txtopen="' + c.id + '">New text</button>') + '</section>'; }
		return '<section class="dd-card dd-pc2 k-txt">' + hd(esc(ph) + (L.length ? ' · ' + L.length + (L.length >= 50 ? ' latest' : '') : ''), '<button type="button" class="dd-hlink" data-txtfresh="' + c.id + '">Refresh</button>')
			+ (T.error ? '<p class="dd-pempty">' + esc(T.error) + '</p>' : '')
			+ (L.length ? '<div class="dd-txl" data-txl>' + L.slice(-30).reverse().map(function (m) { return '<div class="dd-tx ' + (m.in ? 'in' : 'out') + '"><p>' + esc(m.text).replace(/\n/g, '<br>') + '</p><small>' + (m.in ? esc(who || 'Client') : 'You') + ' · ' + when(m.at) + (!m.in && m.status && m.status !== 'delivered' && m.status !== 'sent' ? ' · ' + esc(m.status) : '') + '</small></div>'; }).join('') + '</div>' : (T.error ? '' : '<p class="dd-pempty">No texts with this number yet.</p>'))
			+ '<div class="dd-txf"><textarea rows="2" maxlength="1600" data-txtin="' + c.id + '" placeholder="Text ' + esc(who || 'them') + '…">' + esc(dr) + '</textarea><button type="button" class="dd-btn primary" data-txtsend="' + c.id + '" data-ph="' + esc(ph) + '"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Sending…' : 'Send text') + '</button></div></section>';
	}
	function mailBox(key, em, pid) {
		var M = mailData(key);
		if (!M) { return ''; }
		var open = S.mailOpen || {}, keep = S.mailKeep || {}, showAll = (S.mailAll || {})[key];
		// On a project page the earlier emails show straight away, so the box is never an empty shell.
		if (showAll === undefined && key.charAt(0) === 'p') { showAll = true; }
		if (showAll && M.total && (!M.list || M.list.length < M.total) && !(S.mailLd || (S.mailLd = {}))[key]) {
			S.mailLd[key] = 1;
			api((key.charAt(0) === 'p' ? '/contact/' : '/client/') + key.slice(1) + '/mail?all=1').then(function (x) {
				(M.new || []).forEach(function (y) { x.list.forEach(function (z) { if (z.id === y.id) { z.seen = y.seen; } }); });
				x.new = M.new; (S.mailD = S.mailD || {})[key] = x; if (key.charAt(0) === 'p' && S.full[+key.slice(1)]) { S.full[+key.slice(1)].mail = x; } render();
			}).catch(function () {});
		}
		var newL = (M.new || []).concat((M.list || []).filter(function (x) { return keep[x.id] && !(M.new || []).some(function (y) { return y.id === x.id; }); }));
		var newIds = {}; newL.forEach(function (x) { newIds[x.id] = 1; });
		var when = function (d) { var t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: t.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
		var who = function (s) { var m = String(s || '').match(/^\s*"?([^"<(]+?)"?\s*[<(]/); return m ? m[1] : String(s || '').replace(/[<>()]/g, ''); };
		var row = function (x) {
			var on = !!open[x.id], snip = String(x.body || '').replace(/\s+/g, ' ').slice(0, 160), isNew = x.unread && !x.seen;
			return '<div class="dd-mrow' + (on ? ' open' : '') + (x.in ? ' in' : ' out') + (isNew ? ' new' : '') + '"><button type="button" class="dd-mhead" data-mopen="' + esc(x.id) + '" data-mkey="' + key + '" aria-expanded="' + on + '">'
				+ '<span class="dd-mdir">' + (isNew ? '<i class="dd-mdot"></i>' : '') + (x.in ? esc(who(x.from)) : 'You') + '</span><span class="dd-mt"><b>' + esc(x.subject || '(no subject)') + '</b>' + (on ? '' : '<small>' + esc(snip) + '</small>') + '</span><span class="dd-mdate">' + esc(when(x.date)) + '</span></button>'
				+ (on ? '<div class="dd-mbody"><p class="dd-mmeta">From ' + esc(x.from) + '<br>To ' + esc(x.to) + '</p><div class="dd-mtext">' + esc(x.body || '(no text)') + '</div>'
					+ '<div class="dd-macts"><button type="button" class="dd-btn secondary sm" data-mreply="' + esc(x.id) + '" data-mkey="' + key + '" data-mpid="' + (pid || 0) + '">' + lu('mail', 14) + 'Reply</button>'
					+ (x.thread ? '<a class="dd-btn ghost sm" href="https://mail.google.com/mail/?authuser=mike@dreamwebdigital.com#all/' + esc(x.thread) + '" target="_blank" rel="noopener">Open in Gmail</a>' : '') + '</div></div>' : '')
				+ '</div>';
		};
		var nNew = (M.new || []).length, rest = (M.list || []).filter(function (x) { return !newIds[x.id]; }), nRest = Math.max(0, M.total - newL.length);
		var top = newL.length ? newL.map(row).join('') : '<p class="dd-help dd-mempty">' + (M.total ? 'No new emails.' : em ? 'No emails with ' + esc(em) + ' yet. They show here once the Gmail sync picks them up (every 15 minutes).' : 'Add the client’s email address to see your emails with them here.') + '</p>';
		var tog = nRest ? '<button type="button" class="dd-mmore" data-mtog="' + key + '" aria-expanded="' + !!showAll + '">' + lu('chevron-down', 14) + (showAll ? 'Hide previous emails' : 'Show all ' + nRest + ' previous email' + (nRest === 1 ? '' : 's')) + '</button>' : '';
		var prev = showAll ? (M.list && M.list.length ? '<div class="dd-mprev">' + rest.map(row).join('') + '</div>' : '<p class="dd-help dd-mempty">Loading…</p>') : '';
		var mbOpen = !!(S.mailBoxOpen || {})[key];
		return '<section class="dd-card dd-pc2 k-mail' + (mbOpen ? ' mopen' : '') + (M.total ? '' : ' dd-boxempty') + '"><header><h2 data-mbtog="' + key + '" role="button" tabindex="0" aria-expanded="' + mbOpen + '">' + lu('mail', 16) + 'Emails<span class="dd-atogi">' + lu('chevron-down', 14) + '</span></h2><span class="sum" data-mbtog="' + key + '">' + (nNew ? '<b class="dd-mnew">' + nNew + ' new</b> · ' : '') + (M.total ? M.total + ' total' : 'None yet') + '</span><span class="dd-sp"></span><button type="button" class="dd-hlink" ' + (pid ? 'data-emailc="' + pid + '"' : 'data-emailto="' + esc(em || '') + '"') + '>New email</button></header>'
			+ '<div class="dd-mlist">' + top + tog + prev + '</div></section>';
	}
	// Assets: files kept with the project (photos, logos, fonts, zips). Drop files on the box or use Upload.
	function fileSize(b) { b = +b || 0; return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
	// Files the client added to the project's Google Drive folder (drive.php: /drive-files), shown in the Assets box.
	function driveFiles(c) {
		if (!c.drive) { return null; }
		var D = S.drvF || (S.drvF = {}), B = S.drvBusy || (S.drvBusy = {});
		if (!D[c.id] && !B[c.id]) { B[c.id] = 1; api('/contact/' + c.id + '/drive-files').then(function (x) { D[c.id] = x || { state: 'error', files: [] }; B[c.id] = 0; render(); }).catch(function () { D[c.id] = { state: 'error', files: [] }; B[c.id] = 0; render(); }); }
		return D[c.id] || null;
	}
	function driveFilesHtml(c) {
		var DF = driveFiles(c);
		if (!c.drive) { return ''; }
		var fresh = '<button type="button" class="dd-hlink" data-drvfresh="' + c.id + '">' + ((S.drvBusy || {})[c.id] ? 'Checking…' : 'Refresh') + '</button>';
		var head = function (t) { return '<p class="dd-adrvh"><span>' + t + '</span>' + fresh + '</p>'; };
		if (!DF) { return '<div class="dd-adrv">' + head('Checking the Drive folder…') + '</div>'; }
		if (DF.state === 'update') { return '<div class="dd-adrv"><p class="dd-help">To show the files clients add to the Drive folder here, update the Drive script once: Connections → Google Drive → copy the script again, paste it over the old one at script.google.com, then Deploy → Manage deployments → Edit → New version → Deploy.</p></div>'; }
		var F = DF.files || [];
		if (!F.length) { return '<div class="dd-adrv">' + head(DF.state === 'error' ? 'Couldn’t check the Drive folder' : 'Nothing in the Drive folder yet') + '</div>'; }
		var imgs = [], files = F;
		return '<div class="dd-adrv">' + head('From the Drive folder · ' + F.length + ' file' + (F.length === 1 ? '' : 's') + (DF.state === 'error' ? ' (couldn’t refresh just now)' : ''))
			+ (imgs.length ? '<div class="dd-agrid">' + imgs.map(function (x) { return '<div class="dd-aimg"><a href="' + esc(x.url) + '" target="_blank" rel="noopener" title="' + esc((x.path ? x.path + ' / ' : '') + x.name) + '"><img src="' + esc(x.thumb) + '" alt="' + esc(x.name) + '" loading="lazy" referrerpolicy="no-referrer"></a></div>'; }).join('') + '</div>' : '')
			+ (files.length ? '<div class="dd-alist">' + files.map(function (x) { return '<div class="dd-arow"><span class="dd-aic">' + lu(x.thumb ? 'image' : 'file', 16) + '</span><a class="dd-anm" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc((x.path ? x.path + ' / ' : '') + x.name) + '</a><small>' + (x.size ? fileSize(x.size) : '') + '</small><a class="dd-adl" href="' + esc(x.dl) + '" target="_blank" rel="noopener" title="Download" aria-label="Download ' + esc(x.name) + '">' + lu('download', 15) + '</a></div>'; }).join('') + '</div>' : '')
			+ '</div>';
	}
	function assetsBox(c) {
		var A = c.assets || [], imgs = [], files = A, up = (S.assetUp || {})[c.id];
		var del = function (x) { return '<button type="button" class="dd-adel" data-adel="' + x.id + '" data-apid="' + c.id + '" title="Delete ' + esc(x.name) + '" aria-label="Delete ' + esc(x.name) + '">' + lu('trash-2', 14) + '</button>'; };
		var grid = imgs.length ? '<div class="dd-agrid">' + imgs.map(function (x) {
			return '<div class="dd-aimg"><a href="' + esc(x.url) + '" target="_blank" rel="noopener" title="' + esc(x.name) + '"><img src="' + esc(x.thumb) + '" alt="' + esc(x.name) + '" loading="lazy"></a>' + del(x) + '</div>';
		}).join('') + '</div>' : '';
		var list = files.length ? '<div class="dd-alist">' + files.map(function (x) {
			return '<div class="dd-arow"><span class="dd-aic">' + lu(x.thumb ? 'image' : 'file', 16) + '</span><a class="dd-anm" href="' + esc(x.url) + '" download>' + esc(x.name) + '</a><small>' + fileSize(x.size) + '</small>'
				+ '<a class="dd-adl" href="' + esc(x.url) + '" download title="Download" aria-label="Download ' + esc(x.name) + '">' + lu('download', 15) + '</a>' + del(x) + '</div>';
		}).join('') + '</div>' : '';
		var FF = c.form_files || [], nDrv = ((driveFiles(c) || {}).files || []).length + FF.length;
		var formList = FF.length ? '<div class="dd-adrv"><p class="dd-adrvh"><span>From the onboarding form · ' + FF.length + ' file' + (FF.length === 1 ? '' : 's') + '</span></p><div class="dd-alist">' + FF.map(function (x) {
			return '<div class="dd-arow"><span class="dd-aic">' + lu(x.img ? 'image' : 'file', 16) + '</span><a class="dd-anm" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a><small>' + esc(x.label || '') + (x.size ? ' · ' + fileSize(x.size) : '') + '</small><a class="dd-adl" href="' + esc(x.url) + '" download title="Download" aria-label="Download ' + esc(x.name) + '">' + lu('download', 15) + '</a></div>';
		}).join('') + '</div></div>' : '';
		var empty = A.length || c.drive ? '' : '<p class="dd-help dd-aempty">No files yet. Drop photos, logos, fonts or zips here.</p>';
		var aSet = (S.assetOpen || {})[c.id], aOpen = aSet !== undefined ? !!aSet : pboxGet(c.id, 'assets') === false;
		return '<section class="dd-card dd-pc2 k-assets' + (aOpen ? ' aopen' : '') + '" data-adrop="' + c.id + '"><header><h2 data-atog="' + c.id + '" role="button" tabindex="0" aria-expanded="' + aOpen + '">' + lu('paperclip', 16) + 'Assets<span class="dd-atogi">' + lu('chevron-down', 14) + '</span></h2><span class="sum" data-atog="' + c.id + '">' + (A.length + nDrv ? (A.length + nDrv) + ' file' + (A.length + nDrv === 1 ? '' : 's') : 'None yet') + '</span><span class="dd-sp"></span>'
			+ (c.drive ? '<a class="dd-btn ghost sm" href="' + esc(c.drive) + '" target="_blank" rel="noopener">' + lu('external-link', 14) + 'Drive folder</a>' : '')
			+ ((c.new_assets || []).length ? '<button type="button" class="dd-btn primary sm" data-azip="' + c.id + '" data-new="1"' + ((S.azBusy || {})[c.id] ? ' disabled' : '') + ' title="' + esc((c.new_assets || []).map(function (x) { return x.name; }).join(', ')) + '">' + lu('download', 14) + (c.new_assets.length + ' new since export') + '</button>' : '')
			+ (A.length + nDrv ? '<button type="button" class="dd-btn secondary sm" data-azip="' + c.id + '"' + ((S.azBusy || {})[c.id] ? ' disabled' : '') + '>' + lu('download', 14) + ((S.azBusy || {})[c.id] ? 'Zipping…' : 'Download all') + '</button>' : '')
			+ '<label class="dd-btn secondary sm dd-aup">' + lu('upload', 14) + (up ? 'Uploading ' + up + '…' : 'Upload') + '<input type="file" multiple hidden data-aup="' + c.id + '"></label></header>'
			+ '<div class="dd-abody">' + grid + list + (FF.length ? '' : empty) + formList + driveFilesHtml(c) + '</div></section>';
	}
	// From Upwork: what the daily Upwork check found. Only suggestions; Mike clicks Log it or Dismiss.
	// Home: unread emails from clients, across every client (clientmail.php: /mail-recent). Open, reply or start a new email here.
	function homeMailBox() {
		var stale = S.homeMail && Date.now() - (S.homeMailAt || 0) > 120000;
		if ((!S.homeMail || stale) && !S.homeMailBusy) {
			S.homeMailBusy = 1;
			api('/mail-recent').then(function (x) {
				var open = S.mailOpen || {}, had = (S.homeMail && S.homeMail.list) || [], got = (x && x.list) || [];
				had.forEach(function (m) { if (open[m.id] && !got.some(function (g) { return g.id === m.id; })) { got.push(m); } }); // keep the one you are reading
				got.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
				var same = S.homeMail && had.map(function (m) { return m.id; }).join() === got.map(function (m) { return m.id; }).join();
				S.homeMail = { list: got }; S.homeMailAt = Date.now(); S.homeMailBusy = 0;
				if (!same) { render(); }
			}).catch(function () { S.homeMail = S.homeMail || { list: [] }; S.homeMailAt = Date.now(); S.homeMailBusy = 0; });
		}
		var M = S.homeMail, list = (M && M.list) || [], open = S.mailOpen || {};
		var who = function (s) { var m = String(s || '').match(/^\s*"?([^"<(]+?)"?\s*[<(]/); return m ? m[1] : String(s || '').replace(/[<>()]/g, ''); };
		var when = function (d) { var t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
		var rows = list.map(function (m) {
			var w = who(m.from), on = !!open[m.id];
			return '<div class="dd-hm-r' + (m.new ? ' new' : '') + (on ? ' open' : '') + '"><button type="button" class="dd-hm-b" data-hmopen="' + esc(m.id) + '" aria-expanded="' + on + '"><span class="dd-hm-h"><b>' + (m.new ? '<i class="dd-mdot"></i>' : '') + esc(w)
				+ (m.name && m.name.toLowerCase() !== w.toLowerCase() ? '<em> · ' + esc(m.name) + '</em>' : '') + '</b><small>' + esc(when(m.date)) + '</small></span>'
				+ '<span class="dd-hm-s">' + esc(m.subject || '(no subject)') + (!on && m.snip ? '<em> — ' + esc(m.snip) + '</em>' : '') + '</span></button>'
				+ (on ? '<div class="dd-hm-x"><p class="dd-hm-meta">From ' + esc(m.from) + '<br>To ' + esc(m.to || '') + '</p><div class="dd-hm-text">' + esc(m.body || m.snip || '(no text)') + '</div>'
					+ '<div class="dd-hm-acts"><button type="button" class="dd-btn primary sm" data-hmreply="' + esc(m.id) + '">' + lu('mail', 14) + 'Reply</button>'
					+ (m.thread ? '<a class="dd-btn ghost sm" href="https://mail.google.com/mail/?authuser=mike@dreamwebdigital.com#all/' + esc(m.thread) + '" target="_blank" rel="noopener">Open in Gmail</a>' : '')
					+ '<a class="dd-btn ghost sm" href="#' + (m.kind === 'k' ? 'cl' : 'client') + '/' + m.owner + '">Open client</a></div></div>' : '')
				+ '</div>';
		}).join('');
		var nNew = list.filter(function (m) { return m.new; }).length;
		return '<section class="dd-card dd-hm"><header class="dd-ch"><div class="dd-ch-t"><h2>Client emails</h2><span>' + (!M ? 'Checking…' : nNew ? nNew + ' unread' : 'All caught up') + '</span></div>'
			+ '<div class="dd-ch-a"><button type="button" class="dd-btn secondary sm" data-hmnew>' + lu('mail', 14) + 'New email</button></div></header>'
			+ (rows ? '<div class="dd-hm-l">' + rows + '</div>' : '<p class="dd-hm-e">' + (M ? 'You’re all caught up. No unread client emails.' : 'Loading…') + '</p>') + '</section>';
	}
	// New email from Home: people to suggest under the To field (active projects first, then other open projects, then all clients).
	// Upwork snapshot (upfeed.php: /upwork-snap): the two balances and the pending payments exactly as Upwork's Financial overview lists them.
	function upSnap() {
		if (!S.upsnap && !S.upsnapBusy) {
			S.upsnapBusy = 1;
			api('/upwork-snap').then(function (x) { S.upsnap = x || { none: true }; S.upsnapBusy = 0; if (!S.upsnap.none) { upBalSync(); render(); } }).catch(function () { S.upsnap = { none: true }; S.upsnapBusy = 0; });
		}
		return S.upsnap && !S.upsnap.none ? S.upsnap : null;
	}
	// A separate site snippet (window.dwdSetUpworkBalance) keeps its own copy of the two Upwork balances and repaints the
	// Home tiles with it. Keep that copy equal to Dream Desk's numbers (withdrawn items already taken off).
	function upBalSync() {
		var s = S.upsnap;
		if (!s || s.none || typeof window.dwdSetUpworkBalance !== 'function') { return; }
		try { var uh = upHome(); window.dwdSetUpworkBalance(uh.pend, uh.avail); } catch (e) {}
	}
	// Home tiles: Upwork's own numbers when there is a snapshot (otherwise the old per-project sums).
	function upHome() {
		var t = upTotals(), s = upSnap();
		if (s) {
			var ex = upExtra(s);
			t.pend = num(s.pending) + ex.reduce(function (a, o) { return a + num(o.x.amount); }, 0); t.avail = num(s.available);
			t.pnext = (s.items || []).map(function (x) { return x.date; }).concat(ex.map(function (o) { return o.x.free; })).filter(Boolean).sort()[0] || '';
		}
		return t;
	}
	// Upwork's own list is the truth. The only payments added on top are ones put "in Upwork" in Dream Desk on or after
	// the day of that list (Upwork hadn't listed them yet). Older ones Upwork no longer lists were already withdrawn,
	// so they never count (that is what wrongly added Bayfield Inn's $1,800 from Nov 14).
	function upExtra(s) {
		var day = String(s && s.checked || '').slice(0, 10), items = (s && s.items) || [];
		return upTotals().items.filter(function (o) {
			return day && String(o.x.date || '') >= day && !items.some(function (y) { return Math.abs(num(y.amount) - num(o.x.amount)) < 1; });
		});
	}
	// Called by the Upwork check: dwdSetUpwork(pending, available, [{ date: 'YYYY-MM-DD', client: '', job: '', amount: 0 }, …]).
	// Called by the morning Upwork check: dwdUpworkFeed([{ date, type, client, desc, amount }], [{ date, type, qty, amount }]).
	// Payments and withdrawals land in the "From Upwork" box as suggestions (nothing is logged on a project); Connects and
	// membership charges go to the Connects spend list.
	window.dwdUpworkFeed = function (rows, costs) {
		return api('/upwork-feed', 'POST', { rows: rows || [], costs: costs || [] }).then(function (x) {
			S.upfeed = x.feed; render();
			return 'saved: ' + (x.new || 0) + ' new payments or withdrawals, ' + (x.costs || 0) + ' new Connects or membership charges';
		}).catch(function () { return 'failed'; });
	};
	window.dwdSetUpwork = function (pending, available, items) {
		return api('/upwork-snap', 'POST', { pending: pending, available: available, items: items || [] }).then(function (x) {
			S.upsnap = x; render();
			return typeof window.dwdSetUpworkBalance === 'function' ? window.dwdSetUpworkBalance(num(x.pending), num(x.available)) : 'saved'; // x already has withdrawn items taken off
		}).catch(function () { return 'failed'; });
	};
	// Red "New email" pill on the lists: which clients / projects have unread client emails (clientmail.php: /mail-new).
	function mailNewMap() {
		if ((!S.mailNew || Date.now() - (S.mailNewAt || 0) > 60000) && !S.mailNewBusy) {
			S.mailNewBusy = 1;
			api('/mail-new').then(function (x) { var was = JSON.stringify(S.mailNew || {}), now = (x && x.owners) || {}; S.mailNew = now; S.mailNewAt = Date.now(); S.mailNewBusy = 0; if (JSON.stringify(now) !== was) { render(); } }).catch(function () { S.mailNew = S.mailNew || {}; S.mailNewAt = Date.now(); S.mailNewBusy = 0; });
		}
		return S.mailNew || {};
	}
	// owner: the client's id, or the project's id when it has no client (emails are kept on the client).
	// Calendar events ticked off on Today's schedule (kept in this browser; old days are dropped).
	function evDone() { var d = {}; try { d = JSON.parse(ddGet('dreamdesk-ev-done', '{}')) || {}; } catch (e) { d = {}; } return d; }
	// Files the client added since the last export (count kept by sync.php).
	function newPill(c) { var n = +(c && c.new_assets_n) || 0; return n ? '<span class="dd-newf" title="Added by the client since your last export">' + n + ' new file' + (n === 1 ? '' : 's') + '</span>' : ''; }
	// "New email" / "Waiting on you" pills next to project titles: switched off (Mike doesn't want them).
	function mailPill(owner) {
		return '';
		var n = +mailNewMap()[owner] || 0;
		return n ? '<span class="dd-pill danger dd-mnew">' + (n > 1 ? n + ' new emails' : 'New email') + '</span>' : '';
	}
	// Who is waiting on whom (followup.php): c.wait = { who: 'you' | 'client' | '', since, days, via: email | text | Upwork }.
	function waitAge(w) { var h = Math.max(0, Math.floor((Date.now() - new Date(w.since).getTime()) / 36e5)); return h < 1 ? 'under 1h' : h < 24 ? h + 'h' : Math.floor(h / 24) + 'd'; }
	function waitHow(w) { return w.via === 'Upwork' ? 'Upwork message' : w.via === 'text' ? 'Text' : 'Email'; }
	function isQuiet(c) { return !!(c.wait && c.wait.who === 'client' && c.wait.days >= 7 && (c.list === 'active' || c.list === 'leads')); }
	function waitPill(c) {
		return '';
		var w = c && c.wait;
		if (!w || !w.who) { return ''; }
		if (w.who === 'you') { return '<span class="dd-pill warning dd-wpill" title="' + waitHow(w) + ' from the client, not answered yet">Waiting on you · ' + waitAge(w) + '</span>'; }
		return isQuiet(c) ? '<span class="dd-pill neutral dd-wpill" title="You wrote last, ' + w.days + ' days ago">Client quiet ' + w.days + 'd</span>' : '';
	}
	function waitCell(c) {
		var w = c.wait;
		if (!w || !w.who) { return '<i>—</i>'; }
		if (w.who === 'you') { return '<i>—</i>'; } // "client emailed you" isn't flagged (Mike reads his email all day)
		return '<span class="dd-wcell' + (isQuiet(c) ? ' quiet' : '') + '"><b>Waiting on client</b><small>' + waitAge(w) + (isQuiet(c) ? ' · follow up' : '') + '</small></span>';
	}
	function waitSet(id, act) {
		return api('/contact/' + id + '/wait', 'POST', { act: act }).then(function (x) { var c = contact(id); if (c) { c.wait = x.wait; } if (S.full[id]) { S.full[id].wait = x.wait; } render(); });
	}
	function openFollowUp(id) {
		var c = contact(id);
		if (!c) { return; }
		openEmail('', id);
		var first = S.modal.first;
		S.modal.vals = { subject: 'Checking in: ' + c.name, text: 'Hi ' + (first || 'there') + ',\n\nJust checking in on ' + c.name + '. Is there anything you need from me, or anything I can help with to keep things moving?\n\nThanks,' };
		render(); focusIn('[name=text]');
	}
	// "3h ago" for an ISO time.
	function agoShort(iso) { var t = new Date(iso).getTime(); if (!t) { return ''; } var m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? (m < 2 ? 'just now' : m + 'm ago') : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; }
	// Sync health (health.php): a green "all syncing" line, or a red pill that opens the list of feeds that stopped.
	function healthList(H, all) {
		var L = (H.items || []).filter(function (x) { return all || x.state !== 'ok'; });
		var tone = { ok: 'success', stale: 'danger', error: 'danger', setup: 'warning' }, word = { ok: 'Syncing', stale: 'Stopped', error: 'Error', setup: 'To finish' };
		return '<div class="dd-hl">' + L.map(function (x) {
			return '<div class="dd-hlr ' + x.state + '"><span class="dd-hld"></span><span class="dd-hlt"><b>' + esc(x.name) + '</b><small>' + (x.at ? 'Last worked ' + agoShort(x.at) : x.state === 'setup' ? '' : 'Hasn’t run yet') + (x.every ? ' · runs ' + esc(x.every) : '') + '</small>' + (x.note ? '<em>' + esc(x.note) + '</em>' : '') + '</span>' + ddPill(word[x.state], tone[x.state]) + '</div>';
		}).join('') + '</div>';
	}
	function healthStrip() {
		var H = S.health;
		if (!H || !H.items) { return ''; }
		var open = !!S.healthOpen;
		if (H.ok && !H.setup) { return '<a class="dd-health ok" href="#connections"><span class="dd-hld"></span>All ' + H.items.length + ' connections syncing</a>'; }
		var lbl = H.problems ? H.problems + ' connection' + (H.problems === 1 ? '' : 's') + ' need' + (H.problems === 1 ? 's' : '') + ' attention' : H.setup + ' setup item' + (H.setup === 1 ? '' : 's') + ' to finish';
		return '<section class="dd-card dd-health ' + (H.problems ? 'bad' : 'warn') + (open ? ' open' : '') + '"><button type="button" class="dd-healthb" data-healthtog aria-expanded="' + open + '"><span class="dd-hld"></span><b>' + lbl + '</b>' + (H.problems && H.setup ? '<small>+ ' + H.setup + ' to finish</small>' : '') + '<span class="dd-sp"></span>' + lu('chevron-down', 14) + '</button>' + (open ? healthList(H, false) + '<a class="dd-hlgo" href="#connections">All connections ' + lu('chevron-right', 12) + '</a>' : '') + '</section>';
	}
	// Home: who's waiting on you (oldest first), then clients who have been quiet for a week or more.
	function waitBox() {
		var open = S.contacts.filter(function (c) { return c.wait && c.wait.who; });
		var old = function (a, b) { return a.wait.since < b.wait.since ? -1 : 1; };
		// "Waiting on your reply" (a client emailed you) is not shown: Mike reads his email all day (Nov 20).
		var you = [], quiet = open.filter(isQuiet).sort(old);
		var row = function (c, quietRow) {
			var w = c.wait, k = clientOf(c), em = c.email || (k && k.email);
			var sub = [quietRow ? 'You wrote ' + w.days + ' days ago' : waitHow(w) + ' ' + waitAge(w) + ' ago', k ? k.name : (c.person || '')].filter(Boolean).map(esc).join(' · ');
			return '<div class="dd-wrow' + (quietRow ? ' quiet' : '') + '"><a class="dd-wn" href="#client/' + c.id + '"><b>' + esc(c.name) + '</b><small>' + sub + '</small></a><span class="dd-wa">'
				+ (quietRow && em ? '<button type="button" class="dd-btn secondary sm" data-followup="' + c.id + '">' + lu('mail', 13) + 'Follow up</button>' : '')
				+ '<button type="button" class="dd-btn ghost sm" data-waitclear="' + c.id + '" title="' + (quietRow ? 'Stop flagging this one until someone writes again' : 'Answered somewhere else, or nothing to answer') + '">' + (quietRow ? 'Dismiss' : 'No reply needed') + '</button></span></div>';
		};
		// Other things that need a look, gathered from every project so nothing depends on opening each one.
		var att = [], C = S.contacts || [], openL = function (c) { return c.list !== 'complete' && c.list !== 'archive'; };
		var ign = {}; try { ign = JSON.parse(ddGet('dreamdesk-att-ignored', '{}')) || {}; } catch (e) { ign = {}; }
		var hid = function (key) { var v = ign[key]; return v === -1 || v === 1 || (v > 1 && v > Date.now()); };
		var note = function (key, href, name, sub, btn) { if (hid(key)) { return; } att.push('<div class="dd-wrow"><a class="dd-wn" href="' + href + '"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></a><span class="dd-wa">' + (btn || '') + '<button type="button" class="dd-btn ghost sm" data-attign="' + esc(key) + '" title="Hide this notice for 24 hours">Ignore 24h</button><button type="button" class="dd-btn ghost sm" data-attign="' + esc(key) + '" data-forever="1" title="Never show this notice again">Dismiss</button></span></div>'); };
		// Possible duplicate to-dos: a Google copy that looks like one Dream Desk made (close titles, dates within two weeks).
		((S.pers && S.pers.dupes) || []).forEach(function (x) { note('dupe:' + x.id, '#personal/calendar', 'Possible duplicate to-do', '“' + x.text + '” (' + (x.from || 'Google') + ', ' + fmt(x.due) + ') looks like “' + x.own_text + '” (' + fmt(x.own_due) + ')', '<button type="button" class="dd-btn secondary sm" data-duphide="' + esc(x.id) + '">Hide the Google one</button>'); });
		// New leads from the website forms (last 3 days): shown here too, so a lead is never missed if an email doesn't arrive.
		var since3 = new Date(Date.now() - 3 * 864e5).toISOString();
		C.filter(function (c) { return c.list === 'leads' && String(c.created || '') >= since3 && /quote|contact|form|google ads/i.test(String(c.source || '') + ' ' + String(c.lead_source || '')); }).forEach(function (c) { note('lead:' + c.id, '#client/' + c.id, 'New lead: ' + c.name, [c.company, String(c.source || c.lead_source || '').replace(/\s*·\s*[a-z0-9-]+-[a-z0-9-]+\s*·/i, ' ·'), 'came in ' + fmt(String(c.created).slice(0, 10))].filter(Boolean).join(' · ')); });
		(S.tasks || []).filter(function (t) { return !t.done && /^Open questions answered/i.test(t.text || '') && t.contact; }).forEach(function (t) { var c = contact(t.contact); if (c) { note('qa:' + t.id, '#client/' + c.id, c.name, 'Open questions answered · download the updated AI Instructions'); } });
		C.filter(function (c) { return openL(c) && +c.new_assets_n > 0; }).forEach(function (c) { note('new:' + c.id + ':' + c.new_assets_n, '#client/' + c.id, c.name, c.new_assets_n + ' new file' + (+c.new_assets_n === 1 ? '' : 's') + ' from the client since your last export'); });
		C.filter(function (c) { return (c.list === 'leads' || c.list === 'active') && c.stage === 'onboarding' && !c.onboarded; }).forEach(function (c) { note('ob:' + c.id, '#client/' + c.id, c.name, 'Onboarding form sent, not filled out yet', '<button type="button" class="dd-btn secondary sm" data-leadinvite="' + c.id + '">' + lu('mail', 13) + 'Send again</button>'); });
		C.filter(function (c) { return c.list === 'active' && c.deadline && c.deadline < DWDC.today; }).forEach(function (c) { var d = -daysTo(c.deadline); note('due:' + c.id + ':' + c.deadline, '#client/' + c.id, c.name, 'Due date passed ' + d + ' day' + (d === 1 ? '' : 's') + ' ago (' + fmt(c.deadline) + ')'); });
		var owedDone = C.filter(function (c) { return c.list === 'complete' && num(c.balance) > 0 && String(c.completed || '').slice(0, 10) >= '2026-11-15' && !hid('owed:' + c.id + ':' + num(c.balance)); }).sort(function (x, y) { return String(y.completed || '') < String(x.completed || '') ? -1 : 1; });
		owedDone.slice(0, 4).forEach(function (c) { note('owed:' + c.id + ':' + num(c.balance), '#client/' + c.id, c.name, 'Finished, still owes ' + money(num(c.balance))); });
		if (owedDone.length > 4) { note('owedmore', '#projects/complete', (owedDone.length - 4) + ' more finished projects still owe money', 'Open Completed to see them'); }
		C.filter(function (c) { if (!(num(c.hosting) > 0) || !c.renewal || c.list === 'archive') { return false; } var d = daysTo(String(c.renewal).slice(0, 10)); return !isNaN(d) && d <= 30 && d >= -30; }).forEach(function (c) { var d = daysTo(String(c.renewal).slice(0, 10)); note('host:' + c.id + ':' + c.renewal, '#client/' + c.id, c.name, 'Hosting ' + (d < 0 ? 'renewal was due ' + fmt(String(c.renewal).slice(0, 10)) : 'renews ' + fmt(String(c.renewal).slice(0, 10)) + (d === 0 ? ' (today)' : ' (in ' + d + ' day' + (d === 1 ? '' : 's') + ')'))); });
		var headBits = [you.length ? you.length + ' waiting on your reply' : '', quiet.length ? quiet.length + ' quiet 7+ days' : '', att.length ? att.length + ' notice' + (att.length === 1 ? '' : 's') : ''].filter(Boolean).join(' · ');
		var nAll = you.length + quiet.length + att.length;
		return '<section class="dd-card dd-wait dd-mb' + (mbOpen('att') ? ' mopen' : '') + (!nAll ? ' empty' : '') + '">' + mbHead('att', 'Needs attention', nAll ? '<span class="dd-npill">' + nAll + '</span>' : '<span class="dd-mbs">All caught up</span>') + '<header class="dd-ch"><div class="dd-ch-t"><h2>Needs your attention</h2>' + (headBits ? '' : '<span>You’re all caught up</span>') + '</div>' + (headBits ? '<span class="dd-npill">' + esc(headBits) + '</span>' : '') + '</header>'
			+ (you.length ? '<p class="dd-wsub">Waiting on your reply</p>' : '') + you.map(function (c) { return row(c, false); }).join('')
			+ (quiet.length ? '<p class="dd-wsub">Client quiet 7+ days</p>' + quiet.map(function (c) { return row(c, true); }).join('') : '')
			+ (att.length ? '<p class="dd-wsub">Notices</p>' + att.join('') : '')
			+ '</section>';
	}
	function hmPeople() {
		var seen = {}, out = [];
		var add = function (name, sub, email, rank) { var e = String(email || '').trim().toLowerCase(); if (!e || seen[e]) { return; } seen[e] = 1; out.push({ name: String(name || '').trim() || e, sub: String(sub || '').trim(), email: e, rank: rank }); };
		(S.contacts || []).forEach(function (c) { if (c.list === 'active') { var k = clientOf(c); add(c.person || (k && k.name) || c.name, c.name, c.email || (k && k.email), 2); } });
		(S.contacts || []).forEach(function (c) { if (c.list === 'limbo' || c.list === 'hold') { var k = clientOf(c); add(c.person || (k && k.name) || c.name, c.name, c.email || (k && k.email), 1); } });
		(S.clients || []).forEach(function (k) { add(k.name, '', k.email, 0); });
		return out;
	}
	function hmSuggest(inp) {
		var form = inp.closest('form'), box = form && form.querySelector('.dd-emsug');
		if (!box) { return; }
		var q = inp.value.trim().toLowerCase();
		var hits = !q ? [] : hmPeople().filter(function (p) { return (' ' + (p.name + ' ' + p.sub).toLowerCase()).indexOf(' ' + q) >= 0 || p.email.indexOf(q) === 0; });
		if (hits.length === 1 && hits[0].email === q) { hits = []; }
		hits.sort(function (a, b) { return (b.rank - a.rank) || a.name.localeCompare(b.name); });
		box.innerHTML = hits.slice(0, 8).map(function (p) { return '<button type="button" class="dd-emsug-i" data-emsug="' + esc(p.email) + '"><b>' + esc(p.name) + '</b><small>' + esc((p.sub && p.sub !== p.name ? p.sub + ' · ' : '') + p.email) + '</small></button>'; }).join('');
		box.hidden = !hits.length;
	}
	function upfeedBox() {
		var F = S.upfeed || { last: '', items: [] }, its = F.items || [];
		var opts = S.contacts.filter(function (c) { return c.list !== 'archive' && c.list !== 'leads'; }).sort(function (a, b) { return (isOpen(b) - isOpen(a)) || a.name.localeCompare(b.name); });
		var when = F.last ? new Date(F.last.replace(' ', 'T')) : null;
		var lastTxt = when && !isNaN(when) ? 'Checked ' + (F.last.slice(0, 10) === DWDC.today ? 'today' : fmt(F.last.slice(0, 10))) + ', ' + when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : 'Not checked yet';
		var row = function (x) {
			var acts;
			if (x.kind === 'earning') {
				acts = '<select class="dd-upf-p" data-upfp="' + esc(x.ref) + '"><option value="">Which project?</option>' + opts.map(function (c) { return '<option value="' + c.id + '"' + (+x.pid === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>'
					+ '<button type="button" class="dd-btn primary sm" data-upflog="' + esc(x.ref) + '">Log it</button>';
			} else {
				acts = '<button type="button" class="dd-btn primary sm" data-upmoney>Tick In bank…</button><button type="button" class="dd-btn secondary sm" data-upfdone="' + esc(x.ref) + '">Done</button>';
			}
			return '<div class="dd-upf-r"><div class="dd-upf-t"><b>' + (x.kind === 'earning' ? 'Client paid ' : 'Withdrawn to your bank ') + money2(x.amount).replace('.00', '') + '</b><small>' + esc([fmt(x.date), x.client, x.desc].filter(Boolean).join(' · ')) + '</small></div>'
				+ '<div class="dd-upf-a">' + acts + '<button type="button" class="dd-btn ghost sm" data-upfdis="' + esc(x.ref) + '">Dismiss</button></div></div>';
		};
		return '<section class="dd-card dd-upf"><header class="dd-ch2"><span class="dd-lt">' + lu('repeat', 16) + '</span><div><h2>From Upwork' + (its.length ? ' <b class="dd-mnew">' + its.length + ' new</b>' : '') + '</h2><small>' + lastTxt + '</small></div></header>'
			+ (its.length ? '<div class="dd-upf-l">' + its.map(row).join('') + '</div>' : '<p class="dd-help dd-upf-e">' + (F.last ? 'Nothing new from Upwork.' : 'Your daily Upwork check will list new client payments and withdrawals here.') + '</p>')
			+ '<details class="dd-upf-paste"><summary>Paste Upwork data</summary><textarea id="dd-upfeed-in" rows="4" placeholder="Paste the Upwork transactions here (JSON list)"></textarea><button type="button" class="dd-btn secondary sm" id="dd-upfeed-go" data-upfsend>Check</button></details></section>';
	}
	function upfSet(ref, state, pid) {
		return api('/upwork-feed/' + encodeURIComponent(ref), 'POST', { state: state, pid: pid || 0 }).then(function (f) { S.upfeed = f; render(); });
	}
	// Project page "Today": this project's to-dos due today (and overdue) plus today's meetings with this client.
	function projTodayBox(c) {
		var T = DWDC.today, k = clientOf(c);
		// Every to-do on this project that isn't done: overdue first, then today, then dated ones, then no date.
		var rank = function (t) { return !t.due ? 3 : t.due < T ? 0 : t.due === T ? 1 : 2; };
		var tasks = openTasks().filter(function (t) { return +t.contact === +c.id; })
			.sort(function (a, b) { return (rank(a) - rank(b)) || String(a.due || '').localeCompare(String(b.due || '')) || String(a.time || '').localeCompare(String(b.time || '')); });
		var mails = [c.email, k && k.email].concat((c.contacts || []).map(function (p) { return p.email; })).filter(Boolean).map(function (e) { return String(e).toLowerCase(); });
		var names = [c.person, k && k.name, c.name].concat((c.contacts || []).map(function (p) { return p.name; })).filter(function (n) { return n && String(n).trim().length > 3; }).map(function (n) { return String(n).toLowerCase(); });
		var meets = ((S.meet && S.meet.list) || []).filter(function (m) {
			if (m.date !== T) { return false; }
			var g = JSON.stringify(m.guests || []).toLowerCase(), txt = [m.who, m.title, m.about].join(' ').toLowerCase();
			return mails.some(function (e) { return g.indexOf(e) > -1; }) || names.some(function (n) { return txt.indexOf(n) > -1; });
		});
		var nowS = Date.now() / 1000;
		var rows = meets.map(function (m) {
			var ended = m.te && m.te < nowS;
			return '<div class="dd-tl-r' + (ended ? ' past' : '') + '"><span class="dd-tl-t">' + esc(m.time || '') + '</span><span class="dd-tl-dot biz"></span><div class="dd-tl-c">' + (m.link ? '<a href="' + esc(m.link) + '" target="_blank" rel="noopener">' + esc(m.title || m.who || 'Meeting') + '</a>' : '<b>' + esc(m.title || m.who || 'Meeting') + '</b>') + '<small>' + esc(m.kind || 'Meeting') + '</small></div>'
				+ (m.link && !ended ? '<a class="dd-btn primary sm dd-join" href="' + esc(m.link) + '" target="_blank" rel="noopener">Join</a>' : '') + '</div>';
		}).concat(tasks.map(function (t) {
			var late = t.due && t.due < T, when = !t.due ? 'No due date' : late ? '<em class="late">Overdue · ' + fmt(t.due) + '</em>' : t.due === T ? 'Due today' : 'Due ' + fmt(t.due);
			return '<div class="dd-tl-r td"><span class="dd-tl-t">' + esc(t.time || 'To-do') + '</span><button type="button" class="dd-tl-chk" data-toggle="' + t.id + '" aria-label="Mark done"></button><div class="dd-tl-c" data-schedtask="w:' + t.id + '" role="button" tabindex="0"><b>' + esc(t.text) + '</b><small>' + when + '</small></div></div>';
		}));
		var nLate = tasks.filter(function (t) { return t.due && t.due < T; }).length, nToday = tasks.filter(function (t) { return t.due === T; }).length;
		var sum = [meets.length ? meets.length + ' meeting' + (meets.length === 1 ? '' : 's') + ' today' : '', tasks.length ? tasks.length + ' open to-do' + (tasks.length === 1 ? '' : 's') : '', nToday ? nToday + ' due today' : '', nLate ? '<em class="late">' + nLate + ' overdue</em>' : ''].filter(Boolean).join(' · ');
		var dObj = new Date(T + 'T12:00:00');
		return '<section class="dd-card dd-sched dd-ptoday"><header class="dd-ch"><div class="dd-dtile"><small>' + dObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() + '</small><b>' + dObj.getDate() + '</b></div><div class="dd-ch-t"><h2>Schedule &amp; to-dos</h2><span>' + (sum || 'Nothing open or scheduled') + '</span></div><div class="dd-ch-a dd-sched-links"><a href="#todos">View to-dos</a></div></header>'
			+ '<div class="dd-tl">' + (rows.length ? rows.join('') : '<p class="dd-empty-l">All clear. Every to-do on this project is done and nothing is scheduled today.</p>') + '</div></section>';
	}
	function bankSet(key, bank, date) {
		var pid = +key.split(':')[0], i = +key.split(':')[1];
		api('/contact/' + pid + '/payment/' + i + '/bank', 'POST', { bank: bank ? 1 : 0, date: date || DWDC.today })
			.then(function (x) { upsert(x); S.full[x.id] = x; S.pbank = null; if (bank && S.upPendKey) { S.upDone = S.upDone || {}; S.upDone[S.upPendKey] = 1; } S.upPendKey = null; return reload(); })
			.then(function () { render(); toast(bank ? 'Marked in bank' + (date && date !== DWDC.today ? ' on ' + fmt(date) : '') + ' · income stays in the month the client paid' : 'Moved back to “in Upwork”'); })
			.catch(function (er) { S.pbank = null; render(); fail(er); });
	}
	function uploadAssets(pid, fl) {
		var files = Array.prototype.slice.call(fl || []);
		if (!files.length) { return; }
		S.assetUp = S.assetUp || {};
		var done = 0, bad = [];
		var next = function () {
			if (!files.length) {
				delete S.assetUp[pid]; render();
				toast(bad.length ? 'Could not upload: ' + bad.join(', ') : done + ' file' + (done === 1 ? '' : 's') + ' added', !!bad.length);
				return;
			}
			var f = files.shift(), fd = new FormData();
			fd.append('file', f, f.name);
			S.assetUp[pid] = (done + bad.length + 1) + ' of ' + (done + bad.length + 1 + files.length); render();
			fetch(DWDC.api + '/contact/' + pid + '/asset', { method: 'POST', credentials: 'same-origin', headers: { 'X-WP-Nonce': DWDC.nonce }, body: fd })
				.then(function (r) { return r.json().then(function (j) { if (!r.ok) { throw new Error(j.message || 'Upload failed'); } return j; }); })
				.then(function (j) { done++; if (S.full[pid]) { S.full[pid].assets = j.assets; } })
				.catch(function (e) { bad.push(f.name + ' (' + e.message + ')'); })
				.then(next);
		};
		next();
	}
	function emailModal(m) {
		var c = m.pid ? contact(m.pid) : null, v = m.vals || {};
		return '<div class="dwdc-overlay" data-close-modal></div><form class="dwdc-modal dd-drawer dd-emm dd-emf"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
			+ '<p class="dd-stm-k">Email client' + (c ? ' · ' + esc(c.name) : '') + '</p><h2 class="dd-dh">New email</h2>'
			+ '<label class="dd-eml"><span>To</span><input type="email" name="to" required value="' + esc(v.to != null ? v.to : m.to || '') + '"' + (m.pick ? ' autocomplete="off" placeholder="Type a client’s name or an email address"' : '') + '></label>' + (m.pick ? '<div class="dd-emsug" hidden></div>' : '')
			+ '<label class="dd-eml"><span>Subject</span><input name="subject" required autocomplete="off" value="' + esc(v.subject || '') + '" placeholder="Subject"></label>'
			+ '<label class="dd-eml"><span>Message</span><textarea name="text" rows="11" required placeholder="Hi ' + esc(m.first || 'there') + ',">' + esc(v.text || '') + '</textarea></label>'
			+ '<p class="dd-stm-n">Sent from <b>mike@dreamwebdigital.com</b> with your signature added at the bottom. It shows in your Gmail Sent folder' + (c ? ', and a copy is saved in this project’s notes' : '') + '.</p>'
			+ '<div class="dd-stm-b"><button class="dd-btn primary">' + lu('mail', 14) + 'Send email</button><button type="button" class="dd-btn ghost" data-close-modal>Cancel</button></div></form>';
	}
	function openEmail(to, pid) {
		var c = pid ? contact(pid) : null, k = c ? clientOf(c) : null;
		var who = (c && c.person) || (k && k.name) || '', first = String(who).trim().split(/\s+/)[0] || '';
		S.modal = { type: 'email', to: to || (c && (c.email || (k && k.email))) || '', pid: pid || 0, first: first, vals: {} };
		render(); focusIn('[name=subject]');
	}
	function schedTaskModal(m) {
		var w = m.key.slice(0, 1) === 'w', id = m.key.slice(2), t = w ? S.tasks.find(function (x) { return String(x.id) === id; }) : (pData().todos || []).find(function (x) { return String(x.id) === id; });
		if (!t) { return ''; }
		var c = w && t.contact ? contact(t.contact) : null;
		return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-drawer dd-stm"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
			+ '<p class="dd-stm-k">' + (w ? 'Work to-do' : 'Personal to-do') + (t.done ? ' · Done' : '') + '</p><h2 class="dd-dh">' + esc(w ? t.text : ptx(t.text)) + '</h2>'
			+ '<dl class="dd-stm-d">' + (c ? '<dt>Project</dt><dd><a href="#client/' + c.id + '">' + esc(c.name) + '</a></dd>' : '') + '<dt>Due</dt><dd>' + (t.due ? (t.due === DWDC.today ? 'Today' : fmt(t.due)) + (t.time ? ' at ' + esc(t.time) : '') : 'No date') + '</dd>' + (!w && t.source ? '<dt>From</dt><dd>' + esc(t.source) + '</dd>' : '') + (t.note ? '<dt>Notes</dt><dd>' + esc(t.note) + '</dd>' : '') + '</dl>'
			// "Possible double payment" (paycheck.php): check the two payments against the bank feed before deciding.
			+ (function () { var dp = w && /^Possible double payment/.test(t.text || ''), r = dp && S.pcv ? S.pcv[t.id] : null; return dp ? '<div class="dd-pcv' + (r ? ' ' + esc(r.verdict || '') : '') + '">' + (r ? '<p>' + esc(r.msg || '') + '</p>' : '<p>Check your bank feed for two separate deposits before removing anything.</p>') + (r && r.done ? '' : '<button type="button" class="dd-btn secondary" data-pcverify="' + t.id + '"' + (S.pcvBusy === t.id ? ' disabled' : '') + '>' + lu('search', 14) + (S.pcvBusy === t.id ? 'Checking…' : r ? 'Check again' : 'Check bank') + '</button>') + '</div>' : ''; })()
			+ '<div class="dd-stm-b">' + (!t.done && t.due && t.due < DWDC.today ? resetBtn(m.key) : '') + '<button type="button" class="dd-btn primary" data-stdone="' + esc(m.key) + '">' + lu('check', 14) + (t.done ? 'Mark not done' : 'Complete') + '</button><button type="button" class="dd-btn secondary" data-sthide="' + esc(m.key) + '">Remove from today’s schedule</button><button type="button" class="dd-btn ghost" data-stedit="' + esc(m.key) + '">Open / edit</button></div>'
			+ '<p class="dd-stm-n">Removing only hides it from Today’s schedule. It stays on your to-do list with the same date.</p></div>';
	}
	// Phone Home boxes: closed on every load, each opens and closes on its own (dd-h.css shows them under 768px only).
	function mbOpen(k) { return !!(S.mbox && S.mbox[k]); }
	function mbHead(k, label, right) { return '<button type="button" class="dd-mbh" data-mbox="' + k + '" aria-expanded="' + mbOpen(k) + '"><b>' + label + '</b>' + right + lu('chevron-down', 18) + '</button>'; }
	function ddHome() {
		var P = pData(), T = DWDC.today, dObj = new Date(T + 'T12:00:00');
		var meet = (S.meet && S.meet.list) || [];
		var evs = P ? P.todos.filter(function (x) { return x.gevent && x.due === T && !x.done; }) : [];
		var mins = function (tm) { var q = /^(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(tm || '')); return q ? (+q[1] % 12 + (/p/i.test(q[3] || '') ? 12 : 0)) * 60 + +q[2] : -1; };
		evs.sort(function (a, b) { return mins(a.time) - mins(b.time); });
		var wOpen = openTasks(), pOpenT = P ? P.todos.filter(function (x) { return !x.done && !x.gevent; }) : [];
		var all = wOpen.map(function (t) { return { w: 1, t: t }; }).concat(pOpenT.map(function (t) { return { w: 0, t: t }; }));
		var overdue = all.filter(function (x) { return x.t.due && x.t.due < T; }), today = all.filter(function (x) { return x.t.due === T; });
		var dueToday = today.length;
		var isBiz = function (e) { return meet.some(function (m) { return (m.title || '') === (e.text || '') || ((m.who || '') && String(e.text).indexOf(m.who) > -1); }); };
		var nyD = function (ts) { return new Date(ts * 1000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); };
		var nyT = function (ts) { return new Date(ts * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }); };
		// Meetings show in the laptop's own time zone (e.g. Norway while traveling), with the Eastern time alongside when they differ.
		var lcT = function (ts) { return new Date(ts * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
		var away = function (ts) { return lcT(ts) !== nyT(ts); };
		var nowS = Date.now() / 1000, items = [];
		meet.filter(function (m) { return m.ts && nyD(m.ts) === T; }).forEach(function (m) { var tm = nyT(m.ts); items.push({ time: lcT(m.ts), min: mins(tm), title: m.title || m.who || 'Meeting', sub: 'Business' + (m.kind ? ' · ' + m.kind : '') + (away(m.ts) ? ' · ' + tm + ' ET' : ''), link: m.link || '', ended: m.te && m.te < nowS, biz: true }); });
		var evP = [];
		evs.forEach(function (e) {
			var dup = items.some(function (it) { return it.biz && (it.title === e.text || (it.min === mins(e.time) && it.min >= 0)); });
			if (!dup) { if (isBiz(e)) { items.push({ time: e.time || 'All day', min: mins(e.time), title: ptx(e.text), sub: 'Google Calendar', id: e.id, biz: true }); } else { evP.push({ id: e.id, text: e.text, time: e.time || '', due: T, ev: true }); } }
		});
		// To-dos due today (Work and Personal) are part of today's schedule too.
		// The To-dos box is gone from Home, so overdue to-dos show here too. Two or more business (or personal)
		// to-dos collapse into one row that drops down to list them all.
		var hid = schedHidden();
		var byDue = function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : mins(a.time) - mins(b.time); };
		var tdW = openTasks().filter(function (t) { return (!t.due || t.due <= T) && hid.indexOf('w:' + t.id) < 0; }).sort(byDue);
		var tdP = (P ? P.todos.filter(function (t) { return !t.gevent && t.source !== 'Meeting' && !t.done && t.due && t.due <= T && hid.indexOf('p:' + t.id) < 0; }) : []).sort(byDue);
		var nLate = tdW.concat(tdP).filter(function (t) { return t.due && t.due < T; }).length;
		tdP = tdP.concat(evP).sort(function (x, y) { return (x.due || '9') < (y.due || '9') ? -1 : (x.due || '9') > (y.due || '9') ? 1 : (x.time ? mins(x.time) : -1) - (y.time ? mins(y.time) : -1); });
		// One list, no group headers: personal first (to-dos, then personal calendar events by time), then business
		// (to-dos, then meetings by time). Untimed to-dos come before timed items in each half.
		items.forEach(function (it) { it.sec = 1; }); // business meetings and business calendar events
		tdW.forEach(function (t) { var c = t.contact ? contact(t.contact) : null; items.push({ sec: 1, time: t.time || 'To-do', min: t.time ? mins(t.time) : -2, title: t.text, sub: (t.due && t.due < T ? 'Overdue · ' : '') + (c ? c.name : 'Business'), todo: 'w', tid: t.id, late: !!(t.due && t.due < T) }); });
		tdP.forEach(function (t) { if (t.ev) { items.push({ sec: 0, time: t.time || 'All day', min: mins(t.time), title: ptx(t.text), sub: 'Google Calendar', id: t.id, biz: false }); return; } items.push({ sec: 0, time: t.time || 'To-do', min: t.time ? mins(t.time) : -2, title: ptx(t.text), sub: (t.due < T ? 'Overdue · ' : '') + 'Personal' + (t.source === 'Google Tasks' ? ' · Google Tasks' : ''), todo: 'p', tid: t.id, late: !!(t.due && t.due < T) }); });
		items.sort(function (x, y) { return (x.sec - y.sec) || (x.min - y.min); });
		var TM = calAdd(T, 1), tmr = meet.filter(function (m) { return m.ts && nyD(m.ts) === TM; }).sort(function (x, y) { return x.ts - y.ts; });
		var tmrHtml = tmr.length ? '<div class="dd-tl-tm"><h3>Tomorrow</h3>' + tmr.map(function (m) { var tm = lcT(m.ts); return '<div class="dd-tl-r"><span class="dd-tl-t">' + esc(tm) + '</span><span class="dd-tl-dot biz"></span><div class="dd-tl-c">' + (m.link ? '<a href="' + esc(m.link) + '" target="_blank" rel="noopener">' + esc(m.title || m.who) + '</a>' : '<b>' + esc(m.title || m.who) + '</b>') + '<small>Business' + (m.kind ? ' · ' + esc(m.kind) : '') + (away(m.ts) ? ' · ' + esc(nyT(m.ts)) + ' ET' : '') + '</small></div>' + (m.link ? '<a class="dd-btn secondary sm dd-join" href="' + esc(m.link) + '" target="_blank" rel="noopener">Join</a>' : '') + '</div>'; }).join('') + '</div>' : '';
		var nEv = items.filter(function (x) { return !x.todo && !x.group; }).length;
		var sched = '<section class="dd-card dd-sched dd-mb' + (mbOpen('today') ? ' mopen' : '') + (S.mbAll ? ' mall' : '') + '">' + mbHead('today', 'Today', '<span class="dd-mbs">' + nEv + ' event' + (nEv === 1 ? '' : 's') + (nLate ? ' · <em class="late">' + nLate + ' overdue</em>' : '') + '</span>') + '<header class="dd-ch"><div class="dd-dtile"><small>' + dObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() + '</small><b>' + dObj.getDate() + '</b></div><div class="dd-ch-t"><h2>Today’s schedule</h2><span>' + items.filter(function (x) { return !x.todo && !x.group; }).length + ' event' + (items.filter(function (x) { return !x.todo && !x.group; }).length === 1 ? '' : 's') + ' · ' + dueToday + ' to-do' + (dueToday === 1 ? '' : 's') + ' due' + (nLate ? ' · <em class="late">' + nLate + ' overdue</em>' : '') + '</span></div><div class="dd-ch-a dd-sched-links"><a href="#todos">View to-dos</a><a href="#personal/calendar">Open calendar</a></div></header>'
			+ '<div class="dd-tl">' + (items.length ? items.map(function (it) {
				if (it.group) {
					var gk = it.gkey, gw = gk === 'w', gOpen = (S.schedOpen || {})[gk] === undefined ? true : !!(S.schedOpen || {})[gk], gl = it.group.filter(function (t) { return t.due && t.due < T; }).length;
					return '<div class="dd-tl-r td grp' + (gOpen ? ' open' : '') + '"><span class="dd-tl-t">To-do</span><span class="dd-tl-n' + (it.group.some(function (t) { return t.due === T; }) ? ' today' : gl ? ' late' : '') + '" title="' + (it.group.filter(function (t) { return t.due === T; }).length) + ' due today' + (gl ? ', ' + gl + ' overdue' : '') + '">' + it.group.length + '</span><div class="dd-tl-c" data-schedgrp="' + gk + '" role="button" tabindex="0" aria-expanded="' + gOpen + '"><b>' + esc(it.title) + ' ' + lu('chevron-down', 14) + '</b><small>' + it.group.length + ' to-dos' + (gl ? ' · <em class="late">' + gl + ' overdue</em>' : '') + (gOpen ? '' : ' · ' + esc(it.group.slice(0, 3).map(function (t) { return gw ? t.text : ptx(t.text); }).join(', ')) + (it.group.length > 3 ? '…' : '')) + '</small></div></div>'
						+ (gOpen ? '<div class="dd-tl-kids">' + it.group.map(function (t) {
							var c = gw && t.contact ? contact(t.contact) : null, late = t.due && t.due < T;
							var sub = [late ? '<em class="late">Overdue · ' + fmt(t.due) + '</em>' : '', c ? esc(c.name) : ''].filter(Boolean).join(' · ');
							if (t.ev) { var ek2 = T + '|' + t.id, ed2 = !!evDone()[ek2]; return '<div class="dd-tl-r td kid ev' + (ed2 ? ' past evdone' : '') + '"><span class="dd-tl-t">' + (t.time ? esc(t.time) : '') + '</span><button type="button" class="dd-tl-chk dd-evchk pers' + (ed2 ? ' on' : '') + '" data-evdone="' + esc(ek2) + '" aria-label="' + (ed2 ? 'Mark not done' : 'Mark done') + '">' + (ed2 ? lu('check', 12) : '') + '</button><div class="dd-tl-c" data-ptask="' + esc(t.id) + '" role="button" tabindex="0"><b>' + esc(ptx(t.text)) + '</b><small>Google Calendar</small></div></div>'; }
							return '<div class="dd-tl-r td kid"><span class="dd-tl-t">' + (t.time ? esc(t.time) : '') + '</span><button type="button" class="dd-tl-chk" ' + (gw ? 'data-toggle' : 'data-ptoggle') + '="' + t.id + '" aria-label="Mark done"></button><div class="dd-tl-c" data-schedtask="' + gk + ':' + t.id + '" role="button" tabindex="0"><b>' + esc(gw ? t.text : ptx(t.text)) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div></div>';
						}).join('') + '<a class="dd-tl-go" href="#' + (gw ? 'todos' : 'personal') + '">' + (gw ? 'All business to-dos' : 'Personal to-do list') + ' ' + lu('chevron-right', 12) + '</a></div>' : '');
				}
				if (it.todo) { var nt = it.time === 'To-do'; return '<div class="dd-tl-r td' + (nt ? ' nt' : '') + '">' + (nt ? '' : '<span class="dd-tl-t">' + esc(it.time) + '</span>') + '<button type="button" class="dd-tl-chk" ' + (it.todo === 'w' ? 'data-toggle' : 'data-ptoggle') + '="' + it.tid + '" aria-label="Mark done"></button><div class="dd-tl-c" data-schedtask="' + it.todo + ':' + it.tid + '" role="button" tabindex="0"><b>' + esc(it.title) + '</b><small>' + lateSub(it.sub, it.late ? it.todo + ':' + it.tid : '') + '</small></div>' + (it.late ? resetBtn(it.todo + ':' + it.tid, 'sm') : '') + '</div>'; }
				var evK = T + '|' + (it.id || (it.title + '|' + it.time)), evD = !!evDone()[evK];
				if (evD) { return ''; } // ticked off: gone from the schedule (Undo is in the toast)
				return '<div class="dd-tl-r ev' + (it.ended || evD ? ' past' : '') + (evD ? ' evdone' : '') + '"><span class="dd-tl-t">' + esc(it.time) + '</span><button type="button" class="dd-tl-chk dd-evchk ' + (it.biz ? 'biz' : 'pers') + (evD ? ' on' : '') + '" data-evdone="' + esc(evK) + '"' + (it.id ? ' data-evpid="' + esc(it.id) + '"' : '') + ' aria-label="' + (evD ? 'Mark not done' : 'Mark done') + '" aria-pressed="' + evD + '">' + (evD ? lu('check', 12) : '') + '</button><div class="dd-tl-c"' + (it.id ? ' data-ptask="' + it.id + '" role="button" tabindex="0"' : '') + '>' + (it.link ? '<a href="' + esc(it.link) + '" target="_blank" rel="noopener">' + esc(it.title) + '</a>' : '<b>' + esc(it.title) + '</b>') + '<small>' + lateSub(it.sub) + '</small></div>'
					+ (it.link && !it.ended ? '<a class="dd-btn primary sm dd-join" href="' + esc(it.link) + '" target="_blank" rel="noopener">Join</a>' : '') + '</div>';
			}).join('') : '<p class="dd-empty-l">Nothing scheduled today.</p>')
			+ (S.schedAdd ? '<form class="dd-tl-add" data-pform="pdayadd"><input type="hidden" name="due" value="' + T + '"><input name="text" placeholder="Add a to-do for ' + dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '…" autocomplete="off" required>'
				+ '<select name="lane" class="dd-tl-lane" aria-label="Work or personal">' + ['work', 'personal'].map(function (l) { return '<option value="' + l + '"' + (ddGet('dreamdesk-add-lane', 'work') === l ? ' selected' : '') + '>' + (l === 'work' ? 'Work' : 'Personal') + '</option>'; }).join('') + '</select>'
				+ '<button class="dd-btn primary sm">Add</button></form>'
				: '<button type="button" class="dd-ghostadd" data-schedadd>' + lu('plus') + 'Add a to-do for ' + dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '</button>') + '</div>'
			+ (items.length > 5 ? '<button type="button" class="dd-mbmore" data-mball>' + (S.mbAll ? 'Show less' : 'Show more') + '</button>' : '') + '</section>';
		// "Meeting today" banner: one per meeting with a Join link, in start-time order, gone once it has ended.
		// Ticking the meeting off (on the schedule or with the banner's Done button) hides it, so a meeting that ended early can go.
		var mtgKey = function (it) { return T + '|' + (it.id || (it.title + '|' + it.time)); };
		var banners = items.filter(function (it) { return it.link && !it.todo && !it.ended && !evDone()[mtgKey(it)]; }).map(function (it) {
			return '<div class="dd-mtg"><div class="dd-mtg-tm">' + esc(it.time) + '</div><div class="dd-mtg-b"><small>Meeting today</small><b>' + esc(it.title) + '</b><span>' + esc(it.sub) + '</span></div>'
				+ '<a class="dd-mtg-cal" href="#personal/calendar">Open calendar</a><a class="dd-mtg-join" href="' + esc(it.link) + '" target="_blank" rel="noopener"><span class="dd-mtg-jl">Join meeting</span><span class="dd-mtg-js">Join</span></a>'
				+ '<button type="button" class="dd-mtg-x" data-evdone="' + esc(mtgKey(it)) + '"' + (it.id ? ' data-evpid="' + esc(it.id) + '"' : '') + ' title="Meeting’s over: hide this" aria-label="Meeting done, hide this banner">' + lu('x', 18) + '</button></div>';
		}).join('');
		// Active projects: every active project, in your order (drag to arrange) or a chosen sort.
		var apG = sortMine('active') ? actSegs() : null;
		var ap = apG ? apG.now.concat([{ div: true, id: DIVID }], apG.wait) : lsorted('active', by('active'));
		var apColl = ddGet('dreamdesk-ap-collapsed', '0') === '1';
		var apTab = ddGet('dreamdesk-ap-tab', 'now') === 'wait' ? 'wait' : 'now'; // Active / On hold toggle: one list at a time
		var act = '<section class="dd-card dd-ap' + (apColl ? ' coll' : '') + (apG ? ' tab-' + apTab : '') + '"><header class="dd-ch"><div class="dd-ch-t dd-apt" data-apcoll role="button" tabindex="0" aria-expanded="' + !apColl + '"><h2>Active projects' + lu('chevron-down', 16) + '</h2><span>' + by('active').length + ' project' + (by('active').length === 1 ? '' : 's') + ' · ' + money(owed(by('active'))) + ' owed</span></div>' + (apColl ? '' : sortSel('active')) + (apG && !apColl ? apTabsHtml(apG.now, apG.wait) : '') + '<a href="#projects/active">View all</a></header>'
			+ (apG ? apListHtml(apG.now, apG.wait, true, true) : apListHtml(ap, null, false)) + '</section>';
		var statsOpen = ddGet('dreamdesk-stats-open', '') === '1';
		var moreRows = '';
		var stats = '<section class="dd-card dd-stats' + (statsOpen ? ' open' : '') + (mbOpen('money') ? ' mopen' : '') + '">'
			+ (function () {
				// Cash only: checking + savings (credit cards and loans are left out). Available balance, as Plaid last reported it.
				var BK = bData(), BA = BK && BK.balances && BK.balances.accounts ? BK.balances.accounts.filter(function (x) { return /checking|savings|money market|cd|depository/i.test(x.type || ''); }) : [];
				var bv = function (x) { return x.available != null ? x.available : (x.current || 0); }, tot = BA.reduce(function (a, x) { return a + bv(x); }, 0);
				var at = BK && BK.balances && BK.balances.at ? new Date(BK.balances.at.replace(' ', 'T') + 'Z') : null;
				var when = at ? (at.toDateString() === new Date().toDateString() ? '' : at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ') + at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
				return '<a href="#personal/spending" class="dd-bank" title="' + esc(BA.map(function (x) { return x.name + ' ••' + x.mask + ': ' + money2(bv(x)); }).join('\n')) + '"><span>Bank balance<small>' + (BK ? (BA.length ? 'Checking + savings · as of ' + when : 'No bank connected') : 'Loading…') + '</small></span><b' + (BA.length ? ' class="dd-tapnum" data-bankrefresh role="button" tabindex="0" title="Tap to get the latest balance"' : '') + '>' + (BA.length ? money2(tot) : '—') + '</b></a>';
			})()
			+ (function () {
				var UT = upHome(), MYh = S.money || {}, yh = DWDC.today.slice(0, 4), mh = +DWDC.today.slice(5, 7) - 1, mn2 = new Date(DWDC.today + 'T12:00:00').toLocaleDateString('en-US', { month: 'long' });
				var bankM = MYh[yh] && MYh[yh].m ? Math.max(0, +MYh[yh].m[mh] || 0) : 0;
				var usn = upSnap(), uchk = usn && usn.checked ? 'checked ' + agoShort(usn.checked) : '';
				return '<a href="#money" data-owed><span>Owed<small>Not paid yet by clients</small></span><b>' + money(owed(owingList())) + '</b></a>'
					+ '<a href="#money" data-upmoney><span>Pending in Upwork<small>' + (UT.pnext ? 'Next frees up ' + fmt(UT.pnext) : 'Nothing on hold') + (uchk ? ' · ' + uchk : '') + '</small></span><b class="dd-tapnum" data-uprefresh role="button" tabindex="0" title="Tap to reload the Upwork numbers">' + money(UT.pend) + '</b></a>'
					;
			})()
			+ mbHead('money', 'Money this month', '<span class="dd-mbs ok">' + money((S.madeM || {}).total || 0) + '</span>').replace('class="dd-mbh"', 'class="dd-mbh dd-bankx"')
			+ '<button type="button" class="dd-statsmore" data-statsmore aria-expanded="' + statsOpen + '"><span>' + (statsOpen ? 'Show less' : 'Show more') + '</span>' + lu('chevron-down', 14) + '</button>'
			+ (function () {
				var A = S.ads || {}, G = A.google, K = A.connects || {}, mn = new Date(DWDC.today + 'T12:00:00').toLocaleDateString('en-US', { month: 'long' });
				// Made this month: Upwork money that reached the bank, plus PayPal and Stripe (wpdash.php: dwdmm_made_month).
				var MM = S.madeM || { total: 0 }, mmParts = ['Upwork', 'PayPal', 'Stripe', 'Other'].filter(function (k) { return num(MM[k]); }).map(function (k) { return k + ' ' + money(MM[k]); }).join(' · ');
				// Left: this month (opens the line items). Right: this year so far, same rules (Money page totals).
				var yr = DWDC.today.slice(0, 4), YO = (S.money || {})[yr] || {}, ytot = ['Stripe', 'PayPal', 'Upwork', 'Other'].reduce(function (a, k) { return a + (+YO[k] || 0); }, 0);
				// The header above already shows this month, so the first row is last month (same numbers as the Money page).
				var lmD = new Date(+yr, +DWDC.today.slice(5, 7) - 2, 1), lmO = (S.money || {})[String(lmD.getFullYear())], lmTot = lmO && lmO.m ? Math.max(0, +lmO.m[lmD.getMonth()] || 0) : 0;
				var lmKey = lmD.getFullYear() + '-' + ('0' + (lmD.getMonth() + 1)).slice(-2);
				moreRows = '<a class="more dd-made dd-half" href="#money" data-month="' + lmKey + '"><span>Made in ' + lmD.toLocaleDateString('en-US', { month: 'short' }) + '</span><b>' + money(lmTot) + '</b></a>'
					+ '<a class="more dd-made dd-half" href="#money"><span>Made in ' + yr + '</span><b>' + money(ytot) + '</b></a>'
					// Upwork: two boxes, this month only: spent on Connects, and money from Upwork jobs this month.
					+ '<a class="more dd-half" href="#money" data-connmodal><span>Connects spent<small>' + mn + '</small></span><b>' + money(K.month || 0) + '</b></a>'
					+ '<a class="more dd-half" href="#money"><span>Made from Upwork<small>' + mn + '</small></span><b>' + money(S.contacts.reduce(function (a, c) { return a + num(c && c.paid_mo_up); }, 0)) + '</b></a>'
					// Google Ads: two boxes, this month only: spent on ads, and money clients from ads paid this month.
					+ '<a class="more dd-half" href="#money" data-adsmodal><span>Ads spent<small>' + (G ? mn : 'Not connected') + '</small></span><b>' + (G ? money(G.month.cost) : '—') + '</b></a>'
					+ '<a class="more dd-half" href="#money" data-adsmodal><span>Made from ads<small>' + mn + '</small></span><b>' + money(adsReturn().won.concat(adsReturn().pend).reduce(function (a, c) { return a + num(c.paid_mo); }, 0)) + '</b></a>'
					+ (S.tax ? '<a class="more" href="#money"><span>Tax set-aside<small>' + (S.tax.held == null ? S.tax.pct + '% of Q' + S.tax.quarter + ' income' + (S.tax.next ? ' · due ' + fmt(S.tax.next.date) : '') : S.tax.held >= S.tax.need ? 'Covered · ' + money(S.tax.held) + ' set aside' : 'Short ' + money(S.tax.need - S.tax.held)) + '</small></span><b>' + money(S.tax.need) + '</b></a>' : '')
					+ '<a class="more dd-half dd-half2" href="#projects/active"><span>Active projects</span><b>' + by('active').length + '</b></a>'
					+ '<a class="more dd-half dd-half2" href="#hosting"><span>Hosting clients</span><b>' + hosting().length + '</b></a>';
				return moreRows;
			})() + '</section>';
		var rows = overdue.sort(function (a, b) { return a.t.due < b.t.due ? -1 : 1; }).concat(today), seenP = {};
		rows = rows.filter(function (x) { if (!x.w || !x.t.contact) { return true; } if (seenP[x.t.contact]) { seenP[x.t.contact].n++; return false; } seenP[x.t.contact] = x; x.n = 1; return true; }).slice(0, 8);
		var trow = function (x) {
			var t = x.t, c = x.w && t.contact ? contact(t.contact) : null, late = t.due < T;
			if (c && x.n > 1) { return '<a class="dd-todo dd-todo-g" href="#todos" data-tgopen="' + c.id + '"><span class="dd-gcnt">' + x.n + '</span><div class="dd-todo-b"><span>' + esc(c.name) + '</span><small><em class="' + (late ? 'late' : 'today') + '">' + (late ? Math.round((Date.parse(T) - Date.parse(t.due)) / 864e5) + 'd overdue' : 'Today') + '</em>' + x.n + ' to-dos · next: ' + esc(t.text) + '</small></div>' + lu('chevron-right') + '</a>'; }
			return '<div class="dd-todo"><button type="button" class="dd-chk" ' + (x.w ? 'data-toggle="' + t.id + '"' : 'data-ptoggle="' + t.id + '"') + ' aria-label="Mark done"></button><div class="dd-todo-b" ' + (x.w ? 'data-task="' + t.id + '"' : 'data-ptask="' + t.id + '"') + ' role="button" tabindex="0"><span>' + esc(ptx(t.text)) + '</span><small><em class="' + (late ? 'late' : 'today') + '">' + (late ? Math.round((Date.parse(T) - Date.parse(t.due)) / 864e5) + 'd overdue' : 'Today') + '</em>' + (c ? esc(c.name) : x.w ? '' : 'Personal') + '</small></div></div>';
		};
		var todos = '<section class="dd-card"><header class="dd-ch"><div class="dd-ch-t"><h2>To-dos</h2></div><div class="dd-ch-a"><button type="button" class="dd-hadd-btn" data-haddtog>' + lu('plus', 14) + 'Add</button><a href="#todos">All ' + all.length + '</a></div></header>'
			+ (S.homeAdd ? '<form class="dd-hadd"><input name="text" placeholder="New to-do… e.g. Call Shane next Thursday at 4" autocomplete="off" required data-lpignore="true" data-1p-ignore><button class="dd-btn primary">Add</button></form>' : '') + (rows.length ? rows.map(trow).join('') : '<p class="dd-empty-l">Nothing overdue or due today.</p>') + '</section>';
		return (banners ? '<div class="dd-mtgs">' + banners + '</div>' : '') + wellStrip() + '<div class="dd-home"><div class="dd-home-l">' + waitBox() + sched + act + '<div class="dd-hinc-m">' + homeIncomeBox() + '</div></div><div class="dd-home-r">' + (S.health && S.health.ok && !S.health.setup ? '' : healthStrip()) + stats + '<div class="dd-hinc-d">' + homeIncomeBox() + '</div>' + homeMailBox() + '</div></div>';
	}
	// All clients (design 4.2): toolbar, chips, grouped table; rows stack on phones.
	var DD_TONE = { Project: 'info', Hosting: 'success', Lead: 'warning', 'Past client': 'neutral' };
	function ddPill(t, tone) { return '<span class="dd-pill ' + (tone || 'neutral') + '">' + esc(t) + '</span>'; }
	function ddClientRows() {
		var f = S.clientFilter || 'all', q = String(S.cq || '').toLowerCase().trim();
		var rows = S.clients.map(function (k) { return { id: k.id, name: k.name, updated: k.updated, k: k, t: clientType(k.id), pp: projectsOf(k.id) }; })
			.filter(function (x) { return !q || [x.k.name, x.k.email, x.k.company, x.pp.map(function (c) { return c.name + ' ' + c.website; }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1; });
		var counts = { all: rows.length };
		['Project', 'Hosting', 'Past client', 'Lead'].forEach(function (t) { counts[t] = rows.filter(function (x) { return x.t === t; }).length; });
		var want = { projects: 'Project', hosting: 'Hosting', past: 'Past client' }[f];
		var list = rows.filter(function (x) { return !want || x.t === want; });
		var cap = S.more.clients || q || sortMine('clients') ? list.length : 25 * (S.cpage || 1), shown = 0, html = '';
		[['Project', 'Projects'], ['Hosting', 'Hosting'], ['Lead', 'Leads'], ['Past client', 'Past clients']].forEach(function (g) {
			var grp = lsorted('clients', list.filter(function (x) { return x.t === g[0]; }).sort(function (a, b) { return a.k.name.localeCompare(b.k.name); }));
			if (!grp.length || shown >= cap) { return; }
			html += '<div class="dd-tr grp"><span>' + g[1] + ' <em>' + grp.length + '</em></span></div><div class="dd-grows"' + sortAttr('clients') + '>';
			grp.slice(0, cap - shown).forEach(function (x) {
				shown++;
				var k = x.k, biz = k.company || (x.pp[0] ? x.pp[0].name : ''), host = x.pp.some(function (c) { return num(c.hosting) > 0; });
				var last = x.pp.filter(isOpen).reduce(function (m, c) { return c.updated > m ? c.updated : m; }, '');
				var bz = biz && biz !== k.name ? esc(biz) : '<i>—</i>', em = k.email ? esc(k.email) : '<i>No email on file</i>';
				html += '<a class="dd-tr" href="#cl/' + k.id + '" data-sid="' + k.id + '"><span class="dd-td nm"><span class="dd-av">' + esc(ddInitials(k.name)) + '</span><span class="dd-st"><span class="dd-l1"><b>' + esc(k.name) + '</b>' + ddPill(x.t, DD_TONE[x.t]) + mailPill(k.id) + '</span><span class="dd-l2">' + bz + '</span><span class="dd-l3">' + em + '</span><span class="dd-l4">' + x.pp.length + ' project' + (x.pp.length === 1 ? '' : 's') + ' · ' + (host ? 'Hosting' : 'No hosting') + (last ? ' · ' + ago(last) : '') + '</span></span>' + lu('chevron-right') + '</span>'
					+ '<span class="dd-td c-biz">' + bz + '</span><span class="dd-td c-em">' + em + '</span><span class="dd-td c-ty">' + ddPill(x.t, DD_TONE[x.t]) + '</span><span class="dd-td c-pr num">' + x.pp.length + '</span><span class="dd-td c-ho">' + (host ? 'Yes' : '<i>No</i>') + '</span><span class="dd-td c-la">' + (last ? ago(last) : '<i>—</i>') + '</span></a>';
			});
			html += '</div>';
		});
		if (!list.length) { html = '<div class="dd-emptyst">' + lu('users', 24) + '<b>No clients match</b><span>Try a different search or filter.</span></div>'; }
		var foot = list.length ? '<div class="dd-tfoot"><span>Showing ' + shown + ' of ' + list.length + '</span>' + (shown < list.length ? '<button type="button" class="dd-lnk" data-cmore>Load 25 more</button>' : '') + '</div>' : '';
		return { html: html + foot, counts: counts };
	}
	function ddClients() {
		var f = S.clientFilter || 'all', R = ddClientRows(), c = R.counts;
		var chip = function (k, l, n) { return '<button type="button" class="dd-chip' + (f === k ? ' on' : '') + '" data-cfilter="' + k + '">' + l + ' <em>' + n + '</em></button>'; };
		return '<div class="dd-tools"><label class="dd-input">' + lu('search') + '<input type="search" data-cq placeholder="Search clients" value="' + esc(S.cq || '') + '" autocomplete="off" data-lpignore="true" data-1p-ignore></label><button type="button" class="dd-btn secondary dd-filt" aria-label="Filter">' + lu('list-filter') + '<span>Filter</span></button></div>'
			+ '<div class="dd-chips">' + chip('all', 'All', c.all) + chip('projects', 'Projects', c.Project) + chip('hosting', 'Hosting', c.Hosting) + chip('past', 'Past', c['Past client']) + '<span class="dd-chipdiv"></span><a class="dd-chip" href="#leads">' + lu('bookmark', 14) + 'Leads <em>' + leadList().length + '</em></a><span class="dd-sp"></span>' + sortSel('clients') + '</div>'
			+ '<div class="dd-card dd-table cl"><div class="dd-tr head"><span class="dd-td nm">Client</span><span class="dd-td c-biz">Business</span><span class="dd-td c-em">Email</span><span class="dd-td c-ty">Type</span><span class="dd-td c-pr num">Projects</span><span class="dd-td c-ho">Hosting</span><span class="dd-td c-la">Last activity</span></div><div class="dd-tbody">' + R.html + '</div></div>';
	}
	// Colour mark on a project (click the dot: green, yellow, red or none).
	var FLAGS = [['green', 'Green'], ['yellow', 'Yellow'], ['red', 'Red'], ['', 'No colour']];
	// The colour menu floats above the page (fixed), so a card's edge never cuts it off; it opens upward near the bottom.
	function placeFlagMenu() {
		var m = app.querySelector('.dd-flagm'), btn = m && m.parentNode.querySelector('[data-flag]');
		if (!m || !btn) { return; }
		var r = btn.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
		var top = r.bottom + 6 + h > window.innerHeight - 8 ? r.top - h - 6 : r.bottom + 6;
		m.style.position = 'fixed'; m.style.top = Math.max(8, top) + 'px'; m.style.left = Math.min(Math.max(8, r.left - 6), window.innerWidth - w - 8) + 'px';
	}
	window.addEventListener('scroll', function () { if (S.flagOpen) { placeFlagMenu(); } }, true);
	// A link inside a row that is itself a link (website, Markup): open it in a new tab instead of the row.
	document.addEventListener('click', function (e) { var x = e.target.closest && e.target.closest('[data-ext]'); if (x) { e.preventDefault(); e.stopPropagation(); window.open(x.getAttribute('data-ext'), '_blank', 'noopener'); } }, true);
	function flagDot(c) {
		var open = S.flagOpen === c.id;
		return '<span class="dd-flagw"><button type="button" class="dd-flag f-' + (c.flag || 'none') + '" data-flag="' + c.id + '" aria-haspopup="menu" aria-expanded="' + open + '" title="Mark this project green, yellow or red"></button>'
			+ (open ? '<span class="dd-flagm" role="menu">' + FLAGS.map(function (f) { return '<button type="button" role="menuitem" class="' + ((c.flag || '') === f[0] ? 'on' : '') + '" data-flagset="' + c.id + ':' + f[0] + '"><i class="dd-flag f-' + (f[0] || 'none') + '"></i>' + f[1] + '</button>'; }).join('') + '</span>' : '') + '</span>';
	}
	// A divider line in the Active list: starts in the middle, drag it (or projects) to move projects above or below it.
	var DIVID = 2147480000;
	function withDiv(key, list) {
		if (!sortMine(key) || list.length < 2) { return list; }
		var ids = (S.order && S.order[key]) || [], pos = ids.indexOf(DIVID), at;
		if (pos < 0) { at = Math.ceil(list.length / 2); }
		else { at = list.filter(function (c) { var i = ids.indexOf(c.id); return i < 0 || i < pos; }).length; }
		return list.slice(0, at).concat([{ div: true, id: DIVID }], list.slice(at));
	}
	function divRow(cls) { return '<div class="dd-divrow ' + (cls || '') + '" data-sid="' + DIVID + '" title="Drag to move the line"><i></i><span>⋮⋮</span><i></i></div>'; }
	// List order: "My order" (drag rows to arrange, saved on the site) or a sort you pick. Remembered per list.
	var SORTS = {
		name: ['Name A–Z', function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); }],
		price: ['Price high–low', function (a, b) { return num(b.price) - num(a.price); }],
		owed: ['Owed high–low', function (a, b) { return num(b.balance) - num(a.balance); }],
		due: ['Due date', function (a, b) { return (a.deadline || '9') < (b.deadline || '9') ? -1 : (a.deadline || '9') > (b.deadline || '9') ? 1 : 0; }],
		newest: ['Newest first', function (a, b) { return (received(b) || '') < (received(a) || '') ? -1 : 1; }],
		updated: ['Recently updated', function (a, b) { return (b.updated || '') < (a.updated || '') ? -1 : 1; }],
		renewal: ['Renewal date', function (a, b) { return (a.renewal || '9') < (b.renewal || '9') ? -1 : 1; }],
		finished: ['Recently finished', function (a, b) { return byDone(a, b); }]
	};
	var SORT_OPTS = { owed: ['owed', 'due', 'name'], active: ['due', 'price', 'owed', 'name', 'updated'], leads: ['newest', 'price', 'name'], onboarding: ['newest', 'name'], paused: ['updated', 'price', 'owed', 'name'], complete: ['finished', 'price', 'name'], hosting: ['renewal', 'name'], clients: ['name'] };
	function sortMode(key) { var m = {}; try { m = JSON.parse(ddGet('dreamdesk-sort', '{}')) || {}; } catch (e) { m = {}; } return m[key] || 'mine'; }
	function sortMine(key) { return sortMode(key) === 'mine' && !(S.psort || {})[key]; }
	function sortAttr(key) { return sortMine(key) ? ' data-sort="' + key + '"' : ''; }
	function lsorted(key, list) { var m = sortMode(key); if ((S.psort || {})[key]) { return psort(key, list); } return m !== 'mine' && SORTS[m] ? list.slice().sort(SORTS[m][1]) : inOrder(key, list); }
	function sortSel(key) {
		var m = sortMode(key);
		return '<label class="dd-sort" title="Order">' + lu('arrow-up-down', 14) + '<select data-lsort="' + key + '" aria-label="Order"><option value="mine"' + (m === 'mine' ? ' selected' : '') + '>My order (drag)</option>'
			+ (SORT_OPTS[key] || []).map(function (k) { return '<option value="' + k + '"' + (m === k ? ' selected' : '') + '>' + SORTS[k][0] + '</option>'; }).join('') + '</select></label>';
	}
	function setSort(key, v) { var m = {}; try { m = JSON.parse(ddGet('dreamdesk-sort', '{}')) || {}; } catch (e) { m = {}; } m[key] = v; ddSet('dreamdesk-sort', JSON.stringify(m)); if (S.psort) { delete S.psort[key]; } }

	/* ================= Calendar (design 3a): Month / Week / Day, Today + Coming up ================= */
	var CAL_MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	var CAL_MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
	function calIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
	function calD(ds) { return new Date(ds + 'T12:00:00'); }
	function calAdd(ds, n) { var d = calD(ds); d.setDate(d.getDate() + n); return calIso(d); }
	function calMon(ds) { var d = calD(ds); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return calIso(d); }
	function calView() { var v = S.calView || ddGet('dreamdesk-cal-view', 'month'); if (v === 'list' && window.innerWidth >= 768) { v = 'month'; } return ['month', 'week', 'day', 'list'].indexOf(v) > -1 ? v : 'month'; }
	function calSrc() { var a = null; try { a = JSON.parse(ddGet('dreamdesk-cal-sources', 'null')); } catch (e) { a = null; } a = Array.isArray(a) ? a : ['td', 'ev', 'bill']; return { td: a.indexOf('td') > -1, ev: a.indexOf('ev') > -1, bill: a.indexOf('bill') > -1 }; }
	function calShort(tm) { var q = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(String(tm || '').trim()); return q ? (+q[1]) + (q[2] === '00' ? '' : ':' + q[2]) + q[3].toLowerCase() : String(tm || ''); }
	function calMin(tm) { if (!tm) { return -1; } var q = /^(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(tm)); return q ? (+q[1] % 12 + (/p/i.test(q[3] || '') ? 12 : 0)) * 60 + +q[2] : -1; }
	function calNowMin() { var p = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit' }).split(':'); return (+p[0] % 24) * 60 + +p[1]; }
	// Everything on one day: personal to-dos + Google Calendar events, work to-dos you dated yourself, and bills.
	function calItems(D, ds, all) {
		var F = calSrc();
		var dd = calD(ds), dim = new Date(dd.getFullYear(), dd.getMonth() + 1, 0).getDate();
		var list = D.todos.filter(function (x) { return x.due === ds; }).map(function (x) {
			var fl = isFlight(x.text);
			return { kind: x.gevent ? 'ev' : 'td', tint: fl ? 'rose' : x.gevent ? 'ev' : 'td', text: ptx(x.text), time: x.time, done: !!x.done, id: x.id, src: x.gevent ? 'Google Calendar' : (x.source === 'Google Tasks' ? 'Google Tasks' : 'Personal to-do') };
		});
		S.tasks.filter(function (x) { return x.due === ds && x.due_set; }).forEach(function (x) { var c = x.contact ? contact(x.contact) : null; list.push({ kind: 'td', tint: 'td', w: 1, text: x.text, time: x.time || '', done: !!x.done, id: x.id, src: 'Work to-do' + (c ? ' · ' + c.name : '') }); });
		D.bills.filter(function (b) {
			if (b.freq === 'weekly') { return ((dd.getDay() + 6) % 7) + 1 === b.day; }
			if (b.freq === 'yearly' && b.month !== dd.getMonth() + 1) { return false; }
			return Math.min(b.day, dim) === dd.getDate();
		}).forEach(function (b) { var key = b.freq === 'yearly' ? ds.slice(0, 4) : b.freq === 'weekly' ? ds : ds.slice(0, 7); list.push({ kind: 'bill', tint: 'bill', text: b.name + ' · ' + money(b.amount), done: !!(b.paid && b.paid[key]), src: 'Bills' }); });
		if (!all) { list = list.filter(function (x) { return F[x.kind]; }); }
		return list.sort(function (a, b) { return a.done - b.done || calMin(a.time) - calMin(b.time); });
	}
	function calOpen(x) { return x.w ? ' data-task="' + x.id + '"' : x.id ? ' data-ptask="' + x.id + '"' : ' data-gobills'; }
	function calDrag(x) { return x.kind === 'td' && !x.done ? ' draggable="true" data-caldrag="' + (x.w ? 'w' : 'p') + ':' + x.id + '"' : ''; }
	function calBlock(x) { return '<button type="button" class="dd-ev ' + x.tint + (x.done ? ' done' : '') + '"' + calOpen(x) + calDrag(x) + ' title="' + esc((x.time ? calShort(x.time) + ' ' : '') + x.text) + '">' + (x.time ? '<em>' + esc(calShort(x.time)) + '</em>' : '') + esc(x.text) + '</button>'; }
	function calPage(D) {
		var T = DWDC.today, view = calView(), F = calSrc(), sel = S.pSel || T, phone = window.innerWidth < 768;
		var cm = S.pCal || T.slice(0, 7), cy = +cm.slice(0, 4), cmo = +cm.slice(5, 7);
		// counts for the visible month
		var cnt = { td: 0, ev: 0, bill: 0 }, dimM = new Date(cy, cmo, 0).getDate();
		for (var dc = 1; dc <= dimM; dc++) { calItems(D, cm + '-' + ('0' + dc).slice(-2), true).forEach(function (x) { cnt[x.kind]++; }); }
		var tog = function (k, label) { return '<button type="button" class="dd-srct ' + k + (F[k] ? '' : ' off') + '" data-calsrc="' + k + '" aria-pressed="' + F[k] + '"><i></i>' + label + '<em>' + cnt[k] + '</em></button>'; };
		var sd = calD(sel), period;
		if (view === 'month' || view === 'list') { period = CAL_MF[cmo - 1] + ' ' + cy; }
		else if (view === 'day') { period = sd.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
		else { var ws = phone ? sel : calMon(sel), we = calAdd(ws, phone ? 2 : 6), a = calD(ws), b = calD(we); period = CAL_MN[a.getMonth()] + ' ' + a.getDate() + ' – ' + (a.getMonth() === b.getMonth() ? '' : CAL_MN[b.getMonth()] + ' ') + b.getDate() + ', ' + b.getFullYear(); }
		var vbtn = function (v, l) { return '<button type="button" class="' + (view === v ? 'on' : '') + '" data-calview="' + v + '" aria-pressed="' + (view === v) + '">' + l + '</button>'; };
		var head = '<div class="dd-calt"><h1>Calendar</h1><div class="dd-srcs">' + tog('td', 'To-dos') + tog('ev', 'Google Calendar') + tog('bill', 'Bills') + '</div></div>'
			+ '<div class="dd-calbar"><div class="dd-navg"><button type="button" data-calnav="-1" aria-label="Previous">' + lu('chevron-right', 16).replace('<svg', '<svg style="transform:rotate(180deg)"') + '</button><button type="button" class="t" data-pcaltoday>Today</button><button type="button" data-calnav="1" aria-label="Next">' + lu('chevron-right', 16) + '</button></div>'
			+ '<h2>' + period + '</h2><span class="dd-sp"></span><div class="dd-seg">' + (phone ? vbtn('list', 'All') : '') + vbtn('month', 'Month') + vbtn('week', phone ? '3 days' : 'Week') + vbtn('day', 'Day') + '</div></div>';
		var main = '';
		if (view === 'list') { // phones: every scheduled thing this month, day by day, with times
			var dimL = new Date(cy, cmo, 0).getDate(), out = '', pastOut = '', pastDays = 0, pastItems = 0;
			for (var li = 1; li <= dimL; li++) {
				var lds = cm + '-' + ('0' + li).slice(-2), lit = calItems(D, lds), ld = calD(lds);
				if (!lit.length) { continue; }
				var lshut = false, lpast = lds < T;
				if (lpast) { pastDays++; pastItems += lit.length; }
				var lhtml = '<section class="dd-lday' + (lds === T ? ' today' : '') + (lpast ? ' past' : '') + '"><header><span class="dd-stile"><small>' + ld.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase() + '</small><b>' + li + '</b></span><span class="t">' + (lds === T ? 'Today' : lds === calAdd(T, 1) ? 'Tomorrow' : ld.toLocaleDateString('en-US', { weekday: 'long' })) + '<small>' + ld.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + '</small></span><em>' + lit.length + '</em></header>'
					+ (lshut ? '' : lit.map(function (x) { return '<div class="dd-litem ' + x.tint + (x.done ? ' done' : '') + '"' + calOpen(x) + ' role="button" tabindex="0"><span class="tm">' + esc(x.time ? calShort(x.time) : 'All day') + '</span><i class="bar"></i><span class="tx"><b>' + esc(x.text) + '</b><small>' + esc(x.src) + '</small></span></div>'; }).join('')) + '</section>';
				if (lpast) { pastOut += lhtml; } else { out += lhtml; }
			}
			// Earlier days this month: one group, collapsed until opened.
			if (pastDays) { var pOpen2 = !!S.lPastOpen; out = '<section class="dd-lday dd-lpast' + (pOpen2 ? '' : ' shut') + '"><header data-lpast role="button" tabindex="0" aria-expanded="' + pOpen2 + '"><span class="dd-stile">' + lu('history', 18) + '</span><span class="t">Earlier this month<small>' + pastDays + ' day' + (pastDays === 1 ? '' : 's') + ' · ' + pastItems + ' item' + (pastItems === 1 ? '' : 's') + '</small></span><em>' + lu('chevron-down', 16) + '</em></header></section>' + (pOpen2 ? '<div class="dd-lpastl">' + pastOut + '</div>' : '') + out; }
			main = '<div class="dd-list">' + (out || '<div class="dd-card"><p class="dd-empty-l">Nothing scheduled in ' + CAL_MF[cmo - 1] + '.</p></div>') + '</div>';
		} else if (view === 'month') {
			var first = new Date(cy, cmo - 1, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
			var cells = '';
			for (var ci = 0; ci < 42; ci++) {
				var cd = new Date(start); cd.setDate(start.getDate() + ci);
				var ds = calIso(cd), inM = cd.getMonth() === cmo - 1, its = inM ? calItems(D, ds) : [];
				cells += '<div class="dd-mc' + (inM ? '' : ' out') + (ds === T ? ' today' : '') + (ds === sel ? ' sel' : '') + '" data-psel="' + ds + '" data-caldrop="' + ds + '">'
					+ '<div class="dd-mn"><button type="button" data-calday="' + ds + '" aria-label="Open ' + ds + '">' + cd.getDate() + '</button>' + (ds === T ? '<span>Today</span>' : '') + '</div>'
					+ its.slice(0, 5).map(calBlock).join('')
					+ (its.length > 5 ? '<button type="button" class="dd-more" data-calmore="' + ds + '">+' + (its.length - 5) + ' more</button>' : '')
					+ (its.length ? '<span class="dd-mdots">' + its.slice(0, 3).map(function (x) { return '<i class="' + x.tint + (x.done ? ' done' : '') + '"></i>'; }).join('') + '</span>' : '')
					+ (S.calMore === ds ? '<div class="dd-pop" role="dialog"><header><b>' + cd.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + '</b><button type="button" class="dd-ibtn sm" data-calmore="">' + lu('x', 14) + '</button></header>' + its.map(calBlock).join('') + '</div>' : '')
					+ '</div>';
			}
			main = '<section class="dd-card dd-month"><div class="dd-wkh">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="dd-mg">' + cells + '</div></section>';
		} else {
			var days = [];
			if (view === 'day') { days = [sel]; } else { var w0 = phone ? sel : calMon(sel); for (var wi = 0; wi < (phone ? 3 : 7); wi++) { days.push(calAdd(w0, wi)); } }
			var nowM = calNowMin(), HR = phone ? 48 : 60;
			var hdr = '<div class="dd-wh"><span class="dd-gut"></span>' + days.map(function (ds) { var d = calD(ds); return '<button type="button" class="dd-whd' + (ds === T ? ' today' : '') + '" data-calday="' + ds + '"><small>' + d.toLocaleDateString('en-US', { weekday: 'short' }) + '</small><b>' + d.getDate() + '</b></button>'; }).join('') + '</div>';
			var allday = '<div class="dd-wad"><span class="dd-gut">all-day</span>' + days.map(function (ds) { return '<div class="dd-wadc" data-caldrop="' + ds + '">' + calItems(D, ds).filter(function (x) { return calMin(x.time) < 0; }).map(calBlock).join('') + '</div>'; }).join('') + '</div>';
			var hours = '';
			for (var h = 0; h < 24; h++) { hours += '<div class="dd-hr" style="top:' + h * HR + 'px"><span>' + (h === 0 ? '' : (h % 12 || 12) + (h < 12 ? 'am' : 'pm')) + '</span></div>'; }
			var cols = days.map(function (ds) {
				var timed = calItems(D, ds).filter(function (x) { return calMin(x.time) >= 0; }).map(function (x) { return { x: x, s: calMin(x.time), e: calMin(x.time) + 60 }; });
				// overlapping events share the column width
				var clusters = [], cur = null;
				timed.sort(function (a, b) { return a.s - b.s; }).forEach(function (ev) {
					if (!cur || ev.s >= cur.end) { cur = { end: ev.e, lanes: [] }; clusters.push(cur); }
					var li = 0; while (cur.lanes[li] !== undefined && cur.lanes[li] > ev.s) { li++; }
					cur.lanes[li] = ev.e; ev.lane = li; ev.cl = cur; cur.end = Math.max(cur.end, ev.e);
				});
				var blocks = timed.map(function (ev) {
					var n = ev.cl.lanes.length, x = ev.x;
					return '<button type="button" class="dd-wev ' + x.tint + (x.done ? ' done' : '') + '"' + calOpen(x) + calDrag(x) + ' style="top:' + (ev.s / 60 * HR) + 'px;height:' + Math.max(22, HR - 2) + 'px;left:calc(' + (ev.lane / n * 100) + '% + 2px);width:calc(' + (100 / n) + '% - 4px)"><em>' + esc(calShort(x.time)) + '</em><b>' + esc(x.text) + '</b></button>';
				}).join('');
				return '<div class="dd-wc' + (ds === T ? ' today' : '') + '" data-caldrop="' + ds + '">' + blocks + (ds === T ? '<i class="dd-now" style="top:' + (nowM / 60 * HR) + 'px"></i>' : '') + '</div>';
			}).join('');
			main = '<section class="dd-card dd-week' + (view === 'day' ? ' one' : '') + '" style="--hr:' + HR + 'px;--cols:' + days.length + '">' + hdr + allday + '<div class="dd-wbody" data-calscroll><div class="dd-wgrid" style="height:' + 24 * HR + 'px"><div class="dd-gut">' + hours + '</div><div class="dd-wcols">' + cols + '</div></div></div></section>';
		}
		// Today (selected day) card
		var sit = calItems(D, sel, true).filter(function (x) { return F[x.kind]; }), kindL = { td: 'To-do', ev: 'Event', bill: 'Bill' };
		var side = '<section class="dd-card dd-today"><header><div class="dd-dtile lg"><small>' + CAL_MN[sd.getMonth()].toUpperCase() + '</small><b>' + sd.getDate() + '</b></div><div class="dd-ch-t"><span class="ac">' + (sel === T ? 'Today · ' : '') + sd.toLocaleDateString('en-US', { weekday: 'long' }) + '</span><h2>' + CAL_MF[sd.getMonth()] + ' ' + sd.getDate() + '</h2></div><span class="dd-pill neutral">' + sit.length + ' item' + (sit.length === 1 ? '' : 's') + '</span></header>'
			+ (sit.length ? sit.map(function (x) {
				return '<div class="dd-ti ' + x.tint + (x.done ? ' done' : '') + '"><i class="bar"></i><div class="dd-ti-b"' + calOpen(x) + ' role="button" tabindex="0"><p><b>' + esc(x.time ? calShort(x.time) : 'All day') + '</b><span>' + kindL[x.kind] + '</span></p><h4>' + esc(x.text) + '</h4><small>' + esc(x.src) + '</small></div>'
					+ (x.kind === 'td' ? '<button type="button" class="dd-chk' + (x.done ? ' on' : '') + '" ' + (x.w ? 'data-toggle' : 'data-ptoggle') + '="' + x.id + '" aria-label="' + (x.done ? 'Mark not done' : 'Mark done') + '">' + (x.done ? lu('check', 12) : '') + '</button>' : '') + '</div>';
			}).join('') : '<div class="dd-emptyst sm">' + lu('calendar', 20) + '<b>Nothing scheduled' + (sel === T ? ' today' : '') + '</b><span>Add a to-do below.</span></div>')
			+ '<form class="dd-qadd" data-pform="pdayadd"><input type="hidden" name="due" value="' + sel + '"><input name="text" placeholder="Add a to-do for ' + CAL_MN[sd.getMonth()] + ' ' + sd.getDate() + '…" autocomplete="off" required><button class="dd-btn primary">Add</button></form></section>';
		var up = [];
		for (var ui = 1; ui <= 7; ui++) { var us = calAdd(T, ui); calItems(D, us).filter(function (x) { return !x.done; }).forEach(function (x) { up.push({ ds: us, x: x }); }); }
		var soon = '<section class="dd-card dd-soon"><header><h2>Coming up</h2><span>Next 7 days</span></header>' + (up.length ? up.slice(0, 8).map(function (u) {
			var x = u.x, d = calD(u.ds);
			return '<div class="dd-soon-r"' + calOpen(x) + ' role="button" tabindex="0"><div class="dd-stile"><small>' + d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase() + '</small><b>' + d.getDate() + '</b></div><i class="dot ' + x.tint + '"></i><div class="dd-act-n"><b>' + esc(x.text) + '</b><small>' + esc(x.time ? calShort(x.time) : 'All day') + ' · ' + esc(x.kind === 'ev' ? 'Google Calendar' : kindL[x.kind]) + '</small></div></div>';
		}).join('') + (up.length > 8 ? '<footer><button type="button" class="dd-lnk" data-calview="week" data-calgo="' + T + '">View all ' + up.length + '</button></footer>' : '') : '<p class="dd-empty-l">Nothing in the next week.</p>') + '</section>';
		return head + '<div class="dd-calgrid full"><div class="dd-calmain">' + main + '</div></div>'; // to-do panel removed: the calendar gets the full width
	}
	// Calendar: scroll the hour grid to 6am, drag a to-do to another day, keyboard M/W/D, arrows, T.
	function calListScroll() { var td = app.querySelector('.dd-lday.today') || app.querySelector('.dd-lday:not(.past)'); if (td && !S.calListDone) { S.calListDone = 1; setTimeout(function () { td.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }, 30); } }
	function calScroll() { if (app.querySelector('.dd-list')) { calListScroll(); } else { S.calListDone = 0; } var b = app.querySelector('[data-calscroll]'); if (b && !b.dataset.done) { b.dataset.done = 1; b.scrollTop = 6 * (window.innerWidth < 768 ? 48 : 60) - 8; } }
	function calShift(n) {
		var v = calView(), sel = S.pSel || DWDC.today;
		if (v === 'month' || v === 'list') { var cm = S.pCal || DWDC.today.slice(0, 7), d = new Date(+cm.slice(0, 4), +cm.slice(5, 7) - 1 + n, 1); S.pCal = calIso(d).slice(0, 7); if ((S.pSel || '').slice(0, 7) !== S.pCal) { S.pSel = S.pCal === DWDC.today.slice(0, 7) ? DWDC.today : S.pCal + '-01'; } }
		else { S.pSel = calAdd(sel, n * (v === 'day' ? 1 : window.innerWidth < 768 ? 3 : 7)); S.pCal = S.pSel.slice(0, 7); }
		S.calMore = ''; S.calListDone = 0; render();
	}
	// Reset an overdue to-do: new due date 4 days from today. key: "w:<task id>" (work) or "p:<id>" (personal).
	var RESET_DAYS = 4;
	function resetDate() { var d = new Date(DWDC.today + 'T12:00:00'); d.setDate(d.getDate() + RESET_DAYS); return d.toISOString().slice(0, 10); }
	// Overdue to-dos: Reset (push the due date) plus an X that deletes it for good (Google Tasks too), with Undo.
	// Schedule row subtitle: a leading "Overdue" shows in red.
	// Overdue label: with a to-do key it's a button. Clicking it takes the item out of overdue (clears its due date).
	function lateSub(s, key) { s = String(s || ''); return s.indexOf('Overdue') === 0 ? (key ? noDueBtn(key, 'Overdue') : '<em class="dd-latew">Overdue</em>') + esc(s.slice(7)) : esc(s); }
	function noDueBtn(key, label) { return '<button type="button" class="dd-latew dd-nodue" data-tnodue="' + esc(key) + '" title="Click to take it out of overdue (removes the due date)">' + esc(label) + '</button>'; }
	function clearDue(key) {
		var w = key.slice(0, 1) === 'w', id = key.slice(2);
		S.rMenu = null;
		if (w) {
			var t = S.tasks.find(function (x) { return String(x.id) === id; }); if (!t) { return; }
			t.due = ''; t.due_set = false; render();
			api('/task/' + t.id, 'POST', { due: '' }).then(function () { toast('No longer overdue · due date removed'); }).catch(fail);
			return;
		}
		var P = pData(), it = P && P.todos.find(function (x) { return String(x.id) === id; }); if (!it) { return; }
		it.due = ''; render(); pSave('todos', it, 'No longer overdue · due date removed');
	}
	function resetBtn(key, size) {
		var w = key.slice(0, 1) === 'w', id = key.slice(2);
		var dIn = function (n) { var d = new Date(DWDC.today + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
		var menu = S.rMenu === key ? '<div class="dd-rmenu" role="menu">' + [[1, 'Tomorrow'], [2, 'In 2 days'], [3, 'In 3 days']].map(function (o) { return '<button type="button" role="menuitem" data-tresetd="' + esc(key) + '|' + dIn(o[0]) + '"><span>' + o[1] + '</span><small>' + esc(fmt(dIn(o[0]))) + '</small></button>'; }).join('')
			+ '<label class="dd-rpick"><span>Pick a day</span><input type="date" min="' + dIn(1) + '" data-tresetpick="' + esc(key) + '"></label></div>' : '';
		return '<span class="dd-tresetw' + (menu ? ' open' : '') + '"><button type="button" class="dd-btn secondary ' + (size || '') + ' dd-tsnooze" data-tresetd="' + esc(key) + '|' + dIn(1) + '" title="Snooze: show it again tomorrow (' + esc(fmt(dIn(1))) + ')">' + lu('snooze', 14) + 'Snooze</button><button type="button" class="dd-btn secondary ' + (size || '') + ' dd-treset" data-treset="' + esc(key) + '" aria-expanded="' + !!menu + '" title="Pick a new day for this reminder">' + lu('repeat', 13) + 'Reset' + lu('chevron-down', 13) + '</button>' + menu
			+ '<button type="button" class="dd-btn secondary ' + (size || '') + ' dd-tkill" ' + (w ? 'data-del-task="' + esc(id) + '"' : 'data-pdel="todos:' + esc(id) + '"') + ' title="Delete this reminder for good" aria-label="Delete this reminder for good">' + lu('x', 14) + '</button></span>';
	}
	function resetDue(key, day) {
		var w = key.slice(0, 1) === 'w', id = key.slice(2), ds = day || resetDate();
		S.rMenu = null;
		if (w) {
			var t = S.tasks.find(function (x) { return String(x.id) === id; }); if (!t) { return; }
			t.due = ds; t.due_set = true; render();
			api('/task/' + t.id, 'POST', { due: ds }).then(function () { toast((ds === resetDate() ? 'Reset' : 'Moved') + ' · now due ' + fmt(ds)); }).catch(fail);
			return;
		}
		var P = pData(), it = P && P.todos.find(function (x) { return String(x.id) === id; }); if (!it) { return; }
		it.due = ds; render(); pSave('todos', it, 'Moved · now due ' + fmt(ds));
	}
	function calSetView(v, ds) { S.calView = v; ddSet('dreamdesk-cal-view', v); if (ds) { S.pSel = ds; S.pCal = ds.slice(0, 7); } S.calMore = ''; render(); }
	function calMove(key, ds) {
		var p = key.split(':'), id = +p[1];
		if (p[0] === 'w') { var t = S.tasks.find(function (x) { return x.id === id; }); if (!t || t.due === ds) { return; } t.due = ds; t.due_set = true; render(); api('/task/' + id, 'POST', { due: ds }).then(function () { toast('Moved to ' + fmt(ds)); }).catch(fail); return; }
		var P = pData(), it = P && P.todos.find(function (x) { return x.id === id; });
		if (!it || it.due === ds) { return; }
		it.due = ds; render(); pSave('todos', it, 'Moved to ' + fmt(ds));
	}
	(function () {
		var dragKey = '';
		app.addEventListener('dragstart', function (e) { var el = e.target.closest && e.target.closest('[data-caldrag]'); if (!el) { return; } dragKey = el.getAttribute('data-caldrag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragKey); } catch (er) {} });
		app.addEventListener('dragover', function (e) { var ab = !dragKey && e.target.closest && e.target.closest('[data-adrop]'); if (!ab || !e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) { return; } e.preventDefault(); ab.classList.add('dd-adrag'); });
		app.addEventListener('dragleave', function (e) { var ab = e.target.closest && e.target.closest('[data-adrop]'); if (ab && !ab.contains(e.relatedTarget)) { ab.classList.remove('dd-adrag'); } });
		app.addEventListener('drop', function (e) { var ab = !dragKey && e.target.closest && e.target.closest('[data-adrop]'); if (!ab || !e.dataTransfer || !e.dataTransfer.files.length) { return; } e.preventDefault(); ab.classList.remove('dd-adrag'); uploadAssets(+ab.getAttribute('data-adrop'), e.dataTransfer.files); });
		app.addEventListener('dragover', function (e) { if (!dragKey) { return; } var c = e.target.closest && e.target.closest('[data-caldrop]'); if (!c) { return; } e.preventDefault(); app.querySelectorAll('.dd-drop').forEach(function (x) { if (x !== c) { x.classList.remove('dd-drop'); } }); c.classList.add('dd-drop'); });
		app.addEventListener('drop', function (e) { var c = e.target.closest && e.target.closest('[data-caldrop]'); if (!dragKey || !c) { return; } e.preventDefault(); var k = dragKey; dragKey = ''; calMove(k, c.getAttribute('data-caldrop')); });
		app.addEventListener('dragend', function () { dragKey = ''; app.querySelectorAll('.dd-drop').forEach(function (x) { x.classList.remove('dd-drop'); }); });
		document.addEventListener('keydown', function (e) {
			var r = route(); if (r.view !== 'personal' || r.arg !== 'calendar' || e.metaKey || e.ctrlKey || e.altKey || S.modal) { return; }
			if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) { return; }
			var k = e.key.toLowerCase();
			if (k === 'm' || k === 'w' || k === 'd' || k === 'l') { e.preventDefault(); calSetView({ m: 'month', w: 'week', d: 'day', l: 'list' }[k]); }
			else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); calShift(k === 'arrowleft' ? -1 : 1); }
			else if (k === 't') { e.preventDefault(); S.pCal = DWDC.today.slice(0, 7); S.pSel = DWDC.today; render(); }
			else if (k === 'escape' && S.calMore) { S.calMore = ''; render(); }
		});
	})();

	/* ================= To-dos (design 4a): Work and Personal lane cards ================= */
	function tdView() { var v = {}; try { v = JSON.parse(ddGet('dreamdesk-todos-view', '{}')) || {}; } catch (e) { v = {}; } return { seg: ['open', 'done', 'all'].indexOf(v.seg) > -1 ? v.seg : 'open', q: S.tq != null ? S.tq : (v.q || '') }; }
	function tdSave(seg, q) { ddSet('dreamdesk-todos-view', JSON.stringify({ seg: seg, q: q })); }
	function tdExp() { if (!S.tgLoaded) { S.tgLoaded = 1; S.tgOpen = S.tgOpen || {}; try { (JSON.parse(ddGet('dreamdesk-todos-expanded', '[]')) || []).forEach(function (id) { S.tgOpen[id] = true; }); } catch (e) {} } return S.tgOpen || {}; }
	function tdDue(t) {
		var T = DWDC.today;
		if (t.done) { var d = String(t.done_at || t.due || '').slice(0, 10); return d ? '<span class="dd-due done">' + fmt(d) + '</span>' : ''; }
		if (!t.due) { return ''; }
		if (t.due < T) { return '<span class="dd-due late">' + Math.round((Date.parse(T) - Date.parse(t.due)) / 864e5) + 'd overdue</span>'; }
		if (t.due === T) { return '<span class="dd-due today">Today</span>'; }
		return '<span class="dd-due">' + fmt(t.due) + '</span>';
	}
	var TD_CHECK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
	function tdWorkRow(t) {
		var c = t.contact ? contact(t.contact) : null, k = c ? clientOf(c) : null, pn = k ? k.name : (c ? c.person : '');
		var chip = c ? '<a class="dd-tchip" href="#client/' + c.id + '">' + lu('clipboard-list', 12) + '<b>' + esc(c.name) + '</b>' + (pn && pn !== c.name ? '<span>· ' + esc(pn) + '</span>' : '') + '</a>' : '';
		var dates = [t.due ? 'Due ' + fmt(t.due) + (t.time ? ' at ' + t.time : '') : '', 'Added by Michael'].filter(Boolean).join(' · ');
		return '<div class="dd-trow' + (t.done ? ' done' : '') + '" data-task="' + t.id + '"><button type="button" class="dd-tchk' + (t.done ? ' on' : '') + '" data-toggle="' + t.id + '" aria-label="' + (t.done ? 'Mark not done' : 'Mark done') + '">' + TD_CHECK + '</button>'
			+ '<div class="dd-ttx"><b title="' + esc(t.text) + '">' + esc(t.text) + '</b><div class="dd-tmeta">' + chip + '<span>' + esc(dates) + '</span></div></div>'
			+ '<div class="dd-trc">' + (!t.done && t.due && t.due < DWDC.today ? resetBtn('w:' + t.id, 'sm') : '') + tdDue(t) + '<span class="dd-tacts"><button type="button" class="dd-ibtn sm" data-del-task="' + t.id + '" aria-label="Delete to-do" title="Delete">' + lu('x', 14) + '</button></span></div></div>';
	}
	function tdPersRow(t) {
		var src = t.source === 'Google Tasks' ? '<span class="dd-tchip">Google Tasks</span>' : t.source === 'Meeting' ? '<span class="dd-tchip">Meeting</span>' : '';
		var dates = t.due ? fmt(t.due) + (t.time ? ' · ' + t.time : '') : (t.note ? 'Has notes' : '');
		return '<div class="dd-trow' + (t.done ? ' done' : '') + '" data-ptask="' + t.id + '"><button type="button" class="dd-tchk' + (t.done ? ' on' : '') + '" data-ptoggle="' + t.id + '" aria-label="' + (t.done ? 'Mark not done' : 'Mark done') + '">' + TD_CHECK + '</button>'
			+ '<div class="dd-ttx"><b title="' + esc(ptx(t.text)) + '">' + esc(ptx(t.text)) + '</b>' + (src || dates ? '<div class="dd-tmeta">' + src + (dates ? '<span>' + esc(dates) + '</span>' : '') + '</div>' : '') + '</div>'
			+ '<div class="dd-trc">' + (t.link && !t.done ? '<a class="dd-btn primary sm dd-join" href="' + esc(t.link) + '" target="_blank" rel="noopener">Join</a>' : '') + (!t.done && !t.gevent && t.source !== 'Meeting' && t.due && t.due < DWDC.today ? resetBtn('p:' + t.id, 'sm') : '') + tdDue(t) + '<span class="dd-tacts"><button type="button" class="dd-ibtn sm" data-pdel="todos:' + t.id + '" aria-label="Delete to-do" title="Delete">' + lu('x', 14) + '</button></span></div></div>';
	}
	function tdGroupRow(it) {
		var c = contact(it.id), open = !!tdExp()[it.id], first = it.tasks[0], late = it.tasks.filter(function (t) { return t.due && t.due < DWDC.today; }).length;
		return '<div class="dd-tgrp' + (open ? ' open' : '') + '"><div class="dd-trow g" data-tgrp="' + it.id + '" role="button" tabindex="0" aria-expanded="' + open + '"><span class="dd-tbadge">' + it.tasks.length + '</span>'
			+ '<div class="dd-ttx"><b>' + esc(c ? c.name : 'Project') + '</b><div class="dd-tmeta"><span class="ell">' + esc(it.tasks.length + ' to-dos' + (late ? ' · ' + late + ' overdue' : '') + ' · next: ' + first.text) + '</span></div></div>'
			+ '<div class="dd-trc">' + tdDue(first) + '<span class="dd-tchev">' + lu('chevron-down', 16) + '</span></div></div>'
			+ (open ? '<div class="dd-tkids">' + it.tasks.map(tdWorkRow).join('') + (c ? '<a class="dd-tgo" href="#client/' + c.id + '">Open project ' + lu('chevron-right', 12) + '</a>' : '') + '</div>' : '') + '</div>';
	}
	function tdLane(kind, openList, doneList, V) {
		var T = DWDC.today, q = V.q.toLowerCase().trim();
		var hit = function (t) { if (!q) { return true; } var c = t.contact ? contact(t.contact) : null; return (String(t.text) + ' ' + (c ? c.name : '') + ' ' + (t.source || '')).toLowerCase().indexOf(q) > -1; };
		var openF = openList.filter(hit), doneF = doneList.filter(hit);
		var groups = [];
		if (V.seg !== 'done') {
			var b = kind === 'work' ? todoBuckets(openF) : [['Overdue', 'red', openF.filter(function (t) { return t.due && t.due < T; }).sort(byDue).map(function (t) { return { task: t }; })], ['Today', 'blue', openF.filter(function (t) { return t.due === T; }).map(function (t) { return { task: t }; })], ['Upcoming', 'navy', openF.filter(function (t) { return t.due > T; }).sort(byDue).map(function (t) { return { task: t }; })], ['No date', 'mut', openF.filter(function (t) { return !t.due; }).map(function (t) { return { task: t }; })]];
			groups = b.map(function (g) { return { key: g[0], items: g[2] }; });
		}
		if (V.seg !== 'open') { groups.push({ key: 'Done', items: doneF.map(function (t) { return { task: t }; }) }); }
		var dotc = { Overdue: 'late', Today: 'today', Upcoming: 'up', 'No date': 'nd', Done: 'ok' };
		var coll = {}; try { coll = JSON.parse(ddGet('dreamdesk-todos-collapsed', '{}')) || {}; } catch (e) { coll = {}; }
		var band = function (key, n, extra) { var ck = kind + ':' + key, shut = coll[ck] === undefined ? (key === 'Done' && n > 5) : !!coll[ck]; return { shut: shut, html: '<div class="dd-tgh band ' + dotc[key] + (shut ? ' shut' : '') + '" data-tdband="' + ck + '" role="button" tabindex="0" aria-expanded="' + !shut + '"><i></i>' + key + '<em>' + n + '</em><span class="dd-sp"></span>' + lu('chevron-down', 14) + '</div>' + (extra || '') }; };
		var late = openList.filter(function (t) { return t.due && t.due < T; }).length;
		S.tdDone = S.tdDone || {};
		var body = groups.map(function (g) {
			var n = g.items.reduce(function (a, it) { return a + (it.tasks ? it.tasks.length : 1); }, 0);
			if (!g.items.length) {
				if (g.key === 'Today' && !q && V.seg === 'open' && !groups[0].items.length) { return band('Today', 0).html + '<p class="dd-tnone">Nothing due today.</p>'; }
				return '';
			}
			var bd = band(g.key, n);
			return bd.html + (bd.shut ? '' : g.items.map(function (it) { return it.tasks ? tdGroupRow(it) : kind === 'work' ? tdWorkRow(it.task) : tdPersRow(it.task); }).join(''));
		}).join('');
		if (!openF.length && !doneF.length) {
			body = q ? '<div class="dd-emptyst sm"><b>No to-dos match “' + esc(V.q) + '”</b><button type="button" class="dd-lnk" data-tqclear>Clear search</button></div>'
				: '<div class="dd-emptyst">' + '<span class="dd-eicon">' + lu('circle-check', 20) + '</span><b>All clear</b><span>Add a to-do above.</span></div>';
		}
		var dateLbl = S.tdDate && S.tdDate[kind] ? fmt(S.tdDate[kind]) : '';
		var form = '<form class="dd-tadd' + (kind === 'work' ? ' dwdc-addbar' : '') + '"' + (kind === 'personal' ? ' data-pform="pdayadd"' : '') + ' data-lane="' + kind + '"><label class="dd-tin">' + lu('plus', 16) + '<input name="text" placeholder="Add a to-do… e.g. Call Shane next Thursday at 4" autocomplete="off" required data-lpignore="true" data-1p-ignore></label>'
			+ '<span class="dd-btn secondary dd-tdate' + (dateLbl ? ' set' : '') + '" role="button" tabindex="0" data-tdpick="' + kind + '">' + lu('calendar', 14) + '<span>' + (dateLbl || 'Date') + '</span>' + (dateLbl ? '<i data-tdclear="' + kind + '" role="button" aria-label="Clear date">' + lu('x', 12) + '</i>' : '') + '<input type="date" name="due" value="' + esc((S.tdDate && S.tdDate[kind]) || '') + '" data-tdset="' + kind + '" tabindex="-1" aria-label="Due date"></span>'
			+ '<button class="dd-btn primary">Add</button></form>';
		return '<div class="dd-lanecol ' + kind + '"><section class="dd-card dd-lane ' + kind + '"><header><span class="dd-lt">' + lu(kind === 'work' ? 'clipboard-list' : 'home', 16) + '</span><h2>' + (kind === 'work' ? 'Work' : 'Personal') + '</h2><span class="dd-lsum">' + openList.length + ' open' + (late ? ' · ' + late + ' overdue' : '') + (doneList.length ? ' · ' + doneList.length + ' done' : '') + '</span></header>'
			+ form + '</section><section class="dd-card dd-tcard"><div class="dd-lbody">' + body + '</div></section></div>';
	}
	function ddTodos() {
		var V = tdView(), P = pData(), T = DWDC.today, wk = fitAdd(T, 7), q = V.q.toLowerCase().trim();
		var routine = function (t) { return t.source === 'Fitness' || t.source === 'Mindfulness'; };
		var showR = !!S.tdRoutines, filt = ddGet('dreamdesk-todos-filter', 'all'), addLane = ddGet('dreamdesk-add-lane', 'work');
		var wOpen = openTasks(), wDone = doneTasks().slice(0, 60);
		var pAll = P ? P.todos.filter(function (t) { return !t.gevent; }) : [], pOpenAll = pAll.filter(function (t) { return !t.done; });
		var nR = pOpenAll.filter(routine).length, pOpen = pOpenAll.filter(function (t) { return showR || !routine(t); });
		var pDone = pAll.filter(function (t) { return t.done && (showR || !routine(t)); });
		var hit = function (x) { if (!q) { return true; } var c = x.k === 'w' && x.t.contact ? contact(x.t.contact) : null; return (String(x.t.text) + ' ' + (c ? c.name : '') + ' ' + (x.t.source || '')).toLowerCase().indexOf(q) > -1; };
		var lanes = function (x) { return filt === 'all' || (filt === 'work' ? x.k === 'w' : x.k === 'p'); };
		var open = wOpen.map(function (t) { return { k: 'w', t: t }; }).concat(pOpen.map(function (t) { return { k: 'p', t: t }; }));
		var openF = open.filter(lanes).filter(hit);
		var doneF = wDone.map(function (t) { return { k: 'w', t: t }; }).concat(pDone.map(function (t) { return { k: 'p', t: t }; })).filter(lanes).filter(hit)
			.sort(function (a, b) { return String(b.t.done_at || b.t.due || '') < String(a.t.done_at || a.t.due || '') ? -1 : 1; }).slice(0, 40);
		var tm = function (s) { var m = /(\d{1,2})(?::(\d{2}))?\s*([ap])/i.exec(s || ''); return m ? (+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +(m[2] || 0) : 9999; };
		var byDueT = function (a, b) { return (a.t.due || '9') < (b.t.due || '9') ? -1 : (a.t.due || '9') > (b.t.due || '9') ? 1 : tm(a.t.time) - tm(b.t.time); };
		var groups = [];
		if (V.seg !== 'done') {
			groups = [['Overdue', function (d) { return d && d < T; }], ['Today', function (d) { return d === T; }], ['This week', function (d) { return d > T && d <= wk; }], ['Later', function (d) { return d > wk; }], ['No date', function (d) { return !d; }]]
				.map(function (g) { return { key: g[0], items: openF.filter(function (x) { return g[1](x.t.due); }).sort(byDueT) }; });
		}
		if (V.seg !== 'open') { groups.push({ key: 'Done', items: doneF }); }
		var dotc = { Overdue: 'late', Today: 'today', 'This week': 'up', Later: 'up', 'No date': 'nd', Done: 'ok' };
		var coll = {}; try { coll = JSON.parse(ddGet('dreamdesk-todos-collapsed', '{}')) || {}; } catch (e) { coll = {}; }
		var band = function (key, n) { var ck = 'all:' + key, shut = coll[ck] === undefined ? ((key === 'Done' && n > 5) || key === 'Later') : !!coll[ck]; return { shut: shut, html: '<div class="dd-tgh band ' + dotc[key] + (shut ? ' shut' : '') + '" data-tdband="' + ck + '" role="button" tabindex="0" aria-expanded="' + !shut + '"><i></i>' + key + '<em>' + n + '</em><span class="dd-sp"></span>' + lu('chevron-down', 14) + '</div>' }; };
		var row = function (x) { return '<div class="dd-urow ' + x.k + '">' + (x.k === 'w' ? tdWorkRow(x.t) : tdPersRow(x.t)) + '</div>'; };
		var body = groups.map(function (g) {
			if (!g.items.length) { return g.key === 'Today' && !q && V.seg === 'open' && !groups[0].items.length ? band('Today', 0).html + '<p class="dd-tnone">Nothing due today.</p>' : ''; }
			var bd = band(g.key, g.items.length);
			return bd.html + (bd.shut ? '' : g.items.map(row).join(''));
		}).join('');
		if (!openF.length && !doneF.length) {
			body = q ? '<div class="dd-emptyst sm"><b>No to-dos match “' + esc(V.q) + '”</b><button type="button" class="dd-lnk" data-tqclear>Clear search</button></div>'
				: '<div class="dd-emptyst"><span class="dd-eicon">' + lu('circle-check', 20) + '</span><b>All clear</b><span>Add a to-do above.</span></div>';
		}
		var nW = wOpen.length, nP = pOpen.length, late = open.filter(function (x) { return x.t.due && x.t.due < T; }).length;
		var chip = function (v, l, n) { return '<button type="button" class="dd-tf ' + v + (filt === v ? ' on' : '') + '" data-tfilt="' + v + '"><i></i>' + l + '<em>' + n + '</em></button>'; };
		var dateLbl = S.tdDate && S.tdDate[addLane] ? fmt(S.tdDate[addLane]) : '';
		var form = '<form class="dd-tadd' + (addLane === 'work' ? ' dwdc-addbar' : '') + '"' + (addLane === 'personal' ? ' data-pform="pdayadd"' : '') + ' data-lane="' + addLane + '"><label class="dd-tin">' + lu('plus', 16) + '<input name="text" placeholder="Add a to-do… e.g. Call Shane next Thursday at 4" autocomplete="off" required data-lpignore="true" data-1p-ignore></label>'
			+ '<span class="dd-btn secondary dd-tdate' + (dateLbl ? ' set' : '') + '" role="button" tabindex="0" data-tdpick="' + addLane + '">' + lu('calendar', 14) + '<span>' + (dateLbl || 'Date') + '</span>' + (dateLbl ? '<i data-tdclear="' + addLane + '" role="button" aria-label="Clear date">' + lu('x', 12) + '</i>' : '') + '<input type="date" name="due" value="' + esc((S.tdDate && S.tdDate[addLane]) || '') + '" data-tdset="' + addLane + '" tabindex="-1" aria-label="Due date"></span>'
			+ '<button class="dd-btn primary">Add</button></form>';
		var seg = function (v, l) { return '<button type="button" class="' + (V.seg === v ? 'on' : '') + '" data-tdseg="' + v + '">' + l + '</button>'; };
		return '<div class="dd-tdt"><h1>To-dos<em>' + (nW + nP) + ' open' + (late ? ' · ' + late + ' overdue' : '') + '</em></h1>'
			+ '<div class="dd-seg">' + seg('open', 'Open') + seg('all', 'All') + seg('done', 'Done') + '</div>'
			+ '<label class="dd-input dd-tq">' + lu('search') + '<input type="search" data-tq placeholder="Search to-dos…" value="' + esc(V.q) + '" autocomplete="off" data-lpignore="true" data-1p-ignore></label><a class="dd-btn secondary dd-wopen" href="/todo-widget/" target="_blank" rel="noopener" title="A small to-do window you can install and keep open on your desktop">' + lu('external-link', 14) + 'To-do window</a></div>'
			+ '<div class="dd-uwrap"><section class="dd-card dd-uadd"><div class="dd-uaddh"><span>Add to</span><div class="dd-seg sm"><button type="button" class="' + (addLane === 'work' ? 'on' : '') + '" data-taddlane="work">Work</button><button type="button" class="' + (addLane === 'personal' ? 'on' : '') + '" data-taddlane="personal">Personal</button></div></div>' + form + '</section>'
			+ '<div class="dd-tfs">' + chip('all', 'All', nW + nP) + chip('work', 'Work', nW) + chip('personal', 'Personal', nP) + (nR ? '<button type="button" class="dd-tf rt' + (showR ? ' on' : '') + '" data-troutines title="' + (showR ? 'Hide' : 'Show') + ' workouts and meditation">' + lu(showR ? 'eye' : 'eye-off', 14) + 'Routines' + '<em>' + nR + '</em></button>' : '') + '</div>'
			+ '<section class="dd-card dd-tcard dd-ucard">' + (P ? '' : '<p class="dd-tnone">Loading personal to-dos…</p>') + '<div class="dd-lbody">' + body + '</div></section></div>';
	}

	function tdRerender() {
		var keep = {}; app.querySelectorAll('.dd-tadd').forEach(function (f) { keep[f.getAttribute('data-lane')] = f.querySelector('[name=text]').value; });
		render();
		app.querySelectorAll('.dd-tadd').forEach(function (f) { var v = keep[f.getAttribute('data-lane')]; if (v) { f.querySelector('[name=text]').value = v; } });
	}
	document.addEventListener('keydown', function (e) {
		if (route().view !== 'todos' || e.metaKey || e.ctrlKey || e.altKey || S.modal) { return; }
		if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) { if (e.key === 'Escape' && e.target.closest('.dd-tadd')) { e.target.value = ''; e.target.blur(); } return; }
		if (e.key === 'n' || e.key === 'N') { var lane = e.shiftKey ? 'personal' : 'work', inp = app.querySelector('.dd-tadd[data-lane="' + lane + '"] [name=text]'); if (inp) { e.preventDefault(); if (window.innerWidth < 768 && S.tlane !== lane) { S.tlane = lane; render(); inp = app.querySelector('.dd-tadd[data-lane="' + lane + '"] [name=text]'); } inp.focus(); } }
	});
	function byDueN(a, b) { return (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : 0; }

	/* ================= Active projects (design 6a): Working on now / Waiting ================= */
	// Same saved order as the Home card: projects before the divider id are "Working on now", after it "Waiting".
	// New projects land at the bottom of Waiting.
	function actSegs() {
		var list = by('active'), ids = (S.order && S.order.active) || [], pos = ids.indexOf(DIVID), byId = {};
		list.forEach(function (c) { byId[c.id] = c; });
		if (pos < 0) { var all = inOrder('active', list), half = Math.ceil(all.length / 2); return { now: all.slice(0, half), wait: all.slice(half) }; }
		var now = [], wait = [], seen = {};
		ids.forEach(function (id, i) { var c = byId[id]; if (!c || seen[id]) { return; } seen[id] = 1; (i < pos ? now : wait).push(c); });
		list.forEach(function (c) { if (!seen[c.id]) { wait.push(c); } });
		return { now: now, wait: wait };
	}
	function actSave(now, wait, msg, undo) {
		var ids = now.map(function (c) { return c.id; }).concat([DIVID], wait.map(function (c) { return c.id; }));
		S.order = S.order || {}; S.order.active = ids; render();
		api('/home-order', 'POST', { key: 'active', ids: ids }).then(function () { if (msg) { if (undo) { undoToast(msg, undo); } else { toast(msg); } } }).catch(fail);
	}
	function actMove(id, to) {
		var g = actSegs(), prev = (S.order.active || []).slice();
		var c = contact(id); if (!c) { return; }
		var now = g.now.filter(function (x) { return x.id !== id; }), wait = g.wait.filter(function (x) { return x.id !== id; });
		if (to === 'wait') { wait.unshift(c); } else { now.push(c); }
		actSave(now, wait, projTitle(c) + ' moved to ' + (to === 'wait' ? 'On hold' : 'Active'), function () { S.order.active = prev; render(); api('/home-order', 'POST', { key: 'active', ids: prev }).catch(fail); });
	}
	// The Active projects list used on Home and on the Active projects page: an Active / On hold toggle
	// (wait given) and one row per project with a pause or play button at the end. drag: rows can be dragged.
	function apTabsHtml(now, wait) {
		var tab = ddGet('dreamdesk-ap-tab', 'now') === 'wait' ? 'wait' : 'now';
		return '<div class="dd-aptabs" role="tablist">' + [['now', 'Active', now.length], ['wait', 'On hold', wait.length]].map(function (b) { return '<button type="button" role="tab" aria-selected="' + (tab === b[0]) + '" class="' + (tab === b[0] ? 'on' : '') + '" data-aptab="' + b[0] + '"><i class="' + (b[0] === 'now' ? 'now' : '') + '"></i>' + b[1] + '<em>' + b[2] + '</em></button>'; }).join('') + '</div>';
	}
	function apListHtml(now, wait, drag, noTabs) {
		var tab = ddGet('dreamdesk-ap-tab', 'now') === 'wait' ? 'wait' : 'now', split = !!wait;
		var row = function (c, seg) {
			var ow = num(c.balance), late = c.deadline && c.deadline < DWDC.today;
			return '<a class="dd-ap-r" href="#client/' + c.id + '" data-sid="' + c.id + '">' + '<span class="dd-grip dd-apg" aria-hidden="true">' + (drag ? lu('grip', 16) : '') + '</span><span class="dd-act-n"><b>' + esc(projTitle(c)) + (c.markup ? '<span class="dd-mtag" role="link" data-ext="' + esc(url(c.markup)) + '">PinDrop</span>' : '') + mailPill(c.client || c.id) + newPill(c) + waitPill(c) + '</b>' + (projPerson(c) || projSite(c) ? '<small>' + esc(projPerson(c)) + (projPerson(c) && projSite(c) ? '<i class="dd-apsep"> · </i>' : '') + (projSite(c) ? '<span class="dd-dom" role="link" data-ext="' + esc(url(c.website)) + '">' + esc(projSite(c)) + '</span>' : '') + '</small>' : '') + '</span>'
				+ '<span class="dd-ap-m"><b class="' + (ow ? 'owe' : '') + '">' + (ow ? money(ow) : paidWord(c)) + '</b><small class="' + (late ? 'late' : '') + '">' + (c.deadline ? (late ? 'Overdue · ' + fmt(c.deadline) : 'Due ' + fmt(c.deadline)) : 'No due date') + '</small>' + stageBar(c) + '</span>'
				+ (seg === 'now' ? '<button type="button" class="dd-apmv" data-actmove="' + c.id + ':wait" title="Put on hold" aria-label="Put on hold">' + lu('pause', 15) + '</button>' : seg === 'wait' ? '<button type="button" class="dd-apmv" data-actmove="' + c.id + ':now" title="Make active" aria-label="Make active">' + lu('play', 15) + '</button>' : '') + '</a>';
		};
		var tabs = split && !noTabs ? apTabsHtml(now, wait) : '';
		var empty = function (t) { return '<p class="dd-empty-l dd-apempty">' + t + '</p>'; };
		var body = split ? '<div class="dd-agh dd-aphd dd-aphd-now"><i class="now"></i>Active<em>' + now.length + '</em></div>' + now.map(function (c) { return row(c, 'now'); }).join('') + (now.length ? '' : empty('Nothing active right now.'))
			+ '<div class="dd-divrow dd-agh dd-aphd" data-sid="' + DIVID + '"><i></i>On hold<em>' + wait.length + '</em></div>'
			+ wait.map(function (c) { return row(c, 'wait'); }).join('') + (wait.length ? '' : empty('Nothing on hold.'))
			: (now.length ? now.map(function (c) { return row(c, ''); }).join('') : empty('No active projects right now.'));
		return tabs + '<div class="dd-aplist"' + (drag ? ' data-sort="active"' : '') + '>' + body + '</div>';
	}
	function actRow(c, seg, mine) {
		var k = clientOf(c), ow = num(c.balance), dd = c.deadline, dn = dd ? daysTo(dd) : null;
		var dueCls = dn === null ? 'mut' : dn < 0 ? 'late' : dn <= 7 ? 'soon' : '';
		var em = (k && k.email) || c.email;
		return '<div class="dd-prow" data-go="client/' + c.id + '" data-sid="' + c.id + '">'
			+ '<span class="dd-pgrip" title="' + (mine ? 'Drag to move' : 'Switch to My order to drag') + '">' + lu('grip', 16) + '</span>'
			+ '<span class="dd-pc nm">' + flagDot(c) + '<span class="dd-st"><span class="dd-l1"><a href="#client/' + c.id + '"><b>' + esc(projTitle(c)) + '</b></a>' + mailPill(c.client || c.id) + newPill(c) + (c.markup ? '<a class="dd-mtag" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">PinDrop</a>' : '') + '<span class="dd-mob-pill">' + ddPill('Active', 'success') + waitPill(c) + '</span></span>'
			+ (projPerson(c) || projSite(c) ? '<span class="dd-psub">' + (projPerson(c) ? '<span class="dd-pper">' + esc(projPerson(c)) + '</span>' : '') + (projPerson(c) && projSite(c) ? ' · ' : '') + (projSite(c) ? '<a class="dd-dom" href="' + esc(url(c.website)) + '" target="_blank" rel="noopener">' + esc(projSite(c)) + '</a>' : '') + '</span>' : '')
			+ '<span class="dd-mob-meta">' + esc([k ? k.name : (c.person || ''), ow ? 'Owed ' + money(ow) : paidWord(c), num(upOf(c).pend) ? money(upOf(c).pend) + ' pending in Upwork' : '', num(upOf(c).avail) ? money(upOf(c).avail) + ' ready to withdraw' : '', dd ? 'Due ' + fmt(dd) : '', c.next ? 'Next: ' + c.next : ''].filter(Boolean).join(' · ')) + '</span></span></span>'
			+ '<span class="dd-pc cl"><span>' + (k ? '<a href="#cl/' + k.id + '">' + esc(k.name) + '</a>' : esc(c.person || '—')) + '</span><small>' + (em ? '<a href="mailto:' + esc(em) + '" data-emailp="' + c.id + '">' + esc(em) + '</a>' : 'No email on file') + '</small></span>'
			+ '<span class="dd-pc num">' + (num(c.price) ? money(c.price) : '<i>—</i>') + '</span>'
			+ '<span class="dd-pc num owed">' + (ow ? money(ow) + (num(upOf(c).pend) || num(upOf(c).avail) ? ' <small class="dd-owl">owed</small>' : '') : '<em>' + paidWord(c) + '</em>') + stageBar(c) + '</span>'
			+ '<span class="dd-pc due ' + dueCls + '">' + (dd ? fmt(dd) : '<i>—</i>') + '</span>'
			+ '<span class="dd-pc st">' + statusSelect(c) + '</span>'
			+ '<span class="dd-pc nx" title="' + esc(c.next || '') + '">' + (c.next ? esc(c.next) : '<i>—</i>') + '</span>'
			+ '<span class="dd-pc wt">' + waitCell(c) + '</span>'
			+ '<span class="dd-pc acts">' + (em ? '<button type="button" class="dd-ibtn sm" data-emailc="' + c.id + '" title="Email ' + esc(em) + '">' + lu('mail', 15) + '</button>' : '') + (c.staging ? '<a class="dd-ibtn sm" href="' + esc(c.staging) + '" target="_blank" rel="noopener" title="Open staging site (right-click to copy)">' + lu('globe', 15) + '</a>' : '') + (c.drive ? '<button type="button" class="dd-ibtn sm" data-copy="' + esc(c.drive) + '" title="Copy Drive upload link">' + lu('link', 15) + '</button>' : '') + '<button type="button" class="dd-ibtn sm" data-actmove="' + c.id + ':' + (seg === 'now' ? 'wait' : 'now') + '" title="' + (seg === 'now' ? 'Move to Waiting' : 'Move to Working on now') + '">' + lu(seg === 'now' ? 'chevrons-down' : 'chevrons-up', 16) + '</button><a class="dd-ibtn sm" href="#client/' + c.id + '" title="Open project">' + lu('chevron-right', 16) + '</a></span></div>';
	}
	function actCard(c) {
		var k = clientOf(c), ow = num(c.balance);
		return '<a class="dd-bcard" href="#client/' + c.id + '" data-sid="' + c.id + '"><span class="dd-l1">' + flagDot(c) + '<b>' + esc(c.name) + '</b>' + mailPill(c.client || c.id) + newPill(c) + waitPill(c) +(c.markup ? '<span class="dd-mtag">PinDrop</span>' : '') + '</span><small>' + esc(k ? k.name : (c.person || '—')) + '</small>'
			+ '<span class="meta">' + (ow ? 'Owed ' + money(ow) : paidWord(c)) + (c.deadline ? ' · Due ' + fmt(c.deadline) : '') + '</span>' + (c.next ? '<span class="nx">' + esc(c.next) + '</span>' : '') + '</a>';
	}
	function ddActive() {
		var g = actSegs(), mode = sortMode('active'), q = String(S.aq || '').toLowerCase().trim(), chip = S.achip || 'all', mine = mode === 'mine' && !(S.psort || {}).active && !q && chip === 'all';
		var T = DWDC.today, soon = calAdd(T, 14);
		var all = g.now.concat(g.wait);
		var isOwed = function (c) { return num(c.balance) > 0; }, isSoon = function (c) { return c.deadline && c.deadline <= soon; };
		var keep = function (c) {
			if (chip === 'owed' && !isOwed(c)) { return false; }
			if (chip === 'soon' && !isSoon(c)) { return false; }
			if (!q) { return true; }
			var k = clientOf(c); return [c.name, c.website, c.next, c.person, c.email, k ? k.name + ' ' + k.email : ''].join(' ').toLowerCase().indexOf(q) > -1;
		};
		var sortIn = function (l) { if ((S.psort || {}).active) { return psort('active', l); } return mode !== 'mine' && SORTS[mode] ? l.slice().sort(SORTS[mode][1]) : l; };
		var now = sortIn(g.now.filter(keep)), wait = sortIn(g.wait.filter(keep));
		var view = ddGet('dreamdesk-proj-view', 'table') === 'board' ? 'board' : 'table';
		var chipB = function (k, l, n) { return '<button type="button" class="dd-chip' + (chip === k ? ' on' : '') + '" data-achip="' + k + '">' + l + ' <em>' + n + '</em></button>'; };
		var head = '<div class="dd-atop"><h1>Active projects<em>' + all.length + '</em></h1>'
			+ '<label class="dd-input dd-aq">' + lu('search') + '<input type="search" data-aq placeholder="Search projects…" value="' + esc(S.aq || '') + '" autocomplete="off" data-lpignore="true" data-1p-ignore></label>'
			+ '<div class="dd-achips">' + chipB('all', 'All', all.length) + chipB('owed', 'Owed', all.filter(isOwed).length) + chipB('soon', 'Due soon', all.filter(isSoon).length) + '</div><span class="dd-chipdiv"></span>'
			+ sortSel('active') + '<div class="dd-seg dd-vsw"><button type="button" class="' + (view === 'table' ? 'on' : '') + '" data-pview="table" aria-label="Table" title="Table">' + lu('menu', 16) + '</button><button type="button" class="' + (view === 'board' ? 'on' : '') + '" data-pview="board" aria-label="Board" title="Board">' + lu('columns', 16) + '</button></div></div>'
			+ (q && !now.length && !wait.length ? '<p class="dd-aclear">No projects match “' + esc(S.aq) + '”. <button type="button" class="dd-lnk" data-aqclear>Clear search</button></p>' : '');
		var sortNote = mine ? '' : '<span class="dd-sortnote">Sorted · <button type="button" class="dd-lnk" data-lsortmine="active">Back to My order</button></span>';
		var drop = function (txt) { return '<div class="dd-pdrop">' + txt + '</div>'; };
		var mark = '<div data-sid="' + DIVID + '" data-mark hidden></div>';
		if (view === 'board') {
			return head + '<div class="dd-board"><section class="dd-bcol"><header><i class="now"></i>Working on now<em>' + now.length + '</em>' + sortNote + '</header><div class="dd-bl"' + (mine ? ' data-sort="active" data-sortx' : '') + '>' + now.map(actCard).join('') + drop('Nothing in focus — drag a project here') + '</div></section>'
				+ '<section class="dd-bcol"><header><i></i>Waiting<em>' + wait.length + '</em></header><div class="dd-bl"' + (mine ? ' data-sort="active" data-sortx' : '') + '>' + mark + wait.map(actCard).join('') + drop('Nothing waiting') + '</div></section></div>';
		}
		// List view: the same card as Home's Active projects (Active / On hold toggle, pause / play per row, payment bar).
		var apTab = ddGet('dreamdesk-ap-tab', 'now') === 'wait' ? 'wait' : 'now';
		if (apTab) {
			return head + (mine ? '' : '<p class="dd-sortnote dd-apnote">' + (q || chip !== 'all' ? 'Filtered · drag is off.' : 'Sorted · drag is off. <button type="button" class="dd-lnk" data-lsortmine="active">Back to My order</button>') + '</p>')
				+ '<section class="dd-card dd-ap dd-ap-page"><header class="dd-ch"><div class="dd-ch-t"><h2>Active projects</h2><span>' + now.length + ' active · ' + wait.length + ' on hold · ' + money(owed(now.concat(wait))) + ' owed</span></div></header>' + apListHtml(now, wait, mine, true) + '</section>';
		}
		var cols ='<div class="dd-prow head"><span></span><span>Project</span><span>Client</span><span class="num">' + phead('active', 'Price') + '</span><span class="num">Owed</span><span>Due</span><span>Status</span><span>Next step</span><span>Reply</span><span></span></div>';
		return head + '<div class="dd-asegs' + (mine ? '' : ' sorted') + '"><section class="dd-card dd-aseg">' + cols + '<div class="dd-agh"><i class="now"></i>Working on now<em>' + now.length + '</em><span class="dd-sp"></span>' + sortNote + '</div><div class="dd-arows"' + (mine ? ' data-sort="active" data-sortx' : '') + '>' + now.map(function (c) { return actRow(c, 'now', mine); }).join('') + drop('Nothing in focus — drag a project up here') + '</div></section>'
			+ '<section class="dd-card dd-aseg"><div class="dd-agh"><i></i>Waiting<em>' + wait.length + '</em><span class="dd-sp"></span><span class="dd-hint">Drag a project here when it’s waiting on someone else</span></div><div class="dd-arows"' + (mine ? ' data-sort="active" data-sortx' : '') + '>' + mark + wait.map(function (c) { return actRow(c, 'wait', mine); }).join('') + drop('Nothing waiting') + '</div></section></div>';
	}

	/* ================= Bills & subscriptions v2 (design 9a) ================= */
	function ddStrip(cells) { return '<div class="dd-card dd-strip3 n' + cells.length + '">' + cells.map(function (c) { return '<div' + (c[5] ? ' ' + c[5] : '') + '><span class="l">' + c[0] + '</span><div class="vr"><b class="' + (c[3] || '') + '">' + c[1] + '</b></div><small class="' + (c[4] || '') + '">' + c[2] + '</small></div>'; }).join('') + '</div>'; }
	function cuDismissed() { var d = {}; try { d = JSON.parse(ddGet('dreamdesk-cleanup-dismissed', '{}')) || {}; } catch (e) { d = {}; } var now = Date.now(); Object.keys(d).forEach(function (k) { if (now - d[k] > 90 * 864e5) { delete d[k]; } }); return d; }
	function ordDay(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
	// Money → Suggestions: spending patterns and where to save, worked out from the bank feed.
	function sgData() {
		if (!S.sg && !S.sgLoading) { S.sgLoading = true; api('/bank/insights').then(function (x) { S.sg = x || { count: 0 }; S.sgLoading = false; render(); }).catch(function () { S.sg = { error: true }; S.sgLoading = false; render(); }); }
		return S.sg;
	}
	function ddSuggest() {
		var A = sgData(), head = '<div class="dd-ph"><h1>Suggestions</h1></div>';
		if (!A) { return head + '<p class="dd-empty-l">Reading your bank transactions…</p>'; }
		if (A.error || !A.count) { return head + '<section class="dd-card"><p class="dd-empty-l">' + (A.error ? 'Could not load your bank transactions. Reload the page to try again.' : 'No bank transactions yet. Connect your bank under Settings → Connections and this page fills in.') + '</p></section>'; }
		var P0 = A.personal || {}, B0 = A.business || {}, A0 = A.all || {}, R = P0.from ? P0 : B0, cur = S.sgSide === 'business' ? 'business' : S.sgSide === 'all' ? 'all' : 'personal';
		var whole = R.days >= 360, per = whole ? 'the last 12 months' : 'the last ' + R.days + ' days', perS = whole ? 'last 12 months' : 'last ' + R.days + ' days';
		var times = function (n, w) { return (+n || 0).toLocaleString() + ' ' + w + (n === 1 ? '' : 's'); };
		var names = function (a) { return (a || []).map(function (x) { return esc(x.name); }).join(', '); };
		var mx = function (a, k) { return Math.max.apply(null, a.map(function (x) { return +x[k] || 0; }).concat([1])); };
		var side = function (G, sk) {
			var biz = sk === 'business', who = biz ? 'Business' : sk === 'all' ? 'Combined' : 'Personal';
			var go = function (want, title) { return want ? ' role="button" tabindex="0" data-sgtx="' + esc(want) + '" data-side="' + (sk === 'all' ? '' : sk) + '" data-t="' + esc(who + ' · ' + title) + '"' : ''; };
			var row = function (title, sub, val, vsub, pct, tone, want) { return '<div class="dd-sg-r' + (want ? ' go' : '') + '"' + go(want, title) + '><div class="dd-sg-m"><b>' + esc(title) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + (pct != null ? '<span class="dd-sg-bar"><i style="width:' + Math.max(2, Math.min(100, Math.round(pct))) + '%"></i></span>' : '') + '</div><div class="dd-sg-v' + (tone ? ' ' + tone : '') + '"><b>' + val + '</b>' + (vsub ? '<small>' + vsub + '</small>' : '') + '</div></div>'; };
			var box = function (title, note, body) { return '<section class="dd-card dd-sg-c"><header class="dd-ch"><h2>' + title + '</h2></header>' + (note ? '<p class="dd-sg-n">' + note + '</p>' : '') + '<div class="dd-sg-l">' + (body || '<div class="dd-sg-p">Nothing to show here yet.</div>') + '</div></section>'; };
			var tile = function (label, val, sub, tone, want) { return '<div class="dd-sg-t' + (tone ? ' ' + tone : '') + (want ? ' go' : '') + '"' + go(want, label) + '><small>' + label + '</small><b>' + val + '</b><span>' + sub + '</span></div>'; };
			var hd = '<div class="dd-sg-sh"><i class="dot ' + (biz ? 'biz' : sk === 'all' ? 'all' : 'per') + '"></i><h2>' + (sk === 'all' ? 'Personal and business combined' : who) + '</h2><span>' + ((G.accounts || []).map(function (x) { return esc(String(x.name).replace(/^.*·\s*/, '')); }).join(' · ') || 'No spending found') + '</span></div>';
			if (!G.count) { return '<div class="dd-sg-side' + (cur === sk ? ' on' : '') + '">' + hd + '<section class="dd-card"><p class="dd-empty-l">No ' + who.toLowerCase() + ' transactions in ' + per + '.</p></section></div>'; }
			var H = G.habits || [], hAll = H.reduce(function (a, h) { return a + h.yearly; }, 0), hMax = mx(H, 'yearly');
			var P = G.people || [], pMax = mx(P, 'year'), open = (S.sgAll || {})[sk], pShow = open ? P : P.slice(0, 8);
			var C = G.cats || [], cMax = mx(C, 'total'), M = G.merchants || [], mMax = mx(M, 'total'), SM = G.small || [], SB = G.subs || { yearly: 0, list: [] }, BG = G.big || [];
			var habits = H.map(function (h) { return row(h.label, times(h.count, 'purchase') + ' · about ' + money(h.monthly) + ' a month' + (h.top && h.top.length ? ' · mostly ' + names(h.top) : ''), money(h.yearly) + ' a year', h.key === 'fees' ? 'Avoid them and keep it all' : 'Half as often keeps ' + money(h.yearly / 2), h.yearly / hMax * 100, 'good', 'habit:' + h.key); }).join('');
			var people = pShow.map(function (p) { return row(p.name, times(p.count_all, 'payment') + ' · about ' + money(p.avg) + ' each · last on ' + fmt(p.last, true) + (p.memo ? ' · “' + esc(p.memo) + '”' : '') + (p.back ? ' · sent you ' + money(p.back) : ''), money(p.year), perS + (p.all > p.year + 1 ? '<br>' + money(p.all) + ' since ' + fmt(G.first, true) : ''), p.year / pMax * 100, '', 'person:' + p.key); }).join('')
				+ (P.length > 8 ? '<button type="button" class="dd-sg-more" data-sgall="' + sk + '">' + (open ? 'Show fewer' : 'Show all ' + P.length + ' people') + '</button>' : '');
			var cats = C.map(function (c) { return row(c.name, times(c.count, 'payment') + (c.top && c.top.length ? ' · mostly ' + names(c.top) : ''), money(c.total), Math.round(c.total / Math.max(1, G.spent) * 100) + '% of spending', c.total / cMax * 100, '', 'cat:' + c.name); }).join('');
			var merch = M.map(function (m) { return row(m.name, times(m.count, 'payment') + ' · ' + esc(m.cat), money(m.total), 'about ' + money(m.total / Math.max(1, G.days) * 30.44) + ' a month', m.total / mMax * 100, '', 'merchant:' + m.key); }).join('');
			var small = SM.map(function (m) { return row(m.name, times(m.count, 'purchase') + ' · about ' + money2(m.avg) + ' each', money(m.yearly) + ' a year', '', null, '', 'merchant:' + m.key); }).join('');
			var subs = (SB.list || []).map(function (s) { return row(s.name, money2(s.amount) + ' ' + esc(s.cycle), money(s.yearly) + ' a year', ''); }).join('');
			var big = BG.map(function (b) { return row(b.name, fmt(b.date, true) + ' · ' + esc(b.cat), money(b.amt), ''); }).join('');
			var pats = (G.patterns || []).map(function (p) { return '<div class="dd-sg-p"><b>' + esc(p.t) + '</b> ' + esc(p.x) + '</div>'; }).join('');
			return '<div class="dd-sg-side' + (cur === sk ? ' on' : '') + '">' + hd
				+ '<div class="dd-sg-ts">' + tile('Spent in ' + per, money(G.spent), 'About ' + money(G.spent_month) + ' a month', '', 'spent') + tile('Money in', money(G.income), 'Deposits and income, same period', '', 'income') + tile('Sent to people by Zelle', money(G.people_total), G.people_count + (G.people_count === 1 ? ' person' : ' people') + ' in ' + per, '', G.people_total ? 'people' : '') + tile(biz ? 'The business could keep' : sk === 'all' ? 'You could keep in total' : 'You could keep next year', money(hAll / 2) + ' – ' + money(hAll), 'Halving or stopping the habits below', 'good', hAll ? 'habits' : '') + '</div>'
				+ box(biz ? 'Where the business could save' : 'Where you could save next year', 'What each habit cost in ' + per + ', and what stopping would keep next year. Tap a line to see every payment in it.', habits)
				+ box('Money sent to people (Zelle)', 'Everyone paid by Zelle, biggest first.', people)
				+ box('Biggest spending categories', 'Where the money went in ' + per + '.', cats)
				+ box('Where the most money goes', 'The 15 places paid the most.', merch)
				+ box('Patterns worth knowing', '', pats)
				+ box('Small purchases that add up', 'Places paid 10 or more times, about $25 or less each time.', small)
				+ box('Repeating charges', SB.yearly ? 'About ' + money(SB.yearly) + ' a year in total. Manage them under Bills &amp; subscriptions.' : '', subs)
				+ box('Biggest single payments', 'The 10 largest in ' + per + '.', big)
				+ '</div>';
		};
		return head + '<div class="dd-sg">'
			+ '<p class="dd-sg-i">From your bank transactions, ' + fmt(R.from, true) + ' to ' + fmt(R.to, true) + '. Transfers between your own accounts are left out. Business is anything paid from the business account, or that you labeled Business; everything else is personal.' + (whole ? '' : ' Yearly figures are scaled up from ' + R.days + ' days.') + '</p>'
			+ '<div class="dd-sg-sw"><button type="button" class="dd-chip nar' + (cur === 'personal' ? ' on' : '') + '" data-sgside="personal"><i class="dot per"></i>Personal</button><button type="button" class="dd-chip nar' + (cur === 'business' ? ' on' : '') + '" data-sgside="business"><i class="dot biz"></i>Business</button><button type="button" class="dd-chip wid' + (cur !== 'all' ? ' on' : '') + '" data-sgside="personal">Personal and business side by side</button><button type="button" class="dd-chip' + (cur === 'all' ? ' on' : '') + '" data-sgside="all">Combine everything</button></div>'
			+ (cur === 'all' ? '<div class="dd-sg-2 one">' + side(A0, 'all') + '</div>' : '<div class="dd-sg-2">' + side(P0, 'personal') + side(B0, 'business') + '</div>') + '</div>';
	}
	function sgOpen(el) {
		var want = el.getAttribute('data-sgtx'), sd = el.getAttribute('data-side') || '';
		var m = S.modal = { type: 'sgtx', want: want, side: sd, title: el.getAttribute('data-t') || 'Payments', data: null };
		render();
		api('/bank/insights?side=' + encodeURIComponent(sd) + '&want=' + encodeURIComponent(want)).then(function (x) { if (S.modal === m) { m.data = x; render(); } }).catch(function (e) { if (S.modal === m) { S.modal = null; render(); } fail(e); });
	}
	function ddBills() {
		var D = pData(); if (!D) { return '<div class="dd-ph"><h1>Bills &amp; subscriptions</h1></div><p class="dd-empty-l">Loading…</p>'; }
		var T = DWDC.today, wk = calAdd(T, 7), B = bData(), unit = function (u) { return '<i class="u">' + u + '</i>'; };
		var bl = D.bills.map(function (b) { return { b: b, n: billNext(b), sc: b.scope === 'business' ? 'business' : 'personal' }; }).sort(function (a, b) { return a.n.due < b.n.due ? -1 : 1; });
		var lane = function (sc) { return bl.filter(function (x) { return x.sc === sc; }); };
		var moOf = function (l) { return l.reduce(function (a, x) { return a + billMonthly(x.b); }, 0); };
		var bizL = lane('business'), perL = lane('personal');
		var late = bl.filter(function (x) { return x.n.late; }), soon = bl.filter(function (x) { return !x.n.paid && !x.n.late && x.n.due <= wk; });
		var manual = soon.filter(function (x) { return !x.b.autopay; });
		var updated = B && B.balances && B.balances.at ? (function () { var m = Math.round((Date.now() - new Date(B.balances.at.replace(' ', 'T') + 'Z').getTime()) / 60000); return 'Bank feed updated ' + (m < 60 ? Math.max(1, m) + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'); })() : '';
		// subscriptions + clean up suggestions
		var subsAll = B && B.count ? (B.subs || []) : null;
		var subs = subsAll ? subsAll.filter(function (s) { return s.status !== 'ignore'; }) : [], hidden = subsAll ? subsAll.filter(function (s) { return s.status === 'ignore'; }) : [];
		var live = subs.filter(function (s) { return !s.stopped; }), stopped = subs.filter(function (s) { return s.stopped; });
		var subMo = live.reduce(function (a, s) { return a + s.monthly; }, 0);
		var dis = cuDismissed(), sug = [];
		subs.forEach(function (s) {
			var m = s.merchant;
			if (s.stopped && !dis['stop:' + m]) { sug.push({ k: 'stop:' + m, kind: 'Stopped', tone: 'neutral', s: s, save: 0, text: 'Was ' + money(s.amount) + ' ' + s.cycle + '. No charge since ' + fmt(s.last) + ', so it is no longer costing you anything. Remove it from the list?', a: ['Remove', 'data-cuhide="' + esc(m) + '"'], b: ['Keep watching', 'data-cudis="stop:' + esc(m) + '"'] }); return; }
			if ((s.count <= 1 || /\b(fee|refund|interest|overdraft|transfer|deposit)\b/i.test(s.name)) && !dis['nr:' + m]) { sug.push({ k: 'nr:' + m, kind: 'Not recurring', tone: 'neutral', s: s, save: 0, text: (s.count <= 1 ? 'A single ' + money(s.amount) + ' charge on ' + fmt(s.last) + '.' : money(s.amount) + ' charges named like a fee or transfer.') + ' Fees are not subscriptions; hide it so it stops counting.', a: ['Hide', 'data-cuhide="' + esc(m) + '"'], b: ['It repeats', 'data-cudis="nr:' + esc(m) + '"'] }); return; }
			if (s.raised > 0 && !dis['up:' + m]) { sug.push({ k: 'up:' + m, kind: 'Price went up', tone: 'warning', s: s, save: s.raised * 12, text: money2(s.prev || s.amount - s.raised) + ' → ' + money2(s.amount) + ' (+' + money(s.raised * 12) + '/yr).', a: ['Mark to cancel', 'data-sub="' + esc(m) + '" data-st="cancel"'], b: ['Fine, keep', 'data-cudis="up:' + esc(m) + '"'] }); }
			if (!s.scope && !dis['lab:' + m]) { sug.push({ k: 'lab:' + m, kind: 'Unlabeled', tone: 'warning', s: s, save: s.yearly, lab: 1, text: money(s.amount) + ' ' + s.cycle + ' since ' + fmt(s.first, true) + ' with no label. Pick business or personal so it lands in the right total.', a: ['Business', 'data-subscope="' + esc(m) + '" data-v="business"'], b: ['Personal', 'data-subscope="' + esc(m) + '" data-v="personal"'] }); }
		});
		var seenN = {}; live.forEach(function (s) { var n = String(s.name).toLowerCase().replace(/[^a-z]/g, '').slice(0, 10); if (seenN[n] && !dis['dup:' + s.merchant]) { sug.push({ k: 'dup:' + s.merchant, kind: 'Duplicate', tone: 'neutral', s: s, save: Math.min(s.yearly, seenN[n].yearly), text: 'Looks like the same service as ' + seenN[n].name + '. Two active charges of ' + money(s.amount) + ' and ' + money(seenN[n].amount) + '.', a: ['Mark to cancel', 'data-sub="' + esc(s.merchant) + '" data-st="cancel"'], b: ['They’re different', 'data-cudis="dup:' + esc(s.merchant) + '"'] }); } seenN[n] = s; });
		sug.sort(function (a, b) { return b.save - a.save || (b.lab || 0) - (a.lab || 0); });
		var head = '<div class="dd-btop"><h1>Bills &amp; subscriptions</h1>' + (updated ? '<span>' + updated + '</span>' : '') + '<button type="button" class="dd-btn primary" data-billadd="">' + lu('plus', 14) + 'Add bill</button></div>';
		var sideOf = function (s) { return s.scope ? s.scope : (/business/i.test(s.acct || '') ? 'business' : 'personal'); };
		var recOf = function (sc) { return live.filter(function (s) { return s.status !== 'cancel' && sideOf(s) === sc; }); };
		var recMo = function (sc) { return recOf(sc).reduce(function (a, s) { return a + s.monthly; }, 0); };
		var sideTile = function (sc, L) { var bm = moOf(L), rm = recMo(sc), tot = bm + rm; return ['<i class="dot ' + (sc === 'business' ? 'biz' : 'per') + '"></i>' + (sc === 'business' ? 'Business' : 'Personal') + ' per month', money(tot) + unit('/mo'), money(tot * 12) + ' a year · ' + recOf(sc).length + ' recurring' + (L.length ? ' + ' + L.length + ' bill' + (L.length === 1 ? '' : 's') : ''), '', '', 'data-jump="' + (sc === 'business' ? 'biz' : 'per') + '"']; };
		var strip = ddStrip([
			sideTile('business', bizL),
			sideTile('personal', perL),
			['Recurring charges', subsAll ? money(subMo) + unit('/mo') : '—', subsAll ? live.length + ' active · ' + stopped.length + ' stopped' : 'Connect your bank', '', '', 'data-jump="subs"'],
			late.length ? ['Late', String(late.length), money(late.reduce(function (a, x) { return a + x.b.amount; }, 0)) + ' overdue', 'late', 'late'] : ['Due in 7 days', String(soon.length), soon.length ? money(soon.reduce(function (a, x) { return a + x.b.amount; }, 0)) + ' · ' + manual.length + ' to pay manually' : 'Nothing due', '', soon.length ? 'warn' : ''],
			['Clean up', subsAll ? String(sug.length) : '—', subsAll ? (sug.length ? 'suggestion' + (sug.length === 1 ? '' : 's') + ' · ' + Math.max(1, Math.round(sug.length * 0.6)) + ' min to review' : 'Nothing to clean up') : '', sug.length ? 'ok' : '', '', 'data-jump="clean"']
		]);
		// bill lanes
		var bmenu = function (x) {
			var b = x.b, open = S.billMenu === b.id;
			return '<span class="dd-bm"><button type="button" class="dd-ibtn sm" data-billmenu="' + b.id + '" aria-label="Bill actions">' + lu('more-horizontal', 16) + '</button>' + (open ? '<span class="dd-menu2 dd-bmenu">' + (b.autopay ? '' : '<button type="button" data-pbillpaid="' + b.id + '">' + (x.n.paid ? 'Undo paid' : 'Mark paid') + '</button>') + '<button type="button" data-billedit="' + b.id + '">Edit</button><button type="button" data-billmove="' + b.id + '">Move to ' + (x.sc === 'business' ? 'Personal' : 'Business') + '</button><button type="button" class="danger" data-pdel="bills:' + b.id + '">Delete</button></span>' : '') + '</span>';
		};
		var brow = function (x) {
			var b = x.b, n = x.n, cls = n.late ? 'late' : !n.paid && n.due <= wk ? 'soon' : '';
			var rep = b.freq === 'weekly' ? 'Weekly · ' + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][(b.day - 1) % 7] + 's' : b.freq === 'yearly' ? 'Yearly · ' + CAL_MF[(b.month || 1) - 1] + ' ' + ordDay(b.day) : 'Monthly · due on the ' + ordDay(b.day);
			return '<div class="dd-lbill' + (n.paid ? ' paid' : '') + '"><div class="t"><b>' + esc(b.name) + (b.autopay ? ' ' + ddPill('Autopay', 'success') : '') + '</b><small>' + rep + '</small></div><div class="r"><b>' + money2(b.amount) + '</b><small class="' + cls + '">' + (n.paid ? 'Paid' : n.late ? 'Late · ' + fmt(n.due) : fmt(n.due)) + '</small></div>' + bmenu(x) + '</div>';
		};
		var lanes = ['business', 'personal'].map(function (sc) {
			var L = lane(sc), lt = L.filter(function (x) { return x.n.late; }), sn = L.filter(function (x) { return !x.n.paid && !x.n.late && x.n.due <= wk; }), lr = L.filter(function (x) { return lt.indexOf(x) < 0 && sn.indexOf(x) < 0; });
			var g = function (lbl, dot, l) { return l.length ? '<div class="dd-bgh"><i class="' + dot + '"></i>' + lbl + '<em>' + l.length + '</em></div>' + l.map(brow).join('') : ''; };
			var biz = sc === 'business';
			return '<section class="dd-card dd-lane ' + (biz ? 'work' : 'personal') + '" id="dd-lane-' + (biz ? 'biz' : 'per') + '"><header><span class="dd-lt">' + lu(biz ? 'clipboard-list' : 'home', 16) + '</span><h2>' + (biz ? 'Business' : 'Personal') + ' bills</h2><span class="dd-lsum">' + money(moOf(L)) + '/mo · ' + L.length + ' bill' + (L.length === 1 ? '' : 's') + '</span><button type="button" class="dd-hlink" data-billadd="' + sc + '">+ Add</button></header>'
				+ (L.length ? g('Late', 'late', lt) + g('Due in 7 days', 'soon', sn) + g('Later', '', lr) : '<div class="dd-bempty"><span>' + lu('repeat', 20) + '</span><b>No ' + sc + ' bills yet</b><small>Add one — due dates show on the Calendar and dashboard.</small><button type="button" class="dd-btn secondary" data-billadd="' + sc + '">Add bill</button></div>') + '</section>';
		}).join('');
		// subscriptions card
		var subsCard, cleanCard;
		if (!subsAll) {
			var nob = '<div class="dd-bempty"><span>' + lu('credit-card', 20) + '</span><b>Connect your bank to detect subscriptions</b><a class="dd-btn primary" href="#connections">Go to Connections</a></div>';
			subsCard = '<section class="dd-card dd-subs2" id="dd-lane-subs"><header class="dd-ch2"><span class="dd-lt n">' + lu('repeat', 16) + '</span><h2>Subscriptions</h2></header>' + (B ? nob : '<p class="dd-empty-l">Loading…</p>') + '</section>';
			cleanCard = '<section class="dd-card dd-clean" id="dd-lane-clean"><header class="dd-ch2"><span class="dd-lt g">' + lu('zap', 16) + '</span><div><h2>Clean up</h2><small>Connect your bank first</small></div></header></section>';
		} else {
			var chip = S.subChip || 'all', q = String(S.subQ || '').toLowerCase().trim(), showHidden = !!S.subHidden;
			var keep = function (s) { if (S.subCatF && s.category !== S.subCatF) { return false; } if (q && String(s.name).toLowerCase().indexOf(q) < 0) { return false; } return chip === 'all' || (chip === 'business' && s.scope === 'business') || (chip === 'personal' && s.scope === 'personal') || (chip === 'none' && !s.scope) || (chip === 'stopped' && s.stopped) || (chip === 'kbill' && s.kind !== 'subscription') || (chip === 'ksub' && s.kind === 'subscription'); };
			var catSel = function (s) {
				var m = esc(s.merchant);
				if (S.subCatNew === s.merchant) { return '<span class="dd-catnew"><input type="text" data-subcatnew maxlength="40" placeholder="New category" autocomplete="off" data-lpignore="true"><button type="button" class="dd-btn secondary sm" data-subcatsave="' + m + '">Save</button><button type="button" class="dd-btn ghost sm" data-subcatcancel>Cancel</button></span>'; }
				var L = (B.subcats || []).slice(); if (s.category && L.indexOf(s.category) < 0) { L.push(s.category); }
				return '<select class="dd-catsel" data-subcat="' + m + '" aria-label="Category for ' + esc(s.name) + '">' + L.map(function (c) { return '<option' + (c === s.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '<option value="__new">+ New category…</option></select>';
			};
			var catF = (function () { var u = {}; subs.forEach(function (s) { if (s.category) { u[s.category] = (u[s.category] || 0) + 1; } }); return '<select class="dd-catsel f" data-subcatf aria-label="Filter by category"><option value="">All categories</option>' + Object.keys(u).sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; }).map(function (c) { return '<option value="' + esc(c) + '"' + (S.subCatF === c ? ' selected' : '') + '>' + esc(c) + ' (' + u[c] + ')</option>'; }).join('') + '</select>'; })();
			var amtCell = function (s) { return '<button type="button" class="num dd-amtbtn" data-subamt="' + esc(s.merchant) + '" title="Set the monthly amount yourself">' + money(s.monthly) + '<i>/mo</i>' + (s.manual ? '<em>set by you</em>' : '') + '</button>'; };
			var amtEdit = function (s) { var m = esc(s.merchant); return S.subAmt !== s.merchant ? '' : '<div class="dd-catnew dd-amted"><span>Monthly amount $</span><input type="number" min="0" step="0.01" inputmode="decimal" data-subamtv value="' + (+s.monthly || 0) + '" aria-label="Monthly amount for ' + esc(s.name) + '"><button type="button" class="dd-btn secondary sm" data-subamtsave="' + m + '">Save</button>' + (s.manual ? '<button type="button" class="dd-btn ghost sm" data-subamtsave="' + m + '" data-reset="1">Use bank amount (' + money(s.found) + ')</button>' : '') + '<button type="button" class="dd-btn ghost sm" data-subamtcancel>Cancel</button></div>'; };
			var kindChip = function (s) { var sb = s.kind === 'subscription'; return '<button type="button" class="dd-labchip kind" data-subkind="' + esc(s.merchant) + '" data-v="' + (sb ? 'bill' : 'subscription') + '" title="Change to ' + (sb ? 'Bill' : 'Subscription') + '">' + (sb ? 'Subscription' : 'Bill') + lu('arrow-up-down', 12) + '</button>'; };
			var labelChip = function (s) {
				var m = esc(s.merchant), open = S.subLabel === s.merchant;
				return '<span class="dd-bm"><button type="button" class="dd-labchip' + (s.scope ? '' : ' none') + '" data-sublabel="' + m + '">' + (s.scope === 'business' ? 'Business' : s.scope === 'personal' ? 'Personal' : 'Unlabeled') + lu('chevron-down', 12) + '</button>'
					+ (open ? '<span class="dd-menu2 dd-bmenu left"><button type="button" data-subscope="' + m + '" data-v="business">Business</button><button type="button" data-subscope="' + m + '" data-v="personal">Personal</button>' + (s.scope ? '<button type="button" data-subscope="' + m + '" data-v="">Unlabeled</button>' : '') + '</span>' : '') + '</span>';
			};
			var srow = function (s) {
				var tags = (s.stopped ? ddPill('Looks stopped', 'neutral') : '') + (s.raised ? ddPill('Price went up', 'warning') : '') + (s.status === 'cancel' ? ddPill('Marked to cancel', 'warning') : '') + (s.status === 'keep' ? ddPill('Kept', 'success') : '');
				var meta = money(s.amount) + ' ' + s.cycle + ' · ' + s.count + ' charge' + (s.count === 1 ? '' : 's') + ' since ' + fmt(s.first, true) + (s.stopped ? ' · last ' + fmt(s.last) : ' · next ~' + fmt(s.next));
				var m = esc(s.merchant);
				return '<div class="dd-srow v2' + (s.stopped ? ' stopped' : '') + '"><div class="nm"><div class="l1"><b>' + esc(s.name) + '</b>' + tags + '</div><small>' + esc(meta) + '</small>' + amtEdit(s) + '</div><span class="lab">' + labelChip(s) + kindChip(s) + catSel(s) + '</span>' + amtCell(s)
					+ '<span class="acts">' + (s.status === 'ignore' ? '<button type="button" class="dd-btn ghost sm" data-sub="' + m + '" data-st="ignore">Show again</button>' : '<button type="button" class="dd-btn secondary sm' + (s.status === 'keep' ? ' on' : '') + '" data-sub="' + m + '" data-st="keep">' + (s.status === 'keep' ? 'Kept' : 'Keep') + '</button><button type="button" class="dd-btn ghost sm" data-sub="' + m + '" data-st="cancel">' + (s.status === 'cancel' ? 'Reactivate' : 'Cancel') + '</button><button type="button" class="dd-ibtn sm" data-subhide="' + m + '" data-name="' + esc(s.name) + '" title="Not a recurring charge" aria-label="Not a recurring charge">' + lu('x', 14) + '</button>') + '</span></div>';
			};
			var act = live.filter(function (s) { return s.status !== 'cancel'; }), canc = live.filter(function (s) { return s.status === 'cancel'; });
			var sg = function (label, dot, list) { list = list.filter(keep); return list.length ? '<div class="dd-bgh"><i class="' + dot + '"></i>' + label + '<em>' + list.length + '</em></div>' + list.map(srow).join('') : ''; };
			var cn = function (k, l, n, dot) { return '<button type="button" class="dd-chip' + (chip === k ? ' on' : '') + '" data-subchip="' + k + '">' + (dot ? '<i class="dot ' + dot + '"></i>' : '') + l + ' <em>' + n + '</em></button>'; };
			var body = sg('Active', 'ok', act) + sg('Marked to cancel', 'soon', canc) + sg('Stopped or paused', '', stopped) + (showHidden ? sg('Hidden', '', hidden) : '');
			subsCard = '<section class="dd-card dd-subs2" id="dd-lane-subs"><header class="dd-ch2"><span class="dd-lt n">' + lu('repeat', 16) + '</span><h2>Recurring charges</h2><small>Found in your personal and business bank accounts</small></header>'
				+ '<div class="dd-stools"><label class="dd-input">' + lu('search') + '<input type="search" data-subq placeholder="Search charges…" value="' + esc(S.subQ || '') + '" autocomplete="off" data-lpignore="true" data-1p-ignore></label>' + catF + '<span class="dd-chipdiv"></span><div class="dd-schips">'
				+ cn('all', 'All', subs.length) + cn('business', 'Business', subs.filter(function (s) { return s.scope === 'business'; }).length, 'biz') + cn('personal', 'Personal', subs.filter(function (s) { return s.scope === 'personal'; }).length, 'per') + cn('none', 'Unlabeled', subs.filter(function (s) { return !s.scope; }).length) + cn('kbill', 'Bills', subs.filter(function (s) { return s.kind !== 'subscription'; }).length) + cn('ksub', 'Subscriptions', subs.filter(function (s) { return s.kind === 'subscription'; }).length) + cn('stopped', 'Stopped', stopped.length) + '</div></div>'
				+ '<div class="dd-srow v2 head"><span>Charge</span><span>Labels</span><span class="num">Per month</span><span></span></div>' + (body || '<p class="dd-empty-l">' + (q ? 'No charges match “' + esc(S.subQ) + '”.' : 'No repeating charges found yet.') + '</p>')
				+ '<div class="dd-sfoot"><span>Showing ' + subs.length + ' charges</span>' + (hidden.length ? '<button type="button" class="dd-lnk" data-subhidden>' + (showHidden ? 'Hide hidden' : 'Hidden ' + hidden.length) + '</button>' : '') + '</div></section>';
			cleanCard = '<section class="dd-card dd-clean" id="dd-lane-clean"><header class="dd-ch2"><span class="dd-lt g">' + lu('zap', 16) + '</span><div><h2>Clean up</h2><small>' + sug.length + ' suggestion' + (sug.length === 1 ? '' : 's') + ' from your bank feed</small></div></header>'
				+ (sug.length ? sug.map(function (x) {
					return '<div class="dd-sug"><div class="r1">' + ddPill(x.kind, x.tone) + '<b>' + esc(x.s.name) + '</b>' + (x.save ? '<em>' + money(x.save) + '/yr</em>' : '') + '</div><p>' + esc(x.text) + '</p><div class="r2"><span>Category</span>' + catSel(x.s) + '</div><div class="r3"><button type="button" class="dd-btn secondary sm" ' + x.a[1] + '>' + x.a[0] + '</button><button type="button" class="dd-btn ghost sm" ' + x.b[1] + '>' + x.b[0] + '</button><span class="dd-sp"></span><button type="button" class="dd-ibtn sm" data-cudis="' + esc(x.k) + '" title="Dismiss for 90 days" aria-label="Dismiss">' + lu('x', 14) + '</button></div></div>';
				}).join('') : '<div class="dd-bempty"><span class="g">' + lu('circle-check', 20) + '</span><b>All clean</b><small>New suggestions appear after each bank sync.</small></div>')
				+ '<div class="dd-cfoot"><small>Looks at the last 12 months of charges and your labels.</small><button type="button" class="dd-btn secondary" data-askai="personal">' + lu('zap', 14) + 'Ask AI what to cut</button></div></section>';
		}
		var jump = '<div class="dd-seg dd-bjump"><button type="button" data-jump="biz">Business</button><button type="button" data-jump="per">Personal</button><button type="button" data-jump="subs">Subscriptions</button></div>';
		return head + strip + jump + '<div class="dd-blanes">' + lanes + '</div><div class="dd-bsubs' + (sug.length ? ' hasclean' : '') + '">' + subsCard + cleanCard + '</div>';
	}
	function billForm(m) {
		var b = m.bill || {}, sc = m.scope || b.scope || ddGet('dreamdesk-bill-scope', 'personal');
		return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-drawer"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button><h2 class="dd-dh">' + (b.id ? 'Edit bill' : 'Add bill') + '</h2>'
			+ '<form class="dd-billf" data-pform="bills">' + (b.id ? '<input type="hidden" name="id" value="' + esc(b.id) + '">' : '')
			+ '<div class="dd-seg dd-scope"><label><input type="radio" name="scope" value="business"' + (sc === 'business' ? ' checked' : '') + '><span>Business</span></label><label><input type="radio" name="scope" value="personal"' + (sc !== 'business' ? ' checked' : '') + '><span>Personal</span></label></div>'
			+ '<label><span>Bill</span><input name="name" required placeholder="Rent, phone, insurance…" value="' + esc(b.name || '') + '" autocomplete="off"></label>'
			+ '<div class="dd-2"><label><span>Amount</span><input name="amount" inputmode="decimal" required placeholder="$0.00" value="' + (b.amount ? esc(b.amount) : '') + '"></label><label><span>Repeats</span><span class="dd-isel"><select name="freq" data-bfreq><option value="monthly"' + (b.freq === 'monthly' || !b.freq ? ' selected' : '') + '>Monthly</option><option value="weekly"' + (b.freq === 'weekly' ? ' selected' : '') + '>Weekly</option><option value="yearly"' + (b.freq === 'yearly' ? ' selected' : '') + '>Yearly</option></select>' + lu('chevron-down', 14) + '</span></label></div>'
			+ '<div class="dd-2"><label><span data-bdaylbl>' + (b.freq === 'weekly' ? 'Weekday' : 'Due day') + '</span><input name="day" type="number" min="1" max="' + (b.freq === 'weekly' ? 7 : 31) + '" value="' + (b.day || 1) + '" required></label><label class="dd-auto"><input type="checkbox" name="autopay"' + (b.autopay ? ' checked' : '') + '><span>Autopay</span></label></div>'
			+ (b.month ? '<input type="hidden" name="month" value="' + b.month + '">' : '')
			+ '<p class="dd-bnote">Yearly bills use the due day of the month you add them in. Weekly bills use 1 = Monday … 7 = Sunday.</p>'
			+ '<div class="dd-pbtns end"><button type="button" class="dd-btn secondary" data-close-modal>Cancel</button><button class="dd-btn primary">' + (b.id ? 'Save' : 'Add bill') + '</button></div></form></div>';
	}
	/* ================= Dates typed into a to-do ("next Thursday at 4", "tomorrow", "the 4th of November") ================= */
	// Returns { text, due: 'YYYY-MM-DD' | '', time: '4:00 PM' | '' } with the date words taken out of the text.
	function parseWhen(raw, todayIso) {
		var T = todayIso || DWDC.today, text = ' ' + String(raw || '') + ' ', due = '', time = '';
		var base = new Date(T + 'T12:00:00');
		var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
		var add = function (n) { var d = new Date(base); d.setDate(d.getDate() + n); return iso(d); };
		var cut = function (re) { text = text.replace(re, ' '); };
		var MON = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
		var DAY = { sunday: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6 };
		var monRe = '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\\.?';
		var ord = '(\\d{1,2})(?:st|nd|rd|th)?';
		var pre = '(?:\\b(?:on|by|due|for|this coming)\\s+)?';
		var ymd = function (y, m, d) {
			var dt = new Date(y, m, d, 12); if (dt.getMonth() !== m) { return ''; }
			if (iso(dt) < T && y === base.getFullYear()) { dt = new Date(y + 1, m, d, 12); }
			return iso(dt);
		};
		var m;
		// --- time ---
		var setTime = function (h, mi, ap) {
			h = +h; mi = +(mi || 0); ap = String(ap || '').toLowerCase().replace(/\./g, '');
			if (h > 23 || mi > 59) { return false; }
			if (ap === 'pm' || ap === 'p') { if (h < 12) { h += 12; } } else if (ap === 'am' || ap === 'a') { if (h === 12) { h = 0; } }
			else if (h >= 1 && h <= 7) { h += 12; } // "at 4" means 4 PM; 8–11 stay morning
			var hh = h % 12 || 12; time = hh + ':' + ('0' + mi).slice(-2) + ' ' + (h < 12 ? 'AM' : 'PM'); return true;
		};
		if ((m = /\b(?:at\s+)?(noon|midday)\b/i.exec(text))) { time = '12:00 PM'; cut(m[0]); }
		else if ((m = /\b(?:at\s+)?midnight\b/i.exec(text))) { time = '12:00 AM'; cut(m[0]); }
		else if ((m = /\b(?:at|@)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|a|p)?(?:\s*o'?\s?clock)?(?=\W)/i.exec(text)) && setTime(m[1], m[2], m[3])) { cut(m[0]); }
		else if ((m = /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=\W)/i.exec(text)) && setTime(m[1], m[2], m[3])) { cut(m[0]); }
		else if ((m = /\b(\d{1,2})(?::(\d{2}))?\s*o'?\s?clock\b/i.exec(text)) && setTime(m[1], m[2], '')) { cut(m[0]); }
		else if ((m = /\b(\d{1,2}):(\d{2})\b/.exec(text)) && setTime(m[1], m[2], +m[1] > 12 ? 'x' : '')) { cut(m[0]); }
		if ((m = /\b(?:in the\s+)?(morning)\b/i.exec(text)) && !time) { time = '9:00 AM'; cut(m[0]); }
		else if ((m = /\b(?:in the\s+)?(afternoon)\b/i.exec(text)) && !time) { time = '2:00 PM'; cut(m[0]); }
		else if ((m = /\b(?:in the\s+)?(evening)\b/i.exec(text)) && !time) { time = '6:00 PM'; cut(m[0]); }
		// --- date ---
		if ((m = new RegExp(pre + '\\b(?:the\\s+)?day after tomorrow\\b', 'i').exec(text))) { due = add(2); cut(m[0]); }
		else if ((m = new RegExp(pre + '\\b(tomorrow|tmrw|tmr|tmw)\\b', 'i').exec(text))) { due = add(1); cut(m[0]); }
		else if ((m = new RegExp(pre + '\\b(today|tonight|this evening)\\b', 'i').exec(text))) { due = T; if (/tonight|evening/i.test(m[1]) && !time) { time = '8:00 PM'; } cut(m[0]); }
		else if ((m = new RegExp(pre + '\\bin\\s+(\\d{1,3}|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(day|week|month)s?\\b', 'i').exec(text))) {
			var nw = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }[m[1].toLowerCase()] || +m[1];
			if (/month/i.test(m[2])) { var dm = new Date(base); dm.setMonth(dm.getMonth() + nw); due = iso(dm); } else { due = add(nw * (/week/i.test(m[2]) ? 7 : 1)); }
			cut(m[0]);
		}
		else if ((m = new RegExp(pre + '\\b(next|this)\\s+(week|month)\\b', 'i').exec(text))) {
			if (/week/i.test(m[2])) { due = /next/i.test(m[1]) ? add(7 - ((base.getDay() + 6) % 7)) : add(Math.max(0, 4 - ((base.getDay() + 6) % 7))); }
			else { var nm = new Date(base.getFullYear(), base.getMonth() + (/next/i.test(m[1]) ? 1 : 0), 1, 12); due = /next/i.test(m[1]) ? iso(nm) : T; }
			cut(m[0]);
		}
		else if ((m = new RegExp(pre + '\\b(?:(next|this)\\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|mon|tues|tue|wed|thurs|thur|thu|fri)\\b\\.?', 'i').exec(text))) {
			var want = DAY[m[2].toLowerCase()], dow = base.getDay(), diff = (want - dow + 7) % 7;
			if (m[1] && /next/i.test(m[1])) { var monOff = (dow + 6) % 7; diff = 7 - monOff + ((want + 6) % 7); }
			else if (diff === 0) { diff = 7; }
			due = add(diff); cut(m[0]);
		}
		else if ((m = new RegExp(pre + '\\b(?:the\\s+)?' + ord + '\\s+of\\s+' + monRe + '(?:,?\\s+(\\d{4}))?\\b', 'i').exec(text))) { due = ymd(m[3] ? +m[3] : base.getFullYear(), MON[m[2].toLowerCase()], +m[1]); if (due) { cut(m[0]); } }
		else if ((m = new RegExp(pre + '\\b' + monRe + '\\s+' + ord + '(?:,?\\s+(\\d{4}))?\\b', 'i').exec(text))) { due = ymd(m[3] ? +m[3] : base.getFullYear(), MON[m[1].toLowerCase()], +m[2]); if (due) { cut(m[0]); } }
		else if ((m = new RegExp(pre + '\\b' + ord + '\\s+' + monRe + '(?:,?\\s+(\\d{4}))?\\b', 'i').exec(text))) { due = ymd(m[3] ? +m[3] : base.getFullYear(), MON[m[2].toLowerCase()], +m[1]); if (due) { cut(m[0]); } }
		else if ((m = new RegExp(pre + '\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?\\b').exec(text))) { var yy = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : base.getFullYear(); due = ymd(yy, +m[1] - 1, +m[2]); if (due) { cut(m[0]); } }
		else if ((m = new RegExp(pre + '\\bthe\\s+' + ord + '\\b(?!\\s*(?:%|minutes?|hours?|pages?))', 'i').exec(text))) {
			var dn = +m[1], cand = new Date(base.getFullYear(), base.getMonth(), dn, 12);
			if (dn >= 1 && dn <= 31) { if (iso(cand) < T) { cand = new Date(base.getFullYear(), base.getMonth() + 1, dn, 12); } due = iso(cand); cut(m[0]); }
		}
		if (time && !due) { due = T; } // a time with no day means today
		text = text.replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim().replace(/^[,;:\-–]\s*|\s*[,;:\-–]$/g, '').replace(/\s+(?:on|by|at|due|for)$/i, '').trim();
		if (!text) { text = String(raw || '').trim(); }
		return { text: text, due: due, time: time };
	}
	function whenLabel(w) { if (!w.due) { return ''; } var d = new Date(w.due + 'T12:00:00'), t = DWDC.today; var day = w.due === t ? 'Today' : w.due === calAdd(t, 1) ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (w.due.slice(0, 4) !== t.slice(0, 4) ? ', ' + w.due.slice(0, 4) : ''); return day + (w.time ? ' · ' + w.time : ''); }
	function isTodoAdd(f) { return !!(f && f.querySelector && f.querySelector('input[name=text]') && (f.matches('.dd-tadd, .dd-padd, .dd-qadd, .dd-tl-add, .dd-hadd, .dwdc-addbar, .dwdc-inlineadd, .dwdc-cardtodo') || /^(pdayadd|todos|ptask)$/.test(f.getAttribute('data-pform') || ''))); }
	// Live: show the date/time found in what you're typing on the form's Date button (or a small hint).
	function whenHint(inp) {
		var f = inp.closest('form'); if (!isTodoAdd(f)) { return; }
		var w = parseWhen(inp.value), lbl = whenLabel(w), btn = f.querySelector('.dd-tdate');
		if (btn) {
			var sp = btn.querySelector('span'); if (!btn.dataset.orig) { btn.dataset.orig = sp.textContent; }
			sp.textContent = lbl || btn.dataset.orig; btn.classList.toggle('auto', !!lbl);
			return;
		}
		var h = f.querySelector('.dd-whenhint'); if (!h) { h = document.createElement('small'); h.className = 'dd-whenhint'; f.appendChild(h); }
		h.textContent = lbl ? '📅 ' + lbl : ''; h.hidden = !lbl;
	}

	/* ================= Zoom invite box (Home, project and client pages) ================= */
	// ids: limit the picker to these projects (client page) or a single fixed project (project page).
	// "Copy onboarding link": sits on its own line under each Send onboarding form button.
	function obCopy() { return DWDC.obLink ? '<span class="dd-obcopy"><button type="button" class="dd-btn secondary sm" data-copy="' + esc(DWDC.obLink) + '" title="' + esc(DWDC.obLink) + '">' + lu('link', 14) + 'Copy onboarding link</button>' + (DWDC.koLink ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(DWDC.koLink) + '" title="' + esc(DWDC.koLink) + '">' + lu('link', 14) + 'Copy Kickoff link</button>' : '') + (DWDC.seoLink ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(DWDC.seoLink) + '" title="' + esc(DWDC.seoLink) + '">' + lu('link', 14) + 'Copy SEO link</button>' : '') + '</span>' : ''; }
	// Project Kickoff form (kickoff.php): for one-off and custom jobs that aren't a new website or a redesign.
	function koBtn(c, cls) { return '<button type="button" class="dd-btn ' + (cls || 'secondary') + '" data-leadinvite="' + c.id + '" data-form="kickoff">' + lu('mail', 14) + 'Send Project Kickoff form</button>'; }
	// Which form to send: two clearly labelled choices, each with its own Send and Copy link buttons.
	function obChoice(c) {
		var resend = c.stage === 'onboarding';
		var copy = function (url, label) { return url ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(url) + '" title="' + esc(url) + '">' + lu('link', 14) + label + '</button>' : ''; };
		return '<div class="dd-obch">'
			+ '<div class="dd-obc"><b>New website or redesign</b><small>Website Onboarding form: their business, pages, content, logo, colors and the sites they like.</small><div class="dd-obc-b">'
			+ '<button type="button" class="dd-btn primary sm" data-leadinvite="' + c.id + '">' + lu('mail', 14) + (resend ? 'Resend' : 'Send') + ' Onboarding form</button>' + copy(DWDC.obLink, 'Copy link') + '</div></div>'
			+ '<div class="dd-obc"><b>Fixes, updates or custom work</b><small>Project Kickoff form: for jobs on an existing site (fixes, new features, taking over or finishing a site): the scope, access and handoff notes.</small><div class="dd-obc-b">'
			+ '<button type="button" class="dd-btn secondary sm" data-leadinvite="' + c.id + '" data-form="kickoff">' + lu('mail', 14) + 'Send Kickoff form</button>' + copy(DWDC.koLink, 'Copy link') + '</div></div>'
			+ (DWDC.seoLink ? '<div class="dd-obc"><b>SEO</b><small>SEO Onboarding form: their services, locations, customers and search terms, competitors, goals, past SEO, reviews and Google access.</small><div class="dd-obc-b">'
			+ '<button type="button" class="dd-btn secondary sm" data-leadinvite="' + c.id + '" data-form="seo">' + lu('mail', 14) + 'Send SEO form</button>' + copy(DWDC.seoLink, 'Copy link') + '</div></div>' : '') + '</div>';
	}
	function zoomBox(key, ids) {
		var MN = DWDC.meetName || 'Zoom', MS = MN === 'Google Meet' ? 'Meet' : MN;
		var title = '<header class="dd-ch2"><span class="dd-lt z">' + lu('video', 16) + '</span><div><h2>' + esc(MN) + ' meeting</h2></div></header>'
			// Quick links to paste into a message: your Zoom room and your Calendly booking page.
			+ '<div class="dd-zcopy">' + (DWDC.zoomLink ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(DWDC.zoomLink) + '" title="' + esc(DWDC.zoomLink) + '">' + lu('copy', 14) + 'Copy ' + MS + ' link</button>' : DWDC.zoomApi ? '<button type="button" class="dd-btn secondary sm" data-zoomlink>' + lu('copy', 14) + 'Copy ' + MS + ' link</button>' : '')
			+ (DWDC.calendly ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(DWDC.calendly) + '" title="' + esc(DWDC.calendly) + '">' + lu('calendar', 14) + 'Copy Calendly link</button>' : '') + '</div>';
		if (!DWDC.zoomReady) { return '<section class="dd-card dd-zoom">' + title + '<div class="dd-zb"><p class="dd-zhelp">Connect ' + esc(MN) + ' once and you can send invites from here.</p><a class="dd-btn secondary" href="#connections">Set up ' + esc(MN) + '</a></div></section>'; }
		var pool = ids ? ids.map(contact).filter(Boolean) : null;
		var leads = pool ? [] : leadList(), act = pool ? [] : by('active').concat(by('hold'), by('limbo'));
		var who = function (c) { var k = clientOf(c); return esc(c.name + (k && k.name !== c.name ? ' · ' + k.name : c.person && c.person !== c.name ? ' · ' + c.person : '')); };
		var sel = (S.zoomSel || {})[key] || (pool && pool.length === 1 ? pool[0].id : '');
		var opt = function (c) { return '<option value="' + c.id + '"' + (+sel === c.id ? ' selected' : '') + '>' + who(c) + '</option>'; };
		var pick = pool && pool.length === 1 ? '<input type="hidden" name="project" value="' + pool[0].id + '">'
			: '<label class="dd-zf"><span>Who</span><span class="dd-isel"><select name="project" data-zsel="' + key + '" required><option value="">Pick a lead or client…</option>'
				+ (pool ? pool.map(opt).join('') : (act.length ? '<optgroup label="Active clients">' + act.map(opt).join('') + '</optgroup>' : '') + (leads.length ? '<optgroup label="Leads">' + leads.map(opt).join('') + '</optgroup>' : ''))
				+ '</select>' + lu('chevron-down', 14) + '</span></label>';
		var R = (S.zoomRes || {})[key];
		var res = R ? '<div class="dd-zres"><p>' + (R.sent ? 'Invite sent to <b>' + esc(R.sent) + '</b>' : 'Meeting ready' + (R.noEmail ? ' · no email on file, send the link yourself' : '')) + (R.when ? ' · ' + esc(R.when) : '') + '</p>'
			+ '<div class="dd-pbtns"><a class="dd-btn primary dd-zjoin" href="' + esc(R.join) + '" target="_blank" rel="noopener" title="Right-click to copy the link">' + lu('play', 14) + 'Join meeting</a><button type="button" class="dd-btn secondary" data-copy="' + esc(R.join) + '">' + lu('link', 14) + 'Copy link</button></div></div>' : '';
		return '<section class="dd-card dd-zoom">' + title + '<form class="dd-zb dd-zform" data-zkey="' + key + '">' + pick
			+ '<label class="dd-zf"><span>When <i>(leave empty to start now)</i></span><span class="dd-isel dd-dtw"><input type="datetime-local" name="when">' + lu('chevron-down', 14) + '</span></label>'
			+ '<button class="dd-btn primary dd-zgo">' + lu('mail', 14) + 'Send ' + MS + ' invite</button></form>' + res + '</section>';
	}

	/* ================= Get reviews (design 8a) ================= */
	function revUpSaved() { try { return JSON.parse(ddGet('dreamdesk-rev-upwork', '{}')) || {}; } catch (e) { return {}; } }
	function ddReviews() {
		S.revSel = S.revSel || {};
		var lastDone = {}, lastProj = {};
		S.clients.forEach(function (k) {
			var done = projectsOf(k.id).filter(function (c) { return c.list === 'complete'; }).sort(function (a, b) { return (doneDate(b) || '') < (doneDate(a) || '') ? -1 : 1; });
			if (done.length) { lastDone[k.id] = doneDate(done[0]) || ''; lastProj[k.id] = done[0]; }
		});
		var all = S.clients.filter(function (k) { return lastProj[k.id]; }).sort(function (a, b) { return lastDone[a.id] !== lastDone[b.id] ? (lastDone[a.id] < lastDone[b.id] ? 1 : -1) : a.name.localeCompare(b.name); });
		var q = String(S.revQ || '').toLowerCase().trim(), chip = S.revChip || 'all';
		var asked = function (k) { return !!k.review_sent; };
		var cnt = { all: all.length, not: all.filter(function (k) { return !asked(k) && revEmail(k); }).length, asked: all.filter(asked).length, up: all.filter(revUp).length, none: all.filter(function (k) { return !revEmail(k); }).length };
		var list = all.filter(function (k) {
			if (chip === 'not' && (asked(k) || !revEmail(k))) { return false; }
			if (chip === 'asked' && !asked(k)) { return false; }
			if (chip === 'up' && !revUp(k)) { return false; }
			if (chip === 'none' && revEmail(k)) { return false; }
			return !q || [k.name, revEmail(k), lastProj[k.id] ? lastProj[k.id].name : ''].join(' ').toLowerCase().indexOf(q) > -1;
		});
		var pages = Math.max(1, Math.ceil(list.length / REV_PER)), pg = Math.min(Math.max(1, S.revPage || 1), pages);
		var rows = list.slice((pg - 1) * REV_PER, pg * REV_PER);
		var sel = Object.keys(S.revSel).filter(function (k) { return S.revSel[k]; }), nSel = sel.length;
		var pageIds = rows.filter(function (k) { return revEmail(k); }).map(function (k) { return k.id; });
		var onN = pageIds.filter(function (id) { return S.revSel[id]; }).length, hstate = !onN ? '' : onN === pageIds.length ? ' on' : ' some';
		var c = function (k, l, n) { return '<button type="button" class="dd-chip' + (chip === k ? ' on' : '') + '" data-revchip="' + k + '">' + l + ' <em>' + n + '</em></button>'; };
		var tools = '<div class="dd-stools"><label class="dd-input">' + lu('search') + '<input type="search" data-revq placeholder="Search clients…" value="' + esc(S.revQ || '') + '" autocomplete="off" data-lpignore="true" data-1p-ignore></label><span class="dd-chipdiv"></span>'
			+ '<div class="dd-schips">' + c('all', 'All', cnt.all) + c('not', 'Not asked', cnt.not) + c('asked', 'Asked', cnt.asked) + c('up', 'Upwork', cnt.up) + c('none', 'No email', cnt.none) + '</div><span class="dd-sp"></span>'
			+ '<a class="dd-btn ghost" href="' + esc(DWDC.api + '/reviews/preview?_wpnonce=' + DWDC.nonce) + '" target="_blank" rel="noopener">' + lu('mail', 14) + 'Preview email</a><a class="dd-btn ghost" href="' + esc(DWDC.api + '/reviews/preview?upwork=1&_wpnonce=' + DWDC.nonce) + '" target="_blank" rel="noopener">With Upwork</a></div>';
		var head = '<div class="dd-rvrow head"><span><button type="button" class="dd-cb' + hstate + '" data-rvall aria-label="Select page">' + (hstate === ' some' ? '<i class="minus"></i>' : TD_CHECK) + '</button></span><span>Client</span><span>Project</span><span>Email</span><span>Upwork</span><span>Review request</span><span></span></div>';
		var body = rows.length ? rows.map(function (k) {
			var em = revEmail(k), on = !!S.revSel[k.id], up = revUp(k), p = lastProj[k.id];
			return '<div class="dd-rvrow' + (on ? ' sel' : '') + '">'
				+ '<span>' + (em ? '<button type="button" class="dd-cb' + (on ? ' on' : '') + '" data-rvpick="' + k.id + '" aria-label="Select ' + esc(k.name) + '">' + TD_CHECK + '</button>' : '<i class="dd-cb none" title="Add an email first"></i>') + '</span>'
				+ '<span class="cl"><a href="#cl/' + k.id + '">' + esc(k.name) + '</a></span>'
				+ '<span class="pj">' + (p ? '<a href="#client/' + p.id + '">' + esc(p.name === k.name ? '—' : p.name) + '</a>' : '<i>—</i>') + '<small>Finished ' + fmt(lastDone[k.id], true) + '</small></span>'
				+ '<span class="em">' + (em ? esc(em) : '<i>No email on file · </i><a href="#cl/' + k.id + '">Add email</a>') + '</span>'
				+ '<span><button type="button" class="dd-upchip' + (up ? ' on' : '') + '" data-revupt="' + k.id + '" title="Upwork client: the email also asks for Upwork feedback">' + (up ? lu('check', 12) : '<i></i>') + 'Upwork</button></span>'
				+ '<span class="rq">' + (!em ? '<i>—</i>' : k.review_sent ? 'Asked ' + fmt(String(k.review_sent).slice(0, 10), true) : '<i>Not asked yet</i>') + '</span>'
				+ '<span class="acts">' + (em ? '<button type="button" class="dd-ibtn sm" data-askreview="' + k.id + '" title="Send the review request to ' + esc(k.name) + '">' + lu('mail', 15) + '</button>' : '') + '<a class="dd-ibtn sm" href="#cl/' + k.id + '" title="Open client">' + lu('chevron-right', 15) + '</a></span></div>';
		}).join('') : '<div class="dd-emptyst"><b>No clients match</b><button type="button" class="dd-lnk" data-revreset>Clear filters</button></div>';
		var from = list.length ? (pg - 1) * REV_PER + 1 : 0, to = Math.min(pg * REV_PER, list.length);
		var foot = '<div class="dd-rvfoot">' + (nSel ? '<b>' + nSel + ' selected</b><button type="button" class="dd-btn primary sm" data-revsend>' + lu('mail', 14) + 'Send review request</button><button type="button" class="dd-btn ghost sm" data-revmark>Mark as asked</button><button type="button" class="dd-btn ghost sm" data-revclear>Clear</button>' : '<span>Showing ' + from + '–' + to + ' of ' + list.length + '</span>')
			+ '<span class="dd-sp"></span><span>' + from + '–' + to + ' of ' + list.length + '</span><button type="button" class="dd-ibtn sm dd-pgb"' + (pg > 1 ? ' data-revpage="' + (pg - 1) + '"' : ' disabled') + ' aria-label="Previous page">' + lu('chevron-right', 15).replace('<svg', '<svg style="transform:rotate(180deg)"') + '</button><button type="button" class="dd-ibtn sm dd-pgb"' + (pg < pages ? ' data-revpage="' + (pg + 1) + '"' : ' disabled') + ' aria-label="Next page">' + lu('chevron-right', 15) + '</button></div>';
		return '<div class="dd-btop"><h1>Get reviews <em>' + (cnt.not ? all.length + ' finished projects' : 'All finished projects have been asked') + '</em></h1></div>'
			+ revChecklist() + '<section class="dd-card dd-rvcard">' + tools + head + body + foot + '</section>';
	}
	// Has this project's review request been done? Its own tick wins; otherwise the client being asked on or after it finished counts.
	function revDone(c) {
		var rd = c.review_done || '';
		if (rd === 'no') { return ''; }
		if (rd) { return rd; }
		var k = clientOf(c), rs = k && k.review_sent ? String(k.review_sent).slice(0, 10) : '';
		return rs && rs >= (doneDate(c) || '') ? rs : '';
	}
	// Checklist: projects finished in the last 3 months, newest first, each with a tick to confirm the review request went out.
	function revChecklist() {
		var cut = new Date(Date.now() - 92 * 864e5).toISOString().slice(0, 10);
		var L = S.contacts.filter(function (c) { return c.list === 'complete' && (doneDate(c) || '') >= cut; }).sort(function (a, b) { return (doneDate(b) || '') < (doneDate(a) || '') ? -1 : 1; });
		if (!L.length) { return ''; }
		var nDone = L.filter(function (c) { return revDone(c); }).length, hide = !!S.revHideDone;
		var rows = L.filter(function (c) { return !hide || !revDone(c); }).map(function (c) {
			var d = revDone(c), k = clientOf(c), kn = k ? k.name : '';
			return '<div class="dd-rvck' + (d ? ' done' : '') + '"><button type="button" class="dd-cb' + (d ? ' on' : '') + '" data-rvdone="' + c.id + '" aria-label="' + (d ? 'Mark not done: ' : 'Mark done: ') + esc(c.name) + '">' + TD_CHECK + '</button>'
				+ '<span class="nm"><a href="#client/' + c.id + '">' + esc(c.name) + '</a>' + (kn && kn !== c.name ? '<small>' + esc(kn) + '</small>' : '') + '</span>'
				+ '<span class="dt">Finished ' + fmt(doneDate(c), true) + '</span>'
				+ '<span class="st">' + (d ? lu('check', 12) + 'Done ' + fmt(d, true) : '<i>Not yet</i>') + '</span></div>';
		}).join('') || '<p class="dd-help">All done 🎉</p>';
		return '<section class="dd-card dd-rvcl"><div class="dd-rvcl-h"><h2>' + lu('check', 18) + 'Review requests · last 3 months</h2><span class="dd-sp"></span><b>' + nDone + ' of ' + L.length + ' done</b>'
			+ '<button type="button" class="dd-btn ghost sm" data-rvhide>' + (hide ? 'Show all' : 'Hide done') + '</button></div>' + rows + '</section>';
	}

	/* ---------- shell ---------- */
	// Phone / app only: a sticky tab bar at the bottom (hidden on desktop by CSS).
	function tabBar(r) {
		var pers = r.view === 'personal', a = r.arg || '';
		var a2 = r.view + (r.arg ? '/' + r.arg : '');
		var tabs = [['home', 'home', 'Home', 'c1', r.view === 'home'], ['todos', 'todo', 'To-Dos', 'c4', r.view === 'todos' || a2 === 'personal/todo' || a2 === 'personal/calendar'], ['projects/active', 'brief', 'Projects', 'c0', ['projects', 'client', 'leads', 'onboarding', 'clients', 'cl', 'hosting'].indexOf(r.view) > -1], ['money', 'dollar', 'Money', 'c3', r.view === 'money' || r.view === 'income' || (pers && a !== 'todo' && a !== 'calendar')]];
		if (window.innerWidth > 768) { return ''; }
		return '<nav class="dwdc-tabbar t4" aria-label="Quick menu" style="position:fixed;left:0;right:0;bottom:0;z-index:9990">' + tabs.map(function (x) { return '<a class="' + x[3] + (x[4] ? ' on' : '') + '" href="#' + x[0] + '">' + ic(x[1], 20) + '<span>' + x[2] + '</span></a>'; }).join('') + '</nav>';
	}
	function sidebar(r) {
		var cur = r.view === 'client' || r.view === 'cl' ? S.back : r.view + (r.arg ? '/' + r.arg : '');
		var nav = function (h, icon, label, count) {
			var on = cur === h || (h === 'projects/active' && (cur === 'projects' || cur === 'projects/all'));
			return '<a class="dwdc-nav' + (on ? ' on' : '') + '" href="#' + h + '">' + ic(icon) + '<span>' + label + '</span>' + (count ? '<b>' + count + '</b>' : '') + '</a>';
		};
		var proj = S.contacts.filter(isProject);
		return '<aside class="dwdc-side">'
			+ '<a class="dwdc-brand" href="#home"><span class="dwdc-mark"><img src="' + esc(DWDC.mark) + '" alt=""></span><span><strong>Dream Desk</strong><small>Dream Web Digital</small></span></a>'
			+ (true ? '' : '<label class="dwdc-ssearch">' + ic('search', 16) + '<input type="search" placeholder="Search..." value="' + esc(S.q) + '"><kbd>Ctrl K</kbd></label>')
			+ '<nav>' + nav('home', 'home', 'Home')
			+ '<div class="dwdc-navh"><i class="b1"></i>Plan</div>' + nav('personal/calendar', 'clock', 'Calendar & To-Dos', openTasks().length + (S.pers ? S.pers.todos.filter(function (x) { return !x.done && !x.gevent && !((x.source === 'Fitness' || x.source === 'Travel') && x.due > DWDC.today); }).length : 0)) + nav('mindfulness', 'todo', 'Mindfulness') + nav('fitness', 'todo', 'Fitness') + nav('goals', 'todo', 'Goals')
			+ '<div class="dwdc-navh"><i class="b1"></i>Projects</div>'
			+ nav('projects/active', 'bolt', 'Active', by('active').length) + nav('leads', 'user', 'Leads', leadList().length) + nav('onboarding', 'filter', 'Onboarding', onboardList().length)
			+ nav('projects/paused', 'pause', 'Paused', by('hold').length + by('limbo').length) + nav('projects/complete', 'done', 'Completed', by('complete').length)
			+ '<div class="dwdc-navh"><i class="b2"></i>Clients</div>'
			+ nav('clients', 'users', 'All Clients', S.clients.length) + nav('hosting', 'server', 'Hosting', hosting().length) + nav('reviews', 'mail', 'Get Reviews')
			+ '<div class="dwdc-navh fin"><i class="b4"></i>Money</div>' + nav('income', 'dollar', 'Income Overview') + nav('money', 'dollar', 'Business Revenue') + nav('personal/spending', 'card', 'Spending') + nav('personal/bills', 'refresh', 'Bills &amp; Subscriptions') + nav('personal/suggestions', 'bolt', 'Suggestions')
			+ '<div class="dwdc-navh"><i class="b3"></i>Settings</div>' + nav('connections', 'link', 'Connections')
			+ '<a class="dwdc-nav" href="' + esc(DWDC.wp) + '">' + ic('wp') + '<span>Website (WordPress)</span></a>'
			+ '</nav><a class="dwdc-me" href="' + esc(DWDC.logout) + '" title="Sign out"><span class="dwdc-me-av">MT</span><span><strong>' + esc(DWDC.user || 'Michael Tarr') + '</strong><small>Owner · Sign out</small></span>' + ic('logout', 17) + '</a></aside>';
	}
	function top(r, t) {
		var SEC = { Projects: 'projects/active', Project: 'projects/active', Clients: 'clients', Client: 'clients', Finances: 'money', Money: 'money', Plan: 'todos', Settings: 'connections', 'Website Hosted': 'hosting', Search: 'home' };
		var page = [t[1], t[2]].filter(Boolean).join(' ').toLowerCase().replace(/(^|\s)\S/g, function (m) { return m.toUpperCase(); });
		var crumb = r.view === 'home'
			? '<a href="#home">Dream Desk</a><span aria-hidden="true">/</span><strong>' + esc(t[0]) + '</strong>'
			: '<a href="#' + (SEC[t[0]] || 'home') + '">' + esc(t[0] || 'Dream Desk') + '</a><span aria-hidden="true">/</span><strong>' + esc(page) + '</strong>';
		var plus = ic('plus', 14), menuOpen = !!S.newOpen;
		if (r.view === 'client') { // project page: back link, search, New (no big title)
			var bk = { home: 'Home', leads: 'Leads', forms: 'Form entries', todos: 'To-dos', hosting: 'Hosting', projects: 'Projects', clients: 'Clients', archive: 'Archive', search: 'Search', onboarding: 'Onboarding', cl: 'Client' }[(S.back || 'projects').split('/')[0]] || 'Projects';
			return '<header class="dwdc-ph pv3-tb" data-view="client"><button class="dwdc-burger" data-menu aria-label="Menu">' + ic('menu', 20) + '</button>'
				+ '<a class="pv3-back" href="#' + (S.back || 'projects/active') + '">' + ic('left', 14) + bk + '</a>'
				+ '<label class="dwdc-ssearch dwdc-ph-search">' + ic('search', 16) + '<input type="search" name="dwdc-find" placeholder="Search clients…" aria-label="Search clients" value="" autocomplete="off" readonly data-lpignore="true" data-1p-ignore data-form-type="other"><kbd>Ctrl K</kbd></label>'
				+ '<span class="dwdc-ph-sp"></span>' + newMenu() + '</header>';
		}
		return '<header class="dwdc-ph" data-view="' + r.view + '">'
			+ '<div class="dwdc-ph-id"><button class="dwdc-burger" data-menu aria-label="Menu">' + ic('menu', 20) + '</button><div>'
			+ '<p class="dwdc-ph-crumb">' + crumb + '</p>'
			+ '<h1 class="dwdc-ph-title">' + esc(t[1]) + (t[2] ? (t[1] ? ' ' : '') + '<b>' + esc(t[2]) + '</b>' : '') + '</h1></div></div>'
			+ (r.view === 'personal' ? '</header>' : '<div class="dwdc-ph-tools">'
			+ '<label class="dwdc-ssearch dwdc-ph-search">' + ic('search', 16) + '<input type="search" name="dwdc-find" placeholder="Search clients…" aria-label="Search clients" value="" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" readonly data-lpignore="true" data-1p-ignore data-form-type="other"><kbd>Ctrl K</kbd></label>'
			+ '<span class="dwdc-ph-sp"></span>'
			+ (r.view === 'client' ? '' : '<div class="dwdc-ph-menu' + (menuOpen ? ' open' : '') + '"><button class="dwdc-ph-btn outline" type="button" data-newmenu aria-haspopup="menu" aria-expanded="' + menuOpen + '">' + plus + 'New' + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>'
			+ '<ul role="menu"><li><button role="menuitem" type="button" data-act="job">' + plus + 'Project</button></li><li><button role="menuitem" type="button" data-act="newclient">' + plus + 'Client</button></li><li><button role="menuitem" type="button" data-act="hosting">' + plus + 'Website Hosting</button></li></ul></div>'
			+ (r.view === 'money' ? '<button class="dwdc-ph-btn coral" type="button" data-refresh' + (S.refreshRes && S.refreshRes.busy ? ' disabled' : '') + '>' + ic('refresh', 14) + (S.refreshRes && S.refreshRes.busy ? 'Updating…' : '<span class="lg">Update Finances</span><span class="sm">Update</span>') + '</button>' : '')
			+ '<button class="dwdc-ph-btn primary" type="button" data-act="pay">' + ic('card', 14) + '<span class="lg">Log Payment</span><span class="sm">Payment</span></button>')
			+ '</div></header>');
	}

	function syncWpMenu(r) {
		document.body.classList.remove('dwd-pmode'); // one menu now (no Personal mode)
		if (r.view === 'personal' && S.pers) {
			var pc = { 'personal/todo': S.pers.todos.filter(function (x) { return !x.done; }).length, 'personal/done': S.pers.todos.filter(function (x) { return x.done; }).length, 'personal/bills': S.pers.bills.filter(function (b) { var n = billNext(b); return !n.paid && n.due <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); }).length };
			Object.keys(pc).forEach(function (h) { var li = document.getElementById('dwd-dd-' + h.replace('/', '-')); if (!li) { return; } var nm = li.querySelector('.wp-menu-name'), b = nm && nm.querySelector('.dwdc-mcount'); if (!nm) { return; } if (!b) { b = document.createElement('span'); b.className = 'dwdc-mcount'; nm.appendChild(b); } b.textContent = pc[h]; });
		}
		var menu = document.getElementById('adminmenu');
		if (!menu) { return; }
		var cur = r.view === 'client' || r.view === 'cl' ? S.back : r.view + (r.arg ? '/' + r.arg : '');
		if (cur === 'projects' || cur === 'projects/all') { cur = 'projects/active'; }
		var counts = { todos: openTasks().length + (S.pers ? S.pers.todos.filter(function (x) { return !x.done && !x.gevent && !((x.source === 'Fitness' || x.source === 'Travel') && x.due > DWDC.today); }).length : 0), 'projects/paused': by('hold').length + by('limbo').length, 'projects/active': by('active').length, 'projects/hold': by('hold').length, 'projects/limbo': by('limbo').length, 'projects/complete': by('complete').length, onboarding: onboardList().length, hosting: hosting().length, leads: leadList().length, clients: S.clients.length };
		var home = document.getElementById('toplevel_page_client-desk');
		if (home) { var onHome = cur === 'home' || cur === ''; home.classList.toggle('current', onHome); home.classList.toggle('wp-has-current-submenu', onHome); var ha = home.querySelector('a.menu-top'); if (ha) { ha.classList.toggle('current', onHome); ha.classList.toggle('wp-has-current-submenu', onHome); } }
		menu.querySelectorAll('li.dwd-dd').forEach(function (li) {
			var a = li.querySelector('a'); if (!a) { return; }
			var h = (a.getAttribute('href') || '').split('#')[1] || '';
			var on = h === cur;
			li.classList.toggle('current', on); a.classList.toggle('current', on);
			var name = a.querySelector('.wp-menu-name'), b = a.querySelector('.dwdc-mcount');
			if (counts[h] !== undefined && name) { if (!b) { b = document.createElement('span'); b.className = 'dwdc-mcount'; name.appendChild(b); } b.textContent = counts[h]; b.hidden = !counts[h]; }
			if (on) { var sec = li.previousElementSibling; while (sec && !sec.classList.contains('dwd-msec')) { sec = sec.previousElementSibling; } if (sec && sec.classList.contains('dwd-closed')) { sec.click(); } }
		});
	}
	// Projects box on Home: show only the rows that fit beside the other boxes; the rest are one click away.
	function fitProjects() {
		var wrap = app.querySelector('.dwdc-pl-wrap'); if (!wrap) { return; }
		var rows = [].slice.call(wrap.querySelectorAll('.dwdc-pl-row')), h = wrap.clientHeight, shown = 0;
		// All rows stay in the list (it scrolls); just count how many fit for the "View all" link.
		rows.forEach(function (r) { r.style.display = ''; if (r.offsetTop + r.offsetHeight <= h + 1) { shown++; } });
		var all = app.querySelector('[data-plall]');
		if (all) { all.closest('footer').style.display = rows.length > shown ? '' : 'none'; }
	}
	window.addEventListener('resize', function () { fitProjects(); });
	// On phones every table becomes stacked cards; each cell gets its column name as a small label.
	function labelTables() {
		app.querySelectorAll('.dwdc-tbl').forEach(function (tb) {
			var head = tb.querySelector('.dwdc-grid.head'); if (!head) { return; }
			var names = [].map.call(head.children, function (h) { return h.textContent.trim(); });
			tb.querySelectorAll('.dwdc-grid.row').forEach(function (row) {
				[].forEach.call(row.children, function (cell, i) { if (names[i] && i > 0) { cell.setAttribute('data-l', names[i]); } });
			});
		});
	}
	function render(anim) {
		if (S.flagOpen) { setTimeout(placeFlagMenu, 0); }
		var r = route(), t = (TITLES[r.view] || ['', '', '']).slice(), body;
		if (r.view === 'home') { t[0] = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
		if (r.view === 'projects') {
			var pl = { active: ['Active', 'Projects'], paused: ['Paused', 'Projects'], limbo: ['Limbo', 'Projects'], hold: ['On Hold', 'Projects'], complete: ['Completed', 'Projects'] }[r.arg];
			if (pl) { t = ['Projects', pl[0], pl[1]]; }
		}
		if (r.view === 'personal') { t = [['todo', 'calendar', 'done'].indexOf(r.arg) > -1 ? 'Plan' : 'Money'].concat(!r.arg ? ['Personal', 'Dashboard'] : { finances: ['Money In &', 'Out'], bills: ['Bills &', 'Subscriptions'], done: ['Completed', 'To-Dos'], calendar: ['', 'Calendar'], spending: ['', 'Spending'], suggestions: ['', 'Suggestions'], subs: ['', 'Subscriptions'] }[r.arg] || ['My', 'To-Dos']); if (!r.arg) { t = ['Personal', 'Personal', 'Dashboard']; } }
		if (r.view === 'client') {
			var c = contact(r.id), words = String(c ? c.name : 'Project').split(' ');
			t = ['Project', words.slice(0, Math.max(1, words.length - 1)).join(' '), words.length > 1 ? words[words.length - 1] : ''];
			body = clientView(r.id);
		} else if (r.view === 'host') {
			var hc = contact(r.id);
			t = ['Website Hosted', '', hc ? (site(hc) || hc.name) : 'Website'];
			body = hostView(r.id);
		} else if (r.view === 'cl') {
			var k = clientRec(r.id), kw = String(k ? k.name : 'Client').split(' ');
			t = ['Client', kw[0], kw.slice(1).join(' ')];
			body = personView(r.id);
		} else {
			body = r.view === 'personal' ? (r.arg === 'spending' ? personalView(r) + '<h2 class="dwdc-sech">Money in &amp; out (logged by hand)</h2>' + personalView({ view: 'personal', arg: 'finances' }) : r.arg === 'bills' ? ddBills() : r.arg === 'suggestions' ? ddSuggest() : r.arg === 'calendar' ? personalView(r) + '<div class="dd-caltodos" id="todos">' + ddTodos() + '</div>' : personalView(r)) : ({ home: ddHome, clients: ddClients, projects: projectsView, leads: leadsList, onboarding: onboardView, todos: ddTodos, goals: goalsView, mindfulness: mindView, fitness: fitView, travel: travelView, connections: connectionsView, hosting: hostingView, money: moneyView, income: incomeView, reviews: ddReviews, claude: ddClaude, archive: archiveView, search: searchView }[r.view] || home)();
		}
		app.setAttribute('data-view', r.view);
		app.classList.add('dd');
		app.classList.toggle('dd-rail', ddGet('dreamdesk-sidebar', 'expanded') === 'rail');
		if (S.prev !== r.view + r.arg) { document.body.classList.remove('dd-menu-open'); S.meOpen = false; S.flagOpen = 0; }
		app.innerHTML = ddSide(r) + '<div class="dd-shade" data-ddmenu></div><div class="dd-col">' + ddTop(r, t) + '<main class="dwdc-main dd-main"><div class="dwdc-screen' + (anim ? ' in' : '') + '">' + appBanner() + ddHead(r, t) + body + '</div></main></div>' + modal();
		S.prev = r.view + r.arg;
		syncWpMenu(r);
		if (r.view === 'client') { pboxDecorate(r.id); }
		fitProjects();
		labelTables();
		calScroll();
		if (S.calFocus) { S.calFocus = false; var qa = app.querySelector('.dd-qadd input[name=text]'); if (qa && window.innerWidth > 1100) { qa.focus(); } }
		if (S.focusSearch) { var q = app.querySelector('.dwdc-ssearch input'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } S.focusSearch = false; }
		if (S.cardTodo) { var ti = app.querySelector('.dwdc-cardtodo input'); if (ti) { ti.focus(); } }
	}

	/* ---------- Money: where the money came from ---------- */
	function busyMonths(MY, ylist) {
		var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
		var all = [];
		ylist.forEach(function (y) { (MY[y].m || []).forEach(function (v) { all.push(Math.max(0, +v || 0)); }); });
		var mx = Math.max.apply(null, all.concat([1]));
		var k = function (v) { return v >= 1000 ? '$' + (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : '$' + Math.round(v); };
		var head = '<div class="dwdc-bm-row head"><span></span>' + MN.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '<span>Best month</span></div>';
		var rows = ylist.map(function (y) {
			var m = (MY[y].m || []).map(function (v) { return Math.max(0, +v || 0); });
			var top = m.indexOf(Math.max.apply(null, m)), tot = m.reduce(function (a, b) { return a + b; }, 0);
			return '<div class="dwdc-bm-row"><b class="dwdc-bm-y">' + y + '</b>' + m.map(function (v, i) {
				var h = v ? Math.max(3, Math.round(v / mx * 100)) : 0, best = i === top && v;
				return '<div class="dwdc-bm-c' + (best ? ' best' : '') + '" data-month="' + y + '-' + ('0' + (i + 1)).slice(-2) + '" role="button" tabindex="0" title="' + MN[i] + ' ' + y + ': ' + money(v) + ' · click to see every payment">' + (best ? '<em>' + k(v) + '</em>' : '') + '<i style="height:' + h + '%"></i></div>';
			}).join('') + '<div class="dwdc-bm-best">' + (m[top] ? '<b>' + MN[top] + '</b><span>' + money(m[top]) + ' · ' + Math.round(m[top] / Math.max(1, tot) * 100) + '% of the year</span>' : '—') + '</div></div>';
		}).join('');
		return rows ? '<div class="dwdc-bm">' + head + rows + '</div>' : emptyRow('No dated payments yet.');
	}

	function connSummary() {
		var C = S.costs || {}, t = 0, q = 0;
		Object.keys(C).forEach(function (y) { t += C[y].connects; q += C[y].qty; });
		return t ? money(t) + ' spent · ' + q.toLocaleString() + ' Connects' : '';
	}
	function connectsCard(MY) {
		var C = S.costs || {}, years = Object.keys(C).sort().reverse();
		if (!years.length) { return emptyRow('No Connects spending imported yet.'); }
		var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
		var sel = S.cYear && C[S.cYear] ? S.cYear : 'all';
		var nowY = DWDC.today.slice(0, 4), nowM = +DWDC.today.slice(5, 7);
		var monthsIn = function (y) { // months that count toward the average: from the first purchase month (first year) to now (this year)
			var first = years[years.length - 1], m = C[y].m, start = 0, end = 11;
			if (y === first) { start = m.findIndex(function (v) { return v > 0; }); if (start < 0) { start = 0; } }
			if (y === nowY) { end = nowM - 1; }
			return Math.max(1, end - start + 1);
		};
		var pick = sel === 'all' ? years : [sel];
		var spent = 0, qty = 0, buys = 0, mem = 0, months = 0, earned = 0;
		pick.forEach(function (y) { var o = C[y]; spent += o.connects; qty += o.qty; buys += o.buys; mem += o.membership; months += monthsIn(y); earned += MY[y] ? (+MY[y].Upwork || 0) : 0; });
		var kpi = function (l, v, sub) { return '<div class="dwdc-ckpi"><small>' + l + '</small><strong>' + v + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; };
		var chips = '<div class="dwdc-cchips"><button class="dwdc-fchip' + (sel === 'all' ? ' on' : '') + '" data-cyear="all">All years</button>' + years.map(function (y) { return '<button class="dwdc-fchip' + (sel === y ? ' on' : '') + '" data-cyear="' + y + '">' + y + '</button>'; }).join('') + '</div>';
		// bars: by month for one year, by year for all years
		var bars;
		if (sel === 'all') {
			var vals = years.slice().reverse().map(function (y) { return { l: y, v: C[y].connects, t: C[y].qty.toLocaleString() + ' Connects' }; });
			var mx = Math.max.apply(null, vals.map(function (x) { return x.v; }).concat([1]));
			bars = '<div class="dwdc-cbars yrs">' + vals.map(function (x) { return '<div class="dwdc-busy-col" title="' + x.l + ': ' + money(x.v) + ' · ' + x.t + '"><b>' + money(x.v) + '</b><i style="height:' + Math.max(4, Math.round(x.v / mx * 100)) + '%"></i><small>' + x.l + '</small></div>'; }).join('') + '</div>';
		} else {
			var o = C[sel], mx2 = Math.max.apply(null, o.m.concat([1])), top = o.m.indexOf(Math.max.apply(null, o.m));
			bars = '<div class="dwdc-cbars">' + o.m.map(function (v, i) { return '<div class="dwdc-busy-col' + (i === top && v ? ' top' : '') + '" title="' + MN[i] + ' ' + sel + ': ' + money(v) + ' · ' + (o.mq[i] || 0).toLocaleString() + ' Connects"><b>' + (v ? money(v) : '') + '</b><i style="height:' + (v ? Math.max(4, Math.round(v / mx2 * 100)) : 0) + '%"></i><small>' + MN[i] + '</small></div>'; }).join('') + '</div>';
		}
		var rows = years.map(function (y) {
			var o = C[y], up = MY[y] ? (+MY[y].Upwork || 0) : 0, mi = monthsIn(y), tm = o.m.indexOf(Math.max.apply(null, o.m));
			return '<tr><td><b>' + y + '</b></td><td>' + money(o.connects) + '</td><td>' + o.qty.toLocaleString() + '</td><td>' + money(o.connects / mi) + '</td><td>' + (o.m[tm] ? MN[tm] + ' · ' + money(o.m[tm]) : '—') + '</td><td>' + (o.membership ? money(o.membership) : '—') + '</td><td>' + money(up) + '</td><td class="g">' + (o.connects ? '$' + (up / o.connects).toFixed(0) : '—') + '</td></tr>';
		}).join('');
		return chips
			+ '<div class="dwdc-ckpis">'
			+ kpi('Spent on Connects', money(spent), buys + ' purchases')
			+ kpi('Connects bought', qty.toLocaleString(), qty ? '$' + (spent / qty).toFixed(2) + ' each' : '')
			+ kpi('Average per month', money(spent / Math.max(1, months)), months + ' month' + (months === 1 ? '' : 's'))
			+ kpi('Average per year', money(spent / pick.length), pick.length + ' year' + (pick.length === 1 ? '' : 's'))
			+ kpi('Membership fees', money(mem), 'Freelancer Plus')
			+ kpi('Earned per $1 on Connects', spent ? '$' + (earned / spent).toFixed(0) : '—', money(earned) + ' from Upwork')
			+ '</div>'
			+ '<div class="dwdc-ctbl"><table><thead><tr><th>Year</th><th>Connects spend</th><th>Connects</th><th>Avg / month</th><th>Biggest month</th><th>Membership</th><th>Upwork earned</th><th>Per $1</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
			+ '<p class="dwdc-mutp sm">From your Upwork transaction history. Upwork earned is after fees. "Per $1" is how much Upwork paid you for every dollar spent on Connects that year.</p>';
	}
	function trendsBox() {
		var T = S.trends;
		if (!T || !T.items) { return emptyRow('Checking your numbers…'); }
		var icon = { up: '▲', down: '▼', flat: '●', info: '●' };
		var next = new Date(DWDC.today + 'T12:00:00'); do { next.setDate(next.getDate() + 1); } while (next.getDay() !== 1);
		return '<ul class="dwdc-trends">' + T.items.map(function (x) {
			return '<li class="' + x.tone + (x.alert ? ' alert' : '') + '"><i>' + icon[x.tone] + '</i><span>' + esc(x.text) + '</span></li>';
		}).join('') + '</ul>'
			+ '<p class="dwdc-trends-foot">Checked ' + fmt(T.generated) + ' · next check Monday, ' + fmt(next.toISOString().slice(0, 10)) + ' · <button class="dwdc-lnk sm2" data-trendsnow>Check now</button></p>'
			+ '<p class="dwdc-mutp sm">Bold lines are big moves (about 20% or more, or a long downward slide). When one shows up, you get an email.</p>';
	}
	/* ---------- Connections: Stripe & PayPal live sync, Upwork CSV import ---------- */
	function connCard() {
		if (!S.sync) { if (!S.syncLoading) { S.syncLoading = true; api('/sync').then(function (x) { S.sync = x; S.syncLoading = false; render(); }).catch(function () { S.syncLoading = false; }); } return emptyRow('Loading…'); }
		var X = S.sync, U = S.upRes;
		var st = function (ok, last) { return '<span class="dwdc-conn-st ' + (ok ? 'on' : 'off') + '">' + (ok ? 'Connected' : 'Not set up') + '</span>' + (last ? '<small class="dwdc-conn-last">Last payment synced ' + fmt(String(last).slice(0, 10), true) + '</small>' : ''); };
		var copy = function (u) { return '<div class="dwdc-conn-url"><code>' + esc(u) + '</code><button class="dwdc-lnk sm2" data-copy="' + esc(u) + '">Copy</button></div>'; };
		var pick = function () { return '<option value="">Pick the project…</option>' + S.contacts.filter(function (c) { return c.list !== 'archive'; }).sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { var k = clientOf(c); return '<option value="' + c.id + '">' + esc(c.name + (k && k.name !== c.name ? ' (' + k.name + ')' : '')) + '</option>'; }).join(''); };
		var FL = X.upwork.files || [];
		var ginOk = !!(S.meet && S.meet.fresh), ginAt = S.meet && S.meet.at ? new Date(String(S.meet.at).replace(' ', 'T')) : null;
		var gin = '<div class="dwdc-conn"><h3>' + ic('mail', 15) + ' Google inbox &amp; calendar<span class="dwdc-conn-st ' + (ginOk ? 'on' : 'off') + '">' + (ginOk ? 'Connected' : (S.meet && S.meet.at ? 'Stopped syncing' : 'Not set up')) + '</span></h3>' + (ginAt ? '<small class="dwdc-conn-last">Last synced ' + ginAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + ginAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '</small>' : '') + '<p>Brings in booked calls, Upwork client messages and hires every 15 minutes.</p><button type="button" class="dwdc-btn2 sm" data-meetconnect>' + (S.meet && S.meet.fresh ? 'Show the script' : 'Connect Google') + '</button></div>';
		var up = '<div class="dwdc-conn"><h3><i class="upw"></i>Upwork</h3><p>In Upwork go to <b>Reports → Transaction History</b>, pick a date range, <b>Download CSV</b> and add it here. Overlapping files are fine; nothing is counted twice.</p>'
			+ '<label class="dwdc-btn dwdc-upbtn">' + ic('plus', 14) + 'Add Upwork CSV<input type="file" accept=".csv,text/csv" data-upcsv hidden></label>'
			+ (FL.length ? '<ul class="dwdc-files">' + FL.slice().sort(function (a, b) { return a.from < b.from ? 1 : -1; }).map(function (f) {
				return '<li><span><b>' + esc(f.name) + '</b><small>' + fmt(f.from, true) + ' – ' + fmt(f.to, true) + ' · ' + f.payments + ' payments · ' + f.costs + ' Connects charges · added ' + fmt(f.uploaded, true) + '</small></span><button class="dwdc-lnk sm2 red" data-updel="' + f.id + '" data-upname="' + esc(f.name) + '">Delete</button></li>';
			}).join('') + '</ul>' : '<p class="dwdc-mutp sm">No Upwork files yet.</p>')
			+ (U ? '<div class="dwdc-conn-res">' + (U.error ? esc(U.error) : '<b>' + U.payments + ' Upwork payments</b> across ' + U.projects + ' projects, from ' + (U.files ? U.files.length : FL.length) + ' file' + ((U.files ? U.files.length : FL.length) === 1 ? '' : 's') + '.') + '</div>' : '')
			+ (U && U.unmatched && U.unmatched.length ? '<div class="dwdc-conn-map"><p><b>Which project is each of these?</b> Pick one, then save. Dream Desk remembers your picks.</p>' + U.unmatched.map(function (x) { return '<label><span>' + esc(x.team || '(no name)') + ' · ' + money(x.amount) + '</span><select data-upmap="' + esc(x.team) + '">' + pick() + '</select></label>'; }).join('') + '<button class="dwdc-btn" data-upagain>Save</button></div>' : '')
			+ '</div>';
		var stripe = '<div class="dwdc-conn"><h3><i class="str"></i>Stripe' + st(X.stripe.ready, X.stripe.last) + '</h3>'
			+ '<ol><li>In Stripe, go to <b>Developers → Webhooks → Add endpoint</b>.</li><li>Paste this link as the endpoint URL:' + copy(X.stripe.url) + '</li><li>Choose the events <b>invoice.paid</b> and <b>charge.succeeded</b>, then save.</li><li>Click <b>Reveal</b> under Signing secret and paste it here:</li></ol>'
			+ '<div class="dwdc-conn-f col"><input type="password" placeholder="Signing secret: whsec_…" data-sk="stripe_whsec"><input type="password" placeholder="Read-only key for Update Finances: rk_live_…" data-sk="stripe_key"><small class="dwdc-conn-last">For the key: <b>Developers → API keys → Create restricted key</b>, give it <b>Read</b> access to Charges, Customers and Invoices.' + (X.stripe.key ? ' <b>Key saved.</b>' : '') + '</small><button class="dwdc-btn" data-synsave="stripe">Save</button></div></div>';
		var pp = '<div class="dwdc-conn"><h3><i class="ppl"></i>PayPal' + st(X.paypal.ready, X.paypal.last) + '</h3>'
			+ '<ol><li>Go to <b>developer.paypal.com → Apps &amp; Credentials</b>, switch to <b>Live</b>, and <b>Create App</b>.</li><li>In the app, under <b>Live Webhooks</b>, add this link:' + copy(X.paypal.url) + 'with the events <b>Invoicing invoice paid</b> and <b>Payment capture completed</b>.</li><li>Under the app’s <b>Features</b>, tick <b>Transaction search</b> (used by Update Finances).</li><li>Paste the app’s Client ID, Secret and the Webhook ID here:</li></ol>'
			+ '<div class="dwdc-conn-f col"><input placeholder="Client ID" data-sk="paypal_id"><input type="password" placeholder="Secret" data-sk="paypal_secret"><input placeholder="Webhook ID" data-sk="paypal_hook"><button class="dwdc-btn" data-synsave="paypal">Save</button></div></div>';
		var QO = X.quo || {}, QN = QO.numbers || [];
		var quo = '<div class="dwdc-conn"><h3><i class="str"></i>Quo (texting clients)' + st(!!QO.ready, '') + '</h3>'
			+ '<ol><li>In Quo, open <b>Settings → API</b> and <b>generate an API key</b>.</li><li>Paste it here and save. Texts you send from a project page go out from your Quo number and show in Quo as usual.</li></ol>'
			+ '<div class="dwdc-conn-f col"><input type="password" placeholder="Quo API key" data-sk="quo_key" autocomplete="off"><button class="dwdc-btn" data-synsave="quo">Save</button>'
			+ (QN.length ? '<small class="dwdc-conn-last">Texts are sent from ' + (QN.length > 1 ? '<select data-quofrom>' + QN.map(function (n) { return '<option value="' + esc(n.number) + '"' + (n.number === QO.from ? ' selected' : '') + '>' + esc(n.number + (n.name ? ' · ' + n.name : '')) + '</option>'; }).join('') + '</select>' : '<b>' + esc(QN[0].number) + '</b>') + '</small>' : '') + '</div></div>';
		var FF = X.fireflies || {};
		var ffc = '<div class="dwdc-conn"><h3><i class="str"></i>Fireflies (meeting transcripts)' + st(!!FF.ready, FF.last) + '</h3>'
			+ '<ol><li>In Fireflies, open <b>Integrations → Fireflies API</b> and copy your API key.</li><li>Paste it here and save. Each recorded call is filed on the client’s project with its summary, action items and transcript.</li></ol>'
			+ '<div class="dwdc-conn-f col"><input type="password" placeholder="Fireflies API key" data-sk="fireflies_key" autocomplete="off"><button class="dwdc-btn" data-synsave="fireflies">Save</button>' + (FF.ready ? '<small class="dwdc-conn-last">' + (FF.count || 0) + ' meetings on file · matched by guest email, the name in the title, or the calendar call at the same time.</small>' : '') + '</div>'
			+ (FF.unfiled && FF.unfiled.length ? '<div class="dwdc-conn-map dd-ffun"><p><b>' + FF.unfiled.length + ' recording' + (FF.unfiled.length === 1 ? '' : 's') + ' not filed.</b> Pick the project, or mark it as not a client call.</p>' + FF.unfiled.map(function (x) {
				var dt = new Date(x.date);
				return '<div class="dd-ffr"><span><b>' + esc(x.title || 'Untitled call') + '</b><small>' + dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' + dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' · ' + x.mins + ' min' + (x.summary ? ' · ' + esc(x.summary) : '') + '</small></span><select data-ffpick="' + esc(x.id) + '">' + pick() + '</select><button type="button" class="dwdc-btn2 sm" data-fffile="' + esc(x.id) + '">File</button><button type="button" class="dwdc-lnk sm2" data-ffnone="' + esc(x.id) + '">Not a client call</button></div>';
			}).join('') + '</div>' : '') + '</div>';
		var R = S.refreshRes;
		var bar = '<div class="dwdc-refbar"><div><b>Update Finances</b><span>Re-reads your Upwork files, pulls every paid Stripe and PayPal payment, keeps the payments you logged by hand, then re-checks trends.' + (X.refreshed ? ' Last run ' + fmt(String(X.refreshed).slice(0, 10), true) + '.' : '') + '</span></div><button class="dwdc-btn dwdc-refbtn" data-refresh>' + ic('refresh', 15) + 'Update Finances</button></div>'
			+ (R ? '<div class="dwdc-conn-res big">' + refreshText(R) + '</div>' : '');
		if (!S.mail && !S.mailLoading) { S.mailLoading = true; api('/upwork-mail').then(function (x) { S.mail = x; S.mailLoading = false; if (route().view === 'money') { render(); } }).catch(function () { S.mailLoading = false; }); }
		var M = S.mail, ML = M && M.last;
		var mail = '<div class="dwdc-conn"><h3><i class="upw"></i>Upwork emails' + '<span class="dwdc-conn-st ' + (ML ? 'on' : 'off') + '">' + (ML ? 'Connected' : 'Not set up') + '</span>' + (ML ? '<small class="dwdc-conn-last">Last checked ' + fmt(ML.at, true) + ' · ' + (ML.created + ML.reopened + ML.completed + ML.check) + ' sent for your review</small>' : '') + '</h3>'
			+ '<p>Twice a week (Monday and Thursday mornings) your Gmail sends new Upwork “hired you”, offer and “contract ended” emails here. New contracts become Active projects (never duplicates), returning clients are reopened, and ended contracts move to Completed. Money still comes from the Upwork CSV.</p>'
			+ '<ol><li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener"><b>script.google.com → New project</b></a> while signed in as mike@dreamwebdigital.com.</li><li>Delete what’s there, then paste this script:' + (M ? '<div class="dwdc-conn-url"><code>Dream Desk Upwork sync script</code><button class="dwdc-lnk sm2" data-copy="' + esc(M.script) + '">Copy script</button></div>' : ' <i>loading…</i>') + '</li><li>Pick <b>setup</b> in the function menu and press <b>Run</b>. Allow access to Gmail when Google asks.</li></ol></div>';
		return bar + '<div class="dwdc-conns">' + gin + up + mail + stripe + pp + quo + ffc + '</div><p class="dwdc-mutp sm">Payments are matched to clients by email. Anything that doesn’t match becomes a to-do on your dashboard so you can assign it. Keys are saved on your server and never shown again.</p>';
	}
	function refreshText(R) {
		if (R.busy) { return 'Updating… this can take up to a minute.'; }
		if (R.error) { return esc(R.error); }
		var src = function (x, name) { return !x ? '' : x.error ? esc(x.error) : x.skipped ? name + ': ' + esc(x.skipped) + ' (connect it below)' : name + ': ' + x.added + ' new · ' + x.already + ' already in Dream Desk' + (x.unmatched ? ' · ' + x.unmatched + ' older payments didn’t match a client' : ''); };
		return '<b>Finances updated.</b><ul><li>Upwork: ' + R.upwork.payments + ' payments across ' + R.upwork.projects + ' projects' + (R.upwork.unmatched.length ? ' · ' + R.upwork.unmatched.length + ' Upwork names need a project (see below)' : '') + '</li><li>' + src(R.stripe, 'Stripe') + '</li><li>' + src(R.paypal, 'PayPal') + '</li><li>Logged by hand (Zelle, checks, other): ' + money(R.manual.total) + ' kept and counted</li></ul>';
	}
	function runRefresh() {
		S.refreshRes = { busy: true }; render(); toast('Updating finances… this can take up to a minute');
		api('/refresh', 'POST', {}).then(function (r) { S.refreshRes = r; if (r.upwork && r.upwork.unmatched && r.upwork.unmatched.length) { S.upRes = r.upwork; S.syncOpen = true; } return Promise.all([reload(), api('/sync').then(function (x) { S.sync = x; })]); })
			.then(function () { render(); toast('Finances updated'); })
			.catch(function (e) { S.refreshRes = { error: e.message }; render(); });
	}
	function upImport(file, map) {
		var send = function (name, text) {
			S.upRes = { error: 'Working…' }; render();
			api('/upwork-files', 'POST', { name: name || '', csv: text || '', map: map || {} }).then(function (r) { S.upRes = r; if (!r.error) { DWDC.upLast = DWDC.today; } return Promise.all([reload(), api('/sync').then(function (x) { S.sync = x; })]); })
				.then(function () { render(); toast('Upwork updated'); })
				.catch(function (e) { S.upRes = { error: e.message }; render(); });
		};
		if (file) { var fr = new FileReader(); fr.onload = function () { send(file.name, String(fr.result)); }; fr.readAsText(file); } else { send('', ''); }
	}

	/* ---------- Jobs won: per week and per month, from hire emails, first payments and onboarding forms ---------- */
	function dIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
	function weekStart(iso) { var d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
	function winsIn(from, to) { return ((S.wins && S.wins.list) || []).filter(function (w) { return w.date >= from && w.date <= to; }); }
	function winVal(l) { return l.reduce(function (a, w) { return a + (+w.value || 0); }, 0); }
	function shortD(iso) { var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return M[+iso.slice(5, 7) - 1] + ' ' + (+iso.slice(8, 10)); }
	function winsCard() {
		var MNf = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		var t = DWDC.today, ws = weekStart(t), y = +t.slice(0, 4), mo = +t.slice(5, 7) - 1;
		var wk = function (n) { var a = new Date(ws); a.setDate(a.getDate() - 7 * n); var b = new Date(a); b.setDate(b.getDate() + 6); return { from: dIso(a), to: dIso(b) }; };
		var mon = function (n) { var a = new Date(y, mo - n, 1), b = new Date(y, mo - n + 1, 0); return { from: dIso(a), to: dIso(b), label: MNf[a.getMonth()] + (a.getFullYear() !== y ? ' ' + a.getFullYear() : '') }; };
		var tile = function (label, r, sub, tone) {
			var l = winsIn(r.from, r.to);
			return '<div class="dwdc-kpi click' + (tone ? ' ' + tone : '') + '" role="button" tabindex="0" data-wins="' + r.from + '|' + r.to + '|' + esc(label) + '"><small>' + label + '</small><strong>' + l.length + '<i> job' + (l.length === 1 ? '' : 's') + '</i></strong><span>' + sub + (winVal(l) ? ' · ' + money(winVal(l)) : '') + '</span></div>';
		};
		var w0 = wk(0), w1 = wk(1), w2 = wk(2), m0 = mon(0), m1 = mon(1);
		var rows = function (list) {
			var max = Math.max.apply(null, list.map(function (r) { return r.n; }).concat([1]));
			return list.map(function (r) {
				return '<button type="button" class="dwdc-wrow" data-wins="' + r.from + '|' + r.to + '|' + esc(r.label) + '"><span>' + (r.html || r.label) + '</span><i><b style="width:' + Math.round(r.n / max * 100) + '%"></b></i><strong>' + r.n + '</strong><em>' + (r.v ? money(r.v) : '—') + '</em></button>';
			}).join('');
		};
		var weeks = [], months = [];
		for (var i = 0; i < 12; i++) { var r = wk(i), l = winsIn(r.from, r.to); weeks.push({ from: r.from, to: r.to, n: l.length, v: winVal(l), label: (i === 0 ? 'This week' : i === 1 ? 'Last week' : 'Week of ' + shortD(r.from)), html: i > 1 ? '<em class="dwdc-wof">Week of </em>' + shortD(r.from) : '' }); }
		for (var j = 0; j < 12; j++) { var q = mon(j), ml = winsIn(q.from, q.to); months.push({ from: q.from, to: q.to, n: ml.length, v: winVal(ml), label: q.label }); }
		var avgW = weeks.slice(1).reduce(function (a, r) { return a + r.n; }, 0) / 11, avgM = months.slice(1).reduce(function (a, r) { return a + r.n; }, 0) / 11;
		var head = '<div class="dwdc-whead"><span>Period</span><span></span><span>Jobs</span><span>Paid / price</span></div>';
		return '<section class="dwdc-card pad dwdc-wins"><div class="dwdc-cardh"><h2>Jobs won</h2></div>'
			+ '<div class="dwdc-kpis k5">' + tile('This week', w0, shortD(w0.from) + '–' + shortD(w0.to), 'coralfill') + tile('Last week', w1, shortD(w1.from) + '–' + shortD(w1.to)) + tile('Week before', w2, shortD(w2.from) + '–' + shortD(w2.to))
			+ tile(MNf[mo] + ' so far', m0, 'Month to date', 'navy') + tile(m1.label, m1, 'Last month') + '</div>'
			+ '<button type="button" class="dwdc-more" data-winsmore>' + (S.winsMore ? 'Hide' : 'Show') + ' by week &amp; month ' + ic('down', 15) + '</button>'
			+ (S.winsMore ? '<div class="dwdc-wgrid"><div><h3>By week <small>avg ' + avgW.toFixed(1) + ' a week</small></h3>' + head + rows(weeks) + '</div><div><h3>By month <small>avg ' + avgM.toFixed(1) + ' a month</small></h3>' + head + rows(months) + '</div></div>' : '')
			+ (S.winsMore && S.wins && S.wins.undated ? '<p class="dwdc-wins-foot">' + S.wins.undated + ' older project' + (S.wins.undated === 1 ? '' : 's') + ' have no payment, hire email or onboarding date, so they aren’t counted.</p>' : '')
			+ '</section>';
	}
	/* ---------- Connects spending: this month, last month, the month before, the last 12 months and every year ---------- */
	function connMonth(y, m) { var o = (S.costs || {})[String(y)]; return { v: o && o.m ? +o.m[m] || 0 : 0, q: o && o.mq ? +o.mq[m] || 0 : 0 }; }
	function upJobs(from, to) { return winsIn(from, to).filter(function (w) { return /Upwork/.test(w.how); }).length; }
	function connSpend() {
		var MNf = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		var t = DWDC.today, y = +t.slice(0, 4), mo = +t.slice(5, 7) - 1, C = S.costs || {};
		var mons = [];
		for (var i = 0; i < 12; i++) {
			var d = new Date(y, mo - i, 1), e = new Date(y, mo - i + 1, 0), c = connMonth(d.getFullYear(), d.getMonth()), j = upJobs(dIso(d), dIso(e));
			mons.push({ label: MNf[d.getMonth()] + (d.getFullYear() !== y ? ' ' + d.getFullYear() : ''), v: c.v, q: c.q, jobs: j });
		}
		var tile = function (label, x, tone) { return '<div class="dwdc-kpi' + (tone ? ' ' + tone : '') + '"><small>' + label + '</small><strong>' + money(x.v) + '</strong><span>' + x.label + (x.q ? ' · ' + x.q.toLocaleString() + ' Connects' : '') + (x.jobs ? ' · ' + x.jobs + ' Upwork job' + (x.jobs === 1 ? '' : 's') : '') + '</span></div>'; };
		var max = Math.max.apply(null, mons.map(function (x) { return x.v; }).concat([1]));
		var tot12 = mons.reduce(function (a, x) { return a + x.v; }, 0), jobs12 = mons.reduce(function (a, x) { return a + x.jobs; }, 0);
		var rows = mons.map(function (x) {
			return '<div class="dwdc-crow"><span>' + x.label + '</span><i><b style="width:' + Math.round(x.v / max * 100) + '%"></b></i><strong>' + (x.v ? money(x.v) : '—') + '</strong><em>' + (x.q ? x.q.toLocaleString() : '—') + '</em><em>' + (x.jobs || '—') + '</em><em>' + (x.v && x.jobs ? money(x.v / x.jobs) : '—') + '</em></div>';
		}).join('');
		var years = Object.keys(C).sort().reverse();
		var yrows = years.map(function (yy) {
			var o = C[yy], n = yy === String(y) ? mo + 1 : 12, j = upJobs(yy + '-01-01', yy + '-12-31');
			return '<div class="dwdc-crow yr"><span>' + yy + '</span><i><b style="width:' + Math.round(o.connects / Math.max.apply(null, years.map(function (k) { return C[k].connects; }).concat([1])) * 100) + '%"></b></i><strong>' + money(o.connects) + '</strong><em>' + o.qty.toLocaleString() + '</em><em>' + (j || '—') + '</em><em>' + money(o.connects / n) + '/mo</em></div>';
		}).join('');
		var head = function (a) { return '<div class="dwdc-crow head"><span>' + a + '</span><span></span><span>Spent</span><span>Connects</span><span>Upwork jobs</span><span>' + (a === 'Year' ? 'Average' : 'Per job') + '</span></div>'; };
		if (!years.length) { return emptyRow('No Connects spending imported yet. Upload your Upwork transactions file in Connections.'); }
		return '<div class="dwdc-kpis k3">' + tile('This month', mons[0], 'coralfill') + tile('Last month', mons[1]) + tile('Month before', mons[2]) + '</div>'
			+ '<button type="button" class="dwdc-more" data-connmore>' + (S.connMore ? 'Hide' : 'Show') + ' month &amp; year history ' + ic('down', 15) + '</button>'
			+ (!S.connMore ? '' : '<h3 class="dwdc-ch3">Last 12 months <small>' + money(tot12) + ' spent' + (jobs12 ? ' · ' + jobs12 + ' Upwork jobs · ' + money(tot12 / jobs12) + ' per job' : '') + '</small></h3>' + head('Month') + rows
			+ '<h3 class="dwdc-ch3">Every year</h3>' + head('Year') + yrows
			+ '<p class="dwdc-wins-foot">From your Upwork transactions file' + (DWDC.upLast ? ', last uploaded ' + fmt(DWDC.upLast.slice(0, 10)) : '') + '. Upwork jobs are the jobs won that month that came through Upwork. Membership fees aren’t included.</p>');
	}
	// The four numbers that matter most right now, at the top of Money Stats.
	function moneySnap(MY) {
		var MNf = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		var t = DWDC.today, y = +t.slice(0, 4), mo = +t.slice(5, 7) - 1, lm = new Date(y, mo - 1, 1);
		var mv = function (yy, m) { var o = MY[String(yy)]; return o && o.m ? Math.max(0, +o.m[m] || 0) : 0; };
		var cur = mv(y, mo), prev = mv(lm.getFullYear(), lm.getMonth());
		var ol = owingList(), owe = owed(ol), pend = pendDeposit(ol);
		var ws = weekStart(t), we = new Date(ws); we.setDate(we.getDate() + 6);
		var wl = winsIn(dIso(ws), dIso(we)), cm = connMonth(y, mo);
		var tile = function (attr, cls, label, val, sub) { return '<div class="dwdc-snap ' + cls + '" role="button" tabindex="0" ' + attr + '><small>' + label + '</small><strong>' + val + '</strong><span>' + sub + '</span></div>'; };
		return '<div class="dwdc-snaps">'
			+ tile('data-owed', 'owe', 'Owed to you', money(owe), pend ? money(pend) + ' pending deposit' : ol.length + ' project' + (ol.length === 1 ? '' : 's'))
			+ tile('data-month="' + t.slice(0, 7) + '"', 'made', 'Made in ' + MNf[mo].slice(0, 3), money(cur), MNf[lm.getMonth()].slice(0, 3) + ': ' + money(prev))
			+ tile('data-wins="' + dIso(ws) + '|' + dIso(we) + '|This week"', 'jobs', 'Jobs this week', wl.length + '', winVal(wl) ? money(winVal(wl)) : 'None yet')
			+ tile('data-connmore', 'conn', 'Connects in ' + MNf[mo].slice(0, 3), money(cm.v), cm.q ? cm.q.toLocaleString() + ' Connects' : 'Upwork spend')
			+ '</div>';
	}
	// Income Overview: all business income for a year, in two lines of business (includes/income.php).
	// Web design = every project payment (Upwork after fees, Stripe, PayPal, Zelle/check for web work).
	// CA Tax Courses management = SD TAX SERVICE pay transfers, minus Mom's $750 share of each paycheck.
	try { S.hincOpen = localStorage.getItem('dwdHincOpen') === '1'; } catch (er) {}
	// Income lines (includes/income.php): web design, CA Tax Courses management (after Mom's share), Mojo's Flight School.
	function incLines(D) { var T = D.totals; return [['web', 'Web design', T.web.total], ['tax', 'CA Tax Courses', T.mgmt.net], ['moj', 'Mojo’s Flight School', +T.mojos || 0]]; }
	function incMonthParts(m) { return [['web', 'Web design', m.web.total], ['tax', 'CA Tax Courses', m.mgmt.net], ['moj', 'Mojo’s Flight School', +m.mojos || 0]]; }
	// Home: the Income Overview stats and month table in one box (same numbers as the Income overview page).
	function homeIncomeBox() {
		var thisYr = DWDC.today.slice(0, 4), yr = S.hincYear || thisYr, D = S.income && S.income[yr];
		if (!D) {
			if (!S.incLoading) { S.incLoading = true; api('/income?year=' + yr).then(function (x) { S.income = S.income || {}; S.income[yr] = x; S.incLoading = false; render(); }).catch(function () { S.incLoading = false; }); }
			return '<section class="dd-card dd-hinc"><header class="dd-ch"><div class="dd-ch-t"><h2>Income overview</h2><span>Loading…</span></div></header></section>';
		}
		var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], W = D.totals.web, G = D.totals.mgmt, MJ = +D.totals.mojos || 0;
		var past = yr !== thisYr, firstM = 0;
		D.months.forEach(function (m, i) { if (!firstM && m.total) { firstM = i + 1; } });
		var curM = past ? 12 : +DWDC.today.slice(5, 7), months = D.months.slice(past ? Math.max(0, firstM - 1) : 0, curM), avg = months.length ? D.total / months.length : 0, now = D.months[curM - 1] || { total: 0 };
		var yrs = D.years || [yr], yi = yrs.indexOf(yr);
		var ysel = '<span class="dd-hinc-yr">' + (yi < yrs.length - 1 ? '<button type="button" class="dd-ibtn" data-hincyear="' + yrs[yi + 1] + '" title="' + yrs[yi + 1] + '" aria-label="Show ' + yrs[yi + 1] + '">' + lu('chevron-left', 15) + '</button>' : '') + '<b>' + yr + '</b>' + (yi > 0 ? '<button type="button" class="dd-ibtn" data-hincyear="' + yrs[yi - 1] + '" title="' + yrs[yi - 1] + '" aria-label="Show ' + yrs[yi - 1] + '">' + lu('chevron-right', 15) + '</button>' : '') + '</span>';
		var pc = function (v) { return D.total ? Math.round(v / D.total * 100) + '%' : ''; };
		var st = function (label, val, sub) { return '<div class="dd-hinc-s"><small>' + label + '</small><b>' + val + '</b><span>' + sub + '</span></div>'; };
		var best = months.slice().sort(function (a, c) { return c.total - a.total; })[0];
		return '<section class="dd-card dd-hinc"><header class="dd-ch"><div class="dd-ch-t"><h2>Income overview</h2><span>What you keep</span></div>' + ysel + '<a href="#income" data-incopen="' + yr + '">Open</a></header>'
			+ '<div class="dd-hinc-stats">' + st('Total ' + yr, money(D.total), 'Average month ' + money(avg))
			+ st('<i class="dd-inc-k web"></i>Web design', money(W.total), pc(W.total) + ' of income')
			+ st('<i class="dd-inc-k tax"></i>CA Tax', money(G.net), money(G.mom) + ' to Mom')
			+ st('<i class="dd-inc-k moj"></i>Mojo’s', money(MJ), MJ ? pc(MJ) + ' of income' : 'Nothing yet')
			+ (past ? st('Best month', money(best ? best.total : 0), best ? MN[best.m - 1] + ' ' + yr : '')
				: st(MN[curM - 1] + ' so far', money(now.total), 'This month')) + '</div>'
			// Month table: closed by default, click to open (remembered on this device).
			+ '<button type="button" class="dd-hinc-tog" data-hinctog aria-expanded="' + !!S.hincOpen + '"><span>' + (S.hincOpen ? 'Hide months' : 'Show months') + '</span>' + lu('chevron-down', 14) + '</button>'
			+ (S.hincOpen ? '<div class="dd-inc-tr c5 h"><span>Month</span><span>Web design</span><span>CA Tax Courses</span><span>Mojo’s</span><span>Total</span></div>'
				+ months.slice().reverse().map(function (m) { return '<div class="dd-inc-tr c5"><span>' + MN[m.m - 1] + '</span><span>' + money(m.web.total) + '</span><span>' + money(m.mgmt.net) + '</span><span>' + (m.mojos ? money(m.mojos) : '—') + '</span><span><b>' + money(m.total) + '</b></span></div>'; }).join('')
				+ '<div class="dd-inc-tr c5 f"><span>' + yr + '</span><span>' + money(W.total) + '</span><span>' + money(G.net) + '</span><span>' + money(MJ) + '</span><span><b>' + money(D.total) + '</b></span></div>' : '') + '</section>';
	}
	function incomeView() {
		var yr = S.incYear || DWDC.today.slice(0, 4), D = S.income && S.income[yr];
		if (!D) {
			if (!S.incLoading) { S.incLoading = true; api('/income?year=' + yr).then(function (x) { S.income = S.income || {}; S.income[yr] = x; S.incLoading = false; if (route().view === 'income') { render(); } }).catch(function (e) { S.incLoading = false; fail(e); }); }
			return '<div class="dd-inc">' + emptyRow('Loading income…') + '</div>';
		}
		var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], T = D.totals, W = T.web, G = T.mgmt, MJ = +T.mojos || 0;
		var curM = yr === DWDC.today.slice(0, 4) ? +DWDC.today.slice(5, 7) : 12, months = D.months.slice(0, curM);
		var top = Math.max.apply(null, months.map(function (m) { return m.total; }).concat([1]));
		var nice = Math.ceil(top / 10000) * 10000, ticks = [0, nice / 2, nice];
		var pct = function (v) { return D.total ? Math.round(v / D.total * 100) : 0; };
		var k = function (v) { return v >= 1000 ? '$' + (Math.round(v / 100) / 10) + 'k' : money(v); };
		var nowM = D.months[curM - 1] || { total: 0 };
		var avg = months.length ? D.total / months.length : 0, isNow = yr === DWDC.today.slice(0, 4);
		var yrs = D.years || [yr], yi = yrs.indexOf(yr);
		var nav = '<div class="dd-inc-yr">' + (yi < yrs.length - 1 ? '<button type="button" class="dwdc-btn2 sm" data-incyear="' + yrs[yi + 1] + '">‹ ' + yrs[yi + 1] + '</button>' : '') + '<b>' + yr + '</b>' + (yi > 0 ? '<button type="button" class="dwdc-btn2 sm" data-incyear="' + yrs[yi - 1] + '">' + yrs[yi - 1] + ' ›</button>' : '') + '</div>';
		var tile = function (label, val, sub) { return '<div class="dd-inc-t"><small>' + label + '</small><strong>' + val + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; };
		var tiles = '<div class="dd-inc-tiles">'
			+ tile('Total income · ' + yr, money(D.total), (isNow ? MN[curM - 1] + ' so far ' + money(nowM.total) + ' · ' : '') + 'average month ' + money(avg))
			+ tile('<i class="dd-inc-k web"></i>Web design', money(W.total), pct(W.total) + '% · Upwork ' + money(W.Upwork) + ' · Stripe ' + money(W.Stripe) + ' · PayPal ' + money(W.PayPal) + (W.Other ? ' · Zelle/check ' + money(W.Other) : ''))
			+ tile('<i class="dd-inc-k tax"></i>CA Tax Courses management', money(G.net), pct(G.net) + '% · ' + money(G.gross) + ' paid, ' + money(G.mom) + ' to Mom')
			+ tile('<i class="dd-inc-k moj"></i>Mojo’s Flight School', money(MJ), MJ ? pct(MJ) + '% · your share as part owner' : 'Nothing logged for ' + yr) + '</div>';
		var lines = incLines(D);
		// Share of the year: one bar split by business.
		var split = D.total ? '<div class="dd-inc-split" role="img" aria-label="' + esc(lines.map(function (l) { return l[1] + ' ' + pct(l[2]) + ' percent'; }).join(', ')) + '">' + lines.map(function (l) { return l[2] > 0 ? '<i class="' + l[0] + '" style="flex:' + l[2] + '"></i>' : ''; }).join('') + '</div>'
			+ '<div class="dd-inc-leg">' + lines.map(function (l) { return '<span><i class="dd-inc-k ' + l[0] + '"></i>' + l[1] + ' ' + money(l[2]) + ' (' + pct(l[2]) + '%)</span>'; }).join('') + '</div>' : '';
		// Month by month: stacked bars (web design at the base), hover for the numbers.
		var bars = '<div class="dd-inc-chart"><div class="dd-inc-ax">' + ticks.slice().reverse().map(function (t) { return '<span>' + k(t) + '</span>'; }).join('') + '</div><div class="dd-inc-plot">'
			+ ticks.map(function (t) { return '<i class="dd-inc-grid" style="bottom:calc(22px + (100% - 22px) * ' + (t / nice) + ')"></i>'; }).join('')
			+ months.map(function (m) {
				var parts = incMonthParts(m), h = parts.map(function (p) { return Math.max(0, p[2]) / nice * 100; });
				var tip = MN[m.m - 1] + ' ' + yr + ': ' + money(m.total) + parts.filter(function (p) { return p[2]; }).map(function (p) { return ' · ' + p[1] + ' ' + money(p[2]); }).join('');
				return '<div class="dd-inc-col" title="' + esc(tip) + '" tabindex="0"><div class="dd-inc-stack" style="height:' + (h[0] + h[1] + h[2]) + '%">' + [2, 1, 0].map(function (i) { return h[i] ? '<i class="' + parts[i][0] + '" style="flex:' + h[i] + '"></i>' : ''; }).join('') + '</div><b>' + (m.total ? k(m.total) : '') + '</b><em>' + MN[m.m - 1] + '</em></div>';
			}).join('') + '</div></div>'
			+ '<div class="dd-inc-leg"><span><i class="dd-inc-k web"></i>Web design</span><span><i class="dd-inc-k tax"></i>CA Tax Courses management (after Mom’s share)</span><span><i class="dd-inc-k moj"></i>Mojo’s Flight School</span></div>';
		var table = '<div class="dwdc-card dd-inc-tbl"><div class="dd-inc-tr c5 h"><span>Month</span><span>Web design</span><span>CA Tax Courses</span><span>Mojo’s</span><span>Total</span></div>'
			+ months.slice().reverse().map(function (m) { return '<div class="dd-inc-tr c5"><span>' + MN[m.m - 1] + '</span><span>' + money(m.web.total) + '</span><span>' + money(m.mgmt.net) + (m.mgmt.mom ? '<small>' + money(m.mgmt.gross) + ' − ' + money(m.mgmt.mom) + ' Mom</small>' : '') + '</span><span>' + (m.mojos ? money(m.mojos) : '—') + '</span><span><b>' + money(m.total) + '</b></span></div>'; }).join('')
			+ '<div class="dd-inc-tr c5 f"><span>' + yr + '</span><span>' + money(W.total) + '</span><span>' + money(G.net) + '</span><span>' + money(MJ) + '</span><span><b>' + money(D.total) + '</b></span></div></div>';
		var tx = (D.mgmt || []).length ? '<div class="dwdc-card dd-inc-tbl"><div class="dd-inc-tr h"><span>Date</span><span>Transfer</span><span>Mom’s share</span><span>You keep</span></div>' + D.mgmt.map(function (x) { return '<div class="dd-inc-tr"><span>' + fmt(x.date) + '</span><span>' + money2(x.gross).replace('.00', '') + '<small>' + esc(x.kind === 'bonus' ? (x.memo || 'Bonus') + ' · no share taken' : (x.paydate ? 'Paycheck ' + fmt(x.paydate) : 'Paycheck')) + '</small></span><span>' + (x.mom ? '−' + money(x.mom) : '—') + '</span><span><b>' + money2(x.net).replace('.00', '') + '</b></span></div>'; }).join('') + '</div>' : emptyRow('No SD TAX SERVICE transfers found in the bank feed for ' + yr + '.');
		// Mojo's Flight School: payments logged by hand (paid by check, usually each quarter) + a small add form.
		var mj = '<div class="dwdc-card dd-inc-tbl"><div class="dd-inc-tr c3 h"><span>Date</span><span>What it was</span><span>Amount</span></div>'
			+ ((D.mojos || []).length ? D.mojos.map(function (x) { return '<div class="dd-inc-tr c3"><span>' + fmt(x.date) + '</span><span>' + esc(x.note || 'Payment') + '</span><span><b>' + money2(x.amount).replace('.00', '') + '</b><button type="button" class="dd-hlink" data-mojdel="' + esc(x.id) + '">Remove</button></span></div>'; }).join('') : '<div class="dd-inc-tr c3"><span>—</span><span>Nothing logged for ' + yr + ' yet</span><span></span></div>')
			+ '<form class="dd-inc-add" data-mojform><input type="date" name="date" value="' + DWDC.today + '" required><input name="amount" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Amount" required><input name="note" placeholder="e.g. Q4 2026 profit share (check)"><button class="dwdc-btn sm">Add</button></form></div>';
		return '<div class="dd-inc">' + nav + tiles
			+ '<section class="dwdc-card pad dd-inc-card"><div class="dd-inc-h"><h2>Where it comes from</h2><span>' + yr + '</span></div>' + split + '</section>'
			+ '<section class="dwdc-card pad dd-inc-card"><div class="dd-inc-h"><h2>Month by month</h2><span>Hover a month for the numbers</span></div>' + bars + '</section>'
			+ '<h2 class="dwdc-sech">By month</h2>' + table
			+ '<h2 class="dwdc-sech">Mojo’s Flight School</h2>' + mj
			+ '<h2 class="dwdc-sech">CA Tax Courses transfers</h2>' + tx + taxCard(yr)
			+ '<p class="dwdc-mutp">Web design counts every project payment (Upwork once it reaches your bank, after fees). CA Tax Courses counts the Zelle pay transfers from SD TAX SERVICE in your bank feed (from ' + fmt(D.bank_from) + '); Mom’s ' + money(D.mom) + ' comes off once per paycheck, even when it arrives in two transfers. Bonuses keep their full amount; reimbursements are not counted as income. Website payments from SD TAX SERVICE are counted under web design. Mojo’s Flight School counts the payments you log above (your share as part owner).</p></div>';
	}
	// Google Ads: what was spent vs. the jobs won from ad leads (lead source "Google Ads").
	function adsReturn() {
		var G = (S.ads || {}).google, ads = S.contacts.filter(function (c) { return c.lead_source === 'Google Ads' || /^Google Ads\b/.test(c.source || ''); });
		var won = ads.filter(function (c) { return ['active', 'hold', 'limbo', 'complete', 'onboarding'].indexOf(c.list) > -1 && num(c.price) > 0; });
		var pend = ads.filter(function (c) { return c.list === 'leads'; });
		return { spent: G ? num(G.all || (G.month && G.month.cost)) : 0, won: won, pend: pend,
			wonVal: won.reduce(function (a, c) { return a + num(c.price); }, 0),
			paid: won.reduce(function (a, c) { return a + Math.max(0, num(c.price) - Math.max(0, num(c.balance))); }, 0) };
	}
	function moneyView() {
		var projs = S.contacts.filter(function (c) { return ['active', 'hold', 'limbo', 'complete'].indexOf(c.list) > -1; });
		var sum = function (f) { return projs.reduce(function (s, c) { return s + num(c[f]); }, 0); };
		var up = sum('billed'), st = sum('stripe'), pp = sum('paypal'), ot = sum('manual'), total = up + st + pp + ot;
		var paid = projs.filter(function (c) { return lifetime(c) > 0; }).sort(function (a, b) { return lifetime(b) - lifetime(a); });
		var avg = paid.length ? paid.reduce(function (s, c) { return s + lifetime(c); }, 0) / paid.length : 0;
		var mid = paid.length ? lifetime(paid[Math.floor(paid.length / 2)]) : 0;
		var top = paid[0];
		var hostYr = hosting().reduce(function (s, c) { return s + num(c.hosting); }, 0);
		var open = working(), owe = owed(owingList());
		// clients
		var byClient = {};
		projs.forEach(function (c) { var k = c.client || ('p' + c.id); (byClient[k] = byClient[k] || { id: c.client, list: [], total: 0 }).list.push(c); byClient[k].total += lifetime(c); });
		var cl = Object.keys(byClient).map(function (k) { return byClient[k]; });
		var repeat = cl.filter(function (x) { return x.list.length > 1; }).sort(function (a, b) { return b.total - a.total; });
		var repeatRev = repeat.reduce(function (s, x) { return s + x.total; }, 0);
		var topClients = cl.slice().sort(function (a, b) { return b.total - a.total; }).slice(0, 10);
		var cname = function (x) { var k = x.id ? clientRec(x.id) : null; return k ? k.name : (x.list[0].person || x.list[0].name); };
		// by year: only payments that carry a real date (Stripe, PayPal, logged by hand)
		var MY = S.money || {}, ylist = Object.keys(MY).sort().reverse();
		var ytot = function (y) { var o = MY[y]; return (+o.Stripe || 0) + (+o.PayPal || 0) + (+o.Upwork || 0) + (+o.Other || 0); };
		var ymax = Math.max.apply(null, ylist.map(ytot).concat([1]));
		// lead sources
		var src = {};
		projs.forEach(function (c) { var s = c.lead_source || (num(c.billed) ? 'Upwork' : 'Not set'); (src[s] = src[s] || { n: 0, v: 0 }); src[s].n++; src[s].v += lifetime(c); });
		var slist = Object.keys(src).sort(function (a, b) { return src[b].v - src[a].v; });
		var pct = function (v) { return total ? Math.round(v / total * 100) : 0; };
		var kpi = function (label, val, sub, tone) { return '<div class="dwdc-kpi' + (tone ? ' ' + tone : '') + '"><small>' + label + '</small><strong>' + val + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; };
		var chan = [['Upwork (after fees)', up, 'upw'], ['Stripe', st, 'str'], ['PayPal', pp, 'ppl'], ['Zelle, check & other', ot, 'oth']];
		var rowsP = paid.slice(0, 10).map(function (c, i) { var k = clientOf(c); return '<a class="dwdc-mrow" href="#client/' + c.id + '"><em>' + (i + 1) + '</em><span><b>' + esc(c.name) + '</b><small>' + esc(k ? k.name : (c.person || '')) + '</small></span><strong>' + money(lifetime(c)) + '</strong></a>'; }).join('');
		var rowsC = topClients.map(function (x, i) { return '<a class="dwdc-mrow" href="' + (x.id ? '#cl/' + x.id : '#client/' + x.list[0].id) + '"><em>' + (i + 1) + '</em><span><b>' + esc(cname(x)) + '</b><small>' + x.list.length + ' project' + (x.list.length === 1 ? '' : 's') + '</small></span><strong>' + money(x.total) + '</strong></a>'; }).join('');
		var rowsR = repeat.slice(0, 12).map(function (x) { return '<a class="dwdc-mrow" href="' + (x.id ? '#cl/' + x.id : '#client/' + x.list[0].id) + '"><span><b>' + esc(cname(x)) + '</b><small>' + x.list.map(function (c) { return esc(c.name); }).join(' · ') + '</small></span><strong>' + money(x.total) + '</strong></a>'; }).join('');
		var mcard = function (title, inner, extra) { return '<section class="dwdc-card pad dwdc-mcard' + (extra ? ' ' + extra : '') + '"><div class="dwdc-cardh"><h2>' + title + '</h2></div>' + inner + '</section>'; };
		// Simple, calm layout: 4 numbers, then Income, Jobs won, Ad spending, Trends. Everything else under "More stats".
		var MNf = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		var T = DWDC.today, ty = +T.slice(0, 4), tm = +T.slice(5, 7) - 1;
		var mAt = function (n) { var d = new Date(ty, tm - n, 1); return { y: d.getFullYear(), m: d.getMonth(), key: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), from: dIso(d), to: dIso(new Date(d.getFullYear(), d.getMonth() + 1, 0)), name: MNf[d.getMonth()] }; };
		var made = function (n) { var x = mAt(n), o = MY[String(x.y)]; return o && o.m ? Math.max(0, +o.m[x.m] || 0) : 0; };
		var m0 = mAt(0), m1 = mAt(1), ol = owingList(), pend = pendDeposit(ol);
		var G = (S.ads || {}).google, gNow = G && G.month ? G.month.cost : 0, gPrev = G && G.lastmonth ? G.lastmonth.cost : 0;
		var cNow = connMonth(m0.y, m0.m).v, cPrev = connMonth(m1.y, m1.m).v;
		var j0 = winsIn(m0.from, T), j1 = winsIn(m1.from, m1.to);
		var stat = function (attr, label, val, sub, cls) { return '<div class="mv-stat ' + cls + '" role="button" tabindex="0" ' + attr + '><small>' + label + '</small><strong>' + val + '</strong><span>' + sub + '</span></div>'; };
		var top4 = '<div class="mv-stats">'
			+ stat('data-month="' + m0.key + '"', 'Made in ' + m0.name, money(made(0)), m1.name + ': ' + money(made(1)), 'g')
			+ stat('data-owed', 'Owed to you', money(owed(ol)), pend ? money(pend) + ' pending deposit' : ol.length + ' projects', 'o')
			+ stat('data-wins="' + m0.from + '|' + T + '|' + m0.name + '"', 'Jobs won in ' + m0.name, String(j0.length), (winVal(j0) ? money(winVal(j0)) + ' · ' : '') + m1.name + ': ' + j1.length, 'b')
			+ stat('data-spendmodal', 'Ad spend in ' + m0.name, money(gNow + cNow), 'Google Ads ' + money(gNow) + ' · Connects ' + money(cNow), 'n')
			+ '</div>';
		var box = function (cls, title, right, body) { return '<section class="mv-card ' + cls + '"><header><h2>' + title + '</h2>' + (right || '') + '</header><div class="mv-body">' + body + '</div></section>'; };
		// Income: last 12 months
		var inc = [], imax = 1;
		for (var i = 0; i < 12; i++) { var mx = mAt(i), v = made(i); inc.push({ x: mx, v: v }); imax = Math.max(imax, v); }
		var incomeBox = box('mv-inc', 'Income by month', '<span class="mv-sub">after Upwork fees</span>', inc.map(function (r) { return '<button type="button" class="mv-bar" data-month="' + r.x.key + '"><span>' + r.x.name.slice(0, 3) + (r.x.y !== ty ? ' ' + String(r.x.y).slice(2) : '') + '</span><i><b style="width:' + Math.round(r.v / imax * 100) + '%"></b></i><em>' + (r.v ? money(r.v) : '—') + '</em></button>'; }).join(''));
		// Jobs won
		var ws = weekStart(T), wkR = function (n) { var a1 = new Date(ws); a1.setDate(a1.getDate() - 7 * n); var b1 = new Date(a1); b1.setDate(b1.getDate() + 6); return { from: dIso(a1), to: dIso(b1) }; };
		var jrow = function (label, r) { var l = winsIn(r.from, r.to); return '<button type="button" class="mv-row" data-wins="' + r.from + '|' + r.to + '|' + esc(label) + '"><span>' + label + '</span><b>' + l.length + ' job' + (l.length === 1 ? '' : 's') + '</b><em>' + (winVal(l) ? money(winVal(l)) : '—') + '</em></button>'; };
		var jobsBox = box('mv-jobs', 'Jobs won', '<button type="button" class="mv-lnk" data-winsmore>' + (S.winsMore ? 'Hide' : 'Every week &amp; month') + '</button>',
			jrow('This week', wkR(0)) + jrow('Last week', wkR(1)) + jrow(m0.name + ' so far', { from: m0.from, to: T }) + jrow(m1.name, m1) + (S.winsMore ? '<div class="mv-more">' + winsCard() + '</div>' : ''));
		// Ad spending
		var arow = function (label, a1, b1, attr) { return '<div class="mv-row' + (attr ? ' go' : '') + '"' + (attr ? ' role="button" tabindex="0" ' + attr : '') + '><span>' + label + '</span><b>' + money(a1) + '</b><em>' + money(b1) + '</em></div>'; };
		var perJob = j0.length ? money((gNow + cNow) / j0.length) + ' per job won this month' : 'No jobs won yet this month';
		var adsBox = box('mv-ads', 'Ad spending', '<span class="mv-sub">' + perJob + '</span>',
			'<div class="mv-row head"><span></span><b>' + m0.name.slice(0, 3) + '</b><em>' + m1.name.slice(0, 3) + '</em></div>'
			+ arow('Google Ads', gNow, gPrev, G ? 'data-adsmodal' : 'data-adsconnect') + arow('Upwork Connects', cNow, cPrev, 'data-connmore') + arow('Total', gNow + cNow, gPrev + cPrev, '')
			+ (S.connMore ? '<div class="mv-more">' + connSpend() + '</div>' : ''));
		var AR = adsReturn(), roiBox = !G && !AR.won.length ? '' : box('mv-roi', 'Google Ads return', '<span class="mv-sub">' + (G && G.first ? 'running since ' + fmt(G.first) : '') + '</span>',
			'<div class="mv-roi-top"><div><small>Spent on ads</small><strong>' + money(AR.spent) + '</strong></div><div><small>Jobs won from ads</small><strong>' + money(AR.wonVal) + '</strong></div><div><small>Return</small><strong class="' + (AR.wonVal >= AR.spent ? 'up' : '') + '">' + (AR.spent ? (AR.wonVal / AR.spent).toFixed(1) + '×' : '—') + '</strong></div></div>'
			+ AR.won.map(function (c) { return '<a class="mv-row go" href="#client/' + c.id + '"><span>' + esc(c.name) + '</span><b>' + money(num(c.price)) + '</b><em>' + (num(c.balance) > 0 ? money(num(c.price) - num(c.balance)) + ' paid' : 'Paid') + '</em></a>'; }).join('')
			+ (AR.pend.length ? '<div class="mv-row head"><span>Leads from ads, still pending</span><b></b><em></em></div>' + AR.pend.map(function (c) { return '<a class="mv-row go" href="#client/' + c.id + '"><span>' + esc(c.name) + '</span><b>' + (num(c.price) ? money(num(c.price)) : '') + '</b><em>' + esc(c.stage || 'lead') + '</em></a>'; }).join('') : '')
			+ '<p class="mv-roi-note">' + money(AR.paid) + ' collected so far. Counts every project whose lead source is Google Ads.</p>');
		var trendBox = box('mv-trends', 'Patterns &amp; trends', '<button class="mv-lnk" data-askai>' + ic('bolt', 14) + ' Ask AI</button>', trendsBox());
		var more = '<button type="button" class="dwdc-more" data-moremoney>' + (S.moreMoney ? 'Hide' : 'More stats: all-time, by year, busiest months, top clients') + ' ' + ic('down', 15) + '</button>'
			+ (S.moreMoney ? '<div class="dwdc-kpis k3 dwdc-mkpis">' + kpi('All-time income', money(total), paid.length + ' projects', '') + kpi('Average project', money(avg), 'Middle project ' + money(mid)) + kpi('Top project', top ? money(lifetime(top)) : '—', top ? esc(top.name) : '') + '</div>'
				+ '<div class="dwdc-mgrid">'
				+ mcard('Where it came from', '<div class="dwdc-chanbar">' + chan.map(function (x) { return x[1] ? '<i class="' + x[2] + '" style="width:' + Math.max(1, pct(x[1])) + '%"></i>' : ''; }).join('') + '</div><ul class="dwdc-chans">' + chan.map(function (x) { return '<li><i class="' + x[2] + '"></i><span>' + x[0] + '</span><b>' + money(x[1]) + '</b><em>' + pct(x[1]) + '%</em></li>'; }).join('') + '</ul>')
				+ mcard('Busiest months <small class="dwdc-bm-sub">Click a month to see every payment</small>', busyMonths(MY, ylist), 'wide bm')
				+ mcard('Top projects', rowsP || emptyRow('No payments yet.')) + mcard('Top clients', rowsC || emptyRow('No payments yet.'))
				+ mcard('Repeat clients <span class="dwdc-cnt">' + repeat.length + '</span>', rowsR || emptyRow('No repeat clients yet.'))
				+ '</div>' : '');
		return top4 + taxCard() + '<div class="mv-grid mv-cols"><div class="mv-col">' + incomeBox + roiBox + adsBox + '</div><div class="mv-col">' + jobsBox + trendBox + '</div></div>' + more;
	}
	// Taxes (tax.php): what should be set aside this year vs what's in the account(s) you keep it in.
	function taxCard() {
		var X = S.tax;
		if (!X) { return ''; }
		var heldTxt = X.held == null ? '<a href="#connections">Pick the account you keep tax money in</a>' : (X.held >= X.need ? '<b class="ok">Covered</b> · ' + money2(X.held) + ' in the tax account' : '<b class="late">Short ' + money(X.need - X.held) + '</b> · ' + money2(X.held) + ' in the tax account');
		return '<section class="dd-card dd-tax"><div class="dd-taxm"><small>Tax set-aside · Q' + X.quarter + ' ' + X.year + '</small><strong>' + money(X.need) + '</strong><span>' + X.pct + '% of ' + money(X.income_q) + ' received this quarter' + (X.next ? ' · due ' + fmt(X.next.date) : '') + '</span></div>'
			+ '<div class="dd-taxm"><small>Year so far</small><strong>' + money(X.set_y) + '</strong><span>' + X.pct + '% of ' + money(X.income_y) + ' received in ' + X.year + (X.paid ? ' · ' + money(X.paid) + ' already paid' : '') + '</span></div>'
			+ '<div class="dd-taxm"><small>In the bank</small><strong>' + (X.held == null ? '—' : money(X.held)) + '</strong><span>' + heldTxt + '</span></div>'
			+ '<div class="dd-taxm"><small>Next estimated payment</small><strong>' + (X.next ? fmt(X.next.date) : '—') + '</strong><span>' + (X.next ? X.next.q + ' ' + X.next.year + ' · <a href="#connections">Settings and CPA export</a>' : '') + '</span></div></section>';
	}
	function taxConn() {
		var X = S.tax;
		if (!X) { return '<section class="dd-card dd-drvc"><p class="dd-help">Loading…</p></section>'; }
		var yNow = X.year;
		return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill(X.held == null ? 'Set up' : 'On', X.held == null ? 'neutral' : 'success') + '<span>Shows how much of this year’s business income should be set aside for taxes, next to what’s in the account you keep it in. Use the percentage your CPA gives you. This is a guide, not tax advice.</span></div>'
			+ '<div class="dd-taxf"><label><span>Set aside</span><span class="dd-dol"><input type="number" min="0" max="60" step="0.5" data-taxpct value="' + X.pct + '"><i>%</i></span></label>'
			+ '<label><span>Estimated tax already paid in ' + yNow + '</span><span class="dd-dol"><i>$</i><input type="number" min="0" step="1" data-taxpaid value="' + (X.paid || '') + '" placeholder="0"></span></label></div>'
			+ '<p class="dd-taxh">The account(s) the tax money sits in</p><div class="dd-taxa">' + (X.accounts.length ? X.accounts.map(function (a) { return '<label><input type="checkbox" data-taxacct value="' + esc(a.mask) + '"' + (X.acct.indexOf(a.mask) > -1 ? ' checked' : '') + '><span>' + esc((a.business ? 'Business ' : 'Personal ') + (a.type || '') + ' ••' + a.mask) + '</span><b>' + money2(a.balance) + '</b></label>'; }).join('') : '<p class="dd-help">Connect the bank under Google, bank &amp; AI to pick an account.</p>') + '</div>'
			+ '<label class="dd-taxcal"><input type="checkbox" data-taxcal' + (X.cal ? ' checked' : '') + '><span>Put the estimated tax due dates (Apr 15, Jun 15, Sep 15, Jan 15) on my business to-dos and calendar</span></label>'
			+ '<div class="dd-pbtns"><button type="button" class="dd-btn primary" data-taxsave>Save</button></div>'
			+ '<p class="dd-taxh">Year-end export for your CPA</p><p class="dd-help">One spreadsheet (CSV): income by source with Upwork at the full amount and its fees as a separate line, Connects and membership, Google Ads, business spending by category from the bank feed (Gusto payroll taxes and fees included; your own pay listed apart), and every transaction behind the totals.</p>'
			+ '<div class="dd-pbtns">' + [yNow, yNow - 1].map(function (y) { return '<button type="button" class="dd-btn secondary" data-taxcsv="' + y + '">' + lu('download', 14) + y + ' for the CPA</button>'; }).join('') + '</div></section>';
	}
	/* ---------- Get Reviews: pick past clients and email them a Google review request ---------- */
	var REV_PER = 25;
	function revEmail(k) { if (k.email) { return k.email; } var p = projectsOf(k.id).filter(function (c) { return c.email; })[0]; return p ? p.email : ''; }
	function revBiz(k) { if (k.company) { return k.company; } var p = projectsOf(k.id).filter(function (c) { return c.name !== k.name; })[0]; return p ? p.name : ''; }
	function reviewsView() {
		S.revSel = S.revSel || {};
		// Most recently finished project first; clients with nothing completed go last, A–Z.
		var lastDone = {}; S.clients.forEach(function (k) { lastDone[k.id] = projectsOf(k.id).filter(function (c) { return c.list === 'complete'; }).map(function (c) { return doneDate(c) || ''; }).sort().pop() || ''; });
		var list = S.clients.slice().sort(function (a, b) { return lastDone[a.id] !== lastDone[b.id] ? (lastDone[a.id] < lastDone[b.id] ? 1 : -1) : a.name.localeCompare(b.name); });
		var pages = Math.max(1, Math.ceil(list.length / REV_PER)), pg = Math.min(Math.max(1, S.revPage || 1), pages);
		var rows = list.slice((pg - 1) * REV_PER, pg * REV_PER);
		var nSel = Object.keys(S.revSel).filter(function (k) { return S.revSel[k]; }).length;
		var pageIds = rows.filter(function (k) { return revEmail(k); }).map(function (k) { return k.id; });
		var allOn = pageIds.length && pageIds.every(function (id) { return S.revSel[id]; });
		var pager = '';
		if (pages > 1) {
			pager = '<nav class="dwdc-pager">' + (pg > 1 ? '<button data-revpage="' + (pg - 1) + '">‹ Prev</button>' : '<span></span>');
			for (var i = 1; i <= pages; i++) { pager += '<button class="' + (i === pg ? 'on' : '') + '" data-revpage="' + i + '">' + i + '</button>'; }
			pager += (pg < pages ? '<button data-revpage="' + (pg + 1) + '">Next ›</button>' : '') + '</nav>';
		}
		return '<div class="dwdc-revbar"><div><b>' + nSel + '</b> selected' + (nSel ? ' <button class="dwdc-lnk sm2" data-revclear>Clear</button>' : '') + '<small>Check the clients you want to ask, on any page. Your picks stay checked as you move between pages.</small></div>'
			+ '<a class="dwdc-lnk dwdc-revprev" href="' + esc(DWDC.api + '/reviews/preview?_wpnonce=' + DWDC.nonce) + '" target="_blank" rel="noopener">Preview email</a><a class="dwdc-lnk dwdc-revprev" href="' + esc(DWDC.api + '/reviews/preview?upwork=1&_wpnonce=' + DWDC.nonce) + '" target="_blank" rel="noopener">Preview with Upwork</a><button class="dwdc-btn coral" data-revsend' + (nSel ? '' : ' disabled') + '>' + ic('mail', 15) + 'Send mass review request email' + (nSel ? ' (' + nSel + ')' : '') + '</button></div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-rev head"><span>Name</span><span>Business</span><span>Email</span><span class="r"><label class="dwdc-revall"><input type="checkbox" data-revall' + (allOn ? ' checked' : '') + '> Select page</label></span></div>'
			+ rows.map(function (k) {
				var em = revEmail(k), on = !!S.revSel[k.id];
				return '<div class="dwdc-grid g-rev row' + (on ? ' sel' : '') + '"><span><a class="dwdc-clink" href="#cl/' + k.id + '">' + esc(k.name) + '</a></span><span class="sec ell">' + esc(revBiz(k) || '—') + (lastDone[k.id] ? '<small class="dwdc-revdone">Finished ' + fmt(lastDone[k.id], true) + '</small>' : '') + '</span><span class="sec ell">' + esc(em || 'No email on file') + '</span>'
					+ '<span class="r dd-revacts">' + (em ? '<label class="dwdc-revchk dd-revup" title="Also ask for 5-star feedback on the Upwork contract"><input type="checkbox" data-revup="' + k.id + '"' + (revUp(k) ? ' checked' : '') + '><span>Upwork</span></label><label class="dwdc-revchk"><input type="checkbox" data-revpick="' + k.id + '"' + (on ? ' checked' : '') + '><span>Email review request</span></label>' : '<em class="mut">Add an email first</em>')
					+ (k.review_sent ? '<small class="dwdc-revsent">Asked ' + fmt(k.review_sent, true) + '</small>' : '') + '</span></div>';
			}).join('') + '</div>'
			+ '<div class="dwdc-revfoot"><span class="mut">Showing ' + ((pg - 1) * REV_PER + 1) + '–' + Math.min(pg * REV_PER, list.length) + ' of ' + list.length + ' clients</span>' + pager + '</div>';
	}
	// Upwork client? (a project came from or was paid through Upwork) → the Upwork box starts checked.
	function revUpDefault(k) { return projectsOf(k.id).some(function (c) { return /upwork/i.test([c.lead_source, c.pay_method, c.source].join(' ')); }); }
	function revUp(k) { S.revUp = S.revUp || revUpSaved(); return S.revUp[k.id] === undefined ? revUpDefault(k) : !!S.revUp[k.id]; }
	function sendReviews(btn) {
		var ids = Object.keys(S.revSel).filter(function (k) { return S.revSel[k]; }).map(Number);
		if (!ids.length) { return; }
		if (!confirm('Send the review request email to ' + ids.length + ' client' + (ids.length === 1 ? '' : 's') + '?')) { return; }
		btn.disabled = true; btn.textContent = 'Sending…';
		var sent = 0, failed = 0, chunks = [];
		for (var i = 0; i < ids.length; i += 20) { chunks.push(ids.slice(i, i + 20)); }
		chunks.reduce(function (p, ch) { return p.then(function () { return api('/reviews', 'POST', { ids: ch, upwork: ch.filter(function (id) { var k = clientRec(id); return k && revUp(k); }) }).then(function (r) { sent += (r.sent || []).length; failed += (r.failed || []).length; }); }); }, Promise.resolve())
			.then(function () { S.revSel = {}; return reload(); })
			.then(function () { render(); toast('Review request sent to ' + sent + ' client' + (sent === 1 ? '' : 's') + (failed ? ' · ' + failed + ' didn’t send' : ''), !!failed); })
			.catch(function (e) { render(); fail(e); });
	}
	/* ---------- Ask AI: a small chat window about money, projects and trends ---------- */
	var CHAT = { msgs: [], busy: false, needKey: !DWDC.aiReady, scope: '' };
	/* Claude: a full page to ask anything (general questions, web search, writing) with Dream Desk's data and tools. */
	var CL = { msgs: [], busy: false };
	try { CL.msgs = JSON.parse(ddGet('dreamdesk-claude', '[]')) || []; } catch (e) { CL.msgs = []; }
	function clSave() { try { ddSet('dreamdesk-claude', JSON.stringify(CL.msgs.slice(-40))); } catch (e) {} }
	function ddClaude() {
		var sug = ['Write a friendly follow-up to a lead who went quiet', 'What should I charge for a 10-page WordPress site with booking?', 'Who owes me money right now?', 'Best way to speed up an Elementor site?'];
		var log = CL.msgs.length ? CL.msgs.map(function (m) { return '<div class="dd-cl-m ' + m.role + '">' + (m.role === 'assistant' ? '<span class="dd-cl-av">' + lu('sparkles', 16) + '</span><div class="dd-cl-b">' + mdLite(m.content) + '<button type="button" class="dd-cl-copy" data-clcopy aria-label="Copy">' + lu('copy', 14) + 'Copy</button></div>' : '<div class="dd-cl-b">' + esc(m.content).replace(/\n/g, '<br>') + '</div>') + '</div>'; }).join('')
			: '<div class="dd-cl-hi"><span class="dd-cl-logo">' + lu('sparkles', 28) + '</span><h2>How can I help, ' + esc(String(DWDC.user || 'Michael').split(' ')[0]) + '?</h2><p>Ask anything: questions, research, emails and proposals, or anything about your clients, projects and money in Dream Desk.</p><div class="dd-cl-sugs">' + sug.map(function (x) { return '<button type="button" data-clsug>' + esc(x) + '</button>'; }).join('') + '</div></div>';
		return '<div class="dd-cl"><div class="dd-cl-top"><span>' + lu('sparkles', 16) + '<b>Claude</b><small>Web search on · knows your Dream Desk</small></span>' + (CL.msgs.length ? '<button type="button" class="dd-btn ghost sm" data-clnew>' + lu('plus', 14) + 'New chat</button>' : '') + '</div>'
			+ '<div class="dd-cl-log">' + log + (CL.busy ? '<div class="dd-cl-m assistant"><span class="dd-cl-av">' + lu('sparkles', 16) + '</span><div class="dd-cl-b dd-cl-typing"><i></i><i></i><i></i></div></div>' : '') + '</div>'
			+ '<form class="dd-cl-f"><textarea name="q" rows="1" placeholder="Message Claude…" autocomplete="off"></textarea><button class="dd-btn primary" aria-label="Send"' + (CL.busy ? ' disabled' : '') + '>' + lu('arrow-up', 16) + '</button></form>'
			+ '<p class="dd-cl-note">Claude can make mistakes. Check important details.</p></div>';
	}
	function clScroll() { var lg = app.querySelector('.dd-cl-log'); if (lg) { lg.scrollTop = lg.scrollHeight; } }
	function clSend(q) {
		q = String(q || '').trim(); if (!q || CL.busy) { return; }
		CL.msgs.push({ role: 'user', content: q }); CL.busy = true; clSave(); render(); clScroll();
		api('/ask', 'POST', { messages: CL.msgs, scope: 'claude' }).then(function (r) {
			CL.msgs.push({ role: 'assistant', content: r.answer });
			if (r.changed) { reload(); }
		}).catch(function (e) {
			if (e.data && e.data.needs_key) { CL.msgs.pop(); toast('Add your Claude API key first: open Ask (bottom left) and paste it.', true); }
			else { CL.msgs.push({ role: 'assistant', content: 'Sorry, that didn’t work: ' + e.message }); }
		}).then(function () { CL.busy = false; clSave(); if (route().view === 'claude') { render(); clScroll(); var ta = app.querySelector('.dd-cl-f textarea'); if (ta) { ta.focus(); } } });
	}
	function mdLite(t) {
		var h = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
		var out = [], list = [];
		h.split('\n').forEach(function (l) {
			var m = l.match(/^\s*[-*•]\s+(.*)/) || l.match(/^\s*\d+[.)]\s+(.*)/);
			if (m) { list.push('<li>' + m[1] + '</li>'); return; }
			if (list.length) { out.push('<ul>' + list.join('') + '</ul>'); list = []; }
			if (l.trim()) { out.push('<p>' + l.replace(/^#+\s*/, '') + '</p>'); }
		});
		if (list.length) { out.push('<ul>' + list.join('') + '</ul>'); }
		return out.join('');
	}
	function chatEl() { return document.getElementById('dwdc-chat'); }
	function chatPaint() {
		var box = chatEl(); if (!box) { return; }
		var log = box.querySelector('.dwdc-chat-log');
		var sugg = CHAT.scope === 'desk' ? ['Who owes me money right now?', 'What to-dos are overdue or due this week?', 'Which leads need a follow-up?', 'Add a to-do to follow up with my newest lead tomorrow'] : CHAT.scope === 'personal' ? ['Where did my money go last month?', 'Which subscriptions should I cancel?', 'Am I spending more on dining than usual?', 'What bills and charges are coming up?'] : ['How much did I make in October vs September?', 'Who were my top 5 clients this year?', 'What were my slowest months in 2025?', 'Is my Upwork Connects spending paying off?'];
		if (CHAT.needKey) {
			log.innerHTML = '<div class="dwdc-chat-key"><b>Connect Claude</b><p>Paste your Claude API key to turn on Ask AI. It’s saved on your server and never shown in the browser.</p><p class="sm">Get one at console.anthropic.com → API Keys.</p><input type="password" placeholder="sk-ant-..." data-chatkey><button class="dwdc-btn" data-chatkeysave>Save key</button></div>';
			return;
		}
		log.innerHTML = (CHAT.msgs.length ? '' : '<div class="dwdc-chat-hi"><p>' + (CHAT.scope === 'desk' ? 'Ask about your clients, leads, projects, money, to-dos or past actions, or tell me to do something (log a payment or Connects, add a note or to-do, update a lead).' : CHAT.scope === 'personal' ? 'Ask me anything about your personal spending, subscriptions and bills.' : 'Ask me anything about your money, projects and trends.') + '</p>' + sugg.map(function (q) { return '<button class="dwdc-chat-sug" data-chatsug>' + esc(q) + '</button>'; }).join('') + '</div>')
			+ CHAT.msgs.map(function (m) { return '<div class="dwdc-chat-m ' + m.role + '">' + (m.role === 'assistant' ? mdLite(m.content) : esc(m.content)) + '</div>'; }).join('')
			+ (CHAT.busy ? '<div class="dwdc-chat-m assistant typing"><i></i><i></i><i></i></div>' : '');
		log.scrollTop = log.scrollHeight;
	}
	function chatSend(q) {
		q = String(q || '').trim(); if (!q || CHAT.busy) { return; }
		CHAT.msgs.push({ role: 'user', content: q }); CHAT.busy = true; chatPaint();
		api('/ask', 'POST', { messages: CHAT.msgs, scope: CHAT.scope }).then(function (r) {
			CHAT.msgs.push({ role: 'assistant', content: r.answer });
			if (r.changed) { if (route().id) { delete S.full[route().id]; } reload().then(render); }
		}).catch(function (e) {
			if (e.data && e.data.needs_key) { CHAT.needKey = true; CHAT.msgs.pop(); toast(e.message, true); }
			else { CHAT.msgs.push({ role: 'assistant', content: 'Sorry, that didn’t work: ' + e.message }); }
		}).then(function () { CHAT.busy = false; chatPaint(); });
	}
	function chatOpen(scope) {
		scope = scope || '';
		if (scope !== CHAT.scope) { CHAT.scope = scope; CHAT.msgs = []; }
		var box = chatEl();
		if (!box) {
			box = document.createElement('div'); box.id = 'dwdc-chat'; box.className = 'dwdc-chat';
			box.innerHTML = '<header><span class="dwdc-chat-ic">' + ic('bolt', 16) + '</span><div><b>Ask AI</b><small>About your money, projects &amp; trends</small></div><button data-chatclose aria-label="Close">' + ic('x', 18) + '</button></header>'
				+ '<div class="dwdc-chat-log"></div><form class="dwdc-chat-f"><textarea rows="1" placeholder="Ask a question…"></textarea><button class="dwdc-btn" aria-label="Send">' + ic('right', 16) + '</button></form>';
			document.body.appendChild(box);
			box.addEventListener('click', function (e) {
				var t = e.target;
				if (t.closest('[data-chatclose]')) { box.classList.remove('open'); var lb = document.getElementById('dwdc-askfab'); if (lb) { lb.classList.remove('on'); } return; }
				var sg = t.closest('[data-chatsug]'); if (sg) { chatSend(sg.textContent); return; }
				if (t.closest('[data-chatkeysave]')) {
					var k = box.querySelector('[data-chatkey]').value;
					api('/ask/key', 'POST', { key: k }).then(function () { CHAT.needKey = false; chatPaint(); toast('Claude connected'); }).catch(fail);
				}
			});
			var ta = box.querySelector('textarea');
			box.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = ta.value; ta.value = ''; ta.style.height = ''; chatSend(v); });
			ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); box.querySelector('form').requestSubmit(); } });
			ta.addEventListener('input', function () { ta.style.height = ''; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
		}
		var hd = box.querySelector('header div'); box.classList.toggle('dwdc-chat-left', CHAT.scope === 'desk'); var lb = document.getElementById('dwdc-askfab'); if (lb) { lb.classList.add('on'); }
		if (hd) { hd.innerHTML = CHAT.scope === 'desk' ? '<b>Ask Dream Desk</b><small>Clients, projects, money, to-dos &amp; history</small>' : CHAT.scope === 'personal' ? '<b>Ask AI · Personal money</b><small>Spending, subscriptions, bills &amp; trends</small>' : '<b>Ask AI</b><small>About your money, projects &amp; trends</small>'; }
		box.classList.add('open'); chatPaint();
		setTimeout(function () { var ta = box.querySelector('textarea'); if (ta && !CHAT.needKey) { ta.focus(); } }, 50);
	}
	// Workout log saves: written to the phone first (pending), then sent through the queue. Never re-renders.
	function fitSave(box, now) {
		var sets = [].map.call(box.querySelectorAll('.dd-fit-set'), function (r) { return [r.querySelector('[name=w]').value, r.querySelector('[name=r]').value]; }), d = box.getAttribute('data-fitdate'), ex = box.getAttribute('data-fitex'), k = box.getAttribute('data-fitk') || fitKey(ex), n = box.querySelector('[name=n]').value;
		fitWrite('log|' + d + '|' + k, { log: d, ex: ex, k: k, s: sets, n: n });
		clearTimeout(S.fitDeb); if (now) { fitFlush(); } else { S.fitDeb = setTimeout(fitFlush, 800); }
	}
	function fitSaveSetup(inp, now) {
		var k = inp.getAttribute('data-fitsetup'); fitWrite('setup|' + k, { setup: k, t: inp.value.trim().slice(0, 200) });
		clearTimeout(S.fitDeb); if (now) { fitFlush(); } else { S.fitDeb = setTimeout(fitFlush, 800); }
	}
	document.addEventListener('input', function (e) { var x = e.target; if (!x || !x.closest) { return; } if (x.hasAttribute && x.hasAttribute('data-fitsetup')) { fitSaveSetup(x, false); return; } var fb = x.closest('.dd-fit-log'); if (fb) { fitSave(fb, false); } });
	document.addEventListener('change', function (e) { var x = e.target; if (!x || !x.closest) { return; } if (x.hasAttribute && x.hasAttribute('data-fitsetup')) { fitSaveSetup(x, true); return; } var fb = x.closest('.dd-fit-log'); if (fb) { fitSave(fb, true); } });
	// Unsent log edits go out again when the signal comes back, when the page is shown again, and every 30 s.
	window.addEventListener('online', function () { fitFlush(); });
	document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { fitFlush(); } });
	setInterval(function () { if (fitPendN()) { fitFlush(); } }, 30000);
	document.addEventListener('input', function (e) { var ta = e.target; if (ta && ta.matches && ta.matches('.dd-fit-log textarea, .dd-mind-form textarea, .dd-mind-rvf textarea')) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; } });
	// Workout days on the to-do list open that day's log on the Fitness page.
	document.addEventListener('click', function (e) { var t = e.target; if (!t.closest) { return; } var el = t.closest('[data-ptask],[data-schedtask]'); if (!el || t.closest('[data-ptoggle],[data-toggle],[data-ptog],[data-ptodotog],.dd-tl-chk,input,[data-treset],[data-pdel],[data-del-task],.dd-tacts,button,a')) { return; } var id = el.getAttribute('data-ptask') || String(el.getAttribute('data-schedtask') || '').replace(/^p:/, ''), m = /^fit(\d{4})(\d\d)(\d\d)$/.exec(id); var mm = /^mind(\d{4})(\d\d)(\d\d)$/.exec(id); if (mm) { e.preventDefault(); e.stopPropagation(); S.modal = null; location.hash = 'mindfulness/' + mm[1] + '-' + mm[2] + '-' + mm[3]; return; } var rvm = /^(?:mindrv|mwr)(\d{4})(\d\d)(\d\d)$/.exec(id); if (rvm) { e.preventDefault(); e.stopPropagation(); S.modal = null; var rd = new Date(+rvm[1], +rvm[2] - 1, +rvm[3], 12), rmon = new Date(rd.getTime() - ((rd.getDay() + 6) % 7) * 864e5); S.mindRvWeek = rmon.getFullYear() + '-' + String(rmon.getMonth() + 1).padStart(2, '0') + '-' + String(rmon.getDate()).padStart(2, '0'); S.mindRvEdit = true; if (location.hash === '#mindfulness') { render(); } else { location.hash = 'mindfulness'; } setTimeout(function () { var c = document.querySelector('.dd-mind-rv'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); var ta = c.querySelector('textarea'); if (ta) { ta.focus({ preventScroll: true }); } } }, 400); return; } if (/^trv[it][a-z0-9]+$/.test(id)) { e.preventDefault(); e.stopPropagation(); S.modal = { type: 'trvinfo', id: id }; render(); return; } if (/^fitp[a-z0-9]+$/.test(id)) { e.preventDefault(); e.stopPropagation(); S.modal = null; location.hash = 'fitness/progress'; return; } if (m) { e.preventDefault(); e.stopPropagation(); S.modal = null; location.hash = 'fitness/' + m[1] + '-' + m[2] + '-' + m[3]; } }, true);
	document.addEventListener('submit', function (e) { var f = e.target; if (!f.matches || !f.matches('[data-mindrv]')) { return; } e.preventDefault(); e.stopPropagation(); var v = function (n) { return f.querySelector('[name=' + n + ']').value; }; api('/mindfulness/review', 'POST', { week: f.getAttribute('data-mindrv'), note: v('note') }).then(function (x) { S.mind = x; S.mindAt = Date.now(); S.mindRvEdit = false; S.mindRvWeek = null; render(); api('/personal').then(function (d) { S.pers = d; render(); }).catch(function () {}); toast('Weekly review saved'); }).catch(fail); }, true);
	document.addEventListener('submit', function (e) { var f = e.target; if (!f.matches || !f.matches('[data-mindform]')) { return; } e.preventDefault(); e.stopPropagation(); var mn = f.querySelector('[name=min]').value; if (MT.run && !mn) { mn = Math.max(1, Math.round((MT.len - MT.left) / 60)); } api('/mindfulness', 'POST', { date: f.getAttribute('data-mindform'), min: mn, note: f.querySelector('[name=note]').value, add: 1 }).then(function (x) { S.mind = x; S.mindAt = Date.now(); if (S.modal && S.modal.type === 'mindlog') { S.modal = null; } render(); api('/personal').then(function (d) { S.pers = d; render(); }).catch(function () {}); toast('Session logged 🙏'); }).catch(fail); }, true);
	document.addEventListener('submit', function (e) { var f = e.target; if (!f.matches || !f.matches('[data-fitbody]')) { return; } e.preventDefault(); e.stopPropagation(); var d = f.querySelector('[name=d]').value, wt = f.querySelector('[name=wt]').value, ws = f.querySelector('[name=ws]').value; if (!d || (wt === '' && ws === '')) { return; } fitPost({ body: d, wt: wt, ws: ws }).then(function (ok) { if (ok) { toast('Weigh-in saved'); } }); }, true);
	document.addEventListener('change', function (e) { var ck = e.target && e.target.getAttribute && e.target.getAttribute('data-fitchk'); if (ck) { fitPost({ chk: ck, on: e.target.checked ? 1 : 0 }); } });
	document.addEventListener('change', function (e) { var gk = e.target && e.target.getAttribute && e.target.getAttribute('data-fitgroc'); if (gk) { if (S.fit) { S.fit.state.groc[gk] = e.target.checked ? 1 : undefined; if (!e.target.checked) { delete S.fit.state.groc[gk]; } } e.target.closest('label').classList.toggle('on', e.target.checked); fitPost({ groc: gk, on: e.target.checked ? 1 : 0 }); return; } });
	document.addEventListener('change', function (e) { var rp = e.target && e.target.getAttribute && e.target.getAttribute('data-tresetpick'); if (rp && e.target.value) { S.modal = null; resetDue(rp, e.target.value); } });
	document.addEventListener('change', function (e) { var d = e.target; if (d && d.matches && d.matches('.dd-tr-add input[type=date]')) { d.classList.toggle('has', !!d.value); d.title = d.value ? 'Due ' + d.value : 'Pick a due date'; } });
	/* Floating "Ask" launcher, bottom-left on every Dream Desk page. */
	(function askFab() {
		if (!document.body) { document.addEventListener('DOMContentLoaded', askFab); return; }
		if (document.getElementById('dwdc-askfab')) { return; }
		var b = document.createElement('button'); b.id = 'dwdc-askfab'; b.type = 'button'; b.className = 'dwdc-askfab'; b.setAttribute('aria-label', 'Ask Dream Desk');
		b.innerHTML = '<span class="i">' + ic('bolt', 18) + '</span><span class="t">Ask</span>';
		document.body.appendChild(b);
		b.addEventListener('click', function () {
			var box = chatEl(), sc = route().view === 'personal' ? 'personal' : 'desk';
			if (box && box.classList.contains('open') && CHAT.scope === sc) { box.classList.remove('open'); b.classList.remove('on'); return; }
			chatOpen(sc);
		});
	})();
	/* ---------- shared pieces ---------- */
	function tile(tone, label, n, sub, href, attrs) {
		return '<a class="dwdc-tile t-' + tone + '"' + (href ? ' href="#' + href + '"' : '') + (attrs || '') + '><span class="dwdc-tile-h">' + label + '<i></i></span><strong>' + n + '</strong><small>' + sub + '</small></a>';
	}
	function mini(tone, label, n) { return '<div class="dwdc-mini t-' + tone + '"><small>' + label + '</small><strong>' + n + '</strong></div>'; }
	function secHead(title, count, right) { return '<div class="dwdc-sech"><h2>' + title + (count != null ? ' <span class="dwdc-cnt">' + count + '</span>' : '') + '</h2>' + (right || '') + '</div>'; }
	function emptyRow(t) { return '<div class="dwdc-none">' + t + '</div>'; }
	function moreFoot(key, shown, total) {
		return total > shown || S.more[key] ? '<div class="dwdc-tfoot"><span>Showing ' + Math.min(shown, total) + ' of ' + total + '</span>' + (total > shown ? '<button class="dwdc-lnk" data-more="' + key + '">Show all ' + ic('right', 14) + '</button>' : '') + '</div>' : '';
	}
	function due(t) {
		if (!t.due) { return '<span class="dwdc-due mut">No date</span>'; }
		var n = daysTo(t.due);
		if (n < 0 && !t.done) { return '<span class="dwdc-due deep">' + (-n) + 'd overdue</span>'; }
		if (n === 0) { return '<span class="dwdc-due blue">Today</span>'; }
		return '<span class="dwdc-due ' + (n > 0 && n <= 7 ? 'navy' : 'mut') + '">' + fmt(t.due) + '</span>';
	}
	// Home to-do list items: a project's to-dos fold into one row (when it has 2+), in your drag order.
	function todoItems(td) {
		var items = [], grp = {};
		td.forEach(function (t) {
			var n = t.contact ? td.filter(function (x) { return x.contact === t.contact; }).length : 0;
			if (n > 1) { if (!grp[t.contact]) { grp[t.contact] = { id: t.contact, tasks: [] }; items.push(grp[t.contact]); } grp[t.contact].tasks.push(t); }
			else { items.push({ id: t.id, task: t }); }
		});
		return inOrder('todos', items);
	}
	function todoRow(t, small) {
		var c = t.contact ? contact(t.contact) : null;
		var k = c ? clientOf(c) : null, cn = k ? k.name : (c ? c.person : '');
		var tag = c ? '<a class="dwdc-ttag" href="#client/' + c.id + '">' + ic('brief', 12) + '<b>' + esc(c.name) + '</b>' + (cn && cn !== c.name ? '<span>' + esc(cn) + '</span>' : '') + '</a>' : '';
		var meta = [t.due ? 'Due ' + fmt(t.due) : '', 'Added by Michael'].filter(Boolean).join(' · ');
		return '<div class="dwdc-todo' + (t.done ? ' done' : '') + (small ? ' sm' : '') + '" data-task="' + t.id + '"><span class="dwdc-chk" data-toggle="' + t.id + '" title="' + (t.done ? 'Mark not done' : 'Mark done') + '">' + ic('check', 12) + '</span>'
			+ '<span class="dwdc-tt"><b>' + esc(t.text) + '</b>' + (small ? '' : tag + '<small>' + meta + '</small>') + '</span>'
			+ due(t) + '<button class="dwdc-del" data-del-task="' + t.id + '" title="Delete to-do">' + ic('x', 14) + '</button></div>';
	}

	function setDone(tid, val) {
		var task = S.tasks.find(function (x) { return x.id === tid; });
		if (!task) { return; }
		task.done = val === undefined ? !task.done : val;
		task.done_at = task.done ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '';
		render();
		api('/task/' + tid, 'POST', { done: task.done }).catch(fail);
		if (task.done) { undoToast('To-do done', function () { setDone(tid, false); }); }
	}
	function undoToast(msg, fn) {
		var old = document.querySelector('.dwdc-toast.undo'); if (old) { old.remove(); }
		var t = document.createElement('div'); t.className = 'dwdc-toast undo'; t.innerHTML = '<span>' + esc(msg) + '</span><button type="button">Undo</button>';
		t.querySelector('button').onclick = function () { t.remove(); fn(); };
		document.body.appendChild(t); setTimeout(function () { t.classList.add('out'); }, 6000); setTimeout(function () { t.remove(); }, 6500);
	}
	function doneTasks() { return S.tasks.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.done_at || b.created || '') < (a.done_at || a.created || '') ? -1 : 1; }); }
	function reviewSend(what) {
		var items = S.pending || [], off = (S.modal && S.modal.off) || {};
		var pick = items.filter(function (x) { return !off[x.id]; }).map(function (x) { return x.id; });
		if (!pick.length) { toast('Nothing selected', true); return; }
		var body = what === 'approve' ? { approve: pick } : { dismiss: pick };
		S.modal.busy = true; render();
		api('/pending', 'POST', body).then(function (r) {
			S.pending = items.filter(function (x) { return pick.indexOf(x.id) < 0; });
			S.modal = S.pending.length ? { type: 'review', vals: {}, off: {} } : null;
			toast(what === 'approve' ? r.approved + ' added to Dream Desk' + (r.errors.length ? ' · ' + r.errors.length + ' failed' : '') : r.dismissed + ' dismissed');
			return reload();
		}).then(render).catch(function (e) { if (S.modal) { S.modal.busy = false; } fail(e); });
	}
	// Switched off for good: the morning Upwork check brings in payments, withdrawals and Connects charges by itself,
	// so Mike is never asked to upload an Upwork CSV. (The CSV upload stays available in Connections.)
	function csvRemind() {
		return;
		var d = DWDC.today || new Date().toISOString().slice(0, 10), start = d.slice(0, 8) + (+d.slice(8, 10) >= 15 ? '15' : '01');
		var snooze = ''; try { snooze = localStorage.getItem('dwdcCsvSnooze') || ''; } catch (e) {}
		if ((DWDC.upLast || '') >= start || snooze >= d || S.modal) { return; }
		S.modal = { type: 'csvremind', vals: {} }; render();
	}
	function loadPending(auto) {
		return api('/pending').then(function (x) {
			S.pending = x.items || [];
			var seen = ''; try { seen = sessionStorage.getItem('dwdcRevSeen') || ''; } catch (e) {}
			var sig = S.pending.map(function (i) { return i.id; }).join(',');
			if (auto && S.pending.length && seen !== sig && !S.modal) { try { sessionStorage.setItem('dwdcRevSeen', sig); } catch (e) {} S.modal = { type: 'review', vals: {}, off: {} }; }
			render();
			if (auto) { csvRemind(); }
		}).catch(function () {});
	}
	function reviewBar() {
		var n = (S.pending || []).length;
		return n ? '<button class="dwdc-revbar" data-review><span class="dwdc-revdot">' + n + '</span><span><b>' + n + ' new update' + (n === 1 ? '' : 's') + ' from your email</b><small>Review and approve before they’re added to Dream Desk</small></span>' + ic('right', 16) + '</button>' : '';
	}

	/* ---------- Dream Desk: helpers ---------- */
	function isProject(c) { return c.list === 'active' || c.list === 'limbo' || c.list === 'hold' || c.list === 'complete'; }
	// Everything with money still owed: open projects, plus completed ones you set an amount owed on after finishing.
	function owingList() { return S.contacts.filter(function (c) { return (isOpen(c) || (c.list === 'complete' && c.owedopen)) && num(c.balance) > 0; }); }
	function isOpen(c) { return c.list === 'active' || c.list === 'limbo' || c.list === 'hold'; }
	// Client type: Project (an open project), Hosting, Lead, else Past client.
	function clientType(cid) {
		var pp = projectsOf(cid);
		if (pp.some(isOpen)) { return 'Project'; }
		if (pp.some(function (c) { return num(c.hosting) > 0 && c.list !== 'archive'; })) { return 'Hosting'; }
		if (pp.length && pp.every(function (c) { return c.list === 'leads'; })) { return 'Lead'; }
		return 'Past client';
	}
	var CTYPE_TONE = { Project: 'blue', Hosting: 'navy', Lead: 'deep', 'Past client': 'steel' };
	function formRows() { return S.contacts.filter(function (c) { return c.entry_count; }).sort(function (a, b) { return (a.last_entry_date || '') < (b.last_entry_date || '') ? 1 : -1; }); }
	function formStatus(c) { return c.list === 'archive' ? 'Archived' : c.list === 'leads' ? (c.stage && c.stage !== 'new' ? 'Lead' : 'New') : 'Linked'; }
	function card(cls, head, body, foot) { return '<section class="dwdc-dcard ' + (cls || '') + '">' + head + '<div class="dwdc-dbody">' + body + '</div>' + (foot || '') + '</section>'; }
	function chead(icon, title, href) { return '<header class="dwdc-dhead">' + (icon ? '<span class="dwdc-dic">' + ic(icon, 18) + '</span>' : '') + '<h2>' + title + '</h2>' + (href ? '<a href="#' + href + '">Open ' + ic('right', 14) + '</a>' : '') + '</header>'; }
	function frow(label, val, href) { return '<a class="dwdc-frow" href="#' + href + '"><span>' + label + '</span><b>' + val + '</b>' + ic('right', 12) + '</a>'; }
	function statusPill(c) { return pill(LABEL[c.list] || c.list, TONE[c.list] || 'steel'); }
	function dot(c) { return '<i class="dwdc-sdot t-' + (TONE[c.list] || 'steel') + '"></i>'; }

	/* ---------- Home: today's client meetings (first thing on the page) ---------- */
	// The next upcoming meeting with this lead/client (matched by their email, or their first name in the meeting).
	function nextMeetingFor(c) {
		var M = S.meet, now = Date.now() / 1000;
		if (!M || !M.list || !c) { return null; }
		var em = String(c.email || '').toLowerCase(), first = String(c.person || '').trim().split(' ')[0].toLowerCase();
		var mine = M.list.filter(function (m) {
			if (m.te <= now) { return false; }
			var gs = (m.guests || []).map(function (g) { return String(g).toLowerCase(); });
			if (em && gs.indexOf(em) > -1) { return true; }
			return first.length > 2 && new RegExp('\\b' + first.replace(/[^a-z]/g, '') + '\\b', 'i').test((m.who || '') + ' ' + m.title);
		}).sort(function (a, b) { return a.ts - b.ts; });
		return mine[0] || null;
	}
	function meetBtn(c) {
		var m = nextMeetingFor(c);
		if (!m) { return ''; }
		var d = new Date(m.ts * 1000), now = new Date(), tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
		var day = d.toDateString() === now.toDateString() ? 'Today' : d.toDateString() === tm.toDateString() ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
		var when = day + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
		return m.link
			? '<a class="pv3-btn pv3-join" href="' + esc(m.link) + '" target="_blank" rel="noopener" title="' + esc(m.title) + '">' + ic('bolt', 14) + 'Join meeting · ' + esc(when) + '</a>'
			: '<span class="pv3-btn pv3-join off" title="' + esc(m.title) + '">' + ic('clock', 14) + 'Call · ' + esc(when) + '</span>';
	}
	// Meetings on Home: one slim line per meeting today (or tomorrow's, once today's are done). Nothing else.
	function meetBar() {
		var M = S.meet, now = Date.now() / 1000;
		if (!M || !M.list) { return ''; }
		var lt = new Date(), iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
		var tdy = iso(lt), tmd = iso(new Date(lt.getFullYear(), lt.getMonth(), lt.getDate() + 1));
		M.list.forEach(function (m) { var d = new Date(m.ts * 1000); m.date = iso(d); m.time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); });
		var left = M.list.filter(function (m) { return m.date === tdy && m.te > now; });
		var day = 'Today', list = left;
		// Only today's meetings here; tomorrow's live on the calendar.
		if (!list.length) { return ''; }
		var name = function (m) { var w = m.who && m.who !== m.title ? m.who : (m.title.match(/\bwith\s+([A-Z][\w'-]+(?:\s+[A-Z][\w'-]*\.?)?)/) || [])[1]; return w || m.title; };
		var until = function (m) { var d = Math.round((m.ts - now) / 60); return day !== 'Today' ? '' : m.ts <= now ? 'now' : d < 60 ? 'in ' + d + ' min' : d < 600 ? 'in ' + Math.floor(d / 60) + 'h' + (d % 60 ? ' ' + d % 60 + 'm' : '') : ''; };
		// Tapping a meeting opens its link (Zoom, Meet, Upwork); a call with no link opens that person's lead or project.
		var whose = function (m) {
			var em = (m.guests || []).map(function (g) { return String(g).toLowerCase(); }), first = String(name(m)).split(' ')[0].toLowerCase();
			var open = S.contacts.filter(function (c) { return c && ['leads', 'active', 'hold', 'limbo'].indexOf(c.list) > -1; });
			var hit = open.filter(function (c) { return c.email && em.indexOf(String(c.email).toLowerCase()) > -1; })[0];
			if (!hit && first.length > 2) { var ps = open.filter(function (c) { return String(c.person || '').split(' ')[0].toLowerCase() === first; }); hit = ps.length === 1 ? ps[0] : null; }
			return hit;
		};
		return '<section class="dwdc-mtl">' + list.map(function (m, i) {
			var u = until(m), who = m.link ? null : whose(m), href = m.link || (who ? '#client/' + who.id : '');
			var tag = href ? 'a href="' + esc(href) + '"' + (m.link ? ' target="_blank" rel="noopener"' : '') : 'div';
			return '<' + tag + ' class="dwdc-mtl-r' + (href ? ' go' : '') + (i === 0 && day === 'Today' ? ' next' : '') + '" title="' + esc(m.title) + '"><b class="dwdc-mtl-d">' + day + '</b><span class="dwdc-mtl-t">' + esc(m.time) + '</span><span class="dwdc-mtl-w" title="' + esc(m.title) + '">' + esc(name(m)) + (m.kind && m.kind !== 'Meeting' ? ' <em>· ' + esc(m.kind) + '</em>' : '') + '</span>'
				+ (u ? '<span class="dwdc-mtl-u">' + u + '</span>' : '') + (m.link ? '<span class="dwdc-mtl-j">Join</span>' : (who ? '<span class="dwdc-mtl-j ghost">Open</span>' : '')) + '</' + (href ? 'a' : 'div') + '>';
		}).join('') + '</section>';
	}
	// Home calendar: the next 7 days — calendar events (both Google accounts), personal and work to-dos, bills, meetings.
	function weekAgenda(P) {
		var off = S.wkOff || 0, t0 = new Date(DWDC.today + 'T12:00:00'); t0.setDate(t0.getDate() + off * 7);
		var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
		var short = function (tm) { var q = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(String(tm || '').trim()); return q ? (+q[1]) + (q[2] === '00' ? '' : ':' + q[2]) + q[3].toLowerCase() : ''; };
		var mins = function (tm) { var q = /^(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(tm || '')); return q ? (+q[1] % 12 + (/p/i.test(q[3] || '') ? 12 : 0)) * 60 + +q[2] : -1; };
		var days = '';
		for (var i = 0; i < 7; i++) {
			var d = new Date(t0); d.setDate(t0.getDate() + i); var ds = iso(d), its = [];
			if (P) {
				P.todos.filter(function (x) { return x.due === ds && !x.done; }).forEach(function (x) { its.push({ k: x.gevent ? (isFlight(x.text) ? 'fl' : 'ev') : 'pt', t: x.text, tm: x.time || '', go: 'data-ptask="' + x.id + '"' }); });
				P.bills.forEach(function (b) { var n = billNext(b); if (!n.paid && n.due === ds) { its.push({ k: 'bill', t: b.name + ' · ' + money(b.amount), tm: '', go: 'data-gobills' }); } });
			}
			// Work to-dos only show here when you dated them yourself (not project to-dos dated automatically).
			S.tasks.filter(function (x) { return !x.done && x.due === ds && x.due_set; }).forEach(function (x) { its.push({ k: 'wt', t: x.text, tm: '', go: 'data-task="' + x.id + '"' }); });
			its.sort(function (a, b) { return mins(a.tm) - mins(b.tm); });
			var rel = off * 7 + i, lbl = rel === 0 ? 'Today' : rel === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
			days += '<div class="dwdc-wa-d' + (rel === 0 ? ' today' : '') + '"><div class="dwdc-wa-h"><b>' + lbl + '</b><small>' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '</small></div><div class="dwdc-wa-list">'
				+ (its.length ? its.slice(0, 6).map(function (x) { return '<div role="button" tabindex="0" class="dwdc-wa-i ' + x.k + '" ' + x.go + ' title="' + esc(x.t) + '">' + (x.tm ? '<em>' + short(x.tm) + '</em>' : '') + esc(ptx(x.t)) + '</div>'; }).join('') + (its.length > 6 ? '<a class="dwdc-wa-more" href="#personal/calendar">+' + (its.length - 6) + ' more</a>' : '') : '<span class="dwdc-wa-none">—</span>') + '</div></div>';
		}
		var e7 = new Date(t0); e7.setDate(t0.getDate() + 6);
		var ttl = off === 0 ? 'Next 7 days' : off === 1 ? 'The 7 days after' : off === -1 ? 'Last 7 days' : t0.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' – ' + e7.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
		return card('cd-plain cd-week', '<header class="dwdc-dhead"><h2>' + ttl + '</h2><span class="dwdc-wa-nav"><button type="button" data-wkoff="-1" aria-label="Previous week">' + ic('left', 16) + '</button>' + (off ? '<button type="button" data-wkoff="0">Today</button>' : '') + '<button type="button" data-wkoff="1" aria-label="Next week">' + ic('right', 16) + '</button></span><a href="#personal/calendar">Calendar ' + ic('right', 14) + '</a></header>', '<div class="dwdc-wa">' + days + '</div>');
	}
	// Settings → Connections: every hookup in one place (Google accounts, bank, AI, Upwork, Stripe, PayPal).
	function connectionsView() {
		S.pConnOpen = true;
		return (S.health && S.health.items ? '<h2 class="dwdc-sech">Sync health</h2><section class="dd-card dd-healthall">' + healthList(S.health, true) + '</section>' : '')
			+ '<h2 class="dwdc-sech">Claude · ask about Dream Desk from your phone</h2>' + claudeConn()
			+ '<h2 class="dwdc-sech">Phone widget · Dream Desk on your Android home screen</h2>' + widgetConn()
			+ '<h2 class="dwdc-sech">Site email · sending through Google Workspace</h2>' + mailConn()
			+ '<h2 class="dwdc-sech">Google, bank &amp; AI</h2>' + connPanel().replace('<button class="dwdc-cardh dwdc-colh" data-pconnopen', '<div class="dwdc-cardh" data-x').replace(/<\/button>(<div class="dwdc-conns">)/, '</div>$1')
			+ '<h2 class="dwdc-sech">Google Drive · client upload folders</h2>' + driveConn()
			+ '<h2 class="dwdc-sech">AI Instructions · your house rules</h2>' + rulesConn()
			+ '<h2 class="dwdc-sech">Taxes · set-aside and CPA export</h2>' + taxConn()
			+ '<h2 class="dwdc-sech">' + esc(DWDC.meetName || 'Zoom') + ' · meeting invites</h2>' + zoomConn()
			+ '<h2 class="dwdc-sech">Payments &amp; Upwork</h2><section class="dwdc-card pad dwdc-mcard wide">' + connCard() + '</section>';
	}
	// Claude connector: the private, read-only link the Claude app uses to read Dream Desk directly (no browser needed).
	function claudeConn() {
		if (!S.clink && !S.clinkLoading) { S.clinkLoading = true; api('/claude-link').then(function (x) { S.clink = x; S.clinkLoading = false; render(); }).catch(function () { S.clinkLoading = false; }); }
		var C = S.clink;
		if (!C) { return '<section class="dd-card dd-drvc"><p class="dd-help">Loading…</p></section>'; }
		return '<section class="dd-card dd-drvc dd-wgt"><ol class="dd-wgt-steps">'
			+ '<li><b>Copy your private link.</b><div class="dd-wgt-link"><input readonly value="' + esc(C.url) + '" data-clinkval><button type="button" class="dd-btn secondary sm" data-clinkcopy>' + lu('copy', 14) + 'Copy link</button></div></li>'
			+ '<li><b>Add it to Claude:</b> on claude.ai open Customize → Connectors → Add custom connector. Name it Dream Desk, paste the link as the server URL, pick “No sign-in” if it asks, and click Add. You only do this once, and it then works in the Claude app on your phone too.</li>'
			+ '<li><b>Ask Claude</b> “What’s on my Dream Desk today?” It reads your to-dos, calendar, meetings, projects, clients, client emails and money pages straight from here, with your computer off.</li></ol>'
			+ '<p class="dd-help">' + (C.last ? 'Claude last read Dream Desk on ' + esc(C.last) + '. ' : 'Claude has not read Dream Desk through this link yet. ') + 'The link only reads. It can’t change anything in Dream Desk, and passwords and keys are never sent. Anyone who has the link can read the same things without signing in, so keep it private. If it ever gets out, <button type="button" class="dd-lnk" data-clinknew>make a new link</button>. The old one stops working right away.</p></section>';
	}
	// Android widget: download the app and copy the private, read-only link it loads today's summary from.
	function widgetConn() {
		if (!S.wlink && !S.wlinkLoading) { S.wlinkLoading = true; api('/widget-link').then(function (x) { S.wlink = x; S.wlinkLoading = false; render(); }).catch(function () { S.wlinkLoading = false; }); }
		var W = S.wlink;
		if (!W) { return '<section class="dd-card dd-drvc"><p class="dd-help">Loading…</p></section>'; }
		return '<section class="dd-card dd-drvc dd-wgt"><ol class="dd-wgt-steps">'
			+ '<li><b>Install the app on your phone.</b> Open this page on your Android phone and tap <a class="dd-btn primary sm" href="' + esc(W.apk) + '">' + lu('download', 14) + 'Download the widget app</a>. Android will ask you to allow installs from Chrome. That’s expected, because the app isn’t from the Play Store.</li>'
			+ '<li><b>Copy your private link</b> and paste it into the app, then tap Save.<div class="dd-wgt-link"><input readonly value="' + esc(W.url) + '" data-wlinkval><button type="button" class="dd-btn secondary sm" data-wlinkcopy>' + lu('copy', 14) + 'Copy link</button></div></li>'
			+ '<li><b>Add the widget:</b> long-press your home screen → Widgets → Dream Desk, and drag it on. It refreshes every 30 minutes, or tap ↻ on it. Tap the widget to open Dream Desk.</li></ol>'
			+ '<p class="dd-help">The link shows today’s to-dos, next event, meditation, workout and money to anyone who has it, without signing in. Keep it private. If it ever gets out, <button type="button" class="dd-lnk" data-wlinknew>make a new link</button>. The old one stops working right away.</p></section>';
	}
	function mailConn() {
		if (!S.smtp && !S.smtpLoading) { S.smtpLoading = true; api('/sitemail').then(function (x) { S.smtp = x; S.smtpLoading = false; render(); }).catch(function () { S.smtpLoading = false; }); }
		var M = S.smtp;
		if (!M) { return '<section class="dd-card dd-drvc"><p class="dd-help">Loading…</p></section>'; }
		if (M.google) {
			return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill('Connected', 'success') + '<span>Every email the website sends (onboarding forms, client emails, invoices, new-lead alerts) goes out through your Google Workspace account as <b>' + esc(M.user) + '</b>, signed by Google, so it lands in inboxes instead of spam. A copy of each shows in your Gmail Sent folder.</span></div>'
				+ '<div class="dd-pbtns"><button type="button" class="dd-btn ghost" data-smtptest>Send me a test email</button><button type="button" class="dd-btn ghost" data-smtpnew>Use a new app password</button></div>'
				+ (S.smtpNew ? mailForm(M) : '') + '</section>';
		}
		return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill('Not connected', 'warning') + '<span>Right now the website sends email from the web server without Google’s signature, so strict inboxes (like TECHNE Talent’s) can quarantine onboarding forms and client emails. Connect it once and every site email goes out through Google Workspace as <b>' + esc(M.user) + '</b>.</span></div>' + mailForm(M) + '</section>';
	}
	function mailForm(M) {
		return '<ol class="dd-smtpsteps"><li>Open <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">Google app passwords</a>, signed in as <b>' + esc(M.user) + '</b>. If Google asks, turn on 2-Step Verification first.</li><li>Type <b>Website</b> as the name and click <b>Create</b>.</li><li>Copy the 16-letter password Google shows, paste it below and click <b>Connect</b>.</li></ol>'
			+ '<div class="dwdc-farow dd-smtprow"><input type="password" data-smtppass autocomplete="new-password" placeholder="abcd efgh ijkl mnop" class="dd-smtpin"><button type="button" class="dd-btn primary" data-smtpsave>Connect</button></div>'
			+ '<p class="dd-help">Dream Desk checks the password with Google first. Nothing changes until Google accepts it, so site email keeps working either way.</p>';
	}

	/* ---------- Travel: trips with a day-by-day itinerary, a to-do list, and a paste box ---------- */
	function trLoad(force) {
		if ((!S.travel || force) && !S.trLoading) { S.trLoading = true; api('/travel').then(function (x) { S.travel = x; S.trLoading = false; render(); }).catch(function (er) { S.trLoading = false; fail(er); }); }
		return S.travel;
	}
	function trTrip() {
		var T = S.travel, L = (T && T.trips) || [];
		var pick = L.filter(function (x) { return x.id === S.trSel; })[0];
		if (!pick) { pick = L.filter(function (x) { return (x.end || x.start || '9') >= DWDC.today; })[0] || L[L.length - 1]; }
		return pick || null;
	}
	function trSave(trip, msg) {
		return api('/travel', 'POST', { trip: trip }).then(function (x) { S.travel = x; S.trSel = x.trip; render(); if (msg) { toast(msg); } }).catch(fail);
	}
	function trDay(d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'No date'; }
	// Days between departure and arrival ("Sun, Nov 29 · 7:35 PM" → "Mon, Nov 30 · 6:40 AM" is 1), for the "+1" mark.
	function trNext(dep, arr) {
		var d = function (s) { var m = /([A-Z][a-z]{2}) (\d{1,2})/.exec(String(s || '').split('·')[0].replace(/^[A-Za-z]{3},\s*/, '')); return m ? new Date(m[1] + ' ' + m[2] + ' 2026').getTime() : NaN; };
		var a = d(arr), b = d(dep), n = Math.round((a - b) / 864e5);
		if (n < 0) { n += 365; }
		return isNaN(n) ? 0 : n;
	}
	// The dinner for a date: a fixed day from the plan, else the repeating rotation counted from dinner_start.
	function dinnerOn(P, d) {
		var R = (P && P.dinner_rot) || [], L = (P && P.dinner_list) || {}, fx = (P && P.dinner_fixed) || {};
		if (!R.length) { return null; }
		var n = Math.round((new Date(d + 'T12:00:00') - new Date(((P && P.dinner_start) || '2026-01-01') + 'T12:00:00')) / 864e5), id = fx[d] || R[((n % R.length) + R.length) % R.length];
		return L[id] ? Object.assign({ id: id }, L[id]) : null;
	}
	/* Home: Today's wellness strip (meditation, workout, progress). Each tile opens its page. */
	function wellStrip() {
		var M = mindLoad(), F = fitLoad(), T = DWDC.today, tiles = [];
		var tile = function (href, cls, icon, label, val, sub) { return '<a class="dd-well-t ' + cls + '" href="' + href + '"><span class="dd-well-i">' + lu(icon, 18) + '</span><span class="dd-well-b"><small>' + esc(label) + '</small><b>' + esc(val) + '</b><em>' + esc(sub) + '</em></span></a>'; };
		if (M) {
			var ML = M.log || {}, st = mindStreaks(ML, M.today || T), dn = ML[M.today || T];
			tiles.push(dn ? tile('#mindfulness', 'done', 'leaf', 'Meditation', 'Done ✓' + (dn.min ? ' · ' + dn.min + ' min' : ''), st.cur > 1 ? st.cur + '-day streak' : 'Streak started') : tile('#mindfulness', 'todo', 'leaf', 'Meditation', 'Meditate today', st.cur ? st.cur + '-day streak · keep it going' : 'Start a streak'));
		}
		if (F) {
			var P = F.plan, fs = F.state, td = fitDay(P, T), fd = fs.done || {};
			if (td.kind === 'pre') { var lf = Math.round((new Date(P.start + 'T12:00:00') - new Date(T + 'T12:00:00')) / 864e5); tiles.push(tile('#fitness', 'soon', 'dumbbell', 'Workout', 'Starts ' + new Date(P.start + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), lf + ' day' + (lf === 1 ? '' : 's') + ' to go')); }
			else if (td.kind === 'lift') { tiles.push(fd[T] ? tile('#fitness/' + T, 'done', 'dumbbell', 'Workout', 'Done ✓', td.w.name) : tile('#fitness/' + T, 'todo', 'dumbbell', 'Workout', td.w.name, td.w.ex.length + ' exercises · tap to log')); }
			else { var nx = ''; for (var i = 1; i < 7 && !nx; i++) { var dd = fitAdd(T, i), x = fitDay(P, dd); if (x.kind === 'lift') { nx = new Date(dd + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }); } } tiles.push(tile('#fitness', 'walk', 'footprints', 'Workout', 'Walk 25–30 min', nx ? 'Next lift: ' + nx : 'Rest day')); }
		}
		var dn2 = F ? dinnerOn(F.plan, T) : null;
		if (dn2) { tiles.push('<button type="button" class="dd-well-t dinner" data-dinner="' + T + '"><span class="dd-well-i">' + lu('utensils', 18) + '</span><span class="dd-well-b"><small>Dinner</small><b>' + esc(dn2.name) + '</b></span></button>'); }
		return tiles.length ? '<div class="dd-well n' + tiles.length + '">' + tiles.join('') + '</div>' : '';
	}
	/* Send quote: an email in Mike's usual quote wording, built from the price typed in, plus (optionally) an
	   invoice for the first half. Upwork leads get the text to paste into Upwork instead (payments must go through Upwork). */
	function quoteUpwork(c) {
		var isUp = function (x) { return /upwork/i.test(String((x.lead_source || '') + ' ' + (x.source || '') + ' ' + (x.pay_method || ''))); };
		if (isUp(c)) { return true; }
		// Same person reached out on Upwork first (e.g. "Melanie W." on Upwork, "Melanie West" on the website form)?
		var key = function (n) { var p = String(n || '').toLowerCase().replace(/[^a-z\s]/g, ' ').trim().split(/\s+/); return p.length > 1 && p[0] ? p[0] + ' ' + p[p.length - 1].charAt(0) : ''; }, me = key(c.person);
		return !!me && (S.contacts || []).some(function (x) { return x.id !== c.id && isUp(x) && key(x.person) === me; });
	}
	function qMoney(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
	function quoteText(v) {
		var amt = num(v.amount), half = Math.round(amt / 2), lines = [];
		var site = v.site ? v.site : 'your website';
		lines.push('Hi ' + (v.first || 'there') + ',', '', v.opener || 'Thanks for meeting with me today. Here’s the quote, as discussed.', '');
		lines.push('For the full ' + (v.kind || 'design and development') + ' of ' + site + ', my fixed quote is ' + (amt ? qMoney(amt) : '$___') + '. Here’s what that includes:', '');
		String(v.extra || '').split(/\r?\n/).map(function (x) { return x.replace(/^[\s•\-*✅]+/, '').trim(); }).filter(Boolean).forEach(function (x) { lines.push('✅ ' + x); });
		lines.push('✅ Custom design & full development (no pre-made templates)',
			'✅ Unlimited revisions. I work until it’s exactly how you want it',
			'✅ Fully responsive across desktop, tablet and mobile, so the site looks great on any device',
			'✅ Automated site backups configured',
			'✅ 1-on-1 training so you can confidently manage your own site',
			'✅ 2 months of post-launch support. If you need help with anything at all once the site is live, reach out and I’ll help, free of charge. This is my promise that I won’t go MIA once I’m paid. Many freelancers do; I don’t.', '');
		lines.push('I always start with just the homepage first, so you can review the look and feel before I build the rest of the pages. From there I’ll build the full site on a private staging link for you to review, and we launch when you’re 100% happy with it.', '');
		lines.push('Payment: I usually do half to start and half when finished: ' + (amt ? qMoney(half) : '$___') + ' up front to kick things off, and the remaining ' + (amt ? qMoney(amt - half) : '$___') + ' once the site is live and you’re 100% happy with it.');
		if (v.miles && amt) {
			var a = Math.round(amt * 0.37 / 50) * 50, b = a, cc = amt - a - b;
			lines.push('', 'Since this is a larger, more time-consuming project, I’m also comfortable splitting it into 3 milestones if you’d prefer:', '1. Site map and homepage design: ' + qMoney(a), '2. Full site built on a private staging link for your review: ' + qMoney(b), '3. Final revisions, testing and launch: ' + qMoney(cc), '', 'Whichever works best for you is fine with me.');
		}
		if (v.invoice && amt) { lines.push('', 'I’ve also sent over an invoice for the first half (' + qMoney(half) + ') in a separate email, so we can get started as soon as you’re ready.'); }
		lines.push('', 'I go above and beyond for each client that I work with, giving you my full time and attention until the project is completed exactly as you envision, or better. This is the reason for my 100% job success on Upwork and 5 stars on Google.', '');
		lines.push('Hope this helps. Let me know if you have any questions or want to hop on another call to discuss kick off. I can start on this right away, just give me the green light and we can rock and roll.');
		return lines.join('\n');
	}
	function openQuote(pid) {
		var c = S.full[pid] || contact(pid); if (!c) { return; }
		var k = clientOf(c) || {}, who = c.person || k.name || '', up = quoteUpwork(c);
		var site = String(c.website || k.website || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
		var v = { to: c.email || k.email || '', first: String(who).trim().split(/\s+/)[0] || '', site: site, kind: c.ptype_now === 'build' || /new/i.test(c.ptype || '') ? 'design and development' : 'redesign and development', amount: num(c.price) ? String(num(c.price)) : '', extra: '', opener: 'Thanks for meeting with me today. Here’s the quote, as discussed.', miles: num(c.price) >= 6000, invoice: !up, via: c.pay_method === 'PayPal' ? 'paypal' : 'stripe' };
		v.subject = 'Website quote' + (site ? ' for ' + site : '');
		v.text = quoteText(v);
		S.modal = { type: 'quote', pid: pid, up: up, vals: v, edited: false };
		render(); focusIn('[name=amount]');
	}
	function quoteModal(m) {
		var v = m.vals, amt = num(v.amount), half = Math.round(amt / 2), c = contact(m.pid) || {};
		return '<div class="dwdc-overlay" data-close-modal></div><form class="dwdc-modal dd-drawer dd-emm dd-qf"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
			+ '<p class="dd-stm-k">Quote · ' + esc(c.name || '') + '</p><h2 class="dd-dh">Send a quote</h2>'
			+ (m.up ? '<p class="dd-q-warn">' + lu('alert-circle', 14) + '<span>This lead came through Upwork, so payment has to go through an Upwork contract. Copy the text below into your Upwork message instead of emailing an invoice.</span></p>' : '')
			+ '<div class="dd-q-row"><label class="dd-eml"><span>Price</span><input name="amount" inputmode="decimal" required value="' + esc(v.amount) + '" placeholder="e.g. 4000"></label><label class="dd-eml"><span>Website</span><input name="site" value="' + esc(v.site) + '" placeholder="theirsite.com"></label></div>'
			+ '<label class="dd-eml"><span>To</span><input type="email" name="to" value="' + esc(v.to) + '" placeholder="client@email.com"></label>'
			+ '<label class="dd-eml"><span>Subject</span><input name="subject" value="' + esc(v.subject) + '"></label>'
			+ '<label class="dd-eml"><span>What’s specific to this project (optional, one per line)</span><textarea name="extra" rows="3" placeholder="FareHarbor booking on every trip&#10;Redirects from all your current pages">' + esc(v.extra) + '</textarea></label>'
			+ '<div class="dd-q-opts"><label><input type="checkbox" name="miles"' + (v.miles ? ' checked' : '') + '> Also offer 3 milestones (bigger jobs)</label>'
			+ (m.up ? '' : '<label><input type="checkbox" name="invoice"' + (v.invoice ? ' checked' : '') + '> Also send an invoice for the first half <b data-qhalf>' + (amt ? qMoney(half) : '') + '</b> by <select name="via"><option value="stripe"' + (v.via !== 'paypal' ? ' selected' : '') + '>Stripe</option><option value="paypal"' + (v.via === 'paypal' ? ' selected' : '') + '>PayPal</option></select></label>') + '</div>'
			+ '<label class="dd-eml"><span>Message' + (m.edited ? ' · edited by you' : ' · fills in from the fields above') + '</span><textarea name="text" rows="14">' + esc(v.text) + '</textarea></label>'
			+ '<p class="dd-stm-n">' + (m.up ? 'Copy this into your Upwork message.' : 'Sent from <b>mike@dreamwebdigital.com</b> with your signature. A copy is saved in the project notes and the price is saved on the project.') + '</p>'
			+ '<div class="dd-stm-b">' + (m.up ? '' : '<button class="dd-btn primary" type="submit">' + lu('mail', 14) + 'Send quote</button>') + '<button type="button" class="dd-btn ' + (m.up ? 'primary' : 'secondary') + '" data-qcopy>' + lu('copy', 14) + 'Copy text</button><button type="button" class="dd-btn ghost" data-close-modal>Cancel</button></div></form>';
	}
	document.addEventListener('input', function (e) {
		var f = e.target.closest && e.target.closest('.dd-qf'); if (!f || !S.modal || S.modal.type !== 'quote') { return; }
		var m = S.modal, v = m.vals, el = e.target;
		if (el.name === 'text') { v.text = el.value; m.edited = true; return; }
		v[el.name] = el.type === 'checkbox' ? el.checked : el.value;
		var hb = f.querySelector('[data-qhalf]'); if (hb) { hb.textContent = num(v.amount) ? qMoney(Math.round(num(v.amount) / 2)) : ''; }
		if (!m.edited) { v.text = quoteText(v); var ta = f.querySelector('[name=text]'); if (ta) { ta.value = v.text; } }
	}, true);
	document.addEventListener('change', function (e) { var f = e.target.closest && e.target.closest('.dd-qf'); if (!f || !S.modal || S.modal.type !== 'quote' || e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT') { return; } e.target.dispatchEvent(new Event('input', { bubbles: true })); }, true);
	document.addEventListener('click', function (e) {
		var t = e.target.closest && e.target.closest('[data-quote],[data-qcopy]'); if (!t) { return; }
		e.preventDefault(); e.stopPropagation();
		if (t.hasAttribute('data-quote')) { var qid = +t.getAttribute('data-quote'); if (!S.full[qid]) { load(qid); } openQuote(qid); return; }
		var tx = S.modal && S.modal.vals ? S.modal.vals.text : ''; if (navigator.clipboard) { navigator.clipboard.writeText(tx).then(function () { toast('Quote copied'); }).catch(function () { toast('Couldn’t copy, select the text and copy it', true); }); }
	}, true);
	document.addEventListener('submit', function (e) {
		var f = e.target; if (!f.classList || !f.classList.contains('dd-qf') || !S.modal || S.modal.type !== 'quote') { return; }
		e.preventDefault(); e.stopPropagation();
		var m = S.modal, v = m.vals, amt = num(v.amount), half = Math.round(amt / 2), btn = f.querySelector('.dd-btn.primary');
		if (m.up) { return; }
		if (!amt) { toast('Type the price first', true); focusIn('[name=amount]'); return; }
		if (!/^\S+@\S+\.\S+$/.test(v.to)) { toast('Add their email address', true); focusIn('[name=to]'); return; }
		if (/\$___/.test(v.text)) { toast('The message still has a blank price. Turn off your edits or fix it in the message.', true); return; }
		btn.disabled = true; btn.lastChild.textContent = 'Sending…';
		var c = S.full[m.pid] || contact(m.pid) || {};
		api('/send-email', 'POST', { to: v.to, subject: v.subject, text: v.text, contact: m.pid }).then(function (x) {
			if (!x.sent) { throw new Error('The email didn’t go out. Check the email connection under Settings.'); }
			var jobs = [api('/contact/' + m.pid, 'POST', { price: String(amt) }).then(upsert).catch(function () {})];
			if (v.invoice) { jobs.push(api('/contact/' + m.pid + '/invoices', 'POST', { via: v.via || 'stripe', due: '7', email: v.to, name: c.person || '', memo: 'First half to get started. The remaining ' + qMoney(amt - half) + ' is due once the site is live.', items: [{ d: (c.name || 'Website') + ': first half (50%)', a: String(half) }], send: true }).then(function () { return 'inv'; }).catch(function (er) { return er; })); }
			return Promise.all(jobs);
		}).then(function (r) {
			var ie = r[1] && r[1] !== 'inv' ? r[1] : null;
			S.modal = null; delete S.full[m.pid]; render();
			toast(ie ? 'Quote sent, but the invoice failed: ' + (ie.message || 'try + Invoice') : 'Quote sent to ' + v.to + (v.invoice ? ' with an invoice for ' + qMoney(half) : ''), !!ie);
		}).catch(function (er) { btn.disabled = false; btn.lastChild.textContent = 'Send quote'; fail(er); });
	}, true);
	/* Tax return check (Income overview): last year's return from the CPA vs. what Dream Desk counted. */
	function taxLoad() { if (!S.taxc && !S.taxLoading) { S.taxLoading = true; api('/taxcheck').then(function (x) { S.taxc = x; S.taxLoading = false; render(); }).catch(function () { S.taxLoading = false; }); } return S.taxc; }
	function taxCard(yr) {
		var X = taxLoad(); if (!X) { return ''; }
		var R = X.years.filter(function (r) { return String(r.year) === String(yr); })[0];
		if (!R || +yr >= +DWDC.today.slice(0, 4)) { return ''; }
		var dd = R.dd || { total: 0 }, rd = R.read || {}, busy = S.taxBusy === String(yr);
		var up = '<label class="dwdc-btn sm dd-tax-up' + (busy ? ' dis' : '') + '"><input type="file" accept="application/pdf,image/*" data-taxfile="' + yr + '" hidden' + (busy ? ' disabled' : '') + '>' + lu('upload', 14) + (busy ? 'Reading your return…' : (R.file ? 'Replace file' : 'Upload tax return')) + '</label>';
		var man = '<form class="dd-tax-man" data-taxman="' + yr + '"><input name="amount" inputmode="decimal" placeholder="Or type the gross income on the return" value="' + (R.manual !== null && R.manual !== undefined ? esc(String(R.manual)) : '') + '"><button class="dwdc-btn2 sm" type="submit">Save</button></form>';
		if (!R.file && (R.manual === null || R.manual === undefined)) {
			return '<h2 class="dwdc-sech">Tax return check</h2><section class="dwdc-card pad dd-tax"><p>Once your CPA has filed your ' + yr + ' taxes, upload the return (PDF or photos of Form 1040 and Schedule C). Dream Desk reads the income on it and compares it with the <b>' + money(dd.total) + '</b> counted here for ' + yr + '.</p><div class="dd-tax-act">' + up + '</div>' + man + '</section>';
		}
		var rows = [], cmp = function (label, v, sub) { if (v === null || v === undefined) { return; } var d = v - dd.total, pc = dd.total ? Math.round(d / dd.total * 1000) / 10 : 0; rows.push('<div class="dd-tax-r"><span>' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><b>' + money(v) + '</b><em class="' + (Math.abs(pc) <= 3 ? 'ok' : 'warn') + '">' + (d === 0 ? 'Matches' : (d > 0 ? '+' : '−') + money(Math.abs(d)) + ' (' + (d > 0 ? '+' : '') + pc + '%)') + '</em></div>'); };
		cmp('Gross receipts', rd.gross_receipts, 'Schedule C line 1');
		cmp('Total income', rd.total_income, 'Form 1040 line 9');
		cmp('You typed in', R.manual, '');
		var info = [];
		if (rd.net_profit !== null && rd.net_profit !== undefined) { info.push('<div class="dd-tax-r i"><span>Net profit<small>Schedule C line 31, after expenses</small></span><b>' + money(rd.net_profit) + '</b><em></em></div>'); }
		if (rd.agi !== null && rd.agi !== undefined) { info.push('<div class="dd-tax-r i"><span>Adjusted gross income<small>Form 1040 line 11</small></span><b>' + money(rd.agi) + '</b><em></em></div>'); }
		(rd.other || []).forEach(function (o) { info.push('<div class="dd-tax-r i"><span>' + esc(o.label) + '</span><b>' + money(o.amount) + '</b><em></em></div>'); });
		var main = rd.gross_receipts !== null && rd.gross_receipts !== undefined ? rd.gross_receipts : (R.manual !== null && R.manual !== undefined ? R.manual : rd.total_income), verdict = '';
		if (main !== null && main !== undefined) { var dv = main - dd.total, p2 = dd.total ? Math.abs(dv / dd.total * 100) : 0; verdict = p2 <= 3 ? '<p class="dd-tax-v ok">' + lu('check', 14) + 'Your return and Dream Desk agree within ' + (Math.round(p2 * 10) / 10) + '%.</p>' : '<p class="dd-tax-v warn">' + lu('alert-circle', 14) + 'The return shows ' + money(Math.abs(dv)) + (dv > 0 ? ' more' : ' less') + ' than Dream Desk counted. ' + (dv > 0 ? 'Some income may not be logged here (for example payments that never went through a project, or Upwork fees, which the return counts and Dream Desk doesn’t).' : 'Dream Desk may be counting something the return leaves out, or a payment landed in a different year.') + '</p>'; }
		return '<h2 class="dwdc-sech">Tax return check</h2><section class="dwdc-card pad dd-tax"><div class="dd-tax-r h"><span>' + yr + '</span><b>Amount</b><em>vs. Dream Desk</em></div><div class="dd-tax-r dd"><span>Dream Desk counted<small>Web design + CA Tax Courses + Mojo’s</small></span><b>' + money(dd.total) + '</b><em></em></div>' + rows.join('') + info.join('') + verdict + (rd.notes ? '<p class="dwdc-mutp">' + esc(rd.notes) + '</p>' : '')
			+ '<div class="dd-tax-act">' + (R.file ? '<a class="dwdc-btn2 sm" href="' + esc(R.file.url) + '" target="_blank" rel="noopener">' + lu('file-text', 14) + 'View return</a>' : '') + up + '<button type="button" class="dd-hlink" data-taxdel="' + yr + '">Remove</button></div>' + man + '</section>';
	}
	document.addEventListener('change', function (e) {
		var el = e.target; if (!el.matches || !el.matches('[data-taxfile]') || !el.files || !el.files[0]) { return; }
		var yr = el.getAttribute('data-taxfile'), fd = new FormData(); fd.append('file', el.files[0]); S.taxBusy = yr; render();
		var send = function (again) { return fetch(DWDC.api + '/taxcheck/' + yr, { method: 'POST', credentials: 'same-origin', headers: { 'X-WP-Nonce': DWDC.nonce }, body: fd }).then(function (r) { return r.json().then(function (j) { if (!r.ok && j && j.code === 'rest_cookie_invalid_nonce' && !again) { return apiNonce().then(function () { return send(true); }); } if (!r.ok) { throw new Error(j.message || 'Upload failed'); } return j; }); }); };
		send().then(function (x) { S.taxBusy = null; S.taxc = x; render(); toast(x.warning || 'Tax return read and compared', !!x.warning); }).catch(function (er) { S.taxBusy = null; render(); fail(er); });
	}, true);
	document.addEventListener('submit', function (e) { var f = e.target; if (!f.matches || !f.matches('[data-taxman]')) { return; } e.preventDefault(); e.stopPropagation(); api('/taxcheck/' + f.getAttribute('data-taxman'), 'POST', { amount: f.querySelector('[name=amount]').value }).then(function (x) { S.taxc = x; render(); toast('Saved'); }).catch(fail); }, true);
	document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-taxdel]'); if (!t) { return; } e.preventDefault(); e.stopPropagation(); if (!window.confirm('Remove the ' + t.getAttribute('data-taxdel') + ' tax return and its numbers?')) { return; } api('/taxcheck/' + t.getAttribute('data-taxdel'), 'DELETE').then(function (x) { S.taxc = x; render(); }).catch(fail); }, true);
	/* Goals: one page per year (2027 first). Targets typed in or tracked from Dream Desk, quarterly milestones. */
	function goalsYear() { var a = +(route().arg || 0); return a >= 2026 && a <= 2099 ? a : Math.max(2027, +String(DWDC.today || '').slice(0, 4) || 2027); }
	function goalsLoad() {
		var y = goalsYear();
		if ((!S.goals || S.goals.year !== y || Date.now() - (S.goalsAt || 0) > 60000) && !S.goalsLoading) { S.goalsLoading = true; api('/goals/' + y).then(function (x) { S.goals = x; S.goalsAt = Date.now(); S.goalsLoading = false; render(); }).catch(function (e) { S.goalsLoading = false; fail(e); }); }
		return S.goals && S.goals.year === y ? S.goals : null;
	}
	var GSAVE = null;
	function goalsSave(now) {
		clearTimeout(GSAVE); var G = S.goals; if (!G) { return; }
		var go = function () { api('/goals/' + G.year, 'POST', { data: G.data }).then(function (x) { if (S.goals && S.goals.year === x.year) { S.goals.auto = x.auto; S.goals.data = x.data; } }).catch(fail); };
		if (now) { go(); } else { GSAVE = setTimeout(go, 700); }
	}
	function goalFind(id) { var G = S.goals; return G ? G.data.goals.filter(function (g) { return g.id === id; })[0] : null; }
	function gid() { return Math.random().toString(36).slice(2, 12); }
	function goalYearFrac(y) { var t = new Date((DWDC.today || '') + 'T12:00:00'), a = new Date(y + '-01-01T00:00:00'), b = new Date((y + 1) + '-01-01T00:00:00'); if (t < a) { return 0; } if (t >= b) { return 1; } return (t - a) / (b - a); }
	function goalFmt(v, unit) {
		if (v === '' || v === null || v === undefined || isNaN(+v)) { return '–'; }
		v = +v;
		if (unit === '$') { return v >= 10000 ? '$' + (Math.round(v / 100) / 10).toLocaleString() + 'k' : '$' + Math.round(v).toLocaleString(); }
		return (Math.round(v * 10) / 10).toLocaleString() + (unit ? ' ' + unit : '');
	}
	// { pct, cur, line, tone } for a goal
	function goalProgress(g, G) {
		var f = goalYearFrac(G.year), started = f > 0;
		if (g.type === 'check') {
			var n = g.steps.length, d = g.steps.filter(function (s) { return s.done; }).length;
			return { pct: g.done ? 100 : (n ? Math.round(d / n * 100) : 0), cur: null, line: g.done ? 'Done' : (n ? d + ' of ' + n + ' milestones' : 'Add milestones to track this'), tone: g.done ? 'ok' : '' };
		}
		var A = g.type === 'auto' ? (G.auto[g.auto] || {}) : {}, unit = g.type === 'auto' ? (A.unit || g.unit) : g.unit;
		var cur = g.type === 'auto' ? A.value : g.cur, tgt = g.beat && A.prev ? A.prev : g.target, start = g.type === 'auto' && g.auto === 'weight' ? (g.start !== '' ? g.start : A.start) : g.start;
		if (tgt === '' || tgt === null || cur === '' || cur === null || cur === undefined) { return { pct: 0, cur: cur, unit: unit, line: tgt === '' ? 'Set a target' : 'No number yet', tone: '', tgt: tgt }; }
		var pct, exp;
		if (g.dir === 'down') {
			var s0 = start !== '' && start !== null && start !== undefined ? +start : +cur;
			pct = s0 === +tgt ? 100 : Math.max(0, Math.min(100, Math.round((s0 - cur) / (s0 - tgt) * 100)));
			exp = s0 - (s0 - tgt) * f;
		} else {
			pct = Math.max(0, Math.min(100, Math.round(cur / tgt * 100))); exp = tgt * f;
		}
		var done = g.dir === 'down' ? +cur <= +tgt : +cur >= +tgt, line, tone = '';
		if (done) { line = 'Target reached'; tone = 'ok'; }
		else if (!started) { line = 'Starts Jan 1'; }
		else {
			var gap = g.dir === 'down' ? cur - exp : exp - cur;
			if (gap <= Math.abs(tgt) * 0.02) { line = 'On track' + (gap < 0 ? ' · ahead by ' + goalFmt(-gap, unit) : ''); tone = 'ok'; }
			else { line = 'Behind pace by ' + goalFmt(gap, unit); tone = 'warn'; }
		}
		return { pct: pct, cur: cur, unit: unit, line: line, tone: tone, pace: Math.round(f * 100), tgt: tgt };
	}
	function goalEditForm(g, G) {
		var a = G.areas, opts = Object.keys(a).map(function (k) { return '<option value="' + k + '"' + (g.area === k ? ' selected' : '') + '>' + esc(a[k]) + '</option>'; }).join('');
		var src = { '': 'I’ll type it in', beat: 'Income: beat last year', income: 'Income (from Money)', bank: 'Bank balance (checking + savings)', workouts: 'Workouts done (Fitness)', meditation: 'Days meditated (Mindfulness)', weight: 'Weight (Fitness weigh-ins)' };
		var kind = g.type === 'check' ? 'check' : (g.beat ? 'beat' : g.type === 'auto' ? g.auto : '');
		var sopt = '<option value="check"' + (kind === 'check' ? ' selected' : '') + '>Milestones only (no number)</option>' + Object.keys(src).map(function (k) { return '<option value="' + k + '"' + (kind === k ? ' selected' : '') + '>' + src[k] + '</option>'; }).join('');
		return '<form class="dd-goal-edit" data-goalform="' + esc(g.id || 'new') + '">'
			+ '<label><span>Goal</span><input name="title" required maxlength="140" value="' + esc(g.title || '') + '" placeholder="e.g. Launch a care plan with 20 clients"></label>'
			+ '<div class="dd-goal-row"><label><span>Area</span><select name="area">' + opts + '</select></label><label><span>Track it by</span><select name="kind">' + sopt + '</select></label></div>'
			+ '<div class="dd-goal-row"><label><span>Target</span><input name="target" inputmode="decimal" value="' + esc(g.target === '' || g.target === undefined ? '' : g.target) + '" placeholder="e.g. 300000"></label><label><span>Unit</span><input name="unit" maxlength="20" value="' + esc(g.unit || '') + '" placeholder="$, clients, lb…"></label><label><span>Direction</span><select name="dir"><option value="up"' + (g.dir !== 'down' ? ' selected' : '') + '>Go up</option><option value="down"' + (g.dir === 'down' ? ' selected' : '') + '>Go down</option></select></label></div>'
			+ '<label><span>Why it matters</span><textarea name="why" maxlength="600" placeholder="One line to come back to when it gets hard">' + esc(g.why || '') + '</textarea></label>'
			+ '<div class="dd-goal-act"><button class="dd-btn primary" type="submit">' + (g.id ? 'Save' : 'Add goal') + '</button><button class="dd-btn ghost" type="button" data-goalcancel>Cancel</button>' + (g.id ? '<button class="dd-btn ghost dd-goal-del" type="button" data-goaldel="' + esc(g.id) + '">' + lu('trash-2', 14) + 'Delete</button>' : '') + '</div></form>';
	}
	function goalCard(g, G) {
		if (S.goalEdit === g.id) { return '<article class="dd-goal on">' + goalEditForm(g, G) + '</article>'; }
		var P = goalProgress(g, G), num = g.type !== 'check';
		var big = num ? '<div class="dd-goal-num"><b>' + goalFmt(P.cur, P.unit === '$' ? '$' : '') + '</b><span>of ' + goalFmt(P.tgt, P.unit === '$' ? '$' : '') + (g.beat ? ' (' + (G.year - 1) + ')' : '') + '</span>' + (g.beat && G.auto.income && G.auto.income.prev_tax ? '<span class="dd-goal-tax">Tax return: ' + goalFmt(G.auto.income.prev_tax, '$') + '</span>' : '') + '<span hidden>' + (P.unit && P.unit !== '$' ? ' ' + esc(P.unit) : '') + '</span></div>' : '';
		var bar = '<div class="dd-goal-bar"><i style="width:' + P.pct + '%"></i>' + (num && P.pace > 0 && P.pace < 100 && g.target !== '' ? '<em style="left:' + P.pace + '%" title="Where you’d be on an even pace"></em>' : '') + '</div>';
		var upd = g.type === 'number' ? '<form class="dd-goal-upd" data-goalupd="' + esc(g.id) + '"><input name="cur" inputmode="decimal" placeholder="Update number" value=""><button class="dd-btn secondary sm" type="submit">Update</button></form>' : '';
		var steps = '';
		[1, 2, 3, 4, 0].forEach(function (q) {
			var list = g.steps.filter(function (s) { return s.q === q; }); if (!list.length) { return; }
			steps += '<div class="dd-goal-q"><small>' + (q ? 'Q' + q : 'Anytime') + '</small>' + list.map(function (s) { return '<div class="dd-goal-st' + (s.done ? ' done' : '') + '"><button type="button" class="dd-goal-ck" data-goalstep="' + esc(g.id) + ':' + esc(s.id) + '" aria-label="' + (s.done ? 'Mark not done' : 'Mark done') + '">' + (s.done ? lu('check', 13) : '') + '</button><span>' + esc(s.text) + '</span><button type="button" class="dd-goal-x" data-goalstepdel="' + esc(g.id) + ':' + esc(s.id) + '" aria-label="Remove milestone">' + lu('x', 13) + '</button></div>'; }).join('') + '</div>';
		});
		var qn = Math.min(4, Math.max(1, Math.floor(goalYearFrac(G.year) * 4) + 1));
		var add = '<form class="dd-goal-add" data-goalstepadd="' + esc(g.id) + '"><input name="text" maxlength="200" placeholder="Add a milestone"><select name="q" aria-label="Quarter">' + [1, 2, 3, 4, 0].map(function (q) { return '<option value="' + q + '"' + (q === qn ? ' selected' : '') + '>' + (q ? 'Q' + q : 'Any') + '</option>'; }).join('') + '</select><button class="dd-btn secondary sm" type="submit">' + lu('plus', 14) + '</button></form>';
		return '<article class="dd-goal a-' + esc(g.area) + (g.done || P.tone === 'ok' && P.pct >= 100 ? ' won' : '') + '">'
			+ '<span class="dd-goal-area"><i></i>' + esc((G.areas || {})[g.area] || '') + '</span><div class="dd-goal-h"><div><h3>' + esc(g.title) + '</h3>' + (g.why ? '<p>' + esc(g.why) + '</p>' : '') + '</div><div class="dd-goal-tools">' + (g.type === 'check' ? '<button type="button" class="dd-goal-done' + (g.done ? ' on' : '') + '" data-goaldone="' + esc(g.id) + '">' + lu('check', 14) + (g.done ? 'Done' : 'Mark done') + '</button>' : '') + '<button type="button" class="dd-goal-ed" data-goaledit="' + esc(g.id) + '" aria-label="Edit goal">' + lu('pencil', 15) + '</button></div></div>'
			+ big + bar + '<div class="dd-goal-line ' + P.tone + '">' + esc(P.line) + (g.type === 'auto' && G.auto[g.auto] ? '<small>Tracked automatically · ' + esc(G.auto[g.auto].label) + '</small>' : '') + '</div>'
			+ upd + (steps ? '<div class="dd-goal-steps">' + steps + '</div>' : '') + add + '</article>';
	}
	function goalsView() {
		var G = goalsLoad();
		if (!G) { return '<section class="dd-card"><p class="dd-help">Loading…</p></section>'; }
		var D = G.data, y = G.year, f = goalYearFrac(y), T = new Date(G.today + 'T12:00:00');
		var days = Math.round((new Date(y + '-01-01T12:00:00') - T) / 86400000);
		var when = f === 0 ? (days === 1 ? 'Starts tomorrow' : 'Starts in ' + days + ' days') : f === 1 ? y + ' is done' : 'Day ' + (Math.floor(f * (y % 4 === 0 ? 366 : 365)) + 1) + ' · ' + Math.round(f * 100) + '% through the year';
		var P = D.goals.map(function (g) { return goalProgress(g, G); }), won = P.filter(function (p) { return p.pct >= 100; }).length, track = P.filter(function (p) { return p.tone === 'ok'; }).length;
		var head = '<section class="dd-card dd-goals-hero"><div class="dd-goals-yr"><small>' + lu('target', 14) + 'Your year</small><h1>' + y + '</h1><span>' + esc(when) + '</span>' + '<div class="dd-goals-ybar"><i style="width:' + Math.round(f * 100) + '%"></i></div></div>'
			+ '<div class="dd-goals-meta"><label class="dd-goals-word"><span>Word of the year</span><input data-goalfield="word" maxlength="40" value="' + esc(D.word) + '" placeholder="One word, e.g. Steady"></label>'
			+ '<div class="dd-goals-stats"><div><b>' + D.goals.length + '</b><small>goals</small></div><div><b>' + (f > 0 ? track : '–') + '</b><small>on track</small></div><div><b>' + won + '</b><small>reached</small></div></div></div>'
			+ '<label class="dd-goals-vis"><span>What does a great ' + y + ' look like?</span><textarea data-goalfield="vision" maxlength="1500" placeholder="A few lines about how you want this year to feel and what you want to be true by December.">' + esc(D.vision) + '</textarea></label></section>';
		var body = '', A = G.areas;
		Object.keys(A).forEach(function (k) {
			var list = D.goals.filter(function (g) { return g.area === k; }); if (!list.length) { return; }
			body += list.map(function (g) { return goalCard(g, G); }).join('');
		});
		if (body) { body = '<div class="dd-goals-grid">' + body + '</div>'; }
		var addB = S.goalEdit === 'new' ? '<article class="dd-goal on">' + goalEditForm({ area: 'business', type: 'number', unit: '', dir: 'up', target: '', steps: [] }, G) + '</article>' : '<button type="button" class="dd-goals-new" data-goaledit="new">' + lu('plus', 16) + 'Add a goal</button>';
		var years = '<div class="dd-goals-years">' + (y > 2027 ? '<a href="#goals/' + (y - 1) + '">' + lu('chevron-left', 14) + (y - 1) + '</a>' : '<span></span>') + '<a href="#goals/' + (y + 1) + '">' + (y + 1) + lu('chevron-right', 14) + '</a></div>';
		return '<div class="dd-goalsw">' + head + addB + (body || '<section class="dd-card"><p class="dd-help">No goals yet. Add your first one above.</p></section>') + years + '</div>';
	}
	document.addEventListener('click', function (e) {
		var t = e.target.closest && e.target.closest('[data-goaledit],[data-goalcancel],[data-goaldel],[data-goalstep],[data-goalstepdel],[data-goaldone]'); if (!t || !S.goals) { return; }
		e.preventDefault(); e.stopPropagation(); var G = S.goals, a;
		if ((a = t.getAttribute('data-goaledit'))) { S.goalEdit = a; render(); setTimeout(function () { var i = document.querySelector('.dd-goal.on [name=title]'); if (i) { i.focus(); } }, 30); return; }
		if (t.hasAttribute('data-goalcancel')) { S.goalEdit = null; render(); return; }
		if ((a = t.getAttribute('data-goaldel'))) {
			var ix = G.data.goals.findIndex(function (g) { return g.id === a; }); if (ix < 0) { return; }
			var gone = G.data.goals.splice(ix, 1)[0]; S.goalEdit = null; render();
			delUndo('Goal deleted', function () { G.data.goals.splice(ix, 0, gone); render(); }, function () { goalsSave(true); });
			return;
		}
		if ((a = t.getAttribute('data-goaldone'))) { var gd = goalFind(a); if (gd) { gd.done = !gd.done; render(); goalsSave(); if (gd.done) { toast('Goal reached 🎉'); } } return; }
		var p = (t.getAttribute('data-goalstep') || t.getAttribute('data-goalstepdel') || '').split(':'), g = goalFind(p[0]); if (!g) { return; }
		var si = g.steps.findIndex(function (s) { return s.id === p[1]; }); if (si < 0) { return; }
		if (t.hasAttribute('data-goalstep')) { g.steps[si].done = !g.steps[si].done; } else { g.steps.splice(si, 1); }
		render(); goalsSave();
	}, true);
	document.addEventListener('submit', function (e) {
		var f = e.target; if (!f.matches || !f.matches('[data-goalform],[data-goalupd],[data-goalstepadd]') || !S.goals) { return; }
		e.preventDefault(); e.stopPropagation(); var G = S.goals, v = function (n) { var el = f.querySelector('[name=' + n + ']'); return el ? el.value.trim() : ''; }, n2 = function (x) { x = String(x).replace(/[^\d.\-]/g, ''); return x === '' || isNaN(+x) ? '' : +x; };
		if (f.matches('[data-goalupd]')) { var gu = goalFind(f.getAttribute('data-goalupd')); if (gu && v('cur') !== '') { gu.cur = n2(v('cur')); render(); goalsSave(true); toast('Updated'); } return; }
		if (f.matches('[data-goalstepadd]')) { var gs = goalFind(f.getAttribute('data-goalstepadd')); if (gs && v('text')) { gs.steps.push({ id: gid(), q: +v('q') || 0, text: v('text'), done: false }); render(); goalsSave(); setTimeout(function () { var i = document.querySelector('[data-goalstepadd="' + gs.id + '"] [name=text]'); if (i) { i.focus(); } }, 30); } return; }
		var id = f.getAttribute('data-goalform'), kind = v('kind'), g = id === 'new' ? null : goalFind(id);
		if (!v('title')) { return; }
		var vals = { title: v('title'), area: v('area'), why: v('why'), unit: v('unit'), dir: v('dir') === 'down' ? 'down' : 'up', target: kind === 'check' ? '' : n2(v('target')) };
		if (kind === 'check') { vals.type = 'check'; vals.auto = ''; }
		else if (kind) { vals.type = 'auto'; vals.auto = kind === 'beat' ? 'income' : kind; vals.beat = kind === 'beat'; if (kind === 'beat') { vals.unit = '$'; } if (kind === 'income' || kind === 'bank') { vals.unit = '$'; } if (kind === 'weight' && !v('dir')) { vals.dir = 'down'; } }
		else { vals.type = 'number'; vals.auto = ''; }
		if (g) { Object.keys(vals).forEach(function (k) { g[k] = vals[k]; }); }
		else { vals.id = gid(); vals.cur = ''; vals.start = ''; vals.done = false; vals.steps = []; G.data.goals.push(vals); }
		S.goalEdit = null; render(); goalsSave(true); toast(g ? 'Goal saved' : 'Goal added');
	}, true);
	document.addEventListener('change', function (e) { var el = e.target; if (!el.getAttribute || !el.getAttribute('data-goalfield') || !S.goals) { return; } S.goals.data[el.getAttribute('data-goalfield')] = el.value; goalsSave(true); }, true);
	/* Mindfulness: a daily meditation log (minutes + a note), streaks, a calendar, a timer and a quote for the day. */
	function mindLoad() {
		if ((!S.mind || Date.now() - (S.mindAt || 0) > 20000) && !S.mindLoading) { S.mindLoading = true; api('/mindfulness').then(function (x) { var same = S.mind && JSON.stringify(S.mind.log) === JSON.stringify(x.log); S.mind = x; S.mindAt = Date.now(); S.mindLoading = false; if (!same) { render(); } }).catch(function (er) { S.mindLoading = false; fail(er); }); }
		return S.mind;
	}
	var MT = { len: 600, left: 600, run: false, t: null, start: 0 };
	function mtFmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
	function mtPaint() { var el = document.querySelector('[data-mtclock]'); if (el) { el.textContent = mtFmt(MT.left); } var lb = document.querySelector('[data-mtlbl]'); if (lb) { lb.textContent = MT.run ? 'Tap to pause' : MT.left <= 0 ? 'Complete' : MT.left < MT.len ? 'Paused · tap to resume' : 'Tap to begin'; } var r = document.querySelector('.dd-mind-ring'); if (r) { r.style.setProperty('--p', (1 - MT.left / MT.len) * 100); r.classList.toggle('run', MT.run); } var rs = document.querySelector('[data-mtreset]'); if (rs) { rs.hidden = !(MT.run || MT.left < MT.len); } }
	function mtChime() { try { var C = new (window.AudioContext || window.webkitAudioContext)(); [0, 1.2, 2.4].forEach(function (d) { var o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = 528; o.connect(g); g.connect(C.destination); g.gain.setValueAtTime(0.0001, C.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, C.currentTime + d + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, C.currentTime + d + 1.1); o.start(C.currentTime + d); o.stop(C.currentTime + d + 1.2); }); } catch (e) {} }
	function mtFill(min) { var i = document.querySelector('.dd-mind-form [name=min]'); if (i && !i.value && min > 0) { i.value = min; } }
	function mtTick() {
		MT.left = Math.max(0, MT.len - (Date.now() - MT.start) / 1000); mtPaint();
		if (MT.left <= 0) { clearInterval(MT.t); MT.run = false; MT.left = 0; mtPaint(); mtChime(); mtFill(Math.round(MT.len / 60)); toast('Session complete 🙏 Add a note and save.'); }
	}
	function mindDays(L) { return Object.keys(L || {}).sort(); }
	function mindStreaks(L, T) {
		var has = function (d) { return !!(L && L[d]); }, cur = 0, d = has(T) ? T : fitAdd(T, -1);
		while (has(d)) { cur++; d = fitAdd(d, -1); }
		var best = 0, run = 0, prev = null;
		mindDays(L).forEach(function (x) { run = prev && fitAdd(prev, 1) === x ? run + 1 : 1; prev = x; if (run > best) { best = run; } });
		return { cur: cur, best: best, alive: has(T) };
	}
	function mindView() {
		var M = mindLoad();
		if (!M) { return '<section class="dd-card dd-mind"><p class="dd-help">Loading…</p></section>'; }
		var L = M.log || {}, T = M.today, arg = route().arg || '', D = /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg <= T ? arg : T, cur = L[D] || null;
		var dlong = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); };
		var Q = M.quotes || [], qi = Q.length ? Math.floor(new Date(T + 'T12:00:00').getTime() / 864e5) % Q.length : 0, q = Q[qi] || ['', ''];
		var st = mindStreaks(L, T), days = mindDays(L), mins = days.reduce(function (s, d) { return s + (+L[d].min || 0); }, 0);
		var mo = T.slice(0, 7), thisMo = days.filter(function (d) { return d.slice(0, 7) === mo; }).length;
		// Quote: one quiet line, like the Home dashboard
		var quote = '<p class="dd-mind-ql">“' + esc(q[0]) + '” <span>— ' + esc(q[1]) + '</span></p>';
		// Session (today or a past day)
		var isT = D === T, started = MT.run || MT.left < MT.len;
		var lbl = MT.run ? 'Tap to pause' : MT.left <= 0 ? 'Complete' : MT.left < MT.len ? 'Paused · tap to resume' : 'Tap to begin';
		var timer = isT ? '<div class="dd-mind-timer"><button type="button" class="dd-mind-ring' + (MT.run ? ' run' : '') + '" data-mtgo style="--p:' + ((1 - MT.left / MT.len) * 100) + '" aria-label="Start or pause"><b data-mtclock>' + mtFmt(MT.left) + '</b><small data-mtlbl>' + lbl + '</small></button>'
			+ '<div class="dd-mind-pre" role="group" aria-label="Length">' + [5, 10, 15, 20, 30].map(function (m) { return '<button type="button" class="' + (MT.len === m * 60 ? 'on' : '') + '" data-mtpre="' + m + '">' + m + '</button>'; }).join('') + '<span>min</span></div>'
			+ '<button type="button" class="dd-mind-reset" data-mtreset' + (started ? '' : ' hidden') + '>' + lu('rotate-ccw', 13) + 'Reset</button></div>' : '';
		var session = '<section class="dd-card dd-mind dd-mind-s"><div class="dd-mind-top"><span>' + esc(dlong(D)) + '</span>' + (cur ? '<em class="ok">' + lu('check', 13) + 'Done' + (cur.min ? ' · ' + cur.min + ' min' : '') + '</em>' : isT ? '' : '<em>Not logged</em>') + (isT ? '' : '<a href="#mindfulness">Today ' + lu('chevron-right', 14) + '</a>') + '</div>'
			+ timer
			+ '<form class="dd-mind-form" data-mindform="' + D + '"><div class="dd-mind-row"><label class="dd-mind-min"><input type="number" inputmode="numeric" min="0" max="600" name="min" value="" placeholder="10"><span>min</span></label>'
			+ '<textarea name="note" rows="1" placeholder="How did it feel?"></textarea></div>'
			+ (cur && cur.note ? '<p class="dd-help dd-mind-saved">' + esc(cur.note).replace(/\n/g, '<br>') + '</p>' : '')
			+ '<div class="dd-mind-act"><button class="dwdc-btn">' + (cur ? 'Log another session' : 'Log session') + '</button>' + (cur ? '<button type="button" class="dd-mind-rm" data-mindrm="' + D + '">Remove</button>' : '') + '</div></form></section>';
		// Streaks + calendar (5 weeks, Mon–Sun)
		var wd = new Date(T + 'T12:00:00').getDay(), mon = fitAdd(T, -((wd + 6) % 7) - 28), cal = '';
		['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (x) { cal += '<i class="h">' + x + '</i>'; });
		for (var i = 0; i < 35; i++) { var d = fitAdd(mon, i), on = !!L[d], fut = d > T; cal += fut ? '<i class="f"></i>' : '<a href="#mindfulness/' + d + '" class="' + (on ? 'on' : 'off') + (d === T ? ' now' : '') + (d === D ? ' sel' : '') + '" title="' + esc(dlong(d)) + (on && L[d].min ? ' · ' + L[d].min + ' min' : '') + '">' + new Date(d + 'T12:00:00').getDate() + '</a>'; }
		var stats = '<section class="dd-card dd-mind"><div class="dd-mind-stats"><div class="big"><span>' + lu('flame', 22) + '</span><b>' + st.cur + '</b><small>day streak' + (st.cur && !st.alive ? ' · sit today to keep it' : '') + '</small></div><div><b>' + st.best + '</b><small>longest streak</small></div><div><b>' + days.length + '</b><small>sessions</small></div><div><b>' + (mins >= 60 ? (Math.round(mins / 6) / 10) + ' h' : mins + ' min') + '</b><small>total time</small></div><div><b>' + thisMo + '</b><small>this month</small></div></div>'
			+ '<div class="dd-mind-cal">' + cal + '</div></section>';
		// History
		var hist = days.slice().reverse().slice(0, 40).map(function (d) { var x = L[d]; return '<a class="dd-mind-hr" href="#mindfulness/' + d + '"><span><b>' + esc(dlong(d)) + '</b>' + (x.note ? '<small>' + esc(x.note.length > 140 ? x.note.slice(0, 140) + '…' : x.note) + '</small>' : '') + '</span><em>' + (x.min !== '' && x.min ? x.min + ' min' : '✓') + '</em></a>'; }).join('');
		var histC = '<section class="dd-card dd-mind"><h2 class="dd-mind-sub">' + lu('history', 18) + 'Sessions</h2>' + (hist || '<p class="dd-help">Your sessions and notes show up here. Your first one starts today.</p>') + '</section>';
		// Weekly review: one free-form note per week (Mon–Sun); older reviews kept their three answers
		var RV = M.reviews || {}, W = (S.mindRvWeek && S.mindRvWeek <= T ? S.mindRvWeek : '') || M.week || fitAdd(T, -((wd + 6) % 7)), wr = RV[W] || null, wEnd = fitAdd(W, 6);
		var sd = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
		var wDays = days.filter(function (d) { return d >= W && d <= wEnd; }), wMin = wDays.reduce(function (s, d) { return s + (+L[d].min || 0); }, 0);
		var RQ = [['practiced', 'What did I actually practice?'], ['avoided', 'What did I avoid?'], ['presence', 'Am I becoming more present, less caught in mental replay, or more willing to connect with people?']];
		var rvShow = function (x) { return (x.note ? '<div class="dd-mind-rq"><p>' + esc(x.note).replace(/\n/g, '<br>') + '</p></div>' : '') + RQ.map(function (q) { return x[q[0]] ? '<div class="dd-mind-rq"><b>' + esc(q[1]) + '</b><p>' + esc(x[q[0]]).replace(/\n/g, '<br>') + '</p></div>' : ''; }).join(''); };
		var rvBody = wr && !S.mindRvEdit ? rvShow(wr) + '<div class="dd-mind-act"><button type="button" class="dwdc-btn2" data-mindrvedit>Edit</button></div>'
			: '<form class="dd-mind-rvf" data-mindrv="' + W + '"><label><b>How did this week go?</b><textarea name="note" rows="5" placeholder="Where you are with this week’s sessions, how they went, anything you want to share…">' + esc(wr ? wr.note || RQ.filter(function (q) { return wr[q[0]]; }).map(function (q) { return wr[q[0]]; }).join('\n\n') : '') + '</textarea></label>'
				+ '<div class="dd-mind-act"><button class="dwdc-btn">Save review</button>' + (wr ? '<button type="button" class="dd-mind-rm" data-mindrvedit="0">Cancel</button>' : '') + '</div></form>';
		var past = Object.keys(RV).filter(function (k) { return k < W; }).sort().reverse().map(function (k) { return '<details class="dd-mind-rvp"><summary>Week of ' + esc(sd(k)) + ' – ' + esc(sd(fitAdd(k, 6))) + '</summary>' + rvShow(RV[k]) + '</details>'; }).join('');
		var rvC = '<section class="dd-card dd-mind dd-mind-rv"><h2 class="dd-mind-sub">' + lu('leaf', 18) + 'Weekly review</h2>'
			+ '<p class="dd-help">Week of ' + esc(sd(W)) + ' – ' + esc(sd(wEnd)) + ' · ' + wDays.length + ' session' + (wDays.length === 1 ? '' : 's') + (wMin ? ' · ' + wMin + ' min' : '') + (wr ? '' : (M.week && W < M.week ? ' · not filled out yet' : ' · due Sunday')) + '</p>'
			+ rvBody + past + '</section>';
		return '<div class="dd-mindw">' + quote + '<div class="dd-mind-grid">' + session + stats + '</div>' + rvC + histC + '</div>';
	}
	/* Fitness: the January 1 plan (meals for cutting or building, three workouts, groceries), today's workout and the week. */
	// ---- Fitness saving: one queue for every POST, and unsent log/setup edits kept on the phone ----
	function fitPend() { try { return JSON.parse(localStorage.getItem('dwdfit-pending') || '{}') || {}; } catch (e) { return {}; } }
	function fitPendSave(P) { try { localStorage.setItem('dwdfit-pending', JSON.stringify(P)); } catch (e) {} }
	function fitPendN() { return Object.keys(fitPend()).length; }
	// Lay unsent edits back over a server response, so a reload or another response never reverts them.
	function fitOverlay(x) {
		if (!x || !x.state) { return x; }
		var P = fitPend(), st = x.state;
		if (!st.log || Array.isArray(st.log)) { st.log = {}; }
		if (!st.setup || Array.isArray(st.setup)) { st.setup = {}; }
		Object.keys(P).sort(function (a, b) { return P[a].ts - P[b].ts; }).forEach(function (k) {
			var b = P[k].b || {};
			if (b.log && b.k) {
				var empty = !(b.n || '') && !(b.s || []).some(function (s) { return s[0] !== '' || s[1] !== ''; });
				if (empty) { if (st.log[b.log]) { delete st.log[b.log][b.k]; } } else { if (!st.log[b.log] || Array.isArray(st.log[b.log])) { st.log[b.log] = {}; } st.log[b.log][b.k] = { s: b.s, n: b.n }; }
			} else if (b.setup) { if (b.t) { st.setup[b.setup] = b.t; } else { delete st.setup[b.setup]; } }
		});
		return x;
	}
	function fitSet(x) { S.fit = fitOverlay(x); return S.fit; }
	function fitQueue(fn) { var p = (S.fitQ || Promise.resolve()).then(fn, fn); S.fitQ = p.catch(function () {}); return p; }
	// Send one POST through the queue. Responses are applied (and the page re-rendered, if asked) only once the queue is empty.
	function fitSend(body, wantRender) {
		S.fitN = (S.fitN || 0) + 1; if (wantRender) { S.fitWantR = true; }
		var settle = function () { S.fitN--; if (S.fitN <= 0) { S.fitN = 0; if (S.fitLastX) { fitSet(S.fitLastX); S.fitLastX = null; } if (S.fitWantR) { S.fitWantR = false; render(); } } };
		return fitQueue(function () { return api('/fitness', 'POST', body); }).then(function (x) { S.fitLastX = x; settle(); return x; }, function (er) { settle(); throw er; });
	}
	// Workout marked done (Fitness page or a to-do list): ask how it went.
	function fitLogOpen(date) { S.modal = { type: 'fitlog', date: date }; render(); setTimeout(function () { var ta = document.querySelector('[data-fitlogform] textarea'); if (ta) { ta.focus(); } }, 50); }
	document.addEventListener('submit', function (e) {
		var f = e.target; if (!f.matches || !f.matches('[data-fitlogform]')) { return; }
		e.preventDefault(); e.stopPropagation();
		var fd = f.getAttribute('data-fitlogform'), tx = f.querySelector('textarea').value.trim();
		if (S.fit) { S.fit.state.recap = S.fit.state.recap || {}; if (tx) { S.fit.state.recap[fd] = tx; } else { delete S.fit.state.recap[fd]; } }
		S.modal = null; render();
		fitPost({ recap: fd, t: tx }).then(function (ok) { if (ok) { toast(tx ? 'Workout notes saved 💪' : 'Workout done 💪'); } });
	}, true);
	function fitPost(body) { return fitSend(body, true).then(function () { return true; }, function (er) { fail(er); return false; }); }
	function fitSyncText() { var n = fitPendN(); return n ? (S.fitFailed || !navigator.onLine ? 'Saved on this phone. It will sync when you’re back online.' : 'Saving…') : (S.fitSavedOnce ? 'All saved ✓' : ''); }
	function fitSyncPaint() { var el = document.querySelector('[data-fitsync]'); if (el) { el.textContent = fitSyncText(); el.classList.toggle('pending', !!fitPendN() && (S.fitFailed || !navigator.onLine)); } }
	// Record an edit: pending first (survives a dead spot or a reload), then memory.
	function fitWrite(key, body) {
		var P = fitPend(), ts = Date.now(); Object.keys(P).forEach(function (k) { if (P[k].ts >= ts) { ts = P[k].ts + 0.001; } }); P[key] = { b: body, ts: ts }; fitPendSave(P); // strictly increasing, so edits go out in the order they were made
		if (S.fit) { fitOverlay(S.fit); }
		fitSyncPaint();
	}
	// Send pending edits one at a time, oldest first. An entry is dropped only if it wasn't edited again while in flight.
	function fitFlush() {
		if (S.fitFlushing) { S.fitFlushAgain = true; return; }
		var P = fitPend(), keys = Object.keys(P).sort(function (a, b) { return P[a].ts - P[b].ts; });
		if (!keys.length) { fitSyncPaint(); return; }
		S.fitFlushing = true;
		var i = 0, next = function () {
			if (i >= keys.length) { S.fitFlushing = false; if (S.fitFlushAgain) { S.fitFlushAgain = false; fitFlush(); } fitSyncPaint(); return; }
			var k = keys[i++], e = fitPend()[k];
			if (!e) { next(); return; }
			var ts = e.ts;
			fitSend(e.b, false).then(function () {
				var P2 = fitPend(); if (P2[k] && P2[k].ts === ts) { delete P2[k]; fitPendSave(P2); }
				S.fitFailed = false; S.fitSavedOnce = true; next();
			}, function (er) {
				if (er && er.data && er.data.status === 400) { var P3 = fitPend(); delete P3[k]; fitPendSave(P3); next(); return; } // the server will never take it
				S.fitFlushing = false; S.fitFlushAgain = false;
				if (!S.fitFailed) { S.fitFailed = true; toast('Couldn’t reach the site. Your sets are saved on this phone and will sync.'); }
				fitSyncPaint();
			});
		};
		next();
	}
	function fitLoad() {
		if (!S.fit && !S.fitLoading) { S.fitLoading = true; api('/fitness').then(function (x) { fitSet(x); S.fitLoading = false; render(); fitFlush(); }).catch(function (er) { S.fitLoading = false; fail(er); }); }
		return S.fit;
	}
	function fitAdd(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
	// What a date holds: the workout (by weekday from Jan 4; Jan 1 is the Monday workout), a walk, or nothing yet.
	function fitDay(P, d) {
		if (d < P.start) { return { kind: 'pre' }; }
		var wd = new Date(d + 'T12:00:00').getDay(), w = null;
		if (d === P.start) { w = P.workouts[0]; } else if (d >= (P.first || fitAdd(P.start, 3))) { P.workouts.forEach(function (x) { if (x.day === wd) { w = x; } }); }
		return w ? { kind: 'lift', w: w, intro: d <= P.intro } : { kind: 'walk' };
	}
	// Sets × reps target from "3×8–12 per leg": { n: 3, lo: 8, hi: 12 }.
	function fitRange(s) { var m = /(\d+)×(\d+)(?:–(\d+))?/.exec(s || ''); return m ? { n: +m[1], lo: +m[2], hi: +(m[3] || m[2]) } : { n: 3, lo: 8, hi: 12 }; }
	function fitKey(n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
	function fitHas(L, d, k) { return !!(L && L[d] && L[d][k] && ((L[d][k].s || []).some(function (x) { return x[0] !== '' || x[1] !== ''; }) || L[d][k].n)); }
	// The last logged session of an exercise before a date: { d, s: [[w, r]], n }.
	function fitLast(L, key, before) { var ds = Object.keys(L || {}).filter(function (d) { return d < before && L[d][key] && (L[d][key].s || []).some(function (x) { return x[0] !== '' || x[1] !== ''; }); }).sort(); var d = ds[ds.length - 1]; return d ? { d: d, s: L[d][key].s, n: L[d][key].n } : null; }
	function fitSets(s) { return (s || []).filter(function (x) { return x[0] !== '' || x[1] !== ''; }).map(function (x) { return (x[0] !== '' ? x[0] : '–') + '×' + (x[1] !== '' ? x[1] : '–'); }).join(' · '); }
	// Which machine is in use for an exercise on a date: an explicit switch, then what's logged that day,
	// then whichever was used most recently, then the main one. Returns { name, key, alt, usingAlt, mainKey }.
	function fitActive(e, date, L) {
		var mk = fitKey(e[0]);
		if (!e[3]) { return { name: e[0], key: mk, alt: null, usingAlt: false, mainKey: mk }; }
		var ak = fitKey(e[3]), ch = (S.fitAlt || {})[date + '|' + mk], use;
		if (ch) { use = ch === 'alt'; } else if (fitHas(L, date, ak) && !fitHas(L, date, mk)) { use = true; } else if (fitHas(L, date, mk)) { use = false; } else { var lm = fitLast(L, mk, date), la = fitLast(L, ak, date); use = !!(la && (!lm || la.d > lm.d)); }
		return use ? { name: e[3], key: ak, alt: e[0], usingAlt: true, mainKey: mk } : { name: e[0], key: mk, alt: e[3], usingAlt: false, mainKey: mk };
	}
	// How much to add when it's time to go up: lower-body compound lifts move in 10s, the rest in 5s (or the next pin).
	function fitStep(name) { return /hip thrust|glute|leg press|romanian|deadlift/i.test(name) ? 10 : 5; }
	// Today's suggestion for one exercise, from the sessions logged before this date.
	// Returns { w: suggested weight or '', reps: target text, why: one line, kind: 'up' | 'same' | 'down' | 'new' }.
	function fitSuggest(name, R, L, before) {
		var k = fitKey(name), ds = Object.keys(L || {}).filter(function (d) { return d < before && L[d][k] && (L[d][k].s || []).some(function (x) { return x[1] !== ''; }); }).sort();
		var range = R.lo + '–' + R.hi;
		if (!ds.length) { return { w: '', reps: range, kind: 'new', why: 'First time: pick a weight you could do for about ' + (R.hi + 3) + ' reps, so you stop at ' + range + ' with about 3 left. Log it and I’ll take it from there.' }; }
		var s = L[ds[ds.length - 1]][k].s.filter(function (x) { return x[1] !== ''; }), reps = s.map(function (x) { return +x[1]; });
		var ws = s.map(function (x) { return x[0] === '' ? null : +x[0]; }).filter(function (x) { return x !== null; });
		var w = ws.length ? Math.max.apply(null, ws) : null, step = fitStep(name), all = reps.length >= Math.min(R.n, 2) && reps.every(function (r) { return r >= R.hi; });
		if (w === null) { // bodyweight (knee raise)
			return all ? { w: '', reps: range, kind: 'up', why: 'You hit ' + R.hi + ' on every set. Make it harder: lower slower (3 seconds), or hold a light dumbbell between your feet.' } : { w: '', reps: range, kind: 'same', why: 'Beat last time: ' + reps.map(function (r) { return Math.min(r + 1, R.hi); }).join(' · ') + ' reps.' };
		}
		if (all) { return { w: w + step, reps: R.lo + '–' + Math.min(R.lo + 2, R.hi), kind: 'up', why: 'You hit ' + R.hi + ' on every set at ' + w + ' lb. Go up to ' + (w + step) + ' lb' + (step === 5 ? ' (or the next pin)' : '') + '. Expect fewer reps. That’s normal.' }; }
		// The first set under the range two sessions running at the same weight: back off ~10% and build up again.
		var prev = ds.length > 1 ? L[ds[ds.length - 2]][k].s.filter(function (x) { return x[1] !== ''; }) : [];
		var under = function (ss) { return ss.length > 0 && +ss[0][1] < R.lo; };
		var prevW = prev.length ? Math.max.apply(null, prev.map(function (x) { return x[0] === '' ? 0 : +x[0]; })) : null;
		if (under(s) && under(prev) && prevW === w) { var dw = Math.max(step, Math.round(w * 0.9 / step) * step); return { w: dw, reps: range, kind: 'down', why: 'Your first set was under ' + R.lo + ' reps two times in a row at ' + w + ' lb. Drop to ' + dw + ' lb, work back up to ' + R.hi + ', then go up again.' }; }
		return { w: w, reps: reps.map(function (r) { return Math.min(r + 1, R.hi); }).join(' · '), kind: 'same', why: 'Stay at ' + w + ' lb and beat last time by a rep: aim for ' + reps.map(function (r) { return Math.min(r + 1, R.hi); }).join(' · ') + '. When every set hits ' + R.hi + ', go up.' };
	}
	// Estimated one-rep max (Epley) of a session's best set; null without a weight.
	function fitE1(s) { var b = null; (s || []).forEach(function (x) { if (x[0] !== '' && x[1] !== '' && +x[0] > 0) { var v = Math.round(+x[0] * (1 + +x[1] / 30)); if (b === null || v > b) { b = v; } } }); return b; }
	// Strength table: one row per exercise and per alternate machine that has data.
	function fitStrength(P, L) {
		var seen = {}, rows = [];
		var row = function (name) {
			var k = fitKey(name); if (seen[k]) { return; } seen[k] = 1;
			var ds = Object.keys(L).filter(function (d) { return L[d][k] && (L[d][k].s || []).some(function (s) { return s[0] !== ''; }); }).sort();
			if (!ds.length) { return; }
			var top = function (d) { var b = null; (L[d][k].s || []).forEach(function (s) { if (s[0] !== '' && (!b || +s[0] > +b[0] || (+s[0] === +b[0] && +s[1] > +b[1]))) { b = s; } }); return b; };
			var f = top(ds[0]), l = top(ds[ds.length - 1]), e0 = fitE1(L[ds[0]][k].s), e1 = fitE1(L[ds[ds.length - 1]][k].s), de = e0 !== null && e1 !== null ? e1 - e0 : null;
			rows.push('<tr><td>' + esc(name) + '</td><td>' + esc(f[0] + ' lb × ' + (f[1] || '–')) + '</td><td>' + esc(l[0] + ' lb × ' + (l[1] || '–')) + '</td><td class="' + (de > 0 ? 'pos' : '') + '">' + (e1 !== null ? e1 + ' lb' + (ds.length > 1 && de !== null ? ' (' + (de > 0 ? '+' : '') + de + ')' : '') : '–') + '</td><td>' + ds.length + '</td></tr>');
		};
		P.workouts.forEach(function (w) { w.ex.forEach(function (e) { row(e[0]); if (e[3]) { row(e[3]); } }); });
		return rows.length ? '<div class="dd-fit-tw"><table class="dd-fit-prog"><thead><tr><th>Exercise</th><th>First</th><th>Latest</th><th>Est. max</th><th>Sessions</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : '<p class="dd-help">Once you log your workouts, each exercise shows its heaviest set the first time and the latest time, plus an estimated max that moves as your reps go up.</p>';
	}
	// 7-day average weight for a date: the mean of the weights dated d−6 … d.
	function fitAvg7(body, d) { var from = fitAdd(d, -6), v = Object.keys(body).filter(function (x) { return x >= from && x <= d && body[x][0] !== ''; }).map(function (x) { return +body[x][0]; }); return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null; }
	// Weigh-in trend: weight (faint daily dots + 7-day average line) and waist (line + dots), spaced by date. No libraries.
	function fitChart(body) {
		var ds = Object.keys(body).sort(); if (ds.length < 2) { return ''; }
		var t0 = new Date(ds[0] + 'T12:00:00').getTime(), t1 = new Date(ds[ds.length - 1] + 'T12:00:00').getTime(), span = Math.max(1, t1 - t0);
		var X = function (d) { return Math.round((new Date(d + 'T12:00:00').getTime() - t0) / span * 1000) / 10; };
		var dot = function (x, y, cls) { return '<path class="' + cls + '" d="M' + x + ' ' + y + 'h0" vector-effect="non-scaling-stroke"/>'; };
		var panel = function (pts, line, H, unit, label, solid) {
			if (pts.length < 1) { return ''; }
			var vs = pts.map(function (p) { return p[1]; }).concat(line.map(function (p) { return p[1]; })), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs); if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
			var Y = function (v) { return Math.round((4 + (hi - v) / (hi - lo) * (H - 8)) * 10) / 10; };
			var path = line.length > 1 ? '<path class="ln" d="' + line.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]) + ' ' + Y(p[1]); }).join(' ') + '" vector-effect="non-scaling-stroke"/>' : '';
			return '<div class="dd-fit-chp"><div class="dd-fit-chl"><b>' + esc(label) + '</b><span>' + esc(Math.round(Math.min.apply(null, pts.map(function (q) { return q[1]; })) * 10) / 10) + '–' + esc(Math.round(Math.max.apply(null, pts.map(function (q) { return q[1]; })) * 10) / 10) + unit + '</span></div><svg viewBox="0 0 100 ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">' + path + pts.map(function (p) { return dot(X(p[0]), Y(p[1]), solid ? 'dt solid' : 'dt'); }).join('') + '</svg></div>';
		};
		var wp = ds.filter(function (d) { return body[d][0] !== ''; }).map(function (d) { return [d, +body[d][0]]; });
		var avg = wp.map(function (p) { return [p[0], fitAvg7(body, p[0])]; });
		var zp = ds.filter(function (d) { return body[d][1] !== ''; }).map(function (d) { return [d, +body[d][1]]; });
		var dl = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
		return '<div class="dd-fit-chart">' + (wp.length ? panel(wp, avg, 82, ' lb', 'Weight · line = 7-day avg') : '') + (zp.length ? panel(zp, zp, 46, '"', 'Waist', true) : '') + '<div class="dd-fit-chx"><span>' + esc(dl(ds[0])) + '</span><span>' + esc(dl(ds[ds.length - 1])) + '</span></div></div>';
	}
	// Check-in form: keep what's typed across re-renders, and upload photos as they're picked.
	function ckDraftRead(form) { var id = form.getAttribute('data-ckform'); S.ckDraft = S.ckDraft || {}; var old = S.ckDraft[id] || {}, g = function (n) { var x = form.querySelector('[name=' + n + ']'); return x ? x.value : ''; }; S.ckDraft[id] = { date: g('date'), wt: g('wt'), ws: g('ws'), note: g('note'), photos: old.photos || [].map.call(form.querySelectorAll('.dd-ck-th img'), function (im) { return (/([a-f0-9]{24})\.jpg/.exec(im.src) || [])[1]; }).filter(Boolean) }; return S.ckDraft[id]; }
	document.addEventListener('change', function (e) {
		var inp = e.target; if (!inp || !inp.matches || !inp.matches('[data-ckphoto]')) { return; }
		var form = inp.closest('[data-ckform]'), id = form.getAttribute('data-ckform'), d = ckDraftRead(form), files = [].slice.call(inp.files || []);
		if (!files.length) { return; }
		S.ckUploading = (S.ckUploading || 0) + files.length; toast('Uploading ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '…');
		files.reduce(function (pr, f) { return pr.then(function () { var fd = new FormData(); fd.append('f', f); return fetch(DWDC.api + '/fitness-photo', { method: 'POST', credentials: 'same-origin', headers: { 'X-WP-Nonce': DWDC.nonce }, body: fd }).then(function (r) { return r.json().then(function (j) { if (!r.ok) { throw new Error(j.message || 'Upload failed'); } d.photos.push(j.id); }); }).catch(fail).then(function () { S.ckUploading--; }); }); }, Promise.resolve()).then(function () { if (S.ckOpen === id) { render(); } });
	});
	// Check-in photos: click a thumbnail to see it full size (click anywhere or press Esc to close; arrows step through that check-in's photos).
	document.addEventListener('click', function (e) {
		var im = e.target && e.target.closest && e.target.closest('.dd-ck-th img'); if (!im || e.target.closest('button')) { return; }
		e.preventDefault(); e.stopPropagation();
		var list = [].slice.call(im.closest('.dd-ck-ths').querySelectorAll('.dd-ck-th img')).map(function (x) { return x.src; }), i = list.indexOf(im.src);
		var ov = document.createElement('div'); ov.className = 'dd-lbox'; document.body.appendChild(ov);
		var show = function () { ov.innerHTML = '<img src="' + esc(list[i]) + '" alt="">' + (list.length > 1 ? '<button type="button" class="p" aria-label="Previous">‹</button><button type="button" class="n" aria-label="Next">›</button><span>' + (i + 1) + ' / ' + list.length + '</span>' : '') + '<button type="button" class="x" aria-label="Close">×</button>'; };
		var close = function () { ov.remove(); document.removeEventListener('keydown', key); };
		var step = function (d) { i = (i + d + list.length) % list.length; show(); };
		var key = function (k) { if (k.key === 'Escape') { close(); } else if (k.key === 'ArrowLeft') { step(-1); } else if (k.key === 'ArrowRight') { step(1); } };
		ov.addEventListener('click', function (k) { if (k.target.classList.contains('p')) { step(-1); } else if (k.target.classList.contains('n')) { step(1); } else { close(); } });
		document.addEventListener('keydown', key); show();
	}, true);
	function fitView() {
		var F = fitLoad();
		if (!F) { return '<section class="dd-card dd-fit"><p class="dd-help">Loading…</p></section>'; }
		var P = F.plan, st = F.state, T = F.today, ph = st.phase, done = st.done || {}, groc = st.groc || {}, L = st.log || {}, arg = route().arg || '';
		var dlong = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
		var exList = function (w, intro) { return '<ol class="dd-fit-ex">' + w.ex.map(function (e) { return '<li><span>' + esc(e[0]) + '</span><b>' + esc(intro ? e[1].replace(/^\d+×/, '2×') : e[1]) + '</b></li>'; }).join('') + '</ol>'; };
		var tabs = '<nav class="dd-fit-tabs">' + [['', 'dumbbell', 'Workouts'], ['diet', 'leaf', 'Diet'], ['meals', 'utensils', 'Meals'], ['groceries', 'cart', 'Groceries'], ['progress', 'trending-up', 'Progress']].map(function (x) { var on = x[0] === arg || (!/^(diet|meals|groceries|progress)$/.test(arg) && !x[0]); return '<a href="#fitness' + (x[0] ? '/' + x[0] : '') + '" class="' + (on ? 'on' : '') + '">' + lu(x[1], 16) + x[2] + '</a>'; }).join('') + '</nav>';
		var seg = '<div class="dd-fit-seg" role="group" aria-label="Phase"><button type="button" class="' + (ph === 'cut' ? 'on' : '') + '" data-fitphase="cut">Cutting</button><button type="button" class="' + (ph === 'build' ? 'on' : '') + '" data-fitphase="build">Building</button></div>';
		// ---- One workout day: log each exercise (weight × reps per set, plus a note) ----
		if (/^\d{4}-\d{2}-\d{2}$/.test(arg)) {
			var dx = fitDay(P, arg);
			if (dx.kind !== 'lift') { return tabs + '<section class="dd-card dd-fit"><p class="dd-help">No workout on ' + esc(dlong(arg)) + '. <a href="#fitness">Back to the schedule</a></p></section>'; }
			var DL = L[arg] || {}, dn = !!done[arg], SU = st.setup || {};
			var doneBtn = '<button type="button" class="dwdc-btn dd-fit-donebtn' + (dn ? ' is-done' : '') + '" data-fitdone="' + arg + '">' + lu('circle-check', 16) + (dn ? 'Done · tap to undo' : 'Mark workout done') + '</button>'
				+ (function () { var rc = ((st.recap || {})[arg]) || ''; return rc ? '<div class="dd-fit-recap"><b>How it went</b><p>' + esc(rc).replace(/\n/g, '<br>') + '</p><button type="button" class="dd-lnk sm" data-fitlogedit="' + arg + '">Edit</button></div>' : dn ? '<button type="button" class="dd-lnk sm" data-fitlogedit="' + arg + '">+ How did it go?</button>' : ''; })();
			var rows = dx.w.ex.map(function (e) {
				var a = fitActive(e, arg, L), k = a.key, R = fitRange(dx.intro ? e[1].replace(/^\d+×/, '2×') : e[1]), cur = DL[k] || { s: [], n: '' }, last = fitLast(L, k, arg), sg = fitSuggest(a.name, R, L, arg);
				var sets = '';
				for (var i = 0; i < R.n; i++) {
					var c = cur.s[i] || ['', ''], ls = last && last.s[i] ? last.s[i] : null;
					var rp = sg.kind === 'same' && ls && ls[1] !== '' ? Math.min(+ls[1] + 1, R.hi) : (sg.kind === 'up' || sg.kind === 'down' ? R.lo : '');
					sets += '<div class="dd-fit-set"><small>Set ' + (i + 1) + '</small><label><input type="number" inputmode="decimal" step="any" min="0" name="w" value="' + esc(c[0]) + '" placeholder="' + esc(sg.w !== '' ? sg.w : (ls && ls[0] !== '' ? ls[0] : '')) + '"><span>lb</span></label><i>×</i><label><input type="number" inputmode="numeric" min="0" name="r" value="' + esc(c[1]) + '" placeholder="' + esc(rp) + '"><span>reps</span></label></div>';
				}
				return '<div class="dd-fit-log" data-fitex="' + esc(a.name) + '" data-fitk="' + esc(k) + '" data-fitdate="' + arg + '"><div class="dd-fit-logh"><h3>' + esc(a.name) + '</h3><b>' + esc(dx.intro ? e[1].replace(/^\d+×/, '2×') : e[1]) + '</b></div>'
					+ (a.alt ? '<button type="button" class="dd-fit-alt" data-fitalt="' + esc(a.mainKey) + '" data-fitdate="' + arg + '">' + lu('repeat', 13) + 'Switch to ' + esc(a.alt) + '</button>' : '')
					+ (e[2] && !a.usingAlt ? '<p class="dd-fit-tip">' + esc(e[2]) + '</p>' : '')
					+ '<input class="dd-fit-setup" data-fitsetup="' + esc(k) + '" value="' + esc(SU[k] || '') + '" placeholder="Machine settings: seat, pin, attachment" autocomplete="off">'
					+ (last ? '<p class="dd-fit-last">Last time (' + esc(dlong(last.d)) + '): ' + esc(fitSets(last.s)) + (last.n ? ' · “' + esc(last.n) + '”' : '') + '</p>' : '<p class="dd-fit-last">First time logging this one.</p>')
					+ '<div class="dd-fit-sg ' + sg.kind + '"><span>' + lu(sg.kind === 'up' ? 'arrow-up' : sg.kind === 'down' ? 'arrow-down' : sg.kind === 'new' ? 'sparkles' : 'target', 15) + '</span><div><b>' + (sg.w !== '' ? 'Today: ' + sg.w + ' lb × ' + esc(sg.reps) : 'Today: ' + esc(sg.reps) + ' reps') + '</b><small>' + esc(sg.why) + '</small></div>' + (sg.w !== '' ? '<button type="button" class="dd-btn secondary sm" data-fitusew="' + sg.w + '">Use ' + sg.w + ' lb</button>' : '') + '</div>'
					+ '<div class="dd-fit-sets">' + sets + '</div><textarea name="n" rows="2" placeholder="Notes: how it felt, form">' + esc(cur.n || '') + '</textarea></div>';
			}).join('');
			return tabs + '<section class="dd-card dd-fit"><a class="dd-fit-back" href="#fitness">' + lu('chevron-left', 16) + 'Workout schedule</a><header class="dd-fit-h"><div><p class="dd-fit-eb">' + lu('dumbbell', 15) + esc(dlong(arg)) + (dx.intro ? ' · first two weeks: 2 sets, stop about 3 reps short' : '') + '</p><h2>' + esc(dx.w.name) + '</h2><p>Log the weight and reps for each set. It saves as you type. Grey numbers are today’s targets.</p><p class="dd-fit-sync' + (fitPendN() && (S.fitFailed || !navigator.onLine) ? ' pending' : '') + '" data-fitsync>' + esc(fitSyncText()) + '</p></div>'
				+ doneBtn + '</header>' + rows + '<div class="dd-fit-foot">' + doneBtn + '</div></section>';
		}
		// ---- Meal prep ----
		// ---- Diet: the 2027 plan (PDF link, this month's dinner calendar, orders, typical day, packs) ----
		if (arg === 'diet') {
			var dS = T < '2027-01-01' ? '2027-01-01' : T.slice(0, 8) + '01', dY = +dS.slice(0, 4), dM = +dS.slice(5, 7) - 1;
			var dDays = new Date(dY, dM + 1, 0).getDate(), dLead = (new Date(dY, dM, 1).getDay() + 6) % 7, cells = '';
			for (var di = 0; di < dLead; di++) { cells += '<span class="dd-diet-blank"></span>'; }
			for (var dd = 1; dd <= dDays; dd++) {
				var dds = dY + '-' + String(dM + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0'), dn = dinnerOn(P, dds), kind = !dn ? '' : /coho|halibut|cod|whitefish/.test(dn.id) ? 'fish' : /beef|taco/.test(dn.id) ? 'beef' : /burrito/.test(dn.id) ? 'egg' : 'chick';
				cells += '<button type="button" class="dd-diet-day ' + kind + (dds === T ? ' today' : '') + '"' + (dn ? ' data-dinner="' + dds + '"' : '') + '><b>' + dd + '</b><span>' + (dn ? esc(dn.name.split(',')[0]) : '') + '</span></button>';
			}
			var mLbl = new Date(dY, dM, 15).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
			var meal = function (m) { return '<div class="dd-fit-meal"><small>' + esc(m.name) + '</small><p>' + esc(ph === 'build' && m.build && m.build.indexOf('Same') !== 0 ? m.build : m.cut) + '</p>' + (ph === 'build' && m.add ? '<em>' + esc(m.add) + '</em>' : '') + '</div>'; };
			return tabs + '<section class="dd-card dd-fit"><header class="dd-fit-h"><div><h2>' + lu('leaf', 20) + '2027 diet plan</h2><p>About 150 g protein a day · fish, beef and chicken dinners on a four-week cycle.</p></div>' + (P.doc ? '<a class="dwdc-btn dd-diet-pdf" href="' + esc(P.doc) + '" target="_blank" rel="noopener">' + lu('external-link', 15) + 'Open the plan (PDF)</a>' : '') + '</header>'
				+ '<h3 class="dd-fit-ih">What’s for dinner · ' + esc(mLbl) + '</h3><div class="dd-diet-cal"><i>Mon</i><i>Tue</i><i>Wed</i><i>Thu</i><i>Fri</i><i>Sat</i><i>Sun</i>' + cells + '</div>'
				+ '<p class="dd-fit-note">Tap a day for the recipe and ingredients. Every plate gets 1 cup cooked rice and 1–2 cups vegetables, sauce on the side. From February the last four weeks repeat.</p></section>'
				+ '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('cart', 18) + 'Orders for January</h2><div class="dd-diet-orders">' + (P.orders || []).map(function (o) {
					return '<div class="dd-diet-order"><div class="dd-diet-oh"><b>' + esc(o.name) + '</b><span>' + esc(o.price) + '</span></div><p class="dd-diet-ow"><a href="tel:' + esc(o.tel.replace(/\D/g, '')) + '">' + esc(o.tel) + '</a> · ' + esc(o.where) + '</p><p>' + esc(o.what) + '</p><p class="dd-diet-due">' + esc(o.when) + (o.url ? ' · <a href="' + esc(o.url) + '" target="_blank" rel="noopener">Website</a>' : '') + '</p></div>';
				}).join('') + '</div><h3 class="dd-fit-ih">Backup beef</h3><ul class="dd-diet-backup">' + (P.backups || []).map(function (b) { return '<li><b>' + esc(b[0]) + '</b> <a href="tel:' + b[1].replace(/\D/g, '') + '">' + esc(b[1]) + '</a><br><span>' + esc(b[2]) + '</span></li>'; }).join('') + '</ul></section>'
				+ '<section class="dd-card dd-fit"><header class="dd-fit-h"><div><h2 class="dd-fit-sub">' + lu('utensils', 18) + 'A typical day</h2></div>' + seg + '</header><div class="dd-fit-meals">' + P.meals.map(meal).join('') + '</div>'
				+ '<h3 class="dd-fit-ih">How to divide the packs</h3><dl class="dd-diet-packs">' + (P.packs || []).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>'
				+ '<div class="dd-fit-prep"><h3>' + lu('list-checks', 16) + 'Sunday and Wednesday prep</h3><p>' + esc(P.prep) + '</p></div></section>';
		}
		if (arg === 'meals') {
			return tabs + '<section class="dd-card dd-fit"><header class="dd-fit-h"><div><h2>' + lu('utensils', 20) + 'Meal prep · ' + (ph === 'cut' ? 'cutting' : 'building') + '</h2><p>About 150 g protein a day · ' + (ph === 'cut' ? '2,000–2,200' : '2,250–2,450') + ' calories.</p></div>' + seg + '</header><div class="dd-fit-meals">' + P.meals.map(function (m) {
				return '<div class="dd-fit-meal"><small>' + esc(m.name) + '</small><p>' + esc(m.cut) + '</p>' + (ph === 'build' && m.add ? '<em>' + esc(m.add) + '</em>' : '') + '</div>';
			}).join('') + '</div><div class="dd-fit-prep"><h3>' + lu('list-checks', 16) + 'Prep once a week</h3><p>' + esc(P.prep) + '</p><p>' + esc(P.dinners) + '</p>' + (P.doc ? '<p><a class="dd-diet-doc" href="' + esc(P.doc) + '" target="_blank" rel="noopener">' + lu('external-link', 14) + 'Open the 2027 diet plan (PDF)</a> · <a href="#fitness/diet">Dinner calendar</a></p>' : '') + '</div><p class="dd-fit-note">' + esc(ph === 'cut' ? P.cutnote : P.buildnote) + '</p></section>'
				+ (P.ideas ? '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('utensils', 18) + 'Meal ideas</h2><p class="dd-fit-note" style="margin:0 0 12px">Simple, well-seasoned swaps that fit the plan. Keep the portions: about 6–7 oz cooked chicken or salmon, 1 cup rice (1½ while building), and veggies. Calories and protein are estimates for those portions. Tap one for the recipe.</p>' + P.ideas.map(function (g) { return '<h3 class="dd-fit-ih">' + esc(g[0]) + '</h3><div class="dd-fit-ideas">' + g[1].map(function (r) { var host = String(r[3]).replace(/^https?:\/\/(www\.)?/, '').split('/')[0]; return '<a class="dd-fit-idea" href="' + esc(r[3]) + '" target="_blank" rel="noopener"><b>' + esc(r[0]) + '</b>' + (r[5] ? '<i class="dd-fit-mac">' + esc(r[5]) + '</i>' : '') + '<span>' + esc(r[1]) + '</span><em>' + esc(r[4]) + '</em><small>' + lu('external-link', 12) + esc(host) + ' · ' + esc(r[2]) + ' min</small></a>'; }).join('') + '</div>'; }).join('') + '</section>' : '')
				+ '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('zap', 18) + 'Can’t do lunch? Shake swaps</h2><p class="dd-fit-note" style="margin:0 0 12px">' + esc(P.shakenote) + '</p><div class="dd-fit-shakes">' + (P.shakes || []).map(function (s) { return '<div class="dd-fit-shake"><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p><b>' + esc(s[2]) + '</b></div>'; }).join('') + '</div></section>';
		}
		// ---- Groceries ----
		if (arg === 'groceries') {
			var nG = 0, nC = 0;
			var gl = P.groceries.map(function (g, gi) {
				return '<div class="dd-fit-gs"><h3>' + esc(g[0]) + '</h3>' + g[1].map(function (it, ii) {
					var k = 'g' + gi + '_' + ii, on = !!groc[k]; nG++; if (on) { nC++; }
					return '<label class="dd-fit-gi' + (on ? ' on' : '') + '"><input type="checkbox" data-fitgroc="' + k + '"' + (on ? ' checked' : '') + '><span>' + esc(it) + '</span></label>';
				}).join('') + '</div>';
			}).join('');
			return tabs + '<section class="dd-card dd-fit"><header class="dd-fit-gh"><h2 class="dd-fit-sub">' + lu('cart', 20) + 'Grocery list · one week</h2>' + (nC ? '<button type="button" class="dd-btn secondary sm" data-fitgclear>Clear ' + nC + ' of ' + nG + '</button>' : '') + '</header><div class="dd-fit-groc">' + gl + '</div><p class="dd-fit-note">' + esc(P.prep) + '</p></section>';
		}
		// ---- Progress: checkpoints, weigh-ins and strength ----
		if (arg === 'progress') {
			var CK = F.checks || [], chk = st.chk || {}, body = st.body || {}, bd = Object.keys(body).sort();
			var nextI = -1; CK.forEach(function (c, i) { if (nextI < 0 && !chk[c.id]) { nextI = i; } });
			var CI = st.checkin || {}, home = location.origin;
			var thumbs = function (ids, del) { return (ids || []).map(function (pid) { return '<span class="dd-ck-th"><img src="' + home + '/dwd-fit-photo/' + esc(pid) + '.jpg" alt="" loading="lazy">' + (del ? '<button type="button" data-ckphdel="' + esc(pid) + '" aria-label="Remove photo">' + ic('x', 12) + '</button>' : '') + '</span>'; }).join(''); };
			// Clean list: check-ins already done or logged, plus only the next one (future dates stay hidden).
			var ckl = CK.map(function (c, i) {
				if (!chk[c.id] && !CI[c.id] && i !== nextI && S.ckOpen !== c.id) { return ''; }
				var on = !!chk[c.id], ci = CI[c.id], open = S.ckOpen === c.id, dr = (S.ckDraft || {})[c.id] || (ci ? { date: ci.date, wt: ci.wt, ws: ci.ws, note: ci.note, photos: (ci.photos || []).slice() } : { date: T < c.date ? T : c.date, wt: '', ws: '', note: '', photos: [] });
				var sum = ci ? '<div class="dd-ck-sum">' + [ci.wt !== '' ? ci.wt + ' lb' : '', ci.ws !== '' ? ci.ws + '" waist' : '', (ci.photos || []).length ? ci.photos.length + ' photo' + (ci.photos.length === 1 ? '' : 's') : ''].filter(Boolean).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' + ((ci.photos || []).length ? '<div class="dd-ck-ths">' + thumbs(ci.photos) + '</div>' : '') + (ci.note ? '<p class="dd-ck-note">' + esc(ci.note) + '</p>' : '') : '';
				var form = open ? '<div class="dd-ck-form" data-ckform="' + esc(c.id) + '"><div class="dd-ck-row"><label><span>Date</span><input type="date" name="date" value="' + esc(dr.date) + '"></label><label><span>Weight</span><input type="number" inputmode="decimal" step="any" name="wt" value="' + esc(dr.wt) + '" placeholder="lb"></label><label><span>Waist</span><input type="number" inputmode="decimal" step="any" name="ws" value="' + esc(dr.ws) + '" placeholder="in"></label></div>'
					+ '<div class="dd-ck-ph"><span class="dd-ck-lbl">Photos (front, side, back)</span><div class="dd-ck-ths">' + thumbs(dr.photos, true) + '<span class="dd-ck-add">' + lu('plus', 18) + '<input type="file" accept="image/*" multiple data-ckphoto="' + esc(c.id) + '"></span></div><small>Private: only you can see these, when signed in.</small></div>'
					+ '<label><span>Notes</span><textarea name="note" rows="2" placeholder="How you feel, what changed, anything to adjust">' + esc(dr.note) + '</textarea></label>'
					+ '<div class="dd-ck-act"><button type="button" class="dwdc-btn" data-cksave="' + esc(c.id) + '">' + lu('circle-check', 16) + 'Save check-in</button><button type="button" class="dd-btn secondary sm" data-ckopen="">Cancel</button></div></div>' : '';
				return '<div class="dd-fit-ck' + (on ? ' on' : '') + (i === nextI ? ' next' : '') + (c.photo ? ' ph' : '') + '"><input type="checkbox" data-fitchk="' + esc(c.id) + '"' + (on ? ' checked' : '') + ' aria-label="Done"><span><small>' + esc(dlong(c.date)) + (i === nextI ? ' · up next' : '') + '</small><b>' + esc(c.title) + '</b>' + (c.photo || on || ci ? '' : '<em>' + esc(c.detail) + '</em>') + sum
					+ (open ? form : '<button type="button" class="dd-ck-open" data-ckopen="' + esc(c.id) + '">' + lu(ci ? 'pencil' : 'plus', 14) + (ci ? 'Edit check-in' : 'Log check-in') + '</button>') + '</span></div>';
			}).join('');
			var wd0 = bd.filter(function (d) { return body[d][0] !== ''; })[0], a0 = wd0 ? fitAvg7(body, wd0) : null, z0d = bd.filter(function (d) { return body[d][1] !== ''; })[0], z0 = z0d ? +body[z0d][1] : null;
			var bodyAll = !!S.fitBodyAll, bodyRows = bd.slice().reverse().slice(0, bodyAll ? 9999 : 10).map(function (d) { var x = body[d], av = x[0] !== '' ? fitAvg7(body, d) : null, da = av !== null && a0 !== null && d !== wd0 ? Math.round((av - a0) * 10) / 10 : null, dz = x[1] !== '' && z0 !== null && d !== z0d ? Math.round((x[1] - z0) * 100) / 100 : null;
				return '<tr><td>' + esc(dlong(d)) + '</td><td>' + (x[0] !== '' ? esc(x[0]) + ' lb' : '–') + '</td><td>' + (av !== null ? esc(av) + ' lb' : '–') + (da ? ' <i class="' + (da < 0 ? 'neg' : 'up') + '">' + (da > 0 ? '+' : '') + da + '</i>' : '') + '</td><td>' + (x[1] !== '' ? esc(x[1]) + '"' : '–') + (dz ? ' <i class="' + (dz < 0 ? 'neg' : 'up') + '">' + (dz > 0 ? '+' : '') + dz + '"</i>' : '') + '</td><td><button type="button" class="dwdc-del" data-fitbodydel="' + d + '" title="Remove">' + ic('x', 14) + '</button></td></tr>'; }).join('');
			return tabs + '<div class="dd-fitw"><section class="dd-card dd-fit"><header class="dd-fit-h"><div><h2>' + lu('trending-up', 20) + 'Progress</h2><p>' + esc(P.goal) + '</p></div></header>'
				+ '<div class="dd-fit-cks">' + ckl + '</div><p class="dd-fit-note">' + esc(P.photos) + ' ' + esc(P.mindset) + '</p></section>'
				+ '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('scale', 18) + 'Weigh-ins</h2><p class="dd-fit-note" style="margin:0 0 12px">Weigh in most mornings, after the bathroom and before you eat. Measure your waist once a week. Watch the 7-day average, not single days.</p>'
				+ '<form class="dd-fit-bform" data-fitbody><input type="date" name="d" value="' + T + '"><label><input type="number" inputmode="decimal" step="any" name="wt" placeholder="Weight"><span>lb</span></label><label><input type="number" inputmode="decimal" step="any" name="ws" placeholder="Waist"><span>in</span></label><button class="dwdc-btn">Save</button></form>'
				+ (bd.length ? fitChart(body) + '<div class="dd-fit-tw"><table class="dd-fit-prog"><thead><tr><th>Date</th><th>Weight</th><th>7-day avg</th><th>Waist</th><th></th></tr></thead><tbody>' + bodyRows + '</tbody></table></div>' + (bd.length > 10 ? '<button type="button" class="dd-btn secondary sm dd-fit-more" data-fitbodyall>' + (bodyAll ? 'Show the last 10' : 'Show all ' + bd.length) + '</button>' : '') : '<p class="dd-help">No weigh-ins yet. Your first one is on Jan 1.</p>') + '</section>'
				+ '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('dumbbell', 18) + 'Strength</h2>' + fitStrength(P, L) + '</section></div>';
		}
		// ---- Workouts (default) ----

		var td = fitDay(P, T), today;
		if (td.kind === 'pre') {
			var left = Math.round((new Date(P.start + 'T12:00:00') - new Date(T + 'T12:00:00')) / 864e5);
			today = '<div class="dd-fit-today"><p class="dd-fit-eb">' + lu('dumbbell', 15) + 'Starts ' + esc(dlong(P.start)) + ' · ' + left + ' day' + (left === 1 ? '' : 's') + ' to go</p><h3>First workout: ' + esc(P.workouts[0].name) + '</h3>' + exList(P.workouts[0], true) + '<a class="dwdc-btn" href="#fitness/' + P.start + '">' + lu('pencil', 16) + 'Open the ' + esc(new Date(P.start + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + ' log</a></div>';
		} else if (td.kind === 'lift') {
			today = '<div class="dd-fit-today"><p class="dd-fit-eb">' + lu('dumbbell', 15) + 'Today · ' + esc(td.w.name) + (td.intro ? ' · 2 sets each' : '') + (done[T] ? ' · done ✓' : '') + '</p><ol class="dd-fit-ex">' + td.w.ex.map(function (e) { var rr = td.intro ? e[1].replace(/^\d+×/, '2×') : e[1], av = fitActive(e, T, L), g = fitSuggest(av.name, fitRange(rr), L, T); return '<li><span>' + esc(av.name) + (g.w !== '' ? '<small class="sg ' + g.kind + '">' + (g.kind === 'up' ? '↑ ' : g.kind === 'down' ? '↓ ' : '') + g.w + ' lb today</small>' : '') + '</span><b>' + esc(rr) + '</b></li>'; }).join('') + '</ol>' + '<a class="dwdc-btn" href="#fitness/' + T + '">' + lu('pencil', 16) + 'Log today’s workout</a></div>';
		} else {
			today = '<div class="dd-fit-today"><p class="dd-fit-eb">' + lu('footprints', 15) + 'Today · no lifting</p><h3>Take a 25–30 minute walk</h3></div>';
		}
		var wbase = T < P.start ? fitAdd(P.start, 3) : T, wd0 = new Date(wbase + 'T12:00:00').getDay(), mon = fitAdd(wbase, -((wd0 + 6) % 7)), week = '';
		for (var i = 0; i < 7; i++) {
			var d = fitAdd(mon, i), x = fitDay(P, d), inner = '<small>' + new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }) + '</small><span>' + (x.kind === 'lift' ? (done[d] ? lu('check', 16) : lu('dumbbell', 16)) : x.kind === 'walk' ? lu('footprints', 16) : '·') + '</span>';
			week += x.kind === 'lift' ? '<a href="#fitness/' + d + '" class="dd-fit-wd lift w' + x.w.day + (d === T ? ' now' : '') + (done[d] ? ' done' : '') + '">' + inner + '</a>' : '<div class="dd-fit-wd' + (d === T ? ' now' : '') + '">' + inner + '</div>';
		}
		// Upcoming workout days (next 6) and past ones with a log
		var up = [], dd2 = T < P.start ? P.start : T;
		for (var j = 0; up.length < 6 && j < 30; j++) { var d2 = fitAdd(dd2, j), x2 = fitDay(P, d2); if (x2.kind === 'lift') { up.push('<a class="dd-fit-up1 w' + x2.w.day + (done[d2] ? ' done' : '') + '" href="#fitness/' + d2 + '"><b>' + esc(dlong(d2)) + '</b><span>' + esc(x2.w.name) + (x2.intro ? ' · 2 sets' : '') + '</span>' + (done[d2] ? lu('check', 16) : lu('chevron-right', 16)) + '</a>'); } }
		var head = '<section class="dd-card dd-fit"><header class="dd-fit-h"><div><h2>' + lu('dumbbell', 20) + 'Workout schedule</h2></div></header>'
			+ '<div class="dd-fit-top">' + today + '<div class="dd-fit-week"><p class="dd-fit-eb">' + (T < P.start ? 'First full week · from ' + esc(dlong(mon)) : 'This week') + '</p><div class="dd-fit-wk">' + week + '</div><p class="dd-fit-leg">' + lu('dumbbell', 14) + 'Lift ' + lu('footprints', 14) + 'Walk 25–30 min ' + lu('check', 14) + 'Done</p><p class="dd-fit-eb dd-fit-upn">Next workouts</p>' + up.join('') + '</div></div></section>';
		var wk = '<section class="dd-card dd-fit"><h2 class="dd-fit-sub">' + lu('list-checks', 18) + 'The three workouts</h2><div class="dd-fit-days">' + P.workouts.map(function (w) {
			return '<div class="dd-fit-day w' + w.day + (td.kind === 'lift' && td.w === w ? ' now' : '') + '"><h3>' + esc(w.name) + '<small>' + esc(String(w.dow || '').slice(0, 3)) + '</small></h3><ol class="dd-fit-ex">' + w.ex.map(function (e) { return '<li><span>' + esc(e[0]) + (e[2] ? '<small>' + esc(e[2]) + '</small>' : '') + '</span><b>' + esc(e[1]) + '</b></li>'; }).join('') + '</ol></div>';
		}).join('') + '</div><ul class="dd-fit-rules">' + P.rules.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></section>';
		// Check-ins (Day one on Jan 1, then monthly): the one due now or next, and the last one logged. Logged on the Progress tab.
		var CKs = F.checks || [], CIs = st.checkin || {}, ckDue = null, ckNext = null, ckLast = null;
		CKs.forEach(function (c) { if (CIs[c.id]) { ckLast = c; } else if (c.date <= T) { ckDue = ckDue || c; } else if (!ckNext) { ckNext = c; } });
		var ckShow = ckDue || ckNext, ckL = ckLast ? CIs[ckLast.id] : null;
		var ckBox = '<section class="dd-card dd-fit dd-fit-ckbox"><header class="dd-fit-h"><div><h2>' + lu('scale', 20) + 'Check-ins</h2><p>Weight, waist and photos on day one, then the 1st of every month.</p></div><a class="dd-hlink" href="#fitness/progress">All check-ins</a></header>'
			+ (ckShow ? '<div class="dd-fit-ckrow' + (ckDue ? ' due' : '') + '"><div><small>' + (ckDue ? 'Due ' + (ckDue.date === T ? 'today' : 'since ' + esc(dlong(ckDue.date))) : 'Next · ' + esc(dlong(ckShow.date))) + '</small><b>' + esc(ckShow.title) + '</b></div><button type="button" class="' + (ckDue ? 'dwdc-btn' : 'dd-btn secondary') + '" data-ckgo="' + esc(ckShow.id) + '">' + lu('plus', 14) + 'Log check-in</button></div>' : '')
			+ (ckL ? '<div class="dd-fit-cklast"><small>Last check-in · ' + esc(dlong(ckL.date || ckLast.date)) + '</small><div class="dd-ck-sum">' + [ckL.wt !== '' && ckL.wt != null ? ckL.wt + ' lb' : '', ckL.ws !== '' && ckL.ws != null ? ckL.ws + '" waist' : '', (ckL.photos || []).length ? ckL.photos.length + ' photo' + (ckL.photos.length === 1 ? '' : 's') : ''].filter(Boolean).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>'
				+ ((ckL.photos || []).length ? '<div class="dd-ck-ths">' + ckL.photos.map(function (pid) { return '<span class="dd-ck-th"><img src="' + location.origin + '/dwd-fit-photo/' + esc(pid) + '.jpg" alt="" loading="lazy"></span>'; }).join('') + '</div>' : '') + '<button type="button" class="dd-lnk sm" data-ckgo="' + esc(ckLast.id) + '">Edit</button></div>' : '')
			+ '</section>';
		// Only while a check-in is due; once it's logged the box goes away until the next one comes due.
		return tabs + '<div class="dd-fitw">' + (ckDue ? ckBox : '') + head + wk + '</div>';
	}
	function trJump() { if (!S.trFocus) { return; } var fid = S.trFocus; setTimeout(function () { var el = document.getElementById(fid); if (el) { S.trFocus = null; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('dd-flash'); setTimeout(function () { el.classList.remove('dd-flash'); }, 2400); } }, 80); }
	function travelView() { trJump();
		var T = trLoad();
		if (!T) { return '<section class="dd-card dd-tr"><p class="dd-help">Loading…</p></section>'; }
		var trip = trTrip(), L = T.trips || [];
		var KI = { flight: 'plane', hotel: 'bed', transport: 'train', activity: 'map', food: 'utensils', other: 'calendar' };
		var chips = '<div class="dd-tr-chips">' + L.map(function (x) { return '<button type="button" class="dd-tr-chip' + (trip && x.id === trip.id ? ' on' : '') + '" data-trsel="' + esc(x.id) + '">' + esc(x.name) + (x.start ? ' <small>' + esc(trDay(x.start).replace(/^\w+, /, '')) + '</small>' : '') + '</button>'; }).join('') + '<button type="button" class="dd-tr-chip add" data-trnew>' + lu('plus', 14) + 'New trip</button></div>';
		var fl = (T.flights || []);
		var flights = '<section class="dd-card dd-tr-fl"><header class="dd-tr-h"><h2>' + lu('plane', 18) + 'Upcoming flights</h2></header>'
			+ (fl.length ? fl.map(function (f, fi) { return '<div class="dd-tr-flr" role="button" tabindex="0" data-trfl="' + fi + '"><span class="d"><b>' + esc(trDay(f.date)) + '</b><small>' + esc(f.time || '') + '</small></span><span class="w"><b>' + esc(f.title) + '</b>' + (f.detail ? '<small>' + esc(f.detail) + '</small>' : '') + '</span></div>'; }).join('') : '<p class="dd-help">No upcoming flights on your calendars.</p>') + '</section>';
		if (!trip) { return chips + flights + '<section class="dd-card dd-tr"><p class="dd-help">No trips yet. Click <b>New trip</b> to start one.</p></section>'; }
		var items = (trip.items || []).slice().sort(function (a, b) { return ((a.date || '9') + (a.time ? tm24(a.time) : '99')) < ((b.date || '9') + (b.time ? tm24(b.time) : '99')) ? -1 : 1; });
		var days = {}, order = [];
		items.forEach(function (x) { var k = x.date || ''; if (!days[k]) { days[k] = []; order.push(k); } days[k].push(x); });
		var now0 = new Date(), tdy = now0.getFullYear() + '-' + ('0' + (now0.getMonth() + 1)).slice(-2) + '-' + ('0' + now0.getDate()).slice(-2);
		var dayHtml = function (d) {
			return '<div class="dd-tr-day"><h3>' + esc(trDay(d)) + '</h3>' + days[d].map(function (x) {
				var xc = x.kind === 'flight' ? (/\b([A-Z]{2})\s?(\d{2,4})\b/.exec(x.title || '') || []) : [], xk = xc[1] ? xc[1] + xc[2] : '';
				return '<div id="tri-' + esc(x.id) + '" class="dd-tr-it click k-' + esc(x.kind) + '" role="button" tabindex="0" ' + (xk && (T.finfo || {})[xk] && !x.q ? 'data-trflc="' + esc(xk) + '"' : 'data-trit="' + esc(x.id) + '"') + '><span class="ico">' + lu(KI[x.kind] || 'calendar', 16) + '</span><span class="w"><b>' + (x.time ? '<em>' + esc(x.time) + '</em> ' : '') + esc(x.title) + '</b>' + (x.detail ? '<small>' + (function () { var fi = xk && (T.finfo || {})[xk], nx = fi ? trNext(fi.dep, fi.arr) : 0, h = esc(x.detail); return nx > 0 ? h.replace(/(lands \d{1,2}:\d{2}\s?[AP]M)/i, '$1 <sup class="dd-tr-nx">+' + nx + '</sup>') : h; })() + '</small>' : '') + '</span>' + lu('chevron-right', 16) + '</div>';
			}).join('') + '</div>';
		};
		var pastD = order.filter(function (d) { return d && d < tdy; }), upD = order.filter(function (d) { return !d || d >= tdy; });
		var itin = order.length ? (pastD.length ? '<details class="dd-tr-past"><summary>Past days (' + pastD.length + ')</summary>' + pastD.map(dayHtml).join('') + '</details>' : '')
			+ (upD.length ? upD.map(dayHtml).join('') : '<p class="dd-help">Nothing left on this trip.</p>') : '<p class="dd-help">No itinerary yet. Paste it below.</p>';
		var td = (trip.todos || []).slice().sort(function (a, b) { return (a.done - b.done) || ((a.due || '9') < (b.due || '9') ? -1 : 1); });
		var open = td.filter(function (x) { return !x.done; }).length;
		var todos = td.map(function (x) {
			return '<div id="trt-' + esc(x.id) + '" class="dd-tr-td' + (x.done ? ' done' : '') + '"><button type="button" class="dd-tr-chk" data-trtd="' + esc(x.id) + '" aria-label="' + (x.done ? 'Mark not done' : 'Mark done') + '">' + (x.done ? lu('circle-check', 18) : '') + '</button><span>' + esc(x.text) + (x.due ? ' <small>' + esc(trDay(x.due)) + '</small>' : '') + '</span><button type="button" class="dwdc-del" data-trtddel="' + esc(x.id) + '" title="Delete">' + ic('x', 14) + '</button></div>';
		}).join('');
		var head = S.trEdit ? '<form class="dd-tr-edit" data-trform><input name="name" value="' + esc(trip.name) + '" placeholder="Trip name" required><input type="date" name="start" value="' + esc(trip.start || '') + '"><input type="date" name="end" value="' + esc(trip.end || '') + '"><button class="dwdc-btn sm">Save</button><button type="button" class="dwdc-btn2 sm" data-trdel="' + esc(trip.id) + '">Delete trip</button></form>'
			: '<div class="dd-tr-title"><h2>' + esc(trip.name) + '</h2><small>' + esc([trip.start ? trDay(trip.start) : '', trip.end ? trDay(trip.end) : ''].filter(Boolean).join(' → ')) + '</small><button type="button" class="dwdc-lnk" data-tredit>Edit</button></div>';
		return chips
			+ '<section class="dd-card dd-tr">' + head
			+ '<div class="dd-tr-grid"><div><h2 class="dd-tr-sub">' + lu('map', 18) + 'Itinerary</h2>' + itin + '</div>'
			+ '<div><h2 class="dd-tr-sub">' + lu('circle-check', 18) + 'To-do list <span class="dwdc-cnt">' + open + '</span></h2>'
			+ '<form class="dd-tr-add" data-tradd><input name="text" placeholder="New to-do" autocomplete="off" required><input type="date" name="due" title="Due date (optional)"><button class="dwdc-btn sm">Add</button></form>'
			+ (todos || '<p class="dd-help">Nothing on the list yet.</p>') + '</div></div>'
			+ (function () {
				var R = trip.recs || [], places = [], by = {};
				R.forEach(function (x) { var k = x.place || 'Other'; if (!by[k]) { by[k] = []; places.push(k); } by[k].push(x); });
				return '<div class="dd-tr-recs"><h2 class="dd-tr-sub">' + lu('map', 18) + 'Recommended things to do</h2>'
					+ (places.length ? '<div class="dd-tr-recg">' + places.map(function (pl) { return '<div class="dd-tr-recp"><h3>' + esc(pl) + '</h3>' + by[pl].map(function (x) { return '<div class="dd-tr-td' + (x.done ? ' done' : '') + '"><button type="button" class="dd-tr-chk" data-trrec="' + esc(x.id) + '" aria-label="' + (x.done ? 'Not done' : 'Done') + '">' + (x.done ? lu('circle-check', 18) : '') + '</button><span>' + esc(x.text) + '</span><button type="button" class="dwdc-del" data-trrecdel="' + esc(x.id) + '" title="Remove">' + ic('x', 14) + '</button></div>'; }).join('') + '</div>'; }).join('') + '</div>' : '')
					+ '</div>';
			})()
			+ '<form class="dd-tr-paste" data-trpaste><h2 class="dd-tr-sub">' + lu('sparkles', 18) + 'Paste your itinerary or to-do list</h2><textarea name="text" rows="6" placeholder="Paste anything: a booking email, an itinerary, a packing list…" required></textarea><div class="dwdc-farow end"><small class="dd-help">' + (T.ai ? 'Claude sorts it into the itinerary and the to-do list.' : 'Bullet lines become to-dos; the rest is saved as notes.') + '</small><button class="dwdc-btn" ' + (S.trBusy ? 'disabled' : '') + '>' + (S.trBusy ? 'Sorting it out…' : 'Add to this trip') + '</button></div></form>'
			+ '</section>' + flights;
	}
	function tm24(s) { var m = String(s).match(/(\d{1,2}):?(\d{2})?\s*([ap])?/i); if (!m) { return '99'; } var h = +m[1] % 12 + (m[3] && /p/i.test(m[3]) ? 12 : (!m[3] && +m[1] === 12 ? 12 : 0)); return ('0' + h).slice(-2) + (m[2] || '00'); }
	function rulesConn() {
		if (!S.rules && !S.rulesLoading) { S.rulesLoading = true; api('/house-rules').then(function (x) { S.rules = x; S.rulesLoading = false; render(); }).catch(function () { S.rulesLoading = false; }); }
		var H = S.rules;
		return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill(H && H.custom ? 'Your rules' : 'Starting rules', H && H.custom ? 'success' : 'neutral') + '<span>Written into every AI Instructions zip (CLAUDE.md and the design brief), so each build starts with your standards. One rule per line.</span></div>'
			+ (H ? '<textarea data-rulestxt rows="9" class="dd-rulestxt">' + esc(H.rules) + '</textarea><div class="dd-pbtns"><button type="button" class="dd-btn primary" data-rulessave>Save house rules</button>' + (H.custom ? '<button type="button" class="dd-btn ghost" data-rulesreset>Back to the starting rules</button>' : '') + '</div>' : '<p class="dd-help">Loading…</p>') + '</section>';
	}
	function zoomConn() {
		if (!S.zm && !S.zmLoading) { S.zmLoading = true; api('/zoom').then(function (x) { S.zm = x; S.zmLoading = false; render(); }).catch(function () { S.zmLoading = false; }); }
		var Z = S.zm || {}, ok = Z.api ? 'New meeting each time' : Z.pmi ? 'Personal link' : '';
		if (Z.provider === 'meet' || (!S.zm && DWDC.meetName === 'Google Meet')) {
			return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill(Z.api || DWDC.zoomApi ? 'Connected · Google Meet' : 'Needs Google Drive', Z.api || DWDC.zoomApi ? 'success' : 'neutral') + '<span>Invites now use <b>Google Meet</b>: each one makes an event on your Google Calendar with a Meet link and the client as a guest, then emails them a Join button. It runs through the Google Drive connection below (script version 5 or newer).</span></div>'
				+ '<div class="dd-frow dd-drvrow"><button type="button" class="dd-btn secondary" data-zprov="zoom">Switch back to Zoom</button></div></section>';
		}
		return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill(ok ? 'Connected · ' + ok : 'Not connected', ok ? 'success' : 'neutral') + '<span>Send a Zoom invite to a lead or client from Home, a project or a client page. They get an email with a Join button, and you get a Join meeting button.</span></div>'
			+ '<p class="dd-zhelp"><b>Option 1 — a new meeting each time (recommended).</b></p><ol><li>Open <a href="https://marketplace.zoom.us/develop/create" target="_blank" rel="noopener"><b>marketplace.zoom.us → Develop → Build App</b></a> and pick <b>Server-to-Server OAuth</b>. Name it “Dream Desk”.</li>'
			+ '<li>On <b>App Credentials</b>, copy the <b>Account ID</b>, <b>Client ID</b> and <b>Client Secret</b> into the boxes below.</li><li>On <b>Scopes</b>, click <b>Add Scopes</b> → <b>Meeting</b> → check <b>Create a meeting for a user</b> (meeting:write:meeting). Fill in the short Information page, then click <b>Activate</b>.</li></ol>'
			+ '<div class="dd-zgrid"><input data-zacc placeholder="Account ID" value="' + esc(Z.account || '') + '" autocomplete="off"><input data-zcli placeholder="Client ID" value="' + esc(Z.client || '') + '" autocomplete="off"><input data-zsec type="password" placeholder="' + (Z.has_secret ? 'Client Secret (saved)' : 'Client Secret') + '" autocomplete="new-password"></div>'
			+ '<p class="dd-zhelp"><b>Option 2 — quick:</b> paste your Zoom personal meeting link (zoom.us/j/…). The same link is sent each time.</p>'
			+ '<div class="dd-frow dd-drvrow"><input data-zpmi type="url" placeholder="https://zoom.us/j/1234567890" value="' + esc(Z.pmi || '') + '"><button type="button" class="dd-btn primary" data-zsave>Save &amp; test</button></div></section>';
	}
	function driveConn() {
		if (!S.drv && !S.drvLoading) { S.drvLoading = true; api('/drive').then(function (x) { S.drv = x; S.drvLoading = false; render(); }).catch(function () { S.drvLoading = false; }); }
		var G = S.drv, ok = G ? G.ready : DWDC.driveReady;
		return '<section class="dd-card dd-drvc"><div class="dd-drvh">' + ddPill(ok ? 'Connected' : 'Not connected', ok ? 'success' : 'neutral') + '<span>Each project gets a folder named after the company inside “Dream Desk – Client folders” in your Drive. When an onboarding form comes in, the folder is made and the client is emailed the link automatically.</span></div>'
			+ (G && G.ready && G.ver && G.ver < 3 ? '<p class="dd-help"><b>Update available:</b> the newer script lets AI Instructions include files that aren’t shared by link, and Google Docs, Sheets and Slides (as PDF). Copy the script below, paste it over the old one at script.google.com, then Deploy → Manage deployments → Edit → New version → Deploy. The web app link stays the same.</p>' : '')
			+ '<ol><li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener"><b>script.google.com → New project</b></a> while signed in as mike@dreamwebdigital.com and name it “Dream Desk – Drive folders”.</li>'
			+ '<li>Delete what’s in the editor and paste this script: ' + (G ? '<button type="button" class="dd-btn secondary sm" data-copy="' + esc(G.script) + '">' + lu('link', 13) + 'Copy script</button>' : '<i>loading…</i>') + '</li>'
			+ '<li>Save, choose <b>setup</b> next to Run, press <b>Run</b> and allow Drive access.</li>'
			+ '<li>Click <b>Deploy → New deployment</b>, pick type <b>Web app</b>, set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>, then <b>Deploy</b>.</li>'
			+ '<li>Copy the <b>Web app URL</b> and paste it here:</li></ol>'
			+ '<div class="dd-frow dd-drvrow"><input data-drvurl type="url" placeholder="https://script.google.com/macros/s/…/exec" value="' + esc(G && G.url ? G.url : '') + '"><button type="button" class="dd-btn primary" data-drvsave>Save &amp; test</button></div></section>';
	}
	// To-Dos page: Work and Personal side by side.
	function todosBoth() {
		return '<div class="dwdc-todopage"><section><h2 class="dwdc-sech">Work</h2>' + todosView() + '</section><section><h2 class="dwdc-sech">Personal</h2>' + personalTodosView() + '</section></div>';
	}
	/* ---------- Home ---------- */
	function home() {
		var types = S.clients.map(function (k) { return clientType(k.id); });
		var nP = types.filter(function (x) { return x === 'Project'; }).length, nH = types.filter(function (x) { return x === 'Hosting'; }).length, nPast = types.filter(function (x) { return x === 'Past client'; }).length, tot = S.clients.length || 1;
		var open = S.contacts.filter(isOpen), active = by('active'), host = hosting();
		var annual = host.reduce(function (s, c) { return s + num(c.hosting); }, 0);
		var nextH = host.filter(function (c) { return c.renewal && c.renewal >= DWDC.today; }).sort(function (a, b) { return a.renewal < b.renewal ? -1 : 1; })[0];
		var nextDue = open.filter(function (c) { return c.deadline; }).sort(function (a, b) { return a.deadline < b.deadline ? -1 : 1; })[0];
		var owing = owingList();
		var billed = S.contacts.reduce(function (s, c) { return s + lifetime(c); }, 0);
		var lastPay = S.contacts.filter(function (c) { return c.last_pay; }).sort(function (a, b) { return a.last_pay.date < b.last_pay.date ? 1 : -1; })[0];
		var seg = function (n, cls) { return n ? '<i class="' + cls + '" style="flex:' + n + '"></i>' : ''; };
		var adsRow = '', adsG = null, adsK = {};
		var c1 = (function () {
			var A = S.ads || {}, G = A.google, K = A.connects || {}, LD = A.leads || {};
			var ago = function (at) { var m = Math.round((Date.now() - new Date(String(at).replace(' ', 'T')).getTime()) / 60000); return m < 90 ? Math.max(1, m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
			var gpart = G
				? '<button type="button" class="dwdc-mnow dwdc-adg" data-adsmodal><span class="dwdc-lbl">Google Ads · this week</span><strong>' + money(G.week.cost) + '</strong><small>' + G.week.clicks + ' clicks · ' + Math.round(G.week.conv) + ' conversion' + (Math.round(G.week.conv) === 1 ? '' : 's') + ' · ' + money(G.month.cost) + ' this month</small></button>'
				: '<div class="dwdc-adg off"><span class="dwdc-lbl">Google Ads</span><p>Not connected yet. One copy-and-paste in Google Ads and your spend, clicks and conversions show up here.</p><button type="button" class="dwdc-btn sm" data-adsconnect>Connect Google Ads</button></div>';
			var kpart = '<button type="button" class="dwdc-mnow dwdc-adk" data-connmodal><span class="dwdc-lbl">Connects · this week</span><strong>' + money(K.week || 0) + '</strong><small>' + money(K.month || 0) + ' this month · ' + money(K.lastmonth || 0) + ' last month</small></button>';
			var total = (G ? G.month.cost : 0) + (K.month || 0);
			adsRow = '<div class="dwdc-mjobs dwdc-madsrow">' + gpart + kpart + '</div>';
			adsG = G; adsK = K;
			return card('cd-clients cd-ads', chead('bolt', 'Advertising', ''),
				'<div class="dwdc-mtop">' + gpart + kpart + '</div>'
				+ (K.last ? '<p class="dwdc-adnote">Connects from your Upwork file, last purchase ' + fmt(K.last) + (G ? ' · Google Ads updated ' + ago(G.at) : '') + '</p>' : ''),
				'<footer>' + '<a class="dwdc-frow" href="#money" data-connmodal><span>Connects spent this month</span><b>' + money(K.month || 0) + ' <small class="dwdc-frow-sub">last month ' + money(K.lastmonth || 0) + '</small></b>' + ic('right', 12) + '</a>'
				+ '<a class="dwdc-frow" href="#money" data-adsmodal><span>Total ad spend this month</span><b>' + money(total) + '</b>' + ic('right', 12) + '</a>'
				+ '<a class="dwdc-frow" href="#leads"><span>Leads from Google Ads</span><b>' + (LD.month || 0) + ' <small class="dwdc-frow-sub">this month · ' + (LD.lastmonth || 0) + ' last</small></b>' + ic('right', 12) + '</a>'
				+ '</footer>');
		})();
		var plist = psort('active', inOrder('active', active.slice().sort(function (x, y) { return num(y.price) - num(x.price) || (x.name < y.name ? -1 : 1); })));
		var c2 = card('cd-projects cd-plist', chead('brief', 'Projects <span class="dwdc-hcnt">(' + active.length + ')</span>', 'projects/active'),
			'<div class="dwdc-pl-head"><span>Project · Client</span><span>' + phead('active', 'Price') + '</span><span>Owed</span></div>'
			+ '<div class="dwdc-pl-wrap"><div class="dwdc-pl"' + ((S.psort || {}).active ? '' : ' data-sort="active"') + '>' + (plist.length ? plist.map(function (c) {
				var k = clientOf(c), ow = num(c.balance);
				return '<a class="dwdc-pl-row" data-sid="' + c.id + '" href="#client/' + c.id + '"><span><b>' + esc(c.name) + '</b><small>' + esc(k ? k.name : (c.person || '')) + '</small></span><span>' + (num(c.price) ? money(c.price) : '—') + '</span><span class="' + (ow ? 'ow' : 'pd') + '">' + (ow ? money(ow) : paidWord(c)) + '</span></a>';
			}).join('') : '<p class="dwdc-mutp">No active projects right now.</p>') + '</div></div>',
			'<footer class="dwdc-pl-foot dwdc-pl-tot"><div><small>Total owed</small><strong class="deep">' + money(active.reduce(function (a, c) { return a + num(c.balance); }, 0)) + '</strong></div><a class="dwdc-pl-all" href="#projects/active" data-plall>View all ' + active.length + ' ' + ic('right', 12) + '</a></footer>');
		// Money card (option 1b): a grid of tiles. Owed to you is the hero; short labels on a narrow card, full ones when it's wide.
		var c3 = card('cd-money money-card', chead('dollar', 'Money', 'money'),
			(function () {
				var t = DWDC.today, ym = t.slice(0, 7), MY = S.money || {}, yo = MY[t.slice(0, 4)], mi = +t.slice(5, 7) - 1;
				var cur = yo && yo.m ? Math.max(0, +yo.m[mi] || 0) : 0, prevD = new Date(+t.slice(0, 4), mi - 1, 1), py = MY[String(prevD.getFullYear())];
				var prev = py && py.m ? Math.max(0, +py.m[prevD.getMonth()] || 0) : 0;
				var MNf = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
				var ws = weekStart(t), we = new Date(ws); we.setDate(we.getDate() + 6);
				var ls = new Date(ws); ls.setDate(ls.getDate() - 7); var le = new Date(ws); le.setDate(le.getDate() - 1);
				var L = function (long, short) { return '<span class="lg">' + long + '</span><span class="sh">' + short + '</span>'; };
				var tile = function (attrs, label, value, meta, cls) { return '<button type="button" class="tile' + (cls ? ' ' + cls : '') + '" ' + attrs + '><span class="label">' + label + '</span><span class="value">' + value + '</span><span class="meta">' + meta + '</span></button>'; };
				var jobs = function (label, a, b) { var l = winsIn(dIso(a), dIso(b)); return tile('data-wins="' + dIso(a) + '|' + dIso(b) + '|' + label + '"', label, l.length + ' <span class="unit">job' + (l.length === 1 ? '' : 's') + '</span>', shortD(dIso(a)) + '–' + shortD(dIso(b)) + (winVal(l) ? ' · ' + money(winVal(l)) : '')); };
				var pd = pendDeposit(owing);
				var G = adsG, K = adsK || {};
				var gTile = G
					? (function () { var d0 = (G.daily || [])[0] || G.today || { cost: 0, clicks: 0 }, d1 = (G.daily || [])[1] || { cost: 0, clicks: 0 }; return tile('data-adsmodal', 'Google Ads · Today', money(d0.cost), d0.clicks + ' clicks · ' + L('Yesterday', 'Yest.') + ' ' + money(d1.cost) + ' (' + d1.clicks + ' clicks) · ' + money(G.week.cost) + ' this week'); })()
					: tile('data-adsconnect', 'Google Ads', '—', 'Not connected · connect →');
				return '<div class="money-grid">'
					+ tile('data-owed', 'Owed to you', money(owed(owing)), (pd ? money(pd) + ' pending deposit · ' : '') + owing.length + ' project' + (owing.length === 1 ? '' : 's') + ' · see list →', 'tile--hero')
					+ tile('data-month="' + ym + '"', L('Made in ' + MNf[mi], 'Made in ' + MNf[mi].slice(0, 3) + '.'), money(cur), L(MNf[prevD.getMonth()], MNf[prevD.getMonth()].slice(0, 3)) + ': ' + money(prev) + ' · ' + L('see payments →', 'payments →'))
					+ jobs('Jobs this week', ws, we) + jobs('Jobs last week', ls, le)
					+ gTile
					+ tile('data-connmodal', L('Connects · This week', 'Connects · Week'), money(K.week || 0), money(K.month || 0) + ' this month · ' + money(K.lastmonth || 0) + ' last month')
					+ '<a class="tile tile--plain" href="#hosting"><span class="label">Hosting revenue</span><span class="value">' + money(annual) + ' <span class="suffix">/ yr</span></span><span class="meta">see clients →</span></a>'
					+ '<a class="tile tile--plain" href="#money"><span class="label">All-time income</span><span class="value">' + money(allIncome()) + '</span><span class="meta">see history →</span></a>'
					+ '</div>';
			})());
		var tv = active.reduce(function (s, c) { return s + num(c.price); }, 0);
		var ap = card('cd-plain cd-apnavy', '<header class="dwdc-dhead"><h2>Active Projects <span class="dwdc-cnt">' + active.length + '</span></h2><a href="#projects/active">View all</a></header>',
			'<div class="dwdc-mini-t"><div class="g-ap head"><span>Project · Client</span><span>Price</span><span>Due</span><span class="r">Owed</span></div>'
			+ (active.length ? active.filter(match).map(function (c) {
				var late = c.deadline && c.deadline < DWDC.today, ow = c.balance === '' && num(c.price) && !/upwork/i.test([c.pay_method, c.lead_source, c.source].join(' ')) ? Math.max(0, num(c.price) - lifetime(c)) : num(c.balance);
				var gem = c.email || (clientOf(c) || {}).email;
				return '<div class="g-ap row" data-go="client/' + c.id + '"><span><b class="dwdc-pname">' + esc(c.name) + (gem ? ' <button type="button" class="dd-ibtn sm dd-emi" data-emailc="' + c.id + '" title="Email ' + esc(gem) + '">' + lu('mail', 14) + '</button>' : '') + '</b>' + (site(c) ? siteLine(c) : '') + '<small>' + esc([clientName(c), c.job].filter(Boolean).join(' · ')) + '</small></span><span class="b">' + (num(c.price) ? money(c.price) : '—') + '</span><span class="' + (late ? 'deep b' : '') + '">' + (c.deadline ? fmt(c.deadline) : '—') + '</span><span class="r b ' + (ow ? 'deep' : 'sec') + '">' + (ow ? money(ow) : paidWord(c)) + '</span></div>';
			}).join('') : emptyRow('No active projects.')) + '</div>',
			'<footer class="dwdc-totals one"><div><small>Total amount due</small><strong class="deep">' + money(owed(active)) + '</strong></div></footer>');
		var td = openTasks().sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
		var tl = card('cd-plain cd-todo', '<header class="dwdc-dhead"><h2>Work <span class="dwdc-cnt">' + td.length + '</span></h2><a href="#todos">Open ' + ic('right', 14) + '</a></header>',
			'<form class="dwdc-addbar home"><input name="text" placeholder="Add a work to-do…" autocomplete="off" required><input type="date" name="due" title="Due date (optional)"><button class="dwdc-btn">Add</button></form>'
			+ (td.length ? '<div class="dwdc-todos" data-sort="todos">' + todoItems(td).map(function (it) {
				if (!it.tasks) { return todoRow(it.task).replace('<div class="dwdc-todo', '<div data-sid="' + it.id + '" class="dwdc-todo'); }
				var c = contact(it.id), open = S.tgOpen && S.tgOpen[it.id], first = it.tasks[0];
				return '<div class="dwdc-tgrp' + (open ? ' open' : '') + '" data-sid="' + it.id + '"><div class="dwdc-tgrp-h" data-tgrp="' + it.id + '"><span class="dwdc-tgrp-n">' + it.tasks.length + '</span>'
					+ '<span class="dwdc-tt"><b>' + esc(c ? c.name : 'Project') + '</b><small>' + esc(it.tasks.length + ' to-dos · next: ' + first.text) + '</small></span>' + due(first) + '<span class="dwdc-tgrp-c">' + ic('down', 16) + '</span></div>'
					+ (open ? '<div class="dwdc-tgrp-b">' + it.tasks.map(function (t) { return todoRow(t, true); }).join('') + '</div>' : '') + '</div>';
			}).join('') + '</div>' : emptyRow('Nothing on the list. Nice.'))
			+ (doneTasks().length ? '<button class="dwdc-donebtn" data-showdone>' + (S.showDone ? 'Hide' : 'Show') + ' completed <b>' + doneTasks().length + '</b></button>'
				+ (S.showDone ? '<div class="dwdc-todos donelist">' + doneTasks().slice(0, 25).map(function (t) { return todoRow(t); }).join('') + '</div>' : '') : ''));
		var lds = psort('leads', inOrder('leads', S.contacts.filter(function (c) { return c.list === 'leads'; }).sort(function (a, b) { return (a.followup || '9') < (b.followup || '9') ? -1 : 1; })));
		var lb = card('cd-plain cd-leadsb', '<header class="dwdc-dhead"><h2>Leads <span class="dwdc-cnt">' + lds.length + '</span></h2>' + phead('leads', 'Price') + '<a href="#leads">View all</a></header>',
			lds.length ? '<div class="dwdc-hleads"' + ((S.psort || {}).leads ? '' : ' data-sort="leads"') + '>' + lds.map(function (c) {
				var due = c.followup && c.followup <= DWDC.today;
				return '<a class="dwdc-hlead" data-sid="' + c.id + '" href="#client/' + c.id + '"><span class="w"><b>' + esc(c.name) + '</b><small>' + esc([c.person && c.person !== c.name ? c.person : '', c.source || c.lead_source].filter(Boolean).join(' · ')) + '</small></span>'
					+ '<span class="v"><b>' + (num(c.price) ? money(c.price) : '—') + '</b><small class="' + (due ? 'deep' : '') + '">' + (c.followup ? (due ? 'Follow up ' + (c.followup < DWDC.today ? fmt(c.followup) : 'today') : 'Follow up ' + fmt(c.followup)) : 'No follow-up') + '</small></span></a>';
			}).join('') + '</div>' : emptyRow('No open leads.'),
			lds.length ? '<footer class="dwdc-totals one"><div><small>Estimated value</small><strong class="deep">' + money(lds.reduce(function (a, c) { return a + num(c.price); }, 0)) + '</strong></div></footer>' : '');
		// One dashboard: calendar + bank on top, Work and Personal to-dos side by side, Projects + Leads, Business revenue.
		var P = pData(), pt = '';
		if (P) {
			S.pNoEv = true; personalView({ view: 'personal', arg: '' }); S.pNoEv = false; // builds the bank box
			var pOpen = P.todos.filter(function (x) { return !x.done && !x.gevent; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
			var pRow = function (x) { return pTodoRow(x).replace('<button class="dwdc-del"', due(x) + '<button class="dwdc-del"'); };
			pt = card('cd-plain cd-todo cd-ptodo-h', '<header class="dwdc-dhead"><h2>Personal <span class="dwdc-cnt">' + pOpen.length + '</span></h2><a href="#todos">Open ' + ic('right', 14) + '</a></header>',
				'<form class="dwdc-addbar home" data-pform="pdayadd"><input name="text" placeholder="Add a personal to-do…" autocomplete="off" required><input type="date" name="due" title="Due date (optional)"><button class="dwdc-btn">Add</button></form>'
				+ (pOpen.length ? '<div class="dwdc-todos">' + pOpen.map(pRow).join('') + '</div>' : emptyRow('Nothing on your list. Nice.')));
		}
		var bank = P && S.pParts ? S.pParts.bank : '<div class="dwdc-pbal"><small>Bank balance today</small><strong>…</strong></div>';
		var ol = owingList(), mk = DWDC.today.slice(0, 7), MYm = S.money || {}, yy = DWDC.today.slice(0, 4), mo = +DWDC.today.slice(5, 7) - 1;
		var madeNow = MYm[yy] && MYm[yy].m ? Math.max(0, +MYm[yy].m[mo] || 0) : 0;
		var quick = '<div class="dwdc-hq"><a href="#money" data-owed><small>Owed to you</small><b class="o">' + money(owed(ol)) + '</b></a><a href="#money" data-month="' + mk + '"><small>Made in ' + new Date(DWDC.today + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' }) + '</small><b class="g">' + money(madeNow) + '</b></a></div>';
		return meetBar() + reviewBar()
			+ '<div class="dwdc-row3 dwdc-top2 dwdc-hproj">' + c2 + lb + '</div>'
			+ '<div class="dwdc-htop"><div class="dwdc-htop-cal">' + weekAgenda(P) + '</div><div class="dwdc-htop-side">' + bank + quick + '</div></div>'
			+ '<div class="dwdc-row3 dwdc-top2 dwdc-todos2">' + tl + (pt || card('cd-ptodo1', '<header class="dwdc-dhead"><h2>Personal</h2></header>', emptyRow('Loading…'))) + '</div>'
			+ '<div class="dwdc-moneywide">' + c3.replace('Money</', 'Business revenue</') + '</div>';
	}

	/* ---------- All Clients ---------- */
	function clientsView() {
		var f = S.clientFilter || 'all', q = S.q.toLowerCase().trim();
		var rows = S.clients.map(function (k) { return { k: k, t: clientType(k.id), pp: projectsOf(k.id) }; })
			.filter(function (x) { return !q || [x.k.name, x.k.email, x.k.company, x.pp.map(function (c) { return c.name + ' ' + c.website; }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1; });
		var cnt = function (t) { return rows.filter(function (x) { return t === 'all' || x.t === t; }).length; };
		var chip = function (k, l, t) { return '<button class="dwdc-fchip' + (f === k ? ' on' : '') + '" data-cfilter="' + k + '">' + l + ' <b>' + cnt(t) + '</b></button>'; };
		var list = rows.filter(function (x) { return f === 'all' || x.t === { projects: 'Project', hosting: 'Hosting', past: 'Past client', leads: 'Lead' }[f]; })
			.sort(function (a, b) { var o = ['Project', 'Hosting', 'Lead', 'Past client']; return o.indexOf(a.t) - o.indexOf(b.t) || a.k.name.localeCompare(b.k.name); });
		var cap = S.more.clients || q ? list.length : 50;
		return '<div class="dwdc-chips">' + chip('all', 'All', 'all') + chip('projects', 'Projects', 'Project') + chip('hosting', 'Hosting', 'Hosting') + chip('past', 'Past', 'Past client') + '</div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-clients head"><span>Client</span><span>Business</span><span>Email</span><span>Type</span><span>Projects</span><span>Hosting</span><span>Last activity</span></div>'
			+ (list.length ? list.slice(0, cap).map(function (x) {
				var k = x.k, biz = k.company || (x.pp[0] ? x.pp[0].name : ''), host = x.pp.some(function (c) { return num(c.hosting) > 0; });
				// Only open projects have real recent activity; imported records were all touched on import day.
				var last = x.pp.filter(isOpen).reduce(function (m, c) { return c.updated > m ? c.updated : m; }, '');
				return '<div class="dwdc-grid g-clients row" data-go="cl/' + k.id + '"><span><b>' + esc(k.name) + '</b></span><span class="ell sec">' + esc(biz === k.name ? '—' : biz || '—') + '</span><span class="ell sec">' + esc(k.email || 'No email on file') + '</span>'
					+ '<span>' + pill(x.t, CTYPE_TONE[x.t]) + '</span><span class="b">' + x.pp.length + '</span><span class="sec">' + (host ? 'Yes' : 'No') + '</span><span class="mut">' + ago(last) + '</span></div>';
			}).join('') : emptyRow('No clients match.')) + moreFoot('clients', cap, list.length) + '</div>';
	}

	/* ---------- All Projects ---------- */
	function projectsView() {
		var f = route().arg || 'active';
		if (f === 'active' || f === 'all' || !f) { return ddActive(); }
		if (['active', 'limbo', 'hold', 'complete', 'paused'].indexOf(f) < 0) { f = 'active'; }
		var all = S.contacts.filter(isProject).filter(match);
		var chip = function (k, l) { var n = all.filter(function (c) { return k === 'all' || c.list === k; }).length; return '<a class="dwdc-fchip' + (f === k ? ' on' : '') + '" href="#projects/' + k + '">' + (k === 'all' ? '' : '<i class="dwdc-sdot t-' + TONE[k] + '"></i>') + l + ' <b>' + n + '</b></a>'; };
		var order = ['active', 'hold', 'limbo', 'complete'];
		var yr = S.year || '', years = {};
		if (f === 'complete') { all.filter(function (c) { return c.list === 'complete'; }).forEach(function (c) { var y = (doneDate(c) || '').slice(0, 4); years[y || 'none'] = (years[y || 'none'] || 0) + 1; }); }
		var rows = all.filter(function (c) { return f === 'all' || c.list === f || (f === 'paused' && (c.list === 'hold' || c.list === 'limbo')); }).filter(function (c) { if (f !== 'complete' || !yr) { return true; } var y = (doneDate(c) || '').slice(0, 4); return yr === 'none' ? !y : y === yr; }).sort(function (a, b) { return order.indexOf(a.list) - order.indexOf(b.list) || (a.list === 'complete' ? byDone(a, b) : (a.deadline || '9') < (b.deadline || '9') ? -1 : 1); });
		rows = lsorted(f, rows);
		if (f === 'active') { rows = withDiv('active', rows); }
		var cap = S.more['p' + f] || S.q || sortMine(f) ? rows.length : 50;
		var empties = { paused: 'Nothing paused. Projects on hold or in limbo (waiting on the client) show here.', active: 'No active projects right now.', limbo: 'Nothing in limbo. Clients you haven’t heard back from in a while go here.', hold: 'No projects on hold. Paused or waiting projects go here.', complete: 'No completed projects yet.', all: 'No projects match.' };
		var ylist = Object.keys(years).filter(function (y) { return y !== 'none'; }).sort().reverse();
		var yearBar = f === 'complete' ? '<div class="dwdc-years"><span>Finished in</span><select class="dwdc-yearsel" data-year>'
			+ '<option value="">All years (' + all.filter(function (c) { return c.list === 'complete'; }).length + ')</option>'
			+ ylist.map(function (y) { return '<option value="' + y + '"' + (yr === y ? ' selected' : '') + '>' + y + ' (' + years[y] + ')</option>'; }).join('')
			+ (years.none ? '<option value="none"' + (yr === 'none' ? ' selected' : '') + '>No date yet (' + years.none + ')</option>' : '') + '</select></div>' : '';
		return '<div class="dwdc-chips dd-listbar">' + yearBar + '<span class="dd-sp"></span>' + sortSel(f) + '</div>'
			+ '<div class="dwdc-card dwdc-tbl">' + (rows.length ? '<div class="dwdc-grid g-projects head' + (f === 'complete' ? '' : ' nodue') + '"><span>Project</span><span>Client</span><span>' + (f === 'complete' ? 'Total' : phead('active', 'Price')) + '</span><span>Owed</span><span>' + (f === 'complete' ? 'Finished' : 'Due') + '</span><span>Status</span><span>Next step</span></div>'
				+ '<div class="dd-rows"' + sortAttr(f) + '>' + rows.slice(0, cap).map(function (c) {
					if (c.div) { return divRow('grid'); }
					var k = clientOf(c), ow = num(c.balance), done = c.list === 'complete', dd = done ? doneDate(c) : c.deadline, late = !done && c.deadline && c.deadline < DWDC.today, amt = done ? lifetime(c) : num(c.price);
					return '<div class="dwdc-grid g-projects row' + (done ? '' : ' nodue') + '" data-go="client/' + c.id + '" data-sid="' + c.id + '"><span class="dwdc-pn">' + flagDot(c) + '<span><b class="dwdc-pname">' + esc(c.name) + '</b><span class="dwdc-subl">' + siteLine(c) + (c.markup ? '<a class="dwdc-mkpill" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">PinDrop</a>' : '') + '</span></span></span>'
						+ '<span class="dwdc-nm"><span>' + (k ? '<a class="dwdc-clink" href="#cl/' + k.id + '">' + esc(k.name) + '</a>' : '<b>' + esc(c.person || '—') + '</b>') + '<small>' + esc((k && k.email) || c.email || 'No email on file') + '</small></span></span>'
						+ '<span class="b">' + (amt ? money(amt) : '—') + '</span><span class="b ' + (ow ? 'deep' : 'sec') + '">' + (ow ? money(ow) : 'Paid') + '</span>'
						+ '<span class="' + (late ? 'deep b' : 'b') + '">' + (dd ? fmt(dd, done) : '—') + '</span><span>' + statusSelect(c) + '</span><span class="sec ell">' + esc(c.next || '—') + '</span></div>';
				}).join('') + '</div>' : emptyRow(S.q ? 'No matches.' : empties[f])) + moreFoot('p' + f, cap, rows.length) + '</div>';
	}

	/* ---------- Leads (website forms other than onboarding, plus leads added by hand) ---------- */
	// Records brought in from ClickUp, Upwork, Stripe or PayPal: their created/updated dates are just the import day.
	function imported(c) { return /ClickUp import|^Upwork$|^Stripe$|^PayPal$/.test(c.source || ''); }
	function isOnboard(c) { return !!(c.onboarded || c.stage === 'onboarding'); }
	// Same order as the Leads box on Home (follow-up date, then your drag order).
	function leadList() { return inOrder('leads', S.contacts.filter(function (c) { return c.list === 'leads' && !c.onboarded; }).sort(function (a, b) { return (a.followup || '9') < (b.followup || '9') ? -1 : 1; })); }
	// Only people who actually sent in the onboarding form (not just projects at the onboarding stage).
	function onboardList() { return S.contacts.filter(function (c) { return !!c.onboarded && c.list !== 'archive'; }).sort(function (a, b) { return received(a) < received(b) ? 1 : -1; }); }
	var LSTAGES = [['new', 'New'], ['contacted', 'Contacted'], ['active', 'Won → Active'], ['lost', 'Lost']];
	function leadsList() {
		var rows = lsorted('leads', leadList().filter(match));
		return '<div class="dwdc-ltop"><p>People you’re talking to who haven’t hired you yet. When one signs up, click <b>Start project</b> and they become a client with an active project.</p>' + sortSel('leads') + '<button type="button" class="dwdc-btn" data-act="lead">' + ic('plus', 15) + 'Add lead</button></div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-leads2 head"><span>' + phead('leads', 'Name', 'name') + '</span><span>' + phead('leads', 'Contact', 'contact') + '</span><span>' + phead('leads', 'Source', 'source') + '</span><span>' + phead('leads', 'Price') + '</span><span>' + phead('leads', 'Stage', 'stage') + '</span><span>' + phead('leads', 'Received', 'received') + '</span><span>' + phead('leads', 'Follow up', 'followup') + '</span><span></span></div>'
			+ (rows.length ? '<div class="dd-rows"' + sortAttr('leads') + '>' + rows.map(function (c) {
				var st = c.stage && c.stage !== 'onboarding' ? c.stage : 'new', fu = c.followup;
				return '<div class="dwdc-grid g-leads2 row" data-go="client/' + c.id + '" data-sid="' + c.id + '"><span><b>' + esc(clientName(c) || c.name) + '</b>' + (c.company || (clientName(c) && clientName(c) !== c.name) ? '<small>' + esc(c.company || c.name) + '</small>' : '') + '</span>'
					+ '<span class="dwdc-nm"><span><b class="nm2">' + esc(c.email || '—') + '</b><small>' + esc(c.phone || '') + '</small></span></span>'
					+ '<span class="sec ell">' + esc(c.last_entry || String(c.source || 'Added by hand').replace(/^Website form: /, '')) + '</span>'
					+ '<span><input class="dwdc-lprice" type="text" inputmode="decimal" data-lprice="' + c.id + '" value="' + (num(c.price) ? money(c.price) : '') + '" placeholder="Add $" title="Estimated price"></span>'
					+ '<span><select class="dwdc-stage t-' + ({ new: 'blue', contacted: 'deep', active: 'navy', lost: 'steel' }[st] || 'blue') + '" data-stage-of="' + c.id + '">' + LSTAGES.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === st ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></span>'
					+ '<span class="mut">' + ago(received(c)) + '</span>'
					+ '<span>' + (fu && fu >= DWDC.today ? '<span class="dwdc-fu">' + ic('clock', 13) + fmt(fu) + '</span>' : '<button class="dwdc-btn3" data-followup="' + c.id + '">' + ic('clock', 13) + ' Follow up</button>') + '</span>'
					+ '<span class="r dwdc-lacts"><button class="dwdc-btn3 dwdc-lstart" data-lstart="' + c.id + '">Start project</button><button class="dwdc-del show" data-arch="' + c.id + '" title="Archive">' + ic('archive', 15) + '</button><button class="dwdc-del show red" data-purge="' + c.id + '" title="Delete lead for good">' + ic('x', 15) + '</button></span></div>';
			}).join('') + '</div>' : emptyRow('No leads yet. Click “Add lead” to add someone you’re talking to.')) + '</div>';
	}
	/* ---------- Onboarding (everyone who sent the onboarding form) ---------- */
	function onboardView() {
		var rows = lsorted('onboarding', onboardList().filter(match));
		return '<div class="dwdc-chips dd-listbar"><span class="dd-sp"></span>' + sortSel('onboarding') + '</div><div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-onb head"><span>Client</span><span>Project</span><span>Email</span><span>Status</span><span>Received</span><span></span></div>'
			+ (rows.length ? '<div class="dd-rows"' + sortAttr('onboarding') + '>' + rows.map(function (c) {
				return '<div class="dwdc-grid g-onb row" data-go="client/' + c.id + '" data-sid="' + c.id + '"><span><b>' + esc(clientName(c) || c.person || c.name) + '</b>' + (c.phone ? '<small>' + esc(c.phone) + '</small>' : '') + '</span>'
					+ '<span><b class="dwdc-pname">' + esc(c.name) + '</b>' + (site(c) ? siteLine(c) : '') + '</span><span class="sec ell">' + esc(c.email || '—') + '</span>'
					+ '<span>' + (c.list === 'leads' ? pill('Onboarding', 'deep') : statusPill(c)) + '</span><span class="mut">' + ago(received(c)) + '</span>'
					+ '<span class="r"><a class="dwdc-btn3" href="#client/' + c.id + '">View answers</a></span></div>';
			}).join('') + '</div>' : emptyRow('No onboarding forms yet. Use + Project → Add new client to send one.')) + '</div>';
	}

	/* ---------- Form Entries ---------- */
	function formsView() {
		var rows = formRows().filter(match), tone = { New: 'blue', Lead: 'deep', Linked: 'navy', Archived: 'steel' };
		return '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-forms head"><span>Name</span><span>Email</span><span>Form</span><span>Status</span><span>Received</span><span></span></div>'
			+ (rows.length ? rows.map(function (c) {
				var st = formStatus(c);
				return '<div class="dwdc-grid g-forms row" data-go="client/' + c.id + '"><span><b>' + esc(clientName(c) || c.name) + '</b>' + (clientName(c) && clientName(c) !== c.name ? '<small>' + esc(c.name) + '</small>' : '') + '</span><span class="sec ell">' + esc(c.email || '—') + '</span><span class="sec">' + esc(c.last_entry) + '</span>'
					+ '<span>' + pill(st, tone[st]) + '</span><span class="mut">' + ago(c.last_entry_date) + '</span><span class="r dwdc-acts2">'
					+ (st === 'New' ? '<button class="dwdc-btn3" data-mklead="' + c.id + '">Make lead</button><button class="dwdc-btn3 mut" data-arch="' + c.id + '">Archive</button>' : st === 'Archived' ? '<button class="dwdc-btn3" data-restore="' + c.id + '">Restore</button>' : '<a class="dwdc-btn3" href="#client/' + c.id + '">View</a>') + '</span></div>';
			}).join('') : emptyRow('No form entries yet.')) + '</div>';
	}

	/* ---------- dashboard ---------- */
	function dashboard() {
		var active = by('active'), hold = by('hold'), limbo = by('limbo'), done = by('complete'), host = hosting();
		var billed = S.contacts.reduce(function (s, c) { return s + lifetime(c); }, 0);
		var annual = host.reduce(function (s, c) { return s + num(c.hosting); }, 0);
		var next = host.filter(function (c) { return c.renewal && c.renewal >= DWDC.today; }).sort(function (a, b) { return a.renewal < b.renewal ? -1 : 1; })[0];
		var jobs = active.filter(match), nLeads = openLeads().length;
		var todayT = openTasks().filter(function (t) { return t.due === DWDC.today; });
		var overdue = openTasks().filter(function (t) { return t.due && t.due < DWDC.today; }).length;
		var entries = S.contacts.filter(function (c) { return c.entry_count && c.list !== 'archive'; }).sort(function (a, b) { return a.last_entry_date < b.last_entry_date ? 1 : -1; }).slice(0, 6);
		var stop = function (id) { return ' data-scroll="sec-' + id + '"'; };
		return '<div class="dwdc-card pad dwdc-tilebox"><div class="dwdc-tiles">'
			+ tile('green', 'Active jobs', active.length, money(owed(working())) + ' owed on open jobs', '', stop('active'))
			+ tile('blue', 'Completed', done.length, money(billed) + ' billed all-time', '', stop('complete'))
			+ tile('teal', 'Hosting clients', host.length, money(annual) + '/yr' + (next ? ' · next renewal ' + fmt(next.renewal) : ''), 'hosting')
			+ '</div></div>'
			+ jobTable('active', 'Active jobs', 'Nothing in progress right now.', '<div class="dwdc-sechr">' + (nLeads ? '<a class="dwdc-lnk" href="#leads">' + nLeads + ' new lead' + (nLeads === 1 ? '' : 's') + ' / onboarding ' + ic('right', 14) + '</a>' : '') + '<button class="dwdc-btn sm" data-act="job">' + ic('plus', 14) + 'Add job</button></div>')
			+ jobTable('hold', 'On hold', 'No jobs on hold. Paused jobs go here.')
			+ jobTable('limbo', 'In limbo', 'No jobs in limbo. Clients you haven’t heard back from go here.')
			+ jobTable('complete', 'Completed', 'No completed jobs yet.', '<a class="dwdc-lnk" href="#completed">All completed jobs ' + ic('right', 14) + '</a>', 10)
			+ '<div class="dwdc-two">'
			+ '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Due today</h2><a class="dwdc-lnk" href="#todos">All to-dos ' + ic('right', 14) + '</a></div>'
			+ (todayT.length ? '<div class="dwdc-todos">' + todayT.map(function (t) { return todoRow(t); }).join('') + '</div>'
				: '<div class="dwdc-allclear"><span>' + ic('check', 18) + '</span><div><strong>Nothing due today.</strong><small>' + (overdue ? overdue + ' overdue item' + (overdue === 1 ? '' : 's') + ' still open' : 'Nothing overdue either. Nice.') + '</small></div></div>')
			+ '</section>'
			+ '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Latest form entries</h2><a class="dwdc-lnk" href="#leads">Leads ' + ic('right', 14) + '</a></div>'
			+ (entries.length ? '<div class="dwdc-entries">' + entries.map(function (c) {
				var lead = c.list === 'leads';
				return '<a class="dwdc-entry" href="#client/' + c.id + '">' + avatar(c, 36, lead ? 'orange' : TONE[c.list]) + '<span class="dwdc-who"><strong>' + esc(c.name) + '</strong><small>' + esc(c.last_entry) + '</small></span>'
					+ pill(lead ? 'Leads' : c.list === 'active' ? 'Active jobs' : (LABEL[c.list] || ''), lead ? 'orange' : (TONE[c.list] || 'gray')) + '<time>' + ago(c.last_entry_date) + '</time></a>';
			}).join('') + '</div>' : emptyRow('Website form entries show up here.'))
			+ '</section></div>';
	}
	function jobCard(c) {
		var p = paidPct(c), late = c.deadline && c.deadline < DWDC.today, ow = num(c.balance);
		var todos = S.tasks.filter(function (t) { return t.contact === c.id && !t.done; });
		return '<article class="dwdc-job" data-go="client/' + c.id + '">'
			+ '<header><div><h3>' + esc(c.name) + '</h3><small>' + esc(c.person || 'No contact on file') + '</small></div>' + statusSelect(c) + '</header>'
			+ (c.job ? '<p class="dwdc-proj">' + esc(c.job) + '</p>' : '')
			+ '<div class="dwdc-strip"><span><small>Price</small><b>' + (num(c.price) ? money(c.price) : '—') + '</b></span>'
			+ '<span><small>Owed</small><b class="' + (ow ? 'orange' : 'green') + '">' + (ow ? money(ow) : paidWord(c)) + '</b></span>'
			+ '<span><small>Due</small><b class="' + (late ? 'red' : '') + '">' + (c.deadline ? fmt(c.deadline) : '—') + '</b></span></div>'
			+ '<div class="dwdc-paid"><div><span>Paid</span><b class="' + (p >= 100 ? 'green' : 'orange') + '">' + p + '%</b></div><i><u class="' + (p >= 100 ? 'full' : '') + '" style="width:' + p + '%"></u></i></div>'
			+ '<p class="dwdc-next"><b>Next</b> ' + esc(c.next || 'No next step set') + '</p>'
			+ (c.markup ? '<div class="dwdc-mk"><a class="dwdc-mklink" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">' + ic('wp', 14) + 'Open PinDrop</a><button class="dwdc-lnk sm2" data-markup="' + c.id + '">Change</button></div>'
				: '<div class="dwdc-mk"><button class="dwdc-lnk sm2" data-markup="' + c.id + '">' + ic('plus', 13) + 'Add PinDrop link</button></div>')
			+ (todos.length ? '<div class="dwdc-todos mini">' + todos.slice(0, 4).map(function (t) { return todoRow(t, true); }).join('') + (todos.length > 4 ? '<a class="dwdc-lnk sm" href="#client/' + c.id + '">+' + (todos.length - 4) + ' more</a>' : '') + '</div>' : '')
			+ '<footer>' + (S.cardTodo === c.id
				? '<form class="dwdc-cardtodo" data-contact="' + c.id + '"><input name="text" placeholder="What needs doing? Press Enter" autocomplete="off"></form>'
				: '<button class="dwdc-ghost" data-cardtodo="' + c.id + '">' + ic('plus', 14) + 'Add a to-do</button>') + '</footer></article>';
	}

	/* ---------- leads & onboarding ---------- */
	var STAGES = [['new', 'New'], ['contacted', 'Contacted'], ['onboarding', 'Onboarding'], ['active', 'Won → Active'], ['lost', 'Lost']];
	var STAGE_TONE = { new: 'blue', contacted: 'blue', onboarding: 'deep', active: 'navy', lost: 'steel' };
	function leadsView() {
		var rows = leadRows().filter(match), f = S.leadFilter;
		var count = function (k) { return rows.filter(function (c) { return k === 'all' || stageOf(c) === k; }).length; };
		var chip = function (k, l) { return '<button class="dwdc-fchip' + (f === k ? ' on' : '') + '" data-filter="' + k + '">' + l + ' <b>' + count(k) + '</b></button>'; };
		var shown = rows.filter(function (c) { return f === 'all' || stageOf(c) === f; });
		return '<div class="dwdc-chips">' + chip('all', 'All') + chip('new', 'New') + chip('contacted', 'Contacted') + chip('onboarding', 'Onboarding') + chip('lost', 'Lost') + '</div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-leads head"><span>Name</span><span>Email</span><span>Company</span><span>Source</span><span>Stage</span><span class="r">Received</span><span></span></div>'
			+ (shown.length ? shown.map(function (c) {
				var st = stageOf(c), lead = c.list === 'leads';
				return '<div class="dwdc-grid g-leads row" data-go="client/' + c.id + '"><span class="dwdc-nm">' + avatar(c, 34, lead ? 'orange' : 'blue') + '<b>' + esc(c.name) + '</b></span>'
					+ '<span class="sec">' + esc(c.email || '—') + '</span><span class="ell">' + esc(c.company || (c.person && c.person !== c.name ? c.person : '') || '—') + '</span><span class="ell">' + esc(sourceOf(c)) + '</span>'
					+ '<span><select class="dwdc-stage t-' + STAGE_TONE[st] + '" data-stage-of="' + c.id + '">' + STAGES.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === st ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></span>'
					+ '<span class="r mut">' + ago(received(c)) + '</span>'
					+ '<span class="r">' + (lead ? '<button class="dwdc-del show" data-quickdel="' + c.id + '" title="Delete lead">' + ic('x', 15) + '</button>' : '') + '</span></div>';
			}).join('') : emptyRow('No leads match.')) + '</div>';
	}
	function sourceOf(c) {
		if (c.last_entry) { return c.last_entry; }
		return String(c.source || 'Manual').replace(/^Website form: /, '');
	}

	/* ---------- active jobs ---------- */
	// One status section on the dashboard: Job | Client | Price | Owed | Due | Status | Next step.
	function jobTable(list, title, empty, right, cap) {
		var rows = by(list).filter(match), done = list === 'complete';
		if (done) { rows.sort(byDone); }
		var key = 'dash-' + list, limit = cap && !S.more[key] && !S.q ? cap : rows.length;
		return '<section id="sec-' + list + '">' + secHead(title, rows.length, right || '')
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-jobs head tint-' + (TONE[list] || 'blue') + '"><span>Job</span><span>Client</span><span>' + (done ? 'Billed' : 'Price') + '</span><span>Owed</span><span>' + (done ? 'Completed' : 'Due') + '</span><span>Status</span><span>Next step</span></div>'
			+ (rows.length ? rows.slice(0, limit).map(function (c) {
				var ow = num(c.balance), late = !done && c.deadline && c.deadline < DWDC.today, amt = done ? lifetime(c) : num(c.price);
				return '<div class="dwdc-grid g-jobs row" data-go="client/' + c.id + '"><span class="dwdc-nm"><span><b>' + esc(c.name) + (c.markup ? ' <a class="dwdc-mkpill" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">PinDrop</a>' : '') + '</b>' + (c.job ? '<small>' + esc(c.job) + '</small>' : '') + '</span></span>'
					+ clientCell(c)
					+ '<span class="b">' + (amt ? money(amt) : '—') + '</span><span class="b ' + (ow ? 'orange' : 'green') + '">' + (ow ? money(ow) : (amt ? 'Paid' : '—')) + '</span>'
					+ '<span class="' + (late ? 'red b' : '') + '">' + (done ? (doneDate(c) ? fmt(doneDate(c), true) : '—') : (c.deadline ? fmt(c.deadline) : '—')) + '</span><span>' + statusSelect(c) + '</span><span class="sec ell">' + esc(c.next || '—') + '</span></div>';
			}).join('') : emptyRow(S.q ? 'No matches.' : empty)) + (cap ? moreFoot(key, limit, rows.length) : '') + '</div></section>';
	}

	/* ---------- to-dos ---------- */
	function todosView() {
		var open = openTasks(), done = S.tasks.filter(function (t) { return t.done; });
		var groups = todoBuckets(open).concat([['Done', 'green', done.map(function (t) { return { task: t }; })]]);
		var clients = S.contacts.filter(function (c) { return c.list !== 'archive'; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
		// Same add bar as the Personal list (to-do, date, Add). Pick a project afterwards in the to-do's edit window.
		return '<div class="dwdc-narrow"><form class="dwdc-addbar">' + ic('plus', 18) + '<input name="text" placeholder="Add a to-do… e.g. Call Shane next Thursday at 4" autocomplete="off" required>'
			+ '<input type="date" name="due" title="Due date"><button class="dwdc-btn">Add</button></form>'
			+ groups.filter(function (g) { return g[2].length; }).map(function (g) {
				return '<section class="dwdc-group"><h3><i class="t-' + g[1] + '"></i>' + g[0] + ' <b>' + g[2].length + '</b></h3><div class="dwdc-card dwdc-todos p6">' + g[2].map(todoGroupRow).join('') + '</div></section>';
			}).join('')
			+ (S.tasks.length ? '' : '<div class="dwdc-card">' + emptyRow('No to-dos yet. Add one above, or from any client’s page.') + '</div>') + '</div>';
	}
	function byDue(a, b) { return a.due < b.due ? -1 : 1; }
	// Project to-dos collapse into one row per project (click to open the list); single to-dos stay as they are.
	function todoBuckets(open) {
		var T = DWDC.today, by = {}, items = [];
		open.forEach(function (t) { if (t.contact) { (by[t.contact] = by[t.contact] || []).push(t); } });
		open.forEach(function (t) {
			var g = t.contact && by[t.contact].length > 1 ? by[t.contact] : null;
			if (!g) { items.push({ due: t.due, task: t }); return; }
			if (g.placed) { return; }
			g.placed = true;
			var ts = g.slice().sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
			items.push({ due: ts[0].due, id: t.contact, tasks: ts });
		});
		var pick = function (f) { return items.filter(function (x) { return f(x.due); }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }); };
		return [['Overdue', 'red', pick(function (d) { return d && d < T; })], ['Today', 'blue', pick(function (d) { return d === T; })], ['Upcoming', 'navy', pick(function (d) { return d > T; })], ['No date', 'mut', pick(function (d) { return !d; })]];
	}
	function todoGroupRow(it) {
		if (!it.tasks) { return todoRow(it.task); }
		var c = contact(it.id), open = S.tgOpen && S.tgOpen[it.id], first = it.tasks[0], late = it.tasks.filter(function (t) { return t.due && t.due < DWDC.today; }).length;
		return '<div class="dwdc-tgrp' + (open ? ' open' : '') + '"><div class="dwdc-tgrp-h" data-tgrp="' + it.id + '" role="button" tabindex="0" aria-expanded="' + !!open + '"><span class="dwdc-tgrp-n">' + it.tasks.length + '</span>'
			+ '<span class="dwdc-tt"><b>' + esc(c ? c.name : 'Project') + '</b><small>' + esc(it.tasks.length + ' to-dos' + (late ? ' · ' + late + ' overdue' : '') + ' · next: ' + first.text) + '</small></span>' + due(first) + '<span class="dwdc-tgrp-c">' + ic('down', 16) + '</span></div>'
			+ (open ? '<div class="dwdc-tgrp-b">' + it.tasks.map(function (t) { return todoRow(t, true); }).join('') + (c ? '<a class="dwdc-tgrp-go" href="#client/' + c.id + '">Open project ' + ic('right', 12) + '</a>' : '') + '</div>' : '') + '</div>';
	}
	// Personal to-dos, laid out exactly like the Work list (same add bar, same groups, same rows).
	function personalTodosView() {
		var D = pData(); if (!D) { return emptyRow('Loading…'); }
		var mine = D.todos.filter(function (t) { return !t.gevent; }), open = mine.filter(function (t) { return !t.done; }), done = mine.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.done_at || '') < (a.done_at || '') ? -1 : 1; }).slice(0, 25);
		var groups = [
			['Overdue', 'red', open.filter(function (t) { return t.due && t.due < DWDC.today; }).sort(byDue)],
			['Today', 'blue', open.filter(function (t) { return t.due === DWDC.today; })],
			['Upcoming', 'navy', open.filter(function (t) { return t.due > DWDC.today; }).sort(byDue)],
			['No date', 'mut', open.filter(function (t) { return !t.due; })],
			['Done', 'green', done]
		];
		var row = function (t) { return pTodoRow(t).replace('<button class="dwdc-del"', due(t) + '<button class="dwdc-del"'); };
		return '<div class="dwdc-narrow"><form class="dwdc-addbar dwdc-paddbar" data-pform="pdayadd">' + ic('plus', 18) + '<input name="text" placeholder="Add a to-do… e.g. Call Shane next Thursday at 4" autocomplete="off" required>'
			+ '<input type="date" name="due" title="Due date"><button class="dwdc-btn">Add</button></form>'
			+ groups.filter(function (g) { return g[2].length; }).map(function (g) {
				return '<section class="dwdc-group"><h3><i class="t-' + g[1] + '"></i>' + g[0] + ' <b>' + g[2].length + '</b></h3><div class="dwdc-card dwdc-todos p6">' + g[2].map(row).join('') + '</div></section>';
			}).join('')
			+ (mine.length ? '' : '<div class="dwdc-card">' + emptyRow('No personal to-dos yet. Add one above.') + '</div>') + '</div>';
	}

	/* ---------- hosting ---------- */
	function subActive(c) { return !!(c.sub && c.sub.status === 'active'); }
	function hostingView() {
		var rows = hosting().sort(function (a, b) { return (a.renewal || '9') < (b.renewal || '9') ? -1 : 1; });
		var annual = rows.reduce(function (s, c) { return s + num(c.hosting); }, 0);
		var next = rows.filter(function (c) { return c.renewal && c.renewal >= DWDC.today; })[0];
		var soon = rows.filter(function (c) { return c.renewal && daysTo(c.renewal) >= 0 && daysTo(c.renewal) <= 30; }).length;
		var auto = rows.filter(subActive).length;
		var list = lsorted('hosting', rows.filter(match)), cap = S.more.hosting || S.q || sortMine('hosting') ? list.length : 15;
		return '<div class="dwdc-minis">' + mini('teal', 'Hosting clients', rows.length) + mini('navy', 'Annual recurring', money(annual)) + mini('green', 'On auto-renew', auto + ' of ' + rows.length) + mini('orange', 'Renewing in 30 days', soon) + '</div>'
			+ '<div class="dwdc-chips dd-listbar"><span class="dd-sp"></span>' + sortSel('hosting') + '</div><div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-host head"><span>Website</span><span>Client</span><span>Subscription</span><span>Per year</span><span>Renews</span><span>Status</span></div>'
			+ (list.length ? '<div class="dd-rows"' + sortAttr('hosting') + '>' + list.slice(0, cap).map(function (c) {
				var on = subActive(c), n = c.renewal ? daysTo(c.renewal) : null;
				var st = on ? ['Auto-renew', 'green'] : n === null ? ['No date', 'gray'] : n < 0 ? ['Past due', 'red'] : n <= 30 ? ['Renewing soon', 'orange'] : ['Not on auto-pay', 'amber'];
				var when = on && c.sub.next ? c.sub.next : c.renewal;
				return '<div class="dwdc-grid g-host row" data-go="host/' + c.id + '" data-sid="' + c.id + '"><span class="dwdc-nm"><span><b>' + esc(c.name) + '</b><small>' + esc(site(c) || '') + '</small></span></span>'
					+ clientCell(c)
					+ '<span>' + (on ? '<b class="green">Active</b>' + (c.sub.method ? '<small class="dwdc-sm">&nbsp;· ' + esc(c.sub.method) + '</small>' : '') : (c.sub ? '<span class="mut">' + esc(c.sub.status) + '</span>' : '<span class="mut">None</span>')) + '</span>'
					+ '<span class="b">' + money(on && num(c.sub.amount) ? c.sub.amount : c.hosting) + '</span>'
					+ '<span class="b ' + (on ? '' : n === null ? 'mut' : n < 0 ? 'red' : n <= 30 ? 'orange' : '') + '">' + (when ? fmt(when, true) : '—') + '</span><span class="dd-hostst">' + pill(st[0], st[1]) + '<button type="button" class="dd-ibtn sm dd-hostdel" data-hostdel="' + c.id + '" aria-label="Delete hosting account" title="Delete this hosting account (the client and project stay)">' + lu('trash', 14) + '</button></span></div>';
			}).join('') + '</div>' : emptyRow('No hosting clients match.')) + moreFoot('hosting', cap, list.length) + '</div>';
	}

	/* ---------- completed ---------- */
	function completedView() {
		var rows = by('complete').sort(byDone);
		var billed = rows.reduce(function (s, c) { return s + lifetime(c); }, 0), priced = rows.filter(function (c) { return lifetime(c) > 0; }).length;
		var list = rows.filter(match), cap = S.more.completed || S.q ? list.length : 25;
		return '<div class="dwdc-minis">' + mini('green', 'Completed jobs', rows.length) + mini('navy', 'Billed all-time', money(billed)) + mini('navy', 'Average job', priced ? money(billed / priced) : '—') + mini('teal', 'Now hosting', hosting().length) + '</div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-done head"><span>Client</span><span>Project</span><span>Billed</span><span>Completed</span><span>Hosting</span></div>'
			+ (list.length ? list.slice(0, cap).map(function (c) {
				var proj = c.job || ((c.jobs || []).length ? c.jobs[c.jobs.length - 1].title : '') || (c.source === 'Stripe' ? 'Stripe client' : c.source === 'PayPal' ? 'PayPal client' : num(c.billed) || c.source === 'Upwork' ? 'Upwork client' : '');
				return '<div class="dwdc-grid g-done row" data-go="client/' + c.id + '"><span class="dwdc-nm">' + avatar(c, 34, 'green') + '<span><b>' + esc(c.name) + '</b><small>' + esc(c.person || c.email || site(c) || 'No contact on file') + '</small></span></span>'
					+ '<span class="sec ell">' + esc(proj || '—') + ((c.jobs || []).length > 1 ? ' <small class="mut">+' + (c.jobs.length - 1) + ' more</small>' : '') + '</span>'
					+ '<span class="b">' + (lifetime(c) ? money(lifetime(c)) : '—') + '</span><span class="mut">' + (doneDate(c) ? fmt(doneDate(c), true) : '—') + '</span>'
					+ '<span>' + (num(c.hosting) > 0 ? pill('Hosting', 'teal') : pill('No', 'gray')) + '</span></div>';
			}).join('') : emptyRow('No completed jobs match.')) + moreFoot('completed', cap, list.length) + '</div>';
	}

	/* ---------- archive & search ---------- */
	function archiveView() {
		var list = by('archive').filter(match);
		return '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-arch head"><span>Name</span><span>Type</span><span>Reason</span><span>Archived</span><span></span></div>'
			+ (list.length ? list.map(function (c) {
				var type = c.entry_count && !c.price ? 'Form entry' : c.price || c.job ? 'Project' : 'Lead';
				return '<div class="dwdc-grid g-arch row" data-go="client/' + c.id + '"><span><b>' + esc(c.name) + '</b><small>' + esc(c.email || '') + '</small></span><span>' + pill(type, type === 'Project' ? 'navy' : type === 'Lead' ? 'deep' : 'blue') + '</span>'
					+ '<span class="sec">Removed from lists</span><span class="mut">' + fmt(c.updated, true) + '</span>'
					+ '<span class="r dwdc-acts2"><button class="dwdc-lnk" data-restore="' + c.id + '">Restore</button><button class="dwdc-del show" data-quickdel="' + c.id + '" title="Delete for good">' + ic('x', 15) + '</button></span></div>';
			}).join('') : emptyRow('Nothing archived. Anything you remove shows up here, and you can restore it.')) + '</div>';
	}
	function searchView() {
		var list = S.contacts.filter(match);
		return simpleTable(S.q ? list : [], false, S.q ? 'No one matches “' + esc(S.q) + '”.' : 'Type a name, email or company.');
	}
	function simpleTable(list, del, empty) {
		return '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-simple head"><span>Name</span><span>Email</span><span>List</span><span class="r">Last activity</span><span></span></div>'
			+ (list.length ? list.map(function (c) {
				return '<div class="dwdc-grid g-simple row" data-go="client/' + c.id + '"><span class="dwdc-nm">' + avatar(c, 34) + '<span><b>' + esc(c.name) + '</b><small>' + esc(c.person || site(c) || '') + '</small></span></span>'
					+ '<span class="sec ell">' + esc(c.email || '—') + '</span><span>' + pill(LABEL[c.list] || c.list, TONE[c.list] || 'gray') + '</span><span class="r mut">' + (isOpen(c) ? ago(c.updated) : '') + '</span>'
					+ '<span class="r">' + (del ? '<button class="dwdc-del show" data-quickdel="' + c.id + '" title="Delete">' + ic('x', 15) + '</button>' : '') + '</span></div>';
			}).join('') : emptyRow(empty)) + '</div>';
	}

	/* ---------- clients & projects ---------- */
	function spentBy(cid) { return projectsOf(cid).reduce(function (s, c) { return s + lifetime(c); }, 0); }
	function clientsViewOld() {
		var list = S.clients.filter(function (k) { var q = S.q.toLowerCase().trim(); return !q || [k.name, k.email, k.phone, k.company, projectsOf(k.id).map(function (c) { return c.name + ' ' + c.website; }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1; });
		var cap = S.more.clients || S.q ? list.length : 50;
		return '<div class="dwdc-minis">' + mini('navy', 'Clients', S.clients.length) + mini('green', 'With more than one project', S.clients.filter(function (k) { return projectsOf(k.id).length > 1; }).length) + mini('teal', 'Hosting with you', S.clients.filter(function (k) { return projectsOf(k.id).some(function (c) { return num(c.hosting) > 0; }); }).length) + '</div>'
			+ secHead('Clients', list.length, '<button class="dwdc-btn sm" data-act="newclient">' + ic('plus', 14) + 'New client</button>')
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-clients head tint-navy"><span>Client</span><span>Projects</span><span>Hosting</span><span>Total spent</span><span class="r">Last activity</span></div>'
			+ (list.length ? list.slice(0, cap).map(function (k) {
				var pp = projectsOf(k.id), host = pp.filter(function (c) { return num(c.hosting) > 0; });
				var last = pp.reduce(function (m, c) { return c.updated > m ? c.updated : m; }, '');
				return '<div class="dwdc-grid g-clients row" data-go="cl/' + k.id + '"><span class="dwdc-nm"><span><b>' + esc(k.name) + '</b><small>' + esc([k.email, k.phone].filter(Boolean).join(' · ') || ' ') + '</small></span></span>'
					+ '<span class="ell sec">' + (pp.length > 1 ? '<b class="dwdc-cnt">' + pp.length + '</b> ' : '') + esc(pp.map(function (c) { return c.name; }).join(', ') || '—') + '</span>'
					+ '<span>' + (host.length ? host.length + ' site' + (host.length > 1 ? 's' : '') + ' · ' + money(host.reduce(function (s, c) { return s + num(c.hosting); }, 0)) + '/yr' : '<span class="mut">—</span>') + '</span>'
					+ '<span class="b">' + (spentBy(k.id) ? money(spentBy(k.id)) : '—') + '</span><span class="r mut">' + ago(last) + '</span></div>';
			}).join('') : emptyRow('No clients match.')) + moreFoot('clients', cap, list.length) + '</div>';
	}
	function projectsViewOld() {
		var f = S.projFilter || 'all';
		var all = S.contacts.filter(function (c) { return c.list !== 'archive'; }).filter(match);
		var chip = function (k, l) { var n = all.filter(function (c) { return k === 'all' || c.list === k; }).length; return '<button class="dwdc-fchip' + (f === k ? ' on' : '') + '" data-pfilter="' + k + '">' + l + ' <b>' + n + '</b></button>'; };
		var rows = all.filter(function (c) { return f === 'all' || c.list === f; }).sort(function (a, b) { return a.list === b.list ? byDone(a, b) : ['active', 'hold', 'limbo', 'leads', 'complete'].indexOf(a.list) - ['active', 'hold', 'limbo', 'leads', 'complete'].indexOf(b.list); });
		var cap = S.more.projects || S.q ? rows.length : 50;
		return '<div class="dwdc-chips">' + chip('all', 'All') + chip('active', 'Active') + chip('hold', 'On hold') + chip('limbo', 'In limbo') + chip('leads', 'Leads') + chip('complete', 'Completed') + '</div>'
			+ '<div class="dwdc-card dwdc-tbl"><div class="dwdc-grid g-projects head tint-navy"><span>Project</span><span>Client</span><span>Status</span><span>Billed</span><span>Hosting</span><span class="r">Last activity</span></div>'
			+ (rows.length ? rows.slice(0, cap).map(function (c) {
				return '<div class="dwdc-grid g-projects row" data-go="client/' + c.id + '"><span class="dwdc-nm"><span><b>' + esc(c.name) + '</b><small>' + esc([c.job || site(c), c.lead_source && 'via ' + c.lead_source].filter(Boolean).join(' · ')) + '</small></span></span>' + clientCell(c)
					+ '<span>' + pill(c.list === 'leads' ? 'Lead' : LABEL[c.list] || c.list, c.list === 'leads' ? 'orange' : TONE[c.list] || 'gray') + '</span><span class="b">' + (lifetime(c) ? money(lifetime(c)) : '—') + '</span>'
					+ '<span>' + (num(c.hosting) ? money(c.hosting) + '/yr' : '<span class="mut">—</span>') + '</span><span class="r mut">' + ago(c.updated) + '</span></div>';
			}).join('') : emptyRow('No projects match.')) + moreFoot('projects', cap, rows.length) + '</div>';
	}
	// "Request a review" button for a client (used on project and client pages).
	function reviewBtn(cid) {
		var k = cid ? clientRec(cid) : null;
		if (!k) { return ''; }
		var sent = k.review_sent;
		return '<button class="dwdc-btn2 dwdc-revbtn" data-askreview="' + k.id + '" title="Email ' + esc(k.name) + ' the Google review request">' + ic('star', 14) + (sent ? 'Review asked ' + fmt(String(sent).slice(0, 10), true) + ' · Send again' : 'Request review') + '</button>';
	}
	function personView(id) {
		var k = clientRec(id);
		if (!k) { return '<div class="dwdc-card">' + emptyRow('Client not found.') + '</div>'; }
		var order = ['active', 'limbo', 'hold', 'leads', 'complete', 'archive'];
		var pp = projectsOf(id).sort(function (a, b) { return order.indexOf(a.list) - order.indexOf(b.list) || byDone(a, b); });
		var type = clientType(id), first = pp.filter(isOpen)[0], host = pp.filter(function (c) { return num(c.hosting) > 0; });
		var paid = pp.reduce(function (s, c) { return s + lifetime(c); }, 0), ow = owed(pp);
		var ids = pp.map(function (c) { return c.id; }), tasks = S.tasks.filter(function (t) { return ids.indexOf(t.contact) > -1; }).sort(function (a, b) { return a.done - b.done; });
		var biz = k.company || (pp[0] && pp[0].name !== k.name ? pp[0].name : '');
		var btn = function (cls, attr, label) { return '<button class="dwdc-btn2 ' + cls + '" ' + attr + '>' + label + '</button>'; };
		var acts = btn('', 'data-emailto="' + esc(k.email || '') + '"' + (first ? ' data-emailp="' + first.id + '"' : ''), 'Email client') + ((first || pp[0]) ? btn('', 'data-access="' + (first || pp[0]).id + '"', ic('mail', 14) + 'Request hosting/domain access') : '') + reviewBtn(k.id) + (first ? btn('', 'data-act="pay" data-project="' + first.id + '"', 'Log payment')
			+ (first.list === 'limbo' ? btn('', 'data-pset="active" data-pid="' + first.id + '"', 'Back to active') : btn('', 'data-pset="limbo" data-pid="' + first.id + '"', 'Move to limbo'))
			+ (first.list === 'hold' ? btn('', 'data-pset="active" data-pid="' + first.id + '"', 'Resume') : btn('', 'data-pset="hold" data-pid="' + first.id + '"', 'Put on hold'))
			+ btn('solid navy', 'data-pset="complete" data-pid="' + first.id + '"', 'Mark complete')
			: (pp.length ? '' : btn('red', 'data-delclient="' + k.id + '"', 'Delete client')) + btn('solid navy', 'data-act="job" data-client="' + k.id + '"', '+ New project'));
		var f = function (n, label, t) { return '<label><span>' + label + '</span><input name="' + n + '" type="' + (t || 'text') + '" value="' + esc(k[n]) + '"></label>'; };
		var tl = [];
		pp.forEach(function (c) {
			if (c.last_entry_date) { tl.push({ d: c.last_entry_date, t: c.last_entry + ' form received', tone: 'blue' }); }
			if (c.last_pay) { tl.push({ d: c.last_pay.date, t: 'Payment of ' + money(c.last_pay.amount) + ' recorded · ' + c.name, tone: 'deep' }); }
			if (c.completed) { tl.push({ d: c.completed, t: 'Completed: ' + c.name, tone: 'navy' }); }
			if (!imported(c)) { tl.push({ d: c.created, t: 'Project added: ' + c.name, tone: 'navy' }); }
		});
		tl.sort(function (a, b) { return (d(a.d) || 0) < (d(b.d) || 0) ? 1 : -1; });
		var bk = S.back || 'clients', bn = { home: 'home', leads: 'leads & onboarding', forms: 'form entries', todos: 'to-do list', hosting: 'hosting', projects: 'projects', clients: 'clients', archive: 'archive', search: 'search' }[bk.split('/')[0]] || 'clients';
		return '<a class="dwdc-back" href="#' + bk + '">' + ic('left', 14) + 'Back to ' + bn + '</a>'
			+ '<div class="dwdc-card dwdc-chead"><div class="dwdc-chead-t"><h2>' + esc(k.name) + ' ' + pill(type, CTYPE_TONE[type]) + '</h2><p>' + [biz ? '<b class="navy">' + esc(biz) + '</b>' : '', k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '', k.phone ? '<a href="tel:' + esc(k.phone.replace(/[^\d+]/g, '')) + '">' + esc(k.phone) + '</a>' : ''].filter(Boolean).join('<i>·</i>') + '</p></div>'
			+ '<div class="dwdc-chead-a">' + acts + '</div></div>'
			+ (S.edit ? '<form class="dwdc-card pad dwdc-clientf"><div class="dwdc-cardh"><h2>Edit client</h2></div><div class="dwdc-fgrid">' + f('name', 'Name') + f('company', 'Business') + f('email', 'Email', 'email') + f('phone', 'Phone')
				+ '<label class="wide"><span>Notes</span><textarea name="notes" rows="3">' + esc(k.notes) + '</textarea></label></div><div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-edit>Cancel</button><button class="dwdc-btn">Save</button></div></form>' : '')
			+ '<div class="dwdc-minis">' + mini('navy', 'Contract value', money(paid + ow)) + mini('deep', 'Paid', money(paid)) + mini(ow ? 'deep' : 'navy', 'Owed', money(ow)) + mini('navy', 'Projects', pp.length) + '</div>'
			+ '<div class="dwdc-two"><div class="dwdc-col">'
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>Projects</h2><button class="dwdc-lnk" data-act="job" data-client="' + k.id + '">' + ic('plus', 13) + 'New project</button></div>'
			+ (pp.length ? pp.map(function (c) {
				var o = num(c.balance), late = c.deadline && c.deadline < DWDC.today && isOpen(c);
				return '<div class="dwdc-pcard" data-go="client/' + c.id + '"><div class="dwdc-pcard-h">' + dot(c) + '<span><b>' + esc(c.name) + '</b>' + (site(c) ? siteLine(c) : '') + (c.job ? '<small>' + esc(c.job) + '</small>' : '') + '</span>' + statusPill(c) + '</div>'
					+ '<div class="dwdc-pstats"><span><small>' + (c.list === 'complete' ? 'Billed' : 'Price') + '</small><b>' + (lifetime(c) || num(c.price) ? money(c.list === 'complete' ? lifetime(c) : c.price || lifetime(c)) : '—') + '</b></span><span><small>Owed</small><b class="' + (o ? 'deep' : '') + '">' + (o ? money(o) : 'Paid') + '</b></span><span><small>' + (c.list === 'complete' ? 'Completed' : 'Due') + '</small><b class="' + (late ? 'deep' : '') + '">' + (c.list === 'complete' ? (doneDate(c) ? fmt(doneDate(c), true) : '—') : (c.deadline ? fmt(c.deadline) : '—')) + '</b></span>'
					+ (num(c.hosting) ? '<span><small>Hosting</small><b>' + money(c.hosting) + '/yr</b></span>' : '') + '</div>'
					+ (c.next && isOpen(c) ? '<div class="dwdc-nextp"><small>Next</small> ' + esc(c.next) + '</div>' : '')
					+ (c.drive ? '<div class="dd-pdrive">' + lu('link', 14) + '<span>Google Drive folder</span><a class="dd-btn secondary sm" href="' + esc(c.drive) + '" target="_blank" rel="noopener">Open</a><button type="button" class="dd-btn ghost sm" data-copy="' + esc(c.drive) + '">Copy link</button></div>' : '') + '</div>';
			}).join('') : emptyRow('No projects yet.')) + '</section>'
			+ '<section class="dwdc-card cl-det"><div class="dwdc-cardh pad2"><h2>Details</h2><button class="dwdc-lnk" data-edit>' + (S.edit ? 'Close' : 'Edit') + '</button></div><dl class="dwdc-dl pad2">'
			+ '<dt>Client</dt><dd>' + esc(k.name) + '</dd><dt>Business</dt><dd>' + esc(biz || '—') + '</dd><dt>Email</dt><dd>' + (k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '—') + '</dd><dt>Phone</dt><dd>' + esc(k.phone || '—') + '</dd>'
			+ '<dt>Hosting</dt><dd>' + (host.length ? host.length + ' site' + (host.length > 1 ? 's' : '') + ' · ' + money(host.reduce(function (s, c) { return s + num(c.hosting); }, 0)) + '/yr' : 'No') + '</dd>'
			+ '<dt>Source</dt><dd>' + esc((pp.filter(function (c) { return c.lead_source; })[0] || {}).lead_source || sourceOf(pp[0] || {}) || '—') + '</dd><dt>Client since</dt><dd>' + (pp.length && pp.every(imported) ? '—' : fmt(k.created, true)) + '</dd>'
			+ (k.notes ? '<dt>Notes</dt><dd>' + esc(k.notes).replace(/\n/g, '<br>') + '</dd>' : '') + '</dl></section>'
			+ '</div><div class="dwdc-col">' + zoomBox('k' + k.id, (pp.filter(isOpen).length ? pp.filter(isOpen) : pp).map(function (c) { return c.id; })) + mailBox('k' + k.id, k.email, first ? first.id : 0)
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>To-Dos <span class="dwdc-cnt">' + tasks.filter(function (t) { return !t.done; }).length + '</span></h2></div><div class="pad2">'
			+ (tasks.length ? '<div class="dwdc-todos">' + tasks.map(function (t) { return todoRow(t); }).join('') + '</div>' : '')
			+ (pp.length ? '<form class="dwdc-addbar home" data-contact="' + (first || pp[0]).id + '"><input name="text" placeholder="Add a to-do for ' + esc((first || pp[0]).name) + '..." autocomplete="off" required><button class="dwdc-btn">Add</button></form>' : '') + '</div></section>'
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>Activity</h2></div><ol class="dwdc-tl pad2">' + tl.slice(0, 12).map(function (x) { return '<li class="t-' + x.tone + '"><i></i><div><p>' + esc(x.t) + '</p><time>' + ago(x.d) + '</time></div></li>'; }).join('') + '</ol></section>'
			+ '</div></div>';
	}

	/* ---------- client page ---------- */
	function load(id) {
		api('/contact/' + id).then(function (c) { S.full[id] = c; upsert(c); render(); }).catch(fail);
	}
	function upsert(c) {
		var i = S.contacts.findIndex(function (x) { return x.id === c.id; });
		if (i > -1) { S.contacts[i] = c; } else { S.contacts.unshift(c); }
		if (S.full[c.id] || c.notes) { S.full[c.id] = c; }
	}
	function save(id, data, msg) {
		return api('/contact/' + id, 'POST', data).then(function (c) { upsert(c); S.full[id] = c; render(); if (msg) { toast(msg); } return c; }).catch(fail);
	}
	// Wrap a project-page box so phones can reorder it.
	function pw(name, html) { return html ? '<div class="pw pw-' + name + '">' + html + '</div>' : ''; }
	function clientView(id) {
		var c = S.full[id] || contact(id);
		if (!c) { return '<div class="dwdc-card">' + emptyRow('Loading…') + '</div>'; }
		var full = !!S.full[id], st = c.list, ow = num(c.balance), price = num(c.price), late = c.deadline && c.deadline < DWDC.today;
		// No owed amount set yet on an open job: it's the price minus what actually came in, not "paid".
		if (c.balance === '' && price && st !== 'complete' && !/upwork/i.test([c.pay_method, c.lead_source, c.source].join(' '))) { ow = Math.max(0, price - lifetime(c)); } // Upwork projects: owed is only what you enter
		var backName = { home: 'home', leads: 'leads & onboarding', forms: 'form entries', todos: 'to-do list', hosting: 'hosting', projects: 'projects', clients: 'clients', archive: 'archive', search: 'search' }[(S.back || 'home').split('/')[0]] || 'home';
		var tasks = S.tasks.filter(function (t) { return t.contact === c.id; }).sort(function (a, b) { return a.done - b.done; }), openN = tasks.filter(function (t) { return !t.done; }).length;
		var btn = function (cls, attr, label) { return '<button class="dwdc-btn2 ' + cls + '" ' + attr + '>' + label + '</button>'; };
		var acts = '';
		if (st === 'active' || st === 'hold' || st === 'limbo') {
			acts = (ow ? btn('', 'data-paid', 'Mark paid') : '') + (st !== 'active' ? btn('', 'data-set="active"', 'Back to active') : '')
				+ (st !== 'hold' ? btn('greenl', 'data-set="hold"', 'Put on hold') : '') + (st !== 'limbo' ? btn('', 'data-set="limbo"', 'Move to limbo') : '') + btn('solid green', 'data-complete', 'Mark complete');
		} else if (st === 'leads') {
			acts = btn('red', 'data-purge="' + c.id + '"', 'Delete lead') + btn('red', 'data-purge="' + c.id + '" data-block="1"', 'Spam: delete & block') +btn('', 'data-set="archive"', 'Archive') + btn('', 'data-leadinvite="' + c.id + '"', ic('mail', 14) + 'Send Website Onboarding form') + btn('', 'data-leadinvite="' + c.id + '" data-form="kickoff"', ic('mail', 14) + 'Send Project Kickoff form') + btn('solid blue', 'data-set="active"', 'Start the job');
		} else if (st === 'archive') {
			acts = btn('', 'data-set="leads"', 'Restore to leads') + btn('red', 'data-trash="' + c.id + '"', 'Delete');
		} else {
			acts = (ow ? btn('', 'data-paid', 'Mark paid') : '') + btn('solid blue', 'data-act="job" data-client="' + (c.client || 0) + '"', '+ New project for this client');
		}
		var mail = c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '';
		var kc = clientOf(c);
		var line = [(kc ? 'Client: <a href="#cl/' + kc.id + '"><b>' + esc(kc.name) + '</b></a>' : esc(c.person || 'No client linked')) + ' <button class="dwdc-lnk sm2" data-moveclient="' + c.id + '">Change</button>', mail, c.phone ? '<a href="tel:' + esc(c.phone.replace(/[^\d+]/g, '')) + '">' + esc(c.phone) + '</a>' : '', site(c) ? '<a href="https://' + esc(site(c)) + '" target="_blank" rel="noopener">' + esc(site(c)) + '</a>' : ''].filter(Boolean).join('<i>·</i>');
		return projectPage(c, full, st, ow, price, late, tasks, openN);
	}
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.plog) { S.plog = null; render(); } });
	/* ---------- Project page (design 5a): header, money strip, work column + record column ---------- */
	function projectPage(c, full, st, ow, price, late, tasks, openN) {
		var T = DWDC.today;
		var stLabel = st === 'leads' ? (STAGES.filter(function (x) { return x[0] === stageOf(c); })[0] || ['', 'Lead'])[1] : ({ active: 'Active', hold: 'On hold', limbo: 'Limbo', complete: 'Completed', archive: 'Archived' }[st] || LABEL[st]);
		var stTone = { active: 'success', leads: 'warning', hold: 'neutral', limbo: 'neutral', complete: 'neutral', archive: 'neutral' }[st] || 'neutral';
		if (c.onboarded && st === 'leads') { stLabel = 'Onboarding'; stTone = 'info'; }
		var dn = function (iso) { return Math.round((new Date(iso + 'T00:00:00') - new Date(T + 'T00:00:00')) / 864e5); };
		var k = clientOf(c) || {}, em = c.email || k.email, ph = c.phone || k.phone;
		var tel = function (p) { var dg = String(p).replace(/[^\d]/g, ''), shown = dg.length === 10 ? '(' + dg.slice(0, 3) + ') ' + dg.slice(3, 6) + '-' + dg.slice(6) : dg.length === 11 && dg[0] === '1' ? '(' + dg.slice(1, 4) + ') ' + dg.slice(4, 7) + '-' + dg.slice(7) : String(p); return '<a href="tel:' + esc(String(p).replace(/[^\d+]/g, '')) + '">' + esc(shown) + '</a>'; };
		// Paid = money actually recorded: in your bank plus client money still sitting in Upwork. Never price minus owed
		// (that counted Upwork's 10% fee, and money not yet received, as paid). Total = paid + still owed (after Upwork's fee).
		var upP = upOf(c), inUp = num(upP.pend) + num(upP.avail), banked = inBankOf(c);
		var paid = Math.round((banked + inUp) * 100) / 100, payTot = paid + ow || (price ? (c.pay_method === 'Upwork' ? Math.round(price * 90) / 100 : price) : 0), pct = payTot ? Math.max(0, Math.min(100, Math.round(paid / payTot * 100))) : (ow ? 0 : 100);
		var payState = st === 'leads' ? '' : !ow ? paidWord(c) : paid ? 'Partially paid' : 'Unpaid';
		var payTone = { Paid: 'success', 'No price yet': 'neutral', 'Partially paid': 'info', Unpaid: 'warning' }[payState];
		var btn = function (attr, label, cls) { return '<button type="button" class="dd-btn ' + (cls || 'secondary') + '" ' + attr + '>' + label + '</button>'; };
		var mi = function (attr, label, cls) { return '<button type="button" role="menuitem" class="' + (cls || '') + '" ' + attr + '>' + label + '</button>'; };
		var rv = reviewBtn(c.client), rvAttr = (/(data-[a-z]+="[^"]*")/.exec(rv) || [])[1];
		// header
		var main = '', menu = mi('data-edit', S.edit ? 'Close edit' : 'Edit project');
		var xb = (S.xBusy || {})[c.id], xbtn = function (cls) { return btn('data-xport="' + c.id + '"' + (xb ? ' disabled' : '') + ' title="One zip for Claude Code: design brief, instructions, onboarding answers, meeting transcripts, emails, texts and files"', lu('download') + (xb ? 'Building the zip…' : 'AI Instructions'), cls); };
		if (st === 'active' || st === 'hold' || st === 'limbo') {
			main = (ow ? btn('data-paid', 'Mark paid') : '') + btn('data-plog="' + c.id + '"', lu('credit-card') + 'Log payment') + (c.ready && c.ready.items ? '' : xbtn('secondary')) + btn('data-complete', lu('check') + 'Mark complete'); // no "Ready to build" box (custom job, or no Website Onboarding): AI Instructions up here
			menu += mi('data-leadinvite="' + c.id + '"', c.onboarded ? 'Send Website Onboarding form again' : (c.stage === 'onboarding' ? 'Resend Website Onboarding form' : 'Send Website Onboarding form')) + mi('data-leadinvite="' + c.id + '" data-form="kickoff"', 'Send Project Kickoff form') + mi('data-xport="' + c.id + '"', 'Download AI Instructions') + mi('data-golive="' + c.id + '"', c.golive_sent ? 'Email: ready to go live (sent ' + fmt(c.golive_sent) + ')' : 'Email: ready to go live') + mi('data-access="' + c.id + '"', c.access_sent ? 'Email: request hosting/domain access (sent ' + fmt(c.access_sent) + ')' : 'Email: request hosting/domain access') + (rvAttr ? mi(rvAttr, 'Ask for a review') : '') + mi('data-complete', 'Mark complete')
				+ mi(st === 'hold' ? 'data-set="active"' : 'data-set="hold"', st === 'hold' ? 'Resume project' : 'Pause (on hold)') + mi(st === 'limbo' ? 'data-set="active"' : 'data-set="limbo"', st === 'limbo' ? 'Take out of limbo' : 'Move to limbo') + mi('data-act="job" data-client="' + (c.client || 0) + '"', 'New project for this client') + mi('data-set="archive"', 'Archive');
		} else if (st === 'complete') {
			main = (ow ? btn('data-paid', 'Mark paid') : '') + btn('data-set="active"', 'Reopen');
			menu += mi('data-golive="' + c.id + '"', c.golive_sent ? 'Email: ready to go live (sent ' + fmt(c.golive_sent) + ')' : 'Email: ready to go live') + (rvAttr ? mi(rvAttr, 'Ask for a review') : '') + mi('data-plog="' + c.id + '"', 'Log payment') + mi('data-act="job" data-client="' + (c.client || 0) + '"', 'New project for this client');
		} else if (st === 'leads') {
			main = btn('data-quote="' + c.id + '"', lu('dollar-sign') + 'Send quote') + btn('data-leadinvite="' + c.id + '"', lu('mail') + (c.stage === 'onboarding' ? 'Resend onboarding form' : 'Send onboarding form')) + btn('data-set="active"', 'Start the job', 'primary');
			menu += mi('data-leadinvite="' + c.id + '" data-form="kickoff"', 'Send Project Kickoff form');
			menu += mi('data-invnew="' + c.id + '"', 'Send an invoice');
			menu += mi('data-set="archive"', 'Archive lead') + mi('data-purge="' + c.id + '"', 'Delete lead', 'danger') + mi('data-purge="' + c.id + '" data-block="1"', 'Spam: delete & block email', 'danger');
		} else {
			main = btn('data-set="leads"', 'Restore to leads', 'primary');
			menu += mi('data-trash="' + c.id + '"', 'Delete', 'danger');
		}
		var started = imported(c) || !c.created ? '' : String(c.created).slice(0, 10);
		var sub = [c.job ? esc(c.job) : '', site(c) ? '<a href="https://' + esc(site(c)) + '" target="_blank" rel="noopener">' + esc(site(c)) + '</a>' : '', c.lead_source ? 'Lead from ' + esc(c.lead_source) : '', started ? 'Started ' + fmt(started) : ''].filter(Boolean).join(' · ');
		var head = '<div class="dd-pp-head"><span class="dd-pp-av">' + esc(ddInitials(projTitle(c))) + '</span><div class="dd-pp-t"><div class="dd-pp-h1"><h1>' + esc(projTitle(c)) + '</h1>' + ddPill(stLabel, stTone) + (payState ? ddPill(payState, payTone) : '') + (num(c.hosting) ? ddPill('Hosting', 'neutral') : '')
			+ '</div>' // no reply / new email notices next to the title
			+ (sub ? '<p>' + sub + '</p>' : '') + '</div><div class="dd-pp-acts">' + meetBtn(c) + main
			+ '<div class="pv3-more dd-pp-more"><button type="button" class="dd-btn secondary icon" data-pmore aria-haspopup="menu" aria-label="More actions">' + lu('more-horizontal') + '</button><div class="pv3-menu dd-menu2" role="menu">' + menu + '</div></div></div></div>';
		// money strip
		var strip;
		if (st === 'leads') {
			strip = '<div class="dd-card dd-strip"><div><span class="l">Estimated value</span><b>' + (price ? money(price) : '—') + '</b><small>If they sign</small></div>'
				+ '<div><span class="l">Follow up</span><b>' + (c.followup ? fmt(c.followup) : '—') + '</b><small class="' + (c.followup && c.followup < T ? 'late' : '') + '">' + (c.followup ? (dn(c.followup) < 0 ? 'Overdue by ' + -dn(c.followup) + ' days' : dn(c.followup) === 0 ? 'Today' : 'In ' + dn(c.followup) + ' days') : 'No date set') + '</small></div>'
				+ '<div><span class="l">Source</span><b class="sm">' + esc(String(c.source || '—').replace(/^Website form: /, '')) + '</b><small>Stage: ' + esc(stLabel) + '</small></div></div>';
		} else {
			var dueCell = st === 'complete'
				? '<div class="du"><span class="l">Completed</span><b>' + (doneDate(c) ? fmt(doneDate(c)) : '—') + '</b><small>' + (started ? 'Started ' + fmt(started) : '') + '</small></div>'
				: '<div class="du"><span class="l">Due</span><b>' + (c.deadline ? fmt(c.deadline) : '—') + '</b>' + (c.deadline ? (function () { var n = dn(c.deadline); return '<small class="' + (n < 0 ? 'late' : n <= 7 ? 'soon' : '') + '">' + (n < 0 ? 'Overdue by ' + -n + ' day' + (n === -1 ? '' : 's') : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days') + '</small>'; })() : '<small>No due date</small>') + '</div>';
			strip = '<div class="dd-card dd-strip dd-strip-p"><div class="ow"><span class="l">Owed</span><b>' + money(ow) + '</b><small>' + (ow ? payState + (c.pay_method ? ' · via ' + esc(c.pay_method) : '') + (c.paymark === 'pending' ? ' · pending deposit' : '') : (paid ? 'Paid in full' : price ? 'Nothing owed set · price ' + money(price) : 'No price yet')) + '</small></div>' + dueCell
				+ '<div class="pd"><span class="l"><span class="dd-nomob">Client paid</span><span class="dd-mobonly">Paid</span></span><b>' + money(paid) + (payTot ? ' <em>of ' + money(payTot) + (c.pay_method === 'Upwork' && price && Math.abs(payTot - price) > 1 ? ' after Upwork fee' : '') + '</em>' : '') + '</b>'
				+ (inUp ? '<small class="dd-strip-sub">' + (banked ? money(banked) + ' in your bank · ' : 'Nothing in your bank yet · ') + money(inUp) + ' still in Upwork' + (num(upP.pend) && upP.pnext ? ' (available ' + fmt(upP.pnext) + ')' : '') + '</small>' : '')
				+ '<span class="dd-prog' + (pct >= 100 ? ' full' : '') + '"><i><s style="width:' + pct + '%"></s></i><small>' + pct + '%</small></span></div></div>';
				// Compact: one small line under the title instead of the big three-box strip.
				var dl = st === 'complete' ? (doneDate(c) ? 'Completed ' + fmt(doneDate(c)) : '') : c.deadline ? (function () { var n = dn(c.deadline); return '<span class="' + (n < 0 ? 'late' : '') + '">Due ' + fmt(c.deadline) + (n < 0 ? ' · ' + -n + 'd overdue' : '') + '</span>'; })() : '';
				strip = '<div class="dd-pmini">' + [ow ? '<b class="ow">' + money(ow) + ' owed</b>' : (paid ? '<b class="ok">Paid in full</b>' : ''), (payTot || paid) ? money(paid) + ' of ' + money(payTot || price) + ' paid' : (price ? 'Price ' + money(price) : ''), inUp ? money(inUp) + ' still in Upwork' + (num(upP.pend) && upP.pnext ? ' (available ' + fmt(upP.pnext) + ')' : '') : '', dl].filter(Boolean).join('<i>·</i>') + '</div>';
		}
		var cardIc = { 'Staging & PinDrop': 'globe', Payments: 'dollar-sign', Details: 'file-text', Contacts: 'user', 'Project summary': 'sparkles' };
		var card = function (cls, h, sum, right, body) { var hi = cardIc[String(h).replace(/\s*<[\s\S]*$/, '')]; return '<section class="dd-card dd-pc2 ' + cls + '"><header><h2>' + (hi ? lu(hi, 16) : '') + h + '</h2>' + (sum ? '<span class="sum">' + sum + '</span>' : '') + '<span class="dd-sp"></span>' + (right || '') + '</header>' + body + '</section>'; };
		// to-dos
		var doneN = tasks.length - openN, dueOf = function (t) {
			if (t.done) { return ddPill('Done', 'success'); }
			if (!t.due) { return '<span class="dd-due">No date</span>'; }
			var n = dn(t.due); return n < 0 ? '<span class="dd-due late">' + -n + 'd overdue</span>' : n === 0 ? '<span class="dd-due today">Today</span>' : '<span class="dd-due">' + fmt(t.due) + '</span>';
		};
		var pDate = (S.ppDate || {})[c.id] || '';
		var tSet = (S.ptodoOpen || {})[c.id]; if (tSet === undefined && pboxGet(c.id, 'todos') !== null) { tSet = !pboxGet(c.id, 'todos'); }
		var tOpen = tSet === undefined ? tasks.some(function (t) { return !t.done; }) : !!tSet, lateT = tasks.filter(function (t) { return !t.done && t.due && t.due < T; }).length;
		var todos = '<section class="dd-card dd-pc2 k-todos' + (tOpen ? ' open' : ' shut') + '"><header class="dd-ntog" data-ptodotog="' + c.id + '" role="button" tabindex="0" aria-expanded="' + tOpen + '"><h2>' + lu('list-checks', 16) + 'To-dos</h2><span class="sum">' + openN + ' open' + (lateT ? ' · <b class="late">' + lateT + ' overdue</b>' : '') + ' · ' + doneN + ' done</span><span class="dd-sp"></span><a class="dd-hlink" href="#todos" data-tgopen="' + c.id + '">All to-dos</a><span class="dd-tchev">' + lu('chevron-down', 16) + '</span></header>'
			+ (!tOpen ? '' : (tasks.length ? tasks.map(function (t) {
				return '<div class="dd-pt' + (t.done ? ' done' : '') + '" data-task="' + t.id + '"><button type="button" class="dd-tchk' + (t.done ? ' on' : '') + '" data-toggle="' + t.id + '" aria-label="' + (t.done ? 'Mark not done' : 'Mark done') + '">' + TD_CHECK + '</button><span class="tx">' + esc(t.text) + '</span>' + dueOf(t) + '<button type="button" class="dd-ibtn sm dd-ptx" data-del-task="' + t.id + '" aria-label="Delete to-do" title="Delete">' + lu('x', 14) + '</button></div>';
			}).join('') : '<p class="dd-pempty">No to-dos yet</p>')
			+ '<form class="dwdc-inlineadd dd-padd" data-contact="' + c.id + '"><label class="dd-tin">' + lu('plus', 16) + '<input name="text" placeholder="Add a to-do…" autocomplete="off" data-lpignore="true" data-1p-ignore></label>'
			+ '<span class="dd-btn secondary dd-tdate' + (pDate ? ' set' : '') + '" role="button" tabindex="0" data-tdpick="p' + c.id + '">' + lu('calendar', 14) + '<span>' + (pDate ? fmt(pDate) : 'Date') + '</span><input type="date" name="due" value="' + esc(pDate) + '" data-ppdate="' + c.id + '" tabindex="-1" aria-label="Due date"></span><button class="dd-btn primary">Add</button></form>') + '</section>';
		// form answers (quote / contact form) stay above the to-dos
		var fval = function (v) { v = String(v == null ? '' : v); return /^\S+@\S+\.\S+$/.test(v) ? '<a href="mailto:' + esc(v) + '">' + esc(v) + '</a>' : /^[\d\s().+-]{7,}$/.test(v) ? tel(v) : /^https?:\/\//i.test(v) ? '<a href="' + esc(v) + '" target="_blank" rel="noopener">' + esc(v) + '</a>' : esc(v).replace(/\n/g, '<br>'); };
		var obl = full ? (c.files || []).filter(function (e) { return /onboard/i.test(e.form || ''); }) : [], obn = obl.reduce(function (s2, e) { return s2 + (e.fields || []).length; }, 0);
		var fe = full ? (c.files || []).filter(function (e) { return !/onboard/i.test(e.form || '') && (e.fields || []).length; })[0] : null;
		var formBox = fe ? card('k-form', esc(fe.form || 'Website form') + ' form', 'Submitted ' + fmt(fe.date), '', '<div class="dd-kv">' + fe.fields.filter(function (f) { return String(f.value || '').trim() !== ''; }).map(function (f) { return '<span>' + esc(f.label || f.id) + '</span><div>' + fval(f.value) + '</div>'; }).join('') + '</div>'
			+ (st === 'leads' || !obl.length ? obChoice(c) : '')) : '';
		// notes
		var notes = full ? (c.notes || []).slice().sort(function (a, b) { return (d(a.date) || 0) < (d(b.date) || 0) ? 1 : -1; }) : [];
		var nSet = (S.notesOpen || {})[c.id], nOpen = nSet !== undefined ? !!nSet : pboxGet(c.id, 'notes') === false;
		var notesBox = '<section class="dd-card dd-pc2 k-notes' + (nOpen ? ' open' : ' shut') + '"><header class="dd-ntog" data-notestog="' + c.id + '" role="button" tabindex="0" aria-expanded="' + nOpen + '"><h2>' + lu('sticky-note', 16) + 'Notes</h2><span class="sum">' + (full ? (notes.length ? notes.length + ' note' + (notes.length === 1 ? '' : 's') : 'No notes yet') : '') + '</span><span class="dd-sp"></span><span class="dd-tchev">' + lu('chevron-down', 16) + '</span></header>'
			+ (!nOpen ? '' : '<div class="dd-pnotes">' + (full ? notes.map(function (n) { var dt = d(n.date); return '<div class="dd-note"><p>' + esc(n.text).replace(/\n/g, '<br>') + '</p><small>Michael' + (dt ? ' · ' + dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '') + '</small></div>'; }).join('') : '<p class="dd-pempty">Loading…</p>')
			+ '<form class="dwdc-notef dd-notef"><textarea name="text" rows="3" placeholder="Add a note: what they need, call recap, budget, next step…" required></textarea><div class="dd-pbtns end"><button class="dd-btn secondary">Add note</button></div></form></div>') + '</section>';
		// onboarding
		var driveRow = '<div class="dd-detob"><div><b>Google Drive</b>' + (c.drive ? (c.drive_sent ? ddPill('Emailed ' + fmt(c.drive_sent), 'success') : ddPill('Not sent yet', 'warning')) : '') + '<small>' + (c.drive ? 'Upload folder for the client’s files' : DWDC.driveReady ? 'Make an upload folder named after the company' : 'Connect Google Drive once to make upload folders') + '</small></div><div class="dd-pbtns dd-drvbtns">'
			+ (c.drive ? '<a class="dd-btn secondary" href="' + esc(c.drive) + '" target="_blank" rel="noopener">' + lu('external-link', 14) + '<span class="dd-nomob">Open folder</span><span class="dd-mobonly">Open</span></a><button type="button" class="dd-btn ghost" data-drivemk="' + c.id + ':email">' + lu('mail', 14) + (c.drive_sent ? 'Email again' : '<span class="dd-nomob">Email to client</span><span class="dd-mobonly">Email</span>') + '</button>'
				: DWDC.driveReady ? '<button type="button" class="dd-btn secondary" data-drivemk="' + c.id + ':email">' + lu('plus', 14) + 'Create &amp; email client</button><button type="button" class="dd-btn ghost" data-drivemk="' + c.id + '">Create only</button>' : '<a class="dd-btn secondary" href="#connections">Set up Google Drive</a>') + '</div></div>';
		var obRow = obl.length ? '<div class="dd-detob"><div><b>Onboarding</b> ' + ddPill(obn + ' answers', 'info') + '<small>' + esc(obl[0].form || 'Form') + ' · submitted ' + fmt(obl[0].date) + '</small></div><div class="dd-pbtns">' + btn('data-viewob', lu('clipboard-list') + 'View answers', 'primary') + '<button type="button" class="dd-btn secondary" data-copyob>Copy answers</button></div></div>'
			: '<div class="dd-detob"><div><b>Onboarding</b><small>Not submitted yet · send the form that fits the job</small></div>' + obChoice(c) + '</div>';
		var obBox = '' && card('ob', 'Onboarding' + (obl.length ? ' ' + ddPill(obn + ' answers', 'info') : ''), '', obl.length ? '<span class="dd-hmeta">' + esc(obl[0].form || 'Form') + ' · submitted ' + fmt(obl[0].date) + '</span>' : '<span class="dd-hmeta">Not submitted</span>',
			'<div class="dd-pbtns">' + (obl.length ? btn('data-viewob', lu('clipboard-list') + 'View answers', 'primary') + '<button type="button" class="dd-btn secondary" data-copyob>Copy answers</button>' : btn('data-leadinvite="' + c.id + '"', lu('mail') + (c.stage === 'onboarding' ? 'Resend onboarding form' : 'Send onboarding form'))) + '</div>');
		// markup review
		var SM = full ? c.ai_summary : null, sumBox = '';
		if (full && !SM && !c.has_form) {
			sumBox = card('k-sum', lu('zap', 16) + 'Project summary', 'No onboarding answers yet', '', '<div class="dd-sumb"><p class="dd-help">A summary of what the client wants appears here once they fill out the Website Onboarding form (new sites and redesigns) or the Project Kickoff form (fixes, takeovers, custom jobs). You can download AI Instructions any time: without a form they’re built from your notes, assets, calls and emails.</p><div class="dd-pbtns"><button type="button" class="dd-btn secondary" data-leadinvite="' + c.id + '">' + lu('mail', 14) + (c.stage === 'onboarding' ? 'Resend onboarding form' : 'Send onboarding form') + '</button>' + koBtn(c) + '<button type="button" class="dd-btn primary" data-xport="' + c.id + '"' + ((S.xBusy || {})[c.id] ? ' disabled' : '') + '>' + lu('download', 14) + ((S.xBusy || {})[c.id] ? 'Building the zip…' : 'AI Instructions') + '</button>' + obCopy() + '</div></div>');
		}
		if (full && (SM || c.has_form)) {
			if (!SM && c.has_form && !(S.sumTried || {})[c.id]) { S.sumTried = S.sumTried || {}; S.sumTried[c.id] = 1; S.sumBusy = c.id; api('/contact/' + c.id + '/summary', 'POST', {}).then(function (x) { if (S.full[c.id]) { S.full[c.id].ai_summary = x; } S.sumBusy = 0; render(); }).catch(function (er) { S.sumBusy = 0; S.sumErr = er && er.message; render(); }); }
			var sumHtml = function (txt) { return esc(txt).split(/\n+/).map(function (l) { l = l.trim(); return !l ? '' : /^[•\-*]\s*/.test(l) ? '<li>' + l.replace(/^[•\-*]\s*/, '') + '</li>' : '<p>' + l + '</p>'; }).join('').replace(/(<li>[\s\S]*<\/li>)/, '<ul>$1</ul>'); };
			var busy = S.sumBusy === c.id;
			sumBox = card('k-sum', lu('zap', 16) + 'Project summary', SM ? 'From the ' + esc(SM.form || 'form') + (SM.date ? ' · ' + fmt(String(SM.date).slice(0, 10)) : '') : '', SM ? '<button type="button" class="dd-hlink" data-sumgo="' + c.id + '"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Updating…' : 'Refresh') + '</button>' : '',
				'<div class="dd-sumb' + ((S.sumOpen || {})[c.id] ? ' open' : '') + '">' + (SM ? sumHtml(SM.text) + (function () { var nb = (String(SM.text).match(/^\s*[•\-*]/gm) || []).length; return nb ? '<button type="button" class="dd-sumtog" data-sumtog="' + c.id + '" aria-expanded="' + !!(S.sumOpen || {})[c.id] + '">' + ((S.sumOpen || {})[c.id] ? 'Hide details' : 'Show ' + nb + ' more detail' + (nb === 1 ? '' : 's')) + lu('chevron-down', 14) + '</button>' : ''; })() + (SM.sites ? '<details class="dd-insp" data-insp="' + c.id + '"' + ((S.inspOpen || {})[c.id] ? ' open' : '') + '><summary><h4>Websites they like' + (SM.sites.length ? ' <small>' + SM.sites.length + '</small>' : '') + '</h4>' + lu('chevron-down', 14) + '</summary>' + (SM.sites.length ? '<ul>' + SM.sites.map(function (x) { var host = String(x.url).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); return '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + lu('external-link', 13) + esc(host) + '</a>' + (x.note ? '<span>' + esc(x.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="dd-help">' + (SM.insp_note ? 'They wrote: “' + esc(SM.insp_note) + '”' : (SM.onboarding || c.onboarded) ? 'They didn’t list any on the onboarding form.' : 'They haven’t filled out the onboarding form yet.') + '</p>') + '</details>' : '') : busy ? '<p class="dd-help">Reading their answers and writing a summary…</p>' : '<p class="dd-help">' + esc(S.sumErr || 'No summary yet.') + ' <button type="button" class="dd-lnk sm" data-sumgo="' + c.id + '">Try again</button></p>') + '</div>');
		}
		// Staging site + Markup review in one box: the staging URL on top, the client's Markup link under it.
		var stg = c.staging || '', stgEdit = !stg || (S.stgEdit === c.id);
		var smStg = stg && !stgEdit
			? '<div class="dd-sm-top"><div class="dd-stgurl">' + lu('globe', 16) + '<a href="' + esc(stg) + '" target="_blank" rel="noopener">' + esc(stg.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</a></div>'
				+ '<div class="dd-pbtns"><a class="dd-btn primary" href="' + esc(stg) + '" target="_blank" rel="noopener">' + lu('external-link', 14) + '<span class="dd-nomob">Open site</span><span class="dd-mobonly">Open</span></a><button type="button" class="dd-btn secondary" data-copy="' + esc(stg) + '">' + lu('link', 14) + '<span class="dd-nomob">Copy URL</span><span class="dd-mobonly">Copy</span></button>'
				+ '<button type="button" class="dd-btn ghost" data-stgedit="' + c.id + '">Edit</button><button type="button" class="dd-btn ghost" data-stgclear="' + c.id + '">' + lu('trash-2', 14) + 'Remove</button></div></div>'
			: '<form class="dd-stgf" data-stgform="' + c.id + '"><div class="dd-frow"><input name="staging" type="url" placeholder="Staging URL" value="' + esc(stg) + '" required><button class="dd-btn primary">Save</button>' + (stg ? '<button type="button" class="dd-btn ghost" data-stgcancel>Cancel</button>' : '') + '</div></form>';
		var smKey = DWDC.mkReady
			? '<input data-mkurl type="hidden" value="' + esc(stg) + '">'
			: '<div class="dd-fg"><div class="dd-frow"><a class="dd-btn primary" href="' + esc(DWDC.api + '/pindrop/connect?_wpnonce=' + encodeURIComponent(DWDC.nonce) + '&back=' + encodeURIComponent(location.href)) + '">' + lu('link', 14) + 'Connect PinDrop</a></div><p class="dd-help">Connect once: you sign in to PinDrop and click Allow, then Dream Desk makes each client’s review link for you.</p></div>';
		var stgBox = card('k-stg', 'Staging & PinDrop', stg ? '' : '<span class="dd-nomob">No staging URL yet</span>','<a class="dd-hlink" href="' + esc(DWDC.markupHome) + '" target="_blank" rel="noopener">Open PinDrop</a>',
			'<div class="dd-stgb">' + smStg + '<div class="dd-sm-mk">' + smKey
			+ '<form class="dwdc-markupf dd-fg"><label class="dd-nomob">Client’s PinDrop review link</label><div class="dd-frow"><input name="markup" type="url" value="' + esc(c.markup) + '" placeholder="Client’s PinDrop review link"><button class="dd-btn secondary">Save</button></div>'
			+ (em ? '' : '<label>Client’s email</label><div class="dd-frow"><input name="email" type="email" placeholder="Needed to send the link"></div>')
			+ '<div class="dd-pbtns dd-mkbtns">' + (DWDC.mkReady ? '<button type="button" class="dd-btn ghost' + (stg ? '' : ' off') + '" data-mkcreate' + (stg ? '' : ' title="Save the staging URL first"') + '>' + lu('plus', 14) + '<span class="dd-nomob">' + (c.markup ? 'Create new link' : 'Create PinDrop link') + '</span><span class="dd-mobonly">Create</span></button>' : '')
			+ (c.markup ? '<a class="dd-btn ghost" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">' + lu('external-link', 14) + '<span class="dd-nomob">Open their link</span><span class="dd-mobonly">Open</span></a>' : '<span class="dd-btn ghost off">' + lu('external-link', 14) + '<span class="dd-nomob">Open their link</span><span class="dd-mobonly">Open</span></span>') + (c.markup ? '<button type="button" class="dd-btn ghost" data-mksend>' + lu('mail', 14) + '<span class="dd-nomob">Email link to client</span><span class="dd-mobonly">Email</span></button>' : '<span class="dd-btn ghost off">' + lu('mail', 14) + '<span class="dd-nomob">Email link to client</span><span class="dd-mobonly">Email</span></span>') + '</div>'
			+ (c.markup_sent ? '<p class="dd-help ok">' + lu('check', 14) + 'Sent to ' + esc(em || '') + ' on ' + fmt(c.markup_sent, true) + '</p>' : '') + '</form></div></div>');
		var mkBox = ''; // now part of the Staging & Markup box above
		// Quick buttons in Details instead of whole boxes: files and website access.
		var nFiles = (c.assets || []).length + (c.form_files || []).length + ((driveFiles(c) || {}).files || []).length, azB = (S.azBusy || {})[c.id], aUp = (S.assetUp || {})[c.id];
		var filesRow = full ? '<div class="dd-detob"><div><b>Files</b>' + (nFiles ? ' ' + ddPill(nFiles + ' file' + (nFiles === 1 ? '' : 's'), 'neutral') : '') + '<small>' + (nFiles ? 'Logos, photos and files from the client' : 'No files yet') + '</small></div><div class="dd-pbtns">'
			+ (nFiles ? '<button type="button" class="dd-btn secondary" data-azip="' + c.id + '"' + (azB ? ' disabled' : '') + '>' + lu('download', 14) + (azB ? 'Zipping…' : 'Download all') + '</button>' : '')
			+ '<label class="dd-btn ghost dd-aup">' + lu('upload', 14) + (aUp ? 'Uploading ' + aUp + '…' : 'Upload') + '<input type="file" multiple hidden data-aup="' + c.id + '"></label></div></div>' : '';
		if (full && (S.acc || {})[c.id] === undefined) { S.acc = S.acc || {}; S.acc[c.id] = null; api('/contact/' + c.id + '/access').then(function (x) { S.acc[c.id] = x; render(); }).catch(function () {}); }
		var accA = (S.acc || {})[c.id], accN = ((accA && accA.entries) || []).length, accSent = c.access_sent || (accA && accA.sent);
		var accRow = full ? '<div class="dd-detob"><div><b>Website access</b>' + (accN ? ' ' + ddPill(accN + ' login' + (accN === 1 ? '' : 's'), 'success') : accSent ? ' ' + ddPill('Requested ' + fmt(accSent), 'info') : '') + '<small>' + (accN ? 'Their logins are in the Website access box' : 'Secure form: they add you as a user or share a login') + '</small></div><div class="dd-pbtns"><a href="#" class="dd-btn secondary" data-access="' + c.id + '">' + lu('lock', 14) + (accSent ? 'Send again' : 'Request access') + '</a></div></div>' : '';
		// details
		var opt = function (list, cur) { return (cur && list.indexOf(cur) < 0 ? ['<option selected>' + esc(cur) + '</option>'] : ['<option value="">—</option>']).concat(list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; })).join(''); };
		var dr = function (kk, v) { return '<span>' + kk + '</span><div>' + (v || '<i>—</i>') + '</div>'; };
		var isel = function (field, list, cur) { return '<label class="dd-isel"><select data-field="' + field + '">' + opt(list, cur) + '</select>' + lu('chevron-down', 14) + '</label>'; };
		var details = S.edit ? editCard(c) : card('k-det', 'Details', '', '<button type="button" class="dd-hlink" data-edit>Edit</button>',
			'<div class="dd-kv">' + dr('Client', (k.id ? '<a href="#cl/' + k.id + '"><b>' + esc(k.name) + '</b></a> ' : '') + '<button type="button" class="dd-lnk sm" data-moveclient="' + c.id + '">' + (k.id ? 'Change' : 'Link one') + '</button>')
			+ dr('Main contact', c.person || k.name ? '<b>' + esc(c.person || k.name) + '</b>' : '') + dr('Email', em ? '<a href="mailto:' + esc(em) + '">' + esc(em) + '</a>' : '') + dr('Phone', ph ? tel(ph) : '')
			+ dr('Company', esc(c.company)) + dr('Website', site(c) ? '<a href="https://' + esc(site(c)) + '" target="_blank" rel="noopener">' + esc(site(c)) + '</a>' : '') + '</div>'
			+ ((S.detOpen || {})[c.id] ? '<div class="dd-kv dd-kvmore">' + dr('Project', esc(c.job)) + dr('Lead source', isel('lead_source', SOURCES, c.lead_source)) + dr('Pays via', isel('pay_method', PAYS, c.pay_method)) + dr('Started', started ? fmt(started, true) : '') + '</div>' : '')
			+ '<button type="button" class="dd-dettog" data-dettog="' + c.id + '" aria-expanded="' + !!(S.detOpen || {})[c.id] + '">' + ((S.detOpen || {})[c.id] ? 'Less' : 'More') + lu('chevron-down', 14) + '</button>' + driveRow + obRow + filesRow + accRow);
		// contacts
		var ppl = peopleOf(c), pform = (peopleCard(c).match(/<form class="dwdc-pplf"[\s\S]*?<\/form>/) || [''])[0];
		var contacts = card('k-ppl', 'Contacts', ppl.length ? String(ppl.length) : '', '<button type="button" class="dd-hlink" data-ppladd="1">+ Add</button>',
			ppl.map(function (x, i) {
				var bits = [x.email ? '<a href="mailto:' + esc(x.email) + '">' + esc(x.email) + '</a>' : '', x.phone ? tel(x.phone) : ''].filter(Boolean).join(' · ');
				return '<div class="dd-ppr"><span class="dd-av">' + esc(ddInitials(x.name || x.email)) + '</span><div class="dd-act-n"><b>' + esc(x.name || x.email) + (x.role ? ' <small class="role">' + esc(x.role) + '</small>' : '') + '</b>' + (bits ? '<small>' + bits + '</small>' : '') + '</div>'
					+ (x.main ? ddPill('Main', 'neutral') : '<span class="dd-ppa"><button type="button" class="dd-lnk sm" data-pplmain="' + i + '">Make main</button><button type="button" class="dd-lnk sm mute" data-pplrm="' + i + '">Remove</button></span>') + '</div>';
			}).join('') + (ppl.length ? '' : '<p class="dd-pempty">No contacts yet.</p>') + (pform ? '<div class="dd-pplform">' + pform + '</div>' : ''));
		// payments
		var pays = full ? (c.payments || []) : [];
		var PM = ['Upwork', 'Stripe', 'Bank transfer', 'Check', 'PayPal'].concat(PAYS.filter(function (x) { return ['Upwork', 'Stripe', 'Bank transfer', 'Check', 'PayPal'].indexOf(x) < 0; }));
		var logf = S.plog === c.id ? '<form class="pv3-logf dd-logf"><div class="dd-lgrid"><label><span>Amount</span><span class="dd-dol"><i>$</i><input name="amount" type="number" step="0.01" min="0.01" value="' + (ow ? ow : '') + '" required></span></label><label><span>Date</span><input name="date" type="date" value="' + T + '" required></label><label><span>Method</span><select name="method">' + PM.map(function (x) { return '<option' + (x === (c.pay_method || 'Upwork') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div>'
			+ '<label class="dd-upst"' + ((c.pay_method || 'Upwork') === 'Upwork' ? '' : ' hidden') + '><span>Where’s the money?</span><select name="stage"><option value="upwork">Client paid · in Upwork (5-day hold)</option><option value="bank">Already transferred to my bank</option></select></label>'
			+ '<label><span>Note</span><input name="note" placeholder="e.g. 50% deposit, final payment…"></label><div class="dd-pbtns end"><button type="button" class="dd-btn secondary" data-plogx>Cancel</button><button class="dd-btn primary pay">Save payment</button></div></form>' : '';
		var uP = upOf(c), sumL = [ow ? money(ow) + ' owed' : '', num(uP.pend) ? money(uP.pend) + ' pending in Upwork' + (uP.pnext ? ' (available ' + fmt(uP.pnext) + ')' : '') : '', num(uP.avail) ? money(uP.avail) + ' ready to withdraw' : '', inBankOf(c) ? money(inBankOf(c)) + ' in bank' : ''].filter(Boolean);
		var foot = (stageBar(c) ? '<span class="dd-pstg">' + stageBar(c).replace(/<small[\s\S]*$/, '') + '</span>' : '') + (sumL.length > 1 || num(uP.pend) || num(uP.avail) ? sumL.join(' · ') : payTot ? money(paid) + ' of ' + money(payTot) + ' paid · ' + money(ow) + ' remaining' : '');
		var invs = c.invoices || [], invTone = { paid: 'success', sent: 'info', draft: 'neutral', cancelled: 'neutral', refunded: 'warning', 'part paid': 'warning' };
		var invBox = invs.length ? '<div class="dd-invs"><p class="dd-invh">Invoices</p>' + invs.slice().reverse().map(function (x) {
			var live = x.status === 'draft' || x.status === 'sent';
			return '<div class="dd-py dd-inv"><span class="dt">' + fmt(String(x.sent || x.created).slice(0, 10)) + '</span><span class="mt">' + (x.via === 'paypal' ? 'PayPal' : 'Stripe') + (x.number ? ' · #' + esc(x.number) : '') + '<span class="dd-schips">' + ddPill(x.status === 'sent' ? 'Sent · due ' + fmt(x.due) : x.status.charAt(0).toUpperCase() + x.status.slice(1), invTone[x.status] || 'neutral') + (x.repeat === 'yearly' ? ddPill('Repeats yearly · next ' + fmt(x.next), 'info') : '') + '</span><small>' + esc((x.items || []).map(function (i) { return i.d; }).join(', ')) + ' · to ' + esc(x.email) + '</small><span class="dd-inva">' + (x.url ? '<a class="dd-hlink" href="' + esc(x.url) + '" target="_blank" rel="noopener">View</a>' : '') + (x.url ? '<button type="button" class="dd-hlink" data-copy="' + esc(x.url) + '">Copy link</button>' : '') + (x.status === 'draft' ? '<button type="button" class="dd-hlink" data-invact="send" data-inv="' + esc(x.id) + '">Send now</button>' : '') + (x.repeat === 'yearly' ? '<button type="button" class="dd-hlink" data-invact="stop" data-inv="' + esc(x.id) + '">Stop repeating</button>' : '') + (live ? '<button type="button" class="dd-hlink" data-invact="cancel" data-inv="' + esc(x.id) + '">' + (x.status === 'draft' ? 'Delete draft' : 'Cancel invoice') + '</button>' : '') + '</span></span><b>' + money2(x.amount).replace('.00', '') + '</b></div>';
		}).join('') + '</div>' : '';
		var pOpen = !!((S.payOpen || {})[c.id] || S.plog === c.id);
		var paysBox = card('k-pay' + (pOpen ? ' popen' : ''), '<span data-ptog="' + c.id + '" role="button" tabindex="0" aria-expanded="' + pOpen + '">Payments<span class="dd-atogi">' + lu('chevron-down', 14) + '</span></span>', pays.length ? String(pays.length) : '','<button type="button" class="dd-hlink" data-invnew="' + c.id + '">+ Invoice</button><button type="button" class="dd-hlink" data-plog="' + c.id + '">+ Log payment</button>',
			logf + invBox + (!full ? '<p class="dd-pempty">Loading…</p>' : pays.length ? (function () {
				// One-row timeline: a stamp per payment, oldest first, then what's still owed.
				var idx = pays.map(function (x, i) { return i; }).sort(function (a, b) { return String(pays[a].date || '') < String(pays[b].date || '') ? -1 : 1; }), bankEdit = '';
				var stamps = idx.map(function (i) {
					var x = pays[i], held = x.status === 'held', free = held ? new Date(Date.parse(String(x.date).slice(0, 10) + 'T12:00:00') + 5 * 864e5).toISOString().slice(0, 10) : '';
					var cls = held ? (free > DWDC.today ? 'pend' : 'ready') : (x.status && ['paid', 'held'].indexOf(x.status) < 0 ? 'other' : 'bank');
					var lab = cls === 'pend' ? 'Upwork · ' + fmt(free) : cls === 'ready' ? 'Ready to withdraw' : cls === 'other' ? esc(x.status) : 'In bank';
					if (S.pbank === c.id + ':' + i) { bankEdit = '<div class="dd-ptl-bf">' + bankChk(c.id, i, x) + '</div>'; }
					var tick = held ? '<label class="dd-ptl-bk" title="Tick when it reaches your bank"><input type="checkbox" data-pbank="' + c.id + ':' + i + '">In bank</label>' : '';
					return '<div class="dd-ptl-s ' + cls + '" title="' + esc([x.source, x.note].filter(Boolean).join(' · ')) + '"><i></i><b>' + money2(x.amount).replace('.00', '') + '</b><small>' + (x.date ? fmt(String(x.date).slice(0, 10)) : '—') + '</small><span>' + lab + '</span>' + tick + '<button type="button" class="dd-ptl-x" data-payrm="' + i + '" title="Remove payment" aria-label="Remove payment">' + lu('x', 12) + '</button></div>';
				}).join('');
				if (ow > 0) { stamps += '<div class="dd-ptl-s owed"><i></i><b>' + money(ow) + '</b><small>' + (c.deadline ? 'Due ' + fmt(c.deadline) : 'Still owed') + '</small><span>Owed</span></div>'; }
				else if (paid) { stamps += '<div class="dd-ptl-s done"><i></i><b>Paid</b><small>In full</small><span>Done</span></div>'; }
				return '<div class="dd-ptl">' + stamps + '</div>' + bankEdit;
			})() : '<div class="dd-payempty"><span>' + lu('credit-card', 18) + '</span><b>No payments logged yet</b>' + (foot ? '<small>' + foot + '</small>' : '') + '</div>'));
		var hosting = num(c.hosting) ? hostCard(c) : '';
		return '<div class="dd-pp">' + head + strip
			+ (S.edit ? '<div class="dd-pp-edit" id="pv3-edit">' + details + peopleCard(c) + '</div>' : '')
			+ '<div class="dd-pp-grid"><div class="dd-pp-col">'
				// Order: what Mike uses most first (staging + PinDrop), then build readiness, texts/emails, meetings; the rest closed below. No to-do boxes on projects.
				+ (st === 'leads' ? formBox : stgBox) + paysBox + (full && ['active', 'hold', 'limbo', 'leads'].indexOf(st) > -1 ? readyBox(c) : '') + (full ? '<div class="dd-mt2">' + textsBox(c) + mailBox('p' + c.id, c.email || (clientOf(c) || {}).email || '', c.id) + '</div>' + meetBox(c) : '') + sumBox + (st === 'leads' ? stgBox : formBox) + (accN ? accessBox(c) : '') + mkBox + (full ? assetsBox(c) : '') + (S.edit ? '' : '<div class="dd-pp-mob">' + details + '</div>') + '<div class="dd-tn">' + notesBox + '</div>' + '</div><div class="dd-pp-col side">' + (S.edit ? '' : '<div class="dd-pp-desk">' + details + '</div>') + zoomBox('p' + c.id, [c.id]) + (S.edit ? '' : contacts) + hosting + '</div></div></div>';
	}
	// Ready to build (ready.php): what's in hand, what's missing from the client, and open questions, before AI Instructions.
	function readyBox(c) {
		var R = c.ready;
		if (!R || !R.items) { return ''; }
		var I = R.items, miss = I.filter(function (x) { return x.state === 'missing'; }), have = I.length - miss.length;
		var Q = (R.questions && R.questions.list) || [], busy = (S.rdyBusy || {})[c.id];
		var op = (S.rdyOpen || {})[c.id]; if (op == null && pboxGet(c.id, 'ready') !== null) { op = !pboxGet(c.id, 'ready'); }
		var open = op == null ? false : op; // closed until opened (then remembered)
		var icon = { ok: lu('check', 14), missing: lu('alert-circle', 14), you: lu('user', 14) };
		var sum = miss.length ? '<b class="late">' + miss.length + ' missing</b>' : Q.length ? Q.length + ' question' + (Q.length === 1 ? '' : 's') : 'Everything’s in';
		return '<section class="dd-card dd-pc2 k-ready' + (open ? ' open' : ' shut') + '"><header class="dd-ntog" data-rdytog="' + c.id + '" role="button" tabindex="0" aria-expanded="' + open + '"><h2 class="dd-rdyh">' + (miss.length || Q.length ? '<i class="no">' + lu('x', 13) + '</i>Not ready to build' : '<i class="ok">' + lu('check', 13) + '</i>Ready to build') + '</h2><span class="sum">' + (miss.length || Q.length ? sum : 'Everything’s in') + '</span><span class="dd-sp"></span><span class="dd-tchev">' + lu('chevron-down', 16) + '</span></header>'
			+ (!open ? '' : '<div class="dd-rdy">' + I.map(function (x) {
				var act = x.state === 'missing' ? '<button type="button" class="dd-lnk sm" data-rdytick="' + c.id + ':' + x.key + ':1">Got it</button>' : x.note === 'Checked by hand' ? '<button type="button" class="dd-lnk sm mute" data-rdytick="' + c.id + ':' + x.key + ':0">Undo</button>' : '';
				return '<div class="dd-rdyr ' + x.state + '"><span class="dd-rdyi">' + icon[x.state] + '</span><span class="dd-rdyt"><b>' + esc(x.label) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : x.state === 'missing' ? '<small>Not received yet</small>' : '') + '</span>' + act + '</div>';
			}).join('') + '</div>'
			+ '<div class="dd-rdyq"><p class="dd-invh">Open questions' + (R.questions && R.questions.at ? ' <small>checked ' + fmt(String(R.questions.at).slice(0, 10)) + '</small>' : '') + '</p>'
			+ (Q.length ? '<ol>' + Q.map(function (q, i) { return '<li><span>' + esc(q) + '</span><button type="button" class="dd-ibtn sm" data-rdydrop="' + c.id + ':' + i + '" aria-label="Remove question" title="Settled: remove">' + lu('x', 13) + '</button></li>'; }).join('') + '</ol>' : '<p class="dd-help">' + (R.questions ? 'Nothing important left open.' : 'Claude reads the answers, calls, emails and notes and lists anything still unclear.') + '</p>')
			+ '<div class="dd-pbtns dd-rdybtns"><button type="button" class="dd-btn secondary sm" data-rdyq="' + c.id + '"' + (busy ? ' disabled' : '') + '>' + lu('zap', 13) + (busy ? 'Reading…' : R.questions ? 'Check again' : '<span class="dd-nomob">Find open questions</span><span class="dd-mobonly">Find questions</span>') + '</button>'
			+ (miss.length || Q.length ? '<button type="button" class="dd-btn primary sm" data-rdyemail="' + c.id + '">' + lu('mail', 13) + '<span class="dd-nomob">Email the client what’s missing</span><span class="dd-mobonly">Email what’s missing</span></button>' : '')
			+ '<button type="button" class="dd-btn primary sm" style="margin-left:auto" data-xport="' + c.id + '"' + ((S.xBusy || {})[c.id] ? ' disabled' : '') + ' title="One zip for Claude Code: design brief, instructions, onboarding answers, meeting transcripts, emails, texts and files">' + lu('download', 13) + ((S.xBusy || {})[c.id] ? 'Building the zip…' : 'AI Instructions') + '</button></div></div>') + '</section>';
	}
	function readySet(id, body) {
		return api('/contact/' + id + '/ready', 'POST', body).then(function (x) { if (S.full[id]) { S.full[id].ready = x; } render(); return x; });
	}
	function readyEmail(id) {
		var c = S.full[id] || contact(id);
		if (!c) { return; }
		var R = c.ready || {}, miss = (R.items || []).filter(function (x) { return x.state === 'missing'; }), Q = (R.questions && R.questions.list) || [];
		openEmail('', id);
		var first = S.modal.first;
		var text = 'Hi ' + (first || 'there') + ',\n\nBefore I start on the design, '
			+ (miss.length ? 'there are a few things I still need from you:\n\n' + miss.map(function (x) { return '• ' + x.ask; }).join('\n') + '\n\n' : '')
			+ (Q.length ? (miss.length ? 'And a few quick questions:\n\n' : 'I have a few quick questions:\n\n') + Q.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n') + '\n\n' : '')
			+ (c.drive ? 'You can upload files to your folder here: ' + c.drive + '\n\n' : '') + 'Thanks!';
		S.modal.vals = { subject: 'A few things before I start on ' + c.name, text: text };
		render(); focusIn('[name=text]');
	}
	// Onboarding answers as plain text, ready to paste into Claude.
	function onboardEntries(c) {
		var files = c.files || [], ob = files.filter(function (e) { return /onboard/i.test(e.form || ''); });
		return ob.length ? ob : files;
	}
	function onboardText(c) {
		var list = onboardEntries(c);
		if (!list.length) { return ''; }
		var lines = ['Client: ' + c.name];
		[c.person && 'Contact: ' + c.person, c.email && 'Email: ' + c.email, c.phone && 'Phone: ' + c.phone, site(c) && 'Website: ' + site(c)].forEach(function (x) { if (x) { lines.push(x); } });
		list.forEach(function (e) {
			lines.push('', '=== ' + (e.form || 'Form') + ' (' + fmt(e.date, true) + ') ===', '');
			(e.fields || []).forEach(function (x) { lines.push(x.label + ':', String(x.value).trim(), ''); });
		});
		// Instructions for Claude: watch for this client's emails every morning and do what they ask.
		var obEm = '';
		list.some(function (e) { return (e.fields || []).some(function (x) { var v = String(x.value || '').trim(); if (/e-?mail/i.test(x.label) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { obEm = v; return true; } return false; }); });
		obEm = obEm || c.email || '';
		var who = c.person || c.name;
		lines.push('', '=== Instructions for Claude ===', '',
			'Set up a scheduled task that runs every day at 4:00 AM Eastern (America/New_York) for this client.',
			'Each morning:',
			'1. Search my work Gmail for new emails from ' + (obEm || 'this client (use the email address in the onboarding answers above)') + ' (and anyone else at their domain) received since the last check.',
			'2. Read each one and do any work, changes or requests ' + who + ' asked for on their project (' + c.name + (site(c) ? ', ' + site(c) : '') + '), using the onboarding answers above as the project details.',
			'3. If something needs my decision, access I don’t have yet, a payment or a price change, don’t do it: add it to my Dream Desk to-do list and include it in my morning brief.',
			'4. Log what you did as a note on the project in Dream Desk, and draft a short reply to the client saying what was done (save it as a draft for me to review; don’t send it).',
			'5. If there are no new emails, do nothing.',
			'Keep running this every day until I tell you to stop or the project is marked completed.');
		return lines.join('\n').trim();
	}
	// Where the project came from, and (unless it came through Upwork) how they pay.
	var SOURCES = ['Upwork', 'Google Ads', 'Google', 'Referral', 'Reference', 'Repeat client', 'Website', 'Social media', 'Other'];
	var PAYS = ['Upwork', 'Stripe', 'PayPal', 'Zelle', 'Check', 'Cash', 'Bank transfer', 'Venmo', 'Other'];
	// Payment method colors: Upwork green, PayPal blue, Stripe bright blue.
	function payClass(m) { return m ? ' pm-' + String(m).toLowerCase().replace(/[^a-z]/g, '') : ''; }
	function sourceCard(c) {
		var opt = function (list, cur, ph) { return '<option value="">' + ph + '</option>' + list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; }).join(''); };
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Lead source &amp; payment</h2></div><div class="dwdc-srcrow">'
			+ '<label><span>Where they came from</span><select class="dwdc-sel' + payClass(c.lead_source === 'Upwork' ? 'Upwork' : '') + '" data-field="lead_source">' + opt(SOURCES, c.lead_source, 'Select a source…') + '</select></label>'
			+ '<label><span>How they pay</span><select class="dwdc-sel' + payClass(c.pay_method) + '" data-field="pay_method">' + opt(PAYS, c.pay_method, c.lead_source === 'Upwork' ? 'Through Upwork, or outside it?' : 'Select a payment method…') + '</select></label>'
			+ '</div></section>';
	}
	// Website access: email the client a secure form; show what they shared (logins decrypted on demand).
	function accessBox(c) {
		var A = (S.acc || {})[c.id];
		if (A === undefined) { S.acc = S.acc || {}; S.acc[c.id] = null; api('/contact/' + c.id + '/access').then(function (x) { S.acc[c.id] = x; render(); }).catch(function () {}); }
		var E = (A && A.entries) || [], how = { user: 'Added you as a user', 'new': 'Login made for you', main: 'Their main login' }, what = { hosting: 'Web hosting', domain: 'Domain', both: 'Hosting + domain', wordpress: 'WordPress admin' };
		var sent = c.access_sent || (A && A.sent);
		var rows = E.map(function (e) {
			var cp = function (v, lab) { return v ? '<div class="dd-acc-f"><small>' + lab + '</small><code>' + (lab === 'Password' ? '<span data-accpw>••••••••</span><span hidden>' + esc(v) + '</span>' : esc(v)) + '</code><button type="button" class="dd-btn ghost sm" data-copy="' + esc(v) + '">Copy</button>' + (lab === 'Password' ? '<button type="button" class="dd-btn ghost sm" data-accshow>Show</button>' : '') + '</div>' : ''; };
			return '<div class="dd-acc-e"><div class="dd-acc-h"><b>' + esc(e.prov) + '</b> ' + ddPill(what[e.what] || '', 'neutral') + ' ' + ddPill(how[e.how] || '', e.how === 'user' ? 'success' : 'info') + '<span class="dd-sp"></span><small>' + fmt(String(e.date).slice(0, 10)) + '</small><button type="button" class="dwdc-del" data-accdel="' + c.id + ':' + e.i + '" title="Delete this login">' + ic('x', 14) + '</button></div>'
				+ (e.url ? '<div class="dd-acc-f"><small>Login page</small><a href="' + esc(e.url) + '" target="_blank" rel="noopener">' + esc(e.url) + '</a></div>' : '') + cp(e.user, 'Username') + cp(e.pass, 'Password') + (e.notes ? '<p class="dd-acc-n">' + esc(e.notes) + '</p>' : '') + '</div>';
		}).join('');
		return '<section class="dd-card dd-pc2 k-acc"><header><h2>' + lu('lock', 16) + 'Website access</h2>' + (sent ? '<span class="sum">Requested ' + fmt(sent) + '</span>' : '') + '<span class="dd-sp"></span><a href="#" class="dd-hlink" data-access="' + c.id + '">' + (sent ? 'Send again' : 'Request access') + '</a></header>'
			+ '<div class="dd-acc">' + (rows || '<p class="dd-help">Email the client a secure form to add you as a user on their hosting or domain, or share a login. What they send shows up here, encrypted.</p>') + '</div></section>';
	}
	// Markup: open the workspace, paste the client's review link, and email it to them.
	function markupCard(c) {
		var em = c.email || ((clientOf(c) || {}).email) || '';
		return '<section class="dwdc-card pad dwdc-mkcard"><div class="dwdc-cardh"><h2>PinDrop review</h2><a class="dwdc-mklink" href="' + esc(DWDC.markupHome) + '" target="_blank" rel="noopener">' + ic('wp', 14) + 'Open PinDrop</a></div>'
			+ '<p class="dwdc-mutp">1. Open PinDrop and add the staging link. 2. Paste the review link PinDrop gives you below. 3. Email it to the client.</p>'
			+ '<form class="dwdc-markupf"><label><span>Client’s PinDrop review link</span><input name="markup" type="url" value="' + esc(c.markup) + '" placeholder="https://www.pindrop.page/s/…"></label>'
			+ (em ? '' : '<label><span>Client’s email</span><input name="email" type="email" placeholder="Needed to send the link"></label>')
			+ '<div class="dwdc-mkacts"><button class="dwdc-btn2">Save link</button>'
			+ (c.markup ? '<a class="dwdc-btn2" href="' + esc(url(c.markup)) + '" target="_blank" rel="noopener">Open their link</a>' : '')
			+ '<button type="button" class="dwdc-btn" data-mksend>' + ic('right', 14) + 'Email link to client</button></div>'
			+ (c.markup_sent ? '<p class="dwdc-mksent">' + ic('check', 14) + 'Sent to ' + esc(em) + ' on ' + fmt(c.markup_sent, true) + '</p>' : '')
			+ '</form></section>';
	}
	// "New" menu (Project / Client / Website Hosting): the toolbar's, also on the project page header.
	function newMenu() {
		var plus = ic('plus', 14), open = !!S.newOpen;
		return '<div class="dwdc-ph-menu' + (open ? ' open' : '') + '"><button class="dwdc-ph-btn outline" type="button" data-newmenu aria-haspopup="menu" aria-expanded="' + open + '">' + plus + 'New<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>'
			+ '<ul role="menu"><li><button role="menuitem" type="button" data-act="job">' + plus + 'Project</button></li><li><button role="menuitem" type="button" data-act="newclient">' + plus + 'Client</button></li><li><button role="menuitem" type="button" data-act="hosting">' + plus + 'Website Hosting</button></li></ul></div>';
	}
	// Project page toolbar: the onboarding answers buttons (in place of New / Log Payment).
	function obTools(id) {
		var c = S.full[id], list = c ? onboardEntries(c) : [];
		if (!list.length) { return ''; }
		var n = list.reduce(function (s, e) { return s + (e.fields || []).length; }, 0);
		return '<span class="pv2-obn">' + esc(list[0].form || 'Onboarding') + ' · ' + n + ' answers</span><button class="dwdc-ph-btn outline" type="button" data-copyob>' + ic('todo', 14) + 'Copy answers</button><button class="dwdc-ph-btn coral" type="button" data-viewob>' + ic('list', 14) + 'View answers</button>';
	}
	function onboardCard(c, full) {
		var list = full ? onboardEntries(c) : [], ob = list.some(function (e) { return /onboard/i.test(e.form || ''); });
		var n = list.reduce(function (s, e) { return s + (e.fields || []).length; }, 0);
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>' + (ob || !list.length ? 'Onboarding' : 'Form answers') + '</h2>' + (list.length ? '<span class="dwdc-cnt">' + n + ' answers</span>' : '') + '</div>'
			+ (!full ? '<p class="dwdc-mutp">Loading…</p>' : list.length
				? '<p class="dwdc-mutp">' + esc(list[0].form || 'Form') + ' · ' + fmt(list[0].date, true) + (list.length > 1 ? ' (+' + (list.length - 1) + ' more)' : '') + '</p><div class="dwdc-obbtns"><button class="dwdc-btn dwdc-copyob" data-copyob>' + ic('todo', 15) + 'Copy answers</button><button class="dwdc-btn2 dwdc-viewob" data-viewob>' + ic('list', 15) + 'View answers</button></div>'
				: '<p class="dwdc-mutp">No onboarding form from this client yet.</p>') + '</section>';
	}
	function peopleOf(c) {
		var list = (c.contacts || []).slice(), key = function (x) { return String(x.email || x.name || '').toLowerCase(); };
		var mk = String(c.email || c.person || '').toLowerCase();
		if ((c.person || c.email) && !list.some(function (x) { return key(x) === mk || (c.person && x.name === c.person && (!x.email || !c.email)); })) {
			list.unshift({ name: c.person || '', email: c.email || '', phone: c.phone || '', role: '' });
		}
		list.forEach(function (x) { x.main = !!mk && (key(x) === mk || (!c.email && x.name === c.person)); });
		list.sort(function (a, b) { return b.main - a.main; });
		return list;
	}
	function peopleCard(c, inner) {
		var ppl = peopleOf(c);
		var rows = ppl.map(function (x, i) {
			var bits = [x.email ? '<a href="mailto:' + esc(x.email) + '">' + esc(x.email) + '</a>' : '', x.phone ? '<a href="tel:' + esc(x.phone.replace(/[^\d+]/g, '')) + '">' + esc(x.phone) + '</a>' : ''].filter(Boolean).join('<i>·</i>');
			return '<li class="dwdc-ppl' + (x.main ? ' main' : '') + '"><div><b>' + esc(x.name || x.email) + '</b>' + (x.role ? '<em>' + esc(x.role) + '</em>' : '') + (bits ? '<span>' + bits + '</span>' : '') + '</div>'
				+ (x.main ? '<strong class="dwdc-mainpill">Main contact</strong>' : '<div class="dwdc-pplact"><button class="dwdc-btn2 sm" data-pplmain="' + i + '">Make main</button><button class="dwdc-lnk sm2" data-pplrm="' + i + '" title="Remove">Remove</button></div>') + '</li>';
		}).join('');
		var form = S.addPpl === c.id ? '<form class="dwdc-pplf"><input name="name" placeholder="Name"><input name="email" type="email" placeholder="Email"><input name="phone" placeholder="Phone"><input name="role" placeholder="Role (e.g. office manager)"><div class="dwdc-pplfa"><button type="button" class="dwdc-btn2" data-ppladd="0">Cancel</button><button class="dwdc-btn">Add contact</button></div></form>' : '';
		return (inner ? '<div class="dwdc-pplin dwdc-pplcard' + ((S.pplOpen || {})[c.id] || S.addPpl === c.id ? ' open' : '') + '"><div class="dwdc-cardh sub"><h3 data-ppltoggle="' + c.id + '" role="button" tabindex="0">' + ic('right', 13) + 'Contacts' + (ppl.length ? ' <span class="dwdc-cnt">' + ppl.length + '</span>' : '') : '<section class="dwdc-card pad dwdc-pplcard"><div class="dwdc-cardh"><h2>Contacts') + (!inner && ppl.length > 1 ? ' <span class="dwdc-cnt">' + ppl.length + '</span>' : '') + (inner ? '</h3>' : '</h2>') + '<button class="dwdc-lnk" data-ppladd="1">+ Add</button></div>'
			+ (ppl.length ? '<ul class="dwdc-ppll">' + rows + '</ul>' : '<p class="dwdc-mutp">No contacts yet.</p>')
			+ (ppl.length > 1 ? '<p class="dwdc-mutp sm">Everyone on this project’s emails. Pick who’s the main contact.</p>' : '') + form + (inner ? '</div>' : '</section>');
	}
	function savePeople(c, ppl, main) {
		var data = { contacts: ppl.map(function (x) { return { name: x.name, email: x.email, phone: x.phone, role: x.role }; }) };
		if (main) { data.person = main.name; data.email = main.email; data.phone = main.phone || ''; }
		return save(c.id, data, main ? (main.name || main.email) + ' is now the main contact' : 'Contacts saved').then(function (x) {
			var k = clientOf(c);
			if (main && k && S.contacts.filter(function (p) { return p.client === k.id; }).length === 1 && main.name) {
				return api('/client/' + k.id, 'POST', { name: main.name, email: main.email, phone: main.phone || k.phone }).then(reload).then(render);
			}
			return x;
		});
	}
	function linkify(t) {
		return esc(t).replace(/(https?:\/\/[^\s<]+)/g, function (u) { var d = u.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?#].*$/, ''); return '<a href="' + u + '" target="_blank" rel="noopener">' + d + ic('link', 12) + '</a>'; });
	}
	function answersHtml(fields) {
		var tiles = [], blocks = [];
		fields.forEach(function (x) {
			var v = String(x.value || '').trim(), lab = String(x.label || '');
			if (!v) { return; }
			var low = lab.toLowerCase(), lines = v.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
			if (/social|links?$/.test(low) || lines.every(function (l) { return /https?:\/\//.test(l); }) && lines.length > 1) {
				blocks.push('<section class="dwdc-ans"><h4>' + esc(lab) + '</h4><div class="dwdc-ans-chips">' + lines.map(function (l) {
					var mm = l.match(/^([^:]{2,24}):\s*(https?:\/\/\S+)/), u = mm ? mm[2] : (l.match(/https?:\/\/\S+/) || [''])[0], name = mm ? mm[1] : u.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?#].*$/, '');
					return u ? '<a class="dwdc-ans-chip" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(name) + ic('link', 12) + '</a>' : '<span class="dwdc-ans-chip">' + esc(l) + '</span>';
				}).join('') + '</div></section>');
				return;
			}
			if (v.length <= 60 && lines.length <= 2) {
				var val = /@/.test(v) && /email/.test(low) ? '<a href="mailto:' + esc(v) + '">' + esc(v) + '</a>'
					: /phone/.test(low) ? '<a href="tel:' + esc(v.replace(/[^\d+]/g, '')) + '">' + esc(v.replace(/^\+?1?(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3')) + '</a>'
					: lines.map(linkify).join('<br>');
				tiles.push('<div class="dwdc-ans-tile"><small>' + esc(lab) + '</small><b>' + val + '</b></div>');
				return;
			}
			// long answer: paragraphs; runs of short lines become a bullet list
			var html = '', run = [];
			var flush = function () { if (run.length > 1) { html += '<ul>' + run.map(function (l) { return '<li>' + linkify(l) + '</li>'; }).join('') + '</ul>'; } else if (run.length) { html += '<p>' + linkify(run[0]) + '</p>'; } run = []; };
			v.split(/\n\s*\n/).forEach(function (para) {
				var ls = para.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
				if (ls.length > 1 && ls[0].length < 40 && !/[.:]$/.test(ls[0]) && ls.slice(1).every(function (l) { return l.length < 90; })) { html += '<h5>' + esc(ls[0]) + '</h5>'; ls = ls.slice(1); }
				ls.forEach(function (l) { if (l.length < 90 && !/[.!?]$/.test(l)) { run.push(l); } else { flush(); html += '<p>' + linkify(l) + '</p>'; } });
				flush();
			});
			blocks.push('<section class="dwdc-ans"><h4>' + esc(lab) + '</h4><div class="dwdc-ans-body">' + html + '</div></section>');
		});
		return (tiles.length ? '<div class="dwdc-ans-grid">' + tiles.join('') + '</div>' : '') + blocks.join('');
	}
	function detailsCard(c, extra) {
		var row = function (k, v) { return '<dt>' + k + '</dt><dd>' + (v || '<span class="mut">—</span>') + '</dd>'; };
		var k = clientOf(c) || {}, em = c.email || k.email, ph = c.phone || k.phone;
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Details</h2><button class="dwdc-lnk" data-edit>Edit</button></div><dl class="dwdc-dl">'
			+ row('Main contact', esc(c.person || k.name)) + row('Email', em ? '<a href="mailto:' + esc(em) + '">' + esc(em) + '</a>' : '') + row('Phone', esc(ph))
			+ row('Company', esc(c.company)) + row('Website', site(c) ? '<a href="https://' + esc(site(c)) + '" target="_blank" rel="noopener">' + esc(site(c)) + '</a>' : '')
			+ row('Project', esc(c.job)) + '</dl>' + (extra || '') + '</section>';
	}
	function editCard(c) {
		var f = function (k, label, type, ph) { return '<label><span>' + label + '</span><input name="' + k + '" type="' + (type || 'text') + '" value="' + esc(c[k]) + '" placeholder="' + esc(ph || '') + '"></label>'; };
		return '<form class="dwdc-card pad dwdc-editf"><div class="dwdc-cardh"><h2>Edit details</h2></div><div class="dwdc-fgrid">'
			+ '<label class="wide"><span>Project title</span><input name="ptitle" value="' + esc(c.ptitle || '') + '" placeholder="' + esc(projTitleAuto(c)) + ' (automatic, from the website)"></label>'
			+ '<label class="wide"><span>Project type</span><select name="ptype" class="dwdc-sel">' + [['', 'Automatic (' + (c.ptype_now === 'custom' ? 'custom job' : 'website build') + ', from the form they filled out)'], ['build', 'Website build or redesign'], ['custom', 'Custom job: fixes, finishing, takeover, features']].map(function (o) { return '<option value="' + o[0] + '"' + ((c.ptype || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
			+ (clientOf(c) ? '<label><span>Client name</span><input name="client_name" value="' + esc(clientOf(c).name) + '" placeholder="The client this project belongs to"></label>' : '')
			+ f('name', 'Project / business name') + f('person', 'Contact person') + f('email', 'Email', 'email') + f('phone', 'Phone') + f('company', 'Company') + f('website', 'Website')
			+ '<label class="wide"><span>Project (current job)</span><input name="job" value="' + esc(c.job) + '" placeholder="e.g. Booking site redesign"></label>'
			+ '<label class="wide"><span>PinDrop review link</span><input name="markup" value="' + esc(c.markup) + '" placeholder="Paste the PinDrop review link"></label>'
			+ '<label class="wide"><span>Next step (shows on the job card)</span><input name="next" value="' + esc(c.next) + '" placeholder="e.g. Send wireframes Friday"></label>'
			+ f('price', 'Price ($)') + f('balance', 'Still owed ($)') + f('deadline', 'Due date', 'date') + f('source', 'Source', 'text', 'e.g. Referral, Upwork')
			+ f('hosting', 'Hosting ($/yr)') + f('renewal', 'Hosting renews', 'date') + f('billed', 'Paid on Upwork, lifetime ($)') + f('stripe', 'Paid by Stripe ($)') + f('paypal', 'Paid by PayPal ($)')
			+ '</div><div class="dwdc-farow"><button type="button" class="dwdc-lnk red" data-trash="' + c.id + '">Delete client</button><span><button type="button" class="dwdc-btn2" data-edit>Cancel</button><button class="dwdc-btn">Save</button></span></div></form>';
	}
	function jobsCard(c) {
		var all = (num(c.price) || c.job ? [{ title: c.job || 'Current job', price: c.price, date: c.list === 'active' || c.list === 'hold' || c.list === 'limbo' ? 'In progress' : (c.completed ? fmt(c.completed, true) : ''), cur: true }] : [])
			.concat((c.jobs || []).map(function (j, i) { return { title: j.title, price: j.price, date: j.date, i: i }; }).reverse());
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Jobs &amp; spend</h2><span class="dwdc-total">' + money(lifetime(c)) + ' total</span></div>'
			+ [['billed', 'Paid on Upwork'], ['stripe', 'Paid by Stripe'], ['paypal', 'Paid by PayPal']].filter(function (k) { return num(c[k[0]]); }).map(function (k) { return '<div class="dwdc-upw"><span>' + k[1] + '</span><b>' + money(c[k[0]]) + '</b></div>'; }).join('')
			+ ((c.payments || []).length ? '<details class="dwdc-pays"><summary>Payment history (' + c.payments.length + ')</summary><div>' + c.payments.map(function (x) {
				return '<div class="dwdc-pay"><span>' + fmt(x.date, true) + '<small>' + esc([x.source, x.ref, x.note].filter(Boolean).join(' · ')) + '</small></span><b class="' + (x.status === 'paid' ? 'green' : x.status === 'open' ? 'orange' : 'mut') + '">' + money(x.amount) + (x.status && x.status !== 'paid' ? ' <em>' + esc(x.status) + '</em>' : '') + '</b></div>';
			}).join('') + '</div></details>' : '')
			+ (all.length ? '<div class="dwdc-jobs">' + all.map(function (j) {
				return '<div class="dwdc-jobrow"><span><b>' + esc(j.title) + '</b>' + (j.date ? '<small>' + esc(j.date) + '</small>' : '') + '</span><strong>' + (num(j.price) ? money(j.price) : '—') + '</strong>'
					+ (j.cur ? '<i></i>' : '<button class="dwdc-del" data-del-job="' + j.i + '" title="Remove">' + ic('x', 14) + '</button>') + '</div>';
			}).join('') + '</div>' : '<p class="dwdc-mutp">No jobs logged yet.</p>')
			+ '<form class="dwdc-logjob"><input name="title" placeholder="Log an older job" required><input name="price" placeholder="$" inputmode="decimal"><input name="date" placeholder="When"><button class="dwdc-btn2">Log</button></form></section>';
	}
	/* ---------- hosting profile (one hosted website) ---------- */
	function hostPays(c) {
		var list = (c.payments || []).filter(function (x) { return x.status === 'paid' && /host|renew/i.test([x.note, x.ref].join(' ')); }).map(function (x) {
			return { date: x.date, amount: x.amount, by: x.source, what: x.note || x.ref || 'Hosting payment' };
		});
		(c.files || []).forEach(function (e) {
			if (!/hosting/i.test(e.form || '')) { return; }
			var ord = (e.fields || []).filter(function (f) { return f.id === 'order'; })[0];
			var amt = ord ? (String(ord.value).match(/\$([\d.,]+)/) || [])[1] : '';
			list.push({ date: e.date, amount: amt, by: 'WooCommerce', what: (e.form || 'Hosting order') + (ord ? ' · ' + String(ord.value).split(' ')[0] : '') });
		});
		return list.sort(function (a, b) { return (d(a.date) || 0) < (d(b.date) || 0) ? 1 : -1; });
	}
	function hostView(id) {
		var c = S.full[id] || contact(id);
		if (!c) { return '<div class="dwdc-card">' + emptyRow('Loading…') + '</div>'; }
		var full = !!S.full[id], k = clientOf(c), on = subActive(c), n = c.renewal ? daysTo(c.renewal) : null;
		var pays = full ? hostPays(c) : [], dom = site(c) || c.name;
		var st = on ? ['Auto-renew', 'blue', 'Charged automatically' + (c.sub.next ? ' · next ' + fmt(c.sub.next, true) : '')]
			: n === null ? ['No date', 'steel', 'Set the renewal date in Details']
			: n < 0 ? ['Overdue', 'deep', 'Was due ' + fmt(c.renewal, true)]
			: n <= 30 ? ['Due soon', 'blue', 'Due ' + fmt(c.renewal, true)]
			: ['Paid', 'navy', 'Paid through ' + fmt(c.renewal, true)];
		var btn = function (cls, attr, label) { return '<button class="dwdc-btn2 ' + cls + '" ' + attr + '>' + label + '</button>'; };
		return '<a class="dwdc-back" href="#hosting">' + ic('left', 14) + 'Back to hosting</a>'
			+ '<div class="dwdc-card dwdc-chead"><div class="dwdc-chead-t"><h2>' + esc(dom) + ' ' + pill(st[0], st[1]) + '</h2><p>'
			+ [k ? 'Client: <a href="#cl/' + k.id + '"><b>' + esc(k.name) + '</b></a>' : esc(c.person || ''), c.website ? '<a href="' + esc(url(c.website)) + '" target="_blank" rel="noopener">Visit site</a>' : '', '<a href="#client/' + c.id + '">Project: ' + esc(c.name) + '</a>'].filter(Boolean).join('<i>·</i>') + '</p></div>'
			+ '<div class="dwdc-chead-a">' + btn('', 'data-edit', S.edit ? 'Close edit' : 'Edit') + btn('solid navy', 'data-act="pay" data-project="' + c.id + '" data-renew="1"', 'Log renewal payment') + btn('danger', 'data-hostdel="' + c.id + '"', 'Delete hosting account') + '</div></div>'
			+ '<div class="dwdc-minis">' + mini('navy', 'Price', money(c.hosting) + ' / year')
			+ mini('deep', 'Years paid', pays.length || (on ? 1 : 0))
			+ '<div class="dwdc-mini"><small>Status</small><strong class="' + (n !== null && n < 0 && !on ? 'deep' : '') + '">' + esc(st[0]) + '</strong><span class="dwdc-mini-sub">' + esc(st[2]) + '</span></div></div>'
			+ '<div class="dwdc-two"><div class="dwdc-col">' + hostCard(c) + '</div><div class="dwdc-col">' + (S.edit ? editCard(c) : detailsCard(c)) + '</div></div>'
			+ '<section class="dwdc-card"><div class="dwdc-cardh pad2"><h2>Payments <span class="dwdc-cnt">' + pays.length + '</span></h2></div>'
			+ (!full ? emptyRow('Loading…') : pays.length ? '<div class="pad2">' + pays.map(function (x) {
				return '<div class="dwdc-pay"><span><b>' + fmt(x.date, true) + '</b><small>' + esc([x.what, x.by].filter(Boolean).join(' · ')) + '</small></span><b>' + (num(x.amount) ? money(x.amount) : '—') + '</b></div>';
			}).join('') + '</div>' : emptyRow('No hosting payments recorded yet. Payments through the website (Stripe/WooCommerce) show up here automatically, or use “Log renewal payment”.'))
			+ '</section>';
	}
	function hostCard(c) {
		var on = subActive(c), n = c.renewal ? daysTo(c.renewal) : null;
		var box = on
			? '<div class="dwdc-subbox ok"><span>' + ic('check', 18) + '</span><div><strong>Annual subscription active</strong><small>' + money(num(c.sub.amount) || c.hosting) + '/yr' + (c.sub.method ? ' · ' + esc(c.sub.method) : '') + (c.sub.next ? ' · next charge ' + fmt(c.sub.next, true) : '') + '</small></div></div>'
			: '<div class="dwdc-subbox no"><span>!</span><div><strong>No active subscription</strong><small>' + (c.sub ? 'Their subscription is ' + esc(c.sub.status) + '. ' : '') + (c.renewal ? (n < 0 ? 'Renewal was due ' : 'Renews ') + fmt(c.renewal, true) + '. ' : '') + 'Send a link to pay ' + money(c.hosting) + ' and turn on yearly auto-renew.</small></div></div>'
				+ '<form class="dwdc-payf">' + (c.email ? '' : '<input name="email" type="email" placeholder="Client’s email (needed to send the link)" required>')
				+ '<button class="dwdc-btn">' + ic('right', 14) + 'Email payment link</button><button type="button" class="dwdc-btn2" data-copy>Copy link</button></form>';
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Hosting</h2>' + (on ? pill('Auto-renew', 'green') : pill('Not on auto-pay', 'amber')) + '</div>' + box
			+ '<form class="dwdc-hostprice"><label><span>Price per year</span><span class="dwdc-pricein">$<input name="hosting" inputmode="decimal" value="' + esc(num(c.hosting) || '') + '"></span></label><label><span>Renews</span><input name="renewal" type="date" value="' + esc(c.renewal || '') + '"></label><button class="dwdc-btn2">Save</button></form>'
			+ '<p class="dwdc-mutp">The payment link charges this price and sets up a yearly subscription at the same amount.</p>'
			+ '<dl class="dwdc-dl">'
			+ (c.email ? '<dt>Payments</dt><dd><a href="' + esc(DWDC.orders + encodeURIComponent(c.email)) + '" target="_blank">View orders in WooCommerce</a></dd>' : '') + '</dl></section>';
	}
	// Notes: their own box near the top of every lead/project (add a note, see them all, newest first).
	function notesCard(c, full) {
		var notes = full ? (c.notes || []).slice().sort(function (a, b) { return (d(a.date) || 0) < (d(b.date) || 0) ? 1 : -1; }) : [];
		return '<section class="dwdc-card pad dwdc-notescard"><div class="dwdc-cardh"><h2>Notes</h2><span class="dwdc-cnt">' + notes.length + '</span></div>'
			+ '<form class="dwdc-notef"><textarea name="text" rows="3" placeholder="Add a note: what they need, call recap, budget, next step…" required></textarea><button class="dwdc-btn sm">Add note</button></form>'
			+ (full ? (notes.length ? '<div class="dwdc-notelist">' + notes.map(function (n) { return '<div class="dwdc-note"><p>' + esc(n.text).replace(/\n/g, '<br>') + '</p><time>' + fmt(n.date, true) + '</time></div>'; }).join('') + '</div>' : '<p class="dwdc-mutp">No notes yet.</p>') : '<p class="dwdc-mutp">Loading…</p>')
			+ '</section>';
	}
	function activityCard(c, full) {
		var items = [];
		if (full) {
			(c.files || []).forEach(function (e, i) { items.push({ date: e.date, tone: 'orange', title: (e.form || 'Form') + ' received', entry: e, open: false }); });
		}
		if (c.completed) { items.push({ date: c.completed, tone: 'green', title: 'Marked complete' }); }
		if (!imported(c)) { items.push({ date: c.created, tone: 'gray', title: 'Added to Dream Desk' + (c.source && !c.entry_count ? ' (' + c.source + ')' : '') }); }
		items.sort(function (a, b) { return (d(a.date) || 0) < (d(b.date) || 0) ? 1 : -1; });
		return '<section class="dwdc-card pad"><div class="dwdc-cardh"><h2>Activity</h2></div>'
			+ (full ? '' : '<p class="dwdc-mutp">Loading…</p>')
			+ '<ol class="dwdc-tl">' + items.map(function (it) {
				return '<li class="t-' + it.tone + '"><i></i><div>' + (it.entry
					? '<details' + (it.open ? ' open' : '') + '><summary>' + esc(it.title) + ' <span class="dwdc-view">View answers</span></summary><dl class="dwdc-qa">' + (it.entry.fields || []).map(function (x) { return '<dt>' + esc(x.label) + '</dt><dd>' + esc(x.value).replace(/\n/g, '<br>') + '</dd>'; }).join('') + '</dl></details>'
					: '<p class="' + (it.note ? 'note' : '') + '">' + esc(it.title).replace(/\n/g, '<br>') + '</p>') + '<time>' + fmt(it.date, true) + (it.note ? ' · note' : '') + '</time></div></li>';
			}).join('') + '</ol></section>';
	}

	/* ---------- modals: new lead, add job ---------- */
	function modal() {
		var m = S.modal;
		if (!m) { return ''; }
		var v = m.vals || {};
		var inp = function (k, label, ph, type, wide) { return '<label' + (wide ? ' class="wide"' : '') + '><span>' + label + '</span><input name="' + k + '" type="' + (type || 'text') + '" value="' + esc(v[k] || '') + '" placeholder="' + esc(ph || '') + '"></label>'; };
		var head = function (eb, a, b) { return '<button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button><p class="dwdc-eyebrow">' + eb + '</p><h2><span>' + a + '</span> <em>' + b + '</em></h2>'; };
		var body;
		if (m.type === 'dinner') {
			var Fd = S.fit, dm = Fd ? dinnerOn(Fd.plan, m.date) : null;
			if (!dm) { S.modal = null; return ''; }
			var host = String(dm.url || '').replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-dinm" role="dialog"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
				+ '<p class="dd-dinm-eb">' + lu('utensils', 15) + (m.date === DWDC.today ? 'Tonight’s dinner' : new Date(m.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })) + '</p><h2>' + esc(dm.name) + '</h2>'
				+ '<p class="dd-dinm-meta"><span>' + ic('clock', 14) + esc(dm.min) + ' min</span><span>' + lu('flame', 14) + esc(dm.mac) + '</span></p>'
				+ (dm.short ? '<p class="dd-dinm-sh">' + esc(dm.short) + '</p>' : '')
				+ '<h3>' + lu('cart', 16) + 'Ingredients</h3><ul class="dd-dinm-ing">' + (dm.ing || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'
				+ '<h3>' + lu('list-checks', 16) + 'Recipe</h3><ol class="dd-dinm-st">' + (dm.steps || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>'
				+ '<div class="dd-dinm-act">' + (dm.url ? '<a class="dd-btn secondary" href="' + esc(dm.url) + '" target="_blank" rel="noopener">' + lu('external-link', 15) + 'Full recipe on ' + esc(host) + '</a>' : '') + '<a class="dd-btn ghost" href="#fitness/meals" data-close-modal>' + lu('utensils', 15) + 'Meal plan</a></div></div>';
		}
		if (m.type === 'wins') {
			var wl = winsIn(m.from, m.to);
			var wbody = wl.length ? '<div class="dwdc-mo-sum"><span>Jobs<b>' + wl.length + '</b></span><span>Paid / price<b>' + money(winVal(wl)) + '</b></span></div>'
				+ wl.map(function (w) {
					return '<a class="dwdc-mo-r" href="#client/' + w.id + '" data-close-modal><span class="d">' + fmt(w.date) + '</span><span class="w"><b>' + esc(w.name) + '</b><small>' + esc([w.title, w.how].filter(Boolean).join(' · ')) + '</small></span><strong>' + (w.value ? money(w.value) : '—') + '</strong></a>';
				}).join('') : emptyRow('No jobs found in this period.');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Jobs won', esc(m.label), shortD(m.from) + (m.to !== m.from ? '–' + shortD(m.to) : '')) + wbody + '</div>';
		}
		if (m.type === 'ads') {
			var G2 = (S.ads || {}).google;
			if (!G2) { S.modal = { type: 'adsconnect' }; return modal(); }
			var dayL = function (d, i) { return i === 0 ? 'Today' : i === 1 ? 'Yesterday' : new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
			var days = (G2.daily || []).map(function (x, i) { return [dayL(x.date, i), x]; });
			var per = [['This week', G2.week], ['Last week', G2.lastweek], ['This month', G2.month], ['Last month', G2.lastmonth], ['Last 30 days', G2.last30]];
			var prow = function (l, x) { return '<div class="dwdc-arow"><span>' + l + '</span><strong>' + money(x.cost) + '</strong><em>' + x.clicks.toLocaleString() + '</em><em>' + (x.impr ? (x.clicks / x.impr * 100).toFixed(1) + '%' : '—') + '</em><em>' + (x.clicks ? money(x.cost / x.clicks) : '—') + '</em><em>' + (+x.conv).toFixed(x.conv % 1 ? 1 : 0) + '</em><em>' + (x.conv ? money(x.cost / x.conv) : '—') + '</em></div>'; };
			var ahead = '<div class="dwdc-arow head"><span></span><span>Spend</span><span>Clicks</span><span>CTR</span><span>Avg CPC</span><span>Conv.</span><span>Per conv.</span></div>';
			var camps = (G2.campaigns || []).slice().sort(function (a, b) { return b.cost - a.cost; });
			var crow = function (c) { return '<div class="dwdc-arow"><span><b>' + esc(c.name) + '</b><small>' + esc(String(c.status).toLowerCase()) + (c.budget ? ' · ' + money(c.budget) + '/day' : '') + '</small></span><strong>' + money(c.cost) + '</strong><em>' + c.clicks.toLocaleString() + '</em><em>' + (c.impr ? (c.clicks / c.impr * 100).toFixed(1) + '%' : '—') + '</em><em>' + (c.clicks ? money(c.cost / c.clicks) : '—') + '</em><em>' + (+c.conv).toFixed(c.conv % 1 ? 1 : 0) + '</em><em>' + (c.conv ? money(c.cost / c.conv) : '—') + '</em></div>'; };
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Advertising', 'Google', 'Ads')
				+ (days.length ? '<h3 class="dwdc-ch3">Last 7 days</h3>' + ahead + days.map(function (x) { return prow(x[0], x[1]); }).join('') + '<h3 class="dwdc-ch3">Totals</h3>' : '')
				+ ahead + per.map(function (x) { return prow(x[0], x[1]); }).join('')
				+ '<h3 class="dwdc-ch3">Campaigns this month</h3>' + (camps.length ? ahead.replace('<span></span>', '<span>Campaign</span>') + camps.map(crow).join('') : emptyRow('No campaign activity this month.'))
				+ '<p class="dwdc-wins-foot">' + esc(G2.account || 'Google Ads') + ' · updated ' + fmt(String(G2.at).slice(0, 10)) + ' ' + String(G2.at).slice(11, 16) + '. Conversions are the leads, calls and bookings the website reports to Google Ads.</p></div>';
		}
		if (m.type === 'adsconnect') {
			var steps = ['In Google Ads, open <b>Tools</b> (wrench icon) → <b>Bulk actions</b> → <b>Scripts</b>.', 'Click the blue <b>+</b> → <b>New script</b>. Name it <b>Dream Desk report</b>.', 'Delete what’s in the editor, then paste the script below (use <b>Copy script</b>).', 'Click <b>Authorize</b> and allow access (it only reads reports), then <b>Preview</b>. The log should end with <b>200</b>.', 'Click <b>Save</b>, close the editor, and in the <b>Frequency</b> column choose <b>Hourly</b>.'];
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Advertising', 'Connect', 'Google Ads')
				+ '<ol class="dwdc-adsteps">' + steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'
				+ (m.script ? '<textarea class="dwdc-adscript" readonly rows="10">' + esc(m.script) + '</textarea><div class="dwdc-farow end"><button type="button" class="dwdc-btn" data-adscopy>Copy script</button></div>' : emptyRow('Loading the script…'))
				+ '<p class="dwdc-wins-foot">The script runs inside your Google Ads account and only reads spend, clicks, impressions and conversions. It never changes campaigns or billing. Your numbers appear here within the hour.</p></div>';
		}
		if (m.type === 'meetconnect') {
			var msteps = ['Open <b>script.google.com</b> (signed in as mike@dreamwebdigital.com) and click <b>New project</b>. Name it <b>Dream Desk inbox</b> (or open your old <b>Dream Desk meetings</b> project and replace its code).', 'Delete what’s in the editor and paste the script below (use <b>Copy script</b>), then click <b>Save</b>.', 'In the function menu at the top choose <b>setup</b> and click <b>Run</b>. Allow access to your calendar and Gmail when Google asks (it only reads them).', 'The log should end with <b>200</b>. That’s it: it updates every 15 minutes from now on.'];
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Inbox', 'Connect', 'Google')
				+ '<ol class="dwdc-adsteps">' + msteps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'
				+ (m.script ? '<textarea class="dwdc-adscript" readonly rows="10">' + esc(m.script) + '</textarea><div class="dwdc-farow end"><button type="button" class="dwdc-btn" data-adscopy>Copy script</button></div>' : emptyRow('Loading the script…'))
				+ '<p class="dwdc-wins-foot">Every 15 minutes the script reads the next two weeks of your Google Calendar and the last 3 days of Upwork emails. Booked calls go on the lead, your Business to-dos and your Personal to-dos; Upwork interview invites and client messages become leads (or notes on the existing one); hires become active projects. It never changes your calendar or email.</p></div>';
		}
		if (m.type === 'billadd') { return billForm(m); }
		if (m.type === 'schedtask') { return schedTaskModal(m); }
		if (m.type === 'email') { return emailModal(m); } if (m.type === 'quote') { return quoteModal(m); }
		if (m.type === 'spend') { // Ad spend tile: Google Ads and Upwork Connects together
			var GS = (S.ads || {}).google, KS = (S.ads || {}).connects || {}, gm = GS ? GS.month.cost : 0, km = KS.month || 0;
			var gPart = '';
			if (GS) { S.modal = { type: 'ads' }; var am = modal(); S.modal = m; gPart = am.slice(am.indexOf('</h2>') + 5).replace(/<\/div>$/, ''); }
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Advertising', 'Ad', 'spend')
				+ '<div class="dd-spendsum"><div><span>Google Ads this month</span><b>' + (GS ? money(gm) : '—') + '</b></div><div><span>Upwork Connects this month</span><b>' + money(km) + '</b></div><div><span>Total</span><b>' + money(gm + km) + '</b></div></div>'
				+ '<h3 class="dwdc-ch3 dd-spendh">Google Ads</h3>' + (GS ? gPart : '<p class="dwdc-mutp">Google Ads isn’t connected. <button type="button" class="dwdc-lnk" data-adsconnect>Connect Google Ads</button></p>')
				+ '<h3 class="dwdc-ch3 dd-spendh">Upwork Connects</h3>' + connSpend() + '</div>';
		}
		if (m.type === 'invoice') {
			var iv = m.vals || {}, its = m.items && m.items.length ? m.items : [{ d: '', a: '' }];
			var itot = its.reduce(function (a, x) { return a + (parseFloat(x.a) || 0); }, 0);
			return '<div class="dwdc-overlay" data-close-modal></div><form class="dwdc-modal wide dd-invf" data-invform novalidate>' + head('Money', 'New', 'invoice')
				+ '<div class="dwdc-fgrid"><label><span>Send with</span><select name="via" class="dwdc-sel"><option value="stripe"' + (iv.via !== 'paypal' ? ' selected' : '') + '>Stripe</option><option value="paypal"' + (iv.via === 'paypal' ? ' selected' : '') + '>PayPal</option></select></label>'
				+ '<label><span>Due</span><select name="due" class="dwdc-sel">' + [['1', 'On receipt'], ['7', 'In 7 days'], ['14', 'In 14 days'], ['30', 'In 30 days']].map(function (o) { return '<option value="' + o[0] + '"' + (String(iv.due || '7') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
				+ '<label class="wide"><span>Repeat</span><select name="repeat" class="dwdc-sel"><option value=""' + (iv.repeat !== 'yearly' ? ' selected' : '') + '>Just once</option><option value="yearly"' + (iv.repeat === 'yearly' ? ' selected' : '') + '>Every year (e.g. hosting at a custom price)</option></select></label>'
				+ inp('email', 'Client email', 'name@example.com', 'email') + inp('name', 'Client name', 'Who it is addressed to')
				+ '<div class="wide dd-inv-items">' + its.map(function (x, i) { return '<div class="dd-inv-it"><label><span>' + (i ? 'Line ' + (i + 1) : 'What it is for') + '</span><input name="d" value="' + esc(x.d || '') + '" placeholder="e.g. Website design, 50% deposit"></label><label><span>Amount ($)</span><input name="a" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(x.a || '') + '" placeholder="0.00"></label>' + (its.length > 1 ? '<button type="button" class="dwdc-mx dd-inv-x" data-invdel="' + i + '" title="Remove this line" aria-label="Remove this line">' + ic('x', 16) + '</button>' : '<span></span>') + '</div>'; }).join('')
				+ '<div class="dd-inv-ft"><button type="button" class="dwdc-lnk" data-invadd>+ Add a line</button><span>Total <b data-invtot>' + money2(itot) + '</b></span></div></div>'
				+ '<label class="wide"><span>Note to the client (optional)</span><textarea name="memo" rows="2" placeholder="Shown on the invoice">' + esc(iv.memo || '') + '</textarea></label></div>'
				+ (m.err ? '<p class="dd-inv-err">' + esc(m.err) + '</p>' : '')
				+ '<p class="dwdc-mutp sm">' + (m.busy ? 'Working…' : 'The client gets the invoice by email from Stripe or PayPal and pays there. The payment is logged on this project when it arrives.') + '</p>'
				+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-invsave="draft"' + (m.busy ? ' disabled' : '') + '>Save as draft</button><button type="button" class="dwdc-btn" data-invsave="send"' + (m.busy ? ' disabled' : '') + '>Create and send</button></div></form>';
		}
		if (m.type === 'meettx') {
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide dd-sg-mod">' + head('Meeting', esc(m.title), '') + (m.text == null ? emptyRow('Loading the transcript…') : '<pre class="dd-mtx">' + esc(m.text) + '</pre>') + '</div>';
		}
		if (m.type === 'sgtx') {
			var SX = m.data, sxp = String(m.title).split(' · ');
			var sxb = !SX ? emptyRow('Loading…') : (SX.tx || []).length ? '<div class="dwdc-mo-sum"><span>Payments<b>' + (+SX.count || 0).toLocaleString() + '</b></span><span>Total<b>' + money(SX.total) + '</b></span></div>'
				+ SX.tx.map(function (x) { return '<div class="dd-sg-r"><div class="dd-sg-m"><b>' + esc(x.name) + '</b><small>' + fmt(x.date, true) + ' · ' + esc(x.cat) + ' · ' + esc(String(x.acct).replace(/^.*·\s*/, '')) + '</small></div><div class="dd-sg-v"><b>' + (x.amt > 0 ? '+' : '−') + money2(Math.abs(x.amt)) + '</b></div></div>'; }).join('')
				+ (SX.count > SX.tx.length ? '<p class="dwdc-mutp sm">Showing the latest ' + SX.tx.length + ' of ' + SX.count + '.</p>' : '') : emptyRow('No payments found.');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide dd-sg-mod">' + head(esc(sxp[0]), esc(sxp.slice(1).join(' · ')), '') + sxb + '</div>';
		}
		// Remove a payment: was it a duplicate (owed stays) or money that didn't come through (back to owed)?
			// Marked a workout done: write how it went (saved with that day's workout).
			if (m.type === 'fitlog') {
				var flD = new Date(m.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }), flV = ((S.fit && S.fit.state.recap) || {})[m.date] || '';
				return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-mindlog" role="dialog" aria-label="How did the workout go"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
					+ '<p class="dd-trvm-eb">' + lu('dumbbell', 15) + 'Workout · ' + esc(flD) + '</p><h2>How did it go? 💪</h2>'
					+ '<form data-fitlogform="' + esc(m.date) + '" class="dd-mindlog-f"><label>Notes<textarea name="note" rows="5" placeholder="Energy, what felt strong, what hurt, anything to change next time…">' + esc(flV) + '</textarea></label>'
					+ '<div class="dd-mindlog-b"><button type="button" class="dd-btn secondary" data-close-modal>Skip</button><button class="dd-btn primary">Save</button></div></form></div>';
			}
			// Ticked "Meditate" on a to-do list: log how long and a note for the session.
			if (m.type === 'mindlog') {
				var mlD = new Date(m.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
				return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-mindlog" role="dialog" aria-label="Log your meditation"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
					+ '<p class="dd-trvm-eb">' + lu('leaf', 15) + 'Meditation · ' + esc(mlD) + '</p><h2>Log your session 🙏</h2>'
					+ '<form data-mindform="' + esc(m.date) + '" class="dd-mindlog-f"><label>How long? (minutes)<input type="number" name="min" min="1" max="600" inputmode="numeric" placeholder="20" autofocus></label>'
					+ '<div class="dd-mindlog-q">' + [5, 10, 15, 20, 30, 45, 60].map(function (n) { return '<button type="button" class="dd-btn secondary sm" data-mindq="' + n + '">' + n + '</button>'; }).join('') + '</div>'
					+ '<label>Notes (optional)<textarea name="note" rows="4" placeholder="How did it go? What came up?"></textarea></label>'
					+ '<div class="dd-mindlog-b"><button type="button" class="dd-btn secondary" data-close-modal>Skip</button><button class="dd-btn primary">Save session</button></div></form></div>';
			}
			if (m.type === 'trvinfo') {
			var tv = ((S.pers || {}).todos || []).find(function (x) { return x.id === m.id; });
			if (!tv) { S.modal = null; return ''; }
			var isItem = /^trvi/.test(tv.id), nl = String(tv.note || '').split('\n'), tripName = nl.length > 1 ? nl.pop() : (isItem ? '' : nl.pop()), det = nl.join(' ').trim();
			var when = tv.due ? new Date(tv.due + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + (tv.time ? ' · ' + tv.time : '') : 'No date';
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-trvm" role="dialog"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
				+ '<p class="dd-trvm-eb">' + lu(isItem ? 'map' : 'circle-check', 15) + esc(tripName || 'Trip') + ' · ' + (isItem ? 'Itinerary' : 'Trip to-do') + '</p><h2>' + esc(tv.text) + '</h2>'
				+ '<p class="dd-trvm-when">' + lu('calendar', 15) + esc(when) + '</p>' + (det ? '<p class="dd-trvm-det">' + esc(det) + '</p>' : '')
				+ '<div class="dd-trvm-act"><button type="button" class="dwdc-btn" data-trvgo="' + (isItem ? 'tri-' + esc(tv.id.slice(4)) : 'trt-' + esc(tv.id.slice(4))) + '">' + lu('plane', 16) + (isItem ? 'Open in itinerary' : 'Open in trip to-dos') + '</button>'
				+ '<button type="button" class="dd-btn secondary" data-ptoggle="' + esc(tv.id) + '">' + (tv.done ? 'Mark not done' : 'Mark done') + '</button></div></div>';
		}
		if (m.type === 'zoom') {
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-zmodal" role="dialog"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>' + zoomBox('home') + '</div>';
		}
		if (m.type === 'trit') {
			var IT = m.it || {}, Gm2 = DWDC.gmail || {}, KI2 = { flight: 'plane', hotel: 'bed', transport: 'train', activity: 'map', food: 'utensils', other: 'calendar' }, KN = { flight: 'Flight', hotel: 'Stay', transport: 'Getting there', activity: 'Activity', food: 'Food', other: 'Plan' };
			var parts = String(IT.detail || '').split(/\s*·\s*/).filter(Boolean);
			var addr = IT.addr || (parts.filter(function (p) { return /\d{4}\s+\S|gate \d|vegen \d|veien \d|gata \d|street|road/i.test(p); })[0] || '');
			var acct = Gm2.personal || Gm2.work, q = IT.q || '';
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-trm" role="dialog"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
				+ '<p class="dd-trm-eb">' + lu(KI2[IT.kind] || 'calendar', 16) + esc(KN[IT.kind] || 'Plan') + '</p><h2>' + esc(IT.title || '') + '</h2>'
				+ '<dl class="dd-trm-dl"><div><dt>When</dt><dd>' + esc([IT.date ? trDay(IT.date) : '', IT.time || ''].filter(Boolean).join(' · ')) + '</dd></div>'
				+ (addr ? '<div><dt>Address</dt><dd><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(addr) + '">' + esc(addr) + '</a></dd></div>' : '')
				+ parts.concat(String(IT.more || '').split(/\n+/)).filter(function (p) { return p && (!addr || addr.indexOf(p) !== 0); }).map(function (p) { return '<div><dt></dt><dd>' + esc(p).replace(/(\+\d[\d ]{7,}\d)/g, function (n) { return '<a href="tel:' + n.replace(/ /g, '') + '">' + n + '</a>'; }) + '</dd></div>'; }).join('')
				+ (IT.src ? '<div><dt>From</dt><dd>' + esc(IT.src) + '</dd></div>' : '') + '</dl>'
				+ '<div class="dd-trm-act">' + (addr ? '<a class="dwdc-btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(addr) + '">' + lu('map', 16) + 'Directions</a>' : '')
				+ (q ? (/Android/i.test(navigator.userAgent)
					? '<a class="dwdc-btn' + (addr ? '2' : '') + '" data-copyq="' + esc(q) + '" href="intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.google.android.gm;end">' + lu('mail', 16) + 'Open Gmail app</a><p class="dd-help">Booking code <b>' + esc(q) + '</b> is copied when you tap. Paste it in Gmail search.</p>'
					: '<a class="dwdc-btn' + (addr ? '2' : '') + '" target="_blank" rel="noopener" href="https://mail.google.com/mail/' + (acct ? '?authuser=' + encodeURIComponent(acct) : '') + '#search/' + encodeURIComponent(q) + '">' + lu('mail', 16) + 'Open booking email</a>') : '')
				+ '<button type="button" class="dd-trm-del" data-tritrm="' + esc(IT.id) + '">' + lu('trash', 15) + 'Delete from itinerary</button></div></div>';
		}
		if (m.type === 'trfl') {
			var FI = ((S.travel || {}).finfo || {})[m.code] || {}, ff = m.f || {}, Gm = DWDC.gmail || {};
			var macct = FI.acct === 'work' ? Gm.work : (Gm.personal || Gm.work), oacct = macct === Gm.work ? Gm.personal : Gm.work;
			var mq = FI.q || (m.code ? '"' + m.code.replace(/^([A-Z]{2})/, '$1 ') + '" OR ' + m.code : 'flight');
			var murl = function (a) { return 'https://mail.google.com/mail/' + (a ? '?authuser=' + encodeURIComponent(a) : '') + '#search/' + encodeURIComponent(mq); };
			var leg = function (lab, code, city, when, nx) { return '<div class="dd-trm-leg"><small>' + lab + '</small><b>' + esc(code || '—') + '</b><span>' + esc(city || '') + '</span><em>' + (when ? esc(when) + (nx > 0 ? ' <sup class="dd-tr-nx">+' + nx + '</sup>' : '') : 'See booking email') + '</em></div>'; };
			var rows = [['Flight', (m.code || '').replace(/^([A-Z]{2})/, '$1 ')], ['Airline', FI.air], ['Seat', FI.seat], ['Booking ref', FI.ref], ['Booked on', FI.acct ? (FI.acct === 'work' ? 'Work Gmail' : 'Personal Gmail') : '']].filter(function (r) { return r[1]; });
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-trm" role="dialog"><button type="button" class="dwdc-mx" data-close-modal>' + ic('x', 20) + '</button>'
				+ '<p class="dd-trm-eb">' + lu('plane', 16) + esc(FI.air || 'Flight') + '</p><h2>' + esc(FI.from && FI.to ? FI.fromc + ' → ' + FI.toc : (ff.title || m.code || 'Flight')) + '</h2>'
				+ '<div class="dd-trm-legs">' + leg('Departs', FI.from, FI.fromc, FI.dep || (ff.date ? trDay(ff.date) + ' · ' + (ff.time || '') : '')) + '<span class="dd-trm-arr">' + lu('plane', 18) + '</span>' + leg('Arrives', FI.to, FI.toc, FI.arr, trNext(FI.dep, FI.arr)) + '</div>'
				+ '<dl class="dd-trm-dl">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>'
				+ '<p class="dd-help">Times are local at each airport.</p>'
				+ '<div class="dd-trm-act"><a class="dwdc-btn" target="_blank" rel="noopener" href="' + esc(murl(macct)) + '">' + lu('mail', 16) + 'Open booking email</a>' + (oacct ? '<a class="dd-trm-alt" target="_blank" rel="noopener" href="' + esc(murl(oacct)) + '">Not there? Search ' + (oacct === Gm.work ? 'work' : 'personal') + ' Gmail</a>' : '') + '</div></div>';
		}
		if (m.type === 'newlead') {
			var NL = S.newLeads || [], L0 = NL[0];
			if (!L0) { S.modal = null; return ''; }
			var tel = String(L0.phone || '').replace(/[^\d+]/g, '');
			return '<div class="dwdc-overlay dd-nl-ov"></div><div class="dwdc-modal dd-nl" role="alertdialog" aria-labelledby="dd-nl-h">'
				+ '<p class="dd-nl-eb">' + lu('alert-circle', 16) + 'New ' + esc((L0.form || 'quote').toLowerCase()) + ' from your website' + (NL.length > 1 ? ' · 1 of ' + NL.length : '') + '</p>'
				+ '<h2 id="dd-nl-h">' + esc(L0.name) + (L0.company ? ' <small>' + esc(L0.company) + '</small>' : '') + '</h2>'
				+ '<p class="dwdc-mutp">' + esc([L0.when ? 'Came in ' + fmt(String(L0.when).slice(0, 10)) + ' at ' + new Date(String(L0.when).replace(' ', 'T')).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '', String(L0.source || '').replace(/\s*·\s*[a-z0-9-]+-[a-z0-9-]+\s*·/i, ' ·')].filter(Boolean).join(' · ')) + (L0.mail === 'failed' ? ' · <b class="dd-nl-warn">the email about this lead failed to send</b>' : '') + '</p>'
				+ '<div class="dd-nl-act">' + (tel ? '<a class="dwdc-btn2 sm" href="tel:' + esc(tel) + '">Call ' + esc(tel.replace(/^\+?1?(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3')) + '</a>' : '') + (L0.email ? '<a class="dwdc-btn2 sm" href="mailto:' + esc(L0.email) + '">Email ' + esc(L0.email) + '</a>' : '') + '<a class="dwdc-btn2 sm" href="#client/' + L0.id + '" data-nlopen>Open the lead</a></div>'
				+ '<div class="dd-nl-ans">' + (L0.answers || []).map(function (a) { return '<div><span>' + esc(a[0]) + '</span><b>' + esc(a[1]) + '</b></div>'; }).join('') + '</div>'
				+ '<button type="button" class="dwdc-btn dd-nl-ok" data-nlack="' + L0.id + '">' + lu('circle-check', 16) + (/onboard/i.test(L0.form || '') ? 'I’ve reviewed this onboarding form' : 'I’ve reviewed this quote and contacted the customer') + '</button>'
				+ '<p class="dd-nl-foot">This keeps popping up until you click the button above.</p></div>';
		}
		if (m.type === 'payrm') {
				var rmc = S.full[m.id], rmp = rmc && (rmc.payments || [])[m.i];
				if (!rmp) { return ''; }
				return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dd-payrm">' + head('Remove payment', money2(rmp.amount).replace('.00', '') + ' · ' + esc(rmp.source || '') + ' · ' + fmt(String(rmp.date).slice(0, 10)), '')
					+ '<p class="dwdc-mutp">Why are you removing it? This decides whether ' + esc(rmc.name) + ' owes the money again.</p>'
					+ '<div class="dd-payrm-b"><button class="dwdc-btn" data-payrmgo="dup"><b>It’s a duplicate</b><small>Logged twice. What’s owed stays ' + money(rmc.balance || 0) + '.</small></button>'
					+ '<button class="dwdc-btn2" data-payrmgo="owed"><b>The money didn’t come in</b><small>Refunded, failed or logged by mistake. It goes back into what’s owed.</small></button></div></div>';
			}
			// Made this month: every payment behind the total (Upwork money that reached the bank, PayPal, Stripe).
		if (m.type === 'made') {
			var MD = S.madeM || { total: 0, items: [] }, mdIt = MD.items || [], mdMon = new Date(DWDC.today + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
			var mdSum = ['Upwork', 'PayPal', 'Stripe', 'Other'].filter(function (k) { return k !== 'Other' || num(MD[k]); }).map(function (k) { return '<span>' + k + '<b>' + money(MD[k] || 0) + '</b></span>'; }).join('');
			var mdRows = mdIt.map(function (x) {
				var pc = contact(x.id), who = pc ? (clientName(pc) || '') : '';
				return '<a class="dwdc-mo-r dd-mdr" href="#client/' + x.id + '" data-close-modal><span class="d">' + fmt(x.date) + '</span><span class="w"><b>' + esc(x.name) + '</b><small>' + esc([x.source + (x.source === 'Upwork' ? ' · in bank' : ''), who && who !== x.name ? who : '', x.note].filter(Boolean).join(' · ')) + '</small></span><b class="a">' + money2(x.amount).replace('.00', '') + '</b></a>';
			}).join('');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Money', 'Made in', mdMon)
				+ '<div class="dwdc-mo-sum"><span>Total<b>' + money(MD.total || 0) + '</b></span>' + mdSum + '</div>'
				+ (mdRows ? '<div class="dd-uplist">' + mdRows + '</div>' : emptyRow('Nothing in the bank yet this month.'))
				+ '<p class="dwdc-mutp">' + mdIt.length + ' payment' + (mdIt.length === 1 ? '' : 's') + '. Upwork counts once the money is in your bank (marked withdrawn), on the day it landed. Everything else (PayPal, Stripe, Zelle, check) counts on the day it was paid. Same total as Made in on the Money page.</p></div>';
		}
		if (m.type === 'connects') {
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Upwork', 'Connects', 'spending') + connSpend() + '<div class="dwdc-farow end"><a class="dwdc-btn2" href="#money" data-close-modal>Open in Money Stats</a></div></div>';
		}
		if (m.type === 'upmoney') {
			var US = upSnap();
			if (US) { // straight from Upwork: no project matching, nothing to tick
				var usI = (US.items || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
				var usC = US.checked ? new Date(US.checked) : null;
				// Each Upwork row is matched to the Dream Desk payment waiting in Upwork with the same amount (same client
				// name preferred), so "Mark withdrawn" can move it to In bank. No match: log it as a payment instead.
				var heldAll = upTotals().items.slice(), usedH = {};
				var nm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
				var matchH = function (x) {
					var cand = heldAll.filter(function (o) { var k = o.c.id + ':' + o.x.i; return !usedH[k] && Math.abs(num(o.x.amount) - num(x.amount)) < 1; });
					var cn = nm(x.client), best = cand.filter(function (o) { var t = nm([o.c.name, o.c.person, o.c.company, (clientOf(o.c) || {}).name].join(' ')); return cn && cn.split(' ').some(function (w) { return w.length > 2 && t.indexOf(w) > -1; }); })[0] || cand[0];
					if (best) { usedH[best.c.id + ':' + best.x.i] = 1; }
					return best;
				};
				var usL = usI.map(function (x, ix) {
					var h = matchH(x), k3 = h ? h.c.id + ':' + h.x.i : '';
					var act = S.upWdBusy === ix ? '<em class="dd-schip b">Saving…</em>' // one click: off this list for good (saved on the server); a matching Dream Desk payment waiting in Upwork moves to In bank
						: '<button type="button" class="dd-btn primary sm" data-upwd="' + ix + '" data-upheld="' + esc(k3) + '">' + lu('check', 13) + 'Mark withdrawn</button>'
						+ '<button type="button" class="dd-btn secondary sm" data-upnp="' + ix + '" data-upheld="' + esc(k3) + '" title="Take it off this list; if it’s logged on a project, it goes back to owed">Not pending</button>';
					return '<div class="dwdc-mo-r dd-upr dd-upr-s"><span class="d"><em class="dd-schip p">' + (x.date ? fmt(x.date) : 'Pending') + '</em></span><span class="w"><b>' + esc(x.client) + '</b><small>' + esc(x.job) + '</small></span><b class="a">' + money2(x.amount).replace('.00', '') + (h && paySeq(h.c, h.x.i) ? paySeq(h.c, h.x.i) : (/milestone\s*(\d+)/i.test(x.job || '') ? payNo(+(/milestone\s*(\d+)/i.exec(x.job)[1])) : '')) + '</b><span class="dd-upact">' + act + '</span></div>';
				}).join('');
				S.upSnapRows = usI;
				// Logged in Dream Desk since the last Upwork check (Upwork's list doesn't have them yet).
				var usX = upExtra(US), usXL = usX.map(function (o) {
					var k4 = o.c.id + ':' + o.x.i;
					var act = S.upXBusy === k4 ? '<em class="dd-schip b">Saving…</em>' : '<button type="button" class="dd-btn primary sm" data-upxwd="' + esc(k4) + '">' + lu('check', 13) + 'Mark withdrawn</button>'
						+ '<button type="button" class="dd-btn secondary sm" data-upnp="x" data-upheld="' + esc(k4) + '" title="Remove this payment; the amount goes back to owed on the project">Not pending</button>';
					return '<div class="dwdc-mo-r dd-upr dd-upr-s"><span class="d"><em class="dd-schip p">' + (o.x.free ? fmt(o.x.free) : 'Pending') + '</em></span><span class="w"><b>' + esc(o.c.name) + '</b><small>' + esc((clientName(o.c) && clientName(o.c) !== o.c.name ? clientName(o.c) + ' · ' : '') + 'added in Dream Desk ' + fmt(o.x.date)) + '</small></span><b class="a">' + money2(o.x.amount).replace('.00', '') + paySeq(o.c, o.x.i) + '</b><span class="dd-upact">' + act + '</span></div>';
				}).join('');
				var usPend = num(US.pending) + usX.reduce(function (a, o) { return a + num(o.x.amount); }, 0), usNext = usI.map(function (x) { return x.date; }).concat(usX.map(function (o) { return o.x.free; })).filter(Boolean).sort()[0];
				return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Money', 'In Upwork', money(usPend + num(US.available)))
					+ '<div class="dwdc-mo-sum"><span>Pending in Upwork<b>' + money(usPend) + '</b></span><span>Ready to withdraw<b>' + money(num(US.available)) + '</b></span>' + (usNext ? '<span>Next frees up<b>' + fmt(usNext) + '</b></span>' : '') + '<button type="button" class="dd-btn secondary sm dd-upaddb" data-upadd style="margin-left:auto">' + lu('plus', 14) + 'Add payment</button></div>'
					+ (usL || usXL ? '<div class="dd-uplist">' + usL + usXL + '</div>' : emptyRow('Nothing is pending in Upwork.'))
					+ '<p class="dwdc-mutp">Straight from Upwork’s Financial overview' + (usC && !isNaN(usC) ? ' · checked ' + usC.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + usC.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '') + '. Each date is when Upwork releases that payment. Payments you add here stay until you mark them withdrawn.</p></div>';
			}
			var UT = upTotals(), its = UT.items.slice().sort(function (a, b) { return a.x.free < b.x.free ? -1 : 1; });
			var urow = function (o) {
				var k2 = o.c.id + ':' + o.x.i, ready = o.x.free <= DWDC.today;
				return '<div class="dwdc-mo-r dd-upr"><span class="d">' + (ready ? '<em class="dd-schip a">Ready</em>' : '<em class="dd-schip p">' + fmt(o.x.free) + '</em>') + '</span><span class="w"><b><a href="#client/' + o.c.id + '" data-close-modal>' + esc(o.c.name) + '</a></b><small>Client paid ' + fmt(o.x.date) + (o.x.note ? ' · ' + esc(o.x.note) : '') + '</small></span><b class="a">' + money2(o.x.amount).replace('.00', '') + paySeq(o.c, o.x.i) + '</b>'
					+ (S.pbank === k2 ? bankChk(o.c.id, o.x.i, { source: 'Upwork', status: 'held' }) : '<label class="dd-bankchk"><input type="checkbox" data-pbank="' + k2 + '">In bank</label>') + '</div>';
			};
			var ubody = its.length ? '<div class="dwdc-mo-sum"><span>Pending in Upwork<b>' + money(UT.pend) + '</b></span><span>Ready to withdraw<b>' + money(UT.avail) + '</b></span>' + (UT.pnext ? '<span>Next frees up<b>' + fmt(UT.pnext) + '</b></span>' : '') + '</div>'
				+ '<div class="dd-uplist">' + its.map(urow).join('') + '</div><p class="dwdc-mutp">Tick <b>In bank</b> when you’ve transferred it. It then counts in Made in that month. Nothing moves on its own.</p>'
				: emptyRow('No client money is waiting in Upwork.');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Money', 'In Upwork', money(UT.pend + UT.avail)) + ubody + '</div>';
		}
		if (m.type === 'owed') {
			var ol = lsorted('owed', owingList().sort(function (a, b) { return num(b.balance) - num(a.balance); }));
			var pdep = pendDeposit(ol), pN = ol.filter(function (c) { return c.paymark === 'pending'; }).length;
			var obody = ol.length ? '<div class="dwdc-mo-sum"><span>Projects<b>' + ol.length + '</b></span><span>Total owed<b>' + money(owed(ol)) + '</b></span>' + (pdep ? '<span class="pend" title="Projects marked Pending: paid, waiting to be transferred to your bank (Upwork after its 10% fee)">Next deposit · ' + pN + ' pending<b>' + money(pdep) + '</b></span>' : '') + '</div>'
				+ '<div class="dd-owbar">' + sortSel('owed') + (sortMine('owed') ? '<small>Drag rows to put them in your order</small>' : '') + '</div><div class="dd-owlist"' + sortAttr('owed') + '>' + ol.map(function (c) {
					var k = clientOf(c), pm = c.paymark || '';
					var tb = function (v, label) { return '<button type="button" class="dwdc-btn2 sm' + (pm === v ? ' on-' + v : '') + '" data-owmark="' + c.id + '" data-v="' + (pm === v ? '' : v) + '">' + label + '</button>'; };
					return '<div class="dwdc-mo-r dwdc-owr" data-owgo="client/' + c.id + '" data-sid="' + c.id + '"><span class="d dd-owd"><span class="dd-flagw"><button type="button" class="dd-flag f-' + (c.flag || 'none') + '" data-owcycle="' + c.id + '" title="Click to change colour: green, yellow, red, none" aria-label="Colour mark: ' + (c.flag || 'none') + '"></button></span>' +(c.deadline ? '<span>Due ' + fmt(c.deadline) + '</span>' : '') + '</span><span class="w"><b>' + esc(c.name) + (pm === 'pending' ? ' <em class="dwdc-pendtag pending">Pending</em>' : '') + '</b><small>' + esc([k ? k.name : c.person, num(c.price) ? 'Price ' + money(c.price) : '', c.list === 'complete' ? 'Completed' : ''].filter(Boolean).join(' · ')) + '</small></span><strong>' + money(c.balance) + payNext(c) + '</strong>'
						+ '<span class="dwdc-owacts">' + tb('pending', 'Pending') + '<button type="button" class="dwdc-btn sm" data-owpaid="' + c.id + '">Paid</button></span></div>';
				}).join('') + '</div>' : emptyRow('Nothing is owed on open projects.');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Projects', 'Owed', money(owed(ol))) + obody + '</div>';
		}
		if (m.type === 'month') {
			var MNL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
			var yy = +m.ym.slice(0, 4), mo = +m.ym.slice(5, 7), title = MNL[mo - 1] + ' ' + yy;
			var shift = function (n) { var d = new Date(yy, mo - 1 + n, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); };
			var body;
			if (!m.rows) { body = emptyRow('Loading payments…'); }
			else if (!m.rows.length) { body = emptyRow('No payments this month.'); }
			else {
				var tot = m.rows.reduce(function (a, x) { return a + x.amount; }, 0);
				var groups = [['Upwork', 'upw', 'Upwork (after fees)'], ['Stripe', 'str', 'Stripe'], ['PayPal', 'ppl', 'PayPal'], ['Other', 'oth', 'Zelle, check & other']];
				body = '<div class="dwdc-mo-sum">' + groups.map(function (g) { var t = m.rows.filter(function (x) { return x.source === g[0]; }).reduce(function (a, x) { return a + x.amount; }, 0); return t ? '<span><i class="' + g[1] + '"></i>' + g[2] + '<b>' + money(t) + '</b></span>' : ''; }).join('') + '<span class="all">Total<b>' + money(tot) + '</b></span></div>'
					+ groups.map(function (g) {
						var list = m.rows.filter(function (x) { return x.source === g[0]; });
						if (!list.length) { return ''; }
						var t = list.reduce(function (a, x) { return a + x.amount; }, 0);
						return '<section class="dwdc-mo-g"><h4><i class="' + g[1] + '"></i>' + g[2] + '<small>' + list.length + ' payment' + (list.length === 1 ? '' : 's') + '</small><b>' + money(t) + '</b></h4>'
							+ list.map(function (x) {
								var pc = contact(x.pid), ptot = pc ? num(pc.price) : 0;
								var fin = pc && !x.refund && !num(pc.balance) && ptot && paidIn(pc) - Math.abs(x.amount) < ptot && (!pc.last_paid || String(x.date).slice(0, 10) >= String(pc.last_paid).slice(0, 10));
								return '<a class="dwdc-mo-r' + (x.refund ? ' ref' : '') + (ptot ? ' tot' : '') + '" href="#client/' + x.pid + '" data-close-modal><span class="d">' + fmt(x.date) + '</span><span class="w"><b>' + esc(x.client || x.project) + (fin ? ' <em class="dwdc-final">Final payment</em>' : '') + '</b><small>' + esc(x.project + (x.note ? ' · ' + x.note.replace(/ · after Upwork fee.*$/, '') : '') + (g[0] === 'Other' && x.method ? ' · ' + x.method : '')) + '</small></span><span class="a">' + (x.refund ? '−' : '') + money(Math.abs(x.amount)) + (ptot ? '<small>of ' + money(ptot) + ' project</small>' : '') + '</span></a>';
							}).join('') + '</section>';
					}).join('');
			}
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Payments', MNL[mo - 1], String(yy))
				+ '<div class="dwdc-mo-nav"><button class="dwdc-btn2 sm" data-month="' + shift(-1) + '">‹ ' + MNL[(mo + 10) % 12].slice(0, 3) + '</button><button class="dwdc-btn2 sm" data-month="' + shift(1) + '">' + MNL[mo % 12].slice(0, 3) + ' ›</button></div>'
				+ body + '</div>';
		}
		if (m.type === 'task') {
			var tk = S.tasks.find(function (x) { return x.id === m.id; });
			if (!tk) { S.modal = null; return ''; }
			var tc = tk.contact ? contact(tk.contact) : null, tcl = tc ? clientOf(tc) : null;
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dwdc-taskm">' + head(tk.done ? 'Completed to-do' : 'To-do', 'Edit', 'to-do')
				+ '<div class="dd-lanepick"><span>List</span><button type="button" class="on" aria-pressed="true">Work</button><button type="button" data-lanemove="w:' + tk.id + '" aria-pressed="false">Personal</button></div>'
				// Editable: text, due date (or none) and project.
				+ '<form class="dwdc-taskedit" data-tid="' + tk.id + '">'
				+ '<label class="dwdc-tel">To-do</label><textarea name="text" rows="2" required>' + esc(tk.text) + '</textarea>'
				+ '<div class="dwdc-terow"><div><label class="dwdc-tel">Due date</label><input type="date" name="due" value="' + esc(tk.due || '') + '"></div>'
				+ '<div><label class="dwdc-tel">Project</label><select name="contact"><option value="0">No project</option>' + S.contacts.filter(function (c) { return c && (['leads', 'active', 'hold', 'limbo'].indexOf(c.list) > -1 || c.id === tk.contact); }).sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { return '<option value="' + c.id + '"' + (c.id === tk.contact ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div></div>'
				+ (!tk.done && tk.due && tk.due < DWDC.today ? '<div class="dd-treset-row"><span>' + noDueBtn('w:' + tk.id, 'Overdue') + ' since ' + esc(fmt(tk.due)) + '</span>' + resetBtn('w:' + tk.id, 'sm') + '</div>' : '')
				+ '<div class="dwdc-tequick"><button type="button" data-tdue="0">Today</button><button type="button" data-tdue="1">Tomorrow</button><button type="button" data-tdue="7">Next week</button><button type="button" data-tdue="">No date</button></div>'
				+ '<div class="dwdc-farow end"><button class="dwdc-btn">Save changes</button></div></form>'
				+ '<dl class="dwdc-taskm-d">'
				+ (tc ? '<dt>Project</dt><dd><a href="#client/' + tc.id + '" data-close-modal>' + esc(tc.name) + '</a>' + (tcl ? ' · ' + esc(tcl.name) : '') + '</dd>' : '')
				+ '<dt>Added</dt><dd>' + (tk.created ? fmt(tk.created.slice(0, 10)) : '—') + '</dd>'
				+ (tk.done ? '<dt>Completed</dt><dd>' + (tk.done_at ? fmt(tk.done_at.slice(0, 10)) : 'Yes') + '</dd>' : '')
				+ '</dl><div class="dwdc-farow end"><button type="button" class="dwdc-btn2 danger" data-del-task="' + tk.id + '">Delete</button>'
				+ '<button type="button" class="dwdc-btn dwdc-tdone" data-toggle="' + tk.id + '">' + ic('check', 14) + (tk.done ? 'Mark not done' : 'Mark done') + '</button></div></div>';
		}
		if (m.type === 'paddtask') {
			var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
			var dfmt = function (t) { return t.due ? new Date(t.due + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (t.time ? ' · ' + t.time : '') : 'No date'; };
			var laneOf = function (t) { if (!m.smart) { return ''; } if (t.lane !== 'work') { return '<em class="dd-lane p">Personal</em>'; } var pc = t.project ? contact(+t.project) : null; return '<em class="dd-lane w">Work' + (pc ? ' · ' + esc(pc.name) : '') + '</em>'; };
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dwdc-addm">' + (m.smart ? head('To-dos', 'Add a task or', 'reminder') : head('Personal', 'Add a', 'task'))
				+ '<div class="dwdc-addlog">' + (m.msgs.length ? '' : '<p class="dwdc-addhi">' + (m.smart ? (m.listening ? '<b>Listening…</b> ' : '') + 'Just say what you need and when. I’ll put it on your work or personal list. For example: <i>“Remind me next Tuesday at 2 to call Sonia about the staging site”</i> or <i>“Oil change Saturday morning.”</i>' : 'Just say what you need to do and when. For example: <i>“Dentist next Tuesday at 3pm, bring the insurance card”</i> or <i>“Pay rent on the 1st and call Mom Sunday evening.”</i>') + '</p>')
				+ m.msgs.map(function (x) { return '<div class="dwdc-chat-m ' + x.role + '">' + esc(x.content) + '</div>'; }).join('')
				+ (m.busy ? '<div class="dwdc-chat-m assistant typing"><i></i><i></i><i></i></div>' : '') + '</div>'
				+ (m.tasks && m.tasks.length ? '<div class="dwdc-addprop"><p class="dwdc-lbl">Ready to add</p>' + m.tasks.map(function (t, i) { return '<div class="dwdc-addcard"><span class="dwdc-chk on">' + ic('check', 11) + '</span><div><b>' + esc(t.text) + '</b><small>' + laneOf(t) + esc(dfmt(t)) + (t.note ? ' · ' + esc(t.note) : '') + '</small></div><button type="button" data-ptrm="' + i + '" aria-label="Remove">' + ic('x', 13) + '</button></div>'; }).join('')
					+ '<button type="button" class="dwdc-btn coral full" data-ptconfirm>' + ic('check', 14) + 'Add ' + (m.tasks.length === 1 ? 'task' : m.tasks.length + ' tasks') + '</button><p class="dwdc-mutp sm">Want to change something? Just say it below.</p></div>' : '')
				+ '<div class="dwdc-addin">' + (SR ? '<button type="button" class="dwdc-mic' + (m.listening ? ' on' : '') + '" data-ptmic aria-label="Talk">' + ic('mic', 18) + '</button>' : '')
				+ '<textarea rows="1" data-ptdraft placeholder="' + (m.listening ? 'Listening…' : 'Type or tap the mic…') + '">' + esc(m.draft || '') + '</textarea><button type="button" class="dwdc-btn" data-ptsend aria-label="Send"' + (m.busy ? ' disabled' : '') + '>' + ic('right', 16) + '</button></div></div>';
		}
		if (m.type === 'pday') {
			var PD = S.pers || { todos: [], bills: [] }, day = m.day;
			var dayItems = PD.todos.filter(function (x) { return x.due === day; }).sort(function (a, b) {
				var tm = function (x) { if (!x.time) { return -1; } var q = /^(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(x.time) || [0, 0, 0]; return (+q[1] % 12 + (/p/i.test(q[3] || '') ? 12 : 0)) * 60 + +q[2]; };
				return tm(a) - tm(b);
			});
			var dayBills = PD.bills.filter(function (b) { var dd = new Date(day + 'T12:00:00'); if (b.freq === 'weekly') { return ((dd.getDay() + 6) % 7) + 1 === b.day; } if (b.freq === 'yearly' && b.month !== dd.getMonth() + 1) { return false; } return Math.min(b.day, new Date(dd.getFullYear(), dd.getMonth() + 1, 0).getDate()) === dd.getDate(); });
			var long = new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).split(', ');
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dwdc-daym">' + head(long[0], long[1].split(' ')[0], long[1].split(' ')[1] + (long[2] ? ', ' + long[2] : ''))
				+ (dayItems.length || dayBills.length ? '<div class="dwdc-daylist">' + dayItems.map(function (x) {
					return '<button type="button" class="dwdc-dayi ' + (x.gevent ? 'ev' : 'td') + (isFlight(x.text) ? ' flight' : '') + (x.done ? ' done' : '') + '" data-ptask="' + x.id + '"><span class="tm">' + esc(x.time || (x.gevent ? 'All day' : 'To-do')) + '</span><span class="tx"><b>' + esc(ptx(x.text)) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span>' + ic('right', 14) + '</button>';
				}).join('') + dayBills.map(function (b) {
					return '<a class="dwdc-dayi bill" href="#personal/bills" data-close-modal><span class="tm">Bill</span><span class="tx"><b>' + esc(b.name) + ' · ' + money(b.amount) + '</b><small>' + (b.autopay ? 'Autopay' : 'Pay manually') + '</small></span>' + ic('right', 14) + '</a>';
				}).join('') + '</div>' : emptyRow('Nothing on this day yet.'))
				+ '<form class="dwdc-ptadd daym" data-pform="pdayadd"><input type="hidden" name="due" value="' + day + '"><input name="text" placeholder="Add something on this day…" autocomplete="off" required><button class="dwdc-btn">' + ic('plus', 14) + 'Add</button></form></div>';
		}
		if (m.type === 'ptask') {
			var pt = ((S.pers || {}).todos || []).find(function (x) { return x.id === m.id; });
			if (!pt) { S.modal = null; return ''; }
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dwdc-taskm">' + head(pt.gevent ? 'Google Calendar' : pt.done ? 'Completed · Personal' : 'Personal to-do', pt.gevent ? 'Event' : 'Task', 'details')
				+ (pt.gevent ? '' : '<div class="dd-lanepick"><span>List</span><button type="button" data-lanemove="p:' + esc(pt.id) + '" aria-pressed="false">Work</button><button type="button" class="on" aria-pressed="true">Personal</button></div>')
				+ (pt.source ? '<p class="dwdc-mutp">From ' + esc(pt.source) + (pt.gevent ? ' · edits and deletes also update your Google Calendar' : pt.gtask ? ' · changes also update Google Tasks' : '') + '</p>' : '')
				+ (pt.gevent && isFlight(pt.text) ? flightMail(pt) : '')
				+ '<form class="dwdc-fgrid dwdc-pedit" data-pform="ptask"><input type="hidden" name="id" value="' + esc(pt.id) + '"><label class="wide"><span>' + (pt.gevent ? 'Event' : 'To-do') + '</span><input name="text" value="' + esc(pt.text) + '" required></label><label><span>' + (pt.gevent ? 'Date' : 'Due') + '</span><input type="date" name="due" value="' + esc(pt.due || '') + '"></label>'
				+ (pt.gevent ? '<label><span>Time</span><input name="time" value="' + esc(pt.time || '') + '" placeholder="All day, or e.g. 7:00 PM"></label>' : '')
				+ (pt.gevent ? '' : '<div class="wide dwdc-tagpick"><span>Category</span><input type="hidden" name="tag" value="' + esc(pt.tag || '') + '"><div>' + Object.keys(PTAGS).map(function (k) { return '<button type="button" class="t-' + k + (pt.tag === k ? ' on' : '') + '" data-tagpick="' + k + '">' + PTAGS[k] + '</button>'; }).join('') + '</div></div>')
				+ '<label class="wide"><span>Notes</span><textarea name="note" rows="4" placeholder="Anything to remember…">' + esc(pt.note || '') + '</textarea></label>'
				+ (!pt.done && !pt.gevent && pt.due && pt.due < DWDC.today ? '<div class="wide dd-treset-row"><span>' + noDueBtn('p:' + pt.id, 'Overdue') + ' since ' + esc(fmt(pt.due)) + '</span>' + resetBtn('p:' + pt.id, 'sm') + '</div>' : '')
				+ '<div class="dwdc-farow end wide"><button type="button" class="dwdc-btn2 danger" data-pdel="todos:' + pt.id + '">Delete</button><button type="button" class="dwdc-btn2" data-ptoggle="' + pt.id + '">' + (pt.done ? 'Mark not done' : 'Mark done') + '</button><button class="dwdc-btn">Save</button></div></form></div>';
		}
		if (m.type === 'csvremind') {
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal dwdc-csvm">' + head('Reminder', 'Update your', 'finances')
				+ '<p>It’s time to upload a fresh <b>Upwork CSV</b> so your Money Stats stay current.' + (DWDC.upLast ? ' Your last upload was <b>' + fmt(DWDC.upLast, true) + '</b>.' : '') + '</p>'
				+ '<ol><li>In Upwork, open <a href="https://www.upwork.com/nx/payments/reports/transaction-history" target="_blank" rel="noopener"><b>Reports → Transaction History</b></a>.</li><li>Pick the date range since your last upload and click <b>Download CSV</b>.</li><li>Add it under <b>Money Stats → Connections → Upwork</b>.</li></ol>'
				+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-csvsnooze>Remind me tomorrow</button><button type="button" class="dwdc-btn coral" data-csvgo>' + ic('plus', 14) + 'Upload CSV now</button></div></div>';
		}
		if (m.type === 'review') {
			var its = S.pending || [], off = m.off || {}, nOn = its.filter(function (x) { return !off[x.id]; }).length;
			var KIND = { new_project: ['New project', 'blue'], update: ['Update', 'deep'], completed: ['Completed', 'navy'], note: ['Check', 'steel'], email: ['Client email', 'deep'], markup: ['PinDrop link', 'deep'] };
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide dwdc-revm">' + head('Found in your email', 'Review', 'updates')
				+ '<p class="dwdc-mutp">Nothing is added until you approve it. Untick anything you don’t want.</p>'
				+ (its.length ? '<div class="dwdc-revlist">' + its.map(function (x) {
					var k = KIND[x.kind] || ['Update', 'deep'], on = !off[x.id];
					return '<div class="dwdc-revi' + (on ? ' on' : '') + '" data-revpick="' + x.id + '"><span class="dwdc-chk">' + ic('check', 12) + '</span><div><span class="dwdc-pill t-' + k[1] + '">' + k[0] + '</span><b>' + esc(x.title) + '</b>'
						+ '<ul>' + (x.lines || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul><small>' + esc(x.source || '') + '</small></div></div>';
				}).join('') + '</div>' : emptyRow('All caught up — nothing waiting for review.'))
				+ (its.length ? '<div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-revgo="dismiss"' + (m.busy ? ' disabled' : '') + '>Dismiss ' + nOn + '</button><button type="button" class="dwdc-btn" data-revgo="approve"' + (m.busy ? ' disabled' : '') + '>' + ic('check', 14) + 'Approve ' + nOn + '</button></div>' : '')
				+ '</div>';
		}
		if (m.type === 'app') {
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal">' + head('Dream Desk', 'Get the', 'app') + appModal()
				+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn" data-close-modal>Done</button></div></div>';
		}
		if (m.type === 'answers') {
			var oc = S.full[m.project] || {}, ents = onboardEntries(oc);
			return '<div class="dwdc-overlay" data-close-modal></div><div class="dwdc-modal wide">' + head('Onboarding', esc(oc.name || ''), 'answers')
				+ ents.map(function (e) { return '<p class="dwdc-mutp">' + esc(e.form || 'Form') + ' · ' + fmt(e.date, true) + '</p>' + answersHtml(e.fields || []); }).join('')
				+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn" data-copyob>' + ic('todo', 15) + 'Copy answers</button><button type="button" class="dwdc-btn2" data-close-modal>Close</button></div></div>';
		}
		if (m.type === 'pay') {
			var opts = S.contacts.filter(function (c) { return c.list !== 'archive'; }).sort(function (a, b) { return (isOpen(b) - isOpen(a)) || (num(b.balance) - num(a.balance)) || a.name.localeCompare(b.name); });
			body = '<form class="dwdc-modal dwdc-payform">' + head('Money', 'Log', 'payment') + '<div class="dwdc-fgrid">'
				+ '<label class="wide"><span>Project</span><select name="project" class="dwdc-sel" required><option value="">Choose a project…</option>' + opts.map(function (c) { return '<option value="' + c.id + '"' + (c.id === m.project ? ' selected' : '') + '>' + esc(c.name + (clientName(c) && clientName(c) !== c.name ? ' · ' + clientName(c) : '') + (num(c.balance) ? ' · ' + money(c.balance) + ' owed' : '')) + '</option>'; }).join('') + '</select></label>'
				+ inp('amount', 'Amount ($)', 'e.g. 1500') + '<label><span>Date</span><input name="date" type="date" value="' + esc(v.date || DWDC.today) + '"></label>'
				+ '<label><span>Paid by</span><select name="method" class="dwdc-sel">' + ['Stripe', 'PayPal', 'Zelle', 'Upwork', 'Check', 'Cash', 'Bank transfer', 'Venmo', 'Other'].map(function (o) { return '<option' + ((/^Upwork/.test(String(v.note || '')) || v.upstage) && o === 'Upwork' ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>'
				+ (function () { var upPre = /^Upwork/.test(String(v.note || '')), upHold = !!v.upstage; return '<label class="wide dd-upst"' + (upPre || upHold ? '' : ' hidden') + '><span>Where’s the money?</span><select name="stage" class="dwdc-sel"><option value="upwork">Client paid · in Upwork (5-day hold)</option><option value="bank"' + (upPre && !upHold ? ' selected' : '') + '>Already transferred to my bank</option></select></label>'; })()
				+ inp('note', 'Note', 'e.g. Deposit, final payment, hosting', '', false)
				+ '<label class="wide dwdc-chkl"><input type="checkbox" name="renew" value="1"' + (m.renew ? ' checked' : '') + '> This is a hosting renewal (moves the renewal date a year ahead)</label>'
				+ '</div><p class="dwdc-mutp">It’s added to the project’s payment history and taken off what they owe.</p><div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Log payment</button></div></form>';
		} else if (m.type === 'newclient') {
			body = '<form class="dwdc-modal dwdc-newclientf">' + head('Clients', 'New', 'client') + '<div class="dwdc-fgrid">'
				+ inp('name', 'Name', 'e.g. David Denninger', '', true) + inp('email', 'Email', '', 'email') + inp('phone', 'Phone') + inp('company', 'Company', '', '', true)
				+ '</div><div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Add client</button></div></form>';
		} else if (m.type === 'lead') {
			body = '<form class="dwdc-modal dwdc-leadform">' + head('Pipeline', 'New', 'lead') + '<div class="dwdc-fgrid">'
				+ inp('name', 'Name or business', 'e.g. Lakeside Dental', '', true) + inp('person', 'Contact person') + inp('email', 'Email', '', 'email') + inp('phone', 'Phone') + inp('company', 'Company')
				+ inp('source', 'Source', 'e.g. Referral, phone call, Upwork') + inp('website', 'Website') + inp('price', 'Estimated value ($)', 'e.g. 3500') + inp('followup', 'Follow up on', '', 'date')
				+ '<label class="wide"><span>Note</span><textarea name="note" rows="2" placeholder="What are they looking for?">' + esc(v.note || '') + '</textarea></label>'
				+ '</div><div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Add lead</button></div></form>';
		} else {
			var picked = m.client ? clientRec(m.client) : null, who, mv = m.type === 'move';
			if (picked) {
				var pp = projectsOf(picked.id);
				who = '<div class="dwdc-picked"><span><b>' + esc(picked.name) + '</b><small>' + esc([picked.email, pp.length + ' project' + (pp.length === 1 ? '' : 's')].filter(Boolean).join(' · ')) + '</small></span><button type="button" class="dwdc-lnk" data-unpick>Change</button></div>';
			} else if (m.newc) {
				who = '<div class="dwdc-fgrid">' + inp('client_name', 'Client’s name', 'e.g. David Denninger') + inp('email', 'Email', '', 'email') + inp('phone', 'Phone') + '</div>'
					+ '<button type="button" class="dwdc-lnk" data-oldc>' + ic('left', 14) + 'Pick an existing client instead</button>';
			} else if (m.invite && !mv) {
				who = '<div class="dwdc-invite"><p><b class="navy">New client.</b> Enter their email or phone number and send them the onboarding form. When they fill it out, their client profile and project are created automatically.</p>'
					+ '<label><span>Email or phone number</span><input name="invite_to" placeholder="name@business.com or (555) 555-5555" autocomplete="off" value="' + esc(v.invite_to || '') + '"></label>'
					+ (m.textMsg ? '<p>No email for a phone number, so text them this message:</p><textarea class="dwdc-sms" rows="4" readonly>' + esc(m.textMsg) + '</textarea><div class="dwdc-mkacts"><button type="button" class="dwdc-btn" data-copysms>Copy message</button><a class="dwdc-btn2" href="sms:' + esc((v.invite_to || '').replace(/[^\d+]/g, '')) + '?&body=' + encodeURIComponent(m.textMsg) + '">Open in Messages</a></div>'
						: '<button type="button" class="dwdc-btn wide" data-invite>' + ic('mail', 16) + 'Send them the onboarding form</button>' + obCopy())
					+ '</div><div class="dwdc-farow"><button type="button" class="dwdc-lnk" data-oldc>' + ic('left', 14) + 'Back to search</button><button type="button" class="dwdc-lnk" data-newc>Enter their details myself instead</button></div>';
			} else {
				who = '<label class="dwdc-search wide">' + ic('search', 16) + '<input class="dwdc-pick" placeholder="Start typing a client’s name, business or email…" autocomplete="off" value="' + esc(m.q || '') + '"></label><div class="dwdc-picks">' + pickList(m.q || '') + '</div>'
					+ (mv ? '<button type="button" class="dwdc-lnk" data-newc>' + ic('plus', 14) + 'New client</button>' : m.hosting ? '<button type="button" class="dwdc-btn2 wide" data-newc>' + ic('plus', 15) + 'Add new client</button>' : '<button type="button" class="dwdc-btn2 wide" data-newinvite>' + ic('plus', 15) + 'Add new client</button>');
			}
			if (mv) {
				var pj = contact(m.project);
				body = '<form class="dwdc-modal dwdc-moveform">' + head('Project', 'Change', 'client')
					+ '<p class="dwdc-mutp">Which client does <b>' + esc(pj ? pj.name : 'this project') + '</b> belong to?</p><h3 class="dwdc-mh">Client</h3>' + who
					+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Save</button></div></form>';
			} else {
				if (m.hosting) {
					var ny = new Date(DWDC.today + 'T12:00:00'); ny.setFullYear(ny.getFullYear() + 1);
					body = '<form class="dwdc-modal dwdc-hostform">' + head('Hosting', 'New website', 'hosting')
						+ '<h3 class="dwdc-mh">Client</h3>' + who
						+ (!picked && !m.newc ? '</form>' : '<h3 class="dwdc-mh">Website hosting</h3><div class="dwdc-fgrid">'
							+ inp('website', 'Website', 'e.g. denningerlaw.com', '', true) + inp('hosting', 'Price per year ($)', 'e.g. 250')
							+ '<label><span>Renews on</span><input name="renewal" type="date" value="' + esc(v.renewal || ny.toISOString().slice(0, 10)) + '"></label>'
							+ '<label class="wide dwdc-chkl"><input type="checkbox" name="sendlink" value="1"' + (v.sendlink ? ' checked' : '') + '> Email them the hosting payment link now</label>'
							+ '</div><div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Add website hosting</button></div></form>');
				} else {
				body = '<form class="dwdc-modal dwdc-jobform">' + head('New project', 'Add a', 'project')
					+ '<h3 class="dwdc-mh">Client</h3>' + who
					+ (!picked && !m.newc ? '</form>' : '<h3 class="dwdc-mh">The project</h3><div class="dwdc-fgrid">' + inp('name', 'Project name', 'The website or business, e.g. Denninger Law', '', true) + inp('title', 'What they hired you for', 'e.g. New website and logo', '', true)
					+ inp('price', 'Price ($)', '3000') + inp('balance', 'Still owed ($)', 'e.g. 1500 after deposit') + inp('deadline', 'Due date', '', 'date') + inp('website', 'Website', 'e.g. denningerlaw.com') + inp('next', 'Next step', 'e.g. Send wireframes', '', true) + '</div>'
					+ '<div class="dwdc-farow end"><button type="button" class="dwdc-btn2" data-close-modal>Cancel</button><button class="dwdc-btn">Add to active projects</button></div></form>');
				}
			}
		}
		return '<div class="dwdc-overlay" data-close-modal></div>' + body;
	}
	function pickList(q) {
		q = q.toLowerCase().trim();
		if (!q) { return ''; }
		var r = S.clients.filter(function (k) { return !q || [k.name, k.email, k.company, projectsOf(k.id).map(function (c) { return c.name; }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1; })
			.sort(function (a, b) { return a.name.localeCompare(b.name); }).slice(0, q ? 12 : 6);
		return r.length ? r.map(function (k) {
			var pp = projectsOf(k.id);
			return '<div class="dwdc-pickrow" data-pick="' + k.id + '"><span><b>' + esc(k.name) + '</b><small>' + esc([k.email, pp.map(function (c) { return c.name; }).slice(0, 3).join(', ')].filter(Boolean).join(' · ')) + '</small></span><em class="dwdc-cnt">' + pp.length + '</em></div>';
		}).join('') : '<div class="dwdc-none">No client matches “' + esc(q) + '”. Add them as a new client below.</div>';
	}
	function keepVals() {
		var f = app.querySelector('.dwdc-modal'); if (!f || !S.modal) { return; }
		S.modal.vals = S.modal.vals || {};
		new FormData(f).forEach(function (val, k) { S.modal.vals[k] = val; });
	}
	function focusIn(sel) { setTimeout(function () { var x = app.querySelector('.dwdc-modal ' + sel); if (x) { x.focus(); } }, 0); }

	/* ---------- events ---------- */
	/* ---------- drag to reorder (home Leads + Projects): mouse drag, or press-and-hold on touch ---------- */
	(function () {
		var D = null, eatClick = false;
		function pt(e) { var t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
		function begin(e) {
			var it = e.target.closest('[data-sort] [data-sid]');
			if (it && e.target.closest('select, input, textarea, button, label')) { return; }
			if (!it || (e.button !== undefined && e.button !== 0)) { return; }
			var p = pt(e);
			D = { it: it, list: it.closest('[data-sort]'), x: p.x, y: p.y, on: false, touch: !!e.touches };
			if (D.touch) { D.timer = setTimeout(function () { if (D) { start(); if (navigator.vibrate) { navigator.vibrate(15); } } }, 320); }
		}
		function start() { D.on = true; D.it.classList.add('dwdc-dragging'); D.list.classList.add('dwdc-sorting'); }
		function move(e) {
			if (!D) { return; }
			var p = pt(e);
			if (!D.on) {
				if (D.touch) { if (Math.abs(p.y - D.y) > 8 || Math.abs(p.x - D.x) > 8) { clearTimeout(D.timer); D = null; } return; }
				if (Math.abs(p.y - D.y) < 6) { return; }
				start();
			}
			e.preventDefault();
			if (D.list.hasAttribute('data-sortx')) {
				var conts = [].slice.call(app.querySelectorAll('[data-sort="' + D.list.getAttribute('data-sort') + '"][data-sortx]')), best = null, bd = 1e9;
				conts.forEach(function (cn) { var r = cn.closest('section').getBoundingClientRect(), dx = p.x < r.left ? r.left - p.x : p.x > r.right ? p.x - r.right : 0, dy = p.y < r.top ? r.top - p.y : p.y > r.bottom ? p.y - r.bottom : 0, d = dx * 3 + dy; if (d < bd) { bd = d; best = cn; } });
				if (best && best !== D.list) { D.list.classList.remove('dwdc-sorting'); D.list = best; best.classList.add('dwdc-sorting'); }
				app.querySelectorAll('.dd-dropt').forEach(function (x) { x.classList.remove('dd-dropt'); }); D.list.closest('section').classList.add('dd-dropt');
			}
			var sib = [].slice.call(D.list.querySelectorAll('[data-sid]')).filter(function (x) { return x !== D.it && !x.hasAttribute('data-mark'); });
			var before = null;
			for (var i = 0; i < sib.length; i++) { var r = sib[i].getBoundingClientRect(); if (p.y < r.top + r.height / 2) { before = sib[i]; break; } }
			if (before) { if (D.it.nextElementSibling !== before) { D.list.insertBefore(D.it, before); } } else if ((sib.length || D.list.hasAttribute('data-sortx')) && D.list.lastElementChild !== D.it) { D.list.appendChild(D.it); }
			var lr = D.list.getBoundingClientRect(); // nudge a scrolling list along
			if (p.y > lr.bottom - 24) { D.list.scrollTop += 10; } else if (p.y < lr.top + 24) { D.list.scrollTop -= 10; }
		}
		function end() {
			if (!D) { return; }
			clearTimeout(D.timer);
			if (D.on) {
				var key = D.list.getAttribute('data-sort'), ids = [].map.call(app.querySelectorAll('[data-sort="' + key + '"] [data-sid]'), function (x) { return +x.getAttribute('data-sid'); });
				D.it.classList.remove('dwdc-dragging'); D.list.classList.remove('dwdc-sorting'); app.querySelectorAll('.dd-dropt').forEach(function (x) { x.classList.remove('dd-dropt'); });
				S.order = S.order || {}; ids = ids.concat((S.order[key] || []).filter(function (x) { return ids.indexOf(x) < 0; })); S.order[key] = ids; eatClick = true; setTimeout(function () { eatClick = false; }, 400);
				if (key === 'active') { render(); }
				api('/home-order', 'POST', { key: key, ids: ids }).then(function () { toast('Order saved'); }).catch(fail);
			}
			D = null;
		}
		app.addEventListener('mousedown', function (e) { if (e.target.closest('[data-sort] [data-sid]') && !e.target.closest('select, input, textarea, button, label')) { e.preventDefault(); begin(e); } });
		document.addEventListener('mousemove', move);
		document.addEventListener('mouseup', end);
		app.addEventListener('touchstart', begin, { passive: true });
		document.addEventListener('touchmove', function (e) { if (D && D.on) { move(e); } else if (D) { move(e); } }, { passive: false });
		document.addEventListener('touchend', end);
		document.addEventListener('touchcancel', end);
		app.addEventListener('contextmenu', function (e) { if (D && D.touch) { e.preventDefault(); } });
		app.addEventListener('click', function (e) { if (eatClick && e.target.closest('[data-sort]')) { e.preventDefault(); e.stopPropagation(); eatClick = false; } }, true);
	})();
	app.addEventListener('click', function (e) {
		var t = e.target, el;
		if ((el = t.closest('[data-waitclear]'))) {
			e.preventDefault(); e.stopPropagation();
			var wid = +el.getAttribute('data-waitclear'); el.disabled = true;
			waitSet(wid, 'clear').then(function () { undoToast('Marked as answered', function () { waitSet(wid, 'undo').catch(fail); }); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-followup]'))) { e.preventDefault(); e.stopPropagation(); openFollowUp(+el.getAttribute('data-followup')); return; }
		if ((el = t.closest('[data-rdytog]'))) { var rtid = el.getAttribute('data-rdytog'), rc = S.full[rtid] || {}, rmiss = ((rc.ready && rc.ready.items) || []).some(function (x) { return x.state === 'missing'; }) || !!(rc.ready && rc.ready.questions && rc.ready.questions.list && rc.ready.questions.list.length); S.rdyOpen = S.rdyOpen || {}; S.rdyOpen[rtid] = el.getAttribute('aria-expanded') !== 'true'; pboxSet(rtid, 'ready', !S.rdyOpen[rtid]); render(); return; }
		if ((el = t.closest('[data-rdytick]'))) { var rk = el.getAttribute('data-rdytick').split(':'); el.disabled = true; readySet(+rk[0], { act: 'tick', key: rk[1], on: rk[2] === '1' }).catch(function (er) { el.disabled = false; fail(er); }); return; }
		if ((el = t.closest('[data-rdydrop]'))) { var rd = el.getAttribute('data-rdydrop').split(':'), rq = ((S.full[rd[0]] || {}).ready || {}).questions; if (rq && rq.list) { readySet(+rd[0], { act: 'dropq', q: rq.list[+rd[1]] }).catch(fail); } return; }
		if ((el = t.closest('[data-rdyq]'))) { var rqid = +el.getAttribute('data-rdyq'); S.rdyBusy = S.rdyBusy || {}; S.rdyBusy[rqid] = 1; S.rdyOpen = S.rdyOpen || {}; S.rdyOpen[rqid] = true; render(); readySet(rqid, { act: 'questions' }).then(function (x) { S.rdyBusy[rqid] = 0; render(); toast(x.questions && x.questions.list && x.questions.list.length ? x.questions.list.length + ' open question' + (x.questions.list.length === 1 ? '' : 's') + ' found' : 'Nothing important left open'); }).catch(function (er) { S.rdyBusy[rqid] = 0; render(); fail(er); }); return; }
		if ((el = t.closest('[data-rdyemail]'))) { readyEmail(+el.getAttribute('data-rdyemail')); return; }
		if ((el = t.closest('[data-healthtog]'))) { S.healthOpen = !S.healthOpen; render(); return; }
		if ((el = t.closest('[data-mbtog]')) && window.innerWidth < 768) { var mbk = el.getAttribute('data-mbtog'); S.mailBoxOpen = S.mailBoxOpen || {}; S.mailBoxOpen[mbk] = !S.mailBoxOpen[mbk]; render(); return; }
		if ((el = t.closest('[data-ptog]')) && window.innerWidth < 768) { var ptid = el.getAttribute('data-ptog'); S.payOpen = S.payOpen || {}; S.payOpen[ptid] = !S.payOpen[ptid]; if (!S.payOpen[ptid] && String(S.plog) === ptid) { S.plog = 0; } render(); return; }
		if ((el = t.closest('[data-atog]'))) { var atid = el.getAttribute('data-atog'), aWas = el.getAttribute('aria-expanded') === 'true'; S.assetOpen = S.assetOpen || {}; S.assetOpen[atid] = !aWas; pboxSet(atid, 'assets', aWas); render(); return; }
		if ((el = t.closest('[data-sumtog]'))) { var stid = el.getAttribute('data-sumtog'); S.sumOpen = S.sumOpen || {}; S.sumOpen[stid] = !S.sumOpen[stid]; render(); return; }
		if ((el = t.closest('[data-dettog]'))) { var dtid = el.getAttribute('data-dettog'); S.detOpen = S.detOpen || {}; S.detOpen[dtid] = !S.detOpen[dtid]; render(); return; }
		if ((el = t.closest('[data-taxsave]'))) {
			var tpct = app.querySelector('[data-taxpct]'), tpaid = app.querySelector('[data-taxpaid]'), tcal = app.querySelector('[data-taxcal]');
			var taccts = [].map.call(app.querySelectorAll('[data-taxacct]:checked'), function (x) { return x.value; });
			el.disabled = true;
			api('/tax', 'POST', { pct: tpct ? tpct.value : 25, paid: tpaid ? tpaid.value || 0 : 0, acct: taccts, cal: !!(tcal && tcal.checked) }).then(function (x) { S.tax = x; render(); toast('Tax settings saved' + (x.added_dates ? ' · ' + x.added_dates + ' due date' + (x.added_dates === 1 ? '' : 's') + ' added to your to-dos' : '')); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-taxcsv]'))) {
			var ty2 = el.getAttribute('data-taxcsv'), tlab = el.innerHTML; el.disabled = true; el.textContent = 'Building…';
			api('/tax-export?year=' + ty2).then(function (x) {
				var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x.csv], { type: 'text/csv' })); a.download = x.name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
				el.disabled = false; el.innerHTML = tlab; toast('Downloaded ' + x.name);
			}).catch(function (er) { el.disabled = false; el.innerHTML = tlab; fail(er); });
			return;
		}
		if ((el = t.closest('[data-ckgo]'))) { S.ckOpen = el.getAttribute('data-ckgo'); if (location.hash === '#fitness/progress') { render(); } else { location.hash = 'fitness/progress'; } setTimeout(function () { var f = document.querySelector('[data-ckform]'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 400); return; }
		if ((el = t.closest('[data-fitlogedit]'))) { fitLogOpen(el.getAttribute('data-fitlogedit')); return; }
		if ((el = t.closest('[data-fitphase]'))) { if (S.fit) { S.fit.state.phase = el.getAttribute('data-fitphase'); render(); } fitPost({ phase: el.getAttribute('data-fitphase') }); return; }
		if ((el = t.closest('[data-fitdone]'))) { var fdd = el.getAttribute('data-fitdone'), fon = !(S.fit && S.fit.state.done && S.fit.state.done[fdd]); if (S.fit) { if (!S.fit.state.done || Array.isArray(S.fit.state.done)) { S.fit.state.done = {}; } if (fon) { S.fit.state.done[fdd] = 1; } else { delete S.fit.state.done[fdd]; } render(); } fitPost({ done: fdd, on: fon ? 1 : 0 }); if (fon) { fitLogOpen(fdd); } return; }
		if ((el = t.closest('[data-fitalt]'))) { // switch machine: that day's sets and note move to the other machine's history
			var amk = el.getAttribute('data-fitalt'), adt = el.getAttribute('data-fitdate'), aL = S.fit.state.log, aex = null;
			S.fit.plan.workouts.forEach(function (w) { w.ex.forEach(function (x) { if (fitKey(x[0]) === amk && x[3]) { aex = x; } }); });
			if (!aex) { return; }
			var acur = fitActive(aex, adt, aL), anew = acur.usingAlt ? { name: aex[0], key: fitKey(aex[0]) } : { name: aex[3], key: fitKey(aex[3]) };
			S.fitAlt = S.fitAlt || {}; S.fitAlt[adt + '|' + amk] = acur.usingAlt ? 'main' : 'alt';
			if (fitHas(aL, adt, acur.key)) { var mv = aL[adt][acur.key]; fitWrite('log|' + adt + '|' + anew.key, { log: adt, ex: anew.name, k: anew.key, s: mv.s, n: mv.n }); fitWrite('log|' + adt + '|' + acur.key, { log: adt, ex: acur.name, k: acur.key, s: [], n: '' }); fitFlush(); }
			render(); return; }
		if ((el = t.closest('[data-mtpre]'))) { clearInterval(MT.t); MT.run = false; MT.len = MT.left = +el.getAttribute('data-mtpre') * 60; [].forEach.call(document.querySelectorAll('[data-mtpre]'), function (b) { b.classList.toggle('on', b === el); }); mtPaint(); return; }
		if (t.closest('[data-mtgo]')) { if (MT.run) { clearInterval(MT.t); MT.run = false; MT.len = MT.len; MT.pausedLeft = MT.left; } else { if (MT.left <= 0) { MT.left = MT.len; } MT.start = Date.now() - (MT.len - MT.left) * 1000; MT.run = true; clearInterval(MT.t); MT.t = setInterval(mtTick, 250); } mtPaint(); return; }
		if (t.closest('[data-mtreset]')) { var el2 = MT.len - MT.left; clearInterval(MT.t); MT.run = false; if (el2 >= 60) { mtFill(Math.round(el2 / 60)); } MT.left = MT.len; mtPaint(); return; }
		if ((el = t.closest('[data-rvhide]'))) { S.revHideDone = !S.revHideDone; render(); return; }
		if ((el = t.closest('[data-rvdone]'))) { var rc = S.contacts.filter(function (x) { return String(x.id) === el.getAttribute('data-rvdone'); })[0]; if (rc) { var on = !revDone(rc), was = rc.review_done; rc.review_done = on ? DWDC.today : 'no'; render(); api('/contact/' + rc.id + '/review-done', 'POST', { done: on ? 1 : 0 }).then(function (x) { rc.review_done = x.review_done; render(); }).catch(function (er) { rc.review_done = was; render(); fail(er); }); } return; }
		if ((el = t.closest('[data-mindrvedit]'))) { S.mindRvEdit = el.getAttribute('data-mindrvedit') !== '0'; render(); return; }
		if ((el = t.closest('[data-txtopen]'))) { S.txtOpen = S.txtOpen || {}; S.txtOpen[el.getAttribute('data-txtopen')] = 1; render(); setTimeout(function () { var ti = document.querySelector('[data-txtin="' + el.getAttribute('data-txtopen') + '"]'); if (ti) { ti.focus(); } }, 50); return; }
		if ((el = t.closest('[data-mindq]'))) { var mqi = el.closest('form').querySelector('[name=min]'); mqi.value = el.getAttribute('data-mindq'); [].forEach.call(el.parentNode.children, function (b) { b.classList.toggle('primary', b === el); b.classList.toggle('secondary', b !== el); }); return; }
		if ((el = t.closest('[data-mindrm]'))) { if (confirm('Remove this session and its note?')) { api('/mindfulness', 'POST', { date: el.getAttribute('data-mindrm'), remove: 1 }).then(function (x) { S.mind = x; S.mindAt = Date.now(); render(); api('/personal').then(function (d) { S.pers = d; render(); }).catch(function () {}); toast('Session removed'); }).catch(fail); } return; }
		if ((el = t.closest('[data-fitusew]'))) { var ubox = el.closest('.dd-fit-log'); [].forEach.call(ubox.querySelectorAll('[name=w]'), function (i) { if (i.value === '') { i.value = el.getAttribute('data-fitusew'); } }); fitSave(ubox, true); return; }
		if (t.closest('[data-fitbodyall]')) { S.fitBodyAll = !S.fitBodyAll; render(); return; }
		if (t.closest('[data-fitgclear]')) { fitPost({ grocClear: 1 }); return; }
		if ((el = t.closest('[data-fitbodydel]'))) { fitPost({ body: el.getAttribute('data-fitbodydel'), wt: '', ws: '' }); return; }
		if (!t.closest('.dwdc-del') && (el = t.closest('[data-trfl],[data-trflc]'))) {
			var trf = el.hasAttribute('data-trfl') ? ((S.travel || {}).flights || [])[+el.getAttribute('data-trfl')] : null;
			S.modal = { type: 'trfl', code: trf ? trf.code : el.getAttribute('data-trflc'), f: trf }; render(); return;
		}
		if ((el = t.closest('[data-trsel]'))) { S.trSel = el.getAttribute('data-trsel'); S.trEdit = false; render(); return; }
		if (t.closest('[data-trnew]')) { var nt = prompt('Trip name (e.g. Paris, March 2027)'); if (nt && nt.trim()) { trSave({ name: nt.trim(), items: [], todos: [] }, 'Trip added'); S.trEdit = true; } return; }
		if (t.closest('[data-tredit]')) { S.trEdit = true; render(); return; }
		if ((el = t.closest('[data-trdel]'))) { if (!confirm('Delete this trip and its itinerary and to-dos?')) { return; } api('/travel/' + el.getAttribute('data-trdel'), 'DELETE').then(function (x) { S.travel = x; S.trSel = null; S.trEdit = false; render(); toast('Trip deleted'); }).catch(fail); return; }
		if ((el = t.closest('[data-trtd]'))) { var tp = trTrip(); if (!tp) { return; } tp.todos.forEach(function (x) { if (x.id === el.getAttribute('data-trtd')) { x.done = !x.done; } }); render(); trSave(tp); return; }
		if ((el = t.closest('[data-trtddel]'))) { var tp2 = trTrip(); if (!tp2) { return; } tp2.todos = tp2.todos.filter(function (x) { return x.id !== el.getAttribute('data-trtddel'); }); render(); trSave(tp2, 'To-do deleted'); return; }
		if ((el = t.closest('[data-trrec]'))) { var tq = trTrip(); if (!tq) { return; } (tq.recs || []).forEach(function (x) { if (x.id === el.getAttribute('data-trrec')) { x.done = !x.done; } }); render(); trSave(tq); return; }
		if ((el = t.closest('[data-trrecdel]'))) { var tq2 = trTrip(); if (!tq2) { return; } tq2.recs = (tq2.recs || []).filter(function (x) { return x.id !== el.getAttribute('data-trrecdel'); }); render(); trSave(tq2, 'Removed'); return; }
		if ((el = t.closest('[data-copyq]'))) { try { navigator.clipboard.writeText(el.getAttribute('data-copyq')); } catch (e) {} return; }
		if ((el = t.closest('[data-tritrm]'))) { var tp4 = trTrip(), rid = el.getAttribute('data-tritrm'), rit = tp4 && (tp4.items || []).filter(function (x) { return x.id === rid; })[0]; if (!rit || !confirm('Delete “' + rit.title + '” from the itinerary?')) { return; } tp4.items = tp4.items.filter(function (x) { return x.id !== rid; }); S.modal = null; render(); trSave(tp4, 'Deleted from the itinerary'); return; }
		if ((el = t.closest('[data-trit]'))) { var tp3 = trTrip(), itx = tp3 && (tp3.items || []).filter(function (x) { return x.id === el.getAttribute('data-trit'); })[0]; if (itx) { S.modal = { type: 'trit', it: itx }; render(); } return; }
		if ((el = t.closest('[data-smtpnew]'))) { S.smtpNew = !S.smtpNew; render(); return; }
		if ((el = t.closest('[data-smtpsave], [data-smtptest]'))) {
			var spi = app.querySelector('[data-smtppass]'), sTest = el.hasAttribute('data-smtptest'), slab = el.innerHTML;
			if (!sTest && (!spi || !spi.value.trim())) { toast('Paste the app password from Google first'); return; }
			el.disabled = true; el.innerHTML = sTest ? 'Sending…' : 'Checking with Google…';
			api(sTest ? '/sitemail/test' : '/sitemail', 'POST', sTest ? {} : { pass: spi.value }).then(function (x) { S.smtp = x; S.smtpNew = false; render(); toast(x.test ? (sTest ? 'Test email sent to ' + x.user : 'Connected. Test email sent to ' + x.user) : 'Saved, but the test email didn’t send'); }).catch(function (er) { el.disabled = false; el.innerHTML = slab; fail(er); });
			return;
		}
		if ((el = t.closest('[data-rulessave], [data-rulesreset]'))) {
			var rtx = app.querySelector('[data-rulestxt]'), rval = el.hasAttribute('data-rulesreset') ? (S.rules || {}).default : (rtx ? rtx.value : '');
			el.disabled = true;
			api('/house-rules', 'POST', { rules: rval || '' }).then(function (x) { S.rules = x; render(); toast(el.hasAttribute('data-rulesreset') ? 'Back to the starting rules' : 'House rules saved'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-fffile], [data-ffnone]'))) {
			var ffid = el.getAttribute('data-fffile') || el.getAttribute('data-ffnone'), ffsel = app.querySelector('[data-ffpick="' + ffid + '"]'), ffpid = el.hasAttribute('data-fffile') ? +(ffsel && ffsel.value) : 0;
			if (el.hasAttribute('data-fffile') && !ffpid) { toast('Pick the project first', true); return; }
			el.disabled = true;
			api('/fireflies', 'POST', { id: ffid, pid: ffpid }).then(function () {
				if (S.sync && S.sync.fireflies && S.sync.fireflies.unfiled) { S.sync.fireflies.unfiled = S.sync.fireflies.unfiled.filter(function (x) { return x.id !== ffid; }); }
				render(); toast(ffpid ? 'Filed on ' + ((contact(ffpid) || {}).name || 'the project') : 'Marked as not a client call');
			}).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-ptodotog]')) && !t.closest('a')) { var ptid = el.getAttribute('data-ptodotog'); S.ptodoOpen = S.ptodoOpen || {}; S.ptodoOpen[ptid] = el.getAttribute('aria-expanded') !== 'true'; pboxSet(ptid, 'todos', !S.ptodoOpen[ptid]); render(); return; }
		if ((el = t.closest('[data-boxtog]'))) {
			var bsec = el.closest('section'), bshut = !bsec.classList.contains('dd-boxshut');
			pboxSet(route().id, el.getAttribute('data-boxtog'), bshut);
			bsec.classList.toggle('dd-boxshut', bshut); el.setAttribute('aria-expanded', String(!bshut)); el.setAttribute('aria-label', (bshut ? 'Open' : 'Close') + ' this box'); el.title = bshut ? 'Open' : 'Close';
			return;
		}
		if ((el = t.closest('[data-notestog]'))) { var nid = el.getAttribute('data-notestog'), nWas = el.getAttribute('aria-expanded') === 'true'; S.notesOpen = S.notesOpen || {}; S.notesOpen[nid] = !nWas; pboxSet(nid, 'notes', nWas); render(); return; }
		// project page: ⋯ menu, payment log form, remove a payment
		if ((el = t.closest('[data-pmore]'))) { var mw = el.closest('.pv3-more'); mw.classList.toggle('open'); return; }
		if (!t.closest('.pv3-more')) { app.querySelectorAll('.pv3-more.open').forEach(function (m) { m.classList.remove('open'); }); }
		if ((el = t.closest('[data-plog]'))) { S.plog = +el.getAttribute('data-plog'); render(); setTimeout(function () { var a = app.querySelector('.pv3-logf [name=amount]'); if (a) { a.focus(); a.select(); a.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 30); return; }
		if (t.closest('[data-plogx]')) { S.plog = null; render(); return; }
		if ((el = t.closest('[data-payrm]'))) {
			var prid = route().id, pidx = +el.getAttribute('data-payrm'), pc2 = S.full[prid], px = pc2 && (pc2.payments || [])[pidx];
			if (px) { S.modal = { type: 'payrm', id: prid, i: pidx }; render(); }
			return;
		}
		if ((el = t.closest('[data-payrmgo]'))) {
			var rm = S.modal || {}, rmDup = el.getAttribute('data-payrmgo') === 'dup';
			if (rm.type !== 'payrm' || S.payrmBusy) { return; }
			S.payrmBusy = true; el.disabled = true;
			api('/contact/' + rm.id + '/payment/' + rm.i + (rmDup ? '?dup=1' : ''), 'DELETE').then(function (x) { upsert(x); S.full[x.id] = x; S.modal = null; S.payrmBusy = false; return reload(); })
				.then(function () { render(); toast(rmDup ? 'Duplicate removed · owed unchanged' : 'Payment removed · back into what’s owed'); })
				.catch(function (er) { S.payrmBusy = false; el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-ppltoggle]'))) { var pid = el.getAttribute('data-ppltoggle'); S.pplOpen = S.pplOpen || {}; S.pplOpen[pid] = !S.pplOpen[pid]; el.closest('.dwdc-pplin').classList.toggle('open', !!S.pplOpen[pid]); return; }
		if ((el = t.closest('[data-owgo]')) && !t.closest('button')) { S.modal = null; go(el.getAttribute('data-owgo')); return; }
		if ((el = t.closest('[data-owpaid]'))) { e.preventDefault(); e.stopPropagation(); markPaid(+el.getAttribute('data-owpaid'), el); return; }
		if ((el = t.closest('[data-owmark]'))) {
			// Just a label on the Owed list: nothing is logged, moved or totalled.
			e.preventDefault(); e.stopPropagation();
			var mid = +el.getAttribute('data-owmark'), mv = el.getAttribute('data-v');
			api('/contact/' + mid, 'POST', { paymark: mv }).then(function (x) { upsert(x); S.full[mid] = x; render(); }).catch(fail);
			return;
		}
		if (t.closest('[data-menu]') || t.closest('[data-ddmenu]')) { document.body.classList.toggle('dd-menu-open'); return; }
		if (t.closest('[data-ddcollapse]')) { ddSet('dreamdesk-sidebar', ddGet('dreamdesk-sidebar', 'expanded') === 'rail' ? 'expanded' : 'rail'); render(); return; }
		if ((el = t.closest('[data-ddgrp]'))) { var gid = el.getAttribute('data-ddgrp'), gs = []; try { gs = JSON.parse(ddGet('dreamdesk-nav-collapsed', '[]')) || []; } catch (er) { gs = []; } var gi = gs.indexOf(gid); if (gi > -1) { gs.splice(gi, 1); } else { gs.push(gid); } ddSet('dreamdesk-nav-collapsed', JSON.stringify(gs)); el.parentNode.classList.toggle('closed', gi < 0); return; }
		if (t.closest('[data-ddtheme]')) { var th = ddTheme() === 'dark' ? 'light' : 'dark'; ddSet('dreamdesk-theme', th); document.documentElement.setAttribute('data-theme', th); render(); return; }
		if (t.closest('[data-ddme]')) { S.meOpen = !S.meOpen; var me = app.querySelector('.dd-me .dd-menu'); if (me) { me.classList.toggle('open', S.meOpen); } return; }
		if (S.meOpen && !t.closest('.dd-me')) { S.meOpen = false; var me2 = app.querySelector('.dd-me .dd-menu'); if (me2) { me2.classList.remove('open'); } }
			if ((el = t.closest('[data-hmopen]'))) { // Home "Client emails": open / close an email; opening marks it read in Dream Desk
				S.mailOpen = S.mailOpen || {}; var hmid = el.getAttribute('data-hmopen'), hmx = ((S.homeMail || {}).list || []).find(function (x) { return x.id === hmid; });
				S.mailOpen[hmid] = !S.mailOpen[hmid];
				// Closing an email you've read takes it off the list straight away (the box only lists unread ones).
				if (!S.mailOpen[hmid] && hmx && !hmx.new) { S.homeMail.list = S.homeMail.list.filter(function (x) { return x.id !== hmid; }); render(); return; }
				if (hmx && hmx.new) { hmx.new = false; if (S.mailD) { delete S.mailD['k' + hmx.owner]; } api('/mail-seen', 'POST', { owner: hmx.owner, ids: [hmid] }).catch(function () {}); }
				render(); return;
			}
			if ((el = t.closest('[data-hmreply]'))) {
				var hrid = el.getAttribute('data-hmreply'), hrx = ((S.homeMail || {}).list || []).find(function (x) { return x.id === hrid; });
				if (hrx) {
					var hrto = (String(hrx.from).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) || [''])[0];
					var hrpid = hrx.kind === 'p' ? hrx.owner : (((S.contacts || []).filter(function (c) { return +c.client === +hrx.owner && isOpen(c); })[0] || {}).id || 0);
					openEmail(hrto, hrpid);
					S.modal.vals.subject = /^re:/i.test(hrx.subject) ? hrx.subject : 'Re: ' + hrx.subject; render(); focusIn('[name=text]');
				}
				return;
			}
			if (t.closest('[data-hmnew]')) { openEmail('', 0); S.modal.pick = 1; render(); focusIn('[name=to]'); return; }
			if ((el = t.closest('[data-emsug]'))) {
				var emf = el.closest('form'), emi = emf.querySelector('[name=to]');
				emi.value = el.getAttribute('data-emsug'); if (S.modal) { (S.modal.vals = S.modal.vals || {}).to = emi.value; }
				el.parentNode.hidden = true; var emn = emf.querySelector('[name=subject]'); if (emn) { emn.focus(); }
				return;
			}
		if ((el = t.closest('[data-mopen]'))) {
			S.mailOpen = S.mailOpen || {}; var mo = el.getAttribute('data-mopen'), mk = el.getAttribute('data-mkey'), MD = mailData(mk);
			S.mailOpen[mo] = !S.mailOpen[mo];
			var mx = MD && (MD.new || []).concat(MD.list || []).find(function (x) { return x.id === mo; });
			if (mx && mx.unread && !mx.seen) { // opened here → not new any more (stays in view until you leave the page)
				mx.seen = true; (S.mailKeep = S.mailKeep || {})[mo] = 1; MD.list = MD.list && MD.list.length ? MD.list : (MD.new || []).slice();
				MD.list.forEach(function (x) { if (x.id === mo) { x.seen = true; } });
				MD.new = (MD.new || []).filter(function (x) { return x.id !== mo; });
				api('/mail-seen', 'POST', { owner: MD.owner, ids: [mo] }).catch(function () {});
			}
			render(); return;
		}
		if ((el = t.closest('[data-ddrefresh]'))) { el.classList.add('spin'); el.disabled = true; location.reload(); return; }
		if ((el = t.closest('[data-pbanksave]'))) { var bdi = el.parentNode.querySelector('[data-pbankdate]'); el.disabled = true; bankSet(el.getAttribute('data-pbanksave'), true, bdi && bdi.value); return; }
		if (t.closest('[data-pbankx]')) { S.pbank = null; render(); return; }
		// Upwork pop-up: "Mark withdrawn" asks the bank date (same as ticking In bank); "Log payment" for unlogged money.
		if ((el = t.closest('[data-upwd]'))) {
			var wix = +el.getAttribute('data-upwd'), wx = (S.upSnapRows || [])[wix], wh = el.getAttribute('data-upheld');
			if (!wx || S.upWdBusy != null) { return; }
			S.upWdBusy = wix; render();
			var wHeld = wh ? api('/contact/' + wh.split(':')[0] + '/payment/' + wh.split(':')[1] + '/bank', 'POST', { bank: 1, date: DWDC.today }).then(function (x) { upsert(x); S.full[x.id] = x; }) : Promise.resolve();
			wHeld.then(function () { return api('/upwork-snap/withdraw', 'POST', { client: wx.client, amount: wx.amount, date: wx.date }); })
				.then(function (s) { S.upsnap = s || { none: true }; S.upWdBusy = null; upBalSync(); return wh ? reload() : null; })
				.then(function () { render(); toast(wx.client + ' · ' + money2(wx.amount).replace('.00', '') + ' marked withdrawn'); })
				.catch(function (er) { S.upWdBusy = null; render(); fail(er); });
			return;
		}
		if ((el = t.closest('[data-uplog]'))) {
			var ulx = (S.upSnapRows || [])[+el.getAttribute('data-uplog')];
			var uln = String(ulx && ulx.client || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(function (w) { return w.length > 2; });
			var ulc = ulx && uln.length ? S.contacts.filter(function (c) { return c.list !== 'archive'; }).map(function (c) { var tx = [c.name, c.person, c.company, (clientOf(c) || {}).name].join(' ').toLowerCase(); return { c: c, n: uln.filter(function (w) { return tx.indexOf(w) > -1; }).length }; }).filter(function (o) { return o.n; }).sort(function (a, b) { return (b.n - a.n) || (isOpen(b.c) - isOpen(a.c)); })[0] : null;
			if (ulx) { S.modal = { type: 'pay', project: ulc ? ulc.c.id : undefined, vals: { amount: String(num(ulx.amount)), note: 'Upwork · ' + ulx.client + ' · ' + ulx.job, date: DWDC.today } }; render(); }
			return;
		}
		if ((el = t.closest('[data-upfsend]'))) {
			var uin = app.querySelector('#dd-upfeed-in'), utx = uin ? uin.value.trim() : '', urows;
			try { urows = JSON.parse(utx.replace(/^```(json)?|```$/g, '').trim()); } catch (er) { toast('That isn’t valid Upwork data (a JSON list)', true); return; }
			el.disabled = true;
			api('/upwork-feed', 'POST', { rows: urows }).then(function (x) { S.upfeed = x.feed; render(); toast(x.new ? x.new + ' new from Upwork' : 'Nothing new from Upwork'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-upflog]'))) {
			var lref = el.getAttribute('data-upflog'), lsel = app.querySelector('[data-upfp="' + lref + '"]'), lpid = lsel ? +lsel.value : 0;
			var lit = ((S.upfeed || {}).items || []).filter(function (x) { return x.ref === lref; })[0];
			if (!lpid) { toast('Choose which project this payment is for', true); if (lsel) { lsel.focus(); } return; }
			if (!lit) { return; }
			el.disabled = true;
			api('/contact/' + lpid + '/payment', 'POST', { amount: lit.amount, method: 'Upwork', date: lit.date, stage: 'upwork', note: 'From Upwork' + (lit.desc ? ' · ' + lit.desc : '') })
				.then(function (x) { upsert(x); if (S.full[x.id]) { S.full[x.id] = x; } return upfSet(lref, 'logged', lpid); })
				.then(reload).then(function () { render(); toast(money(lit.amount) + ' logged · in Upwork until you tick In bank'); })
				.catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-upfdis]')) || (el = t.closest('[data-upfdone]'))) {
			el.disabled = true;
			upfSet(el.getAttribute('data-upfdis') || el.getAttribute('data-upfdone'), el.hasAttribute('data-upfdone') ? 'logged' : 'dismissed').catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		// Not pending (In Upwork pop-up): off the list. If a Dream Desk payment backs the row, it's removed and the amount
		// goes back to owed on that project (not paid). Asks first.
		if ((el = t.closest('[data-upnp]'))) {
			var npi = el.getAttribute('data-upnp'), npx = npi === 'x' ? null : (S.upSnapRows || [])[+npi], nph = el.getAttribute('data-upheld') || '';
			var npc = nph ? contact(+nph.split(':')[0]) : null, npw = npx ? npx.client + ' ' + money2(npx.amount).replace('.00', '') : (npc ? (clientName(npc) || npc.name) : 'this payment');
			if (!confirm('Take ' + npw + ' off the In Upwork list?' + (npc ? '\n\nThe payment is also removed from ' + npc.name + ', so the amount goes back to owed (not paid).' : ''))) { return; }
			if (S.upXBusy) { return; } S.upXBusy = nph || ('s' + npi); render();
			var npDel = nph ? api('/contact/' + nph.split(':')[0] + '/payment/' + nph.split(':')[1], 'DELETE').then(function (x) { if (x && x.id) { upsert(x); S.full[x.id] = x; } }) : Promise.resolve();
			npDel.then(function () { return npx ? api('/upwork-snap/withdraw', 'POST', { client: npx.client, amount: npx.amount, date: npx.date }).then(function (s) { S.upsnap = s || { none: true }; }) : null; })
				.then(function () { S.upXBusy = null; return reload(); })
				.then(function () { upBalSync(); render(); toast('Taken off the In Upwork list' + (npc ? ' · back to owed on ' + npc.name : '')); })
				.catch(function (er) { S.upXBusy = null; render(); fail(er); });
			return;
		}
		// Add payment (In Upwork pop-up): log a client payment straight into "pending in Upwork".
		if (t.closest('[data-upadd]')) { S.modal = { type: 'pay', vals: { upstage: 1, date: DWDC.today } }; render(); return; }
		// Mark withdrawn on a payment added in Dream Desk: moves that payment to In bank.
		if ((el = t.closest('[data-upxwd]'))) {
			var xk = el.getAttribute('data-upxwd'); if (S.upXBusy) { return; }
			S.upXBusy = xk; render();
			api('/contact/' + xk.split(':')[0] + '/payment/' + xk.split(':')[1] + '/bank', 'POST', { bank: 1, date: DWDC.today })
				.then(function (x) { upsert(x); S.full[x.id] = x; S.upXBusy = null; return reload(); })
				.then(function () { upBalSync(); render(); toast('Marked withdrawn · in your bank'); })
				.catch(function (er) { S.upXBusy = null; render(); fail(er); });
			return;
		}
		// Refresh on the Pending in Upwork tile: re-read the saved Upwork numbers (new ones come from the Upwork check on Mike's computer).
		if ((el = t.closest('[data-uprefresh]'))) {
			// Shows the latest Upwork numbers saved by the Upwork check on Mike's PC (no pop-ups, nothing to confirm).
			e.preventDefault(); e.stopPropagation(); if (el.classList.contains('spin')) { return; } el.classList.add('spin');
			api('/upwork-snap').then(function (x) {
				S.upsnap = x || { none: true }; upBalSync(); el.disabled = false; el.classList.remove('spin'); render();
				toast('Upwork numbers as of ' + (x && x.checked ? new Date(x.checked).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'the last check'));
			}).catch(function (er) { el.disabled = false; el.classList.remove('spin'); fail(er); });
			return;
		}
		if (t.closest('[data-upmoney]')) { e.preventDefault(); S.modal = { type: 'upmoney' }; render(); return; }
		if ((el = t.closest('[data-adel]'))) {
			var adp = +el.getAttribute('data-apid'), ada = el.getAttribute('data-adel'), adn = ((S.full[adp] && S.full[adp].assets) || []).filter(function (x) { return String(x.id) === ada; })[0];
			if (!confirm('Delete ' + (adn ? adn.name : 'this file') + ' from this project? This removes the file for good.')) { return; }
			api('/contact/' + adp + '/asset/' + ada, 'DELETE').then(function (j2) { if (S.full[adp]) { S.full[adp].assets = j2.assets; } render(); toast('File deleted'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-mtog]'))) {
			var tk = el.getAttribute('data-mtog'), MD2 = mailData(tk); S.mailAll = S.mailAll || {}; S.mailAll[tk] = el.getAttribute('aria-expanded') !== 'true'; render();
			if (S.mailAll[tk] && MD2 && (!MD2.list || MD2.list.length < MD2.total)) {
				api((tk.charAt(0) === 'p' ? '/contact/' : '/client/') + tk.slice(1) + '/mail?all=1').then(function (x) {
					(MD2.new || []).forEach(function (y) { x.list.forEach(function (z) { if (z.id === y.id) { z.seen = y.seen; } }); });
					x.new = MD2.new; (S.mailD = S.mailD || {})[tk] = x; if (tk.charAt(0) === 'p' && S.full[+tk.slice(1)]) { S.full[+tk.slice(1)].mail = x; } render();
				}).catch(fail);
			}
			return;
		}
		if ((el = t.closest('[data-mreply]'))) {
			var rk = el.getAttribute('data-mkey'), rpid = +el.getAttribute('data-mpid') || 0, rid = el.getAttribute('data-mreply'), RD = mailData(rk);
			var rl = RD && (RD.new || []).concat(RD.list || []).find(function (x) { return x.id === rid; });
			if (rl) {
				var rto = rl.in ? ((String(rl.from).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) || [''])[0]) : '';
				openEmail(rto || (rk.charAt(0) === 'k' ? (S.clients.find(function (k) { return k.id === +rk.slice(1); }) || {}).email || '' : ''), rpid);
				S.modal.vals.subject = /^re:/i.test(rl.subject) ? rl.subject : 'Re: ' + rl.subject; render(); focusIn('[name=text]');
			}
			return;
		}
		if ((el = t.closest('[data-emailc]'))) { e.preventDefault(); e.stopPropagation(); openEmail('', +el.getAttribute('data-emailc')); return; }
		if ((el = t.closest('[data-emailto]'))) { e.preventDefault(); e.stopPropagation(); openEmail(el.getAttribute('data-emailto'), +el.getAttribute('data-emailp') || 0); return; }
		if ((el = t.closest('a[href^="mailto:"]')) && !el.closest('.dd-emf') && !e.ctrlKey && !e.metaKey) {
			e.preventDefault(); e.stopPropagation();
			var mr = route(), mpid = +el.getAttribute('data-emailp') || (mr && mr.id && contact(mr.id) ? mr.id : 0);
			openEmail(decodeURIComponent(el.getAttribute('href').slice(7).split('?')[0]), mpid); return;
		}
		if ((el = t.closest('[data-zoomlink]'))) { // first time: make the reusable meeting, then copy its link
			el.disabled = true;
			api('/zoom/link', 'POST', {}).then(function (x) {
				DWDC.zoomLink = x.link; render();
				(navigator.clipboard ? navigator.clipboard.writeText(x.link) : Promise.reject()).then(function () { toast('Zoom link copied'); }, function () { prompt('Copy this link:', x.link); });
			}).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-clsug]'))) { clSend(el.textContent); return; }
		if (t.closest('[data-clnew]')) { CL.msgs = []; clSave(); render(); return; }
		if ((el = t.closest('[data-clcopy]'))) { var cb = el.closest('.dd-cl-b').cloneNode(true); var cx = cb.querySelector('.dd-cl-copy'); if (cx) { cx.remove(); } (navigator.clipboard ? navigator.clipboard.writeText(cb.innerText.trim()) : Promise.reject()).then(function () { toast('Copied'); }, function () { toast('Couldn’t copy', true); }); return; }
		if (t.closest('[data-haddtog]')) { S.homeAdd = !S.homeAdd; render(); var hi2 = app.querySelector('.dd-hadd [name=text]'); if (hi2) { hi2.focus(); } return; }
		if (t.closest('[data-schedadd]')) { S.schedAdd = true; render(); var si2 = app.querySelector('.dd-tl-add input[name=text]'); if (si2) { si2.focus(); } return; }
		if (t.closest('[data-cmore]')) { S.cpage = (S.cpage || 1) + 1; var tb = app.querySelector('.dd-tbody'); if (tb) { tb.innerHTML = ddClientRows().html; } return; }
		if (t.closest('[data-newmenu]')) { S.newOpen = !S.newOpen; var mm = app.querySelector('.dwdc-ph-menu'); if (mm) { mm.classList.toggle('open', S.newOpen); mm.querySelector('[data-newmenu]').setAttribute('aria-expanded', S.newOpen); } return; }
		if (S.newOpen && !t.closest('.dwdc-ph-menu')) { S.newOpen = false; var m2 = app.querySelector('.dwdc-ph-menu'); if (m2) { m2.classList.remove('open'); } }
		if (t.closest('.dwdc-ph-menu [role=menuitem]')) { S.newOpen = false; var m3 = app.querySelector('.dwdc-ph-menu'); if (m3) { m3.classList.remove('open'); } }
		if (t.closest('[data-close-modal]')) { S.modal = null; render(); return; }
		if ((el = t.closest('[data-pick]'))) { keepVals(); S.modal.client = +el.getAttribute('data-pick'); render(); focusIn(S.modal.hosting ? '[name=website]' : '[name=name]'); return; }
		if (t.closest('[data-unpick]')) { keepVals(); S.modal.client = 0; render(); focusIn('.dwdc-pick'); return; }
		if (t.closest('[data-newc]')) { keepVals(); S.modal.newc = true; S.modal.vals.client_name = S.modal.vals.client_name || S.modal.q || ''; render(); focusIn('[name=client_name]'); return; }
		if ((el = t.closest('[data-moveclient]'))) { S.modal = { type: 'move', project: +el.getAttribute('data-moveclient'), client: 0, q: '', vals: {} }; render(); focusIn('.dwdc-pick'); return; }
		if (t.closest('[data-oldc]')) { keepVals(); S.modal.newc = false; S.modal.invite = false; S.modal.textMsg = ''; render(); focusIn('.dwdc-pick'); return; }
		if (t.closest('[data-newinvite]')) { keepVals(); S.modal.invite = true; S.modal.newc = false; var qq = S.modal.q || ''; if (/@|\d{3}/.test(qq)) { S.modal.vals.invite_to = qq; } render(); focusIn('[name=invite_to]'); return; }
		if ((el = t.closest('[data-leadinvite]'))) {
			var lc = S.full[+el.getAttribute('data-leadinvite')] || contact(+el.getAttribute('data-leadinvite')), lfm = el.getAttribute('data-form') || '', lko = lfm === 'kickoff' || lfm === 'seo', lfn = lfm === 'seo' ? 'SEO Onboarding form' : lko ? 'Project Kickoff form' : 'onboarding form';
			var lto = lc.email || window.prompt('Email or phone number to send ' + (lc.person || lc.name) + ' the ' + lfn + ':', lc.phone || '');
			if (!lto || !String(lto).trim()) { return; }
			lto = String(lto).trim(); el.disabled = true;
			api('/invite', 'POST', { to: lto, project: lc.id, form: lko ? lfm : '' }).then(function (x) {
				upsert(x.project); S.full[lc.id] = x.project; el.disabled = false; render();
				if (x.sent) { toast((lfm === 'seo' ? 'SEO Onboarding' : lko ? 'Project Kickoff' : 'Onboarding') + ' form emailed to ' + lto); }
				else if (/@/.test(lto)) { toast('The email didn’t send. Try again, or text them the link.', true); }
				else {
					var done = function () { toast('Text copied: paste it into a message to ' + lto); };
					if (navigator.clipboard) { navigator.clipboard.writeText(x.text).then(done, function () { window.prompt('Copy this and text it to ' + lto + ':', x.text); }); } else { window.prompt('Copy this and text it to ' + lto + ':', x.text); }
				}
			}).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-invite]'))) {
			keepVals();
			var to = String(S.modal.vals.invite_to || '').trim();
			if (!to) { toast('Enter their email or phone number', true); return; }
			el.disabled = true;
			api('/invite', 'POST', { to: to }).then(function (x) {
				return reload().then(function () {
					if (x.sent) { S.modal = null; render(); toast('Onboarding form sent to ' + to); }
					else if (/@/.test(to)) { el.disabled = false; toast('The email didn’t send. Try again, or text them the link.', true); }
					else { S.modal.textMsg = x.text; render(); }
				});
			}).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if (t.closest('[data-copysms]')) {
			var sm = S.modal.textMsg;
			(navigator.clipboard ? navigator.clipboard.writeText(sm) : Promise.reject()).then(function () { toast('Message copied'); }, function () { prompt('Copy this message:', sm); });
			return;
		}
		if ((el = t.closest('[data-act]'))) {
			var a = el.getAttribute('data-act');
			S.modal = a === 'pay' ? { type: 'pay', renew: !!el.getAttribute('data-renew'), project: +el.getAttribute('data-project') || (route().view === 'client' || route().view === 'host' ? route().id : 0), vals: el.getAttribute('data-renew') ? { note: 'Hosting renewal' } : {} } : a === 'lead' ? { type: 'lead', vals: {} } : a === 'newclient' ? { type: 'newclient', vals: {} } : a === 'hosting' ? { type: 'job', hosting: true, client: +el.getAttribute('data-client') || 0, q: '', vals: {} } : { type: 'job', client: +el.getAttribute('data-client') || 0, q: '', vals: {} };
			render(); focusIn((a === 'job' || a === 'hosting') && !S.modal.client ? '.dwdc-pick' : (a === 'hosting' ? '[name=website]' : '[name=name]')); return;
		}
		if (t.closest('select, input, textarea, summary, label')) { return; }
		// Move a to-do between the Work and Personal lists (keeps what's typed in the form).
		if ((el = t.closest('[data-lanemove]'))) {
			var lm = el.getAttribute('data-lanemove'), lw = lm.slice(0, 1) === 'w', lid = lm.slice(2), lmod = el.closest('.dwdc-modal');
			var lv = function (n) { var x = lmod && lmod.querySelector('[name="' + n + '"]'); return x ? x.value : ''; };
			if (S.laneBusy) { return; }
			S.laneBusy = 1; el.disabled = true;
			var done = function (msg) { S.laneBusy = 0; S.modal = null; render(); toast(msg); };
			var oops = function (er) { S.laneBusy = 0; el.disabled = false; fail(er); };
			if (lw) {
				var wt = S.tasks.find(function (x) { return String(x.id) === lid; }); if (!wt) { S.laneBusy = 0; return; }
				api('/personal', 'POST', { kind: 'todos', item: { text: lv('text') || wt.text, due: lv('due') || wt.due || '', time: wt.time || '' } })
					.then(function (d) { S.pers = d; return api('/task/' + wt.id, 'DELETE'); })
					.then(function () { S.tasks = S.tasks.filter(function (x) { return x.id !== wt.id; }); done('Moved to Personal'); }).catch(oops);
			} else {
				var pt2 = ((S.pers || {}).todos || []).find(function (x) { return String(x.id) === lid; }); if (!pt2) { S.laneBusy = 0; return; }
				var nt = lv('note') || pt2.note || '';
				api('/task', 'POST', { text: (lv('text') || pt2.text) + (nt ? ' (' + nt + ')' : ''), contact: 0, due: lv('due') || pt2.due || '', time: pt2.time || '' })
					.then(function (tk2) { if (tk2 && tk2.id) { S.tasks.unshift(tk2); } return api('/personal', 'POST', { kind: 'todos', 'delete': pt2.id }); })
					.then(function (d) { S.pers = d; done('Moved to Work'); }).catch(oops);
			}
			return;
		}
		if ((el = t.closest('[data-del-task]'))) {
			e.stopPropagation();
			var id = +el.getAttribute('data-del-task');
			if (S.modal && S.modal.type === 'task') { S.modal = null; }
			var wt = S.tasks.find(function (x) { return x.id === id; }), wix = S.tasks.indexOf(wt);
			if (wt) { S.tasks.splice(wix, 1); render(); }
			delUndo('To-do deleted', function () { if (wt && S.tasks.indexOf(wt) < 0) { S.tasks.splice(Math.min(wix, S.tasks.length), 0, wt); } render(); }, function () { api('/task/' + id, 'DELETE').then(function () { S.tasks = S.tasks.filter(function (x) { return x.id !== id; }); render(); }).catch(function (er) { if (wt && S.tasks.indexOf(wt) < 0) { S.tasks.push(wt); render(); } fail(er); }); });
			return;
		}
		if ((el = t.closest('[data-quickdel]'))) {
			e.stopPropagation();
			var qid = +el.getAttribute('data-quickdel'), row = el.closest('.row'); if (row) { row.style.opacity = '.3'; }
			api('/contact/' + qid, 'DELETE').then(function () { drop(qid); render(); toast('Deleted'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-trash]'))) {
			if (!confirm('Delete this client for good? Their notes, form entries and to-dos go with them.')) { return; }
			var cid = +el.getAttribute('data-trash');
			api('/contact/' + cid, 'DELETE').then(function () { drop(cid); toast('Deleted'); go(S.back); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-toggle]')) && !t.closest('a')) {
			e.stopPropagation();
			var tgid = +el.getAttribute('data-toggle');
			if (S.modal && S.modal.type === 'task') {
				// Edits typed in the pop-up are saved too, not thrown away, when Mark done is clicked.
				var tef = app.querySelector('.dwdc-taskedit'), tk0 = S.tasks.find(function (x) { return x.id === tgid; });
				if (tef && tk0) {
					var nt = tef.querySelector('[name=text]').value.trim(), nd = tef.querySelector('[name=due]').value, nc = +tef.querySelector('[name=contact]').value || 0;
					if (nt && (nt !== tk0.text || nd !== (tk0.due || '') || nc !== (tk0.contact || 0))) {
						tk0.text = nt; tk0.due = nd; tk0.contact = nc;
						api('/task/' + tgid, 'POST', { text: nt, due: nd, contact: nc }).catch(fail);
					}
				}
				S.modal = null;
			}
			setDone(tgid);
			return;
		}
		if ((el = t.closest('[data-tdue]'))) {
			var din = el.closest('form').querySelector('[name=due]'), n = el.getAttribute('data-tdue');
			if (n === '') { din.value = ''; } else { var dd = new Date(DWDC.today + 'T12:00:00'); dd.setDate(dd.getDate() + (+n)); din.value = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2); }
			return;
		}
		if ((el = t.closest('[data-task]')) && !t.closest('a, button')) {
			S.modal = { type: 'task', id: +el.getAttribute('data-task'), vals: {} }; render();
			return;
		}
		if (t.closest('[data-csvsnooze]')) { try { localStorage.setItem('dwdcCsvSnooze', DWDC.today); } catch (e2) {} S.modal = null; render(); return; }
		if (t.closest('[data-csvgo]')) { S.modal = null; S.syncOpen = true; go('money'); setTimeout(function () { var u = document.querySelector('.dwdc-upbtn'); if (u) { u.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 400); return; }
		if ((el = t.closest('[data-ptoggle]'))) {
			e.stopPropagation();
			var ptd = (S.pers.todos || []).find(function (x) { return x.id === el.getAttribute('data-ptoggle'); });
			if (ptd) { var was = ptd.done; ptd.done = !was; render(); pSave('todos', { id: ptd.id, done: !was }); if (!was) { undoToast('Done', function () { pSave('todos', { id: ptd.id, done: false }); }); } }
			if (S.modal && S.modal.type === 'ptask') { S.modal = null; }
			var mlm = ptd && ptd.done ? /^mind(\d{4})(\d\d)(\d\d)$/.exec(ptd.id) : null;
			if (mlm) { S.modal = { type: 'mindlog', date: mlm[1] + '-' + mlm[2] + '-' + mlm[3] }; render(); setTimeout(function () { var mi = document.querySelector('.dd-mindlog [name=min]'); if (mi) { mi.focus(); } }, 50); }
			var flm = ptd && ptd.done ? /^fit(\d{4})(\d\d)(\d\d)$/.exec(ptd.id) : null;
			if (flm) { fitLogOpen(flm[1] + '-' + flm[2] + '-' + flm[3]); }
			return;
		}
		if ((el = t.closest('[data-pdel]'))) {
			e.stopPropagation();
			var pd = el.getAttribute('data-pdel').split(':'), pdt = pd[0] === 'todos' && S.pers ? S.pers.todos.find(function (x) { return x.id === pd[1]; }) : null;
			if (pd[0] !== 'todos' && !confirm('Delete this for good?')) { return; }
			if (pdt && pdt.gevent && !confirm('Delete “' + pdt.text + '”? It will also be removed from your Google Calendar.')) { return; }
			if (S.modal) { S.modal = null; }
			if (pdt) { // to-dos: gone right away, with a few seconds to undo
				var pix = S.pers.todos.indexOf(pdt);
				S.pers.todos.splice(pix, 1); render();
				delUndo('To-do deleted', function () { if (S.pers && S.pers.todos.indexOf(pdt) < 0) { S.pers.todos.splice(Math.min(pix, S.pers.todos.length), 0, pdt); } render(); }, function () { pDel('todos', pdt.id, ''); });
				return;
			}
			pDel(pd[0], pd[1], 'Deleted');
			return;
		}
		if ((el = t.closest('[data-ptagf]'))) { S.pTag = el.getAttribute('data-ptagf'); render(); return; }
		if ((el = t.closest('[data-tagpick]'))) {
			var tf = el.closest('form'), hv = tf.querySelector('input[name=tag]'), tv = el.getAttribute('data-tagpick'), on = hv.value === tv;
			hv.value = on ? '' : tv; [].forEach.call(tf.querySelectorAll('[data-tagpick]'), function (b) { b.classList.toggle('on', !on && b === el); });
			return;
		}
		if ((el = t.closest('[data-ptask]')) && !t.closest('a') && (!t.closest('button') || t.closest('button') === el)) { S.modal = { type: 'ptask', id: el.getAttribute('data-ptask'), back: S.modal && S.modal.type === 'pday' ? S.modal.day : '', vals: {} }; render(); return; }
		if ((el = t.closest('[data-pshowdone]'))) { S.pShowDone = !S.pShowDone; render(); return; }
		if ((el = t.closest('[data-calsrc]'))) { var csF = calSrc(), ck = el.getAttribute('data-calsrc'); csF[ck] = !csF[ck]; ddSet('dreamdesk-cal-sources', JSON.stringify(Object.keys(csF).filter(function (k) { return csF[k]; }))); render(); return; }
		if ((el = t.closest('[data-calview]'))) { calSetView(el.getAttribute('data-calview'), el.getAttribute('data-calgo') || ''); return; }
		if ((el = t.closest('[data-calnav]'))) { calShift(+el.getAttribute('data-calnav')); return; }
		if ((el = t.closest('[data-calday]'))) { calSetView('day', el.getAttribute('data-calday')); return; }
		if ((el = t.closest('[data-calmore]'))) { e.stopPropagation(); S.calMore = el.getAttribute('data-calmore'); render(); return; }
		if (S.calMore && !t.closest('.dd-pop')) { S.calMore = ''; render(); }
		if ((el = t.closest('[data-pcal]'))) { S.pCal = el.getAttribute('data-pcal'); render(); return; }
		if (t.closest('[data-pcaltoday]')) { S.pCal = DWDC.today.slice(0, 7); S.pSel = DWDC.today; render(); return; }
		if ((el = t.closest('[data-pcalf]'))) { var fk = el.getAttribute('data-pcalf'); S.pCalF = S.pCalF || { td: true, ev: true, bill: true }; S.pCalF[fk] = !S.pCalF[fk]; render(); return; }
		if ((el = t.closest('[data-sgall]'))) { S.sgAll = S.sgAll && typeof S.sgAll === 'object' ? S.sgAll : {}; var sga = el.getAttribute('data-sgall'); S.sgAll[sga] = !S.sgAll[sga]; render(); return; }
		if ((el = t.closest('[data-sgside]'))) { S.sgSide = el.getAttribute('data-sgside'); render(); return; }
		if ((el = t.closest('[data-sgtx]'))) { sgOpen(el); return; }
		if ((el = t.closest('[data-bside]'))) { var bsv = el.getAttribute('data-bside'), bcv = el.getAttribute('data-bcat'); if (bcv === null) { S.bSide = bsv; S.bCat = ''; } else { var same = S.bSide === bsv && S.bCat === bcv; S.bSide = bsv; S.bCat = same ? '' : bcv; } render(); return; }
		if (t.closest('[data-gobills]') && !t.closest('[data-ptask]')) { location.hash = 'personal/bills'; return; }
		if ((el = t.closest('.dwdc-phcal [data-psel]')) && !t.closest('[data-ptask], [data-gobills], a')) { S.modal = { type: 'pday', day: el.getAttribute('data-psel'), vals: {} }; render(); return; }
		if ((el = t.closest('[data-psel]')) && !t.closest('[data-ptask], [data-task], [data-gobills], a, button')) { S.calFocus = true; S.pSel = el.getAttribute('data-psel'); var pm = S.pSel.slice(0, 7); if (pm !== (S.pCal || DWDC.today.slice(0, 7))) { S.pCal = pm; } render(); if (window.innerWidth <= 1100) { setTimeout(function () { var dd = document.querySelector('.dd-today'); if (dd) { dd.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 50); } return; }
		if ((el = t.closest('[data-addtask]'))) {
			var smart = el.getAttribute('data-addtask') === 'smart';
			S.modal = { type: 'paddtask', msgs: [], tasks: [], draft: '', vals: {}, smart: smart }; render();
			// From Home: start listening right away (the browser asks for the microphone the first time).
			if (smart && (window.SpeechRecognition || window.webkitSpeechRecognition)) { ptMic(); }
			else { setTimeout(function () { var ta = document.querySelector('[data-ptdraft]'); if (ta) { ta.focus(); } }, 60); }
			return;
		}
		if (t.closest('[data-ptsend]')) { var ta0 = document.querySelector('[data-ptdraft]'); if (ta0 && S.modal) { S.modal.draft = ta0.value; } ptSend(); return; }
		if (t.closest('[data-ptmic]')) { var ta1 = document.querySelector('[data-ptdraft]'); if (ta1 && S.modal) { S.modal.draft = ta1.value; } ptMic(); return; }
		if ((el = t.closest('[data-ptrm]'))) { S.modal.tasks.splice(+el.getAttribute('data-ptrm'), 1); render(); return; }
		if (t.closest('[data-ptconfirm]')) {
			var list = (S.modal.tasks || []).slice(); S.modal = null; render();
			// Work items go on the work to-do list (on their project when Claude matched one); everything else is personal.
			list.reduce(function (pr, x) { return pr.then(function () {
				if (x.lane === 'work') { return api('/task', 'POST', { text: x.text + (x.note ? ' (' + x.note + ')' : ''), contact: +x.project || 0, due: x.due || '', time: x.time || '' }).then(function (tk) { if (tk && tk.id) { S.tasks = (S.tasks || []).concat([tk]); } }); }
				return api('/personal', 'POST', { kind: 'todos', item: { text: x.text, due: x.due, time: x.time, note: x.note } }).then(function (d) { S.pers = d; });
			}); }, Promise.resolve())
				.then(function () { return reload(); }).then(function () { render(); toast(list.length === 1 ? (list[0].lane === 'work' ? 'Added to your work to-dos' : 'Added to your to-dos') : list.length + ' added to your to-dos'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-pday]')) && !t.closest('[data-ptask], a')) { S.modal = { type: 'pday', day: el.getAttribute('data-pday'), vals: {} }; render(); setTimeout(function () { var x = document.querySelector('.dwdc-daym input[name=text]'); if (x) { x.focus(); } }, 50); return; }
		if ((el = t.closest('[data-caladd]'))) { var cd = el.getAttribute('data-caladd'), txt = prompt('Add a to-do for ' + fmt(cd) + ':'); if (txt && txt.trim()) { pSave('todos', { text: txt.trim(), due: cd }, 'Added'); } return; }
		if ((el = t.closest('[data-pmonth]'))) { S.pMonth = el.getAttribute('data-pmonth'); render(); return; }
		if ((el = t.closest('[data-pbillpaid]'))) {
			var pb = (S.pers.bills || []).find(function (x) { return x.id === el.getAttribute('data-pbillpaid'); });
			if (pb) { var nx = billNext(pb), pp = {}; Object.keys(pb.paid || {}).forEach(function (k) { pp[k] = pb.paid[k]; }); if (nx.paid) { delete pp[nx.key]; } else { pp[nx.key] = DWDC.today; } pSave('bills', { id: pb.id, paid: pp }, nx.paid ? 'Marked not paid' : pb.name + ' paid'); }
			return;
		}
		if ((el = t.closest('[data-quotex]'))) { hideQuote(el.closest('[data-quote]')); return; }
		if ((el = t.closest('[data-askreview]'))) {
			var rk = clientRec(+el.getAttribute('data-askreview'));
			var rku = rk && revUp(rk);
			if (!rk || !confirm('Send ' + rk.name + ' the review request email' + (rku ? ' (Google review + Upwork feedback)' : '') + '?' + (rk.review_sent ? '\n\nYou already asked on ' + fmt(String(rk.review_sent).slice(0, 10), true) + '.' : ''))) { return; }
			el.disabled = true; el.textContent = 'Sending…';
			api('/reviews', 'POST', { ids: [rk.id], upwork: rku ? [rk.id] : [] }).then(function (r) {
				if ((r.sent || []).length) { toast('Review request sent to ' + rk.name); }
				else { toast('Couldn’t send — ' + (((r.failed || [])[0] || {}).why === 'no email' ? 'no email address on file for ' + rk.name : 'the email didn’t go out'), true); }
				return reload();
			}).then(render).catch(fail);
			return;
		}
		if ((el = t.closest('[data-duphide]'))) { e.preventDefault(); api('/personal/hide', 'POST', { id: el.getAttribute('data-duphide') }).then(function (d) { S.pers = d; render(); toast('Hidden from Dream Desk'); }).catch(fail); return; }
		if ((el = t.closest('[data-dinner]'))) { e.preventDefault(); S.modal = { type: 'dinner', date: el.getAttribute('data-dinner') }; render(); return; }
		if ((el = t.closest('[data-psort]'))) { e.preventDefault(); e.stopPropagation(); var pk = el.getAttribute('data-psort'), pc = el.getAttribute('data-pcol') || 'price'; S.psort = S.psort || {}; var pd = psplit(S.psort[pk]), txt = ['name', 'contact', 'source', 'stage'].indexOf(pc) > -1, first = txt ? 'asc' : 'desc', nx = pd.col !== pc ? first : pd.dir === first ? (first === 'asc' ? 'desc' : 'asc') : ''; S.psort[pk] = nx ? (pc === 'price' ? nx : pc + ':' + nx) : ''; try { localStorage.setItem('dwdc-psort', JSON.stringify(S.psort)); } catch (er) {} render(); return; }
		if ((el = t.closest('[data-wkoff]'))) { var wo = +el.getAttribute('data-wkoff'); S.wkOff = wo === 0 ? 0 : (S.wkOff || 0) + wo; render(); return; }
		if (t.closest('[data-moremoney]')) { S.moreMoney = !S.moreMoney; render(); return; }
		if (t.closest('[data-winsmore]')) { S.winsMore = !S.winsMore; render(); return; }
		if (t.closest('[data-connmore]')) { S.connMore = !S.connMore; render(); if (S.connMore) { setTimeout(function () { var c = document.querySelector('.dwdc-conn'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 50); } return; }
		if ((el = t.closest('[data-owcycle]'))) { // Owed list: each click moves to the next colour (none → green → yellow → red → none)
			e.preventDefault(); e.stopPropagation();
			var ocid = +el.getAttribute('data-owcycle'), occ = contact(ocid), ORD = ['', 'green', 'yellow', 'red'], onx = ORD[(ORD.indexOf((occ && occ.flag) || '') + 1) % ORD.length];
			if (occ) { occ.flag = onx; } if (S.full[ocid]) { S.full[ocid].flag = onx; }
			el.className = 'dd-flag f-' + (onx || 'none'); el.setAttribute('aria-label', 'Colour mark: ' + (onx || 'none'));
			clearTimeout(S.owcT && S.owcT[ocid]); S.owcT = S.owcT || {};
			S.owcT[ocid] = setTimeout(function () { api('/contact/' + ocid, 'POST', { flag: (contact(ocid) || {}).flag || '' }).then(function (x) { upsert(x); }).catch(fail); }, 600); // saves once you stop clicking
			return;
		}
		if ((el = t.closest('[data-flagset]'))) { e.preventDefault(); e.stopPropagation(); var fp = el.getAttribute('data-flagset').split(':'), fc = contact(+fp[0]); S.flagOpen = 0; if (fc) { fc.flag = fp[1]; } render(); api('/contact/' + fp[0], 'POST', { flag: fp[1] }).then(function (x) { upsert(x); }).catch(fail); return; }
		if ((el = t.closest('[data-flag]'))) { e.preventDefault(); e.stopPropagation(); var fid = +el.getAttribute('data-flag'); S.flagOpen = S.flagOpen === fid ? 0 : fid; render(); placeFlagMenu(); return; }
		if (S.flagOpen && !t.closest('.dd-flagm')) { S.flagOpen = 0; render(); }
		if ((el = t.closest('[data-bankrefresh]'))) { e.preventDefault(); e.stopPropagation(); if (el.classList.contains('spin')) { return; } el.classList.add('spin'); toast('Getting the latest balance…'); api('/plaid', 'POST', { action: 'balances' }).then(function (b) { if (S.bank && b && b.accounts) { S.bank.balances = b; } render(); toast(b && b.live_error ? 'Live balance not available from Plaid (' + b.live_error + '). Showing Plaid’s last stored balance.' : 'Live bank balance updated', !!(b && b.live_error)); }).catch(fail); return; }
		if ((el = t.closest('[data-tgopen]'))) { S.tgOpen = S.tgOpen || {}; S.tgOpen[+el.getAttribute('data-tgopen')] = true; }
		if ((el = t.closest('[data-actmove]'))) { e.preventDefault(); e.stopPropagation(); var am = el.getAttribute('data-actmove').split(':'); actMove(+am[0], am[1]); return; }
		if ((el = t.closest('[data-achip]'))) { S.achip = el.getAttribute('data-achip'); render(); return; }
		if (t.closest('[data-aqclear]')) { S.aq = ''; render(); return; }
		if ((el = t.closest('[data-pview]'))) { ddSet('dreamdesk-proj-view', el.getAttribute('data-pview')); render(); return; }
		if ((el = t.closest('[data-lsortmine]'))) { setSort(el.getAttribute('data-lsortmine'), 'mine'); render(); return; }
		if ((el = t.closest('[data-tdband]'))) { var tbk = el.getAttribute('data-tdband'), tco = {}; try { tco = JSON.parse(ddGet('dreamdesk-todos-collapsed', '{}')) || {}; } catch (er) { tco = {}; } tco[tbk] = !el.classList.contains('shut'); ddSet('dreamdesk-todos-collapsed', JSON.stringify(tco)); render(); return; }
		if ((el = t.closest('[data-tdseg]'))) { var tv = tdView(); tdSave(el.getAttribute('data-tdseg'), tv.q); render(); return; }
		if ((el = t.closest('[data-tlane]'))) { S.tlane = el.getAttribute('data-tlane'); render(); return; }
		if ((el = t.closest('[data-tfilt]'))) { ddSet('dreamdesk-todos-filter', el.getAttribute('data-tfilt')); render(); return; }
		if (t.closest('[data-clinkcopy]')) { var cl = app.querySelector('[data-clinkval]'); if (cl) { (navigator.clipboard ? navigator.clipboard.writeText(cl.value) : Promise.reject()).then(function () { toast('Link copied'); }, function () { cl.select(); document.execCommand('copy'); toast('Link copied'); }); } return; }
		if (t.closest('[data-clinknew]')) { if (confirm('Make a new Claude link? The old link stops working, so you will replace it in Claude’s connector settings.')) { api('/claude-link', 'POST', {}).then(function (x) { S.clink = x; render(); toast('New link made. Paste it into Claude.'); }).catch(fail); } return; }
		if (t.closest('[data-wlinkcopy]')) { var wl = app.querySelector('[data-wlinkval]'); if (wl) { (navigator.clipboard ? navigator.clipboard.writeText(wl.value) : Promise.reject()).then(function () { toast('Link copied'); }, function () { wl.select(); document.execCommand('copy'); toast('Link copied'); }); } return; }
		if (t.closest('[data-wlinknew]')) { if (confirm('Make a new widget link? The old link stops working, so you will paste the new one into the app.')) { api('/widget-link', 'POST', {}).then(function (x) { S.wlink = x; render(); toast('New link made. Copy it into the app.'); }).catch(fail); } return; }
		if ((el = t.closest('[data-aptab]'))) { ddSet('dreamdesk-ap-tab', el.getAttribute('data-aptab')); render(); return; }
		if (t.closest('[data-apcoll]')) { ddSet('dreamdesk-ap-collapsed', ddGet('dreamdesk-ap-collapsed', '0') === '1' ? '0' : '1'); render(); return; }
		if ((el = t.closest('[data-trvgo]'))) { S.trFocus = el.getAttribute('data-trvgo'); S.modal = null; if (location.hash === '#travel') { render(); } else { location.hash = 'travel'; } return; }
		if (t.closest('[data-lpast]')) { S.lPastOpen = !S.lPastOpen; render(); return; }
		if ((el = t.closest('[data-ldtog]'))) { S.ldOpen = S.ldOpen || {}; var ldk = el.getAttribute('data-ldtog'); S.ldOpen[ldk] = !S.ldOpen[ldk]; render(); return; }
		if ((el = t.closest('[data-ckopen]'))) { S.ckOpen = el.getAttribute('data-ckopen') || null; render(); return; }
		if ((el = t.closest('[data-ckphdel]'))) { var cf0 = el.closest('[data-ckform]'), ck0 = cf0.getAttribute('data-ckform'); ckDraftRead(cf0); var gone = el.getAttribute('data-ckphdel'); S.ckDraft[ck0].photos = S.ckDraft[ck0].photos.filter(function (x) { return x !== gone; }); api('/fitness-photo/' + gone, 'DELETE').catch(function () {}); render(); return; }
		if ((el = t.closest('[data-cksave]'))) { var cf = el.closest('[data-ckform]'), ckid = cf.getAttribute('data-ckform'), cd = ckDraftRead(cf); if (S.ckUploading) { toast('Wait for the photos to finish uploading'); return; } el.disabled = true; fitPost({ checkin: ckid, date: cd.date, wt: cd.wt, ws: cd.ws, note: cd.note, photos: cd.photos }).then(function (ok) { if (ok) { S.ckOpen = null; delete S.ckDraft[ckid]; toast('Check-in saved'); render(); } else { el.disabled = false; } }); return; }
		if (t.closest('[data-zoommodal]')) { S.newOpen = false; S.modal = { type: 'zoom' }; render(); return; }
		if (t.closest('[data-troutines]')) { S.tdRoutines = !S.tdRoutines; render(); return; }
		if ((el = t.closest('[data-taddlane]'))) { var tl = el.getAttribute('data-taddlane'), tin = app.querySelector('.dd-uadd [name=text]'), tkeep = tin ? tin.value : ''; ddSet('dreamdesk-add-lane', tl); render(); var tin2 = app.querySelector('.dd-uadd [name=text]'); if (tin2) { tin2.value = tkeep; tin2.focus(); } return; }
		if ((el = t.closest('[data-tddone]'))) { S.tdDone = S.tdDone || {}; var dk = el.getAttribute('data-tddone'); S.tdDone[dk] = !S.tdDone[dk]; render(); return; }
		if (t.closest('[data-tqclear]')) { S.tq = ''; tdSave(tdView().seg, ''); render(); return; }
		if ((el = t.closest('[data-tdclear]'))) { e.preventDefault(); e.stopPropagation(); S.tdDate = S.tdDate || {}; S.tdDate[el.getAttribute('data-tdclear')] = ''; tdRerender(); return; }
		if ((el = t.closest('[data-tdpick]'))) { var di = el.querySelector('input[type=date]'); if (di && !(DTP && DTP.input === di)) { openDtp(di, el); } return; }
		if ((el = t.closest('[data-tgrp]')) && el.classList.contains('dd-trow')) { var tg = +el.getAttribute('data-tgrp'), ex = tdExp(); ex[tg] = !ex[tg]; ddSet('dreamdesk-todos-expanded', JSON.stringify(Object.keys(ex).filter(function (k) { return ex[k]; }).map(Number))); render(); return; }
		if ((el = t.closest('[data-tgrp]'))) { var gid = +el.getAttribute('data-tgrp'); S.tgOpen = S.tgOpen || {}; S.tgOpen[gid] = !S.tgOpen[gid]; render(); return; }
		if ((el = t.closest('[data-showdone]'))) { S.showDone = !S.showDone; render(); return; }
		if ((el = t.closest('[data-review]'))) { S.modal = { type: 'review', vals: {}, off: {} }; render(); return; }
		if ((el = t.closest('[data-revpick]'))) { var rid = el.getAttribute('data-revpick'); S.modal.off[rid] = !S.modal.off[rid]; render(); return; }
		if ((el = t.closest('[data-revgo]'))) { reviewSend(el.getAttribute('data-revgo')); return; }
		if ((el = t.closest('[data-markup]'))) {
			e.stopPropagation();
			var mid = +el.getAttribute('data-markup'), mc = contact(mid), v = prompt('Paste the PinDrop review link for ' + (mc ? mc.name : 'this job') + ':', mc && mc.markup || '');
			if (v === null) { return; }
			save(mid, { markup: v.trim() }, v.trim() ? 'PinDrop link saved' : 'PinDrop link removed');
			return;
		}
		if ((el = t.closest('[data-cardtodo]'))) { e.stopPropagation(); S.cardTodo = +el.getAttribute('data-cardtodo'); render(); return; }
		if (t.closest('.dwdc-cardtodo')) { return; }
		if ((el = t.closest('[data-scroll]'))) { e.preventDefault(); var tg = document.getElementById(el.getAttribute('data-scroll')); if (tg) { tg.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
		if ((el = t.closest('[data-goto]'))) { go(el.getAttribute('data-goto')); return; }
		if ((el = t.closest('[data-cfilter]'))) { S.clientFilter = el.getAttribute('data-cfilter'); render(); return; }
		if (t.closest('[data-reload]')) { reload().then(function () { render(); toast('Up to date'); }).catch(fail); return; }
		if ((el = t.closest('[data-followup]'))) {
			e.stopPropagation();
			var fid = +el.getAttribute('data-followup'); el.disabled = true;
			api('/contact/' + fid + '/followup', 'POST', { days: 7 }).then(function (x) { upsert(x); return reload(); }).then(function () { render(); toast('Reminder set. You’ll get an email in a week.'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-mklead]'))) { e.stopPropagation(); save(+el.getAttribute('data-mklead'), { stage: 'contacted' }, 'Moved to leads'); return; }
		if ((el = t.closest('[data-arch]'))) { e.stopPropagation(); save(+el.getAttribute('data-arch'), { list: 'archive' }, 'Archived'); return; }
		if ((el = t.closest('[data-restore]'))) {
			e.stopPropagation();
			var rc = contact(+el.getAttribute('data-restore'));
			save(rc.id, { list: num(rc.price) || num(rc.billed) || num(rc.stripe) || num(rc.paypal) ? 'complete' : 'leads' }, 'Restored');
			return;
		}
		if ((el = t.closest('[data-pset]'))) {
			var ps = el.getAttribute('data-pset'), pd = { list: ps };
			if (ps === 'complete') { pd.completed = DWDC.today; }
			save(+el.getAttribute('data-pid'), pd, ps === 'complete' ? 'Marked complete' : 'Moved to ' + LABEL[ps]);
			return;
		}
		if ((el = t.closest('[data-pfilter]'))) { S.projFilter = el.getAttribute('data-pfilter'); render(); return; }
		if ((el = t.closest('[data-filter]'))) { S.leadFilter = el.getAttribute('data-filter'); render(); return; }
		if ((el = t.closest('[data-more]'))) { S.more[el.getAttribute('data-more')] = true; render(); return; }
		if ((el = t.closest('[data-delclient]'))) {
			var dk = clientRec(+el.getAttribute('data-delclient'));
			if (dk && confirm('Delete ' + dk.name + '? They have no projects. (It goes to the WordPress trash and can be restored.)')) {
				api('/client/' + dk.id, 'DELETE').then(function () { return reload(); }).then(function () { location.hash = 'clients'; toast(dk.name + ' deleted'); }).catch(fail);
			}
			return;
		}
		if ((el = t.closest('[data-wins]'))) {
			var wp = el.getAttribute('data-wins').split('|');
			S.modal = { type: 'wins', from: wp[0], to: wp[1], label: wp[2] }; render();
			return;
		}
		if ((el = t.closest('[data-purge]'))) {
			e.preventDefault(); e.stopPropagation();
			var pid = +el.getAttribute('data-purge'), pc = contact(pid), pblk = el.hasAttribute('data-block');
			if (!confirm((pblk ? 'Spam: delete ' : 'Delete ') + (pc ? (clientName(pc) || pc.name) : 'this lead') + ' completely' + (pblk ? ' and block their email' : '') + '?\n\nThis removes the lead, its notes and to-dos, its client record and the website form messages they sent.' + (pblk ? ' Their email can never send a website form again.' : '') + ' It can’t be undone.')) { return; }
			api('/lead/' + pid + (pblk ? '?block=1' : ''), 'DELETE').then(function () { drop(pid); return reload(); }).then(function () { toast(pblk ? 'Spam lead deleted · email blocked' : 'Lead deleted');if (route().view !== 'leads') { go('leads'); } else { render(); } }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-lstart]'))) {
			e.preventDefault(); e.stopPropagation();
			var lid = +el.getAttribute('data-lstart');
			api('/contact/' + lid, 'POST', { list: 'active', stage: 'active' }).then(function (x) { upsert(x); return reload(); }).then(function () { S.back = 'leads'; go('client/' + lid); toast('Project started: now in Active'); }).catch(fail);
			return;
		}
		if (t.closest('[data-adsconnect]') || (t.closest('[data-adsmodal]') && !(S.ads && S.ads.google))) {
			e.preventDefault(); S.modal = { type: 'adsconnect' }; render();
			api('/ads-script').then(function (x) { if (S.modal && S.modal.type === 'adsconnect') { S.modal.script = x.script; render(); } }).catch(fail);
			return;
		}
		if (t.closest('[data-meetconnect]')) {
			e.preventDefault(); S.modal = { type: 'meetconnect' }; render();
			api('/meetings').then(function (x) { if (S.modal && S.modal.type === 'meetconnect') { S.modal.script = x.script; render(); } }).catch(fail);
			return;
		}
		if (t.closest('[data-adsmodal]')) { e.preventDefault(); S.modal = { type: 'ads' }; render(); return; }
		if (t.closest('[data-spendmodal]')) { e.preventDefault(); S.modal = { type: 'spend' }; render(); return; }
		if (t.closest('[data-adscopy]')) { var ta = app.querySelector('.dwdc-adscript'); if (ta) { ta.select(); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { toast('Script copied'); }, function () { document.execCommand('copy'); toast('Script copied'); }); } return; }
		if ((el = t.closest('[data-incyear]'))) { S.incYear = el.getAttribute('data-incyear'); render(); return; }
		if (t.closest('[data-hinctog]')) { S.hincOpen = !S.hincOpen; try { localStorage.setItem('dwdHincOpen', S.hincOpen ? '1' : ''); } catch (er) {} render(); return; }
		if ((el = t.closest('a[data-also]'))) { window.open(el.getAttribute('data-also'), '_blank', 'noopener'); } // the link opens one Gmail account; this opens the other
		if ((el = t.closest('[data-nlack]'))) {
			el.disabled = true;
			api('/new-leads/' + el.getAttribute('data-nlack') + '/ack', 'POST', {}).then(function (x) { S.newLeads = (x && x.leads) || []; S.modal = S.newLeads.length ? { type: 'newlead' } : null; render(); toast('Confirmed: lead reviewed and contacted'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if (t.closest('[data-nlopen]')) { S.modal = null; S.nlLater = Date.now(); } // look at the lead; the alarm comes back within a minute until confirmed
		if ((el = t.closest('[data-mojdel]'))) {
			if (!confirm('Remove this Mojo’s Flight School payment?')) { return; }
			api('/income/mojos?id=' + encodeURIComponent(el.getAttribute('data-mojdel')), 'DELETE').then(function (x) { S.income = S.income || {}; S.income[x.year] = x; render(); toast('Removed'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-hincyear]'))) { S.hincYear = el.getAttribute('data-hincyear'); render(); return; }
		if ((el = t.closest('[data-incopen]'))) { S.incYear = el.getAttribute('data-incopen'); } // the page opens on the year the box shows
		if (t.closest('[data-mademodal]')) {
			e.preventDefault(); S.modal = { type: 'made' }; render();
			api('/made-month').then(function (x) { if (x && x.items) { S.madeM = x; render(); } }).catch(function () {}); // payments may have come in since the page loaded
			return;
		}
		if (t.closest('[data-connmodal]')) { e.preventDefault(); S.modal = { type: 'connects' }; render(); return; }
		if (t.closest('[data-owed]')) { e.preventDefault(); S.modal = { type: 'owed' }; render(); return; } // pop-up only, stay on this page
		if ((el = t.closest('[data-month]'))) {
			var ym = el.getAttribute('data-month');
			S.modal = { type: 'month', ym: ym, vals: {} }; render();
			api('/month?ym=' + ym).then(function (x) { if (S.modal && S.modal.type === 'month' && S.modal.ym === ym) { S.modal.rows = x.rows; render(); } }).catch(fail);
			return;
		}
		if (t.closest('[data-refresh]')) { runRefresh(); return; }
		if ((el = t.closest('[data-updel]'))) {
			if (!confirm('Delete ' + el.getAttribute('data-upname') + '? Its Upwork payments come out of your totals, unless another file covers them.')) { return; }
			api('/upwork-files/' + el.getAttribute('data-updel'), 'DELETE').then(function (r) { S.upRes = r; if (!r.error) { DWDC.upLast = DWDC.today; } return Promise.all([reload(), api('/sync').then(function (x) { S.sync = x; })]); }).then(function () { render(); toast('File deleted and totals updated'); }).catch(fail);
			return;
		}
		if (t.closest('[data-upagain]')) { var mp = {}; app.querySelectorAll('[data-upmap]').forEach(function (x) { if (x.value) { mp[x.getAttribute('data-upmap')] = +x.value; } }); upImport(null, mp); return; }
		if ((el = t.closest('[data-drivemk]'))) {
			e.preventDefault(); e.stopPropagation();
			var dv = el.getAttribute('data-drivemk').split(':'), did = +dv[0], dmail = dv[1] === 'email';
			if (dmail && !confirm('Email the Google Drive upload link to the client now?')) { return; }
			el.disabled = true; el.textContent = 'Working…';
			api('/contact/' + did + '/drive', 'POST', { email: dmail ? 1 : 0 }).then(function (x) { if (x.project) { upsert(x.project); S.full[did] = x.project; } render(); toast(x.warn ? x.warn : x.sent ? 'Drive folder ready · emailed to ' + x.sent : 'Drive folder ready', !!x.warn); }).catch(function (er) { render(); fail(er); });
			return;
		}
		if ((el = t.closest('[data-zprov]'))) {
			var zpv = el.getAttribute('data-zprov');
			if (!confirm(zpv === 'zoom' ? 'Switch meeting invites back to Zoom?' : 'Use Google Meet for meeting invites?')) { return; }
			api('/zoom', 'POST', { provider: zpv }).then(function () { location.reload(); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-zsave]'))) {
			var zv = function (a) { var x = app.querySelector('[' + a + ']'); return x ? x.value.trim() : ''; };
			el.disabled = true; el.textContent = 'Testing…';
			api('/zoom', 'POST', { account: zv('data-zacc'), client: zv('data-zcli'), secret: zv('data-zsec'), pmi: zv('data-zpmi') }).then(function (x) { DWDC.zoomReady = !!x.ready; S.zm = null; render(); toast(x.api ? 'Zoom connected' : x.ready ? 'Zoom link saved' : 'Saved'); }).catch(function (er) { el.disabled = false; el.textContent = 'Save & test'; fail(er); });
			return;
		}
		if ((el = t.closest('[data-drvsave]'))) {
			var du = app.querySelector('[data-drvurl]'); el.disabled = true; el.textContent = 'Testing…';
			api('/drive', 'POST', { url: du ? du.value.trim() : '' }).then(function (x) { DWDC.driveReady = !!x.ready; S.drv = null; render(); toast(x.ready ? 'Google Drive connected' : 'Google Drive disconnected'); }).catch(function (er) { el.disabled = false; el.textContent = 'Save & test'; fail(er); });
			return;
		}
		if ((el = t.closest('[data-copy]'))) { var cv = el.getAttribute('data-copy'); (navigator.clipboard ? navigator.clipboard.writeText(cv) : Promise.reject()).then(function () { toast('Link copied'); }, function () { prompt('Copy this link:', cv); }); return; }
		if ((el = t.closest('[data-synsave]'))) {
			var box = el.closest('.dwdc-conn'), body = {};
			box.querySelectorAll('[data-sk]').forEach(function (x) { if (x.value.trim()) { body[x.getAttribute('data-sk')] = x.value.trim(); } });
			if (!Object.keys(body).length) { toast('Paste the details first', true); return; }
			el.disabled = true; el.textContent = 'Saving…';
			api('/sync', 'POST', body).then(function () { return api('/sync'); }).then(function (x) { S.sync = x; render(); toast('Saved'); }).catch(function (e) { el.disabled = false; el.textContent = 'Save'; fail(e); });
			return;
		}
		if ((el = t.closest('[data-askai]'))) { chatOpen(el.getAttribute('data-askai') === 'personal' || route().view === 'personal' ? 'personal' : ''); return; }
		if (t.closest('[data-pconnopen]')) { S.pConnOpen = !S.pConnOpen; render(); return; }
		if (t.closest('[data-openconn]')) { e.preventDefault(); S.pConnOpen = true; if (location.hash !== '#personal') { location.hash = 'personal'; } else { render(); } setTimeout(function () { var c = document.querySelector('.dwdc-pconn'); if (c) { c.scrollIntoView({ behavior: 'smooth' }); } }, 300); return; }
		if ((el = t.closest('[data-bmonth]'))) { if (el.getAttribute('data-bmonth')) { S.bMonth = el.getAttribute('data-bmonth'); S.bCat = ''; render(); } return; }
		if ((el = t.closest('[data-bcat]'))) { var bc = el.getAttribute('data-bcat'); S.bCat = S.bCat === bc ? '' : bc; render(); return; }
		if ((el = t.closest('[data-mbox]'))) { var mk = el.getAttribute('data-mbox'), mc = el.closest('.dd-mb') || el.closest('.dd-stats'); S.mbox = S.mbox || {}; S.mbox[mk] = !S.mbox[mk]; if (mc) { mc.classList.toggle('mopen', S.mbox[mk]); } el.setAttribute('aria-expanded', S.mbox[mk]); return; }
		if ((el = t.closest('[data-mball]'))) { S.mbAll = !S.mbAll; var ms = el.closest('.dd-sched'); if (ms) { ms.classList.toggle('mall', S.mbAll); } el.textContent = S.mbAll ? 'Show less' : 'Show more'; return; }
		if ((el = t.closest('[data-statsmore]'))) { var sc2 = el.closest('.dd-stats'), so = !sc2.classList.contains('open'); sc2.classList.toggle('open', so); el.setAttribute('aria-expanded', so); el.querySelector('span').textContent = so ? 'Show less' : 'Show more'; ddSet('dreamdesk-stats-open', so ? '1' : ''); return; }
		if ((el = t.closest('[data-sumgo]'))) { var sgo = +el.getAttribute('data-sumgo'); S.sumBusy = sgo; S.sumErr = ''; render(); api('/contact/' + sgo + '/summary', 'POST', {}).then(function (x) { if (S.full[sgo]) { S.full[sgo].ai_summary = x; } S.sumBusy = 0; render(); toast('Summary updated'); }).catch(function (er) { S.sumBusy = 0; S.sumErr = er && er.message; render(); }); return; }
		if ((el = t.closest('[data-stgedit]'))) { S.stgEdit = +el.getAttribute('data-stgedit'); render(); var si3 = app.querySelector('.dd-stgf input'); if (si3) { si3.focus(); si3.select(); } return; }
		if (t.closest('[data-stgcancel]')) { S.stgEdit = 0; render(); return; }
		if ((el = t.closest('[data-drvfresh]'))) { var dfi = +el.getAttribute('data-drvfresh'); if ((S.drvBusy = S.drvBusy || {})[dfi]) { return; } S.drvBusy[dfi] = 1; render(); api('/contact/' + dfi + '/drive-files?fresh=1').then(function (x) { (S.drvF = S.drvF || {})[dfi] = x; S.drvBusy[dfi] = 0; render(); }).catch(function (e) { S.drvBusy[dfi] = 0; render(); fail(e); }); return; }
		if ((el = t.closest('[data-stgclear]'))) { var sgc = +el.getAttribute('data-stgclear'); el.disabled = true; api('/contact/' + sgc, 'POST', { staging: '' }).then(function (x) { upsert(x); S.full[sgc] = x; S.stgEdit = 0; render(); toast('Staging URL removed'); }).catch(function (e) { el.disabled = false; fail(e); }); return; }
		if ((el = t.closest('[data-stgmk]'))) { var mu = app.querySelector('[data-mkurl]'); if (mu) { mu.scrollIntoView({ behavior: 'smooth', block: 'center' }); mu.focus(); } return; }
		if ((el = t.closest('[data-tnodue]'))) { e.preventDefault(); e.stopPropagation(); S.modal = null; clearDue(el.getAttribute('data-tnodue')); return; } // red "Overdue": take it out of overdue
		if ((el = t.closest('[data-schedtask]')) && !t.closest('a')) { S.modal = { type: 'schedtask', key: el.getAttribute('data-schedtask') }; render(); return; }
		// Reset opens a small menu: Tomorrow, In 2 days, In 3 days, or pick a day.
		if ((el = t.closest('[data-tresetd]'))) { e.preventDefault(); e.stopPropagation(); var rd = el.getAttribute('data-tresetd').split('|'); S.modal = null; resetDue(rd[0], rd[1]); return; }
		if (t.closest('.dd-rmenu')) { e.stopPropagation(); return; }
		if ((el = t.closest('[data-treset]'))) { e.preventDefault(); e.stopPropagation(); var rk = el.getAttribute('data-treset'); S.rMenu = S.rMenu === rk ? null : rk; render(); return; }
		if (S.rMenu) { S.rMenu = null; render(); }
		if ((el = t.closest('[data-pcverify]'))) {
			var pv = +el.getAttribute('data-pcverify'); S.pcv = S.pcv || {}; S.pcvBusy = pv; render();
			api('/paycheck/verify', 'POST', { task: pv }).then(function (x) { S.pcv[pv] = x; S.pcvBusy = 0; if (x.done) { var tk = S.tasks.find(function (y) { return y.id === pv; }); if (tk) { tk.done = true; } toast('Both payments are real. Ticked off.'); } render(); }).catch(function (e) { S.pcvBusy = 0; render(); fail(e); });
			return;
		}
		if ((el = t.closest('[data-stdone]'))) {
			var sk = el.getAttribute('data-stdone'), sid = sk.slice(2); S.modal = null;
			if (sk.slice(0, 1) === 'w') { setDone(+sid); } else { var sp = (pData().todos || []).find(function (x) { return String(x.id) === sid; }); if (sp) { sp.done = !sp.done; render(); pSave('todos', { id: sp.id, done: sp.done }, sp.done ? 'Done' : 'Not done'); } }
			return;
		}
		if ((el = t.closest('[data-sthide]'))) { schedHide(el.getAttribute('data-sthide')); S.modal = null; render(); toast('Removed from today’s schedule (still on your to-do list)'); return; }
		if ((el = t.closest('[data-stedit]'))) { var ek = el.getAttribute('data-stedit'); S.modal = ek.slice(0, 1) === 'w' ? { type: 'task', id: +ek.slice(2), vals: {} } : { type: 'ptask', id: ek.slice(2), vals: {} }; render(); return; }
		if ((el = t.closest('[data-schedgrp]'))) { S.schedOpen = S.schedOpen || {}; var sgp = el.getAttribute('data-schedgrp'); S.schedOpen[sgp] = el.getAttribute('aria-expanded') !== 'true'; render(); return; }
		if ((el = t.closest('[data-billadd]'))) { var bsc = el.getAttribute('data-billadd'); S.modal = { type: 'billadd', scope: bsc || '', vals: {} }; render(); focusIn('.dd-billf [name=name]'); return; }
		if ((el = t.closest('[data-billedit]'))) { var be = (pData().bills || []).find(function (x) { return x.id === el.getAttribute('data-billedit'); }); S.billMenu = 0; if (be) { S.modal = { type: 'billadd', bill: be, vals: {} }; render(); } return; }
		if ((el = t.closest('[data-billmove]'))) { var bmv = (pData().bills || []).find(function (x) { return x.id === el.getAttribute('data-billmove'); }); S.billMenu = 0; if (bmv) { var nb = JSON.parse(JSON.stringify(bmv)); nb.scope = bmv.scope === 'business' ? 'personal' : 'business'; pSave('bills', nb, 'Moved to ' + (nb.scope === 'business' ? 'Business' : 'Personal')); } return; }
		if ((el = t.closest('[data-billmenu]'))) { e.stopPropagation(); var bmid = el.getAttribute('data-billmenu'); S.billMenu = S.billMenu === bmid ? 0 : bmid; S.subLabel = 0; render(); return; }
		if ((el = t.closest('[data-sublabel]'))) { e.stopPropagation(); var slm = el.getAttribute('data-sublabel'); S.subLabel = S.subLabel === slm ? 0 : slm; S.billMenu = 0; render(); return; }
		if ((el = t.closest('[data-evdone]'))) {
			var ek = el.getAttribute('data-evdone'), epid = el.getAttribute('data-evpid'), ed0 = evDone(), ed1 = {}; Object.keys(ed0).forEach(function (k) { if (k.slice(0, 10) >= DWDC.today) { ed1[k] = 1; } });
			var setEv = function (on) { if (on) { ed1[ek] = 1; } else { delete ed1[ek]; } ddSet('dreamdesk-ev-done', JSON.stringify(ed1)); };
			var was = !!ed1[ek]; setEv(!was);
			// A Google Calendar item is also marked done in Dream Desk, so it's gone on every device.
			var ePD = epid ? pData() : null, eIt = ePD && (ePD.todos || []).find(function (x) { return String(x.id) === epid; });
			if (eIt) { eIt.done = !was; pSave('todos', eIt); }
			render();
			if (!was) { toastUndo('Done · taken off today’s schedule', function () { setEv(false); if (eIt) { eIt.done = false; pSave('todos', eIt); } render(); }); }
			return;
		}
		if ((el = t.closest('[data-attign]'))) { var ig = {}; try { ig = JSON.parse(ddGet('dreamdesk-att-ignored', '{}')) || {}; } catch (e2) { ig = {}; } var fv = !!el.getAttribute('data-forever'); ig[el.getAttribute('data-attign')] = fv ? -1 : Date.now() + 864e5; ddSet('dreamdesk-att-ignored', JSON.stringify(ig)); render(); toast(fv ? 'Dismissed for good' : 'Hidden for 24 hours'); return; }
		if ((el = t.closest('[data-azip]'))) {
			var zid = +el.getAttribute('data-azip'); S.azBusy = S.azBusy || {}; if (S.azBusy[zid]) { return; }
			S.azBusy[zid] = 1; render(); toast('Zipping every file…');
			api('/contact/' + zid + '/assets-zip', 'POST', el.getAttribute('data-new') ? { new: 1 } : {}).then(function (x) {
				S.azBusy[zid] = 0; if (S.full[zid]) { S.full[zid].new_assets = []; S.full[zid].new_assets_n = 0; } var zc = contact(zid); if (zc) { zc.new_assets_n = 0; } render();
				var zp = x.parts && x.parts.length ? x.parts : [{ url: x.url, name: x.name }];
				// One download per zip (each under 25 MB so it can go straight into Claude), a moment apart so the browser allows them all.
				zp.forEach(function (p, i) { setTimeout(function () { var a = document.createElement('a'); a.href = p.url; a.download = p.name; document.body.appendChild(a); a.click(); a.remove(); }, i * 900); });
				toast(x.files + ' file' + (x.files === 1 ? '' : 's') + (zp.length > 1 ? ' in ' + zp.length + ' zips (each under 25 MB, for Claude). If your browser asks, allow multiple downloads' : ' in the zip') + (x.skipped ? '. ' + x.skipped + ' could not be added and are listed inside as links' : ''));
			}).catch(function (e) { S.azBusy[zid] = 0; render(); fail(e); });
			return;
		}
		if ((el = t.closest('[data-meetdel]'))) {
			var mdId = el.getAttribute('data-meetdel'), mdP = +el.getAttribute('data-pid');
			if (!confirm('Remove “' + (el.getAttribute('data-t') || 'this meeting') + '” from this project? It stays in Fireflies.')) { return; }
			api('/fireflies', 'POST', { id: mdId, pid: 0 }).then(function () { if (S.full[mdP]) { S.full[mdP].meetings = (S.full[mdP].meetings || []).filter(function (x) { return x.id !== mdId; }); } render(); toast('Meeting removed from this project'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-meetcopy]'))) { meetCopy(el.getAttribute('data-meetcopy').split(','), el); return; }
		if ((el = t.closest('[data-meetopen]'))) { S.meetOpen = S.meetOpen || {}; var mo = el.getAttribute('data-meetopen'); S.meetOpen[mo] = !S.meetOpen[mo]; render(); return; }
		if ((el = t.closest('[data-meettx]'))) { var mx2 = S.modal = { type: 'meettx', title: el.getAttribute('data-t') || 'Transcript', text: null }; render(); api('/fireflies?transcript=' + encodeURIComponent(el.getAttribute('data-meettx'))).then(function (x) { if (S.modal === mx2) { mx2.text = x.text; render(); } }).catch(function (e) { if (S.modal === mx2) { S.modal = null; render(); } fail(e); }); return; }
		if ((el = t.closest('[data-xport]'))) {
			var xid = +el.getAttribute('data-xport'); S.xBusy = S.xBusy || {}; if (S.xBusy[xid]) { return; }
			S.xBusy[xid] = 1; render(); toast('Collecting everything and writing the design brief. This can take a minute or two.');
			api('/contact/' + xid + '/export', 'POST', {}).then(function (x) {
				S.xBusy[xid] = 0; if (S.full[xid]) { S.full[xid].new_assets = []; S.full[xid].new_assets_n = 0; } var xc = contact(xid); if (xc) { xc.new_assets_n = 0; } if (x.task && S.tasks) { S.tasks.push(x.task); S.ptodoOpen = S.ptodoOpen || {}; S.ptodoOpen[xid] = true; } render();
				var a = document.createElement('a'); a.href = x.url; a.download = x.name; document.body.appendChild(a); a.click(); a.remove();
				toast('Zip ready: ' + x.meetings + ' meeting' + (x.meetings === 1 ? '' : 's') + ', ' + x.emails + ' emails, ' + x.files + ' file' + (x.files === 1 ? '' : 's') + (x.skipped ? ' (' + x.skipped + ' listed as links)' : '') + (x.task ? '. Added a to-do to review it' : '') + (x.design ? ', plus the design brief' : '. No design brief: ' + (x.design_error || 'Claude returned nothing')));
			}).catch(function (e) { S.xBusy[xid] = 0; render(); fail(e); });
			return;
		}
		if ((el = t.closest('[data-txtfresh]'))) { if (S.txt) { delete S.txt[+el.getAttribute('data-txtfresh')]; } render(); return; }
		if ((el = t.closest('[data-txtsend]'))) {
			var tid = +el.getAttribute('data-txtsend'), tin = app.querySelector('[data-txtin="' + tid + '"]'), tval = tin ? tin.value.trim() : '', tph = el.getAttribute('data-ph');
			if (!tval) { if (tin) { tin.focus(); } return; }
			S.txtBusy = S.txtBusy || {}; S.txtDraft = S.txtDraft || {}; S.txtBusy[tid] = 1; S.txtDraft[tid] = tval; render();
			api('/contact/' + tid + '/texts', 'POST', { to: tph, text: tval }).then(function (x) {
				S.txtBusy[tid] = 0; S.txtDraft[tid] = '';
				if (S.txt && S.txt[tid]) { S.txt[tid].list = (S.txt[tid].list || []).concat([x.message]); S.txt[tid].error = ''; }
				render(); toast('Text sent to ' + (x.phone || tph));
				var tl = app.querySelector('[data-txl]'); if (tl) { tl.scrollTop = 0; }
			}).catch(function (e) { S.txtBusy[tid] = 0; render(); fail(e); });
			return;
		}
		if ((el = t.closest('[data-invnew]'))) { var ivc = S.full[+el.getAttribute('data-invnew')] || {}; S.modal = { type: 'invoice', project: +el.getAttribute('data-invnew'), vals: { via: ivc.pay_method === 'PayPal' ? 'paypal' : 'stripe', due: '7', email: ivc.email || '', name: ivc.person || clientName(ivc) || '', memo: '' }, items: [{ d: ivc.name || '', a: num(ivc.balance) ? String(num(ivc.balance)) : '' }] }; render(); focusIn(ivc.email ? '[name=a]' : '[name=email]'); return; }
		if (S.modal && S.modal.type === 'invoice' && (t.closest('[data-invadd]') || t.closest('[data-invdel]') || t.closest('[data-invsave]'))) {
			var ivm = S.modal, ivf = app.querySelector('[data-invform]'), ivd = [].slice.call(ivf.querySelectorAll('[name=d]')), iva = [].slice.call(ivf.querySelectorAll('[name=a]'));
			ivm.items = ivd.map(function (x, i) { return { d: x.value.trim(), a: iva[i].value }; });
			['via', 'due', 'email', 'name', 'memo', 'repeat'].forEach(function (k) { ivm.vals[k] = ivf.querySelector('[name=' + k + ']').value.trim(); });
			ivm.err = '';
			if (t.closest('[data-invadd]')) { ivm.items.push({ d: '', a: '' }); render(); var ivl = app.querySelectorAll('[data-invform] [name=d]'); if (ivl.length) { ivl[ivl.length - 1].focus(); } return; }
			if ((el = t.closest('[data-invdel]'))) { ivm.items.splice(+el.getAttribute('data-invdel'), 1); render(); return; }
			var ivsend = t.closest('[data-invsave]').getAttribute('data-invsave') === 'send', ivok = ivm.items.filter(function (x) { return parseFloat(x.a) > 0; });
			if (!/^\S+@\S+\.\S+$/.test(ivm.vals.email)) { ivm.err = 'Add the client’s email address so the invoice has somewhere to go.'; render(); focusIn('[name=email]'); return; }
			if (!ivok.length) { ivm.err = 'Add at least one line with an amount.'; render(); focusIn('[name=a]'); return; }
			ivm.busy = true; render();
			api('/contact/' + ivm.project + '/invoices', 'POST', { via: ivm.vals.via, due: ivm.vals.due, email: ivm.vals.email, name: ivm.vals.name, memo: ivm.vals.memo, items: ivok, send: ivsend, repeat: ivm.vals.repeat }).then(function (x) {
				if (S.full[ivm.project]) { S.full[ivm.project].invoices = x.invoices; }
				if (S.modal === ivm) { S.modal = null; } render(); toast((ivsend ? 'Invoice sent to ' + ivm.vals.email : 'Draft invoice saved') + (ivm.vals.repeat === 'yearly' ? ' · repeats every year' : ''));
			}).catch(function (e) { ivm.busy = false; ivm.err = (e && e.message) || 'Something went wrong.'; api('/contact/' + ivm.project + '/invoices').then(function (x) { if (S.full[ivm.project]) { S.full[ivm.project].invoices = x.invoices; } render(); }).catch(function () { render(); }); });
			return;
		}
		if ((el = t.closest('[data-invact]'))) {
			var iact = el.getAttribute('data-invact'), ipid = route().id, iid = el.getAttribute('data-inv');
			if (iact === 'cancel' && !confirm(el.textContent.indexOf('Delete') === 0 ? 'Delete this draft invoice?' : 'Cancel this invoice? The client is told it no longer needs paying.')) { return; }
			el.disabled = true;
			api('/contact/' + ipid + '/invoices', 'POST', { act: iact, invoice: iid }).then(function (x) { if (S.full[ipid]) { S.full[ipid].invoices = x.invoices; } render(); toast(iact === 'send' ? 'Invoice sent' : iact === 'stop' ? 'Stopped: no more yearly invoices' : 'Invoice cancelled'); }).catch(function (e) { el.disabled = false; fail(e); });
			return;
		}
		if ((el = t.closest('[data-subamt]'))) { S.subAmt = el.getAttribute('data-subamt'); render(); var sai = app.querySelector('[data-subamtv]'); if (sai) { sai.focus(); sai.select(); } return; }
		if (t.closest('[data-subamtcancel]')) { S.subAmt = 0; render(); return; }
		if ((el = t.closest('[data-subamtsave]'))) { var sav = el.parentNode.querySelector('[data-subamtv]'), rst = el.hasAttribute('data-reset'), sam = rst ? '' : (sav ? String(sav.value).trim() : ''); if (!rst && (sam === '' || isNaN(+sam) || +sam < 0)) { if (sav) { sav.focus(); } return; } S.subAmt = 0; api('/bank', 'POST', { sub: el.getAttribute('data-subamtsave'), monthly: rst ? '' : +sam }).then(function (d6) { S.bank = d6; S.sg = null; render(); toast(rst ? 'Back to the bank amount' : 'Monthly amount saved'); }).catch(fail); return; }
		if (t.closest('[data-subcatcancel]')) { S.subCatNew = 0; render(); return; }
		if ((el = t.closest('[data-subcatsave]'))) { var sci = el.parentNode.querySelector('[data-subcatnew]'), scn = sci ? String(sci.value).trim() : ''; if (!scn) { if (sci) { sci.focus(); } return; } S.subCatNew = 0; api('/bank', 'POST', { sub: el.getAttribute('data-subcatsave'), category: scn }).then(function (d5) { S.bank = d5; render(); toast('Category “' + scn + '” saved'); }).catch(fail); return; }
		if ((el = t.closest('[data-subkind]'))) { var skv = el.getAttribute('data-v'); api('/bank', 'POST', { sub: el.getAttribute('data-subkind'), kind: skv }).then(function (d3) { S.bank = d3; render(); toast(skv === 'bill' ? 'Filed as a bill' : 'Filed as a subscription'); }).catch(fail); return; }
		if ((el = t.closest('[data-subscope]'))) { var ssm = el.getAttribute('data-subscope'), ssv = el.getAttribute('data-v'); S.subLabel = 0; api('/bank', 'POST', { sub: ssm, scope: ssv }).then(function (d2) { S.bank = d2; render(); toast(ssv ? 'Label saved' : 'Label removed'); }).catch(fail); return; }
		if ((el = t.closest('[data-cudis]'))) { var cd = cuDismissed(); cd[el.getAttribute('data-cudis')] = Date.now(); ddSet('dreamdesk-cleanup-dismissed', JSON.stringify(cd)); render(); return; }
		if ((el = t.closest('[data-cuhide]'))) { api('/bank', 'POST', { sub: el.getAttribute('data-cuhide'), status: 'ignore' }).then(function (d3) { S.bank = d3; render(); toast('Hidden'); }).catch(fail); return; }
		if ((el = t.closest('[data-jump]'))) { var jt = document.getElementById('dd-lane-' + el.getAttribute('data-jump')); if (jt) { jt.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
		if ((S.billMenu || S.subLabel) && !t.closest('.dd-bm')) { S.billMenu = 0; S.subLabel = 0; render(); }
		if ((el = t.closest('[data-subchip]'))) { S.subChip = el.getAttribute('data-subchip'); render(); return; }
		if (t.closest('[data-subhidden]')) { S.subHidden = !S.subHidden; render(); return; }
		if ((el = t.closest('[data-subhide]'))) { if (!confirm('Hide ' + el.getAttribute('data-name') + ' from subscriptions? You can show it again from “Hidden” at the bottom.')) { return; } api('/bank', 'POST', { sub: el.getAttribute('data-subhide'), status: 'ignore' }).then(function (d) { S.bank = d; render(); toast('Hidden'); }).catch(fail); return; }
		if ((el = t.closest('[data-sub]'))) { var sst = el.getAttribute('data-st'), sm = el.getAttribute('data-sub'), scur = ((S.bank && S.bank.subs) || []).find(function (x) { return x.merchant === sm; }); api('/bank', 'POST', { sub: sm, status: scur && scur.status === sst ? '' : sst }).then(function (d) { S.bank = d; render(); }).catch(fail); return; }
		if (t.closest('[data-plkeys]')) { var plk = {}; app.querySelectorAll('[data-plk]').forEach(function (x) { plk[x.getAttribute('data-plk')] = x.value.trim(); }); api('/plaid', 'POST', { action: 'keys', client_id: plk.client_id, secret: plk.secret }).then(function (d) { S.plaid = d; render(); toast('Plaid keys saved'); }).catch(fail); return; }
		if (t.closest('[data-plconnect]')) { plaidConnect(); return; }
		if (t.closest('[data-plsync]')) { toast('Syncing…'); api('/plaid', 'POST', { action: 'sync' }).then(function (d) { S.plaid = d; S.bank = null; render(); toast((d.sync && d.sync.added || 0) + ' new transactions'); }).catch(fail); return; }
		if ((el = t.closest('[data-plremove]'))) { if (!confirm('Disconnect this bank from Dream Desk? Transactions already imported stay.')) { return; } api('/plaid', 'POST', { action: 'remove', id: el.getAttribute('data-plremove') }).then(function (d) { S.plaid = d; render(); }).catch(fail); return; }
		if ((el = t.closest('[data-trendsnow]'))) { el.textContent = 'Checking…'; api('/trends', 'POST', {}).then(function (x) { S.trends = x; render(); toast('Trends updated'); }).catch(fail); return; }
		if (t.closest('[data-syncopen]')) { S.syncOpen = !S.syncOpen; render(); return; }
		if (t.closest('[data-connopen]')) { S.connOpen = !S.connOpen; render(); return; }
		if ((el = t.closest('[data-cyear]'))) { S.cYear = el.getAttribute('data-cyear'); render(); return; }
		if ((el = t.closest('[data-rvpick]'))) { S.revSel = S.revSel || {}; var rp = el.getAttribute('data-rvpick'); S.revSel[rp] = !S.revSel[rp]; render(); return; }
		if (t.closest('[data-rvall]')) { S.revSel = S.revSel || {}; var rbs = app.querySelectorAll('[data-rvpick]'), anyOff = [].some.call(rbs, function (x) { return !S.revSel[x.getAttribute('data-rvpick')]; }); rbs.forEach(function (x) { S.revSel[x.getAttribute('data-rvpick')] = anyOff; }); render(); return; }
		if ((el = t.closest('[data-revchip]'))) { S.revChip = el.getAttribute('data-revchip'); S.revPage = 1; render(); return; }
		if (t.closest('[data-revreset]')) { S.revChip = 'all'; S.revQ = ''; render(); return; }
		if ((el = t.closest('[data-revupt]'))) { var ruk = clientRec(+el.getAttribute('data-revupt')); if (ruk) { S.revUp = S.revUp || revUpSaved(); S.revUp[ruk.id] = !revUp(ruk); ddSet('dreamdesk-rev-upwork', JSON.stringify(S.revUp)); render(); } return; }
		if ((el = t.closest('[data-revmark]'))) {
			var mids = Object.keys(S.revSel || {}).filter(function (k) { return S.revSel[k]; }).map(Number);
			if (!mids.length || !confirm('Mark ' + mids.length + ' client' + (mids.length === 1 ? '' : 's') + ' as asked (no email is sent)?')) { return; }
			api('/reviews', 'POST', { ids: mids, mark: 1 }).then(function () { S.revSel = {}; return reload(); }).then(function () { render(); toast('Marked as asked'); }).catch(fail);
			return;
		}
		if ((el = t.closest('[data-revpage]'))) { S.revPage = +el.getAttribute('data-revpage'); render(); window.scrollTo(0, 0); return; }
		if (t.closest('[data-revclear]')) { S.revSel = {}; render(); return; }
		if ((el = t.closest('[data-revsend]'))) { sendReviews(el); return; }
		if (t.closest('[data-appinstall]')) { if (INSTALL) { INSTALL.prompt(); INSTALL.userChoice.then(function () { INSTALL = null; render(); }); } return; }
		if ((el = t.closest('[data-appmail]'))) { // send the install link to Mike's own inbox, to open on the computer
			el.disabled = true;
			api('/send-email', 'POST', { to: 'mike@dreamwebdigital.com', subject: 'Install Dream Desk on this computer', text: 'Open this link on your computer in Chrome, sign in, then click the install icon at the right end of the address bar:\n\n' + (DWDC.app || location.origin + '/desk/') + '?install=1' })
				.then(function () { toast('Link emailed to mike@dreamwebdigital.com'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if (t.closest('[data-appinfo]')) { S.modal = { type: 'app', vals: {} }; render(); return; }
		if (t.closest('[data-appoff]')) { appOff(); return; }
		if ((el = t.closest('[data-ppladd]'))) { S.addPpl = el.getAttribute('data-ppladd') === '1' ? route().id : 0; render(); setTimeout(function () { var x = app.querySelector('.dwdc-pplf [name=name]'); if (x) { x.focus(); } }, 0); return; }
		if ((el = t.closest('[data-pplmain]'))) { var pc = S.full[route().id] || contact(route().id), pl = peopleOf(pc); savePeople(pc, pl, pl[+el.getAttribute('data-pplmain')]); return; }
		if ((el = t.closest('[data-pplrm]'))) { var rc = S.full[route().id] || contact(route().id), rl = peopleOf(rc), gone = rl[+el.getAttribute('data-pplrm')]; if (confirm('Remove ' + (gone.name || gone.email) + ' from this project?')) { rl.splice(+el.getAttribute('data-pplrm'), 1); savePeople(rc, rl); } return; }
		if (t.closest('[data-edit]')) { S.edit = !S.edit; render(); if (S.edit) { setTimeout(function () { var ed = document.getElementById('pv3-edit'); if (ed) { ed.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 30); } return; }
		var r = route();
		if (t.closest('[data-paid]')) { markPaid(r.id); return; }
		if ((el = t.closest('[data-set]'))) {
			var to = el.getAttribute('data-set');
			save(r.id, { list: to }, { limbo: 'Moved to limbo', hold: 'Put on hold', active: 'Back in active jobs', archive: 'Archived', leads: 'Restored to leads' }[to]);
			return;
		}
		if (t.closest('[data-complete]')) {
			save(r.id, { list: 'complete', completed: DWDC.today }, 'Marked complete') // owed is never changed here: only Mike changes it.then(function () { S.back = 'completed'; go('completed'); });
			return;
		}
		if ((el = t.closest('[data-del-job]'))) {
			var c = S.full[r.id], jobs = (c.jobs || []).slice(); jobs.splice(+el.getAttribute('data-del-job'), 1);
			save(r.id, { jobs: jobs }); return;
		}
		if ((el = t.closest('[data-mkkeysave]'))) {
			var kv = (document.querySelector('[data-mkkey]') || {}).value || '';
			if (!kv.trim()) { toast('Paste your PinDrop API key first', true); return; }
			el.disabled = true;
			api('/markup-key', 'POST', { key: kv.trim() }).then(function () { DWDC.mkReady = true; render(); toast('PinDrop connected'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-mkcreate]'))) {
			var su = ((document.querySelector('[data-mkurl]') || {}).value || '').trim();
			if (!su) { toast('Paste the staging site URL first', true); return; }
			if (!/^https?:\/\//i.test(su)) { su = 'https://' + su; }
			var rid2 = route().id;
			el.disabled = true; el.textContent = 'Creating…';
			api('/contact/' + rid2 + '/markup-create', 'POST', { url: su }).then(function (x) { upsert(x); S.full[x.id] = x; render(); if (x.markup && navigator.clipboard) { navigator.clipboard.writeText(x.markup).catch(function () {}); } toast('PinDrop link created and copied'); })
				.catch(function (er) { if (er.data && er.data.needs_key) { DWDC.mkReady = false; render(); } else { el.disabled = false; el.textContent = 'Create PinDrop link'; } fail(er); });
			return;
		}
		if ((el = t.closest('[data-accshow]'))) { var pw = el.parentNode.querySelector('[data-accpw]'); if (pw) { pw.hidden = !pw.hidden; pw.nextSibling.hidden = !pw.hidden; el.textContent = pw.hidden ? 'Hide' : 'Show'; } return; }
		if ((el = t.closest('[data-accdel]'))) { var ad = el.getAttribute('data-accdel').split(':'); if (!confirm('Delete this login from Dream Desk?')) { return; } api('/contact/' + ad[0] + '/access', 'POST', { act: 'del', i: +ad[1] }).then(function () { S.acc[ad[0]] = undefined; render(); }).catch(fail); return; }
		if ((el = t.closest('[data-access]'))) {
			e.preventDefault();
			var acid = el.getAttribute('data-access'), acc = S.full[acid] || contact(acid) || {}, acem = acc.email || (clientOf(acc) || {}).email || '';
			if (!acem) { acem = (prompt('Client’s email address:') || '').trim(); if (!acem) { return; } }
			var acw = window.open(DWDC.api + '/contact/' + acid + '/access-email?_wpnonce=' + encodeURIComponent(DWDC.nonce), '_blank');
			setTimeout(function () {
				if (!confirm('Send the website access request to ' + acem + '?\n\nA preview opened in a new tab.')) { return; }
				el.disabled = true;
				api('/contact/' + acid + '/access-email', 'POST', { email: acem }).then(function (x) { if (acw) { try { acw.close(); } catch (e) {} } if (x && x.id) { upsert(x); S.full[x.id] = x; } if (S.acc) { S.acc[acid] = undefined; } render(); toast('Access request sent to ' + acem); }).catch(function (er) { el.disabled = false; fail(er); });
			}, 400);
			return;
		}
		if ((el = t.closest('[data-golive]'))) {
			var glid = el.getAttribute('data-golive'), glc = S.full[glid] || contact(glid) || {}, glem = glc.email || (clientOf(glc) || {}).email || '';
			if (!glem) { glem = (prompt('Client’s email address for the go-live email:') || '').trim(); if (!glem) { return; } }
			var glw = window.open(DWDC.api + '/contact/' + glid + '/golive-email?_wpnonce=' + encodeURIComponent(DWDC.nonce), '_blank'); // preview of exactly what they'll get
			setTimeout(function () {
				if (!confirm('Send the "ready to go live" email to ' + glem + '?\n\nA preview opened in a new tab.')) { return; }
				el.disabled = true;
				api('/contact/' + glid + '/golive-email', 'POST', { email: glem }).then(function (x) { if (glw) { try { glw.close(); } catch (e) {} } upsert(x); S.full[x.id] = x; render(); toast('Go-live email sent to ' + glem); }).catch(function (er) { el.disabled = false; fail(er); });
			}, 400);
			return;
		}
		if ((el = t.closest('[data-mksend]'))) {
			var mf = el.closest('form'), md = {}; new FormData(mf).forEach(function (v, k) { md[k] = String(v).trim(); });
			if (!md.markup) { toast('Paste the client’s PinDrop review link first', true); return; }
			if (mf.querySelector('[name=email]') && !md.email) { toast('Add the client’s email first', true); return; }
			var rid = route().id, c0 = S.full[rid] || contact(rid);
			if (!confirm('Email the PinDrop review link to ' + (md.email || c0.email || (clientOf(c0) || {}).email) + '?')) { return; }
			el.disabled = true;
			api('/contact/' + rid + '/markup-email', 'POST', md).then(function (x) { upsert(x); S.full[x.id] = x; render(); toast('PinDrop link emailed'); }).catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if (t.closest('[data-viewob]')) { S.modal = { type: 'answers', project: route().id, vals: {} }; render(); return; }
		if (t.closest('[data-copyob]')) {
			var txt = onboardText(S.full[r.id] || {});
			(navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Onboarding answers copied'); }, function () {
				var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
				try { document.execCommand('copy'); toast('Onboarding answers copied'); } catch (er) { prompt('Copy:', txt); } ta.remove();
			});
			return;
		}
		if (t.closest('[data-copy]')) {
			var link = (S.full[r.id] && S.full[r.id].paylink) || DWDC.pay;
			(navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { toast('Payment link copied'); }, function () { prompt('Copy this payment link:', link); });
			return;
		}
		// Delete a hosting account: the site leaves the Hosting list (no yearly price, no renewal date). The client,
		// the project and its payment history stay. An automatic subscription has to be cancelled where it bills.
		if ((el = t.closest('[data-hostdel]'))) {
			e.preventDefault(); e.stopPropagation();
			var hid = +el.getAttribute('data-hostdel'), hc = S.full[hid] || contact(hid); if (!hc) { return; }
			var hsub = subActive(hc) ? '\n\nIt’s still on automatic renewal' + (hc.sub && hc.sub.method ? ' (' + hc.sub.method + ')' : '') + ': cancel that subscription too, or they’ll keep being charged.' : '';
			if (!confirm('Delete the hosting account for ' + (site(hc) || hc.name) + '?\n\nIt comes off the Hosting list. ' + (clientName(hc) || 'The client') + ', the project and its payment history stay.' + hsub)) { return; }
			el.disabled = true;
			api('/contact/' + hid, 'POST', { hosting: '0', renewal: '' }).then(function (x) { upsert(x); S.full[x.id] = x; return reload(); })
				.then(function () { if (route().view === 'host') { go('hosting'); } else { render(); } toast('Hosting account deleted · ' + (site(hc) || hc.name)); })
				.catch(function (er) { el.disabled = false; fail(er); });
			return;
		}
		if ((el = t.closest('[data-go]')) && !t.closest('a, button, input, select, textarea, label')) { go(el.getAttribute('data-go')); }
	});
	function drop(id) { S.contacts = S.contacts.filter(function (x) { return x.id !== id; }); S.tasks = S.tasks.filter(function (x) { return x.contact !== id; }); delete S.full[id]; }

	document.addEventListener('keydown', function (e) {
		if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); var si = app.querySelector('.dwdc-ssearch input'); if (si) { si.focus(); si.select(); } return; }
		if (e.key !== 'Escape') { return; }
		if (S.modal) { S.modal = null; render(); } else if (S.cardTodo) { S.cardTodo = 0; render(); } else if (S.edit) { S.edit = false; render(); }
	});

	/* ---------- quick search: a dropdown of matching clients and projects, no page change ---------- */
	function searchDrop(box, q) {
		var dd = box.querySelector('.dwdc-sdrop');
		q = String(q || '').toLowerCase().trim();
		if (!q) { if (dd) { dd.remove(); } return; }
		if (!dd) { dd = document.createElement('div'); dd.className = 'dwdc-sdrop'; box.appendChild(dd); }
		var has = function (arr) { return arr.join(' ').toLowerCase().indexOf(q) > -1; };
		var ks = S.clients.filter(function (k) { return has([k.name, k.email, k.phone, k.company]); }).slice(0, 4);
		var ps = S.contacts.filter(function (c) { return c.list !== 'archive' && has([c.name, c.person, clientName(c), c.email, c.phone, c.company, c.website, c.job]); }).slice(0, 6);
		var row = function (href, title, sub, tag, tone) { return '<a class="dwdc-sitem" href="' + href + '"><span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + (tag ? pill(tag, tone || 'gray') : '') + '</a>'; };
		var html = (ks.length ? '<p>Clients</p>' + ks.map(function (k) { var n = projectsOf(k.id).length; return row('#cl/' + k.id, k.name, [k.company, k.email, n + ' project' + (n === 1 ? '' : 's')].filter(Boolean).join(' · '), '', ''); }).join('') : '')
			+ (ps.length ? '<p>Projects</p>' + ps.map(function (c) { return row('#client/' + c.id, c.name, [clientName(c), site(c)].filter(Boolean).join(' · '), c.list === 'leads' ? 'Lead' : LABEL[c.list], c.list === 'leads' ? 'orange' : TONE[c.list]); }).join('') : '');
		dd.innerHTML = html || '<div class="dwdc-snone">No clients or projects match “' + esc(q) + '”.</div>';
		var first = dd.querySelector('.dwdc-sitem'); if (first) { first.classList.add('on'); }
	}
	function closeDrops() { app.querySelectorAll('.dwdc-sdrop').forEach(function (x) { x.remove(); }); app.querySelectorAll('.dwdc-ssearch input').forEach(function (i) { i.value = ''; }); }
	app.addEventListener('keydown', function (e) {
		var box = e.target.closest && e.target.closest('.dwdc-ssearch'); if (!box) { return; }
		var dd = box.querySelector('.dwdc-sdrop'); if (!dd) { if (e.key === 'Escape') { e.target.blur(); } return; }
		var items = [].slice.call(dd.querySelectorAll('.dwdc-sitem')), i = items.findIndex(function (x) { return x.classList.contains('on'); });
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) { return; } if (i > -1) { items[i].classList.remove('on'); } i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items[i].classList.add('on'); items[i].scrollIntoView({ block: 'nearest' }); }
		else if (e.key === 'Enter') { e.preventDefault(); if (items[i > -1 ? i : 0]) { var h = items[i > -1 ? i : 0].getAttribute('href'); closeDrops(); e.target.blur(); location.hash = h.slice(1); } }
		else if (e.key === 'Escape') { closeDrops(); e.target.blur(); }
	});
	document.addEventListener('click', function (e) {
		var it = e.target.closest && e.target.closest('.dwdc-sitem');
		if (it) { setTimeout(closeDrops, 0); return; }
		if (!(e.target.closest && e.target.closest('.dwdc-ssearch'))) { closeDrops(); }
	});
	// The search box starts read-only so browsers don't autofill a saved email into it; unlock it on focus.
	app.addEventListener('focusin', function (e) { var t = e.target; if (t.matches && t.matches('.dwdc-ssearch input') && t.hasAttribute('readonly')) { t.removeAttribute('readonly'); } });
	app.addEventListener('mousedown', function (e) { var t = e.target.closest && e.target.closest('.dwdc-ssearch'); if (t) { var i = t.querySelector('input'); if (i) { i.removeAttribute('readonly'); } } });
	app.addEventListener('keydown', function (e) {
		if (e.target.closest && e.target.closest('.dd-cl-f') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.closest('form').requestSubmit(); }
	});
	app.addEventListener('input', function (e) {
		var t = e.target;
		if (t.closest && t.closest('.dd-cl-f')) { t.style.height = ''; t.style.height = Math.min(200, t.scrollHeight) + 'px'; }
		if (S.modal && S.modal.type === 'email' && t.closest('.dd-emf')) { S.modal.vals = S.modal.vals || {}; S.modal.vals[t.name] = t.value; }
			if (t.name === 'to' && t.closest('.dd-emf')) { hmSuggest(t); }
		if (t.name === 'text' && t.tagName === 'INPUT') { whenHint(t); }
		if (t.hasAttribute('data-revq')) { S.revQ = t.value; S.revPage = 1; var rq2 = t.selectionStart; render(); var nr = app.querySelector('[data-revq]'); if (nr) { nr.focus(); try { nr.setSelectionRange(rq2, rq2); } catch (er) {} } return; }
		if (t.hasAttribute('data-subq')) { S.subQ = t.value; var sp2 = t.selectionStart; render(); var ns = app.querySelector('[data-subq]'); if (ns) { ns.focus(); try { ns.setSelectionRange(sp2, sp2); } catch (er) {} } return; }
		if (t.hasAttribute('data-aq')) { S.aq = t.value; var ap2 = t.selectionStart; render(); var na = app.querySelector('[data-aq]'); if (na) { na.focus(); try { na.setSelectionRange(ap2, ap2); } catch (er) {} } return; }
		if (t.hasAttribute('data-tq')) { S.tq = t.value; tdSave(tdView().seg, t.value); var pos = t.selectionStart; render(); var nq = app.querySelector('[data-tq]'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (er) {} } return; }
		if (t.hasAttribute('data-cq')) { S.cq = t.value; S.cpage = 1; var tb = app.querySelector('.dd-tbody'); if (tb) { tb.innerHTML = ddClientRows().html; } return; }
		if (t.closest('.dwdc-ssearch')) {
			// Only react to real typing (browser autofill fills unfocused fields).
			if (document.activeElement !== t) { t.value = ''; return; }
			searchDrop(t.closest('.dwdc-ssearch'), t.value);
		} else if (t.classList.contains('dwdc-pick')) {
			S.modal.q = t.value; app.querySelector('.dwdc-picks').innerHTML = pickList(S.modal.q);
		}
	});

	(function () {
		var sx = 0, sy = 0, qel = null;
		app.addEventListener('touchstart', function (e) { qel = e.target.closest && e.target.closest('[data-quote]'); if (qel) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
		app.addEventListener('touchmove', function (e) { if (!qel) { return; } var dx = e.touches[0].clientX - sx; if (Math.abs(dx) > Math.abs(e.touches[0].clientY - sy)) { qel.style.transform = 'translateX(' + dx + 'px)'; qel.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 260)); } }, { passive: true });
		app.addEventListener('touchend', function (e) { if (!qel) { return; } var dx = (e.changedTouches[0] || {}).clientX - sx; if (Math.abs(dx) > 90) { hideQuote(qel); } else { qel.style.transform = ''; qel.style.opacity = ''; } qel = null; });
	})();
	document.addEventListener('input', function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-ptdraft') && S.modal) { S.modal.draft = e.target.value; e.target.style.height = ''; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; } });
	document.addEventListener('keydown', function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-ptdraft') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (S.modal) { S.modal.draft = e.target.value; } ptSend(); } });
	// Remember whether "Websites they like" is open, so it stays that way when the page redraws.
	app.addEventListener('toggle', function (e) { var d = e.target; if (d && d.hasAttribute && d.hasAttribute('data-insp')) { S.inspOpen = S.inspOpen || {}; S.inspOpen[d.getAttribute('data-insp')] = d.open; } }, true);
	app.addEventListener('input', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-txtin')) { S.txtDraft = S.txtDraft || {}; S.txtDraft[+e.target.getAttribute('data-txtin')] = e.target.value; return; } var ivf2 = e.target.closest && e.target.closest('[data-invform]'); if (!ivf2 || e.target.name !== 'a') { return; } var ivt = 0; [].forEach.call(ivf2.querySelectorAll('[name=a]'), function (x) { ivt += parseFloat(x.value) || 0; }); var ivo = ivf2.querySelector('[data-invtot]'); if (ivo) { ivo.textContent = money2(ivt); } });
	app.addEventListener('change', function (e) {
		if (e.target.hasAttribute && e.target.hasAttribute('data-quofrom')) { api('/quo', 'POST', { from: e.target.value }).then(function (x) { if (S.sync) { S.sync.quo = x; } render(); toast('Texts will be sent from ' + x.from); }).catch(fail); return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-subcatf')) { S.subCatF = e.target.value; render(); return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-subcat')) { var scm = e.target.getAttribute('data-subcat'), scv = e.target.value; if (scv === '__new') { S.subCatNew = scm; render(); var scf = e.target.closest('.dd-sug') ? '.dd-sug [data-subcatnew]' : '.dd-srow [data-subcatnew]', sce = app.querySelector(scf) || app.querySelector('[data-subcatnew]'); if (sce) { sce.focus(); } return; } api('/bank', 'POST', { sub: scm, category: scv }).then(function (d4) { S.bank = d4; render(); toast('Category saved'); }).catch(fail); return; }
		if (e.target.name === 'method' && e.target.form) { var ust = e.target.form.querySelector('.dd-upst'); if (ust) { ust.hidden = e.target.value !== 'Upwork'; } }
		if (e.target.hasAttribute && e.target.hasAttribute('data-pbank')) {
			var pbk = e.target.getAttribute('data-pbank');
			if (e.target.checked) { S.pbank = pbk; render(); return; } // ask for the bank date first
			e.target.disabled = true; bankSet(pbk, false);
			return;
		}
		if (e.target.hasAttribute && e.target.hasAttribute('data-aup')) { uploadAssets(+e.target.getAttribute('data-aup'), e.target.files); e.target.value = ''; return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-ppdate')) { S.ppDate = S.ppDate || {}; S.ppDate[e.target.getAttribute('data-ppdate')] = e.target.value; var pb2 = e.target.closest('.dd-tdate'); if (pb2) { pb2.classList.toggle('set', !!e.target.value); pb2.querySelector('span').textContent = e.target.value ? fmt(e.target.value) : 'Date'; } return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-zsel')) { S.zoomSel = S.zoomSel || {}; S.zoomSel[e.target.getAttribute('data-zsel')] = e.target.value; return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-bfreq')) { var bf = e.target.closest('form'), wkly = e.target.value === 'weekly', dl = bf.querySelector('[data-bdaylbl]'), di2 = bf.querySelector('[name=day]'); dl.textContent = wkly ? 'Weekday' : 'Due day'; di2.max = wkly ? 7 : 31; if (+di2.value > +di2.max) { di2.value = di2.max; } return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-tdset')) { S.tdDate = S.tdDate || {}; S.tdDate[e.target.getAttribute('data-tdset')] = e.target.value; tdRerender(); return; }
		if (e.target.hasAttribute && e.target.hasAttribute('data-lsort')) { setSort(e.target.getAttribute('data-lsort'), e.target.value); render(); return; }
		var t = e.target;
		if (t.hasAttribute('data-revup')) { S.revUp = S.revUp || {}; S.revUp[t.getAttribute('data-revup')] = t.checked; return; }
		if (t.hasAttribute('data-revpick')) { S.revSel = S.revSel || {}; S.revSel[t.getAttribute('data-revpick')] = t.checked; render(); return; }
		if (t.hasAttribute('data-revall')) { S.revSel = S.revSel || {}; app.querySelectorAll('[data-revpick]').forEach(function (x) { S.revSel[x.getAttribute('data-revpick')] = t.checked; }); render(); return; }
		if (t.hasAttribute('data-upcsv') && t.files && t.files[0]) { upImport(t.files[0]); return; }
		if (t.hasAttribute('data-bankcsv') && t.files && t.files[0]) { [].forEach.call(t.files, bankUpload); t.value = ''; return; }
		if (t.hasAttribute('data-year')) { S.year = t.value; render(); return; }
		if (t.hasAttribute('data-field')) {
			var fd = {}; fd[t.getAttribute('data-field')] = t.value;
			save(route().id, fd, 'Saved');
			return;
		}
		if (t.hasAttribute('data-status-of')) {
			var sid = +t.getAttribute('data-status-of'), to = t.value, sd = { list: to };
			if (to === 'complete') { sd.completed = DWDC.today; }
			api('/contact/' + sid, 'POST', sd).then(function (x) { upsert(x); render(); toast('Moved to ' + (LABEL[to] || to)); }).catch(fail);
			return;
		}
		if (t.hasAttribute('data-lprice')) {
			var lpid = +t.getAttribute('data-lprice'), lv = String(t.value).replace(/[^0-9.]/g, '');
			api('/contact/' + lpid, 'POST', { price: lv }).then(function (x) { upsert(x); render(); toast(lv ? 'Price saved' : 'Price cleared'); }).catch(fail);
			return;
		}
		if (t.hasAttribute('data-stage-of')) {
			var id = +t.getAttribute('data-stage-of'), c = contact(id), v = t.value, data = { stage: v };
			if (v === 'active') { data.list = 'active'; } else if (c.list === 'archive') { data.list = 'leads'; }
			api('/contact/' + id, 'POST', data).then(function (x) { upsert(x); render(); toast(v === 'active' ? 'Moved to active jobs' : 'Stage updated'); }).catch(fail);
		}
	});

	app.addEventListener('submit', function (e) {
		var f = e.target, data = {}; e.preventDefault();
		new FormData(f).forEach(function (val, k) { data[k] = val; });
		if (isTodoAdd(f) && data.text) { var pw = parseWhen(data.text); if (pw.due) { data.due = pw.due; } if (pw.time) { data.time = pw.time; } if (pw.due || pw.time) { data.text = pw.text; } }
		if (f.classList.contains('dd-padd')) { S.ppDate = S.ppDate || {}; S.ppDate[f.getAttribute('data-contact')] = ''; }
		if (f.hasAttribute('data-mojform')) { // Income overview: log a Mojo's Flight School payment
			var mjb = f.querySelector('button'); mjb.disabled = true;
			api('/income/mojos', 'POST', data).then(function (x) { S.income = S.income || {}; S.income[x.year] = x; S.incYear = x.year; render(); toast('Mojo’s payment added'); }).catch(function (er) { mjb.disabled = false; fail(er); });
			return;
		}
		if (f.hasAttribute('data-stgform')) {
			var sgid = +f.getAttribute('data-stgform'), sgu = String(data.staging || '').trim();
			if (sgu && !/^https?:\/\//i.test(sgu)) { sgu = 'https://' + sgu; }
			api('/contact/' + sgid, 'POST', { staging: sgu }).then(function (x) { upsert(x); S.full[sgid] = x; S.stgEdit = 0; render(); toast('Staging URL saved'); }).catch(fail);
			return;
		}
		if (f.classList.contains('dd-zform')) {
			var zk = f.getAttribute('data-zkey'), zb = f.querySelector('.dd-zgo'), zp = contact(+data.project);
			if (!zp) { toast('Pick a lead or client first', true); return; }
			var MN = DWDC.meetName || 'Zoom';
			if (!confirm('Create a ' + MN + ' meeting ' + (data.when ? 'for ' + new Date(data.when).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'now') + ' and email the invite to ' + zp.name + '?')) { return; }
			zb.disabled = true; zb.textContent = 'Sending…';
			api('/zoom/invite', 'POST', { project: zp.id, when: data.when || '' }).then(function (x) {
				S.zoomRes = S.zoomRes || {}; S.zoomRes[zk] = { join: x.join, sent: x.sent, when: x.when, noEmail: !x.email };
				if (x.project) { upsert(x.project); S.full[x.project.id] = x.project; }
				render(); toast(x.sent ? MN + ' invite sent to ' + x.sent : MN + ' meeting ready');
			}).catch(function (er) { zb.disabled = false; zb.textContent = 'Send ' + (MN === 'Google Meet' ? 'Meet' : MN) + ' invite'; fail(er); });
			return;
		}
		if (f.classList.contains('dd-tadd')) { S.tdDate = S.tdDate || {}; S.tdDate[f.getAttribute('data-lane')] = ''; }
		if (f.classList.contains('dwdc-taskedit')) {
			var tid = +f.getAttribute('data-tid'), tb = f.querySelector('.dwdc-btn'); tb.disabled = true;
			api('/task/' + tid, 'POST', { text: data.text, due: data.due || '', contact: +data.contact || 0 }).then(function (x) {
				var i = S.tasks.findIndex(function (y) { return y.id === tid; }); if (i > -1) { S.tasks[i] = x; }
				S.modal = null; render(); toast('To-do updated');
			}).catch(function (er) { tb.disabled = false; fail(er); });
			return;
		}
		if (f.classList.contains('pv3-logf')) {
			var lid = route().id, lb = f.querySelector('.pay'); lb.disabled = true;
			api('/contact/' + lid + '/payment', 'POST', { amount: data.amount, date: data.date, method: data.method, note: data.note, stage: data.stage })
				.then(function (x) { upsert(x); S.full[x.id] = x; S.plog = null; return reload(); })
				.then(function () { render(); toast(money(data.amount) + ' payment saved'); }).catch(function (er) { lb.disabled = false; fail(er); });
			return;
		}
		// Today's schedule "Add a to-do": Work goes on the business to-do list, Personal on the personal one.
		if (f.classList.contains('dd-tl-add') && data.lane) {
			var lane = data.lane; delete data.lane; ddSet('dreamdesk-add-lane', lane);
			if (lane === 'work') {
				if (!String(data.text || '').trim()) { return; }
				api('/task', 'POST', { text: data.text, contact: 0, due: data.due || DWDC.today, time: data.time || '' }).then(function (x) {
					S.tasks.unshift(x); render(); toast('Work to-do added for ' + (x.due && x.due !== DWDC.today ? fmt(x.due) : 'today'));
					var ti = app.querySelector('.dd-tl-add [name=text]'); if (ti) { ti.focus(); }
				}).catch(fail);
				return;
			}
		}
		if (f.hasAttribute('data-pform')) {
			var pk = f.getAttribute('data-pform');
			if (pk === 'bills') { data.autopay = !!f.querySelector('[name=autopay]:checked'); data.month = data.month ? +data.month : +DWDC.today.slice(5, 7); if (data.scope) { ddSet('dreamdesk-bill-scope', data.scope); } if (data.id) { var ob = (pData().bills || []).find(function (x) { return x.id === data.id; }); if (ob) { data.paid = ob.paid; } } if (S.modal && S.modal.type === 'billadd') { S.modal = null; } }
			if (pk === 'ptask') { pk = 'todos'; S.modal = S.modal && S.modal.back ? { type: 'pday', day: S.modal.back, vals: {} } : null; }
			if (pk === 'pdayadd') { pk = 'todos'; }
			pSave(pk, data, pk === 'todos' ? (data.id ? 'Saved' : 'Added') : pk === 'bills' ? 'Bill added' : 'Added').then(function () { var x = document.querySelector('[data-pform="' + pk + '"] input[name=text], [data-pform="' + pk + '"] input[name=label], [data-pform="' + pk + '"] input[name=name]'); if (x) { x.focus(); } });
			return;
		}
		var r = route();
		if (f.classList.contains('dwdc-pplf')) {
			if (!String(data.name || '').trim() && !String(data.email || '').trim()) { toast('Add a name or email', true); return; }
			var ac = S.full[r.id] || contact(r.id), al = peopleOf(ac); al.push(data); S.addPpl = 0;
			savePeople(ac, al, al.length === 1 ? data : null); return;
		}
		if (f.classList.contains('dwdc-hostform')) {
			var hm = S.modal, dom = String(data.website || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '').toLowerCase();
			if (!hm.client && !hm.newc) { toast('Pick the client first, or add a new one', true); return; }
			if (hm.newc && !String(data.client_name || '').trim()) { toast('Add the client’s name', true); return; }
			if (!dom) { toast('Add the website', true); return; }
			var hb = f.querySelector('.dwdc-farow .dwdc-btn'); hb.disabled = true;
			api('/job', 'POST', { client: hm.client || 0, client_name: data.client_name, email: data.email, phone: data.phone, name: dom, title: 'Website hosting', website: dom })
				.then(function (x) { return api('/contact/' + x.id, 'POST', { list: 'complete', completed: DWDC.today, hosting: String(num(data.hosting) || ''), renewal: data.renewal || '', source: 'Added in Dream Desk', job: 'Website hosting' }); })
				.then(function (x) { return (data.sendlink ? api('/contact/' + x.id + '/paylink', 'POST', {}).then(function () { toast('Payment link emailed'); }, function (er) { toast('Hosting added, but the link didn’t send: ' + er.message, true); }) : Promise.resolve()).then(function () { return x; }); })
				.then(function (x) { return reload().then(function () { S.modal = null; location.hash = 'host/' + x.id; toast('Website hosting added'); }); })
				.catch(function (er) { hb.disabled = false; fail(er); });
			return;
		}
		if (f.classList.contains('dwdc-jobform')) {
			var m = S.modal;
			if (!m.client && !m.newc) { toast('Pick the client first, or add a new one', true); return; }
			if (m.newc && !String(data.client_name || '').trim()) { toast('Add the client’s name', true); return; }
			if (!String(data.title || '').trim() && !String(data.name || '').trim()) { toast('Name the project', true); return; }
			data.client = m.client || 0;
			var b = f.querySelector('.dwdc-farow .dwdc-btn'); b.disabled = true;
			api('/job', 'POST', data).then(function (x) {
				return reload().then(function () { S.full[x.id] = x; S.modal = null; go('home'); toast('Added to active projects'); });
			}).catch(function (er) { b.disabled = false; fail(er); });
		} else if (f.classList.contains('dwdc-payform')) {
			if (!data.project) { toast('Choose the project', true); return; }
			if (!num(data.amount)) { toast('Enter the amount', true); return; }
			var pb = f.querySelector('.dwdc-farow .dwdc-btn'); pb.disabled = true;
			var pMark = S.modal && S.modal.markpaid; // opened from "Paid": nothing left owed afterwards
				api('/contact/' + data.project + '/payment', 'POST', data)
					.then(function (x) { if (pMark) { S.full[+data.project] = x; return allPaid(+data.project); } return x; })
					.then(function (x) { upsert(x); if (S.full[x.id]) { S.full[x.id] = x; } S.modal = null; render(); toast(pMark ? 'Marked paid · everything on this project counts as paid' : 'Payment of ' + money(data.amount) + ' logged'); return pMark ? reload().then(render) : null; }).catch(function (er) { pb.disabled = false; fail(er); });
		} else if (f.classList.contains('dwdc-moveform')) {
			var mm = S.modal;
			if (!mm.client && !(mm.newc && String(data.client_name || '').trim())) { toast('Pick a client or add a new one', true); return; }
			api('/contact/' + mm.project + '/client', 'POST', mm.client ? { client: mm.client } : { name: data.client_name }).then(function () {
				return reload().then(function () { delete S.full[mm.project]; S.modal = null; load(mm.project); toast('Client updated'); });
			}).catch(fail);
		} else if (f.classList.contains('dwdc-clientf')) {
			api('/client/' + r.id, 'POST', data).then(function () { return reload(); }).then(function () { S.edit = false; render(); toast('Saved'); }).catch(fail);
		} else if (f.classList.contains('dwdc-newclientf')) {
			if (!String(data.name || '').trim()) { toast('Add a name', true); return; }
			api('/client', 'POST', data).then(function (k) { return reload().then(function () { S.modal = null; go('cl/' + k.id); toast('Client added'); }); }).catch(fail);
		} else if (f.classList.contains('dwdc-leadform')) {
			if (!String(data.name || '').trim()) { toast('Add a name', true); return; }
			var note = data.note; delete data.note;
			data.list = 'leads'; data.stage = 'new'; data.source = data.source || 'Manual';
			api('/contact', 'POST', data).then(function (x) {
				upsert(x);
				return (note ? api('/contact/' + x.id + '/note', 'POST', { text: note }).then(upsert) : Promise.resolve()).then(reload).then(function () { S.modal = null; S.back = 'leads'; go('leads'); toast('Lead added'); });
			}).catch(fail);
		} else if (f.classList.contains('dd-cl-f')) {
			var cq = f.querySelector('textarea'); var cv = cq.value; cq.value = ''; clSend(cv);
		} else if (f.classList.contains('dd-emf')) {
			var em0 = S.modal || {}, eb = f.querySelector('.dd-btn.primary'); eb.disabled = true; eb.lastChild.textContent = 'Sending…';
			api('/send-email', 'POST', { to: data.to, subject: data.subject, text: data.text, contact: em0.pid || 0 }).then(function (x) {
				if (!x.sent) { throw new Error('The email didn’t go out. Check WP Mail SMTP.'); }
				S.modal = null; if (em0.pid) { delete S.full[em0.pid]; } render(); toast('Email sent to ' + data.to);
			}).catch(function (er) { eb.disabled = false; eb.lastChild.textContent = 'Send email'; fail(er); });
		} else if (f.hasAttribute('data-tradd') || f.hasAttribute('data-trrecadd')) {
			var tr = trTrip(); if (!tr) { return; }
			if (f.hasAttribute('data-tradd')) { tr.todos = (tr.todos || []).concat([{ text: data.text, due: data.due || '', done: false }]); }
			else { tr.recs = (tr.recs || []).concat([{ place: data.place || '', text: data.text, done: false }]); }
			trSave(tr, 'Added');
		} else if (f.hasAttribute('data-trform')) {
			var te = trTrip(); if (!te) { return; }
			te.name = data.name; te.start = data.start || ''; te.end = data.end || ''; S.trEdit = false;
			trSave(te, 'Trip saved');
		} else if (f.hasAttribute('data-trpaste')) {
			var tp = trTrip(); if (!tp || !String(data.text || '').trim()) { return; }
			S.trBusy = true; render();
			api('/travel/' + tp.id + '/paste', 'POST', { text: data.text }).then(function (x) { S.trBusy = false; S.travel = x; render(); var a2 = x.added || {}; toast('Added ' + (a2.items || 0) + ' itinerary item' + (a2.items === 1 ? '' : 's') + ' and ' + (a2.todos || 0) + ' to-do' + (a2.todos === 1 ? '' : 's')); }).catch(function (er) { S.trBusy = false; render(); fail(er); });
		} else if (f.classList.contains('dd-hadd')) {
			// Home to-do box: no date typed → due today, so it shows right here.
			if (!String(data.text || '').trim()) { return; }
			api('/task', 'POST', { text: data.text, contact: 0, due: data.due || DWDC.today, time: data.time || '' }).then(function (x) {
				S.tasks.unshift(x); render(); toast('To-do added' + (x.due && x.due !== DWDC.today ? ' for ' + fmt(x.due) : ' for today'));
				var hi = app.querySelector('.dd-hadd [name=text]'); if (hi) { hi.focus(); }
			}).catch(fail);
		} else if (f.classList.contains('dwdc-cardtodo') || f.classList.contains('dwdc-inlineadd') || f.classList.contains('dwdc-addbar')) {
			if (!String(data.text || '').trim()) { return; }
			var cid = +f.getAttribute('data-contact') || +data.contact || 0;
			api('/task', 'POST', { text: data.text, contact: cid, due: data.due || '', time: data.time || '' }).then(function (x) {
				S.tasks.unshift(x); if (f.classList.contains('dwdc-cardtodo')) { S.cardTodo = 0; } render();
				var again = app.querySelector(f.classList.contains('dwdc-addbar') ? '.dwdc-addbar [name=text]' : '.dwdc-inlineadd [name=text]'); if (again && !f.classList.contains('dwdc-cardtodo')) { again.focus(); }
			}).catch(fail);
		} else if (f.classList.contains('dwdc-payf')) {
			var pb = f.querySelector('.dwdc-btn'); pb.disabled = true;
			api('/contact/' + r.id + '/paylink', 'POST', data).then(function (x) { upsert(x); S.full[x.id] = x; render(); toast('Payment link emailed to ' + x.email); }).catch(function (er) { pb.disabled = false; fail(er); });
		} else if (f.classList.contains('dwdc-hostprice')) {
			if (!num(data.hosting)) { toast('Enter the yearly price', true); return; }
			save(r.id, { hosting: String(num(data.hosting)), renewal: data.renewal || '' }, 'Hosting price saved: ' + money(data.hosting) + '/yr');
		} else if (f.classList.contains('dwdc-markupf')) {
			var pdl = (data.markup || '').trim();
			if (pdl && navigator.clipboard) { navigator.clipboard.writeText(pdl).catch(function () {}); } // Save also copies the link, ready to paste to the client
			save(r.id, { markup: pdl }, pdl ? 'PinDrop link saved and copied' : 'PinDrop link removed');
		} else if (f.classList.contains('dwdc-nextf')) {
			save(r.id, { next: data.next }, 'Next step saved');
		} else if (f.classList.contains('dwdc-editf')) {
			// "Client name" renames the linked client record; everything else saves on the project.
			var ek = clientOf(S.full[r.id] || contact(r.id)), ecn = String(data.client_name || '').trim(); delete data.client_name;
			var renameK = ek && ecn && ecn !== ek.name ? api('/client/' + ek.id, 'POST', { name: ecn }).then(function () { ek.name = ecn; }) : Promise.resolve();
			renameK.then(function () { return save(r.id, data, 'Saved'); }).then(function () { S.edit = false; return reload(); }).then(render).catch(fail);
		} else if (f.classList.contains('dwdc-logjob')) {
			var c = S.full[r.id] || contact(r.id);
			save(r.id, { jobs: (c.jobs || []).concat([data]) }, 'Job logged');
		} else if (f.classList.contains('dwdc-notef')) {
			api('/contact/' + r.id + '/note', 'POST', data).then(function (x) { upsert(x); S.full[x.id] = x; render(); }).catch(fail);
		}
	});
	// Esc on the job card's to-do input cancels it; blur with nothing typed closes it too.
	app.addEventListener('focusout', function (e) {
		if (e.target.closest && e.target.closest('.dwdc-cardtodo') && !e.target.value) { setTimeout(function () { if (S.cardTodo) { S.cardTodo = 0; render(); } }, 150); }
	});

	// When the app comes back to the front (or every 10 minutes), reload if Dream Desk was updated.
	(function () {
		var last = 0;
		var check = function () {
			if (Date.now() - last < 60000 || !DWDC.ver) { return; }
			last = Date.now();
			api('/version').then(function (x) { if (x && x.ver && x.ver !== DWDC.ver && !S.modal) { location.reload(); } }).catch(function () {});
		};
		document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { check(); } });
		window.addEventListener('focus', check);
		setInterval(check, 600000);
	})();
	/* ---------- start ---------- */
	document.body.classList.add('dwdc-app-on');
	api('').then(function (r) {
		S.health = r.health || null; S.tax = r.tax || null; S.madeM = r.made_month || null;
		S.contacts = r.contacts.filter(Boolean); S.tasks = r.tasks.filter(Boolean); S.clients = (r.clients || []).filter(Boolean); S.money = r.money || {}; S.upfeed = r.upfeed || null; S.costs = r.costs || {}; S.trends = r.trends || null; S.wins = r.wins || { list: [], undated: 0 }; S.ads = r.ads || null; S.meet = r.meetings || null; S.order = r.order || {};
		var m = /[?&]contact=(\d+)/.exec(location.search), em = /[?&]email=([^&]+)/.exec(location.search);
		var who = m ? contact(+m[1]) : em ? S.contacts.find(function (c) { return c.email && c.email.toLowerCase() === decodeURIComponent(em[1]).toLowerCase(); }) : null;
		if (who) { location.hash = 'client/' + who.id; }
		var rr = route(); if (rr.view === 'client' || rr.view === 'host') { load(rr.id); }
		render(true);
		loadPending(true);

	}).catch(function (e) { app.innerHTML = '<p class="dwdc-loading">Couldn’t load Client Desk: ' + esc(e.message) + '</p>'; });
})();
