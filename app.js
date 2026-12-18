// Catálogo: búsqueda, filtros y botón de WhatsApp, sobre window.CATALOGO (catalog.js).
(function () {
  "use strict";

  var data = window.CATALOGO || { cards: [], accessories: [] };
  var PAGE = 48;
  var FINISH = { normal: "Normal", foil: "Foil", etched: "Etched" };
  var RARITY = { common: "Común", uncommon: "Infrecuente", rare: "Rara", mythic: "Mítica", special: "Especial", bonus: "Bonus" };

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    q: $("q"), color: $("color"), rarity: $("rarity"), finish: $("finish"), set: $("set"),
    min: $("min"), max: $("max"), sort: $("sort"), cards: $("cards"), count: $("count"), more: $("more")
  };

  function money(cents, currency) {
    var whole = Math.floor(cents / 100), frac = cents % 100;
    var text = whole.toLocaleString("es-AR") + (frac ? "," + String(frac).padStart(2, "0") : "");
    return (currency || "USD") + " " + text;
  }

  function normalize(text) {
    return (text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function waLink(message) {
    return "https://wa.me/" + data.whatsapp + "?text=" + encodeURIComponent(message);
  }

  function describe(c) {
    var parts = [c.name + " (" + c.set_code + " #" + c.collector_number + ")"];
    if (c.finish !== "normal") parts.push(FINISH[c.finish] || c.finish);
    parts.push(c.condition_label);
    parts.push(c.language);
    return parts.join(", ");
  }

  function cardMessage(c) {
    var price = c.price_cents == null ? "precio a consultar" : money(c.price_cents, c.currency);
    return "Hola! Me interesa " + describe(c) + " - " + price + ". ¿Está disponible?";
  }

  // Índice de búsqueda y color de cada carta, calculados una vez.
  data.cards.forEach(function (c) {
    c._search = normalize(c.name + " " + (c.set_name || "") + " " + c.set_code + " " + (c.type_line || ""));
    var colors = c.colors;
    c._color = colors == null ? "" : colors === "" ? "C" : colors.length > 1 ? "M" + colors : colors;
  });

  var sets = {};
  data.cards.forEach(function (c) { sets[c.set_code] = c.set_name || c.set_code; });
  Object.keys(sets).sort(function (a, b) { return sets[a].localeCompare(sets[b], "es"); }).forEach(function (code) {
    var opt = el("option", null, sets[code] + " (" + code + ")");
    opt.value = code;
    els.set.appendChild(opt);
  });

  var filtered = [], shown = 0;

  function apply() {
    var words = normalize(els.q.value).split(/\s+/).filter(Boolean);
    var color = els.color.value, rarity = els.rarity.value, finish = els.finish.value, set = els.set.value;
    var min = els.min.value === "" ? null : Math.round(parseFloat(els.min.value) * 100);
    var max = els.max.value === "" ? null : Math.round(parseFloat(els.max.value) * 100);
    filtered = data.cards.filter(function (c) {
      for (var i = 0; i < words.length; i++) if (c._search.indexOf(words[i]) < 0) return false;
      if (color && c._color.indexOf(color) < 0) return false;
      if (rarity && c.rarity !== rarity) return false;
      if (finish && c.finish !== finish) return false;
      if (set && c.set_code !== set) return false;
      if ((min != null || max != null) && c.price_cents == null) return false;
      if (min != null && c.price_cents < min) return false;
      if (max != null && c.price_cents > max) return false;
      return true;
    });
    var sort = els.sort.value;
    filtered.sort(function (a, b) {
      if (sort !== "name") {
        var pa = a.price_cents, pb = b.price_cents;
        if (pa == null && pb != null) return 1;
        if (pb == null && pa != null) return -1;
        if (pa !== pb) return sort === "price-asc" ? pa - pb : pb - pa;
      }
      return a.name.localeCompare(b.name, "es");
    });
    els.cards.textContent = "";
    shown = 0;
    renderMore();
  }

  function renderCard(c) {
    var li = el("li", "card");
    // Scryfall usa la misma imagen para normal y foil: el brillo y la etiqueta los distinguen.
    var box = el("div", c.finish === "normal" ? "img" : "img shine " + c.finish);
    if (c.image) {
      var img = document.createElement("img");
      img.src = c.image;
      img.alt = c.name;
      img.loading = "lazy";
      img.decoding = "async";
      box.appendChild(img);
    } else {
      box.appendChild(el("div", "noimg", c.name));
    }
    if (c.finish !== "normal") box.appendChild(el("span", "badge", (FINISH[c.finish] || c.finish).toUpperCase()));
    li.appendChild(box);

    var body = el("div", "body");
    body.appendChild(el("h2", null, c.name));
    body.appendChild(el("div", "set", (c.set_name || c.set_code) + " · #" + c.collector_number));
    var tags = el("div", "tags");
    if (c.finish !== "normal") tags.appendChild(el("span", "tag foil", FINISH[c.finish] || c.finish));
    tags.appendChild(el("span", "tag", c.condition_label));
    tags.appendChild(el("span", "tag", c.language));
    if (c.rarity && RARITY[c.rarity]) tags.appendChild(el("span", "tag", RARITY[c.rarity]));
    if (c.quantity > 1) tags.appendChild(el("span", "tag", c.quantity + " disponibles"));
    body.appendChild(tags);
    body.appendChild(c.price_cents == null
      ? el("div", "price ask", "Precio a consultar")
      : el("div", "price", money(c.price_cents, c.currency)));
    if (data.whatsapp) {
      var a = el("a", "wa", "Consultar por WhatsApp");
      a.href = waLink(cardMessage(c));
      a.target = "_blank";
      a.rel = "noopener";
      body.appendChild(a);
    }
    li.appendChild(body);
    return li;
  }

  function renderMore() {
    var frag = document.createDocumentFragment();
    var end = Math.min(shown + PAGE, filtered.length);
    for (var i = shown; i < end; i++) frag.appendChild(renderCard(filtered[i]));
    els.cards.appendChild(frag);
    shown = end;
    els.more.hidden = shown >= filtered.length;
    els.count.textContent = filtered.length === 0
      ? "No hay cartas que coincidan."
      : filtered.length === 1 ? "1 carta" : filtered.length + " cartas";
  }

  function renderAccessories() {
    var list = $("accessories");
    data.accessories.forEach(function (a) {
      var li = el("li", "accessory");
      if (a.photo) {
        var img = document.createElement("img");
        img.src = a.photo;
        img.alt = a.title;
        img.loading = "lazy";
        li.appendChild(img);
      }
      var body = el("div", "body");
      body.appendChild(el("h2", null, a.title));
      if (a.description) body.appendChild(el("p", null, a.description));
      body.appendChild(el("p", null, a.quantity + (a.quantity === 1 ? " disponible" : " disponibles")));
      body.appendChild(a.price_cents == null
        ? el("div", "price ask", "Precio a consultar")
        : el("div", "price", money(a.price_cents, a.currency)));
      if (data.whatsapp) {
        var link = el("a", "wa", "Consultar por WhatsApp");
        var price = a.price_cents == null ? "precio a consultar" : money(a.price_cents, a.currency);
        link.href = waLink("Hola! Me interesa " + a.title + " - " + price + ". ¿Está disponible?");
        link.target = "_blank";
        link.rel = "noopener";
        body.appendChild(link);
      }
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  function tabs() {
    var buttons = document.querySelectorAll(".tab");
    if (data.accessories.length) buttons[1].hidden = false;
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        buttons.forEach(function (o) {
          var on = o === b;
          o.setAttribute("aria-selected", on ? "true" : "false");
          $(o.dataset.tab).hidden = !on;
        });
      });
    });
  }

  var timer;
  els.q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(apply, 150); });
  [els.color, els.rarity, els.finish, els.set, els.sort].forEach(function (s) { s.addEventListener("change", apply); });
  [els.min, els.max].forEach(function (s) { s.addEventListener("input", apply); });
  els.more.addEventListener("click", renderMore);

  tabs();
  renderAccessories();
  apply();
})();
