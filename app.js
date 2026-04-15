const STORAGE_KEY = "open-ledger-state";

const initialState = {
  categories: [
    { id: crypto.randomUUID(), name: "Housing", budget: 1450 },
    { id: crypto.randomUUID(), name: "Groceries", budget: 420 },
    { id: crypto.randomUUID(), name: "Transportation", budget: 180 },
    { id: crypto.randomUUID(), name: "Fun", budget: 220 },
    { id: crypto.randomUUID(), name: "Savings", budget: 500 },
  ],
  transactions: [],
};

const today = new Date();
const demoTransactions = [
  {
    id: crypto.randomUUID(),
    title: "Paycheck",
    amount: 3200,
    type: "income",
    date: formatDateForInput(today),
    categoryId: initialState.categories[4].id,
    notes: "Primary income",
  },
  {
    id: crypto.randomUUID(),
    title: "Rent",
    amount: 1450,
    type: "expense",
    date: formatDateForInput(today),
    categoryId: initialState.categories[0].id,
    notes: "Monthly housing",
  },
  {
    id: crypto.randomUUID(),
    title: "Grocery run",
    amount: 86.72,
    type: "expense",
    date: formatDateForInput(today),
    categoryId: initialState.categories[1].id,
    notes: "Weekly restock",
  },
];

initialState.transactions = demoTransactions;

let state = loadState();

const refs = {
  monthLabel: document.querySelector("#monthLabel"),
  heroBudgeted: document.querySelector("#heroBudgeted"),
  heroSpent: document.querySelector("#heroSpent"),
  heroRemaining: document.querySelector("#heroRemaining"),
  summaryGrid: document.querySelector("#summaryGrid"),
  categoryList: document.querySelector("#categoryList"),
  transactionsList: document.querySelector("#transactionsList"),
  transactionForm: document.querySelector("#transactionForm"),
  categoryForm: document.querySelector("#categoryForm"),
  transactionCategory: document.querySelector("#transactionCategory"),
  transactionDate: document.querySelector("#transactionDate"),
  resetDemo: document.querySelector("#resetDemo"),
  exportData: document.querySelector("#exportData"),
  importData: document.querySelector("#importData"),
  summaryCardTemplate: document.querySelector("#summaryCardTemplate"),
};

refs.transactionDate.value = formatDateForInput(today);
refs.monthLabel.textContent = today.toLocaleDateString(undefined, {
  month: "long",
  year: "numeric",
});

refs.transactionForm.addEventListener("submit", handleTransactionSubmit);
refs.categoryForm.addEventListener("submit", handleCategorySubmit);
refs.resetDemo.addEventListener("click", () => {
  state = structuredClone(initialState);
  persistState();
  render();
});
refs.exportData.addEventListener("click", exportData);
refs.importData.addEventListener("change", importData);

render();

function render() {
  renderCategoryOptions();
  renderHero();
  renderSummary();
  renderCategories();
  renderTransactions();
}

function renderHero() {
  const totals = getTotals();
  refs.heroBudgeted.textContent = formatCurrency(totals.totalBudget);
  refs.heroSpent.textContent = formatCurrency(totals.totalSpent);
  refs.heroRemaining.textContent = formatCurrency(
    totals.totalBudget - totals.totalSpent
  );
}

function renderSummary() {
  refs.summaryGrid.innerHTML = "";

  state.categories.forEach((category) => {
    const spent = getSpentByCategory(category.id);
    const remaining = category.budget - spent;
    const ratio = category.budget > 0 ? Math.min(spent / category.budget, 1) : 0;
    const card = refs.summaryCardTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector(".summary-name").textContent = category.name;
    card.querySelector(".summary-value").textContent = `${formatCurrency(
      spent
    )} / ${formatCurrency(category.budget)}`;
    card.querySelector(".summary-caption").textContent =
      remaining >= 0
        ? `${formatCurrency(remaining)} left`
        : `${formatCurrency(Math.abs(remaining))} over`;

    const track = document.createElement("div");
    track.className = "progress-track";
    const bar = document.createElement("div");
    bar.className = "progress-bar";
    bar.style.width = spent > 0 ? `${Math.max(ratio * 100, 6)}%` : "0%";
    if (remaining < 0) {
      bar.style.background = "linear-gradient(90deg, #8f381d, #cc5f36)";
      bar.style.width = "100%";
    }
    track.appendChild(bar);
    card.appendChild(track);
    refs.summaryGrid.appendChild(card);
  });

  if (!state.categories.length) {
    refs.summaryGrid.innerHTML =
      '<div class="empty-state">Create a category to start shaping your budget.</div>';
  }
}

function renderCategories() {
  refs.categoryList.innerHTML = "";

  state.categories.forEach((category) => {
    const row = document.createElement("div");
    row.className = "category-row";

    const meta = document.createElement("div");
    meta.className = "category-meta";
    const spent = getSpentByCategory(category.id);
    const nameInput = document.createElement("input");
    nameInput.className = "category-name-input";
    nameInput.type = "text";
    nameInput.value = category.name;
    nameInput.setAttribute("aria-label", `Name for ${category.name}`);
    nameInput.addEventListener("change", () => {
      updateCategoryName(category.id, nameInput.value);
    });

    const spentLabel = document.createElement("span");
    spentLabel.textContent = `${formatCurrency(spent)} spent this month`;
    meta.append(nameInput, spentLabel);

    const input = document.createElement("input");
    input.className = "budget-input";
    input.type = "number";
    input.min = "0";
    input.step = "0.01";
    input.value = category.budget.toFixed(2);
    input.setAttribute("aria-label", `Budget for ${category.name}`);
    input.addEventListener("change", () => {
      updateCategoryBudget(category.id, Number(input.value));
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "small-button danger";
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => {
      removeCategory(category.id);
    });

    row.append(meta, input, removeButton);
    refs.categoryList.appendChild(row);
  });

  if (!state.categories.length) {
    refs.categoryList.innerHTML =
      '<div class="empty-state">No categories yet. Add one that matches how you actually spend.</div>';
  }
}

function renderTransactions() {
  refs.transactionsList.innerHTML = "";

  const transactions = [...state.transactions].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  transactions.forEach((transaction) => {
    const category = state.categories.find(
      (entry) => entry.id === transaction.categoryId
    );
    const row = document.createElement("div");
    row.className = "transaction-row";
    const amountClass =
      transaction.type === "income" ? "amount-income" : "amount-expense";

    row.innerHTML = `
      <div class="transaction-main">
        <strong>${escapeHtml(transaction.title)}</strong>
        <span>${formatReadableDate(transaction.date)} • ${
          category ? escapeHtml(category.name) : "Uncategorized"
        }</span>
      </div>
      <div class="transaction-side">
        <strong class="${amountClass}">${
      transaction.type === "income" ? "+" : "-"
    }${formatCurrency(transaction.amount)}</strong>
        <span>${escapeHtml(transaction.notes || "No notes")}</span>
      </div>
    `;

    refs.transactionsList.appendChild(row);
  });

  if (!transactions.length) {
    refs.transactionsList.innerHTML =
      '<div class="empty-state">Your recent activity will show up here once you add a transaction.</div>';
  }
}

function renderCategoryOptions() {
  const previousValue = refs.transactionCategory.value;
  refs.transactionCategory.innerHTML = "";

  state.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    refs.transactionCategory.appendChild(option);
  });

  refs.transactionCategory.value =
    state.categories.some((category) => category.id === previousValue)
      ? previousValue
      : state.categories[0]?.id ?? "";
}

function handleTransactionSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);

  if (!state.categories.length) {
    return;
  }

  state.transactions.unshift({
    id: crypto.randomUUID(),
    title: formData.get("title").trim(),
    amount: Number(formData.get("amount")),
    type: formData.get("type"),
    date: formData.get("date"),
    categoryId: formData.get("categoryId"),
    notes: formData.get("notes").trim(),
  });

  persistState();
  event.currentTarget.reset();
  refs.transactionDate.value = formatDateForInput(new Date());
  refs.transactionCategory.value = state.categories[0]?.id ?? "";
  render();
}

function handleCategorySubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);

  state.categories.push({
    id: crypto.randomUUID(),
    name: formData.get("name").trim(),
    budget: Number(formData.get("budget")),
  });

  persistState();
  event.currentTarget.reset();
  render();
}

function updateCategoryBudget(categoryId, nextBudget) {
  state.categories = state.categories.map((category) =>
    category.id === categoryId
      ? { ...category, budget: Number.isFinite(nextBudget) ? nextBudget : 0 }
      : category
  );
  persistState();
  render();
}

function updateCategoryName(categoryId, nextName) {
  state.categories = state.categories.map((category) =>
    category.id === categoryId
      ? { ...category, name: nextName.trim() || category.name }
      : category
  );
  persistState();
  render();
}

function removeCategory(categoryId) {
  state.categories = state.categories.filter((category) => category.id !== categoryId);
  state.transactions = state.transactions.filter(
    (transaction) => transaction.categoryId !== categoryId
  );
  persistState();
  render();
}

function getTotals() {
  const totalBudget = state.categories.reduce(
    (sum, category) => sum + category.budget,
    0
  );
  const totalSpent = state.transactions
    .filter((transaction) => isInCurrentMonth(transaction.date))
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return { totalBudget, totalSpent };
}

function getSpentByCategory(categoryId) {
  return state.transactions
    .filter((transaction) => transaction.type === "expense")
    .filter(
      (transaction) =>
        transaction.categoryId === categoryId && isInCurrentMonth(transaction.date)
    )
    .reduce((sum, transaction) => sum + transaction.amount, 0);
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return structuredClone(initialState);
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : structuredClone(initialState.categories),
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : structuredClone(initialState.transactions),
    };
  } catch {
    return structuredClone(initialState);
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `open-ledger-${formatDateForInput(new Date())}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

async function importData(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  try {
    const raw = await file.text();
    const parsed = JSON.parse(raw);
    state = {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
    persistState();
    render();
  } catch {
    window.alert("That file could not be imported. Please use a valid JSON export.");
  } finally {
    event.target.value = "";
  }
}

function formatCurrency(amount) {
  return amount.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

function formatDateForInput(date) {
  const localDate = new Date(date);
  localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
  return localDate.toISOString().slice(0, 10);
}

function formatReadableDate(dateString) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isInCurrentMonth(dateString) {
  const current = today;
  const candidate = new Date(`${dateString}T12:00:00`);
  return (
    candidate.getFullYear() === current.getFullYear() &&
    candidate.getMonth() === current.getMonth()
  );
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
