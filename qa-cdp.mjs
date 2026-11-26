const target = await fetch(`http://127.0.0.1:9222/json/new?${encodeURIComponent("http://127.0.0.1:4173/")}`, { method: "PUT" }).then((response) => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let messageId = 0;

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  const waiter = pending.get(message.id);
  if (!waiter) return;
  pending.delete(message.id);
  message.error ? waiter.reject(message.error) : waiter.resolve(message.result);
});

function command(method, params = {}) {
  const id = ++messageId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const response = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
  return response.result.value;
}

await command("Runtime.enable");
await new Promise((resolve) => setTimeout(resolve, 1700));

const initial = await evaluate(`({
  cards: document.querySelectorAll('.ingredient-card').length,
  pieces: document.querySelectorAll('.stack-piece').length,
  pattyCount: document.querySelector('[data-key="patty"] [data-count]').textContent,
  logoLoaded: document.querySelector('.brand img').complete,
  allAssetsLoaded: [...document.querySelectorAll('.stack-piece')].every((image) => image.complete)
})`);

const oneCardClick = await evaluate(`(() => {
  document.querySelector('.ingredient-card[data-key="tomato"]').click();
  return {
    count: document.querySelector('[data-key="tomato"] [data-count]').textContent,
    tomatoPieces: document.querySelectorAll('.stack-piece[data-key="tomato"]').length
  };
})()`);

const tallStack = await evaluate(`(() => {
  const card = document.querySelector('.ingredient-card[data-key="patty"]');
  for (let index = 0; index < 25; index += 1) card.click();
  const stage = document.querySelector('#dropZone').getBoundingClientRect();
  const pieces = [...document.querySelectorAll('.stack-piece')];
  const rects = pieces.map((piece) => piece.getBoundingClientRect());
  return {
    pattyCount: document.querySelector('[data-key="patty"] [data-count]').textContent,
    totalCount: document.querySelector('#bagCount').textContent,
    pieceCount: pieces.length,
    burgerWidth: document.querySelector('#burgerVisual').style.getPropertyValue('--burger-width'),
    minTop: Math.round(Math.min(...rects.map((rect) => rect.top)) - stage.top),
    maxBottom: Math.round(Math.max(...rects.map((rect) => rect.bottom)) - stage.top),
    stageHeight: Math.round(stage.height)
  };
})()`);

const checkout = await evaluate(`(() => {
  document.querySelector('#checkoutButton').click();
  return { modalOpen: !document.querySelector('#checkoutModal').hidden };
})()`);

const passed = initial.cards === 8
  && initial.pieces === 9
  && initial.pattyCount === "1"
  && initial.logoLoaded
  && initial.allAssetsLoaded
  && oneCardClick.count === "2"
  && oneCardClick.tomatoPieces === 2
  && tallStack.pattyCount === "26"
  && tallStack.totalCount === "34"
  && tallStack.pieceCount === 35
  && tallStack.burgerWidth === "54%"
  && tallStack.minTop >= -5
  && tallStack.maxBottom <= tallStack.stageHeight + 5
  && checkout.modalOpen;

console.log(JSON.stringify({ passed, initial, oneCardClick, tallStack, checkout }, null, 2));
socket.close();
if (!passed) process.exitCode = 1;
