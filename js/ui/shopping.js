// Pantalla Compra: lista marcable con precios editables y total.
import { state, saveShopping } from '../state.js';
import { fmtNum, parseNum } from '../dates.js';
import { esc, icon } from './html.js';
import { openSheet, confirmSheet, toast } from './sheet.js';

const euros = (n) => `${fmtNum(n, 2)} €`;
const cost = (i) => Math.round(i.qty * i.price * 100) / 100;
const qtyText = (i) => (i.unit === 'kg' ? `${fmtNum(i.qty, i.qty % 1 ? 1 : 0)} kg × ${euros(i.price)}/kg` : `${fmtNum(i.qty, i.qty % 1 ? 1 : 0)} × ${euros(i.price)}`);

export function renderShopping(root, app) {
  const items = state.shopping.items;
  const total = items.reduce((s, i) => s + cost(i), 0);
  const cart = items.filter((i) => i.checked).reduce((s, i) => s + cost(i), 0);
  const left = items.filter((i) => !i.checked).length;

  root.innerHTML = `
    <h1>Compra</h1>
    <section class="card">
      <div class="total-bar"><span class="muted">Total de la semana</span><b data-total>${euros(total)}</b></div>
      <div class="total-bar" style="margin-top:4px"><span class="muted small" data-cart>En el carro: ${euros(cart)}</span>
        <span class="muted small">${left ? `Quedan ${left}` : 'Todo en el carro'}</span></div>
    </section>
    <section class="card">
      ${items.length ? items.map((i, n) => `<div class="shop-item ${i.checked ? 'checked' : ''}">
        <button type="button" class="shop-check" data-check="${n}" aria-pressed="${!!i.checked}" aria-label="${esc(i.name)}">${icon('check')}</button>
        <button type="button" class="shop-edit" data-edit="${n}"><span class="shop-name">${esc(i.name)}</span><br><span class="shop-meta">${qtyText(i)}</span></button>
        <span class="shop-cost">${euros(cost(i))}</span>
      </div>`).join('') : '<p class="empty">La lista está vacía.</p>'}
      <div class="btn-row">
        <button class="btn" type="button" data-act="add">${icon('plus')} Añadir</button>
        <button class="btn" type="button" data-act="reset">Nueva compra</button>
      </div>
    </section>
    <p class="muted small" style="margin-top:12px">Precios orientativos de Mercadona (octubre y noviembre de 2026); los frescos cambian según la tienda.
      No incluye sal, especias, tuppers ni acumuladores. Toca un producto para cambiar su precio o cantidad.</p>`;

  root.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.check) {
      const n = Number(b.dataset.check);
      const next = items.map((i, k) => (k === n ? { ...i, checked: !i.checked } : i));
      await saveShopping({ ...state.shopping, items: next });
      app.render();
    } else if (b.dataset.edit) {
      editSheet(Number(b.dataset.edit), app);
    } else if (b.dataset.act === 'add') {
      editSheet(-1, app);
    } else if (b.dataset.act === 'reset') {
      if (await confirmSheet({ title: 'Nueva compra', text: 'Se desmarcan todos los productos. Los precios se quedan como están.', ok: 'Desmarcar todo' })) {
        await saveShopping({ ...state.shopping, items: items.map((i) => ({ ...i, checked: false })) });
        app.render();
      }
    }
  };
}

function editSheet(n, app) {
  const items = state.shopping.items;
  const isNew = n < 0;
  const it = isNew ? { id: `p${Date.now()}`, name: '', qty: 1, unit: 'ud', price: 1, checked: false } : items[n];
  openSheet({
    title: isNew ? 'Añadir producto' : 'Editar producto',
    content: `<label class="field"><span>Producto</span><input class="input" name="name" value="${esc(it.name)}" autocomplete="off"></label>
      <div class="grid-2">
        <label class="field"><span>Cantidad</span><input class="input num" name="qty" inputmode="decimal" value="${fmtNum(it.qty, it.qty % 1 ? 2 : 0)}"></label>
        <label class="field"><span>Se vende por</span><select class="input" name="unit">
          <option value="ud" ${it.unit === 'ud' ? 'selected' : ''}>unidad</option><option value="kg" ${it.unit === 'kg' ? 'selected' : ''}>kg</option></select></label>
      </div>
      <label class="field"><span>Precio (€ por unidad o por kg)</span><input class="input num" name="price" inputmode="decimal" value="${fmtNum(it.price, 2)}"></label>
      <div class="btn-row">
        ${isNew ? '<button class="btn ghost" type="button" data-close>Cancelar</button>' : '<button class="btn danger" type="button" data-del>Quitar</button>'}
        <button class="btn primary" type="button" data-save>Guardar</button>
      </div>`,
    onMount: ({ el, close }) => {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('del' in b.dataset) {
          await saveShopping({ ...state.shopping, items: items.filter((_, k) => k !== n) });
          close();
          app.render();
        } else if ('save' in b.dataset) {
          const name = el.querySelector('[name="name"]').value.trim();
          const qty = parseNum(el.querySelector('[name="qty"]').value);
          const price = parseNum(el.querySelector('[name="price"]').value);
          if (!name) { toast('Escribe el nombre del producto.'); return; }
          if (!(qty > 0) || !(price >= 0)) { toast('Revisa la cantidad y el precio.'); return; }
          const next = { ...it, name, qty, price: Math.round(price * 100) / 100, unit: el.querySelector('[name="unit"]').value };
          await saveShopping({ ...state.shopping, items: isNew ? [...items, next] : items.map((x, k) => (k === n ? next : x)) });
          close();
          app.render();
        }
      });
    },
  });
}
