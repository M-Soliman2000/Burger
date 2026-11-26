const INGREDIENTS = [
  { key: "patty", name: "Fire-grilled beef", short: "Beef patty", category: "protein", price: 4.5, calories: 280, protein: 23, image: "imgs/ingredients/patty.png", note: "charred · juicy" },
  { key: "cheddar", name: "Aged cheddar", short: "Cheddar", category: "protein", price: 1.25, calories: 90, protein: 6, image: "imgs/ingredients/cheddar.png", note: "sharp · melted" },
  { key: "lettuce", name: "Crisp lettuce", short: "Lettuce", category: "fresh", price: 0.75, calories: 8, protein: 1, image: "imgs/ingredients/lettuce.png", note: "cool · crunchy" },
  { key: "tomato", name: "Vine tomato", short: "Tomato", category: "fresh", price: 0.85, calories: 12, protein: 1, image: "imgs/ingredients/tomato.png", note: "ripe · bright" },
  { key: "onion", name: "Red onion", short: "Red onion", category: "fresh", price: 0.65, calories: 10, protein: 0, image: "imgs/ingredients/onion.png", note: "sweet · sharp" },
  { key: "pickles", name: "Griddle pickles", short: "Pickles", category: "fresh", price: 0.65, calories: 6, protein: 0, image: "imgs/ingredients/pickles.png", note: "tangy · snappy" },
  { key: "sauce", name: "House smoke sauce", short: "Smoke sauce", category: "finish", price: 0.85, calories: 85, protein: 0, image: "imgs/ingredients/sauce.png", note: "smoky · creamy" },
  { key: "topBun", name: "Sesame brioche", short: "Top bun", category: "finish", price: 1.1, calories: 145, protein: 4, image: "imgs/ingredients/top-bun.png", note: "buttery · toasted" }
];

const STACK_ORDER = ["sauce", "patty", "cheddar", "pickles", "onion", "tomato", "lettuce", "topBun"];
const BASE = { price: 3.8, calories: 175, protein: 5 };
const state = Object.fromEntries(INGREDIENTS.map((item) => [item.key, 1]));

const rail = document.querySelector("#ingredientRail");
const burgerVisual = document.querySelector("#burgerVisual");
const dropZone = document.querySelector("#dropZone");
const checkoutModal = document.querySelector("#checkoutModal");
const checkoutFormWrap = document.querySelector("#checkoutFormWrap");
const orderSuccess = document.querySelector("#orderSuccess");
const toast = document.querySelector("#toast");
let toastTimer;
let lastFocus;
let resizeTimer;

function money(value) {
  return `$${value.toFixed(2)}`;
}

function totals() {
  return INGREDIENTS.reduce((sum, item) => {
    const quantity = state[item.key];
    sum.price += item.price * quantity;
    sum.calories += item.calories * quantity;
    sum.protein += item.protein * quantity;
    sum.layers += quantity;
    return sum;
  }, { ...BASE, layers: 0 });
}

function burgerName(layerTotal) {
  if (!layerTotal) return "The Blank Canvas";
  if (state.patty >= 3) return "The Beef Beast";
  if (layerTotal >= 20) return "The LilKitchen Giant";
  if (layerTotal >= 12) return "The High Roller";
  if (state.patty >= 2 && state.cheddar >= 2) return "The Double Trouble";
  if (state.pickles >= 3) return "The Pickle Riot";
  if (!state.lettuce && !state.tomato && !state.onion && !state.pickles) return "The Bare Knuckle";
  if (state.sauce >= 3) return "The Saucy One";
  return "The Street Stack";
}

function statusFor(layerTotal) {
  if (!layerTotal) return "A clean start";
  if (layerTotal <= 3) return "Just warming up";
  if (layerTotal <= 7) return "Looking proper";
  if (layerTotal <= 12) return "Chef-level stack";
  if (layerTotal <= 20) return "Absolute monster";
  return "Physics left the chat";
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1900);
}

function renderCards() {
  rail.innerHTML = INGREDIENTS.map((item) => `
    <article class="ingredient-card" data-key="${item.key}" data-category="${item.category}" draggable="true" tabindex="0" role="button" aria-label="Add ${item.name}">
      <span class="ingredient-index">Tap +</span>
      <div class="ingredient-thumb"><img src="${item.image}" alt="" draggable="false"></div>
      <h3>${item.name}</h3>
      <p class="ingredient-meta">${item.note}</p>
      <div class="ingredient-controls">
        <span>+${money(item.price)}</span>
        <div class="stepper" aria-label="Quantity of ${item.name}">
          <button type="button" data-action="remove" aria-label="Remove ${item.name}">−</button>
          <b data-count>${state[item.key]}</b>
          <button type="button" data-action="add" aria-label="Add ${item.name}">+</button>
        </div>
      </div>
    </article>
  `).join("");
}

function renderStack(changedKey, direction) {
  const result = totals();
  const stageHeight = dropZone.clientHeight || 650;
  const totalPieces = result.layers + 1;
  const baseBottom = Math.max(22, stageHeight * 0.045);
  const availableStackHeight = stageHeight * 0.72;
  const layerStep = Math.max(11, Math.min(stageHeight * 0.073, availableStackHeight / Math.max(1, totalPieces - 1)));
  const widthPercent = Math.max(54, Math.min(88, 88 - Math.max(0, result.layers - 8) * 1.15));
  const pieces = [{ key: "bottomBun", image: "imgs/ingredients/bottom-bun.png", instance: 0 }];

  STACK_ORDER.forEach((key) => {
    const item = INGREDIENTS.find((ingredient) => ingredient.key === key);
    for (let index = 0; index < state[key]; index += 1) {
      pieces.push({ key, image: item.image, instance: index });
    }
  });

  burgerVisual.style.setProperty("--burger-width", `${widthPercent}%`);
  burgerVisual.innerHTML = pieces.map((piece, index) => {
    const jitter = ((index % 3) - 1) * 0.55;
    const rotation = ((index % 5) - 2) * 0.45;
    const isLandingPiece = direction === "add" && piece.key === changedKey && piece.instance === state[changedKey] - 1;
    return `<img
      class="stack-piece${isLandingPiece ? " land" : ""}"
      src="${piece.image}"
      alt=""
      data-key="${piece.key}"
      data-instance="${piece.instance}"
      style="bottom:${(baseBottom + index * layerStep).toFixed(1)}px;left:${(50 + jitter).toFixed(2)}%;z-index:${index + 1};--piece-rotate:${rotation.toFixed(2)}deg"
    >`;
  }).join("");

  document.querySelector("#visibleStackCount").textContent = result.layers;
}

function pulseCard(key) {
  const card = document.querySelector(`.ingredient-card[data-key="${key}"]`);
  if (!card) return;
  card.classList.remove("just-added");
  void card.offsetWidth;
  card.classList.add("just-added");
  window.setTimeout(() => card.classList.remove("just-added"), 340);
}

function updateUI(changedKey, direction) {
  const result = totals();
  const name = burgerName(result.layers);

  document.querySelector("#totalPrice").textContent = money(result.price);
  document.querySelector("#checkoutPrice").textContent = money(result.price);
  document.querySelector("#modalPrice").textContent = money(result.price);
  document.querySelector("#submitPrice").textContent = money(result.price);
  document.querySelector("#calories").textContent = result.calories;
  document.querySelector("#protein").textContent = `${result.protein}g`;
  document.querySelector("#prepTime").textContent = `${Math.min(30, 8 + Math.ceil(result.layers / 4))} min`;
  document.querySelector("#layerCount").textContent = `${result.layers} ${result.layers === 1 ? "ingredient" : "ingredients"} stacked`;
  document.querySelector("#buildStatus").textContent = statusFor(result.layers);
  document.querySelector("#meterFill").style.width = `${Math.min(100, (result.layers / 18) * 100)}%`;
  document.querySelector("#orderTitle").textContent = name;
  document.querySelector("#modalBurgerName").textContent = name;
  document.querySelector("#modalLayers").textContent = `${result.layers} custom ${result.layers === 1 ? "ingredient" : "ingredients"}`;
  document.querySelector("#bagCount").textContent = result.layers;

  const canCheckout = result.layers >= 4 && state.patty > 0 && state.topBun > 0;
  const checkoutButton = document.querySelector("#checkoutButton");
  checkoutButton.disabled = !canCheckout;
  checkoutButton.querySelector("span").textContent = canCheckout ? "Finish my burger" : "Add beef + top bun";

  INGREDIENTS.forEach((item) => {
    const quantity = state[item.key];
    const card = document.querySelector(`.ingredient-card[data-key="${item.key}"]`);
    card?.classList.toggle("has-count", quantity > 0);
    if (card) card.querySelector("[data-count]").textContent = quantity;
  });

  const selected = INGREDIENTS.filter((item) => state[item.key] > 0);
  document.querySelector("#orderLayers").innerHTML = selected.length
    ? selected.map((item) => `<span>${item.short}${state[item.key] > 1 ? ` ×${state[item.key]}` : ""}</span>`).join("")
    : '<span class="empty-build">Tap an ingredient card to start stacking.</span>';

  renderStack(changedKey, direction);
  if (changedKey && direction === "add") pulseCard(changedKey);
}

function changeIngredient(key, delta, source = "card") {
  const item = INGREDIENTS.find((entry) => entry.key === key);
  if (!item) return;
  const next = state[key] + delta;
  if (next < 0) return;

  state[key] = next;
  updateUI(key, delta > 0 ? "add" : "remove");
  if (source === "drop") showToast(`${item.name} landed on your burger.`);
}

rail.addEventListener("click", (event) => {
  const card = event.target.closest(".ingredient-card");
  if (!card) return;
  const action = event.target.closest("button[data-action]")?.dataset.action;
  changeIngredient(card.dataset.key, action === "remove" ? -1 : 1);
});

rail.addEventListener("keydown", (event) => {
  if (event.target.closest("button")) return;
  const card = event.target.closest(".ingredient-card");
  if (!card || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  changeIngredient(card.dataset.key, 1);
});

rail.addEventListener("dragstart", (event) => {
  const card = event.target.closest(".ingredient-card");
  if (!card) return;
  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData("text/plain", card.dataset.key);
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("drag-over");
  changeIngredient(event.dataTransfer.getData("text/plain"), 1, "drop");
});

document.querySelectorAll(".category-tabs button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".category-tabs button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelectorAll(".ingredient-card").forEach((card) => {
      card.classList.toggle("filtered-out", button.dataset.filter !== "all" && card.dataset.category !== button.dataset.filter);
    });
  });
});

document.querySelector("#resetButton").addEventListener("click", () => {
  INGREDIENTS.forEach((item) => { state[item.key] = 0; });
  updateUI();
  showToast("Clean board. Tap a card to build again.");
});

document.querySelector("#randomizeButton").addEventListener("click", () => {
  INGREDIENTS.forEach((item) => {
    const minimum = item.key === "patty" || item.key === "topBun" ? 1 : 0;
    state[item.key] = Math.max(minimum, Math.floor(Math.random() * 4));
  });
  updateUI();
  burgerVisual.querySelectorAll(".stack-piece").forEach((piece, index) => {
    window.setTimeout(() => piece.classList.add("land"), index * 28);
  });
  showToast("Chef's chaos loaded. Keep stacking.");
});

let turning = false;
let startX = 0;
let currentTurn = 0;

dropZone.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") return;
  turning = true;
  startX = event.clientX;
  dropZone.setPointerCapture(event.pointerId);
});

dropZone.addEventListener("pointermove", (event) => {
  if (!turning) return;
  const delta = event.clientX - startX;
  const turn = Math.max(-24, Math.min(24, currentTurn + delta * 0.12));
  burgerVisual.style.setProperty("--turn", `${turn}deg`);
});

dropZone.addEventListener("pointerup", (event) => {
  if (!turning) return;
  const delta = event.clientX - startX;
  currentTurn = Math.max(-24, Math.min(24, currentTurn + delta * 0.12));
  turning = false;
});

dropZone.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  currentTurn = Math.max(-24, Math.min(24, currentTurn + (event.key === "ArrowRight" ? 4 : -4)));
  burgerVisual.style.setProperty("--turn", `${currentTurn}deg`);
});

function openCheckout() {
  const result = totals();
  if (result.layers < 4 || !state.patty || !state.topBun) {
    document.querySelector("#ingredientDock").scrollIntoView({ behavior: "smooth", block: "start" });
    showToast("Add at least 4 ingredients, including beef and a top bun.");
    return;
  }
  lastFocus = document.activeElement;
  checkoutFormWrap.hidden = false;
  orderSuccess.hidden = true;
  checkoutModal.hidden = false;
  document.body.classList.add("modal-open");
  window.setTimeout(() => checkoutModal.querySelector("input")?.focus(), 40);
}

function closeCheckout() {
  checkoutModal.hidden = true;
  document.body.classList.remove("modal-open");
  lastFocus?.focus();
}

document.querySelector("#checkoutButton").addEventListener("click", openCheckout);
document.querySelector("#headerCheckout").addEventListener("click", openCheckout);
document.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", closeCheckout));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !checkoutModal.hidden) closeCheckout();
});

document.querySelector("#checkoutForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const order = Math.floor(1000 + Math.random() * 9000);
  document.querySelector("#orderNumber").textContent = `ORDER #${order}`;
  checkoutFormWrap.hidden = true;
  orderSuccess.hidden = false;
  orderSuccess.querySelector("button").focus();
});

const menuButton = document.querySelector("#menuButton");
const mobileNav = document.querySelector("#mobileNav");
menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!open));
  mobileNav.classList.toggle("open", !open);
});

mobileNav.addEventListener("click", (event) => {
  if (!event.target.matches("a")) return;
  menuButton.setAttribute("aria-expanded", "false");
  mobileNav.classList.remove("open");
});

window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => renderStack(), 120);
});

renderCards();
updateUI();
