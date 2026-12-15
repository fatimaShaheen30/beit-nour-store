/* Sofra Studio — storefront behaviour. No dependencies.
   The cart is held in memory: this is a design prototype of the
   WooCommerce mini-cart, not a live checkout. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FREE_DELIVERY = 1500;

  /* Header ---------------------------------------------------------------- */
  var header = document.getElementById('site-header');
  function onScroll() {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 6);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile nav ------------------------------------------------------------ */
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('primary-nav');
  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        navToggle.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
      }
    });
  }

  /* Shop: filter, sort, count -------------------------------------------- */
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var list = document.getElementById('product-list');
  var products = list ? Array.prototype.slice.call(list.querySelectorAll('.product')) : [];
  var results = document.getElementById('results');
  var empty = document.getElementById('empty');
  var clearFilter = document.getElementById('clear-filter');
  var sort = document.getElementById('sort');
  var activeFilter = 'all';

  function visibleProducts() {
    return products.filter(function (p) { return !p.hidden; });
  }

  function applyFilters() {
    var shown = 0;
    products.forEach(function (product) {
      var visible = activeFilter === 'all' || product.dataset.cat === activeFilter;
      product.hidden = !visible;
      if (visible) shown++;
    });
    if (results) results.textContent = shown + (shown === 1 ? ' piece' : ' pieces');
    if (empty) empty.hidden = shown !== 0;
  }

  function applySort() {
    if (!list || !sort) return;
    var mode = sort.value;
    var ordered = products.slice().sort(function (a, b) {
      if (mode === 'price-asc') return Number(a.dataset.price) - Number(b.dataset.price);
      if (mode === 'price-desc') return Number(b.dataset.price) - Number(a.dataset.price);
      if (mode === 'name') return a.dataset.name.localeCompare(b.dataset.name);
      return products.indexOf(a) - products.indexOf(b);
    });
    ordered.forEach(function (product) { list.appendChild(product); });
  }

  function setFilter(value) {
    activeFilter = value;
    chips.forEach(function (chip) {
      var active = chip.dataset.filter === value;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    applyFilters();
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () { setFilter(chip.dataset.filter); });
  });
  if (sort) sort.addEventListener('change', applySort);
  if (clearFilter) {
    clearFilter.addEventListener('click', function () { setFilter('all'); });
  }
  applyFilters();

  Array.prototype.forEach.call(document.querySelectorAll('[data-jump]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      setFilter(link.dataset.jump);
      var shop = document.getElementById('shop');
      if (shop) shop.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* Cart ------------------------------------------------------------------ */
  var cart = [];
  var cartEl = document.getElementById('cart');
  var cartItems = document.getElementById('cart-items');
  var cartEmpty = document.getElementById('cart-empty');
  var cartCount = document.getElementById('cart-count');
  var cartSubtotal = document.getElementById('cart-subtotal');
  var cartBar = document.getElementById('cart-bar');
  var cartProgressText = document.getElementById('cart-progress-text');
  var cartOpenBtn = document.getElementById('cart-open');
  var cartCloseBtn = document.getElementById('cart-close');
  var cartBackdrop = document.getElementById('cart-backdrop');
  var lastFocused = null;

  function money(value) {
    return value.toLocaleString('en-US') + ' EGP';
  }

  function cartTotal() {
    return cart.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
  }

  function cartQuantity() {
    return cart.reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function renderCart() {
    if (!cartItems) return;
    cartItems.innerHTML = '';
    cart.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'cart-item';
      li.innerHTML =
        '<div class="cart-item__media"><img alt="" src="' + item.img + '"></div>' +
        '<div>' +
          '<p class="cart-item__name">' + item.name + '</p>' +
          '<p class="cart-item__price">' + money(item.price) + '</p>' +
          '<div class="cart-item__qty">' +
            '<button type="button" data-qty="-1" aria-label="One fewer ' + item.name + '">−</button>' +
            '<span>' + item.qty + '</span>' +
            '<button type="button" data-qty="1" aria-label="One more ' + item.name + '">+</button>' +
          '</div>' +
        '</div>' +
        '<button class="cart-item__remove" type="button" data-remove>Remove</button>';

      li.querySelectorAll('[data-qty]').forEach(function (button) {
        button.addEventListener('click', function () {
          changeQuantity(item.name, Number(button.dataset.qty));
        });
      });
      li.querySelector('[data-remove]').addEventListener('click', function () {
        cart = cart.filter(function (row) { return row.name !== item.name; });
        renderCart();
      });
      cartItems.appendChild(li);
    });

    var total = cartTotal();
    if (cartCount) cartCount.textContent = String(cartQuantity());
    if (cartSubtotal) cartSubtotal.textContent = money(total);
    if (cartEmpty) cartEmpty.hidden = cart.length !== 0;
    if (cartBar) cartBar.style.width = Math.min(100, Math.round((total / FREE_DELIVERY) * 100)) + '%';
    if (cartProgressText) {
      cartProgressText.textContent = total >= FREE_DELIVERY
        ? 'Free delivery unlocked'
        : 'Add ' + money(FREE_DELIVERY - total) + ' for free delivery';
    }
  }

  function addToCart(name, price, img) {
    var existing = cart.filter(function (row) { return row.name === name; })[0];
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ name: name, price: price, img: img, qty: 1 });
    }
    renderCart();
    openCart();
  }

  function changeQuantity(name, delta) {
    var item = cart.filter(function (row) { return row.name === name; })[0];
    if (!item) return;
    item.qty += delta;
    if (item.qty < 1) {
      cart = cart.filter(function (row) { return row.name !== name; });
    }
    renderCart();
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-add]'), function (button) {
    button.addEventListener('click', function () {
      var card = button.closest('.product');
      var img = card ? card.querySelector('img').getAttribute('src') : '';
      addToCart(button.dataset.add, Number(button.dataset.price), img);
    });
  });

  function openCart() {
    if (!cartEl) return;
    lastFocused = document.activeElement;
    cartEl.hidden = false;
    document.body.classList.add('is-locked');
    window.requestAnimationFrame(function () {
      cartEl.classList.add('is-open');
      if (cartCloseBtn) cartCloseBtn.focus();
    });
  }

  function closeCart() {
    if (!cartEl) return;
    cartEl.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    window.setTimeout(function () {
      cartEl.hidden = true;
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }, reduceMotion ? 0 : 240);
  }

  if (cartOpenBtn) cartOpenBtn.addEventListener('click', openCart);
  if (cartCloseBtn) cartCloseBtn.addEventListener('click', closeCart);
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && cartEl && !cartEl.hidden) closeCart();
  });

  var checkout = document.getElementById('cart-checkout');
  if (checkout) {
    checkout.addEventListener('click', function () {
      checkout.textContent = 'This is a sample storefront';
      checkout.disabled = true;
      window.setTimeout(function () {
        checkout.textContent = 'Checkout';
        checkout.disabled = false;
      }, 2200);
    });
  }

  renderCart();

  /* Newsletter ------------------------------------------------------------ */
  var newsForm = document.getElementById('news-form');
  if (newsForm) {
    var newsEmail = document.getElementById('news-email');
    var newsError = document.getElementById('news-error');
    var newsSuccess = document.getElementById('news-success');

    newsEmail.addEventListener('input', function () {
      newsEmail.setAttribute('aria-invalid', 'false');
      if (newsError) newsError.hidden = true;
    });

    newsForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var value = newsEmail.value.trim();
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      newsEmail.setAttribute('aria-invalid', String(!valid));
      if (newsError) newsError.hidden = valid;
      if (!valid) { newsEmail.focus(); return; }
      if (newsSuccess) newsSuccess.hidden = false;
      newsForm.querySelector('button[type="submit"]').disabled = true;
    });
  }

  /* Reveal on scroll ------------------------------------------------------ */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var targets = document.querySelectorAll('.section__head, .collection, .product, .review, .workshop__figure');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    Array.prototype.forEach.call(targets, function (node, index) {
      node.setAttribute('data-reveal', '');
      node.style.transitionDelay = Math.min(index % 3, 2) * 70 + 'ms';
      observer.observe(node);
    });
  }
})();
