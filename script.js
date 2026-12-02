const display = document.getElementById("display");
const expressionView = document.getElementById("expression");
const statusView = document.getElementById("status");
const historyList = document.getElementById("historyList");

let expression = "";
let justCalculated = false;
let history = [];

const pretty = (value) => value.replaceAll("*", "×").replaceAll("/", "÷").replaceAll("-", "−");

function updateDisplay() {
  display.value = expression || "0";
  expressionView.textContent = expression ? pretty(expression) : "";
}

function setStatus(message) {
  statusView.textContent = message;
}

function addValue(value) {
  if (justCalculated && /[0-9.(]/.test(value)) expression = "";
  justCalculated = false;
  if (value === ".") {
    const currentNumber = expression.split(/[+\-*/()]/).pop();
    if (currentNumber.includes(".")) return;
    if (!currentNumber) value = "0.";
  }
  const last = expression.slice(-1);
  if ("+-*/".includes(value) && "+-*/".includes(last)) {
    expression = expression.slice(0, -1);
  }
  expression += value;
  setStatus("Typing");
  updateDisplay();
}

function clearDisplay() {
  expression = "";
  justCalculated = false;
  expressionView.textContent = "";
  setStatus("Ready");
  updateDisplay();
}

function deleteLast() {
  expression = expression.slice(0, -1);
  justCalculated = false;
  setStatus("Editing");
  updateDisplay();
}

// A small arithmetic parser: supports +, -, ×, ÷, decimals, parentheses and unary signs.
function evaluate(input) {
  const tokens = input.replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-")
    .match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/]/g);
  if (!tokens || tokens.join("") !== input.replaceAll(" ", "").replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-")) {
    throw new Error("Invalid expression");
  }
  let position = 0;
  function parseExpression() {
    let value = parseTerm();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const op = tokens[position++];
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function parseTerm() {
    let value = parseUnary();
    while (tokens[position] === "*" || tokens[position] === "/") {
      const op = tokens[position++];
      const right = parseUnary();
      if (op === "/" && right === 0) throw new Error("Cannot divide by zero");
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function parseUnary() {
    if (tokens[position] === "+") { position++; return parseUnary(); }
    if (tokens[position] === "-") { position++; return -parseUnary(); }
    return parsePrimary();
  }
  function parsePrimary() {
    const token = tokens[position++];
    if (token === "(") {
      const value = parseExpression();
      if (tokens[position++] !== ")") throw new Error("Missing bracket");
      return value;
    }
    if (token === undefined || !/^\d+(\.\d*)?$|^\.\d+$/.test(token)) throw new Error("Invalid number");
    return Number(token);
  }
  const result = parseExpression();
  if (position !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid result");
  return result;
}

function formatResult(value) {
  return Number.parseFloat(value.toPrecision(12)).toString();
}

function calculate() {
  if (!expression) return;
  try {
    const original = expression;
    const result = formatResult(evaluate(expression));
    history.unshift({ expression: pretty(original), result });
    history = history.slice(0, 8);
    renderHistory();
    expressionView.textContent = pretty(original) + " =";
    expression = result;
    justCalculated = true;
    display.value = result;
    setStatus("Calculated");
  } catch (error) {
    setStatus(error.message === "Cannot divide by zero" ? "Cannot divide by zero" : "Check expression");
    display.value = "Error";
    justCalculated = false;
  }
}

function applyQuickAction(action) {
  if (!expression) return;
  try {
    const value = evaluate(expression);
    let result;
    if (action === "percent") result = value / 100;
    if (action === "sqrt") {
      if (value < 0) throw new Error("Invalid square root");
      result = Math.sqrt(value);
    }
    if (action === "square") result = value * value;
    if (action === "sign") result = -value;
    expressionView.textContent = `${pretty(expression)} ${({percent:"%",sqrt:"√",square:"²",sign:"±"})[action]}`;
    expression = formatResult(result);
    justCalculated = true;
    updateDisplay();
    setStatus("Smart function");
  } catch (error) {
    setStatus(error.message || "Check expression");
  }
}

function renderHistory() {
  historyList.innerHTML = "";
  if (!history.length) {
    historyList.innerHTML = '<p class="empty-history">Your calculations will appear here.</p>';
    return;
  }
  history.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";
    const left = document.createElement("div");
    const exp = document.createElement("div");
    exp.className = "history-expression";
    exp.textContent = item.expression;
    const result = document.createElement("div");
    result.className = "history-result";
    result.textContent = `= ${item.result}`;
    left.append(exp, result);
    const use = document.createElement("button");
    use.className = "history-use";
    use.textContent = "Use";
    use.addEventListener("click", () => {
      expression = item.result;
      justCalculated = true;
      updateDisplay();
      setStatus("History restored");
    });
    row.append(left, use);
    historyList.append(row);
  });
}

document.getElementById("keypad").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.value !== undefined) addValue(button.dataset.value);
  const action = button.dataset.action;
  if (action === "clear") clearDisplay();
  if (action === "delete") deleteLast();
  if (action === "equals") calculate();
  if (action === "history" && history.length) {
    expression = history[0].result;
    justCalculated = true;
    updateDisplay();
    setStatus("Latest answer restored");
  }
});

document.querySelector(".quick-tools").addEventListener("click", (event) => {
  const action = event.target.dataset.action;
  if (action) applyQuickAction(action);
});

document.getElementById("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("light");
  document.getElementById("themeBtn").textContent =
    document.body.classList.contains("light") ? "☾" : "☼";
});

document.getElementById("clearHistory").addEventListener("click", () => {
  history = [];
  renderHistory();
  setStatus("History cleared");
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  if (!expression || display.value === "Error") return;
  const message = document.getElementById("copiedMsg");
  try {
    await navigator.clipboard.writeText(display.value);
    message.textContent = "Copied!";
  } catch {
    message.textContent = "Copy not available";
  }
  setTimeout(() => { message.textContent = ""; }, 1600);
});

document.addEventListener("keydown", (event) => {
  if (/^[0-9.]$/.test(event.key)) addValue(event.key);
  else if (event.key === "+") addValue("+");
  else if (event.key === "-") addValue("-");
  else if (event.key === "*") addValue("*");
  else if (event.key === "/") { event.preventDefault(); addValue("/"); }
  else if (event.key === "(" || event.key === ")") addValue(event.key);
  else if (event.key === "Enter" || event.key === "=") { event.preventDefault(); calculate(); }
  else if (event.key === "Backspace") deleteLast();
  else if (event.key === "Escape") clearDisplay();
});

updateDisplay();
renderHistory();
