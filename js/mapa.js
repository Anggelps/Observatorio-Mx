(function () {
  // Escala secuencial compartida (claro -> intenso) para mapa y gráfica municipal
  var COLOR_SCALE = ['#f6e2b3', '#f0b860', '#e5823b', '#cf522f', '#9e2a2b'];

  function getSequentialColor(value, maxValue) {
    if (!maxValue || maxValue <= 0 || value <= 0) return COLOR_SCALE[0];
    if (maxValue === 1) return COLOR_SCALE[2];
    var ratio = Math.min(1, Math.max(0, value / maxValue));
    var idx = Math.min(COLOR_SCALE.length - 1, Math.floor(ratio * COLOR_SCALE.length));
    return COLOR_SCALE[idx];
  }

  function getLegendRanges(maxValue) {
    var max = Math.max(1, maxValue || 1);
    if (max <= 5) {
      var steps = [];
      for (var i = 1; i <= max; i++) {
        steps.push({ label: String(i), color: getSequentialColor(i, max) });
      }
      return steps;
    }
    var ranges = [];
    for (var b = 0; b < COLOR_SCALE.length; b++) {
      var lo = Math.floor((b * max) / COLOR_SCALE.length) + 1;
      var hi = b === COLOR_SCALE.length - 1 ? max : Math.floor(((b + 1) * max) / COLOR_SCALE.length);
      if (lo > hi) lo = hi;
      ranges.push({
        label: lo === hi ? String(lo) : (lo + '–' + hi),
        color: COLOR_SCALE[b]
      });
    }
    return ranges;
  }

  function renderLegend(containerEl, maxValue, titleText) {
    if (!containerEl) return;
    var ranges = getLegendRanges(maxValue);
    var html = '<span class="legend-title">' + escapeHtml(titleText) + '</span><div class="legend-scale">';
    ranges.forEach(function (r) {
      html += '<span class="legend-item"><span class="legend-swatch" style="background:' + r.color + '"></span>' + escapeHtml(r.label) + '</span>';
    });
    html += '</div>';
    containerEl.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function addBaseTiles(map) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      maxZoom: 18
    }).addTo(map);
  }

  function addStateBoundaries(map, statesGeojson) {
    if (!statesGeojson || !statesGeojson.features) return null;
    return L.geoJSON(statesGeojson, {
      interactive: false,
      style: {
        color: '#8899ad',
        weight: 1,
        opacity: 0.55,
        fill: false
      }
    }).addTo(map);
  }

  function buildHoverHtml(labels, municipio, estado, cveMun, count) {
    return (
      '<div>' +
      '<strong>' + escapeHtml(municipio) + '</strong><br>' +
      '<span>' + escapeHtml(labels.state) + ': ' + escapeHtml(estado) + '</span><br>' +
      '<span class="mono">' + escapeHtml(labels.inegi) + ': ' + escapeHtml(cveMun || '—') + '</span><br>' +
      '<span>' + escapeHtml(labels.companies) + ': <strong class="mono">' + escapeHtml(count) + '</strong></span>' +
      '</div>'
    );
  }

  /**
   * Mapa municipal de círculos proporcionales (reutilizable por cualquier sección).
   * items: [{ cve_mun, municipio, estado, count, lat, lng }]
   */
  function createProportionalMap(containerId, options) {
    var opts = options || {};
    var map = L.map(containerId, {
      center: opts.center || [23.6345, -102.5528],
      zoom: opts.zoom || 5,
      minZoom: 4,
      maxZoom: 14
    });
    addBaseTiles(map);
    addStateBoundaries(map, opts.statesGeojson);

    var layerGroup = L.layerGroup().addTo(map);
    var lastHasFit = false;

    function update(items, selectedCveMun) {
      layerGroup.clearLayers();
      var valid = (items || []).filter(function (d) {
        return d.lat != null && d.lng != null && d.count > 0;
      });

      if (opts.legendEl) {
        var maxVal = valid.reduce(function (m, d) { return Math.max(m, d.count); }, 0);
        renderLegend(opts.legendEl, maxVal, opts.getLegendTitle ? opts.getLegendTitle() : 'Empresas');
      }

      if (valid.length === 0) return;

      var maxCount = valid.reduce(function (m, d) { return Math.max(m, d.count); }, 1);
      var minRadius = 6;
      var maxRadius = 26;
      var bounds = [];
      var labels = opts.getPopupLabels ? opts.getPopupLabels() : {
        municipality: 'Municipio',
        state: 'Estado',
        inegi: 'Clave INEGI',
        companies: 'Empresas'
      };

      valid.slice().sort(function (a, b) { return b.count - a.count; }).forEach(function (d) {
        var radius = minRadius + Math.sqrt(d.count / maxCount) * (maxRadius - minRadius);
        var color = getSequentialColor(d.count, maxCount);
        var isSelected = selectedCveMun && d.cve_mun === selectedCveMun;

        var marker = L.circleMarker([d.lat, d.lng], {
          radius: radius,
          fillColor: color,
          color: isSelected ? '#ffffff' : 'rgba(255,255,255,0.45)',
          weight: isSelected ? 2.5 : 1,
          opacity: 1,
          fillOpacity: isSelected ? 0.95 : 0.82
        });

        marker.bindTooltip(buildHoverHtml(labels, d.municipio, d.estado, d.cve_mun, d.count), {
          className: 'mun-hover-tooltip',
          direction: 'top',
          sticky: true
        });
        marker.on('click', function () {
          if (typeof opts.onSelectMunicipio === 'function') {
            opts.onSelectMunicipio(d);
          }
        });

        marker.addTo(layerGroup);
        bounds.push([d.lat, d.lng]);
      });

      if (!lastHasFit && bounds.length > 0) {
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 7 });
        lastHasFit = true;
      }
    }

    return {
      map: map,
      update: update,
      resetView: function () { lastHasFit = false; },
      invalidateSize: function () { map.invalidateSize(); },
      destroy: function () { map.remove(); }
    };
  }

  /**
   * Mapa coroplético por municipio (reutilizable por OFAC y secciones futuras como huachicol).
   * items: [{ cve_mun, municipio, estado, count, lat, lng }]
   */
  function createChoroplethMap(containerId, options) {
    var opts = options || {};
    var map = L.map(containerId, {
      center: opts.center || [23.6345, -102.5528],
      zoom: opts.zoom || 5,
      minZoom: 4,
      maxZoom: 14
    });
    addBaseTiles(map);
    addStateBoundaries(map, opts.statesGeojson);

    var geoLayer = null;
    var labelsLayer = L.layerGroup().addTo(map);
    var lastHasFit = false;

    function update(geojson, items, selectedCveMun) {
      if (geoLayer) map.removeLayer(geoLayer);
      labelsLayer.clearLayers();

      var byCve = {};
      var maxVal = 0;
      (items || []).forEach(function (d) {
        if (d.cve_mun) {
          byCve[d.cve_mun] = d;
          if (d.count > maxVal) maxVal = d.count;
        }
      });

      if (opts.legendEl) {
        renderLegend(opts.legendEl, maxVal, opts.getLegendTitle ? opts.getLegendTitle() : 'Valor');
      }

      if (!geojson || !geojson.features) return;

      var labels = opts.getPopupLabels ? opts.getPopupLabels() : {
        municipality: 'Municipio',
        state: 'Estado',
        inegi: 'Clave INEGI',
        companies: 'Empresas'
      };

      var top10Set = {};
      (items || []).slice(0, 10).forEach(function (d) {
        if (d.cve_mun && d.count > 0) top10Set[d.cve_mun] = true;
      });

      geoLayer = L.geoJSON(geojson, {
        style: function (feature) {
          var p = feature.properties || {};
          var cve = p.cve_mun || p.cvegeo;
          var item = byCve[cve];
          var val = item ? item.count : 0;
          var isSelected = selectedCveMun && cve === selectedCveMun;
          return {
            fillColor: val > 0 ? getSequentialColor(val, maxVal) : '#1b2430',
            weight: isSelected ? 2.5 : (val > 0 ? 1.1 : 0.6),
            color: isSelected ? '#ffffff' : (val > 0 ? '#4d5e73' : '#283342'),
            fillOpacity: val > 0 ? 0.82 : 0.14
          };
        },
        onEachFeature: function (feature, layer) {
          var p = feature.properties || {};
          var cve = p.cve_mun || p.cvegeo;
          var item = byCve[cve];
          var val = item ? item.count : 0;
          var munName = (item && item.municipio) || p.municipio || p.nomgeo || '';
          var stateName = (item && item.estado) || p.estado || '';

          layer.bindTooltip(buildHoverHtml(labels, munName, stateName, cve, val), {
            className: 'mun-hover-tooltip',
            sticky: true
          });

          layer.on('mouseover', function () {
            layer.setStyle({ weight: 2.2, color: '#ffffff' });
          });
          layer.on('mouseout', function () {
            if (geoLayer) geoLayer.resetStyle(layer);
          });
          layer.on('click', function () {
            if (typeof opts.onSelectMunicipio === 'function') {
              opts.onSelectMunicipio({ cve_mun: cve, municipio: munName, estado: stateName, count: val });
            }
          });

          if (top10Set[cve] && item) {
            var center = (item.lat != null && item.lng != null)
              ? [item.lat, item.lng]
              : layer.getBounds().getCenter();
            L.tooltip({
              permanent: true,
              direction: 'center',
              className: 'mun-label-tooltip'
            })
              .setLatLng(center)
              .setContent(escapeHtml(munName))
              .addTo(labelsLayer);
          }
        }
      }).addTo(map);

      if (!lastHasFit && geoLayer.getLayers().length > 0) {
        var b = geoLayer.getBounds();
        if (b.isValid()) {
          map.fitBounds(b, { padding: [24, 24], maxZoom: 7 });
          lastHasFit = true;
        }
      }
    }

    return {
      map: map,
      update: update,
      resetView: function () { lastHasFit = false; },
      invalidateSize: function () { map.invalidateSize(); },
      destroy: function () { map.remove(); }
    };
  }

  window.ObservatorioMapa = {
    COLOR_SCALE: COLOR_SCALE,
    getSequentialColor: getSequentialColor,
    getLegendRanges: getLegendRanges,
    renderLegend: renderLegend,
    createProportionalMap: createProportionalMap,
    createChoroplethMap: createChoroplethMap
  };
})();
