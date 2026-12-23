"use strict";

/* =========================================================
   1. 데이터 (나중에 데이터베이스로 옮길 부분)
   ========================================================= */

// 상품: stock 은 처음 재고입니다. 주문하면 줄어든 재고는 브라우저에 따로 저장됩니다.
const PRODUCTS = [
  { id: 1, name: "레드 장미 꽃다발", category: "장미", price: 45000, stock: 20, image: "img/product-1.jpg", description: "진한 붉은 장미를 둥글게 모아 크림색 종이로 감쌌어요. 고백이나 기념일에 잘 어울립니다." },
  { id: 2, name: "핑크 장미 화병 세트", category: "장미", price: 52000, stock: 12, image: "img/product-2.jpg", description: "분홍과 크림색 장미를 하얀 화병에 담았어요. 받은 자리에 바로 올려 둘 수 있습니다." },
  { id: 3, name: "옐로 후리지아 꽃다발", category: "후리지아", price: 28000, stock: 30, image: "img/product-3.jpg", description: "햇살 같은 노란 후리지아 꽃다발이에요. 졸업이나 새 출발을 축하할 때 좋습니다." },
  { id: 4, name: "보라 후리지아 유리병 세트", category: "후리지아", price: 34000, stock: 15, image: "img/product-4.jpg", description: "보라와 흰색 후리지아를 맑은 유리병에 꽂았어요. 책상이나 식탁 위에 두기 좋습니다." },
  { id: 5, name: "노란 국화 화분", category: "국화", price: 22000, stock: 25, image: "img/product-5.jpg", description: "작은 국화가 소복하게 피는 토분이에요. 볕이 드는 창가나 현관에 두고 오래 볼 수 있습니다." },
  { id: 6, name: "파스텔 소국 꽃다발", category: "국화", price: 32000, stock: 18, image: "img/product-6.jpg", description: "분홍, 연보라, 크림색 소국을 섞어 묶었어요. 부모님과 선생님께 드리기 좋은 색입니다." },
  { id: 7, name: "화이트 안개꽃 꽃다발", category: "안개꽃", price: 26000, stock: 30, image: "img/product-7.jpg", description: "하얀 안개꽃만 풍성하게 모아 갈색 종이로 감쌌어요. 말려 두어도 모양이 예쁩니다." },
  { id: 8, name: "핑크 안개꽃 유리병 세트", category: "안개꽃", price: 29000, stock: 3, image: "img/product-8.jpg", description: "연분홍과 흰색 안개꽃을 유리병에 꽂았어요. 작은 방도 환하게 만들어 줍니다." }
];

// 회원 등급: minSpend 는 이 등급이 되는 누적 결제 금액, rate 는 적립률(%)입니다.
const GRADES = [
  { level: 1, name: "새싹", minSpend: 0, rate: 1 },
  { level: 2, name: "꽃봉오리", minSpend: 100000, rate: 3 },
  { level: 3, name: "꽃송이", minSpend: 300000, rate: 5 },
  { level: 4, name: "꽃다발", minSpend: 500000, rate: 7 }
];

const CATEGORIES = ["장미", "후리지아", "국화", "안개꽃"];
const SIGNUP_POINTS = 3000;    // 가입 축하 포인트
const SLIDE_SECONDS = 6;       // 첫 화면 사진이 바뀌는 간격(초)

/* =========================================================
   2. 저장소
   지금은 브라우저(localStorage)에 저장합니다.
   데이터베이스를 연결할 때는 이 묶음 안쪽을 바꾸는 것부터 시작하세요.
   ========================================================= */
const db = {
  memory: {},   // 브라우저 저장이 막힌 경우 임시로 쓰는 공간
  read(key, fallback) {
    if (key in this.memory) return this.memory[key];
    try {
      const saved = JSON.parse(localStorage.getItem("fragrance." + key));
      return saved === null ? fallback : saved;
    } catch (e) {
      return fallback;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem("fragrance." + key, JSON.stringify(value));
      delete this.memory[key];
    } catch (e) {
      this.memory[key] = value;
    }
  },

  // 회원
  members() { return this.read("members", []); },
  findMember(email) { return this.members().find(m => m.email === email); },
  saveMember(member) {
    const list = this.members();
    const i = list.findIndex(m => m.id === member.id);
    if (i < 0) list.push(member); else list[i] = member;
    this.write("members", list);
  },
  currentMember() {
    const id = this.read("session", null);
    return this.members().find(m => m.id === id) || null;
  },
  setSession(id) { this.write("session", id); },

  // 상품 재고
  stock(product) {
    const left = this.read("stock", {})[product.id];
    return left === undefined ? product.stock : left;
  },
  setStock(id, count) {
    this.write("stock", { ...this.read("stock", {}), [id]: count });
  },

  // 장바구니: 회원마다 따로, 로그인 전에는 guest 로 저장
  cartKey() { return "cart." + (this.read("session", null) || "guest"); },
  cart() { return this.read(this.cartKey(), []); },
  saveCart(items) { this.write(this.cartKey(), items); },

  // 주문
  orders(memberId) { return this.read("orders", []).filter(o => o.memberId === memberId); },
  addOrder(order) { this.write("orders", [order, ...this.read("orders", [])]); }
};

/* =========================================================
   3. 계산과 도우미
   ========================================================= */
const $ = selector => document.querySelector(selector);
const won = n => n.toLocaleString("ko-KR") + "원";
const pt = n => n.toLocaleString("ko-KR") + "P";
const findProduct = id => PRODUCTS.find(p => p.id === Number(id));
const newId = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dateText = iso => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

// 사용자가 쓴 글자가 화면에서 코드로 실행되지 않게 바꿉니다.
const esc = text => String(text).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const gradeOf = spend => GRADES.filter(g => spend >= g.minSpend).pop();
const earnPoints = (paid, grade) => Math.floor(paid * grade.rate / 100);

// 장바구니에 상품 정보를 붙이고, 재고보다 많은 수량은 재고에 맞춥니다.
function cartLines() {
  return db.cart()
    .map(item => ({ product: findProduct(item.id), qty: item.qty }))
    .filter(line => line.product)
    .map(line => ({ ...line, qty: Math.min(line.qty, db.stock(line.product)) }))
    .filter(line => line.qty > 0);
}
const cartTotal = lines => lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);

function setCartQty(id, qty) {
  const items = db.cart().filter(i => qty > 0 || i.id !== id);
  const item = items.find(i => i.id === id);
  if (item) item.qty = qty; else if (qty > 0) items.push({ id, qty });
  db.saveCart(items);
  renderHeader();
}

// 담을 수 있으면 true. 이미 담은 수량까지 더해 재고를 확인합니다.
function addToCart(id, qty) {
  const product = findProduct(id);
  const line = cartLines().find(l => l.product.id === id);
  const next = (line ? line.qty : 0) + qty;
  const stock = db.stock(product);
  if (next > stock) {
    toast(stock ? `재고가 ${stock}개라 더 담을 수 없어요.` : "품절된 상품이에요.");
    return false;
  }
  setCartQty(id, next);
  return true;
}

// 비밀번호를 그대로 저장하지 않으려고 바꿔 둡니다.
// 체험용 방식입니다. 실제 서비스에서는 반드시 서버에서 로그인을 처리해야 합니다.
async function hashPassword(password, salt) {
  const text = salt + password;
  if (window.crypto && crypto.subtle) {
    const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381;
  for (const c of text) h = (h * 33 + c.codePointAt(0)) >>> 0;
  return "simple-" + h.toString(16);
}

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

// 입력 오류를 보여 주고 그 칸으로 이동합니다.
function showError(form, message, field) {
  form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
  form.querySelector(".error").textContent = message;
  if (field) {
    form.elements[field].setAttribute("aria-invalid", "true");
    form.elements[field].focus();
  }
}

/* =========================================================
   4. 화면 그리기
   ========================================================= */
const listUrl = (category, q) => {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  const query = params.toString();
  return "#/products" + (query ? "?" + query : "");
};

function renderHeader() {
  const member = db.currentMember();
  const count = cartLines().reduce((n, l) => n + l.qty, 0);
  $("#userMenu").innerHTML =
    (member
      ? `<a href="#/mypage">마이페이지</a><button type="button" data-action="logout">로그아웃</button>`
      : `<a href="#/login">로그인</a><a href="#/signup">회원가입</a>`) +
    `<a href="#/cart">장바구니<span class="badge">${count}</span></a>`;
}

function renderNav(route, params) {
  const now = route === "products" ? params.get("category") || "전체" : "";
  $("#navList").innerHTML = ["전체", ...CATEGORIES].map(c =>
    `<li><a href="${listUrl(c === "전체" ? "" : c)}" ${c === now ? 'aria-current="page"' : ""}>${c}</a></li>`).join("");
}

function cardHtml(p) {
  const stock = db.stock(p);
  return `<article class="card">
    <div class="card-img"><img src="${p.image}" alt="" width="900" height="900" loading="lazy"></div>
    <h3><a href="#/product?id=${p.id}">${esc(p.name)}</a></h3>
    <p class="cat">${p.category}${stock > 0 && stock <= 5 ? ` · ${stock}개 남음` : ""}</p>
    <p class="price">${won(p.price)}</p>
    <button type="button" class="btn" data-action="quick-add" data-id="${p.id}" aria-label="${esc(p.name)} 장바구니에 담기" ${stock ? "" : "disabled"}>${stock ? "담기" : "품절"}</button>
  </article>`;
}

const pages = {
  home() {
    $("#homeGrid").innerHTML = PRODUCTS.map(cardHtml).join("");
    $("#gradeLead").textContent = `가입하면 ${pt(SIGNUP_POINTS)}를 드리고, 누적 결제 금액이 늘면 적립률도 올라갑니다.`;
    $("#gradeList").innerHTML = GRADES.map(g =>
      `<li><b>${g.name}</b><strong>${g.rate}%</strong><span>${g.minSpend ? won(g.minSpend) + "부터" : "가입하면 바로"}</span></li>`).join("");
  },

  products(params) {
    const category = CATEGORIES.includes(params.get("category")) ? params.get("category") : "";
    const q = (params.get("q") || "").trim();
    const compact = s => s.toLowerCase().replace(/\s/g, "");
    const found = PRODUCTS.filter(p =>
      (!category || p.category === category) &&
      compact(p.name + p.category + p.description).includes(compact(q)));

    $("#listTitle").textContent = q ? `‘${q}’ 검색 결과` : category || "모든 꽃";
    $("#filter").innerHTML = ["전체", ...CATEGORIES].map(c => {
      const value = c === "전체" ? "" : c;
      return `<a href="${esc(listUrl(value, q))}" ${value === category ? 'aria-current="true"' : ""}>${c}</a>`;
    }).join("");
    $("#listCount").textContent = `상품 ${found.length}개`;
    $("#productGrid").innerHTML = found.map(cardHtml).join("");
    if (!found.length) {
      $("#productGrid").innerHTML = `<div class="empty" style="grid-column:1/-1"><p>찾는 꽃이 없어요. 다른 이름으로 찾아보세요.</p><a class="btn" href="#/products">모든 꽃 보기</a></div>`;
    }
  },

  product(params) {
    const p = findProduct(params.get("id"));
    const box = $("#page-product");
    if (!p) {
      box.innerHTML = `<div class="empty"><h1>상품을 찾을 수 없어요</h1><p>주소가 바뀌었을 수 있습니다.</p><a class="btn" href="#/products">모든 꽃 보기</a></div>`;
      return;
    }
    const stock = db.stock(p);
    const member = db.currentMember();
    const grade = member ? gradeOf(member.totalSpend) : GRADES[0];
    box.innerHTML = `<div class="detail">
      <img src="${p.image}" alt="${esc(p.name)} 그림" width="900" height="900">
      <div>
        <a href="${listUrl(p.category)}">${p.category}</a>
        <h1>${esc(p.name)}</h1>
        <p class="price">${won(p.price)}</p>
        <p>${esc(p.description)}</p>
        <dl class="facts">
          <dt>재고</dt><dd>${stock ? stock + "개" : "품절"}</dd>
          <dt>포인트</dt><dd>1개 사면 ${pt(earnPoints(p.price, grade))} 적립 (${grade.name} ${grade.rate}%)</dd>
        </dl>
        ${stock ? `<div class="buy-row"><span>수량</span>${qtyHtml(p, 1, "detail")}</div>
        <div class="btn-row">
          <button type="button" class="btn" data-action="detail-add" data-id="${p.id}">장바구니 담기</button>
          <button type="button" class="btn btn-main" data-action="buy-now" data-id="${p.id}">바로 주문하기</button>
        </div>` : `<button class="btn btn-wide" disabled>품절</button>`}
      </div>
    </div>`;
  },

  cart() {
    const lines = cartLines();
    const box = $("#page-cart");
    if (!lines.length) {
      box.innerHTML = `<h1>장바구니</h1><div class="empty"><p>아직 담은 꽃이 없어요.</p><a class="btn btn-main" href="#/products">꽃 보러 가기</a></div>`;
      return;
    }
    box.innerHTML = `<h1>장바구니</h1><div class="two-col">
      <div>${lines.map(({ product: p, qty }) => `<div class="cart-item">
        <img src="${p.image}" alt="" width="104" height="104">
        <div>
          <h3><a href="#/product?id=${p.id}">${esc(p.name)}</a></h3>
          <p class="muted">${won(p.price)}</p>
          <div class="cart-ctrl">${qtyHtml(p, qty, "cart")}
            <button type="button" class="text-btn" data-action="cart-remove" data-id="${p.id}" aria-label="${esc(p.name)} 삭제">삭제</button></div>
        </div>
        <p class="price">${won(p.price * qty)}</p>
      </div>`).join("")}</div>
      <aside class="summary">
        <h2>합계</h2>
        <dl><div><dt>상품 수량</dt><dd>${lines.reduce((n, l) => n + l.qty, 0)}개</dd></div>
        <div class="total"><dt>주문 금액</dt><dd>${won(cartTotal(lines))}</dd></div></dl>
        <a class="btn btn-main btn-wide" href="#/checkout">주문하기</a>
      </aside></div>`;
  },

  checkout() {
    const member = db.currentMember();
    if (!member) { toast("주문하려면 먼저 로그인해 주세요."); return go("#/login?next=checkout"); }
    const lines = cartLines();
    if (!lines.length) return go("#/cart");
    const total = cartTotal(lines);
    const usable = Math.min(member.points, total);
    $("#page-checkout").innerHTML = `<h1>체험 결제</h1>
      <form class="two-col" id="checkoutForm" novalidate>
        <div class="form" style="margin-top:0">
          <p class="notice">연습용 화면이라 돈이 나가지 않고 배송도 되지 않습니다. 연락처와 주소는 지어낸 내용으로 적어도 됩니다.</p>
          <label>받는 분<input name="receiver" type="text" maxlength="20" value="${esc(member.name)}"></label>
          <label>연락처<input name="phone" type="tel" maxlength="20" placeholder="010-0000-0000"></label>
          <label>받는 곳<input name="address" type="text" maxlength="100"></label>
          <label>꽃과 함께 보낼 카드 문구 (선택)<textarea name="card" maxlength="100"></textarea></label>
          <label for="usePoints">포인트 사용</label>
          <div class="point-row"><input id="usePoints" name="usePoints" type="text" inputmode="numeric" value="0">
            <button type="button" class="btn" data-action="use-all-points">모두 쓰기</button></div>
          <p class="hint">가진 포인트 ${pt(member.points)}, 이번 주문에 ${pt(usable)}까지 쓸 수 있어요.</p>
        </div>
        <aside class="summary">
          <h2>주문할 꽃</h2>
          <dl>${lines.map(l => `<div><dt>${esc(l.product.name)} ${l.qty}개</dt><dd>${won(l.product.price * l.qty)}</dd></div>`).join("")}</dl>
          <dl id="paySummary"></dl>
          <p class="error" role="alert"></p>
          <button class="btn btn-main btn-wide" type="submit">체험 결제하기</button>
        </aside>
      </form>`;
    updatePaySummary();
  },

  complete(params) {
    const member = db.currentMember();
    const order = member && db.orders(member.id).find(o => o.id === params.get("id"));
    if (!order) return go("#/mypage");
    $("#page-complete").innerHTML = `<div class="narrow">
      <h1>주문이 저장됐어요</h1>
      <p class="lead">체험 결제라 실제로 결제된 금액은 없습니다.</p>
      <div class="my-block" style="margin-top:28px">${orderHtml(order)}</div>
      <div class="btn-row" style="margin-top:28px"><a class="btn" href="#/products">꽃 더 보기</a><a class="btn btn-main" href="#/mypage">주문 내역 보기</a></div>
    </div>`;
  },

  login() {
    if (db.currentMember()) return go("#/mypage");
    resetForm($("#loginForm"));
  },

  signup() {
    if (db.currentMember()) return go("#/mypage");
    $("#signupLead").textContent = `가입하면 ${pt(SIGNUP_POINTS)}를 바로 드려요.`;
    resetForm($("#signupForm"));
  },

  mypage() {
    const member = db.currentMember();
    if (!member) return go("#/login");
    const grade = gradeOf(member.totalSpend);
    const next = GRADES[GRADES.indexOf(grade) + 1];
    const percent = next ? Math.floor((member.totalSpend - grade.minSpend) / (next.minSpend - grade.minSpend) * 100) : 100;
    const orders = db.orders(member.id);
    $("#page-mypage").innerHTML = `
      <div class="my-head"><h1>${esc(member.name)}님의 마이페이지</h1><p class="muted">${esc(member.email)}</p></div>
      <div class="member">
        <div><p>회원 등급</p><strong>${grade.name}</strong><span>결제 금액의 ${grade.rate}% 적립</span>
          <div class="bar"><i style="width:${percent}%"></i></div>
          <span>${next ? `${won(next.minSpend - member.totalSpend)} 더 결제하면 ${next.name} (${next.rate}%)` : "가장 높은 등급이에요"}</span></div>
        <div><p>내 포인트</p><strong>${pt(member.points)}</strong><span>누적 결제 ${won(member.totalSpend)}</span></div>
      </div>
      <div class="my-block"><h2>주문 내역</h2>${orders.length ? orders.map(orderHtml).join("") :
        `<p class="muted" style="margin-bottom:16px">아직 주문한 꽃이 없어요.</p><a class="btn" href="#/products">꽃 보러 가기</a>`}</div>
      <div class="my-block"><h2>포인트 내역</h2><ul class="point-log">${member.pointLog.map(l =>
        `<li><span>${esc(l.reason)}<br><span class="hint">${dateText(l.date)}</span></span><b class="${l.amount < 0 ? "minus" : ""}">${l.amount > 0 ? "+" : ""}${pt(l.amount)}</b></li>`).join("")}</ul></div>`;
  }
};

function qtyHtml(p, qty, where) {
  return `<span class="qty" data-id="${p.id}" data-where="${where}">
    <button type="button" data-action="qty" data-step="-1" aria-label="수량 줄이기" ${qty <= 1 ? "disabled" : ""}>−</button>
    <output aria-label="수량">${qty}</output>
    <button type="button" data-action="qty" data-step="1" aria-label="수량 늘리기" ${qty >= db.stock(p) ? "disabled" : ""}>+</button>
  </span>`;
}

function orderHtml(o) {
  return `<article class="order">
    <div class="order-head"><b>${dateText(o.date)}</b><span class="muted">주문번호 ${o.id}</span></div>
    <ul>${o.items.map(i => `<li>${esc(i.name)} ${i.qty}개, ${won(i.price * i.qty)}</li>`).join("")}</ul>
    <p class="price">${won(o.paid)}</p>
    <p class="order-sum"><span>포인트 사용 ${pt(o.usedPoints)}</span><span>포인트 적립 ${pt(o.earnedPoints)} (${o.gradeName} ${o.rate}%)</span></p>
    <p class="order-sum"><span>받는 분 ${esc(o.receiver)}</span><span>받는 곳 ${esc(o.address)}</span></p>
    ${o.card ? `<p class="order-sum"><span>카드 문구: ${esc(o.card)}</span></p>` : ""}
  </article>`;
}

function resetForm(form) { form.reset(); showError(form, ""); }

// 입력한 포인트를 숫자로 바꾸고, 쓸 수 있는 만큼으로 맞춥니다.
function readUsePoints() {
  const typed = Number($("#usePoints").value.replace(/\D/g, "")) || 0;
  return Math.min(typed, db.currentMember().points, cartTotal(cartLines()));
}

function updatePaySummary() {
  const member = db.currentMember();
  const total = cartTotal(cartLines());
  const used = readUsePoints();
  const grade = gradeOf(member.totalSpend);
  $("#paySummary").innerHTML = `
    <div><dt>포인트 사용</dt><dd>${used ? "-" : ""}${pt(used)}</dd></div>
    <div class="total"><dt>결제 금액</dt><dd>${won(total - used)}</dd></div>
    <div><dt>적립 예정 (${grade.rate}%)</dt><dd>${pt(earnPoints(total - used, grade))}</dd></div>`;
}

/* =========================================================
   5. 회원가입 · 로그인 · 주문
   ========================================================= */
let backToCheckout = false;   // 주문하려다 로그인하러 온 경우, 끝나면 결제 화면으로 돌아갑니다.

function startSession(member) {
  const guest = db.read("cart.guest", []);
  db.setSession(member.id);
  // 로그인 전에 담은 꽃을 내 장바구니로 옮깁니다.
  const mine = db.cart();
  guest.forEach(g => {
    const same = mine.find(m => m.id === g.id);
    if (same) same.qty += g.qty; else mine.push(g);
  });
  db.saveCart(mine);
  db.write("cart.guest", []);
  go(backToCheckout ? "#/checkout" : "#/mypage");
}

async function signup(form) {
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  if (!name) return showError(form, "이름을 적어 주세요.", "name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(form, "이메일 주소를 확인해 주세요. 예: flower@example.com", "email");
  if (db.findMember(email)) return showError(form, "이미 가입한 이메일이에요. 로그인해 주세요.", "email");
  if (password.length < 8) return showError(form, "비밀번호는 8자 이상으로 적어 주세요.", "password");
  if (password !== form.elements.password2.value) return showError(form, "비밀번호 두 칸이 서로 달라요.", "password2");
  const now = new Date().toISOString();
  const salt = newId("s");
  const member = {
    id: newId("M"), name, email, salt, passwordHash: await hashPassword(password, salt),
    points: SIGNUP_POINTS, totalSpend: 0, joinedAt: now,
    pointLog: [{ date: now, reason: "가입 축하", amount: SIGNUP_POINTS }]
  };
  if (db.findMember(email)) return;   // 버튼을 두 번 눌러도 한 번만 가입
  db.saveMember(member);
  toast(`가입을 축하해요. ${pt(SIGNUP_POINTS)}를 드렸어요.`);
  startSession(member);
}

async function login(form) {
  const member = db.findMember(form.elements.email.value.trim().toLowerCase());
  const ok = member && member.passwordHash === await hashPassword(form.elements.password.value, member.salt);
  if (!ok) return showError(form, "이메일이나 비밀번호가 맞지 않아요.", "password");
  toast(`${member.name}님, 반가워요.`);
  startSession(member);
}

function placeOrder(form) {
  const member = db.currentMember();
  const lines = cartLines();
  if (!member || !lines.length) return go("#/cart");
  const value = name => form.elements[name].value.trim();
  if (!value("receiver")) return showError(form, "받는 분 이름을 적어 주세요.", "receiver");
  if (value("phone").replace(/\D/g, "").length < 9) return showError(form, "연락처를 숫자 9자리 이상으로 적어 주세요.", "phone");
  if (!value("address")) return showError(form, "받는 곳을 적어 주세요.", "address");

  const now = new Date().toISOString();
  const total = cartTotal(lines);
  const usedPoints = readUsePoints();
  const paid = total - usedPoints;
  const before = gradeOf(member.totalSpend);     // 적립률은 주문하는 순간의 등급으로
  const earnedPoints = earnPoints(paid, before);
  const order = {
    id: newId("F").toUpperCase(), memberId: member.id, date: now,
    items: lines.map(l => ({ id: l.product.id, name: l.product.name, price: l.product.price, qty: l.qty })),
    total, usedPoints, paid, earnedPoints, gradeName: before.name, rate: before.rate,
    receiver: value("receiver"), phone: value("phone"), address: value("address"), card: value("card")
  };
  lines.forEach(l => db.setStock(l.product.id, db.stock(l.product) - l.qty));
  if (usedPoints) member.pointLog.unshift({ date: now, reason: "주문에 사용", amount: -usedPoints });
  if (earnedPoints) member.pointLog.unshift({ date: now, reason: `주문 적립 (${before.rate}%)`, amount: earnedPoints });
  member.points += earnedPoints - usedPoints;
  member.totalSpend += paid;
  db.saveMember(member);
  db.addOrder(order);
  db.saveCart([]);
  const after = gradeOf(member.totalSpend);
  if (after !== before) toast(`${after.name} 등급이 되었어요. 다음 주문부터 ${after.rate}% 적립됩니다.`);
  location.replace("#/complete?id=" + order.id);   // 뒤로 가도 결제 화면이 다시 나오지 않게
}

/* =========================================================
   6. 화면 이동 (주소의 # 뒤를 읽어 화면을 바꿉니다)
   ========================================================= */
function currentRoute() {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  return { route: pages[path] ? path : "home", params: new URLSearchParams(query || "") };
}
function go(hash) { location.replace(hash); }

let firstRender = true;
function render() {
  const { route, params } = currentRoute();
  document.querySelectorAll(".page").forEach(el => { el.hidden = el.id !== "page-" + route; });
  $("#searchInput").value = route === "products" ? params.get("q") || "" : "";
  if (route === "login" && params.get("next") === "checkout") backToCheckout = true;
  else if (route !== "login" && route !== "signup") backToCheckout = false;
  renderHeader();
  renderNav(route, params);
  pages[route](params);
  const title = $("#page-" + route + " h1");
  document.title = (route !== "home" && title ? title.textContent + " | " : "") + "매일 향기와 함께";
  if (!firstRender) {
    window.scrollTo(0, 0);
    $("#main").focus({ preventScroll: true });
  }
  firstRender = false;
}
window.addEventListener("hashchange", render);
$(".skip").addEventListener("click", event => { event.preventDefault(); $("#main").focus(); });

/* =========================================================
   7. 버튼과 입력
   ========================================================= */
document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const detailQty = () => Number($("#page-product output").textContent);

  switch (button.dataset.action) {
    case "quick-add":
      if (addToCart(id, 1)) toast("장바구니에 담았어요.");
      break;
    case "detail-add":
      if (addToCart(id, detailQty())) toast("장바구니에 담았어요.");
      break;
    case "buy-now":
      if (addToCart(id, detailQty())) location.hash = "#/checkout";
      break;
    case "qty": {
      const box = button.closest(".qty");
      const product = findProduct(box.dataset.id);
      const step = Number(button.dataset.step);
      const qty = Math.max(1, Math.min(db.stock(product), Number(box.querySelector("output").textContent) + step));
      const where = box.dataset.where;
      if (where === "cart") { setCartQty(product.id, qty); pages.cart(); }
      else box.outerHTML = qtyHtml(product, qty, where);
      // 화면을 다시 그려도 누르던 버튼에 초점이 남게 합니다.
      const again = $(`#page-${where === "cart" ? "cart" : "product"} .qty[data-id="${product.id}"]`);
      (again.querySelector(`[data-step="${step}"]:not(:disabled)`) || again.querySelector("button:not(:disabled)") || $("#main")).focus();
      break;
    }
    case "cart-remove":
      setCartQty(id, 0);
      pages.cart();
      toast("장바구니에서 뺐어요.");
      $("#main").focus({ preventScroll: true });
      break;
    case "use-all-points":
      $("#usePoints").value = Math.min(db.currentMember().points, cartTotal(cartLines()));
      updatePaySummary();
      break;
    case "logout":
      db.setSession(null);
      toast("로그아웃했어요.");
      if (currentRoute().route === "home") render(); else location.hash = "#/";
      break;
  }
});

document.addEventListener("submit", event => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "searchForm") location.hash = listUrl("", $("#searchInput").value.trim());
  if (form.id === "signupForm") signup(form);
  if (form.id === "loginForm") login(form);
  if (form.id === "checkoutForm") placeOrder(form);
});

document.addEventListener("input", event => { if (event.target.id === "usePoints") updatePaySummary(); });
document.addEventListener("change", event => {
  if (event.target.id === "usePoints") { event.target.value = readUsePoints(); updatePaySummary(); }
});

/* =========================================================
   8. 첫 화면 슬라이드
   ========================================================= */
const slides = [...document.querySelectorAll(".slide")];
let slideNow = 0, slideTimer = null, slidePaused = false;

function showSlide(index) {
  slideNow = (index + slides.length) % slides.length;
  slides.forEach((s, i) => s.classList.toggle("is-active", i === slideNow));
  $("#heroCount").textContent = `${slideNow + 1} / ${slides.length}`;
  clearInterval(slideTimer);
  if (!slidePaused) slideTimer = setInterval(() => showSlide(slideNow + 1), SLIDE_SECONDS * 1000);
}
$("#heroPrev").addEventListener("click", () => showSlide(slideNow - 1));
$("#heroNext").addEventListener("click", () => showSlide(slideNow + 1));
$("#heroPause").addEventListener("click", event => {
  slidePaused = !slidePaused;
  event.target.textContent = slidePaused ? "재생" : "멈춤";
  showSlide(slideNow);
});

showSlide(0);
render();
