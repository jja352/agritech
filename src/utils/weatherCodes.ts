export interface WeatherDescription {
  label: string;
  category: "clear" | "cloudy" | "fog" | "rain" | "storm" | "snow";
  agronomyAdvisory: string;
}

export function describeWmoCode(code: number): WeatherDescription {
  if (code === 0) {
    return {
      label: "Clear Sky",
      category: "clear",
      agronomyAdvisory: "High solar radiation; ideal for foliar spraying before 10:00 AM.",
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: "Partly Cloudy",
      category: "cloudy",
      agronomyAdvisory: "Balanced evapotranspiration; nominal field operations window.",
    };
  }
  if (code === 3) {
    return {
      label: "Overcast",
      category: "cloudy",
      agronomyAdvisory: "Reduced evaporative demand; monitor greenhouse humidity.",
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: "Fog / Mist",
      category: "fog",
      agronomyAdvisory: "Extended leaf wetness increases fungal spore germination risk.",
    };
  }
  if (code >= 51 && code <= 67) {
    return {
      label: code <= 55 ? "Light Drizzle" : "Rain Showers",
      category: "rain",
      agronomyAdvisory: "Hold scheduled irrigation and postpone contact fungicide spraying.",
    };
  }
  if (code >= 71 && code <= 77) {
    return {
      label: "Snow / Frost Risk",
      category: "snow",
      agronomyAdvisory: "Protect sensitive seedlings and activate thermal covers.",
    };
  }
  if (code >= 80 && code <= 82) {
    return {
      label: "Heavy Rain Showers",
      category: "rain",
      agronomyAdvisory: "Pause automated drip cycles and verify field drainage.",
    };
  }
  if (code >= 95) {
    return {
      label: "Thunderstorm",
      category: "storm",
      agronomyAdvisory: "Suspend outdoor spraying and secure high-tunnel vents.",
    };
  }
  return {
    label: "Variable Conditions",
    category: "cloudy",
    agronomyAdvisory: "Monitor hourly moisture shifts before scheduling field passes.",
  };
}

export function formatTemp(celsius: number, unit: "C" | "F"): string {
  if (unit === "F") {
    return `${Math.round((celsius * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(celsius)}°C`;
}

export function convertTempNumber(celsius: number, unit: "C" | "F"): number {
  if (unit === "F") {
    return Number(((celsius * 9) / 5 + 32).toFixed(1));
  }
  return Number(celsius.toFixed(1));
}

export function formatArea(hectares: number, unit: "ha" | "ac"): string {
  if (unit === "ac") {
    return `${(hectares * 2.47105).toFixed(1)} ac`;
  }
  return `${hectares.toFixed(1)} ha`;
}

export function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}
