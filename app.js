/////////////////////////////////////////////////////////
// MAP INITIALIZATION
/////////////////////////////////////////////////////////

const map = L.map("map").setView(
  [40.75, -73.98],
  11
);

/////////////////////////////////////////////////////////
// BASEMAPS
/////////////////////////////////////////////////////////

const osm = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19
  }
);

const cartoLight = L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  {
    attribution: "&copy; OpenStreetMap contributors & CARTO",
    maxZoom: 20
  }
);

const cartoDark = L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  {
    attribution: "&copy; OpenStreetMap contributors & CARTO",
    maxZoom: 20
  }
);

osm.addTo(map);

const baseMaps = {
  "OpenStreetMap": osm,
  "Carto Light": cartoLight,
  "Carto Dark": cartoDark
};

/////////////////////////////////////////////////////////
// COUNTY SERVICE REGISTRY
/////////////////////////////////////////////////////////

const COUNTY_SERVICES = {

  NYC: {
    name: "NYC MapPLUTO",
    type: "feature",
    url:
      "https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0",
    color: "#3b82f6"
  },

  Rockland: {
    name: "Rockland County - Orangetown",
    type: "feature",
    url:
      "https://services7.arcgis.com/NbZxijYF6JgLi4dp/ArcGIS/rest/services/Orangetown_Parcels_WFL1/FeatureServer/1",
    color: "#ef4444"
  },

  Orange: {
    name: "Orange County",
    type: "dynamic",
    url:
      "https://gis.orangecountygov.com/arcgis/rest/services/Dynamic/ParcelViewer/MapServer",
    layers: [7],
    color: "#f97316"
  },

  Dutchess: {
    name: "Dutchess County",
    type: "feature",
    url: null,
    color: "#64748b"
  },

  Putnam: {
    name: "Putnam County",
    type: "feature",
    url:
      "https://services2.arcgis.com/dU6jdOIkCUj2UDe9/arcgis/rest/services/Putnam_parcels_2024/FeatureServer/0",
    color: "#22c55e"
  },

  Ulster: {
    name: "Ulster County",
    type: "feature",
    url:
      "https://gis.ulstercountyny.gov/server/rest/services/Parcel_Viewer/Tax_Parcel_Data/MapServer/0",
    color: "#eab308"
  },

  Sullivan: {
    name: "Sullivan County",
    type: "feature",
    url:
      "https://gis.sullivanny.us/arcgis/rest/services/Parcels/FeatureServer/1",
    color: "#a855f7"
  }

};

/////////////////////////////////////////////////////////
// STATUS HELPER
/////////////////////////////////////////////////////////

function setStatus(message) {

  const element = document.getElementById("statusBar");

  if (element) {
    element.textContent = message;
  }

  console.log(message);
}

/////////////////////////////////////////////////////////
// COUNTY LAYER FACTORY
/////////////////////////////////////////////////////////

function createLayer(config) {

  if (!config.url) {

    console.warn(
      config.name + ": No endpoint configured"
    );

    return null;
  }

  let layer;

  if (config.type === "dynamic") {

    layer = L.esri.dynamicMapLayer({
      url: config.url,
      layers: config.layers || []
    });

  } else {

    layer = L.esri.featureLayer({

      url: config.url,

      style: function () {

        return {
          color: config.color,
          weight: 1.2,
          opacity: 0.85,
          fillOpacity: 0.05
        };

      }

    });

  }

  layer.on("requesterror", function (event) {

    console.error(
      config.name + ": Request failed",
      event
    );

    setStatus(
      config.name + ": Service request failed"
    );

  });

  layer.on("load", function () {

    console.log(
      config.name + ": Layer loaded"
    );

  });

  return layer;
}

/////////////////////////////////////////////////////////
// CREATE COUNTY LAYERS
/////////////////////////////////////////////////////////

const countyLayers = {};

Object.keys(COUNTY_SERVICES).forEach(function (key) {

  countyLayers[key] = createLayer(
    COUNTY_SERVICES[key]
  );

});

/////////////////////////////////////////////////////////
// NYC DEFAULT LAYER
/////////////////////////////////////////////////////////

const nycParcels = countyLayers.NYC;

if (nycParcels) {
  nycParcels.addTo(map);
}

/////////////////////////////////////////////////////////
// OVERLAY CONTROL
/////////////////////////////////////////////////////////

const overlays = {};

Object.keys(COUNTY_SERVICES).forEach(function (key) {

  const layer = countyLayers[key];

  if (layer) {

    overlays[
      COUNTY_SERVICES[key].name
    ] = layer;

  }

});

L.control.layers(
  baseMaps,
  overlays,
  {
    collapsed: true
  }
).addTo(map);

/////////////////////////////////////////////////////////
// PARCEL INFORMATION
/////////////////////////////////////////////////////////

function escapeHTML(value) {

  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function displayParcel(properties, countyKey) {

  const config = COUNTY_SERVICES[countyKey];

  const p = properties || {};

  const address =
    p.Address ||
    p.ADDRESS ||
    p.PROP_ADDR ||
    "Not available";

  const owner =
    p.OwnerName ||
    p.OWNERNAME ||
    p.OWNER ||
    "Not available";

  const parcelID =
    p.BBL ||
    p.PARCEL_ID ||
    p.PRINT_KEY ||
    p.SBL ||
    "Not available";

  const content = document.getElementById(
    "parcelContent"
  );

  if (!content) {
    console.warn("parcelContent element missing");
    return;
  }

  content.innerHTML = `

    <h3>Parcel Information</h3>

    <div class="property-stat">
      <div class="property-label">Address</div>
      <div class="property-value">
        ${escapeHTML(address)}
      </div>
    </div>

    <div class="property-stat">
      <div class="property-label">Owner</div>
      <div class="property-value">
        ${escapeHTML(owner)}
      </div>
    </div>

    <div class="property-stat">
      <div class="property-label">Parcel ID / BBL</div>
      <div class="property-value">
        ${escapeHTML(parcelID)}
      </div>
    </div>

    <hr>

    <h3>Data Provenance</h3>

    <div class="property-stat">
      <div class="property-label">Dataset</div>
      <div class="property-value">
        ${escapeHTML(config.name)}
      </div>
    </div>

    <div class="property-stat">
      <div class="property-label">Source URL</div>
      <div class="property-value">
        <a href="${escapeHTML(config.url)}"
           target="_blank"
           rel="noopener noreferrer">
          View ArcGIS Source
        </a>
      </div>
    </div>

    <div class="property-stat">
      <div class="property-label">Research Status</div>
      <div class="property-value">
        Public GIS source - record not independently verified
      </div>
    </div>

  `;
}

/////////////////////////////////////////////////////////
// PARCEL CLICK HANDLERS
/////////////////////////////////////////////////////////

Object.keys(countyLayers).forEach(function (key) {

  const layer = countyLayers[key];

  if (!layer) {
    return;
  }

  if (COUNTY_SERVICES[key].type !== "feature") {
    return;
  }

  layer.on("click", function (event) {

    if (
      event.layer &&
      event.layer.feature
    ) {

      displayParcel(
        event.layer.feature.properties,
        key
      );

    }

  });

});

/////////////////////////////////////////////////////////
// ADDRESS SEARCH
/////////////////////////////////////////////////////////

let searchMarker = null;

async function searchAddress() {

  const input = document.getElementById(
    "addressInput"
  );

  if (!input) {
    return;
  }

  const q = input.value.trim();

  if (!q) {
    setStatus("Enter an address");
    return;
  }

  setStatus("Searching...");

  const url =
    "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates" +
    "?f=pjson" +
    "&singleLine=" + encodeURIComponent(q) +
    "&maxLocations=1" +
    "&outSR=4326";

  try {

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        "HTTP " + response.status
      );
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error.message);
    }

    if (
      !data.candidates ||
      data.candidates.length === 0
    ) {

      setStatus("Address not found");
      return;

    }

    const result = data.candidates[0];

    const latitude = result.location.y;
    const longitude = result.location.x;

    if (searchMarker) {
      map.removeLayer(searchMarker);
    }

    searchMarker = L.marker([
      latitude,
      longitude
    ]).addTo(map);

    searchMarker
      .bindPopup(escapeHTML(result.address))
      .openPopup();

    map.setView(
      [latitude, longitude],
      17
    );

    setStatus(
      "Found: " + result.address
    );

  } catch (error) {

    console.error(
      "Address search error:",
      error
    );

    setStatus("Address search failed");

  }

}

/////////////////////////////////////////////////////////
// SEARCH EVENTS
/////////////////////////////////////////////////////////

const searchButton = document.getElementById(
  "searchBtn"
);

if (searchButton) {

  searchButton.addEventListener(
    "click",
    searchAddress
  );

}

const addressInput = document.getElementById(
  "addressInput"
);

if (addressInput) {

  addressInput.addEventListener(
    "keydown",
    function (event) {

      if (event.key === "Enter") {
        searchAddress();
      }

    }
  );

}

/////////////////////////////////////////////////////////
// COUNTY CHECKBOX CONTROLS
/////////////////////////////////////////////////////////

function bindToggle(id, layer) {

  const checkbox = document.getElementById(id);

  if (!checkbox) {
    console.warn(id + ": Checkbox missing");
    return;
  }

  if (!layer) {

    checkbox.checked = false;
    checkbox.disabled = true;

    return;
  }

  checkbox.checked = map.hasLayer(layer);

  checkbox.addEventListener(
    "change",
    function () {

      if (checkbox.checked) {

        map.addLayer(layer);

      } else {

        map.removeLayer(layer);

      }

    }
  );

  map.on("overlayadd", function (event) {

    if (event.layer === layer) {
      checkbox.checked = true;
    }

  });

  map.on("overlayremove", function (event) {

    if (event.layer === layer) {
      checkbox.checked = false;
    }

  });

}

bindToggle("nycToggle", countyLayers.NYC);
bindToggle("rocklandToggle", countyLayers.Rockland);
bindToggle("orangeToggle", countyLayers.Orange);
bindToggle("dutchessToggle", countyLayers.Dutchess);
bindToggle("putnamToggle", countyLayers.Putnam);
bindToggle("ulsterToggle", countyLayers.Ulster);
bindToggle("sullivanToggle", countyLayers.Sullivan);

/////////////////////////////////////////////////////////
// SERVICE VALIDATION
/////////////////////////////////////////////////////////

async function validateService(key) {

  const config = COUNTY_SERVICES[key];

  if (!config.url) {

    console.warn(
      config.name + ": Not configured"
    );

    return false;
  }

  try {

    const response = await fetch(
      config.url + "?f=pjson"
    );

    if (!response.ok) {

      throw new Error(
        "HTTP " + response.status
      );

    }

    const data = await response.json();

    if (data.error) {

      throw new Error(
        data.error.message
      );

    }

    if (
      data.type !== "Feature Layer" &&
      data.type !== "Feature Service" &&
      !data.layers &&
      !data.capabilities
    ) {

      console.warn(
        config.name +
        ": Unexpected service metadata",
        data
      );

      return false;

    }

    console.log(
      config.name +
      ": REST metadata available"
    );

    return true;

  } catch (error) {

    console.error(
      config.name +
      ": Validation failed",
      error
    );

    return false;

  }

}

/////////////////////////////////////////////////////////
// VALIDATE SERVICES
/////////////////////////////////////////////////////////

async function validateAllServices() {

  const results = await Promise.allSettled(
    Object.keys(COUNTY_SERVICES).map(
      validateService
    )
  );

  console.log(
    "Service validation results:",
    results
  );

}

validateAllServices();

/////////////////////////////////////////////////////////
// STARTUP
/////////////////////////////////////////////////////////

setStatus("GIS Platform Initialized");

console.log(
  "Property Research GIS Loaded"
);
