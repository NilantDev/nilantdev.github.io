# Copilot project instructions

## Project overview

- This is a plain static HTML/CSS/JavaScript application for a Russian-language book guessing game.
- There is no build system, package manager, bundler, or test framework in the repository.
- Pages are loaded directly in the browser. Vue 3 is loaded from the unpkg CDN with `vue.global.js`.
- The main entry page is `index.html`. Other pages are `formular.html`, `archive.html`, and `info.html`.

## Repository layout

- `*.html`: page markup and (for supporting pages) page-specific Vue application setup.
- `component/*.js`: global Vue 3 component definitions such as `Header`, `Chart`, and `CopyResult`.
- `js/app.js`: main game Vue application setup.
- `js/custom/*.js`: shared constants, date, local storage, statistics, and update helpers.
- `js/task/*.js`: task/card data and API access.
- `css/*.css`: page and component styling, including legacy CSS nesting and imported fonts.
- `img/`: image assets.

## Architecture and conventions

- Keep the project dependency-free: do not introduce npm, a build step, or a framework unless the task explicitly requires it.
- Preserve the existing global-script architecture. `const` and `function` definitions in scripts are expected to be available across loaded scripts.
- Load a script with `<script src="..."></script>` and preserve script order when one file depends on another.
- Register page components through `createApp({ components: ... }).mount('#app')`.
- Component names are PascalCase globals (`Header`, `Chart`, `CopyResult`) while HTML tags use kebab-case.
- Use Vue 3 Options API patterns already used in the project:
  - `data()`, `computed`, `mounted()`, `methods`, `watch`, and `props`
  - Vue template directives such as `v-if`, `v-for`, `v-show`, `v-model`, and `v-html`
- Use 4-space indentation in HTML and JavaScript.
- Keep user-facing text in Russian and preserve existing terminology, spelling, and punctuation unless the requested change corrects it.
- Reuse existing helper names instead of duplicating date, task, storage, or API logic.

## Data and state

- Browser state is stored in `localStorage` under the `bookle` prefix.
- Use `saveInLocalStorage`, `getValueFromLocalStorage`, `getLocalStorageItem`, and `cleanLocalStorage` from `js/custom/localStorage.js`; do not write ad hoc `localStorage` keys without a clear need.
- A state key may be global or task-specific. Task-specific keys use the task/week number as the suffix.
- Task, list, and statistics data are fetched from `https://1caa2d06632f5615.mokky.dev`.
- The APIs use task IDs/day-of-year values in several places. Preserve existing ID semantics and validate API assumptions before changing an ID or route.
- `task.weekNumber` is added client-side after fetching task data and is used for storage and result metadata.
- Preserve attempt limits and card progression behavior in `index.html`; changes to cards must remain synchronized with `js/task/cardData.js` and the relevant Vue watchers.

## Making changes

- Make surgical changes and preserve existing behavior.
- Update all directly affected HTML pages, components, styles, and data helpers.
- When changing card codes or card order, update `getCardData()`, card-specific templates/watchers, and rules text together.
- When changing achievement or statistics keys, update `const.js`, `index.html`, `formular.html`, `js/custom/stat.js`, and result/chart rendering as applicable.
- The attempts, search, and results panels share the catalogue-drawer styling in `css/card.css`; keep their appearance consistent when changing those styles. Results markup lives in `component/copy-result.js`.
- Do not fix unrelated legacy bugs or perform broad formatting cleanup.
- Do not remove or rename existing public script functions or API payload fields unless the task explicitly requires it.
- Avoid external dependencies and network-only features except for the existing Vue CDN and Mokky API.

## Validation

- Run the site through a local HTTP server; opening some pages or API-dependent features via `file://` may not behave correctly.
- On Windows, a suitable command is:

  ```powershell
  python -m http.server 8000
  ```

- If Python is unavailable and PHP is installed, use `php -S 127.0.0.1:8000` instead.
- Open `http://localhost:8000/index.html` and test:
  - initial card state and card progression,
  - search and incorrect/correct answer behavior,
  - local storage persistence after reload,
  - archive and task links,
  - result copying and displayed statistics,
  - form name editing and achievements,
  - responsive layout at the fixed 480px page width.
- Use the browser developer console to verify there are no script errors or failed network requests.
- Completing a game updates the live statistics API; use representative local UI state when only validating result styling.
- There is no automated test suite or lint command to run in this repository.
