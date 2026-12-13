}

  const mapElement = document.getElementById('map');
  if (!mapElement) {
    console.error('Missing #map element');
    return;
  }

  const setStatus = (message) => {
    const element = document.getElementById('statusBar');
    if (element) element.textContent = message;
    console.info(message);
  };

  const escapeHTML = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const firstValue = (properties, keys) => {
    const entries = Object.entries(properties || {});
    for (const key of keys) {
      const found = entries.find(([name]) => name.toLowerCase() === key.toLowerCase());
      if (found && found[1] !== null && String(found[1]).trim() !== '') {
        return found[1];
      }
    }
    return 'Not available';
  };

  const COUNTY_SERVICES = {
    NYC: {
      name: 'NYC MapPLUTO', type: 'feature',
      url: 'https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0',
      color: '#3b82f6'
    },
    Rockland: {
      name: 'Rockland County - Orangetown only (2020)', type: 'feature',
      url: 'https://services7.arcgis.com/NbZxijYF6JgLi4dp/ArcGIS/rest/services/Orangetown_Parcels_WFL1/FeatureServer/1',
      color: '#ef4444'
    },
    Orange: {
      name: 'Orange County', type: 'dynamic',
      url: 'https://gis.orangecountygov.com/arcgis/rest/services/Dynamic/ParcelViewer/MapServer',
      layers: [7], color: '#f97316'
    },
    Dutchess: {
      name: 'Dutchess County (not configured)', type: 'feature', url: null,
      color: '#64748b'
    },
    Putnam: {
      name: 'Putnam County', type: 'feature',
      url: 'https://services2.arcgis.com/dU6jdOIkCUj2UDe9/arcgis/rest/services/Putnam_parcels_2024/FeatureServer/0',
      color: '#22c55e'
    },
    Ulster: {
      name: 'Ulster County', type: 'feature',
      url: 'https://gis.ulstercountyny.gov/server/rest/services/Parcel_Viewer/Tax_Parcel_Data/MapServer/0',
      color: '#eab308'
    },
    Sullivan: {
      name: 'Sullivan County', type: 'feature',
      url: 'https://gis.sullivanny.us/arcgis/rest/services/Parcels/FeatureServer/1',
      color: '#a855f7'
    }
  };

  const map = L.map(mapElement).setView([40.75, -73.98], 11);
  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors', maxZoom: 19
  });
  const cartoLight = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO', maxZoom: 20
  });
  const cartoDark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO', maxZoom: 20
  });
  osm.addTo(map);

  const countyLayers = {};
  const overlays = {};
  const checkboxes = {};

  for (const [key, config] of Object.entries(COUNTY_SERVICES)) {
    if (!config.url) {
      console.warn(`${config.name}: No service endpoint configured`);
      continue;
    }

    const layer = config.type === 'dynamic'
      ? L.esri.dynamicMapLayer({ url: config.url, layers: config.layers || [], opacity: 0.8 })
      : L.esri.featureLayer({
          url: config.url,
          simplifyFactor: 0.5,
          precision: 6,
          style: () => ({
            color: config.color, weight: 1.2, opacity: 0.85,
            fillColor: config.color, fillOpacity: 0.05
          })
        });

    layer.on('requesterror', (event) => {
      console.error(`${config.name}: ArcGIS request failed`, event);
      setStatus(`${config.name}: Service request failed`);
    });
    countyLayers[key] = layer;
    overlays[config.name] = layer;
  }

  const layerControl = L.control.layers(
    { OpenStreetMap: osm, 'Carto Light': cartoLight, 'Carto Dark': cartoDark },
    overlays,
    { collapsed: true }
  ).addTo(map);

  const displayParcel = (properties, countyKey) => {
    const config = COUNTY_SERVICES[countyKey];
    const content = document.getElementById('parcelContent');
    if (!content || !config) return;

    const address = firstValue(properties, [
      'Address', 'ADDRESS', 'PARCEL_ADDRESS', 'PROP_ADDR', 'PropertyAddress',
      'FullAddress', 'SiteAddress', 'STREET_ADDRESS'
    ]);
    const owner = firstValue(properties, [
      'OwnerName', 'OWNERNAME', 'OWNER', 'OWNER_NAME', 'OWNERNME', 'Owner1'
    ]);
    const parcelID = firstValue(properties, [
      'BBL', 'PARCEL_ID', 'PRINT_KEY', 'PRINTKEY', 'SBL', 'SWIS_SBL',
      'TAX_ID', 'TAXMAP', 'TaxMapNumber', 'PARCELID'
    ]);

    const field = (label, value) => `
      <div class="property-stat">
        <div class="property-label">${escapeHTML(label)}</div>
        <div class="property-value">${escapeHTML(value)}</div>
      </div>`;

    content.innerHTML = `
      <h3>Parcel Information</h3>
      ${field('Address', address)}
      ${field('Owner', owner)}
      ${field('Parcel ID / BBL', parcelID)}
      <hr>
      <h3>Data Provenance</h3>
      ${field('Dataset', config.name)}
      <div class="property-stat">
        <div class="property-label">Source URL</div>
        <div class="property-value">
          <a href="${escapeHTML(config.url)}" target="_blank" rel="noopener noreferrer">View ArcGIS Source</a>
        </div>
      </div>
      ${field('Research Status', 'Public GIS source - record not independently verified')}
    `;
    setStatus(`Parcel selected: ${config.name}`);
  };

  for (const [key, layer] of Object.entries(countyLayers)) {
    if (COUNTY_SERVICES[key].type !== 'feature') continue;
    layer.on('click', (event) => {
      if (!event.layer?.feature) return;
      // Prevent the map-wide dynamic-layer identify from replacing this result.
      if (event.originalEvent) L.DomEvent.stopPropagation(event.originalEvent);
      displayParcel(event.layer.feature.properties, key);
    });
  }

  // Dynamic map layers are images, not clickable GeoJSON features.
  // Identify the configured Orange County sublayer on a map click.
  let identifySequence = 0;
  map.on('click', (event) => {
    const layer = countyLayers.Orange;
    if (!layer || !map.hasLayer(layer)) return;

    const sequence = ++identifySequence;
    layer.identify()
      .on(map)
      .at(event.latlng)
      .layers(`visible:${COUNTY_SERVICES.Orange.layers.join(',')}`)
      .tolerance(5)
      .run((error, collection) => {
        if (sequence !== identifySequence || !map.hasLayer(layer)) return;
        if (error) {
          console.error('Orange County identify failed:', error);
          setStatus('Orange County parcel lookup failed');
          return;
        }
        const feature = collection?.features?.[0];
        if (feature) displayParcel(feature.properties, 'Orange');
      });
  });

  if (countyLayers.NYC) countyLayers.NYC.addTo(map);

  // Leaflet's layer control fires overlayadd/overlayremove events.
  const toggleIds = {
    NYC: 'nycToggle', Rockland: 'rocklandToggle', Orange: 'orangeToggle',
    Dutchess: 'dutchessToggle', Putnam: 'putnamToggle',
    Ulster: 'ulsterToggle', Sullivan: 'sullivanToggle'
  };

  for (const [key, id] of Object.entries(toggleIds)) {
    const checkbox = document.getElementById(id);
    if (!checkbox) continue;
    checkboxes[key] = checkbox;
    const layer = countyLayers[key];
    checkbox.disabled = !layer;
    checkbox.checked = Boolean(layer && map.hasLayer(layer));
    if (!layer) continue;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked && !map.hasLayer(layer)) map.addLayer(layer);
      else if (!checkbox.checked && map.hasLayer(layer)) map.removeLayer(layer);
    });
  }

  const syncCheckbox = (layer, isVisible) => {
    for (const [key, candidate] of Object.entries(countyLayers)) {
      if (candidate === layer && checkboxes[key]) checkboxes[key].checked = isVisible;
    }
  };
  map.on('overlayadd', (event) => syncCheckbox(event.layer, true));
  map.on('overlayremove', (event) => syncCheckbox(event.layer, false));
  map.on('layeradd', (event) => syncCheckbox(event.layer, true));
  map.on('layerremove', (event) => syncCheckbox(event.layer, false));

  let searchMarker = null;
  let searchController = null;
  const searchAddress = async () => {
    const input = document.getElementById('addressInput');
    const query = input?.value.trim();
    if (!query) {
      setStatus('Enter an address');
      return;
    }

    if (searchController) searchController.abort();
    searchController = new AbortController();
    const controller = searchController;
    setStatus('Searching...');

    const params = new URLSearchParams({
      f: 'json', singleLine: query, maxLocations: '1', outSR: '4326'
    });
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${params}`;

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error.message || 'ArcGIS geocoding error');
      if (controller !== searchController) return;

      const result = data.candidates?.[0];
      const latitude = Number(result?.location?.y);
      const longitude = Number(result?.location?.x);
      if (!result || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        setStatus('Address not found');
        return;
      }

      if (searchMarker) map.removeLayer(searchMarker);
      searchMarker = L.marker([latitude, longitude]).addTo(map);
      searchMarker.bindPopup(escapeHTML(result.address || query)).openPopup();
      map.setView([latitude, longitude], 17);
      setStatus(`Found: ${result.address || query}`);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Address search failed:', error);
      setStatus(`Address search failed: ${error.message}`);
    } finally {
      if (controller === searchController) searchController = null;
    }
  };

  document.getElementById('searchBtn')?.addEventListener('click', searchAddress);
  document.getElementById('addressInput')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      searchAddress();
    }
  });

  // Metadata checks are diagnostics, not proof that CORS and tile/feature requests work.
  async function validateService(key) {
    const config = COUNTY_SERVICES[key];
    if (!config.url) return { key, status: 'not configured' };
    try {
      const response = await fetch(`${config.url}?f=json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error.message || 'ArcGIS error');

      const isValid = config.type === 'dynamic'
        ? Array.isArray(data.layers)
        : data.type === 'Feature Layer';
      if (!isValid) throw new Error('Unexpected ArcGIS layer type');
      if (config.type === 'dynamic') {
        const available = new Set(data.layers.map((item) => item.id));
        const missing = (config.layers || []).filter((id) => !available.has(id));
        if (missing.length) throw new Error(`Missing map sublayer(s): ${missing.join(', ')}`);
      }
      return { key, status: 'metadata available' };
    } catch (error) {
      console.warn(`${config.name}: validation unsuccessful`, error);
      return { key, status: 'validation unsuccessful', error: error.message };
    }
  }

  Promise.all(Object.keys(COUNTY_SERVICES).map(validateService))
    .then((results) => console.table(results))
    .catch((error) => console.error('Service validation error:', error));

  setStatus('GIS platform initialized (service availability may vary)');
  console.info('Property Research GIS loaded');
})();
