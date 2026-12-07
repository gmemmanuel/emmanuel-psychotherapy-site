// Click-to-edit for text that EmDash's own toolbar can't edit in place: text inside a
// JSON field (labels, buttons, navigation, page sections) or a field shown with other
// content. Loaded only for a signed-in editor with Edit on. Elements carry
// data-ge-edit = {collection, id, field, path}. Alt- or Cmd-click follows a link instead.
(function () {
  'use strict';
  var api = function (url, init) {
    init = init || {};
    init.credentials = 'same-origin';
    init.headers = Object.assign({'X-EmDash-Request': '1'}, init.headers || {});
    return fetch(url, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) throw new Error((body && body.error && body.error.message) || ('Save failed (' + res.status + ')'));
        return body;
      });
    });
  };
  var entryUrl = function (ref) { return '/_emdash/api/content/' + encodeURIComponent(ref.collection) + '/' + encodeURIComponent(ref.id); };

  // The entry's current data, including unpublished changes.
  function loadData(ref) {
    return api(entryUrl(ref)).then(function (body) {
      var item = body.data && body.data.item;
      if (!item) throw new Error('Could not load this text');
      if (!item.draftRevisionId || item.draftRevisionId === item.liveRevisionId) return item.data;
      return api('/_emdash/api/revisions/' + encodeURIComponent(item.draftRevisionId)).then(function (rb) {
        var rev = (rb.data && (rb.data.revision || rb.data.item)) || rb.data || {};
        var data = rev.data || {};
        return Object.assign({}, item.data, data);
      }, function () { return item.data; });
    });
  }
  var keys = function (path) { return path ? String(path).split('.').map(function (k) { return /^\d+$/.test(k) ? Number(k) : k; }) : []; };
  function getAt(value, path) { return keys(path).reduce(function (v, k) { return v == null ? v : v[k]; }, value); }
  function setAt(value, path, next) {
    var ks = keys(path);
    if (!ks.length) return next;
    var copy = JSON.parse(JSON.stringify(value));
    var parent = ks.slice(0, -1).reduce(function (v, k) { return v[k]; }, copy);
    parent[ks[ks.length - 1]] = next;
    return copy;
  }
  function save(ref, field, nextValue) {
    var body = {data: {}};
    body.data[field] = nextValue;
    return api(entryUrl(ref), {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  }

  // Visible text nodes, leaving out decoration such as arrows.
  function textNodes(el) {
    var out = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var hidden = n.parentElement.closest('[aria-hidden="true"]');
        return hidden && el.contains(hidden) && hidden !== el ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }
  var squash = function (s) { return String(s).replace(/\s+/g, ' ').trim(); };

  var busy = false;
  function done(ok, message) {
    busy = false;
    if (ok) { location.reload(); return; }
    if (message) alert(message);
  }

  function editInPlace(el, ref, data, node) {
    var original = node.nodeValue;
    var lead = original.match(/^\s*/)[0], tail = original.match(/\s*$/)[0];
    var span = document.createElement('span');
    span.className = 'ge-editing';
    span.textContent = original.trim();
    node.parentNode.replaceChild(span, node);
    if (lead) span.before(lead);
    if (tail) span.after(tail);
    try { span.contentEditable = 'plaintext-only'; } catch (e) { span.contentEditable = 'true'; }
    if (span.contentEditable !== 'plaintext-only') span.contentEditable = 'true';
    span.focus();
    var range = document.createRange();
    range.selectNodeContents(span);
    var sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
    var finished = false;
    function finish(commit) {
      if (finished) return; finished = true;
      var text = squash(span.textContent);
      if (!commit || !text || text === squash(original)) {
        span.replaceWith(document.createTextNode(original));
        busy = false;
        return;
      }
      span.contentEditable = 'false';
      span.classList.add('ge-saving');
      save(ref, ref.field, setAt(data[ref.field], ref.path, text)).then(function () { done(true); }, function (err) {
        span.replaceWith(document.createTextNode(original));
        done(false, err.message);
      });
    }
    span.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    span.addEventListener('blur', function () { finish(true); });
  }

  // A small panel for text shown differently from how it's stored (Markdown links,
  // emphasis) and for a button's link.
  function editInPanel(el, ref, data, stored, linkKey, parent) {
    var panel = document.createElement('form');
    panel.className = 'ge-panel';
    var area = document.createElement('textarea');
    area.value = stored;
    area.rows = Math.min(10, Math.max(2, Math.ceil(stored.length / 60) + (stored.split('\n').length - 1)));
    area.setAttribute('aria-label', 'Text');
    panel.appendChild(area);
    var link;
    if (linkKey) {
      var label = document.createElement('label');
      label.textContent = 'Link';
      link = document.createElement('input');
      link.type = 'text';
      link.value = parent[linkKey];
      label.appendChild(link);
      panel.appendChild(label);
    }
    var row = document.createElement('div');
    row.className = 'ge-panel-actions';
    var cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    var ok = document.createElement('button'); ok.type = 'submit'; ok.textContent = 'Save';
    row.appendChild(cancel); row.appendChild(ok);
    panel.appendChild(row);
    var box = el.getBoundingClientRect();
    panel.style.top = (window.scrollY + box.bottom + 8) + 'px';
    panel.style.left = Math.max(8, Math.min(window.scrollX + box.left, window.scrollX + document.documentElement.clientWidth - 440)) + 'px';
    document.body.appendChild(panel);
    area.focus();
    function close() { panel.remove(); busy = false; }
    cancel.addEventListener('click', close);
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); panel.requestSubmit(); }
    });
    panel.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = area.value.trim();
      if (!text) return;
      var next = setAt(data[ref.field], ref.path, text);
      if (linkKey && link.value.trim() !== parent[linkKey]) {
        var parentPath = keys(ref.path).slice(0, -1).concat(linkKey).join('.');
        next = setAt(next, parentPath, link.value.trim());
      }
      ok.disabled = true; ok.textContent = 'Saving\u2026';
      save(ref, ref.field, next).then(function () { panel.remove(); done(true); }, function (err) {
        ok.disabled = false; ok.textContent = 'Save';
        alert(err.message);
      });
    });
  }

  function start(el) {
    var ref;
    try { ref = JSON.parse(el.getAttribute('data-ge-edit')); } catch (e) { return; }
    busy = true;
    el.classList.add('ge-loading');
    loadData(ref).then(function (data) {
      el.classList.remove('ge-loading');
      var stored = getAt(data[ref.field], ref.path);
      if (typeof stored !== 'string') { busy = false; return; }
      var ks = keys(ref.path);
      var parent = ks.length ? getAt(data[ref.field], ks.slice(0, -1).join('.')) : null;
      var linkKey = null;
      if (parent && typeof parent === 'object' && (el.closest('a') || el.querySelector('a'))) {
        linkKey = ['href', 'url', 'path'].find(function (k) { return typeof parent[k] === 'string'; }) || null;
      }
      var nodes = textNodes(el).filter(function (n) { return n.nodeValue.trim(); });
      if (!linkKey && nodes.length === 1 && squash(nodes[0].nodeValue) === squash(stored) && !/\n/.test(stored)) editInPlace(el, ref, data, nodes[0]);
      else editInPanel(el, ref, data, stored, linkKey, parent);
    }, function (err) {
      el.classList.remove('ge-loading');
      done(false, err.message);
    });
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-ge-edit]');
    if (!el) return;
    if (e.target.closest('.ge-editing, .ge-panel')) return;
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Arrows and other decoration inside a link still follow it.
    var deco = e.target.closest('[aria-hidden="true"]');
    if (deco && el.contains(deco) && deco !== el && el.matches('a, summary, a *')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!busy) start(el);
  }, true);
})();
