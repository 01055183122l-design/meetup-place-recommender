const form = document.querySelector("#search-form");
const locationList = document.querySelector("#location-list");
const addLocationButton = document.querySelector("#add-location");
const timeInput = document.querySelector("#meet-time");
const budgetInput = document.querySelector("#budget");
const purposeInput = document.querySelector("#purpose");
const mapPanel = document.querySelector("#map-panel");
const mapContainer = document.querySelector("#map");
const results = document.querySelector("#results");
const statusCard = document.querySelector("#status");
const resultsTitle = document.querySelector("#results-title");
const resultsCount = document.querySelector("#results-count");
const submitButton = form.querySelector('button[type="submit"]');

const PURPOSES = {
  date: { label: "데이트", keys: ["cafe", "restaurant", "bar", "cinema", "arts_centre", "park", "museum", "gallery"] },
  meal: { label: "맛있는 식사", keys: ["restaurant", "fast_food", "food_court", "cafe", "pub", "bar"] },
  work: { label: "공부·작업", keys: ["library", "coworking_space", "cafe"] },
  friends: { label: "친구와 모임", keys: ["restaurant", "cafe", "bar", "pub", "bowling_alley", "karaoke", "arcade"] },
  relax: { label: "산책·휴식", keys: ["park", "garden", "nature_reserve", "beach", "viewpoint"] },
  culture: { label: "문화·관광", keys: ["museum", "gallery", "theatre", "arts_centre", "attraction", "viewpoint"] }
};

const LABELS = {
  restaurant: "음식점", fast_food: "패스트푸드", food_court: "푸드코트", cafe: "카페",
  pub: "펍", bar: "바", library: "도서관", coworking_space: "공유 오피스",
  cinema: "영화관", arts_centre: "문화 공간", park: "공원", garden: "정원",
  nature_reserve: "자연 보호 구역", beach: "해변", viewpoint: "전망 명소",
  museum: "박물관·미술관", gallery: "갤러리", theatre: "공연장",
  attraction: "관광 명소", bowling_alley: "볼링장", karaoke: "노래방", arcade: "오락실"
};

const SEARCH_TERMS = {
  restaurant: "음식점",
  fast_food: "패스트푸드",
  food_court: "푸드코트",
  cafe: "카페",
  pub: "펍",
  bar: "바",
  library: "도서관",
  coworking_space: "공유오피스",
  cinema: "영화관",
  arts_centre: "문화공간",
  park: "공원",
  garden: "정원",
  nature_reserve: "자연공원",
  beach: "해변",
  viewpoint: "전망대",
  museum: "박물관",
  gallery: "갤러리",
  theatre: "공연장",
  attraction: "관광명소",
  bowling_alley: "볼링장",
  karaoke: "노래방",
  arcade: "오락실"
};

const PURPOSE_SEARCHES = {
  date: [
    { type: "restaurant", term: "데이트 맛집", boost: 5 },
    { type: "cafe", term: "분위기 좋은 카페", boost: 4 },
    { type: "bar", term: "와인바", boost: 4 }
  ],
  work: [
    { type: "cafe", term: "스터디카페", boost: 10 },
    { type: "coworking_space", term: "공유오피스", boost: 8 },
    { type: "coworking_space", term: "스터디룸", boost: 6 }
  ]
};

const FREE_TYPES = new Set(["park", "garden", "nature_reserve", "beach", "viewpoint", "library", "attraction"]);
const LOW_TYPES = new Set(["fast_food", "food_court", "cinema", "bowling_alley", "arcade", "karaoke"]);
const PREMIUM_TYPES = new Set(["bar", "pub"]);

function setDefaultTime() {
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  timeInput.value = local.toISOString().slice(0, 16);
}

function showStatus(message, state) {
  statusCard.hidden = false;
  statusCard.className = `status-card${state ? ` ${state}` : ""}`;
  statusCard.replaceChildren();
  const icon = document.createElement("span");
  icon.className = "status-icon";
  icon.textContent = state === "loading" ? "…" : state === "error" ? "!" : "⌖";
  const text = document.createElement("p");
  text.textContent = message;
  statusCard.append(icon, text);
}

function estimateCost(type) {
  if (FREE_TYPES.has(type)) return { amount: 0, label: "무료인 경우가 많아요" };
  if (LOW_TYPES.has(type)) return { amount: 12000, label: "약 1만 원대" };
  if (PREMIUM_TYPES.has(type)) return { amount: 40000, label: "약 2만~5만 원대" };
  if (type === "cafe") return { amount: 10000, label: "약 5천~1만 원대" };
  return { amount: 25000, label: "약 1만~3만 원대" };
}

function distanceMeters(fromLat, fromLon, toLat, toLon) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latDiff = radians(toLat - fromLat);
  const lonDiff = radians(toLon - fromLon);
  const a = Math.sin(latDiff / 2) ** 2 +
    Math.cos(radians(fromLat)) * Math.cos(radians(toLat)) * Math.sin(lonDiff / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function addressOf(place) {
  return place.road_address_name || place.address_name || "주소 정보가 등록되지 않았어요";
}

function scorePlace(place, purpose, budget, hour) {
  const purposeRank = purpose.keys.indexOf(place.type);
  let score = 62 - purposeRank * 7;
  score += place.purposeBoost || 0;
  if (place.cost.amount <= budget) score += 12;
  else score -= Math.min(12, Math.ceil((place.cost.amount - budget) / 5000));
  if (place.distance < 500) score += 15;
  else if (place.distance < 1200) score += 10;
  else if (place.distance < 2200) score += 5;
  else score -= Math.min(15, Math.ceil((place.distance - 2200) / 500));

  const nightFriendly = ["bar", "pub", "restaurant", "cinema", "karaoke", "cafe"];
  const daytimeFriendly = ["park", "garden", "library", "museum", "gallery", "viewpoint"];
  if (hour >= 19 && nightFriendly.includes(place.type)) score += 5;
  if (hour >= 19 && daytimeFriendly.includes(place.type)) score -= 5;
  if (hour < 11 && ["cafe", "library", "park", "restaurant"].includes(place.type)) score += 3;
  return Math.max(10, Math.min(99, score));
}

function diversifyPlaces(places, limit, perTypeLimit) {
  const selected = [];
  const deferred = [];
  const counts = new Map();

  places.forEach((place) => {
    const count = counts.get(place.type) || 0;
    if (count < perTypeLimit) {
      selected.push(place);
      counts.set(place.type, count + 1);
    } else {
      deferred.push(place);
    }
  });
  return [...selected, ...deferred].slice(0, limit);
}

function formatDistance(distance) {
  return distance < 1000
    ? `${Math.round(distance / 10) * 10}m`
    : `${(distance / 1000).toFixed(1)}km`;
}

function midpointOf(locations) {
  return {
    lat: locations.reduce((total, location) => total + location.lat, 0) / locations.length,
    lon: locations.reduce((total, location) => total + location.lon, 0) / locations.length
  };
}

function purposeFromSelection(key) {
  const purpose = PURPOSES[key];
  if (!purpose) throw new Error("목적을 선택해 주세요.");
  return { ...purpose, key };
}

function renderPlaces(places, locations, purpose, budget, hour) {
  results.replaceChildren();
  resultsCount.textContent = `${places.length}곳`;
  mapPanel.hidden = true;
  resultsTitle.textContent = locations.length === 1
    ? `${locations[0].label} 근처 · ${purpose.label}`
    : `${locations.length}곳의 중간 지점 · ${purpose.label}`;
  if (!places.length) {
    showStatus("주변에서 장소를 찾지 못했어요. 위치를 조금 더 넓은 지역명으로 입력해 보세요.", "");
    return;
  }
  statusCard.hidden = true;
  renderKakaoMap(midpointOf(locations), places);

  places.forEach((place) => {
    const card = document.createElement("article");
    card.className = "place-card";
    const top = document.createElement("div");
    top.className = "card-top";
    const name = document.createElement("h3");
    name.className = "place-name";
    name.textContent = place.name;
    const match = document.createElement("span");
    match.className = "match-score";
    const attendeeDistances = locations.map((location) =>
      distanceMeters(location.lat, location.lon, place.lat, place.lon)
    );
    const averageDistance = attendeeDistances.reduce((total, distance) => total + distance, 0) / attendeeDistances.length;
    match.textContent = `추천 ${scorePlace({ ...place, distance: averageDistance }, purpose, budget, hour)}점`;
    top.append(name, match);

    const type = document.createElement("p");
    type.className = "place-type";
    type.textContent = LABELS[place.type] || "장소";
    const details = document.createElement("div");
    details.className = "place-details";
    [
      ...attendeeDistances.map((distance, index) => `${locations[index].label}에서 ${formatDistance(distance)}`),
      place.cost.label,
      place.phone ? `전화 ${place.phone}` : "운영시간 확인 필요"
    ].forEach((value) => {
      const chip = document.createElement("span");
      chip.className = "detail-chip";
      chip.textContent = value;
      details.append(chip);
    });

    const link = document.createElement("a");
    link.className = "place-link";
    link.href = `https://map.kakao.com/link/map/${encodeURIComponent(place.name)},${place.lat},${place.lon}`;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = `${addressOf(place)} · 카카오맵에서 보기 ↗`;
    card.append(top, type, details, link);
    results.append(card);
  });
}

function renderFallbackSuggestions(center, locations, purpose, budget, hour, error) {
  const types = [...new Set(purpose.keys)].slice(0, 5);
  const suggestions = types
    .map((type) => ({
      type,
      name: `${LABELS[type]}에서 만나기`,
      cost: estimateCost(type),
      distance: Number.POSITIVE_INFINITY,
      score: scorePlace({ type, cost: estimateCost(type), distance: Number.POSITIVE_INFINITY }, purpose, budget, hour)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  results.replaceChildren();
  resultsTitle.textContent = locations.length === 1
    ? `${locations[0].label} 근처 추천 장소 유형`
    : `${locations.length}곳의 중간 지점 추천 장소 유형`;
  resultsCount.textContent = `${suggestions.length}개 추천`;
  showStatus(`${error} 대신 조건에 맞는 장소 유형을 추천해요. 지도에서 실제 장소와 운영 여부를 확인해 주세요.`, "error");
  suggestions.forEach((suggestion) => {
    const card = document.createElement("article");
    card.className = "place-card";
    const top = document.createElement("div");
    top.className = "card-top";
    const name = document.createElement("h3");
    name.className = "place-name";
    name.textContent = suggestion.name;
    const match = document.createElement("span");
    match.className = "match-score";
    match.textContent = `추천 ${suggestion.score}점`;
    top.append(name, match);

    const type = document.createElement("p");
    type.className = "place-type";
    type.textContent = `${purpose.label} · 추천 장소 유형`;
    const details = document.createElement("div");
    details.className = "place-details";
    [suggestion.cost.label, "가까운 장소를 지도에서 검색"].forEach((value) => {
      const chip = document.createElement("span");
      chip.className = "detail-chip";
      chip.textContent = value;
      details.append(chip);
    });

    const link = document.createElement("a");
    link.className = "place-link";
    const searchQuery = `${locations.map((location) => location.label).join(" ")} ${purpose.label} ${LABELS[suggestion.type]}`;
    link.href = `https://map.kakao.com/link/search/${encodeURIComponent(searchQuery)}`;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "지도에서 주변 장소 찾기 ↗";
    card.append(top, type, details, link);
    results.append(card);
  });
}

async function findLocation(query) {
  const services = window.kakao && window.kakao.maps && window.kakao.maps.services;
  if (!services) throw new Error("카카오 지도 API를 불러오지 못했어요. 앱 키와 허용 도메인을 확인해 주세요.");

  const places = new services.Places();
  const matches = await searchKakaoPlaces(places, query);
  if (matches.length) {
    return {
      lat: Number(matches[0].y),
      lon: Number(matches[0].x),
      name: matches[0].place_name || query
    };
  }

  const geocoder = new services.Geocoder();
  const addresses = await new Promise((resolve, reject) => {
    geocoder.addressSearch(query, (results, status) => {
      if (status === services.Status.OK) resolve(results);
      else if (status === services.Status.ZERO_RESULT) resolve([]);
      else reject(new Error("입력한 위치를 검색하지 못했어요. 다시 확인해 주세요."));
    });
  });
  if (!addresses.length) throw new Error("입력한 위치를 찾지 못했어요. 역 이름이나 동네 이름으로 검색해 주세요.");
  return {
    lat: Number(addresses[0].y),
    lon: Number(addresses[0].x),
    name: addresses[0].address_name || query
  };
}

function updateLocationControls() {
  const rows = [...locationList.querySelectorAll(".location-row")];
  const examples = ["성수역", "강남역", "홍대입구역", "잠실역", "서울역"];
  rows.forEach((row, index) => {
    const input = row.querySelector("input");
    const removeButton = row.querySelector(".remove-location-button");
    input.placeholder = `${index + 1}번 위치 (예: ${examples[index]})`;
    removeButton.disabled = rows.length <= 1;
    removeButton.setAttribute("aria-label", `${index + 1}번 위치 삭제`);
  });
  addLocationButton.disabled = rows.length >= 5;
  addLocationButton.textContent = rows.length >= 5 ? "최대 5곳까지 입력할 수 있어요" : "＋ 위치 추가";
}

addLocationButton.addEventListener("click", () => {
  if (locationList.querySelectorAll(".location-row").length >= 5) return;
  const row = document.createElement("div");
  row.className = "location-row";
  const input = document.createElement("input");
  input.name = "location";
  input.type = "text";
  input.autocomplete = "street-address";
  input.required = true;
  const removeButton = document.createElement("button");
  removeButton.className = "remove-location-button";
  removeButton.type = "button";
  removeButton.textContent = "×";
  removeButton.title = "위치 삭제";
  removeButton.addEventListener("click", () => {
    row.remove();
    updateLocationControls();
  });
  row.append(input, removeButton);
  locationList.append(row);
  updateLocationControls();
  input.focus();
});

locationList.querySelectorAll(".remove-location-button").forEach((button) => {
  button.addEventListener("click", () => {
    button.closest(".location-row").remove();
    updateLocationControls();
  });
});

async function findNearbyPlaces(lat, lon, purpose) {
  const services = window.kakao && window.kakao.maps && window.kakao.maps.services;
  if (!services) throw new Error("카카오 지도 API를 불러오지 못했어요. 앱 키와 허용 도메인을 확인해 주세요.");
  const places = new services.Places();
  const location = new window.kakao.maps.LatLng(lat, lon);
  const searchPlan = [
    ...(PURPOSE_SEARCHES[purpose.key] || []),
    ...purpose.keys.map((type) => ({ type, term: SEARCH_TERMS[type] || LABELS[type], boost: 0 }))
  ];
  const placesById = new Map();

  const resultsByQuery = await Promise.all(searchPlan.map(({ term }) =>
    searchKakaoPlaces(places, term, {
      location,
      radius: 3000,
      sort: services.SortBy.DISTANCE,
      size: 15
    })
  ));

  resultsByQuery.forEach((matches, index) => {
    const { type: requestedType, boost: purposeBoost } = searchPlan[index];
    matches.forEach((match) => {
      const placeLat = Number(match.y);
      const placeLon = Number(match.x);
      const categoryName = match.category_name || "";
      const placeType = match.category_group_code === "CE7"
        ? "cafe"
        : match.category_group_code === "FD6" && categoryName.includes("패스트푸드")
          ? "fast_food"
          : match.category_group_code === "FD6"
            ? "restaurant"
            : requestedType;
      const id = match.id || `${match.place_name}:${placeLat},${placeLon}`;
      const existing = placesById.get(id);
      if (existing) {
        existing.purposeBoost = Math.max(existing.purposeBoost, purposeBoost);
        return;
      }
      placesById.set(id, {
        id: match.id,
        name: match.place_name,
        type: placeType,
        road_address_name: match.road_address_name,
        address_name: match.address_name,
        phone: match.phone,
        lat: placeLat,
        lon: placeLon,
        distance: distanceMeters(lat, lon, placeLat, placeLon),
        cost: estimateCost(placeType),
        purposeBoost
      });
    });
  });
  return [...placesById.values()].filter((place) => purpose.keys.includes(place.type));
}

function searchKakaoPlaces(places, keyword, options) {
  const services = window.kakao.maps.services;
  return new Promise((resolve, reject) => {
    places.keywordSearch(keyword, (results, status) => {
      if (status === services.Status.OK) resolve(results);
      else if (status === services.Status.ZERO_RESULT) resolve([]);
      else reject(new Error("카카오맵 장소 검색에 실패했어요. 잠시 후 다시 시도해 주세요."));
    }, options);
  });
}

function renderKakaoMap(center, places) {
  const maps = window.kakao && window.kakao.maps;
  if (!maps) throw new Error("카카오 지도를 불러오지 못했어요. 허용 도메인을 확인해 주세요.");

  mapPanel.hidden = false;
  mapContainer.replaceChildren();
  const map = new maps.Map(mapContainer, {
    center: new maps.LatLng(center.lat, center.lon),
    level: 5
  });
  const infoWindow = new maps.InfoWindow({ zIndex: 1 });
  const addMarker = (lat, lon, title) => {
    const marker = new maps.Marker({
      map,
      position: new maps.LatLng(lat, lon),
      title
    });
    if (!title) return;
    maps.event.addListener(marker, "click", () => {
      const content = document.createElement("div");
      content.className = "map-info-window";
      content.textContent = title;
      infoWindow.setContent(content);
      infoWindow.open(map, marker);
    });
  };

  addMarker(center.lat, center.lon, "만남 위치");
  places.forEach((place) => addMarker(place.lat, place.lon, place.name));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const locationInputs = [...locationList.querySelectorAll("input")];
  submitButton.disabled = true;
  submitButton.querySelector("span").textContent = "주변 장소 찾는 중";
  results.replaceChildren();
  resultsCount.textContent = "";
  showStatus("입력한 위치 주변을 살펴보고 있어요.", "loading");

  try {
    const locations = [];
    for (let index = 0; index < locationInputs.length; index += 1) {
      showStatus(`입력한 위치를 검색하고 있어요 (${index + 1}/${locationInputs.length}).`, "loading");
      const location = await findLocation(locationInputs[index].value.trim());
      locations.push({ ...location, label: locationInputs[index].value.trim() });
      if (index < locationInputs.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    }
    const center = midpointOf(locations);
    const purpose = purposeFromSelection(purposeInput.value);
    const budget = Number(budgetInput.value);
    const time = timeInput.value;
    const hour = new Date(time).getHours();
    showStatus("모두의 중간 지점 주변에서 장소를 찾고 있어요.", "loading");
    let places;
    try {
      places = await findNearbyPlaces(center.lat, center.lon, purpose);
    } catch (error) {
      renderFallbackSuggestions(
        center,
        locations,
        purpose,
        budget,
        hour,
        error.message || "실시간 주변 장소 정보를 불러오지 못했어요."
      );
      return;
    }
    const ranked = places
      .map((place) => {
        const averageDistance = locations.reduce(
          (total, location) => total + distanceMeters(location.lat, location.lon, place.lat, place.lon),
          0
        ) / locations.length;
        return { ...place, score: scorePlace({ ...place, distance: averageDistance }, purpose, budget, hour), averageDistance };
      })
      .sort((a, b) => b.score - a.score || a.averageDistance - b.averageDistance);
    renderPlaces(diversifyPlaces(ranked, 10, 4), locations, purpose, budget, hour);
  } catch (error) {
    showStatus(error.message || "장소 검색 중 문제가 생겼어요. 다시 시도해 주세요.", "error");
    resultsCount.textContent = "";
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span").textContent = "장소 추천받기";
  }
});

updateLocationControls();
setDefaultTime();
