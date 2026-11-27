/* ═══════════════════════════════════════════════
   SAWCE COMPANY — Shopping Cart v1.0
   ═══════════════════════════════════════════════ */

'use strict';

function escapeCartHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

window.CART = {
  items: [],
  coupon: null,

  add(productName, pricePix, personalization = null) {
    const existing = this.items.find(item => item.name === productName && JSON.stringify(item.personalization) === JSON.stringify(personalization));
    if (existing) {
      existing.qty += 1;
    } else {
      this.items.push({ name: productName, pricePix, qty: 1, personalization });
    }
    this.save();
    this.render();
    this.updateBadge();
    this.showNotification(productName);
  },

  remove(productName, personalization = null) {
    this.items = this.items.filter(item => !(item.name === productName && JSON.stringify(item.personalization) === JSON.stringify(personalization)));
    if (!this.items.length) this.removeCoupon();
    this.save();
    this.render();
    this.updateBadge();
  },

  changeQty(productName, qty, personalization = null) {
    const item = this.items.find(item => item.name === productName && JSON.stringify(item.personalization) === JSON.stringify(personalization));
    if (item) {
      item.qty = Math.max(1, qty);
      this.save();
      this.render();
      this.updateBadge();
    }
  },

  clear() {
    this.items = [];
    this.removeCoupon();
    this.save();
    this.render();
    this.updateBadge();
  },

  save() {
    localStorage.setItem('sawce-cart', JSON.stringify(this.items));
  },

  load() {
    const saved = localStorage.getItem('sawce-cart');
    this.items = saved ? JSON.parse(saved) : [];
  },

  formatCurrency(value) {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  getTotal() {
    return this.items.reduce((sum, item) => {
      const price = parseFloat(item.pricePix.replace(',', '.'));
      return sum + (price * item.qty);
    }, 0);
  },

  isCouponEligible() {
    if (!this.coupon) return false;
    const minimumPurchase = Number(this.coupon.minimum_purchase_cents || 0);
    return Number.isFinite(minimumPurchase) && Math.round(this.getTotal() * 100) >= minimumPurchase;
  },

  getDiscount() {
    if (!this.isCouponEligible()) return 0;
    const subtotal = this.getTotal();
    const discount = this.coupon.discount_type === 'percentage'
      ? subtotal * this.coupon.discount_value / 100
      : this.coupon.discount_value / 100;
    return Math.min(subtotal, discount);
  },

  getFinalTotal() {
    return Math.max(0, this.getTotal() - this.getDiscount());
  },

  removeCoupon() {
    this.coupon = null;
    const input = document.getElementById('cart-coupon-input');
    if (input) input.value = '';
    this.setCouponMessage('');
  },

  setCouponMessage(message, isError = false) {
    const messageElement = document.getElementById('cart-coupon-message');
    if (!messageElement) return;
    messageElement.textContent = message;
    messageElement.classList.toggle('is-error', isError);
  },

  async applyCoupon(code) {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      this.setCouponMessage('Digite um código de cupom.', true);
      return;
    }
    if (!this.items.length) {
      this.setCouponMessage('Adicione produtos ao carrinho antes de aplicar um cupom.', true);
      return;
    }

    const config = window.SUPABASE_CONFIG;
    if (!config?.url || !config.publishableKey) {
      this.setCouponMessage('Não foi possível validar o cupom. Tente novamente mais tarde.', true);
      return;
    }

    try {
      const query = new URLSearchParams({
        select: 'code,discount_type,discount_value,minimum_purchase_cents',
        code: `eq.${normalizedCode}`,
        is_active: 'eq.true',
        limit: '1',
      });
      const response = await fetch(
        `${config.url.replace(/\/+$/, '')}/rest/v1/coupons?${query}`,
        { headers: { apikey: config.publishableKey } }
      );
      if (!response.ok) throw new Error(`Supabase (${response.status})`);
      const coupons = await response.json();
      if (!coupons.length) {
        this.setCouponMessage('Cupom inválido ou inativo.', true);
        return;
      }

      const coupon = coupons[0];
      const minimumPurchase = Number(coupon.minimum_purchase_cents || 0);
      if (Math.round(this.getTotal() * 100) < minimumPurchase) {
        this.setCouponMessage(
          `Este cupom exige uma compra mínima de R$ ${this.formatCurrency(minimumPurchase / 100)}.`,
          true
        );
        return;
      }

      this.coupon = coupon;
      document.getElementById('cart-coupon-input').value = this.coupon.code;
      this.setCouponMessage('Cupom aplicado com sucesso.');
      this.updateTotalDisplay();
    } catch (error) {
      console.error('Não foi possível validar o cupom:', error);
      this.setCouponMessage('Não foi possível validar o cupom. Tente novamente.', true);
    }
  },

  render() {
    const total = this.items.reduce((sum, item) => sum + item.qty, 0);

    const cartList = document.getElementById('cart-items');
    if (!cartList) return;

    if (this.items.length === 0) {
      cartList.innerHTML = '<p class="cart-empty">Seu carrinho está vazio</p>';
      this.updateTotalDisplay();
      return;
    }

    cartList.innerHTML = this.items.map((item, idx) => {
      const personalizationHTML = item.personalization
        ? `<div class="cart-item-personalization">👤 ${escapeCartHTML(item.personalization.number)} - ${escapeCartHTML(item.personalization.name)}</div>`
        : '';
      return `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-name">${escapeCartHTML(item.name)}</div>
          ${personalizationHTML}
          <div class="cart-item-price">R$ ${escapeCartHTML(item.pricePix)}</div>
        </div>
        <div class="cart-item-controls">
          <button class="cart-qty-btn" data-idx="${idx}" data-op="minus">−</button>
          <input type="number" class="cart-qty-input" value="${item.qty}" min="1" data-idx="${idx}" />
          <button class="cart-qty-btn" data-idx="${idx}" data-op="plus">+</button>
        </div>
        <button class="cart-remove" data-idx="${idx}" aria-label="Remover">✕</button>
      </div>
    `}).join('');

    this.updateTotalDisplay();

    // Event delegation for quantity controls
    cartList.querySelectorAll('.cart-qty-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const op = e.target.dataset.op;
        const item = this.items[idx];
        const newQty = op === 'plus' ? item.qty + 1 : item.qty - 1;
        this.changeQty(item.name, newQty, item.personalization);
      });
    });

    cartList.querySelectorAll('.cart-qty-input').forEach(input => {
      input.addEventListener('change', e => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const item = this.items[idx];
        this.changeQty(item.name, parseInt(e.target.value, 10) || 1, item.personalization);
      });
    });

    cartList.querySelectorAll('.cart-remove').forEach(btn => {
      btn.addEventListener('click', e => {
        const idx = parseInt(e.target.dataset.idx, 10);
        this.remove(this.items[idx].name, this.items[idx].personalization);
      });
    });
  },

  showNotification(productName) {
    const notif = document.createElement('div');
    notif.className = 'cart-notification';
    notif.textContent = `✓ "${productName}" adicionado ao carrinho`;
    document.body.appendChild(notif);

    setTimeout(() => {
      notif.classList.add('show');
    }, 10);

    setTimeout(() => {
      notif.classList.remove('show');
      setTimeout(() => notif.remove(), 300);
    }, 2000);
  },

  updateTotalDisplay() {
    const totalValue = document.getElementById('cart-total-value');
    if (!totalValue) return;

    const discountRow = document.getElementById('cart-discount-row');
    const couponCode = document.getElementById('cart-coupon-code');
    const discountValue = document.getElementById('cart-discount-value');
    const discount = this.getDiscount();
    totalValue.textContent = `R$ ${this.formatCurrency(this.getFinalTotal())}`;
    if (discountRow && couponCode && discountValue) {
      const couponEligible = this.isCouponEligible();
      discountRow.hidden = !couponEligible;
      couponCode.textContent = couponEligible ? `(${this.coupon.code})` : '';
      discountValue.textContent = `− R$ ${this.formatCurrency(discount)}`;
      if (this.coupon && !couponEligible) {
        const minimumPurchase = Number(this.coupon.minimum_purchase_cents || 0);
        this.setCouponMessage(
          `Adicione produtos até atingir o mínimo de R$ ${this.formatCurrency(minimumPurchase / 100)} para usar este cupom.`,
          true
        );
      } else if (couponEligible) {
        this.setCouponMessage('Cupom aplicado com sucesso.');
      }
    }
  },

  updateBadge() {
    const badge = document.getElementById('cart-badge');
    if (!badge) return;
    const total = this.items.reduce((sum, item) => sum + item.qty, 0);
    badge.textContent = total;
  },

  checkout() {
    if (this.items.length === 0) {
      alert('Seu carrinho está vazio');
      return false;
    }

    const productList = this.items
      .map(item => {
        let text = `${item.name} (${item.qty}x - R$ ${item.pricePix})`;
        if (item.personalization) {
          text += ` [Personalizado: #${item.personalization.number} ${item.personalization.name}]`;
        }
        return text;
      })
      .join(' | ');

    const formattedSubtotal = this.formatCurrency(this.getTotal());
    const formattedTotal = this.formatCurrency(this.getFinalTotal());
    const discountLine = this.isCouponEligible()
      ? ` Cupom ${this.coupon.code}: − R$ ${this.formatCurrency(this.getDiscount())}.`
      : '';

    const msg = encodeURIComponent(
      `Olá! Montei meu carrinho com os seguintes produtos: ${productList} Subtotal: R$ ${formattedSubtotal}.${discountLine} Total: R$ ${formattedTotal} gostaria de seguir com minha compra.`
    );

    window.open(`https://wa.me/5551997421676?text=${msg}`, '_blank', 'noopener,noreferrer');
    return true;
  }
};

// Initialize cart
document.addEventListener('DOMContentLoaded', () => {
  window.CART.load();
  window.CART.render();
  window.CART.updateBadge();

  // Cart toggle
  const cartBtn = document.getElementById('cart-btn');
  const cartDrawer = document.getElementById('cart-drawer');
  const cartClose = document.getElementById('cart-close');
  const cartCheckoutBtn = document.getElementById('cart-checkout');

  if (cartBtn) {
    cartBtn.addEventListener('click', () => {
      cartDrawer?.classList.toggle('open');
    });
  }

  if (cartClose) {
    cartClose.addEventListener('click', () => {
      cartDrawer?.classList.remove('open');
    });
  }

  if (cartCheckoutBtn) {
    cartCheckoutBtn.addEventListener('click', () => {
      if (window.CART.checkout()) {
        window.CART.clear();
        cartDrawer?.classList.remove('open');
      }
    });
  }

  const couponForm = document.getElementById('cart-coupon-form');
  if (couponForm) {
    couponForm.addEventListener('submit', event => {
      event.preventDefault();
      window.CART.applyCoupon(couponForm.elements.coupon.value);
    });
  }

  // Close drawer on backdrop click
  if (cartDrawer) {
    cartDrawer.addEventListener('click', e => {
      if (e.target === cartDrawer) {
        cartDrawer.classList.remove('open');
      }
    });
  }
});
