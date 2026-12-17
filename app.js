
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport"
        content="width=device-width, initial-scale=1">

  <title>Property Research GIS</title>

  <link
    rel="stylesheet"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  >

  <style>
    * {
      box-sizing: border-box;
    }

    html, body {
      height: 100%;
      margin: 0;
      font-family: Arial, sans-serif;
    }

    #app {
      display: grid;
      grid-template-columns: 310px minmax(0, 1fr);
      height: 100vh;
    }

    #sidebar {
      overflow-y: auto;
      padding: 18px;
      background: #f8fafc;
      border-right: 1px solid #cbd5e1;
    }

    #map {
      height: 100%;
      width: 100%;
      min-height: 350px;
    }

    h1 {
      font-size: 20px;
      margin-top: 0;
    }

    h2 {
      font-size: 16px;
      margin-top: 24px;
    }

    #addressInput {
      width: 100%;
      padding: 9px;
      margin: 4px 0 8px;
    }

    #searchBtn {
      padding: 9px 12px;
      cursor: pointer;
    }

    .county {
      display: block;
      padding: 5px 0;
    }

    #statusBar {
      margin-top: 15px;
      padding: 10px;
      background: #e2e8f0;
      font-size: 13px;
    }

    .property-stat {
      margin: 10px 0;
      overflow-wrap: anywhere;
    }

    .property-label {
      font-weight: bold;
      font-size: 13px;
      color: #475569;
    }

    .property-value {
      margin-top: 3px;
    }

    .hint {
      font-size: 12px;
      color: #475569;
    }

    @media (max-width: 720px) {
      #app {
        grid-template-columns: 1fr;
        grid-template-rows: 310px minmax(350px, 1fr);
        height: 100vh;
      }

      #sidebar {
        border-right: 0;
        border-bottom: 1px solid #cbd5e1;
      }
    }
  </style>
</head>

<body>

  <main id="app">

    <aside id="sidebar">

      <h1>Property Research GIS</h1>

      <label for="addressInput">
        Search address
      </label>

      <input
        id="addressInput"
        type="search"
        placeholder="Enter street address"
      >

      <button id="searchBtn" type="button">
        Search
      </button>

      <h2>Parcel layers</h2>

      <label class="county">
        <input id="nycToggle" type="checkbox">
        NYC MapPLUTO
      </label>

      <label class="county">
        <input id="rocklandToggle" type="checkbox">
        Rockland (Orangetown only)
      </label>

      <label class="county">
        <input id="orangeToggle" type="checkbox">
        Orange County
      </label>

      <label class="county">
        <input id="dutchessToggle" type="checkbox">
        Dutchess County (not configured)
      </label>

      <label class="county">
        <input id="putnamToggle" type="checkbox">
        Putnam County
      </label>

      <label class="county">
        <input id="ulsterToggle" type="checkbox">
        Ulster County
      </label>

      <label class="county">
        <input id="sullivanToggle" type="checkbox">
        Sullivan County
      </label>

      <p class="hint">
        Feature-layer parcel boundaries appear at
        zoom level 15 or higher. Click a parcel
        to inspect its records. Some external
        county services may be unavailable.
      </p>

      <div
        id="statusBar"
        role="status"
        aria-live="polite"
      >
        Loading map...
      </div>

      <div id="parcelContent">
        <h2>Parcel information</h2>
        <p>Select a parcel to view details.</p>
      </div>

    </aside>

    <div
      id="map"
      aria-label="Interactive parcel map"
    ></div>

  </main>

  <!-- Libraries must load before GIS initialization -->

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

  <script src="https://unpkg.com/esri-leaflet@3.0.19/dist/esri-leaflet.js"></script>

  <script>
    (() => {
      'use strict';

      function initializeGIS() {

        // ----------------------------------
        // INITIALIZATION
        // ----------------------------------

        const mapElement =
          document.getElementById('map');

        const statusBar =
          document.getElementById('statusBar');

        const setStatus = (message) => {
          if (statusBar) {
            statusBar.textContent = message;
          }
          console.info(message);
        };

        if (!mapElement) {
          console.error('Missing #map element');
          return;
        }

        if (
          !window.L ||
          !L.map ||
          !L.esri ||
          !L.esri.featureLayer ||
          !L.esri.dynamicMapLayer
        ) {
          setStatus(
            'Map libraries did not load. ' +
            'Check your internet connection ' +
            'and browser console.'
          );
          return;
        }

        // ----------------------------------
        // SAFE HTML
        // ----------------------------------

        const escapeHTML = (value) =>
          String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

        const firstValue = (properties, keys) => {

          const normalized = Object.fromEntries(
            Object.entries(properties || {})
              .map(([key, value]) => [
                key.toLowerCase(),
                value
              ])
          );

          for (const key of keys) {

            const value =
              normalized[key.toLowerCase()];

            if (
              value !== null &&
              value !== undefined &&
              String(value).trim() !== ''
            ) {
              return value;
            }
          }

          return 'Not available';
        };

        // ----------------------------------
        // COUNTY SERVICE REGISTRY
        // ----------------------------------

        const COUNTY_SERVICES = {

          NYC: {
            name: 'NYC MapPLUTO',
            type: 'feature',
            url:
              'https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0',
            color: '#3b82f6'
          },

          Rockland: {
            name:
              'Rockland County - Orangetown only (2020)',
            type: 'feature',
            url:
              'https://services7.arcgis.com/NbZxijYF6JgLi4dp/ArcGIS/rest/services/Orangetown_Parcels_WFL1/FeatureServer/1',
            color: '#ef4444'
          },

          Orange: {
            name: 'Orange County',
            type: 'dynamic',
            url:
              'https://gis.orangecountygov.com/arcgis/rest/services/Dynamic/ParcelViewer/MapServer',
            layers: [7],
            color: '#f97316'
          },

          Dutchess: {
            name:
              'Dutchess County (not configured)',
            type: 'feature',
            url: null,
            color: '#64748b'
          },

          Putnam: {
            name: 'Putnam County',
            type: 'feature',
            url:
              'https://services2.arcgis.com/dU6jdOIkCUj2UDe9/arcgis/rest/services/Putnam_parcels_2024/FeatureServer/0',
            color: '#22c55e'
          },

          Ulster: {
            name: 'Ulster County',
            type: 'feature',
            url:
              'https://gis.ulstercountyny.gov/server/rest/services/Parcel_Viewer/Tax_Parcel_Data/MapServer/0',
            color: '#eab308'
          },

          Sullivan: {
            name: 'Sullivan County',
            type: 'feature',
            url:
              'https://gis.sullivanny.us/arcgis/rest/services/Parcels/FeatureServer/1',
            color: '#a855f7'
          }

        };

        // ----------------------------------
        // MAP
        // ----------------------------------

       const map = L.map(mapElement, {
  preferCanvas: true,
  zoomControl: true
}).setView([40.75, -73.98], 12);

        // ----------------------------------
        // BASEMAPS
        // ----------------------------------

        const osm = L.tileLayer(
          'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution:
              '&copy; OpenStreetMap contributors',
            maxZoom: 19
          }
        ).addTo(map);

        const cartoLight = L.tileLayer(
          'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
          {
            attribution:
              '&copy; OpenStreetMap contributors &copy; CARTO',
            maxZoom: 20
          }
        );

        const cartoDark = L.tileLayer(
          'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
          {
            attribution:
              '&copy; OpenStreetMap contributors &copy; CARTO',
            maxZoom: 20
          }
        );
        /////////////////////////////////////////////////
// BASEMAP DIAGNOSTICS AND FALLBACK
/////////////////////////////////////////////////

let osmTileErrors = 0;
let osmTileLoaded = false;
let fallbackActivated = false;

osm.on('tileload', () => {
  osmTileLoaded = true;
});

osm.on('tileerror', (event) => {
  osmTileErrors++;

  console.error(
    'OpenStreetMap tile error:',
    event.tile?.src
  );

  if (
    osmTileErrors >= 3 &&
    !osmTileLoaded &&
    !fallbackActivated &&
    map.hasLayer(osm)
  ) {
    fallbackActivated = true;

    console.warn(
      'Switching to CARTO Light basemap'
    );

    map.removeLayer(osm);
    cartoLight.addTo(map);

    setStatus(
      'OpenStreetMap tiles failed. Trying CARTO Light.'
    );
  }
});

cartoLight.on('tileerror', (event) => {
  console.error(
    'CARTO Light tile error:',
    event.tile?.src
  );
});

cartoLight.on('load', () => {
  if (map.hasLayer(cartoLight)) {
    setStatus('CARTO Light basemap loaded');
  }
});

/////////////////////////////////////////////////
// MAP RESIZE CORRECTION
/////////////////////////////////////////////////

window.addEventListener('load', () => {
  map.invalidateSize();
});

window.addEventListener('resize', () => {
  map.invalidateSize();
});

requestAnimationFrame(() => {
  map.invalidateSize();
});

        // ----------------------------------
        // COUNTY LAYERS
        // ----------------------------------

        const countyLayers = {};
        const overlays = {};
        const checkboxes = {};

        for (
          const [key, config]
          of Object.entries(COUNTY_SERVICES)
        ) {

          if (!config.url) {
            console.warn(
              config.name +
              ': No service endpoint configured'
            );
            continue;
          }

          try {

            const layer =
              config.type === 'dynamic'

                ? L.esri.dynamicMapLayer({
                    url: config.url,
                    layers: config.layers,
                    opacity: 0.8
                  })

                : L.esri.featureLayer({
                    url: config.url,
                    minZoom: 15,
                    simplifyFactor: 0.5,
                    precision: 6,

                    style: () => ({
                      color: config.color,
                      weight: 1.2,
                      opacity: 0.9,
                      fillColor: config.color,
                      fillOpacity: 0.06
                    })
                  });

            layer.on(
              'requesterror',
              (event) => {
                console.error(
                  config.name + ': Request failed',
                  event
                );

                setStatus(
                  config.name +
                  ': Service request failed; ' +
                  'other map layers are still usable.'
                );
              }
            );

            countyLayers[key] = layer;
            overlays[config.name] = layer;

          } catch (error) {

            console.error(
              'Could not create ' +
              config.name +
              ' layer:',
              error
            );
          }
        }

        // ----------------------------------
        // LAYER CONTROL
        // ----------------------------------

        L.control.layers(
          {
            OpenStreetMap: osm,
            'Carto Light': cartoLight,
            'Carto Dark': cartoDark
          },
          overlays,
          {
            collapsed: true
          }
        ).addTo(map);

        // ----------------------------------
        // DISPLAY PARCEL DETAILS
        // ----------------------------------

        function displayParcel(
          properties,
          countyKey
        ) {

          const config =
            COUNTY_SERVICES[countyKey];

          const content =
            document.getElementById(
              'parcelContent'
            );

          if (!content || !config) {
            return;
          }

          const address = firstValue(
            properties,
            [
              'Address',
              'PARCEL_ADDRESS',
              'PROP_ADDR',
              'PropertyAddress',
              'FullAddress',
              'SiteAddress',
              'STREET_ADDRESS'
            ]
          );

          const owner = firstValue(
            properties,
            [
              'OwnerName',
              'OWNER',
              'OWNER_NAME',
              'OWNERNME',
              'Owner1'
            ]
          );

          const parcelID = firstValue(
            properties,
            [
              'BBL',
              'PARCEL_ID',
              'PRINT_KEY',
              'PRINTKEY',
              'SBL',
              'SWIS_SBL',
              'TAX_ID',
              'TAXMAP',
              'TaxMapNumber',
              'PARCELID'
            ]
          );

          const field = (label, value) => `
            <div class="property-stat">
              <div class="property-label">
                ${escapeHTML(label)}
              </div>
              <div class="property-value">
                ${escapeHTML(value)}
              </div>
            </div>
          `;

          content.innerHTML = `

            <h2>Parcel information</h2>

            ${field('Address', address)}

            ${field('Owner', owner)}

            ${field('Parcel ID / BBL', parcelID)}

            <hr>

            <h2>Data provenance</h2>

            ${field('Dataset', config.name)}

            <div class="property-stat">
              <div class="property-label">
                Source URL
              </div>

              <div class="property-value">
                <a
                  href="${escapeHTML(config.url)}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View ArcGIS source
                </a>
              </div>
            </div>

            ${field(
              'Research status',
              'Public GIS source; record not independently verified'
            )}

          `;

          setStatus(
            'Parcel selected: ' + config.name
          );
        }

        // ----------------------------------
        // FEATURE PARCEL CLICKS
        // ----------------------------------

        for (
          const [key, layer]
          of Object.entries(countyLayers)
        ) {

          if (
            COUNTY_SERVICES[key].type !==
            'feature'
          ) {
            continue;
          }

          layer.on('click', (event) => {

            if (
              !event.layer?.feature?.properties
            ) {
              return;
            }

            // Prevent map click identify from
            // overriding a feature selection.

            if (event.originalEvent) {
              L.DomEvent.stopPropagation(
                event.originalEvent
              );
            }

            displayParcel(
              event.layer.feature.properties,
              key
            );

          });
        }

        // ----------------------------------
        // ORANGE COUNTY IDENTIFY
        // ----------------------------------

        let identifySequence = 0;

        map.on('click', (event) => {

          const layer =
            countyLayers.Orange;

          if (
            !layer ||
            !map.hasLayer(layer)
          ) {
            return;
          }

          const sequence =
            ++identifySequence;

          layer.identify()
            .on(map)
            .at(event.latlng)
            .layers(
              `visible:${COUNTY_SERVICES.Orange.layers.join(',')}`
            )
            .tolerance(5)
            .run((error, collection) => {

              if (
                sequence !== identifySequence ||
                !map.hasLayer(layer)
              ) {
                return;
              }

              if (error) {
                console.error(
                  'Orange County identify failed:',
                  error
                );

                setStatus(
                  'Orange County parcel lookup failed'
                );

                return;
              }

              const feature =
                collection?.features?.[0];

              if (feature) {
                displayParcel(
                  feature.properties,
                  'Orange'
                );
              }

            });

        });

        // ----------------------------------
        // CHECKBOXES
        // ----------------------------------

        const toggleIds = {
          NYC: 'nycToggle',
          Rockland: 'rocklandToggle',
          Orange: 'orangeToggle',
          Dutchess: 'dutchessToggle',
          Putnam: 'putnamToggle',
          Ulster: 'ulsterToggle',
          Sullivan: 'sullivanToggle'
        };

        function syncCheckbox(
          layer,
          visible
        ) {

          for (
            const [key, candidate]
            of Object.entries(countyLayers)
          ) {

            if (
              candidate === layer &&
              checkboxes[key]
            ) {
              checkboxes[key].checked =
                visible;
            }
          }
        }

        map.on(
          'layeradd',
          (event) => {
            syncCheckbox(
              event.layer,
              true
            );
          }
        );

        map.on(
          'layerremove',
          (event) => {
            syncCheckbox(
              event.layer,
              false
            );
          }
        );

        for (
          const [key, id]
          of Object.entries(toggleIds)
        ) {

          const checkbox =
            document.getElementById(id);

          if (!checkbox) {
            continue;
          }

          const layer =
            countyLayers[key];

          checkboxes[key] = checkbox;

          checkbox.disabled =
            !layer;

          checkbox.checked =
            Boolean(
              layer &&
              map.hasLayer(layer)
            );

          if (!layer) {
            continue;
          }

          checkbox.addEventListener(
            'change',
            () => {

              if (checkbox.checked) {
                map.addLayer(layer);
              } else {
                map.removeLayer(layer);
              }

            }
          );
        }

        // ----------------------------------
        // DEFAULT NYC LAYER
        // ----------------------------------

    // NYC parcels remain available in the Layers menu.
// Do not load them automatically during diagnostics.

// if (countyLayers.NYC) countyLayers.NYC.addTo(map);
        // ----------------------------------
        // ADDRESS SEARCH
        // ----------------------------------

        let searchMarker = null;
        let searchController = null;

        async function searchAddress() {

          const query =
            document.getElementById(
              'addressInput'
            )?.value.trim();

          if (searchController) {
            searchController.abort();
          }

          if (!query) {
            setStatus(
              'Enter an address'
            );
            return;
          }

          const controller =
            new AbortController();

          searchController =
            controller;

          setStatus('Searching...');

          const params =
            new URLSearchParams({
              f: 'json',
              singleLine: query,
              maxLocations: '1',
              outSR: '4326'
            });

          const url =
            'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?' +
            params.toString();

          try {

            const response =
              await fetch(url, {
                signal: controller.signal
              });

            if (!response.ok) {
              throw new Error(
                `HTTP ${response.status}`
              );
            }

            const data =
              await response.json();

            if (data.error) {
              throw new Error(
                data.error.message ||
                'Geocoding service error'
              );
            }

            if (
              controller !== searchController
            ) {
              return;
            }

            const result =
              data.candidates?.[0];

            const latitude =
              Number(
                result?.location?.y
              );

            const longitude =
              Number(
                result?.location?.x
              );

            if (
              !result ||
              !Number.isFinite(latitude) ||
              !Number.isFinite(longitude)
            ) {

              setStatus(
                'Address not found'
              );

              return;
            }

            if (searchMarker) {
              map.removeLayer(
                searchMarker
              );
            }

            searchMarker =
              L.marker([
                latitude,
                longitude
              ]).addTo(map);

            searchMarker
              .bindPopup(
                escapeHTML(
                  result.address || query
                )
              )
              .openPopup();

            map.setView(
              [
                latitude,
                longitude
              ],
              17
            );

            setStatus(
              `Found: ${result.address || query}`
            );

          } catch (error) {

            if (
              error.name ===
              'AbortError'
            ) {
              return;
            }

            console.error(
              'Address search failed:',
              error
            );

            setStatus(
              `Address search failed: ${error.message}`
            );

          } finally {

            if (
              controller === searchController
            ) {
              searchController = null;
            }

          }
        }

        // ----------------------------------
        // SEARCH EVENTS
        // ----------------------------------

        document
          .getElementById('searchBtn')
          ?.addEventListener(
            'click',
            searchAddress
          );

        document
          .getElementById('addressInput')
          ?.addEventListener(
            'keydown',
            (event) => {

              if (event.key === 'Enter') {
                event.preventDefault();
                searchAddress();
              }

            }
          );

        // ----------------------------------
        // SERVICE VALIDATION
        // ----------------------------------

        async function validateService(key) {

          const config =
            COUNTY_SERVICES[key];

          if (!config.url) {
            return {
              county: key,
              result: 'Not configured'
            };
          }

          try {

            const response =
              await fetch(
                `${config.url}?f=json`
              );

            if (!response.ok) {
              throw new Error(
                `HTTP ${response.status}`
              );
            }

            const data =
              await response.json();

            if (data.error) {
              throw new Error(
                data.error.message ||
                'ArcGIS error'
              );
            }

            const isValid =
              config.type === 'dynamic'

                ? Array.isArray(
                    data.layers
                  )

                : data.type ===
                    'Feature Layer';

            if (!isValid) {
              throw new Error(
                'Unexpected service type'
              );
            }

            if (
              config.type === 'dynamic'
            ) {

              const ids = new Set(
                data.layers.map(
                  (item) => item.id
                )
              );

              if (
                config.layers.some(
                  (id) => !ids.has(id)
                )
              ) {
                throw new Error(
                  'Configured sublayer missing'
                );
              }
            }

            return {
              county: key,
              result: 'Metadata available'
            };

          } catch (error) {

            console.warn(
              `${config.name}: service validation failed`,
              error
            );

            return {
              county: key,
              result: error.message
            };

          }
        }

        // Run checks without blocking map load.

        Promise.all(
          Object.keys(
            COUNTY_SERVICES
          ).map(validateService)
        )
          .then(
            (results) =>
              console.table(results)
          )
          .catch(
            (error) =>
              console.error(
                'Validation failed:',
                error
              )
          );

        // ----------------------------------
        // STARTUP COMPLETE
        // ----------------------------------

        setStatus(
          'Map ready. NYC parcels enabled. Zoom to level 15+ for parcel boundaries.'
        );

        setTimeout(
          () => map.invalidateSize(),
          0
        );

      }

      // ------------------------------------
      // WAIT UNTIL HTML IS READY
      // ------------------------------------

      if (
        document.readyState === 'loading'
      ) {

        document.addEventListener(
          'DOMContentLoaded',
          initializeGIS,
          { once: true }
        );

      } else {

        initializeGIS();

      }

    })();
  </script>

</body>
</html>
