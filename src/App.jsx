import React, {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState
} from "react";

import "./App.css";

const WeatherContext = createContext();

const initialState = {
  weather: null,
  loading: false,
  error: "",
  city: "Chennai"
};

function weatherReducer(state, action) {
  switch (action.type) {
    case "LOADING":
      return { ...state, loading: true, error: "" };

    case "SUCCESS":
      return {
        ...state,
        loading: false,
        weather: action.payload,
        error: ""
      };

    case "ERROR":
      return {
        ...state,
        loading: false,
        error: action.payload
      };

    case "SET_CITY":
      return { ...state, city: action.payload };

    default:
      return state;
  }
}

function getWeather(code) {
  if (code === 0) return ["Clear Sky", "☀️"];
  if (code <= 3) return ["Partly Cloudy", "⛅"];
  if (code <= 48) return ["Foggy", "🌫️"];
  if (code <= 67) return ["Rainy", "🌧️"];
  if (code <= 77) return ["Snowy", "❄️"];
  if (code <= 82) return ["Rain Showers", "🌦️"];
  if (code <= 86) return ["Snow Showers", "🌨️"];
  return ["Thunderstorm", "⛈️"];
}

function WeatherProvider({ children }) {
  const [state, dispatch] = useReducer(
    weatherReducer,
    initialState
  );

  useEffect(() => {
    const controller = new AbortController();

    async function fetchWeather() {
      dispatch({ type: "LOADING" });

      try {
        const geoUrl =
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
          encodeURIComponent(state.city) +
          "&count=1&language=en&format=json";

        const geoResponse = await fetch(geoUrl, {
          signal: controller.signal
        });

        if (!geoResponse.ok) {
          throw new Error("Unable to find city.");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
          throw new Error("City not found. Try another city.");
        }

        const place = geoData.results[0];

        const weatherUrl =
          "https://api.open-meteo.com/v1/forecast?" +
          "latitude=" + place.latitude +
          "&longitude=" + place.longitude +
          "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
          "&timezone=auto&forecast_days=7";

        const response = await fetch(weatherUrl, {
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("Unable to fetch weather data.");
        }

        const data = await response.json();

        dispatch({
          type: "SUCCESS",
          payload: {
            ...data,
            place: place
          }
        });

      } catch (error) {
        if (error.name !== "AbortError") {
          dispatch({
            type: "ERROR",
            payload: error.message
          });
        }
      }
    }

    fetchWeather();

    return () => controller.abort();

  }, [state.city]);

  return (
    <WeatherContext.Provider value={{ state, dispatch }}>
      {children}
    </WeatherContext.Provider>
  );
}

function WeatherDashboard() {
  const { state, dispatch } = useContext(WeatherContext);
  const [search, setSearch] = useState("");

  const weather = state.weather;
  const current = weather?.current;
  const daily = weather?.daily;

  function handleSearch(e) {
    e.preventDefault();

    const city = search.trim();

    if (city) {
      dispatch({
        type: "SET_CITY",
        payload: city
      });

      setSearch("");
    }
  }

  return (
    <main className="app">

      <header className="header">
        <h1>☁️ Weatherly</h1>
        <p>Your Daily Weather Companion</p>
      </header>

      <form className="search" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search any city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button type="submit">Search</button>
      </form>

      {state.loading && (
        <div className="message">
          Loading weather...
        </div>
      )}

      {state.error && (
        <div className="error">
          {state.error}
        </div>
      )}

      {weather && !state.loading && !state.error && (
        <>

          <section className="current">
            <div>
              <p className="location">
                📍 {weather.place.name}, {weather.place.country}
              </p>

              <h2>Current Weather</h2>

              <div className="temperature">
                {Math.round(current.temperature_2m)}°C
              </div>

              <h3>
                {getWeather(current.weather_code)[0]}
              </h3>

              <p>
                Feels like {Math.round(current.apparent_temperature)}°C
              </p>
            </div>

            <div className="weather-icon">
              {getWeather(current.weather_code)[1]}
            </div>
          </section>

          <section className="details">

            <div className="detail-card">
              <span>💧</span>
              <h3>Humidity</h3>
              <p>{current.relative_humidity_2m}%</p>
            </div>

            <div className="detail-card">
              <span>💨</span>
              <h3>Wind Speed</h3>
              <p>{current.wind_speed_10m} km/h</p>
            </div>

            <div className="detail-card">
              <span>🌡️</span>
              <h3>Temperature</h3>
              <p>{Math.round(current.temperature_2m)}°C</p>
            </div>

          </section>

          <section className="forecast">
            <h2>7-Day Forecast</h2>

            <div className="forecast-grid">
              {daily.time.map((day, index) => {
                const weatherInfo = getWeather(
                  daily.weather_code[index]
                );

                return (
                  <div className="day-card" key={day}>
                    <h4>
                      {new Date(day + "T12:00:00")
                        .toLocaleDateString("en-US", {
                          weekday: "short"
                        })}
                    </h4>

                    <span className="day-icon">
                      {weatherInfo[1]}
                    </span>

                    <p>{weatherInfo[0]}</p>

                    <strong>
                      {Math.round(daily.temperature_2m_max[index])}°
                      {" / "}
                      {Math.round(daily.temperature_2m_min[index])}°
                    </strong>
                  </div>
                );
              })}
            </div>
          </section>

        </>
      )}

      <footer>
        <p>Weather data powered by Open-Meteo API</p>
      </footer>

    </main>
  );
}

export default function App() {
  return (
    <WeatherProvider>
      <WeatherDashboard />
    </WeatherProvider>
  );
}