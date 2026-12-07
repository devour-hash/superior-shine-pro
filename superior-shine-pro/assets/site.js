(function () {
  'use strict';

  var year = document.getElementById('copyrightYear');
  if (year) year.textContent = String(new Date().getFullYear());

  var header = document.getElementById('siteHeader');
  if (header) {
    window.addEventListener('scroll', function () {
      header.classList.toggle('scrolled', window.scrollY > 8);
    }, { passive: true });
  }

  var menuButton = document.getElementById('menuBtn');
  var mobileNav = document.getElementById('mobileNav');
  function closeMenu() {
    if (!menuButton || !mobileNav) return;
    mobileNav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open menu');
  }
  if (menuButton && mobileNav) {
    menuButton.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    mobileNav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });
  }

  var serviceSelect = document.getElementById('fService');
  document.querySelectorAll('.svc-link').forEach(function (button) {
    button.type = 'button';
    button.addEventListener('click', function () {
      var wanted = button.getAttribute('data-service');
      if (serviceSelect && wanted) serviceSelect.value = wanted;
      var quote = document.getElementById('quote');
      if (quote) quote.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (serviceSelect) serviceSelect.focus({ preventScroll: true });
    });
  });

  var form = document.getElementById('quoteForm');
  if (!form) return;

  var config = window.SITE_CONFIG || {};
  var errorBox = document.getElementById('formError');
  var successBox = document.getElementById('formSuccess');
  var successText = document.getElementById('successText');
  var submitButton = form.querySelector('[type="submit"]');
  var defaultButtonText = submitButton ? submitButton.textContent : '';
  var turnstileToken = '';
  var turnstileWidgetId = null;
  var startedField = document.getElementById('formStartedAt');
  if (startedField) startedField.value = String(Date.now());

  function loadTurnstile() {
    var siteKey = config.turnstileSiteKey;
    var widget = document.getElementById('turnstileWidget');
    if (!siteKey || !widget) return;
    widget.hidden = false;
    var renderWidget = function () {
      if (!window.turnstile || turnstileWidgetId !== null) return;
      turnstileWidgetId = window.turnstile.render(widget, {
        sitekey: siteKey,
        callback: function (token) { turnstileToken = token; },
        'expired-callback': function () { turnstileToken = ''; },
        'error-callback': function () { turnstileToken = ''; }
      });
    };
    if (window.turnstile) {
      renderWidget();
      return;
    }
    window.onTurnstileLoad = renderWidget;
    var script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit';
    script.async = true;
    script.defer = true;
    script.onerror = function () { showError('Spam protection did not load. Please refresh the page or call us.'); };
    document.head.appendChild(script);
  }
  loadTurnstile();

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (errorBox) errorBox.hidden = true;
    if (successBox) {
      successBox.hidden = true;
      successBox.classList.remove('show');
    }

    var trap = document.getElementById('fWebsite');
    if (trap && trap.value.trim()) return;

    var endpoint = config.supabaseUrl && config.supabasePublishableKey
      ? config.supabaseUrl.replace(/\/$/, '') + '/functions/v1/submit-quote'
      : '';
    if (!endpoint) {
      showError('Online quote requests are not connected yet. Please call +1 (929) 471-8832 or email info@superiorshinepro.com.');
      return;
    }

    if (!config.turnstileSiteKey || !turnstileToken) {
      showError(config.turnstileSiteKey
        ? 'Please complete the spam protection check before sending your request.'
        : 'Online quote requests are not connected yet. Please call +1 (929) 471-8832 or email info@superiorshinepro.com.');
      return;
    }

    var name = document.getElementById('fName').value.trim();
    var payload = {
      name: name,
      phone: document.getElementById('fPhone').value.trim(),
      address: document.getElementById('fAddress').value.trim(),
      service: serviceSelect.value,
      notes: document.getElementById('fNotes').value.trim(),
      website: trap ? trap.value.trim() : '',
      formStartedAt: startedField ? startedField.value : '',
      turnstileToken: turnstileToken
    };

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Sending…';
    }

    try {
      var response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: config.supabasePublishableKey
        },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error('The request could not be saved.');
      form.reset();
      turnstileToken = '';
      if (startedField) startedField.value = String(Date.now());
      if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
      if (successText) {
        successText.textContent = 'Thanks, ' + name.split(/\s+/)[0] + '. Your quote request has been received. The owner will follow up soon.';
      }
      if (successBox) {
        successBox.hidden = false;
        successBox.classList.add('show');
        successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (_error) {
      turnstileToken = '';
      if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
      showError('We could not send your request. Please call +1 (929) 471-8832 or email info@superiorshinepro.com.');
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = defaultButtonText;
      }
    }
  });
})();
