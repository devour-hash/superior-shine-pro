(function () {
  'use strict';
  var year = document.getElementById('copyrightYear');
  if (year) year.textContent = String(new Date().getFullYear());

  var config = window.SITE_CONFIG || {};
  var apiUrl = (config.supabaseUrl || '').replace(/\/$/, '');
  var apiKey = config.supabasePublishableKey || '';
  var loginForm = document.getElementById('ownerLogin');
  var ownerApp = document.getElementById('ownerApp');
  var message = document.getElementById('adminMessage');
  var list = document.getElementById('requestList');
  var count = document.getElementById('requestCount');
  var more = document.getElementById('loadMore');
  var token = '';
  var offset = 0;
  var pageSize = 50;
  var statuses = ['new', 'quoted', 'scheduled', 'completed', 'cancelled'];
  var serviceNames = {
    driveways: 'Driveways & Walkways',
    siding: 'House Siding (Soft Wash)',
    decks: 'Decks & Patios',
    fences: 'Fences',
    gutters: 'Gutter Cleaning',
    bundle: 'Bundle of services',
    other: 'Something else'
  };

  function setMessage(text, isError) {
    message.textContent = text || '';
    message.classList.toggle('admin-error', Boolean(isError));
  }

  function requireConfig() {
    if (apiUrl && apiKey) return true;
    setMessage('The owner portal is not configured yet. Add the Supabase URL and publishable key to site-config.js.', true);
    return false;
  }

  function apiHeaders() {
    return {
      apikey: apiKey,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    };
  }

  async function readJson(response) {
    try { return await response.json(); } catch (_error) { return {}; }
  }

  loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    setMessage('Signing in…', false);
    if (!requireConfig()) return;
    var button = loginForm.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      var response = await fetch(apiUrl + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: document.getElementById('ownerEmail').value.trim(),
          password: document.getElementById('ownerPassword').value
        })
      });
      var data = await readJson(response);
      if (!response.ok || !data.access_token) throw new Error(data.msg || data.message || 'Check your email and password.');
      token = data.access_token;
      loginForm.hidden = true;
      ownerApp.hidden = false;
      setMessage('Signed in. Loading requests…', false);
      offset = 0;
      list.replaceChildren();
      await loadPage();
    } catch (error) {
      setMessage(error.message || 'Could not sign in. Please try again.', true);
      token = '';
    } finally {
      button.disabled = false;
    }
  });

  function addTextLine(card, label, value) {
    if (!value) return;
    var p = document.createElement('p');
    var strong = document.createElement('strong');
    strong.textContent = label + ': ';
    p.appendChild(strong);
    p.appendChild(document.createTextNode(value));
    card.appendChild(p);
  }

  function renderRequest(request) {
    var card = document.createElement('article');
    card.className = 'request-card';
    var heading = document.createElement('h2');
    heading.textContent = request.name || 'Quote request';
    card.appendChild(heading);
    var meta = document.createElement('p');
    meta.className = 'request-meta';
    var date = new Date(request.created_at);
    meta.textContent = Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
    card.appendChild(meta);

    var phoneLine = document.createElement('p');
    var phoneLabel = document.createElement('strong');
    phoneLabel.textContent = 'Phone: ';
    phoneLine.appendChild(phoneLabel);
    var phone = document.createElement('a');
    var digits = String(request.phone || '').replace(/[^+\d]/g, '');
    phone.href = 'tel:' + digits;
    phone.textContent = request.phone || '';
    phoneLine.appendChild(phone);
    card.appendChild(phoneLine);

    addTextLine(card, 'Service', serviceNames[request.service] || request.service);
    addTextLine(card, 'Address / town', request.address);
    addTextLine(card, 'Notes', request.notes);

    var statusRow = document.createElement('label');
    statusRow.appendChild(document.createTextNode('Status: '));
    var select = document.createElement('select');
    select.className = 'request-status';
    select.setAttribute('aria-label', 'Status for ' + (request.name || 'quote request'));
    statuses.forEach(function (status) {
      var option = document.createElement('option');
      option.value = status;
      option.textContent = status.charAt(0).toUpperCase() + status.slice(1);
      select.appendChild(option);
    });
    select.value = statuses.includes(request.status) ? request.status : 'new';
    select.addEventListener('change', function () { updateStatus(request.id, select); });
    statusRow.appendChild(select);
    card.appendChild(statusRow);
    return card;
  }

  async function loadPage() {
    if (!token || !requireConfig()) return;
    var from = offset;
    var query = new URLSearchParams({
      select: 'id,created_at,name,phone,address,service,notes,status',
      order: 'created_at.desc',
      limit: String(pageSize),
      offset: String(from)
    });
    setMessage('Loading requests…', false);
    try {
      var response = await fetch(apiUrl + '/rest/v1/quote_requests?' + query.toString(), {
        headers: apiHeaders()
      });
      var rows = await readJson(response);
      if (!response.ok) {
        if (response.status === 401) throw new Error('Your session expired. Sign in again.');
        throw new Error('Could not load requests. Check the owner account and database policies.');
      }
      rows.forEach(function (row) { list.appendChild(renderRequest(row)); });
      offset += rows.length;
      count.textContent = offset + (rows.length === pageSize ? '+' : '') + ' requests loaded';
      more.hidden = rows.length < pageSize;
      if (from === 0 && rows.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'admin-empty';
        empty.textContent = 'No quote requests have arrived yet.';
        list.appendChild(empty);
      }
      setMessage('Requests are visible only to the configured owner account.', false);
    } catch (error) {
      setMessage(error.message, true);
      if (error.message.indexOf('Sign in again') !== -1) signOut();
    }
  }

  async function updateStatus(id, select) {
    if (!token || !requireConfig()) return;
    select.disabled = true;
    var query = new URLSearchParams({ id: 'eq.' + id });
    try {
      var response = await fetch(apiUrl + '/rest/v1/quote_requests?' + query.toString(), {
        method: 'PATCH',
        headers: Object.assign(apiHeaders(), { Prefer: 'return=minimal' }),
        body: JSON.stringify({ status: select.value })
      });
      if (!response.ok) throw new Error('Status was not saved. Check the owner update policy.');
      setMessage('Status saved.', false);
    } catch (error) {
      setMessage(error.message, true);
    } finally {
      select.disabled = false;
    }
  }

  function signOut() {
    token = '';
    ownerApp.hidden = true;
    loginForm.hidden = false;
    loginForm.reset();
    list.replaceChildren();
    count.textContent = 'Requests';
    more.hidden = true;
    setMessage('Signed out.', false);
  }

  document.getElementById('ownerLogout').addEventListener('click', signOut);
  more.addEventListener('click', loadPage);
})();
