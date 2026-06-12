const state = {
    unit: localStorage.getItem('unit') || 'metric',
    theme: localStorage.getItem('theme') || 'light',
    favorites: JSON.parse(localStorage.getItem('favorites') || '[]'),
    recent: JSON.parse(localStorage.getItem('recent') || '[]'),
    currentData: null,
    isFavorited: false,
};

const $ = (sel) => document.querySelector(sel);

const dom = {
    themeToggle: $('#themeToggle'),
    unitToggle: $('#unitToggle'),
    searchInput: $('#searchInput'),
    searchBtn: $('#searchBtn'),
    geoBtn: $('#geoBtn'),
    suggestions: $('#suggestions'),
    weatherDisplay: $('#weatherDisplay'),
    weatherIcon: $('#weatherIcon'),
    cityName: $('#cityName'),
    dateTime: $('#dateTime'),
    temperature: $('#temperature'),
    weatherDesc: $('#weatherDesc'),
    feelsLike: $('#feelsLike'),
    humidity: $('#humidity'),
    windSpeed: $('#windSpeed'),
    favBtn: $('#favBtn'),
    loading: $('#loading'),
    error: $('#error'),
    errorText: $('#errorText'),
    emptyState: $('#emptyState'),
    recentSection: $('#recentSection'),
    recentList: $('#recentList'),
    favSection: $('#favSection'),
    favList: $('#favList'),
};

function capitalize(str) {
    return str ? str.replace(/\b\w/g, (c) => c.toUpperCase()) : '';
}

function formatTimestamp(ts, timezone) {
    const date = new Date((ts + timezone) * 1000);
    const options = {
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
    };
    return date.toLocaleDateString('en-US', options);
}

function getTempSymbol() {
    return state.unit === 'metric' ? '°C' : '°F';
}

function getWindUnit() {
    return state.unit === 'metric' ? 'm/s' : 'mph';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    state.theme = theme;
}

function toggleTheme() {
    applyTheme(state.theme === 'light' ? 'dark' : 'light');
}

async function toggleUnit() {
    state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
    localStorage.setItem('unit', state.unit);

    dom.unitToggle.textContent = state.unit === 'metric' ? '°C' : '°F';

    if (state.currentData) {
        showLoading();
        try {
            const lat = state.currentData.coord.lat;
            const lon = state.currentData.coord.lon;
            const data = await fetchWeatherByCoords(lat, lon);

            displayWeather(data);
        } catch (err) {
            showError("Failed to convert units. Please try again.");
        }
    }
}

async function fetchWeather(city) {
    const url = `${CONFIG.API_BASE_URL}?q=${encodeURIComponent(city)}&units=${state.unit}&appid=${CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) {
        if (res.status === 404) throw new Error(`City "${city}" not found. Please check the spelling.`);
        if (res.status === 401) throw new Error('Invalid API key. Please check your configuration.');
        throw new Error(`Request failed (${res.status}). Please try again.`);
    }
    return res.json();
}

async function fetchWeatherByCoords(lat, lon) {
    const url = `${CONFIG.API_BASE_URL}?lat=${lat}&lon=${lon}&units=${state.unit}&appid=${CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) {
        if (res.status === 401) throw new Error('Invalid API key. Please check your configuration.');
        throw new Error(`Request failed (${res.status}). Please try again.`);
    }
    return res.json();
}

function setWeatherBackground(weatherId, isDay) {
    const body = document.body;
    body.className = '';

    if (!isDay) {
        body.classList.add('weather-night');
        return;
    }

    if (weatherId >= 200 && weatherId < 300) {
        body.classList.add('weather-thunderstorm');
    } else if (weatherId >= 300 && weatherId < 400) {
        body.classList.add('weather-rain');
    } else if (weatherId >= 500 && weatherId < 600) {
        body.classList.add('weather-rain');
    } else if (weatherId >= 600 && weatherId < 700) {
        body.classList.add('weather-snow');
    } else if (weatherId >= 700 && weatherId < 800) {
        body.classList.add('weather-mist');
    } else if (weatherId === 800) {
        body.classList.add('weather-clear');
    } else if (weatherId > 800 && weatherId < 900) {
        body.classList.add('weather-clouds');
    }
}

function displayWeather(data) {
    const { name, weather, main, wind, timezone, dt, sys } = data;
    const iconCode = weather[0].icon;
    const isDay = iconCode.endsWith('d');
    const tempUnit = getTempSymbol();
    const windUnit = getWindUnit();

    dom.weatherIcon.src = `${CONFIG.API_ICON_URL}${iconCode}@4x.png`;
    dom.weatherIcon.alt = weather[0].description;
    dom.cityName.textContent = `${name}, ${sys.country}`;
    dom.dateTime.textContent = formatTimestamp(dt, timezone);
    dom.temperature.textContent = `${Math.round(main.temp)}${tempUnit}`;
    dom.weatherDesc.textContent = capitalize(weather[0].description);
    dom.feelsLike.textContent = `${Math.round(main.feels_like)}${tempUnit}`;
    dom.humidity.textContent = `${main.humidity}%`;
    dom.windSpeed.textContent = `${Math.round(wind.speed)} ${windUnit}`;

    setWeatherBackground(weather[0].id, isDay);

    state.currentData = data;

    state.isFavorited = state.favorites.some((f) => f.name === name && f.country === sys.country);
    dom.favBtn.innerHTML = `<i class="${state.isFavorited ? 'fa-solid' : 'fa-regular'} fa-star"></i> ${state.isFavorited ? 'Saved' : 'Save to favorites'}`;
    dom.favBtn.classList.toggle('active', state.isFavorited);

    dom.weatherDisplay.classList.remove('hidden');
    dom.emptyState.classList.add('hidden');
    dom.error.classList.add('hidden');
    dom.loading.classList.add('hidden');
}

function showLoading() {
    dom.loading.classList.remove('hidden');
    dom.weatherDisplay.classList.add('hidden');
    dom.error.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
}

function showError(msg) {
    dom.errorText.textContent = msg;
    dom.error.classList.remove('hidden');
    dom.loading.classList.add('hidden');
    dom.weatherDisplay.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
}

function showEmpty() {
    dom.emptyState.classList.remove('hidden');
    dom.weatherDisplay.classList.add('hidden');
    dom.error.classList.add('hidden');
    dom.loading.classList.add('hidden');
}

async function searchCity(city) {
    if (!city.trim()) return;
    showLoading();
    try {
        const data = await fetchWeather(city.trim());
        displayWeather(data);
        addToRecent(city.trim(), data.sys.country);
    } catch (err) {
        showError(err.message);
    }
}

async function searchByCoords(lat, lon) {
    showLoading();
    try {
        const data = await fetchWeatherByCoords(lat, lon);
        displayWeather(data);
        addToRecent(data.name, data.sys.country);
    } catch (err) {
        showError(err.message);
    }
}

function handleSearch() {
    const city = dom.searchInput.value.trim();
    if (city) {
        searchCity(city);
        dom.searchInput.blur();
    }
}

function getUserLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser.');
        return;
    }
    showLoading();
    navigator.geolocation.getCurrentPosition(
        (pos) => searchByCoords(pos.coords.latitude, pos.coords.longitude),
        (err) => {
            switch (err.code) {
                case err.PERMISSION_DENIED:
                    showError('Location access denied. Please enable it in your browser settings.');
                    break;
                case err.POSITION_UNAVAILABLE:
                    showError('Location information is unavailable.');
                    break;
                case err.TIMEOUT:
                    showError('Location request timed out.');
                    break;
                default:
                    showError('An unknown error occurred while fetching location.');
            }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
}

function toggleFavorite() {
    if (!state.currentData) return;
    const { name, sys } = state.currentData;

    const idx = state.favorites.findIndex((f) => f.name === name && f.country === sys.country);
    if (idx > -1) {
        state.favorites.splice(idx, 1);
    } else {
        state.favorites.push({ name: name, country: sys.country });
    }
    localStorage.setItem('favorites', JSON.stringify(state.favorites));
    state.isFavorited = !state.isFavorited;
    dom.favBtn.innerHTML = `<i class="${state.isFavorited ? 'fa-solid' : 'fa-regular'} fa-star"></i> ${state.isFavorited ? 'Saved' : 'Save to favorites'}`;
    dom.favBtn.classList.toggle('active', state.isFavorited);
    renderFavorites();
}

function renderFavorites() {
    dom.favList.innerHTML = '';
    if (state.favorites.length === 0) {
        dom.favSection.classList.add('hidden');
        return;
    }
    dom.favSection.classList.remove('hidden');
    state.favorites.forEach((fav) => {
        const el = document.createElement('div');
        el.className = 'history-item';
        el.innerHTML = `
            <i class="fa-solid fa-star"></i>
            <span>${fav.name}, ${fav.country}</span>
            <button class="remove-btn" data-action="remove-fav" data-name="${fav.name}" data-country="${fav.country}" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button>
        `;
        el.addEventListener('click', (e) => {
            if (e.target.dataset.action === 'remove-fav') return;
            searchCity(fav.name);
        });
        el.querySelector('.remove-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            state.favorites = state.favorites.filter((f) => !(f.name === fav.name && f.country === fav.country));
            localStorage.setItem('favorites', JSON.stringify(state.favorites));
            renderFavorites();
            if (state.currentData && state.currentData.name === fav.name && state.currentData.sys.country === fav.country) {
                state.isFavorited = false;
                dom.favBtn.innerHTML = `<i class="fa-regular fa-star"></i> Save to favorites`;
                dom.favBtn.classList.remove('active');
            }
        });
        dom.favList.appendChild(el);
    });
}

function addToRecent(name, country) {
    state.recent = state.recent.filter((r) => !(r.name === name && r.country === country));
    state.recent.unshift({ name, country });
    if (state.recent.length > 10) state.recent.pop();
    localStorage.setItem('recent', JSON.stringify(state.recent));
    renderRecent();
}

function renderRecent() {
    dom.recentList.innerHTML = '';
    if (state.recent.length === 0) {
        dom.recentSection.classList.add('hidden');
        return;
    }
    dom.recentSection.classList.remove('hidden');
    state.recent.forEach((r) => {
        const el = document.createElement('div');
        el.className = 'history-item';
        el.innerHTML = `
            <i class="fa-solid fa-clock-rotate-left"></i>
            <span>${r.name}, ${r.country}</span>
            <button class="remove-btn" data-action="remove-recent" data-name="${r.name}" data-country="${r.country}" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button>
        `;
        el.addEventListener('click', (e) => {
            if (e.target.dataset.action === 'remove-recent') return;
            searchCity(r.name);
        });
        el.querySelector('.remove-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            state.recent = state.recent.filter((rec) => !(rec.name === r.name && rec.country === r.country));
            localStorage.setItem('recent', JSON.stringify(state.recent));
            renderRecent();
        });
        dom.recentList.appendChild(el);
    });
}

const SUGGEST_CITIES = [
    'London', 'New York', 'Tokyo', 'Paris', 'Dubai', 'Singapore',
    'Sydney', 'Mumbai', 'São Paulo', 'Berlin', 'Toronto', 'Moscow',
    'Seoul', 'Istanbul', 'Bangkok', 'Lagos', 'Cairo', 'Rome',
    'Madrid', 'Amsterdam', 'Barcelona', 'Los Angeles', 'Chicago',
    'San Francisco', 'Miami', 'Denver', 'Austin', 'Seattle', 'Boston',
];

function showSuggestions(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
        dom.suggestions.classList.remove('active');
        return;
    }
    const matches = SUGGEST_CITIES.filter((c) => c.toLowerCase().startsWith(q));
    if (matches.length === 0) {
        dom.suggestions.classList.remove('active');
        return;
    }
    dom.suggestions.innerHTML = matches
        .map((c) => `<div class="suggestion-item">${c}</div>`)
        .join('');
    dom.suggestions.classList.add('active');

    dom.suggestions.querySelectorAll('.suggestion-item').forEach((el) => {
        el.addEventListener('click', () => {
            dom.searchInput.value = el.textContent;
            dom.suggestions.classList.remove('active');
            searchCity(el.textContent);
        });
    });
}

function hideSuggestions() {
    dom.suggestions.classList.remove('active');
}

dom.themeToggle.addEventListener('click', toggleTheme);
dom.unitToggle.addEventListener('click', toggleUnit);
dom.searchBtn.addEventListener('click', handleSearch);
dom.geoBtn.addEventListener('click', getUserLocation);
dom.favBtn.addEventListener('click', toggleFavorite);

dom.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        hideSuggestions();
        handleSearch();
    }
});

dom.searchInput.addEventListener('input', (e) => showSuggestions(e.target.value));

dom.searchInput.addEventListener('blur', () => {
    setTimeout(hideSuggestions, 200);
});

dom.searchInput.addEventListener('focus', (e) => {
    if (e.target.value.trim()) showSuggestions(e.target.value);
});

function init() {
    applyTheme(state.theme);
    dom.unitToggle.textContent = state.unit === 'metric' ? '°C' : '°F';
    renderRecent();
    renderFavorites();
    showEmpty();
}

init();
