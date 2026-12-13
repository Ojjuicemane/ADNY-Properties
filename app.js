/////////////////////////////////////////////////////////
// MAP
/////////////////////////////////////////////////////////

const map = L.map("map").setView(
  [40.75, -73.98],
  11
);

const osm = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    attribution:
      "&copy; OpenStreetMap contributors",
    maxZoom: 22
  }
);

osm.addTo(map);
/////////////////////////////////////////////////////////
// NYC PARCELS
/////////////////////////////////////////////////////////

const nycParcels =
  L.esri.featureLayer({

    url:
      "https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0",

    style: {
      color: "#3b82f6",
      weight: 1,
      opacity: 0.75
    }

  });

nycParcels.addTo(map);

/////////////////////////////////////////////////////////
// COUNTY LAYERS
/////////////////////////////////////////////////////////

const COUNTY_SERVICES = {

/////////////////////////////////////////////////////////
// COUNTY SERVICES
/////////////////////////////////////////////////////////

const COUNTY_SERVICES = {

  Rockland: {
    name: "Rockland County",
    verified: true,
    type: "feature",
    url:
      "https://services7.arcgis.com/NbZxijYF6JgLi4dp/ArcGIS/rest/services/Orangetown_Parcels_WFL1/FeatureServer/1"
  },

  Orange: {
    name: "Orange County",
    verified: true,
    type: "feature",
    url:
      "https://gis.orangecountygov.com/arcgis/rest/services/Dynamic/ParcelViewer/MapServer/7"
  },

  Dutchess: {
    name: "Dutchess County",
    verified: false,
    type: "feature",
    url: null
  },

  Putnam: {
    name: "Putnam County",
    verified: true,
    type: "feature",
    url:
      "https://services2.arcgis.com/dU6jdOIkCUj2UDe9/arcgis/rest/services/Putnam_parcels_2024/FeatureServer/0"
  },

  Ulster: {
    name: "Ulster County",
    verified: true,
    type: "feature",
    url:
      "https://gis.ulstercountyny.gov/server/rest/services/Parcel_Viewer/Tax_Parcel_Data/MapServer/0"
  },

  Sullivan: {
    name: "Sullivan County",
    verified: true,
    type: "feature",
    url:
      "https://gis.sullivanny.us/arcgis/rest/services/Parcels/FeatureServer/1"
  }

};

function createLayer(config) {

  if (!config.url) {

    console.warn(
      `${config.name}: endpoint not configured`
    );

    return L.layerGroup();
  }

  const layer = L.esri.featureLayer({

    url: config.url,

    style: function () {

      return {

        color: "#ff6600",

        weight: 1,

        opacity: 0.8,

        fillOpacity: 0.05

      };

    }

  });

  layer.on("requesterror", function (e) {

    console.error(
      `${config.name} request error`,
      e
    );

  });

  layer.on("load", function () {

    console.log(
      `${config.name} loaded successfully`
    );

  });

  return layer;

}
/////////////////////////////////////////////////////////
// OVERLAYS
/////////////////////////////////////////////////////////

const overlays = {

  "NYC MapPLUTO":
    nycParcels

};

Object.keys(COUNTY_SERVICES)
.forEach(function (key) {

  overlays[
    COUNTY_SERVICES[key].name
  ] =
    countyLayers[key];

});

/////////////////////////////////////////////////////////
// BASE MAPS
/////////////////////////////////////////////////////////

const baseMaps = {

  "OpenStreetMap":
    osm

};
const cartoLight =
  L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    {
      attribution:
        "&copy; OpenStreetMap contributors & CARTO"
    }
  );

const cartoDark =
  L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
      attribution:
        "&copy; OpenStreetMap contributors & CARTO"
    }
  );
/////////////////////////////////////////////////////////
// LAYER CONTROL
/////////////////////////////////////////////////////////

L.control.layers(
  baseMaps,
  overlays,
  {
    collapsed: false
  }
).addTo(map);

/////////////////////////////////////////////////////////
// PARCEL CLICK
/////////////////////////////////////////////////////////

nycParcels.on(
  "click",
  function (e) {

    const p =
      e.layer.feature.properties;

    document.getElementById(
      "parcelContent"
    ).innerHTML = `

      <div class="property-stat">
        <div class="property-label">
          Address
        </div>
        <div class="property-value">
          ${p.Address || ""}
        </div>
      </div>

      <div class="property-stat">
        <div class="property-label">
          Owner
        </div>
        <div class="property-value">
          ${p.OwnerName || "Unknown"}
        </div>
      </div>

      <div class="property-stat">
        <div class="property-label">
          BBL
        </div>
        <div class="property-value">
          ${p.BBL || ""}
        </div>
      </div>

      <hr>

      <h3>Data Provenance</h3>

      <div class="property-stat">
        <div class="property-label">
          Source Agency
        </div>
        <div class="property-value">
          NYC Department of City Planning
        </div>
      </div>

      <div class="property-stat">
        <div class="property-label">
          Dataset
        </div>
        <div class="property-value">
          MapPLUTO
        </div>
      </div>

      <div class="property-stat">
        <div class="property-label">
          Verification
        </div>
        <div class="property-value">
          Verified Public Record
        </div>
      </div>

    `;

  }
);

/////////////////////////////////////////////////////////
// SEARCH
/////////////////////////////////////////////////////////

let searchMarker = null;

async function searchAddress() {

  const q =
    document.getElementById(
      "addressInput"
    ).value;

  if (!q) return;

  document.getElementById(
    "statusBar"
  ).innerHTML =
    "Searching...";

  const url =
`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=pjson&singleLine=${encodeURIComponent(q)}&maxLocations=1`;
  try {

    const r =
      await fetch(url);

    const d =
      await r.json();

    if (
      d.candidates &&
      d.candidates.length
    ) {

      const c =
        d.candidates[0];

      if (
        searchMarker
      ) {

        map.removeLayer(
          searchMarker
        );

      }

      searchMarker =
        L.marker([
          c.location.y,
          c.location.x
        ]).addTo(map);

      map.setView(
        [
          c.location.y,
          c.location.x
        ],
        18
      );

      document.getElementById(
        "statusBar"
      ).innerHTML =
        c.address;

    }

  } catch (err) {

    console.error(err);

    document.getElementById(
      "statusBar"
    ).innerHTML =
      "Search failed";

  }

}

document
  .getElementById(
    "searchBtn"
  )
  .addEventListener(
    "click",
    searchAddress
  );

/////////////////////////////////////////////////////////
// LAYER TOGGLES
/////////////////////////////////////////////////////////

function bindToggle(
  id,
  layer
) {

  const element =
    document.getElementById(
      id
    );

  if (!element) {

    console.warn(
      id +
      " not found"
    );

    return;

  }

  element.addEventListener(
    "change",
    function () {

      if (
        this.checked
      ) {

        map.addLayer(
          layer
        );

      } else {

        map.removeLayer(
          layer
        );

      }

    }
  );

}

bindToggle(
  "nycToggle",
  nycParcels
);

bindToggle(
  "rocklandToggle",
  countyLayers.Rockland
);

bindToggle(
  "dutchessToggle",
  countyLayers.Dutchess
);

bindToggle(
  "orangeToggle",
  countyLayers.Orange
);

bindToggle(
  "putnamToggle",
  countyLayers.Putnam
);

bindToggle(
  "ulsterToggle",
  countyLayers.Ulster
);

bindToggle(
  "sullivanToggle",
  countyLayers.Sullivan
);

/////////////////////////////////////////////////////////
// STARTUP
/////////////////////////////////////////////////////////

console.log(
  "GIS Platform Loaded"
);
