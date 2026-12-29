const productGrid = document.getElementById('productGrid');
const backdrop = document.getElementById('modalBackdrop');
const modalContent = document.getElementById('modalContent');
const cartCount = document.getElementById('cartCount');
let products = [];
let cart = JSON.parse(localStorage.getItem('shopease-cart') || '[]');
let currentUser = null;

const money = amount => `₹${Number(amount).toLocaleString('en-IN')}`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function saveCart(){ localStorage.setItem('shopease-cart', JSON.stringify(cart)); updateCartCount(); }
function updateCartCount(){ cartCount.textContent = cart.reduce((sum,item)=>sum+item.quantity,0); }
function showToast(message){ const toast=document.getElementById('toast'); toast.textContent=message; toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'),2400); }
function openModal(html){ modalContent.innerHTML=html; backdrop.classList.remove('hidden'); }
function closeModal(){ backdrop.classList.add('hidden'); }
document.getElementById('closeModal').addEventListener('click',closeModal);
backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeModal();});

async function api(url, options={}){
  const response=await fetch(url,{headers:{'Content-Type':'application/json',...(options.headers||{})},...options});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error||'Something went wrong.');
  return data;
}
async function loadProducts(){
  try{
    products=await api('/api/products');
    productGrid.innerHTML=products.map(product=>`
      <article class="product-card">
        <img class="product-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.src='https://placehold.co/600x400?text=Product'">
        <div class="product-info"><span class="product-category">${escapeHtml(product.category)}</span><h3>${escapeHtml(product.name)}</h3>
          <div class="product-bottom"><span class="price">${money(product.price)}</span><button class="small-button" data-details="${product.id}">View details</button></div>
        </div>
      </article>`).join('');
  }catch(error){productGrid.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
productGrid.addEventListener('click',event=>{
  const button=event.target.closest('[data-details]'); if(!button)return;
  const product=products.find(item=>item.id===Number(button.dataset.details)); if(product)showProduct(product);
});
function showProduct(product){
  openModal(`<img class="modal-product-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}"><p class="eyebrow">${escapeHtml(product.category)}</p><h2 id="modalTitle">${escapeHtml(product.name)}</h2><h3>${money(product.price)}</h3><p class="muted">${escapeHtml(product.description)}</p><button class="primary-button form-submit" id="detailAdd">Add to cart</button>`);
  document.getElementById('detailAdd').onclick=()=>{addToCart(product.id);closeModal();};
}
function addToCart(id){const existing=cart.find(item=>item.id===id);if(existing)existing.quantity++;else cart.push({id,quantity:1});saveCart();showToast('Added to your cart.');}
document.getElementById('cartBtn').addEventListener('click',showCart);
function showCart(){
  const rows=cart.map(item=>{const product=products.find(p=>p.id===item.id);if(!product)return '';return `<div class="cart-row"><div><strong>${escapeHtml(product.name)}</strong><small>${money(product.price)} each</small></div><div class="quantity-controls"><button data-change="${item.id}" data-delta="-1">−</button><span>${item.quantity}</span><button data-change="${item.id}" data-delta="1">+</button><button data-remove="${item.id}" aria-label="Remove item">×</button></div></div>`;}).join('');
  const total=cart.reduce((sum,item)=>{const p=products.find(x=>x.id===item.id);return sum+(p?p.price*item.quantity:0);},0);
  openModal(`<h2 id="modalTitle">Your shopping cart</h2>${rows||'<p class="muted">Your cart is empty. Add a product to get started.</p>'}<div class="modal-total"><span>Total</span><span>${money(total)}</span></div>${cart.length?'<button class="primary-button form-submit" id="checkoutBtn">Proceed to checkout</button>':''}`);
  modalContent.querySelectorAll('[data-change]').forEach(button=>button.onclick=()=>{const item=cart.find(x=>x.id===Number(button.dataset.change));item.quantity+=Number(button.dataset.delta);if(item.quantity<1)cart=cart.filter(x=>x.id!==item.id);saveCart();showCart();});
  modalContent.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{cart=cart.filter(x=>x.id!==Number(button.dataset.remove));saveCart();showCart();});
  const checkout=document.getElementById('checkoutBtn');if(checkout)checkout.onclick=checkoutOrder;
}
async function checkoutOrder(){
  if(!currentUser){showToast('Please log in before checkout.');showAccount('login');return;}
  try{const result=await api('/api/orders',{method:'POST',body:JSON.stringify({items:cart})});cart=[];saveCart();closeModal();showToast(`Order #${result.orderId} placed successfully!`);}
  catch(error){showToast(error.message);if(error.message.toLowerCase().includes('log in'))showAccount('login');}
}

document.getElementById('accountBtn').addEventListener('click',()=>showAccount(currentUser?'profile':'login'));
function showAccount(mode='login'){
  if(mode==='profile'&&currentUser){openModal(`<h2 id="modalTitle">Hello, ${escapeHtml(currentUser.name)}</h2><p class="muted">${escapeHtml(currentUser.email)}</p><button class="primary-button form-submit" id="logoutBtn">Log out</button>`);document.getElementById('logoutBtn').onclick=async()=>{await api('/api/logout',{method:'POST'});currentUser=null;closeModal();updateAccountButton();showToast('Logged out.');};return;}
  const register=mode==='register';
  openModal(`<h2 id="modalTitle">${register?'Create your account':'Welcome back'}</h2><form id="accountForm">${register?'<label class="form-field">Full name<input name="name" required autocomplete="name"></label>':''}<label class="form-field">Email address<input name="email" type="email" required autocomplete="email"></label><label class="form-field">Password<input name="password" type="password" minlength="6" required autocomplete="${register?'new-password':'current-password'}"></label><button class="primary-button form-submit" type="submit">${register?'Register':'Login'}</button></form><p class="form-switch">${register?'Already have an account?':'New to ShopEase?'} <button class="text-button" id="switchAccount">${register?'Login':'Create account'}</button></p>`);
  document.getElementById('switchAccount').onclick=()=>showAccount(register?'login':'register');
  document.getElementById('accountForm').onsubmit=async event=>{event.preventDefault();const body=Object.fromEntries(new FormData(event.target));try{const result=await api(register?'/api/register':'/api/login',{method:'POST',body:JSON.stringify(body)});currentUser=result.user;updateAccountButton();closeModal();showToast(`Welcome${currentUser.name?' '+currentUser.name:''}!`);}catch(error){showToast(error.message);}};
}
function updateAccountButton(){document.getElementById('accountBtn').textContent=currentUser?'My Account':'Login / Register';}

document.getElementById('ordersBtn').addEventListener('click',async()=>{
  if(!currentUser){showToast('Please log in to view your orders.');showAccount('login');return;}
  try{const orders=await api('/api/orders');openModal(`<h2 id="modalTitle">My orders</h2>${orders.length?orders.map(order=>`<article class="order-card"><strong>Order #${order.id} · ${money(order.total)}</strong><p>Status: ${escapeHtml(order.status)} · ${escapeHtml(order.created_at)}</p><p>${order.items.map(item=>`${escapeHtml(item.name)} × ${item.quantity}`).join(', ')}</p></article>`).join(''):'<p class="muted">You have not placed any orders yet.</p>'}`);}catch(error){showToast(error.message);}
});

async function init(){updateCartCount();await loadProducts();try{const result=await api('/api/me');currentUser=result.user;updateAccountButton();}catch(_error){/* User remains logged out. */}}
init();
