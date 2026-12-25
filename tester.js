(function () {
  var STORAGE_KEY = 'aio_gh_api_key';
  var workers = Array.isArray(window.__AIO_WORKERS__) && window.__AIO_WORKERS__.length
    ? window.__AIO_WORKERS__
    : ['http://localhost:8787'];

  fetch('/workers.json')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (d && Array.isArray(d.workers) && d.workers.length) {
        workers = d.workers;
      }
    })
    .catch(function () {});

  var keyInput = document.getElementById('aio-api-key');
  var saveBtn = document.getElementById('aio-save-key');
  var clearBtn = document.getElementById('aio-clear-key');
  var keyStatus = document.getElementById('aio-key-status');

  if (keyInput) {
    keyInput.value = localStorage.getItem(STORAGE_KEY) || '';
    if (keyStatus && keyInput.value) keyStatus.textContent = 'Saved in localStorage';
  }

  if (saveBtn && keyInput) {
    saveBtn.addEventListener('click', function () {
      var val = keyInput.value.trim();
      if (val) {
        localStorage.setItem(STORAGE_KEY, val);
        if (keyStatus) keyStatus.textContent = 'Saved in localStorage';
      }
    });
  }

  if (clearBtn && keyInput) {
    clearBtn.addEventListener('click', function () {
      localStorage.removeItem(STORAGE_KEY);
      keyInput.value = '';
      if (keyStatus) keyStatus.textContent = 'Cleared';
    });
  }

  document.querySelectorAll('.ep-test-btn').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var box = btn.closest('.ep');
      if (!box) return;
      var method = btn.getAttribute('data-method') || 'GET';
      var epPath = btn.getAttribute('data-path') || '';
      var out = box.querySelector('.tester-out');
      var statusEl = box.querySelector('.tester-status');
      var apiKey = (keyInput && keyInput.value.trim()) || localStorage.getItem(STORAGE_KEY) || '';

      if (!apiKey) {
        if (out) {
          out.style.display = 'block';
          out.textContent = 'Please enter your API key in the bar above (stored locally in localStorage).';
        }
        if (keyInput) keyInput.focus();
        return;
      }

      var params = {};
      box.querySelectorAll('.tester-param').forEach(function (inp) {
        var k = inp.getAttribute('data-param');
        var v = inp.value.trim();
        if (k && v) params[k] = v;
      });

      var suffix = epPath;
      var opts = { method: method, headers: { 'x-api-key': apiKey } };
      if (method === 'GET') {
        var qs = new URLSearchParams(params).toString();
        if (qs) suffix += '?' + qs;
      } else {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(params);
      }

      btn.disabled = true;
      if (out) {
        out.style.display = 'block';
        out.textContent = 'Loading...';
      }
      if (statusEl) statusEl.textContent = 'Running...';

      try {
        var t0 = performance.now();
        var res = null;
        var lastErr = null;
        for (var i = 0; i < workers.length; i++) {
          try {
            var attempt = await fetch(workers[i] + suffix, opts);
            res = attempt;
            if (attempt.status < 500) break;
          } catch (e) {
            lastErr = e;
          }
        }
        if (!res) throw lastErr || new Error('All worker clones failed');
        var ms = Math.round(performance.now() - t0);
        var txt = await res.text();
        try { txt = JSON.stringify(JSON.parse(txt), null, 2); } catch (e) {}
        if (out) out.textContent = txt;
        if (statusEl) statusEl.textContent = 'HTTP ' + res.status + ' (' + ms + 'ms)';
      } catch (err) {
        if (out) out.textContent = 'Request failed: ' + (err && err.message ? err.message : String(err));
        if (statusEl) statusEl.textContent = 'Error';
      } finally {
        btn.disabled = false;
      }
    });
  });
})();
