// ============ Estado da Aplicação ============
const APP_KEY = 'calorie-tracker';
let currentDate = new Date();
let dailyGoal = 2000;
let selectedFood = null;

// ============ Utilidades ============
function formatDate(date) {
    return date.toISOString().split('T')[0];
}

function formatDateDisplay(date) {
    const options = { weekday: 'short', day: 'numeric', month: 'short' };
    return date.toLocaleDateString('pt-BR', options);
}

function getStorageKey(date) {
    return `${APP_KEY}-${formatDate(date)}`;
}

function loadDayData(date) {
    const key = getStorageKey(date);
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : { meals: { cafe: [], almoco: [], jantar: [], lanches: [] } };
}

function saveDayData(date, data) {
    const key = getStorageKey(date);
    localStorage.setItem(key, JSON.stringify(data));
}

function loadGoal() {
    const goal = localStorage.getItem(`${APP_KEY}-goal`);
    return goal ? parseInt(goal) : 2000;
}

function saveGoal(goal) {
    localStorage.setItem(`${APP_KEY}-goal`, goal.toString());
}

// ============ Cálculos ============
function calculateDayTotals(data) {
    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;

    for (const meal of Object.values(data.meals)) {
        for (const item of meal) {
            const factor = item.quantity / 100;
            totalCalories += Math.round(item.calories * factor);
            totalProtein += item.protein * factor;
            totalCarbs += item.carbs * factor;
            totalFat += item.fat * factor;
        }
    }

    return {
        calories: totalCalories,
        protein: Math.round(totalProtein),
        carbs: Math.round(totalCarbs),
        fat: Math.round(totalFat),
    };
}

function calculateMealCalories(items) {
    return items.reduce((sum, item) => {
        return sum + Math.round(item.calories * (item.quantity / 100));
    }, 0);
}

// ============ Renderização ============
function updateUI() {
    const data = loadDayData(currentDate);
    const totals = calculateDayTotals(data);

    // Data
    document.getElementById('current-date').textContent = formatDateDisplay(currentDate);

    // Anel de progresso
    const ring = document.getElementById('calorie-ring');
    const circumference = 2 * Math.PI * 54; // r=54
    const progress = Math.min(totals.calories / dailyGoal, 1);
    ring.style.strokeDashoffset = circumference * (1 - progress);

    if (totals.calories > dailyGoal) {
        ring.classList.add('over');
    } else {
        ring.classList.remove('over');
    }

    // Números
    document.getElementById('calories-consumed').textContent = totals.calories;
    document.getElementById('calories-goal').textContent = dailyGoal;
    document.getElementById('total-protein').textContent = `${totals.protein}g`;
    document.getElementById('total-carbs').textContent = `${totals.carbs}g`;
    document.getElementById('total-fat').textContent = `${totals.fat}g`;

    // Refeições
    const mealTypes = ['cafe', 'almoco', 'jantar', 'lanches'];
    for (const mealType of mealTypes) {
        const items = data.meals[mealType];
        const container = document.getElementById(`${mealType}-items`);
        const caloriesEl = document.getElementById(`${mealType}-calories`);

        caloriesEl.textContent = `${calculateMealCalories(items)} kcal`;

        if (items.length === 0) {
            container.innerHTML = '<div class="empty-meal">Nenhum alimento adicionado</div>';
        } else {
            container.innerHTML = items.map((item, index) => `
                <div class="meal-item">
                    <div class="meal-item-info">
                        <div class="meal-item-name">${item.name}</div>
                        <div class="meal-item-detail">${item.quantity}g · P:${Math.round(item.protein * item.quantity / 100)}g · C:${Math.round(item.carbs * item.quantity / 100)}g · G:${Math.round(item.fat * item.quantity / 100)}g</div>
                    </div>
                    <span class="meal-item-calories">${Math.round(item.calories * item.quantity / 100)} kcal</span>
                    <button class="btn-remove" data-meal="${mealType}" data-index="${index}">&times;</button>
                </div>
            `).join('');
        }
    }

    // Meta no settings
    document.getElementById('goal-input').value = dailyGoal;
}

// ============ Busca de Alimentos ============
function searchFoods(query) {
    if (!query || query.length < 2) return [];
    const lower = query.toLowerCase();
    return FOOD_DATABASE.filter(food =>
        food.name.toLowerCase().includes(lower) ||
        food.category.toLowerCase().includes(lower)
    ).slice(0, 10);
}

function renderSearchResults(results) {
    const container = document.getElementById('search-results');
    if (results.length === 0) {
        container.classList.add('hidden');
        return;
    }

    container.innerHTML = results.map((food, i) => `
        <div class="search-item" data-index="${i}">
            <span class="search-item-name">${food.name}</span>
            <span class="search-item-cal">${food.calories} kcal/100g</span>
        </div>
    `).join('');

    container.classList.remove('hidden');

    // Eventos de clique
    container.querySelectorAll('.search-item').forEach((el, i) => {
        el.addEventListener('click', () => openAddModal(results[i]));
    });
}

// ============ Modal ============
function openAddModal(food) {
    selectedFood = food;
    document.getElementById('modal-food-name').textContent = food.name;
    document.getElementById('modal-food-info').textContent =
        `Por 100g: ${food.calories} kcal · P:${food.protein}g · C:${food.carbs}g · G:${food.fat}g`;
    document.getElementById('modal-quantity').value = 100;
    updateModalPreview();
    document.getElementById('add-modal').classList.remove('hidden');
    document.getElementById('food-search').value = '';
    document.getElementById('search-results').classList.add('hidden');

    // Auto-selecionar refeição baseada na hora
    const hour = new Date().getHours();
    let meal = 'lanches';
    if (hour >= 5 && hour < 10) meal = 'cafe';
    else if (hour >= 10 && hour < 15) meal = 'almoco';
    else if (hour >= 17 && hour < 22) meal = 'jantar';
    document.getElementById('modal-meal').value = meal;
}

function updateModalPreview() {
    if (!selectedFood) return;
    const qty = parseInt(document.getElementById('modal-quantity').value) || 0;
    const cal = Math.round(selectedFood.calories * qty / 100);
    document.getElementById('modal-calories-preview').textContent = cal;
}

function addFoodToMeal() {
    if (!selectedFood) return;
    const quantity = parseInt(document.getElementById('modal-quantity').value) || 100;
    const mealType = document.getElementById('modal-meal').value;

    const data = loadDayData(currentDate);
    data.meals[mealType].push({
        name: selectedFood.name,
        calories: selectedFood.calories,
        protein: selectedFood.protein,
        carbs: selectedFood.carbs,
        fat: selectedFood.fat,
        quantity: quantity,
    });

    saveDayData(currentDate, data);
    closeModal();
    updateUI();
}

function closeModal() {
    document.getElementById('add-modal').classList.add('hidden');
    selectedFood = null;
}

function removeFood(mealType, index) {
    const data = loadDayData(currentDate);
    data.meals[mealType].splice(index, 1);
    saveDayData(currentDate, data);
    updateUI();
}

// ============ Navegação de Data ============
function changeDate(delta) {
    currentDate.setDate(currentDate.getDate() + delta);
    updateUI();
}

// ============ Eventos ============
function initEvents() {
    // Navegação de data
    document.getElementById('prev-day').addEventListener('click', () => changeDate(-1));
    document.getElementById('next-day').addEventListener('click', () => changeDate(1));

    // Busca
    const searchInput = document.getElementById('food-search');
    searchInput.addEventListener('input', (e) => {
        const results = searchFoods(e.target.value);
        renderSearchResults(results);
    });

    // Fechar busca ao clicar fora
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            document.getElementById('search-results').classList.add('hidden');
        }
    });

    // Modal
    document.getElementById('modal-quantity').addEventListener('input', updateModalPreview);
    document.getElementById('modal-add').addEventListener('click', addFoodToMeal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('add-modal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('add-modal')) closeModal();
    });

    // Remover itens (delegação de eventos)
    document.querySelector('.meals-section').addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-remove')) {
            const meal = e.target.dataset.meal;
            const index = parseInt(e.target.dataset.index);
            removeFood(meal, index);
        }
    });

    // Configurações
    document.getElementById('toggle-settings').addEventListener('click', () => {
        document.getElementById('settings-panel').classList.toggle('hidden');
    });

    document.getElementById('save-goal').addEventListener('click', () => {
        const newGoal = parseInt(document.getElementById('goal-input').value);
        if (newGoal >= 500 && newGoal <= 10000) {
            dailyGoal = newGoal;
            saveGoal(dailyGoal);
            updateUI();
            document.getElementById('settings-panel').classList.add('hidden');
        }
    });

    document.getElementById('clear-today').addEventListener('click', () => {
        if (confirm('Tem certeza que deseja limpar todos os alimentos do dia?')) {
            const key = getStorageKey(currentDate);
            localStorage.removeItem(key);
            updateUI();
        }
    });

    // Teclado - Enter no modal
    document.getElementById('modal-quantity').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addFoodToMeal();
    });

    // Teclado - Escape fecha modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

// ============ Inicialização ============
function init() {
    dailyGoal = loadGoal();
    initEvents();
    updateUI();
}

document.addEventListener('DOMContentLoaded', init);
