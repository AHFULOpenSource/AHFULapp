import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const foodLogJsx = read('../src/Food/FoodLog.jsx');
const foodLogCss = read('../src/Food/FoodLog.css');
const foodSliceJs = read('../src/Food/PullUserFoodSlice.js');
const chartJsx = read('../src/Food/TodayFoodChart.jsx');
const dashboardItemJsx = read('../src/Food/DashboardFoodTodoItem.jsx');
const favoritesJsx = read('../src/Favorites/FavoritesHub.jsx');
const swaggerPy = read('../../Backend/APIRoutes/SwaggerRoutes.py');

const DECIMALS = ['0.5', '0.25', '0.001', '1.5', '52.36', '95.125', '3', '0.30000000000000004'];
const FIELDS = { calories: 'calories', servings: 'servings', macroCarbs: 'carbs', macroFat: 'fat', macroProtein: 'protein' };

const evaluate = (source, scope) => new Function('scope', `with (scope) { return (${source}); }`)(scope);
const handlerSource = (name) => foodLogJsx.match(new RegExp(`const ${name} = ((?:async )?\\([^)]*\\) => \\{[\\s\\S]*?\\n    \\});`))[1];
const inputTag = (id) => foodLogJsx.match(new RegExp(`<input\\s+id="${id}"[\\s\\S]*?/>`))[0];

// Renders the text between an opening marker and the next closing tag, with its {expressions} evaluated.
function renderText(source, marker, scope) {
  const start = source.indexOf(marker);
  assert.notStrictEqual(start, -1, `${marker} is rendered`);
  const text = source.slice(start + marker.length).split('</')[0];
  return text.replace(/\{([^{}]+)\}/g, (_, expression) => evaluate(expression, scope)).trim();
}

// The page's own handlers over plain state, with the API and the store recorded instead of called.
function createPage() {
  const calls = { create: [], update: [], remove: [], dispatched: [] };
  const page = {
    calls,
    createFood: async (payload) => { calls.create.push(payload); return { data: { food_id: 'new' }, error: null }; },
    updateFoodAPI: async (id, payload) => { calls.update.push(payload); return { data: { _id: id, ...payload }, error: null }; },
    deleteFood: async (id) => { calls.remove.push(id); return { error: null }; },
    fetchFoodById: async (id) => ({ data: { _id: id }, error: null }),
    dispatch: (action) => calls.dispatched.push(action),
    addFood: (food) => food,
    updateFoodCache: (food) => food,
    removeFoodCache: (id) => id,
  };
  for (const [, state, setter, initial] of foodLogJsx.matchAll(/const \[(\w+), (\w+)\] = useState\((.*?)\);/g)) {
    page[state] = evaluate(initial, {});
    page[setter] = (value) => { page[state] = value; };
  }
  for (const name of ['selectUSDAFood', 'addFoodFromPage', 'removeFood', 'startEdit', 'cancelEdit', 'saveEdit']) {
    page[name] = evaluate(handlerSource(name), page);
  }
  page.type = (id, value) => evaluate(inputTag(id).match(/onChange=\{(.*)\}\n/)[1], page)({ target: { value } });
  page.submit = () => page.addFoodFromPage({ preventDefault: () => {} });
  return page;
}

const loggedFood = { id: 'food-1', name: 'Oats', mealType: 'Breakfast', calories: 10, servings: 1, carbs: 1, fat: 1, protein: 1 };

test('Every numeric food input accepts any positive decimal in the browser', () => {
  for (const id of Object.keys(FIELDS)) {
    const input = inputTag(id);
    assert.match(input, /type="number"/);
    assert.match(input, /step="any"/, `${id} refuses some decimals`);
    const min = input.match(/min="([^"]*)"/);
    assert.ok(!min || Number(min[1]) <= 0, `${id} refuses fractions below ${min?.[1]}`);
    assert.doesNotMatch(input, /\bmax=/, `${id} refuses large amounts`);
  }
});

test('Typed decimals reach the API unchanged on add and on edit', async () => {
  for (const [field, key] of Object.entries(FIELDS)) {
    for (const typed of DECIMALS) {
      const added = createPage();
      added.type('foodName', 'Oats');
      added.type('calories', '10');
      added.type(field, typed);
      await added.submit();
      assert.strictEqual(added.errors, '', `adding ${key} ${typed}`);
      assert.strictEqual(added.calls.create[0][key], Number(typed), `adding ${key} ${typed}`);

      const edited = createPage();
      edited.startEdit(loggedFood);
      edited.type(field, typed);
      await edited.submit();
      assert.strictEqual(edited.errors, '', `editing ${key} ${typed}`);
      assert.strictEqual(edited.calls.update[0][key], Number(typed), `editing ${key} ${typed}`);
    }
  }
});

test('Decimals survive an edit prefill and a USDA autofill', async () => {
  const nutrition = { calories: 52.36, carbs: 13.812, fat: 0.17, protein: 0.2604 };
  const { calories, carbs, fat, protein } = nutrition;

  const edited = createPage();
  edited.startEdit({ ...loggedFood, ...nutrition, servings: 0.75 });
  await edited.submit();
  assert.strictEqual(edited.errors, '');
  const updated = edited.calls.update[0];
  assert.deepStrictEqual([updated.calories, updated.servings, updated.carbs, updated.fat, updated.protein], [calories, 0.75, carbs, fat, protein]);

  const picked = createPage();
  picked.selectUSDAFood({ name: 'Apple, raw', fdcId: 1, ...nutrition });
  await picked.submit();
  assert.strictEqual(picked.errors, '');
  const created = picked.calls.create[0];
  assert.deepStrictEqual([created.calories, created.servings, created.carbs, created.fat, created.protein], [calories, 1, carbs, fat, protein]);
});

test('Blank, zero and negative amounts keep their refusals', async () => {
  const refusals = [
    ...['', '  ', '0', '0.0', '-0.5', '-1'].map((value) => ['calories', value, 'Please enter a valid calorie amount']),
    ...['0', '0.0', '-0.5', '-1'].map((value) => ['servings', value, 'Please enter a valid number of servings']),
    ...['-0.5', '-1'].flatMap((value) => [
      ['macroCarbs', value, 'Carbs cannot be negative'],
      ['macroFat', value, 'Fat cannot be negative'],
      ['macroProtein', value, 'Protein cannot be negative'],
    ]),
  ];
  for (const editing of [false, true]) {
    for (const [field, value, message] of refusals) {
      const page = createPage();
      if (editing) page.startEdit(loggedFood);
      page.type('foodName', 'Oats');
      page.type('calories', '10');
      page.type(field, value);
      await page.submit();
      assert.strictEqual(page.errors, message, `${field} "${value}"`);
      assert.deepStrictEqual([page.calls.create, page.calls.update], [[], []]);
    }
  }
});

test('Calorie totals are summed unrounded and shown as whole numbers everywhere', () => {
  const normalize = evaluate(foodSliceJs.match(/food\.map\((\(doc\) => \(\{[\s\S]*?\n  \}\))\)/)[1], {});
  const summarize = (filteredFoods) => evaluate(foodLogJsx.match(/const periodTotalCalories = (.*);/)[1], { filteredFoods });
  const chartEffect = chartJsx.match(/const today = new Date\(\);[\s\S]*?(?=\n  \}, \[cachedFoods\]\);)/)[0];
  const tooltip = evaluate(chartJsx.match(/<Tooltip formatter=\{(.*)\} \/>/)[1], {});

  const cases = [
    [[[95, 2]], 190],
    [[[95, 0.5]], 48],
    [[[0.1, 1], [0.2, 1]], 0],
    [[[1.1, 3]], 3],
    [[[52.36, 1.5]], 79],
    // Rounding each food or each meal first would show a total of 2 here.
    [[[0.5, 1], [0.5, 1]], 1],
    [[[0.5, 1, 'Breakfast'], [0.5, 1]], 1, { Breakfast: 1, Lunch: 1 }],
  ];
  for (const [amounts, total, meals = { Lunch: total }] of cases) {
    const docs = amounts.map(([calories, servings, type = 'Lunch'], i) => ({
      _id: String(i), name: 'Oats', type, time: Date.now() / 1000, calories, servings,
    }));
    const periodTotalCalories = summarize(docs.map(normalize));
    assert.strictEqual(renderText(foodLogJsx, '<span className="food-total-value">', { periodTotalCalories }), `${total}`);

    const chart = {};
    new Function('cachedFoods', 'setData', 'setTotalCalories', chartEffect)(
      docs, (data) => { chart.data = data; }, (totalCalories) => { chart.totalCalories = totalCalories; }
    );
    const chartBody = chartJsx.slice(chartJsx.indexOf('<Pie'));
    assert.strictEqual(renderText(chartBody, '<p className="food-chart-total">', { totalCalories: chart.totalCalories }), `${total} cal total`);
    assert.deepStrictEqual(chart.data.map(({ name }) => name), Object.keys(meals));
    for (const item of chart.data) {
      assert.strictEqual(renderText(chartJsx, '<span className="food-chart-legend-text">', { item: { ...item, percent: 100 } }), `${item.name}: 100% (${meals[item.name]} cal)`);
      assert.strictEqual(tooltip(item.calories), `${meals[item.name]} cal`);
    }

    for (const doc of docs) {
      const { calories, servings } = doc;
      const rowTotal = Math.round(calories * servings);
      const food = normalize(doc);
      assert.strictEqual(renderText(foodLogJsx, '<span className="food-calories-badge">', { food }), `${rowTotal} cal`);
      assert.strictEqual(renderText(foodLogJsx, '<p className="food-meta">', { food }), `${servings} serving${servings > 1 ? 's' : ''} x ${calories} cal/serving`);

      const totalCalories = evaluate(dashboardItemJsx.match(/const totalCalories = (.*);/)[1], { food: doc });
      assert.strictEqual(renderText(dashboardItemJsx, '<div className="ahful-todo-item-sub">\n        <span>', { totalCalories }), `${rowTotal} cal`);

      assert.strictEqual(renderText(favoritesJsx, '<p className="fav-food-meta">', { food: doc }), `${calories} cal/serving × ${servings} servings = ${rowTotal} cal`);
    }
  }
});

test('The API docs describe calories and servings as decimals in every food schema', () => {
  const types = [...swaggerPy.matchAll(/"(calories|servings)":\s*\{ "type": "(\w+)"/g)];
  assert.ok(types.length > 0);
  assert.deepStrictEqual(types.filter(([, , type]) => type !== 'number').map(([declaration]) => declaration), []);
});

const deleteButton = foodLogJsx.match(/<div className="food-item-actions">[\s\S]*?<\/div>/)[0]
  .split('<button').find((button) => button.includes('food-btn-remove'));

test('The food delete button asks first and deletes only when confirmed', async () => {
  const onClick = deleteButton.match(/onClick=\{([\s\S]*?)\}\n\s+(?:[\w-]+=|>)/)[1];
  for (const confirmed of [false, true]) {
    const page = createPage();
    const questions = [];
    page.food = loggedFood;
    page.window = { confirm: (question) => { questions.push(question); return confirmed; } };
    await evaluate(onClick, page)();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(questions, ['Delete "Oats"?']);
    assert.deepStrictEqual(page.calls.remove, confirmed ? ['food-1'] : []);
    assert.deepStrictEqual(page.calls.dispatched, confirmed ? ['food-1'] : []);
  }
});

test('The food delete button is named and styled as a delete button', () => {
  const rule = (selector) => foodLogCss.split(`\n${selector} {`)[1].split('}')[0];
  assert.match(deleteButton, />\s*🗑\s*<\/button>/);
  assert.match(deleteButton, /title="Delete Food"/);
  assert.match(deleteButton, /aria-label="Delete Food"/);
  assert.match(rule('.food-btn-remove'), /border: var\(--border-thin\);/);
  assert.match(rule('.food-btn-remove:hover'), /background: var\(--accent-red\);/);
  assert.match(rule('.food-item-actions'), /align-items: stretch;/);
});
