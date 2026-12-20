(function () {
  var DATA_URL = '../../data/ofac_mexico.json';
  var MUN_GEO_URL = '../../data/geo/municipios_presencia.geojson';
  var STATES_GEO_URL = '../../data/geo/estados.geojson';
  var UNIDENTIFIED = 'Sin municipio identificado';

  var PROGRAM_INFO = {
    'ILLICIT-DRUGS-EO14059': {
      shortEs: 'Drogas ilícitas (EO 14059)',
      shortEn: 'Illicit drugs (EO 14059)',
      descEs: 'Orden Ejecutiva 14059 (2021), sanciones a personas involucradas en el tráfico internacional de drogas ilícitas.',
      descEn: 'Executive Order 14059 (2021), sanctions on persons involved in the global illicit drug trade.'
    },
    'SDNTK': {
      shortEs: 'Ley Kingpin (SDNTK)',
      shortEn: 'Kingpin Act (SDNTK)',
      descEs: 'Narcotraficantes especialmente designados, Ley Kingpin (1999).',
      descEn: 'Specially Designated Narcotics Traffickers, Foreign Narcotics Kingpin Designation Act (1999).'
    },
    'SDGT': {
      shortEs: 'Terrorista global (SDGT)',
      shortEn: 'Global terrorist (SDGT)',
      descEs: 'Terrorista global especialmente designado (Orden Ejecutiva 13224).',
      descEn: 'Specially Designated Global Terrorist (Executive Order 13224).'
    },
    'TCO': {
      shortEs: 'Crimen transnacional (TCO)',
      shortEn: 'Transnational crime (TCO)',
      descEs: 'Organizaciones criminales transnacionales (Orden Ejecutiva 13581, 2011).',
      descEn: 'Transnational Criminal Organizations (Executive Order 13581, 2011).'
    },
    'FTO': {
      shortEs: 'Org. terrorista extranjera (FTO)',
      shortEn: 'Foreign terrorist org. (FTO)',
      descEs: 'Organización terrorista extranjera (designación del Departamento de Estado).',
      descEn: 'Foreign Terrorist Organization (U.S. Department of State designation).'
    },
    'GLOMAG': {
      shortEs: 'Global Magnitsky (GLOMAG)',
      shortEn: 'Global Magnitsky (GLOMAG)',
      descEs: 'Global Magnitsky (Orden Ejecutiva 13818), corrupción y violaciones graves de derechos humanos.',
      descEn: 'Global Magnitsky (Executive Order 13818), corruption and serious human rights abuse.'
    },
    'CUBA': {
      shortEs: 'Activos cubanos (CUBA)',
      shortEn: 'Cuban assets (CUBA)',
      descEs: 'Reglamento de control de activos cubanos.',
      descEn: 'Cuban Assets Control Regulations.'
    },
    'VENEZUELA-EO13850': {
      shortEs: 'Venezuela (EO 13850)',
      shortEn: 'Venezuela (EO 13850)',
      descEs: 'Orden Ejecutiva 13850 (2018), sanciones relacionadas con Venezuela.',
      descEn: 'Executive Order 13850 (2018), sanctions related to Venezuela.'
    }
  };

  var allEntities = [];
  var filteredEntities = [];
  var metadata = {};
  var munGeojson = null;
  var statesGeojson = null;
  var sortState = { key: 'name', dir: 'asc' };

  var mapMode = 'polygons';
  var mapInstance = null;
  var currentMapModeInstance = null;
  var munChart = null;
  var progChart = null;
  var yearChart = null;

  function t(key, vars) {
    return window.ObservatorioI18n ? window.ObservatorioI18n.t(key, vars) : key;
  }

  function getLang() {
    return window.ObservatorioI18n ? window.ObservatorioI18n.getLang() : 'es';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getProgramShortLabel(code) {
    var info = PROGRAM_INFO[code];
    var lang = getLang();
    if (info) return code + ' · ' + (lang === 'en' ? info.shortEn : info.shortEs);
    return code + ' · ' + t('progSeeOfac');
  }

  function getProgramFullDesc(code) {
    var info = PROGRAM_INFO[code];
    var lang = getLang();
    if (info) return lang === 'en' ? info.descEn : info.descEs;
    return t('progSeeOfac') + ' (https://ofac.treasury.gov/)';
  }

  function getActiveFilters() {
    return {
      query: (document.getElementById('search-input').value || '').trim().toLowerCase(),
      mun: document.getElementById('filter-mun').value,
      state: document.getElementById('filter-state').value,
      prog: document.getElementById('filter-prog').value,
      year: document.getElementById('filter-year').value
    };
  }

  function getMatchingLocations(entity, filters) {
    return (entity.locations || []).filter(function (loc) {
      if (filters.mun && loc.municipio !== filters.mun) return false;
      if (filters.state && loc.estado !== filters.state) return false;
      return true;
    });
  }

  function applyFilters() {
    var f = getActiveFilters();

    filteredEntities = allEntities.filter(function (ent) {
      if (f.prog && (ent.programs || []).indexOf(f.prog) === -1) return false;
      if (f.year && String(ent.designationYear || '') !== f.year) return false;

      if (f.mun || f.state) {
        var matchingLocs = getMatchingLocations(ent, f);
        if (matchingLocs.length === 0) return false;
      }

      if (f.query) {
        var haystack = [
          ent.name,
          ent.ent_num,
          ent.designationYear || '',
          (ent.municipalities || []).join(' '),
          (ent.states || []).join(' '),
          (ent.programs || []).join(' '),
          (ent.locations || []).map(function (l) { return l.cityStateRaw || ''; }).join(' ')
        ].join(' ').toLowerCase();
        if (haystack.indexOf(f.query) === -1) return false;
      }

      return true;
    });

    sortEntities();
    var agg = computeAggregations(filteredEntities, f);
    renderStats(agg);
    renderMap(agg);
    renderCharts(agg);
    renderProgramGlossary(agg.progList);
    renderTable();
  }

  function sortEntities() {
    var key = sortState.key;
    var mul = sortState.dir === 'asc' ? 1 : -1;
    filteredEntities.sort(function (a, b) {
      if (key === 'addressCount') {
        return ((a.addressCount || 0) - (b.addressCount || 0)) * mul;
      }
      if (key === 'designationYear') {
        return ((a.designationYear || 0) - (b.designationYear || 0)) * mul;
      }
      var va = '';
      var vb = '';
      if (key === 'name') {
        va = a.name || '';
        vb = b.name || '';
      } else if (key === 'municipalities') {
        va = (a.municipalities || []).join(', ');
        vb = (b.municipalities || []).join(', ');
      } else if (key === 'states') {
        va = (a.states || []).join(', ');
        vb = (b.states || []).join(', ');
      } else if (key === 'programs') {
        va = (a.programs || []).join(', ');
        vb = (b.programs || []).join(', ');
      } else if (key === 'raw') {
        va = (a.locations || []).map(function (l) { return l.cityStateRaw; }).join('; ');
        vb = (b.locations || []).map(function (l) { return l.cityStateRaw; }).join('; ');
      }
      return va.localeCompare(vb, 'es', { sensitivity: 'base' }) * mul;
    });
  }

  function computeAggregations(entities, filters) {
    var munByKey = {};
    var progCounts = {};
    var yearCounts = {};
    var totalLocations = 0;
    var unidentifiedLocs = 0;

    entities.forEach(function (ent) {
      (ent.programs || []).forEach(function (p) {
        progCounts[p] = (progCounts[p] || 0) + 1;
      });
      if (ent.designationYear) {
        var yr = String(ent.designationYear);
        yearCounts[yr] = (yearCounts[yr] || 0) + 1;
      }

      var locs = (filters.mun || filters.state) ? getMatchingLocations(ent, filters) : (ent.locations || []);
      locs.forEach(function (loc) {
        totalLocations += 1;
        if (!loc.cve_mun || loc.municipio === UNIDENTIFIED) {
          unidentifiedLocs += 1;
          return;
        }
        var mKey = loc.cve_mun;
        if (!munByKey[mKey]) {
          munByKey[mKey] = {
            cve_mun: loc.cve_mun,
            municipio: loc.municipio,
            estado: loc.estado,
            lat: loc.lat,
            lng: loc.lng,
            entSet: {}
          };
        }
        munByKey[mKey].entSet[ent.ent_num] = true;
      });
    });

    var munList = Object.keys(munByKey).map(function (k) {
      var item = munByKey[k];
      return {
        cve_mun: item.cve_mun,
        municipio: item.municipio,
        estado: item.estado,
        lat: item.lat,
        lng: item.lng,
        entSet: item.entSet,
        count: Object.keys(item.entSet).length
      };
    }).sort(function (a, b) {
      return b.count - a.count || a.municipio.localeCompare(b.municipio, 'es');
    });

    var progList = Object.keys(progCounts).map(function (p) {
      return { program: p, count: progCounts[p] };
    }).sort(function (a, b) {
      return b.count - a.count || a.program.localeCompare(b.program);
    });

    var yearList = Object.keys(yearCounts).sort().map(function (y) {
      return { year: y, count: yearCounts[y] };
    });

    return {
      totalEntities: entities.length,
      munList: munList,
      progList: progList,
      yearList: yearList,
      totalLocations: totalLocations,
      unidentifiedLocs: unidentifiedLocs
    };
  }

  function renderStats(agg) {
    document.getElementById('st-total').textContent = agg.totalEntities.toLocaleString();
    document.getElementById('st-mun-count').textContent = agg.munList.length.toLocaleString();

    var counts = agg.munList.map(function (m) { return m.count; });
    if (counts.length > 0) {
      var sum = counts.reduce(function (s, v) { return s + v; }, 0);
      var mean = sum / counts.length;
      var sorted = counts.slice().sort(function (a, b) { return a - b; });
      var mid = Math.floor(sorted.length / 2);
      var median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

      document.getElementById('st-mean').textContent = mean.toFixed(2);
      document.getElementById('st-median').textContent = Number.isInteger(median) ? String(median) : median.toFixed(1);

      var top1 = agg.munList[0];
      document.getElementById('st-max').textContent = String(top1.count);
      document.getElementById('st-max-sub').textContent = top1.municipio + ', ' + top1.estado + ' (' + top1.cve_mun + ')';

      var top5Set = {};
      agg.munList.slice(0, 5).forEach(function (m) {
        Object.keys(m.entSet).forEach(function (eid) { top5Set[eid] = true; });
      });
      var top5Pct = agg.totalEntities > 0 ? ((Object.keys(top5Set).length / agg.totalEntities) * 100).toFixed(1) : '0.0';
      document.getElementById('st-top5').textContent = top5Pct + '%';
    } else {
      document.getElementById('st-mean').textContent = '0';
      document.getElementById('st-median').textContent = '0';
      document.getElementById('st-max').textContent = '—';
      document.getElementById('st-max-sub').textContent = '—';
      document.getElementById('st-top5').textContent = '0%';
    }

    var unidPct = agg.totalLocations > 0 ? ((agg.unidentifiedLocs / agg.totalLocations) * 100).toFixed(1) : '0.0';
    document.getElementById('st-unid').textContent = agg.unidentifiedLocs + ' (' + unidPct + '%)';

    var progBox = document.getElementById('st-top-programs');
    var labelHtml = '<span style="font-size:0.82rem;color:var(--text-muted);font-weight:600;">' + escapeHtml(t('statTopPrograms')) + '</span>';
    if (agg.progList.length === 0) {
      progBox.innerHTML = labelHtml + '<span class="panel-subtitle">—</span>';
    } else {
      var pills = agg.progList.slice(0, 5).map(function (p) {
        return '<span class="prog-pill">' + escapeHtml(p.program) + ' <span>' + p.count + '</span></span>';
      }).join('');
      progBox.innerHTML = labelHtml + pills;
    }
  }

  function toggleMunicipioFilter(municipio, estado) {
    var munSel = document.getElementById('filter-mun');
    var stateSel = document.getElementById('filter-state');
    if (munSel.value === municipio && (!estado || stateSel.value === estado)) {
      munSel.value = '';
      if (estado) stateSel.value = '';
    } else {
      munSel.value = municipio;
      if (estado) stateSel.value = estado;
    }
    applyFilters();
  }

  function renderMap(agg) {
    var emptyMsg = document.getElementById('map-empty-msg');
    var withCoords = agg.munList.filter(function (m) { return m.lat != null && m.lng != null; });
    emptyMsg.style.display = withCoords.length === 0 ? 'block' : 'none';

    var effectiveMode = (mapMode === 'polygons' && munGeojson) ? 'polygons' : 'circles';

    if (mapInstance && currentMapModeInstance !== effectiveMode) {
      mapInstance.destroy();
      mapInstance = null;
    }

    if (!mapInstance) {
      var commonOpts = {
        statesGeojson: statesGeojson,
        legendEl: document.getElementById('map-legend'),
        getLegendTitle: function () { return t('mapLegendTitle'); },
        getPopupLabels: function () {
          return {
            municipality: t('popupMunicipality'),
            state: t('popupState'),
            inegi: t('popupInegi'),
            companies: t('popupCompanies')
          };
        },
        onSelectMunicipio: function (item) {
          toggleMunicipioFilter(item.municipio, item.estado);
        }
      };

      if (effectiveMode === 'polygons') {
        mapInstance = window.ObservatorioMapa.createChoroplethMap('ofac-map', commonOpts);
      } else {
        mapInstance = window.ObservatorioMapa.createProportionalMap('ofac-map', commonOpts);
      }
      currentMapModeInstance = effectiveMode;
    }

    var activeMun = document.getElementById('filter-mun').value;
    var activeState = document.getElementById('filter-state').value;
    var selectedCve = null;
    if (activeMun) {
      var match = agg.munList.find(function (m) {
        return m.municipio === activeMun && (!activeState || m.estado === activeState);
      });
      if (match) selectedCve = match.cve_mun;
    }

    if (effectiveMode === 'polygons') {
      mapInstance.update(munGeojson, agg.munList, selectedCve);
    } else {
      mapInstance.update(withCoords, selectedCve);
    }
  }

  function renderCharts(agg) {
    var topMun = agg.munList.slice(0, 20);
    var maxMunCount = topMun.length ? topMun[0].count : 1;
    var munLabels = topMun.map(function (m) { return m.municipio + ', ' + m.estado; });
    var munValues = topMun.map(function (m) { return m.count; });
    var munColors = topMun.map(function (m) {
      return window.ObservatorioMapa.getSequentialColor(m.count, maxMunCount);
    });

    var munCtx = document.getElementById('chart-municipalities').getContext('2d');
    if (munChart) munChart.destroy();
    munChart = new Chart(munCtx, {
      type: 'bar',
      data: {
        labels: munLabels,
        datasets: [{
          data: munValues,
          backgroundColor: munColors,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 3
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onClick: function (_evt, elements) {
          if (elements && elements.length > 0) {
            var item = topMun[elements[0].index];
            if (item) toggleMunicipioFilter(item.municipio, item.estado);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#151c24',
            borderColor: '#374659',
            borderWidth: 1
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            title: { display: true, text: t('chartXAxisCompanies'), color: '#9aa7b8' },
            ticks: { color: '#9aa7b8', precision: 0 },
            grid: { color: '#222b38' }
          },
          y: {
            ticks: { color: '#e6edf3', font: { size: 11 } },
            grid: { display: false }
          }
        }
      }
    });

    var progLabels = agg.progList.map(function (p) { return getProgramShortLabel(p.program); });
    var progValues = agg.progList.map(function (p) { return p.count; });
    var progCtx = document.getElementById('chart-programs').getContext('2d');
    if (progChart) progChart.destroy();
    progChart = new Chart(progCtx, {
      type: 'bar',
      data: {
        labels: progLabels,
        datasets: [{
          data: progValues,
          backgroundColor: '#40916c',
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 3
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onClick: function (_evt, elements) {
          if (elements && elements.length > 0) {
            var progItem = agg.progList[elements[0].index];
            if (progItem) {
              var sel = document.getElementById('filter-prog');
              sel.value = sel.value === progItem.program ? '' : progItem.program;
              applyFilters();
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#151c24',
            borderColor: '#374659',
            borderWidth: 1,
            callbacks: {
              title: function (items) {
                var idx = items[0].dataIndex;
                return agg.progList[idx] ? agg.progList[idx].program : '';
              },
              afterBody: function (items) {
                var idx = items[0].dataIndex;
                var code = agg.progList[idx] ? agg.progList[idx].program : '';
                return code ? ['', getProgramFullDesc(code)] : [];
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            title: { display: true, text: t('chartXAxisCompanies'), color: '#9aa7b8' },
            ticks: { color: '#9aa7b8', precision: 0 },
            grid: { color: '#222b38' }
          },
          y: {
            ticks: { color: '#e6edf3', font: { size: 11 } },
            grid: { display: false }
          }
        }
      }
    });

    // Gráfica por año de designación
    var yearLabels = agg.yearList.map(function (y) { return y.year; });
    var yearValues = agg.yearList.map(function (y) { return y.count; });
    var yearCtx = document.getElementById('chart-years').getContext('2d');
    if (yearChart) yearChart.destroy();
    yearChart = new Chart(yearCtx, {
      type: 'bar',
      data: {
        labels: yearLabels,
        datasets: [{
          data: yearValues,
          backgroundColor: '#52b788',
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: function (_evt, elements) {
          if (elements && elements.length > 0) {
            var yItem = agg.yearList[elements[0].index];
            if (yItem) {
              var sel = document.getElementById('filter-year');
              sel.value = sel.value === yItem.year ? '' : yItem.year;
              applyFilters();
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#151c24',
            borderColor: '#374659',
            borderWidth: 1
          }
        },
        scales: {
          x: {
            ticks: { color: '#9aa7b8' },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: t('chartXAxisCompanies'), color: '#9aa7b8' },
            ticks: { color: '#9aa7b8', precision: 0 },
            grid: { color: '#222b38' }
          }
        }
      }
    });
  }

  function renderProgramGlossary(progList) {
    var el = document.getElementById('program-glossary');
    if (!el) return;
    var lang = getLang();
    var knownCodes = Object.keys(PROGRAM_INFO);
    var itemsHtml = knownCodes.map(function (code) {
      var desc = lang === 'en' ? PROGRAM_INFO[code].descEn : PROGRAM_INFO[code].descEs;
      return '<li><strong class="mono">' + escapeHtml(code) + '</strong>: ' + escapeHtml(desc) + '</li>';
    }).join('');

    var unknownCodes = (progList || [])
      .map(function (p) { return p.program; })
      .filter(function (c) { return !PROGRAM_INFO[c]; });
    var unknownHtml = unknownCodes.length
      ? '<li><strong class="mono">' + escapeHtml(unknownCodes.join(', ')) + '</strong>: ' + escapeHtml(t('progSeeOfac')) + ' (<a href="https://ofac.treasury.gov/" target="_blank" rel="noopener noreferrer">ofac.treasury.gov</a>)</li>'
      : '';

    el.innerHTML =
      '<strong>' + escapeHtml(t('progGlossaryTitle')) + '</strong>' +
      '<ul>' + itemsHtml + unknownHtml + '</ul>' +
      '<div style="margin-top:6px;">' + escapeHtml(t('progGlossaryOther')) + ' <a href="https://ofac.treasury.gov/" target="_blank" rel="noopener noreferrer">https://ofac.treasury.gov/</a>.</div>';
  }

  function renderTable() {
    var tbody = document.getElementById('ofac-tbody');
    var countEl = document.getElementById('results-count');
    countEl.textContent = t('resultsShowing', {
      shown: filteredEntities.length,
      total: allEntities.length
    });

    if (filteredEntities.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7">' + escapeHtml(t('emptyTable')) + '</td></tr>';
      return;
    }

    var rowsHtml = filteredEntities.map(function (ent) {
      var munSeen = {};
      var munLabels = [];
      (ent.locations || []).forEach(function (l) {
        var lbl = l.cve_mun ? (l.municipio + ' [' + l.cve_mun + ']') : l.municipio;
        if (!munSeen[lbl]) {
          munSeen[lbl] = true;
          munLabels.push(lbl);
        }
      });

      var rawSeen = {};
      var rawLabels = [];
      (ent.locations || []).forEach(function (l) {
        var r = l.cityStateRaw || '—';
        if (!rawSeen[r]) {
          rawSeen[r] = true;
          rawLabels.push(r);
        }
      });

      var progTags = (ent.programs || []).map(function (p) {
        return '<span class="tag">' + escapeHtml(p) + '</span>';
      }).join('');

      return '<tr>' +
        '<td><strong>' + escapeHtml(ent.name) + '</strong></td>' +
        '<td>' + escapeHtml(munLabels.join(' · ')) + '</td>' +
        '<td>' + escapeHtml((ent.states || []).join(' · ')) + '</td>' +
        '<td><div class="tag-list">' + (progTags || '—') + '</div></td>' +
        '<td class="mono">' + escapeHtml(ent.designationYear || '—') + '</td>' +
        '<td class="raw-text">' + escapeHtml(rawLabels.join(' | ')) + '</td>' +
        '<td class="mono">' + escapeHtml(ent.addressCount) + '</td>' +
      '</tr>';
    }).join('');

    tbody.innerHTML = rowsHtml;
  }

  function populateDropdowns() {
    var munSet = {};
    var stateSet = {};
    var progSet = {};
    var yearSet = {};

    allEntities.forEach(function (ent) {
      (ent.municipalities || []).forEach(function (m) { munSet[m] = true; });
      (ent.states || []).forEach(function (s) { stateSet[s] = true; });
      (ent.programs || []).forEach(function (p) { progSet[p] = true; });
      if (ent.designationYear) yearSet[String(ent.designationYear)] = true;
    });

    fillSelect('filter-mun', Object.keys(munSet).sort(function (a, b) {
      if (a === UNIDENTIFIED) return 1;
      if (b === UNIDENTIFIED) return -1;
      return a.localeCompare(b, 'es');
    }));
    fillSelect('filter-state', Object.keys(stateSet).sort(function (a, b) {
      return a.localeCompare(b, 'es');
    }));
    fillSelect('filter-prog', Object.keys(progSet).sort());
    fillSelect('filter-year', Object.keys(yearSet).sort().reverse());
  }

  function fillSelect(id, items) {
    var sel = document.getElementById(id);
    var prev = sel.value;
    var html = '<option value="">' + escapeHtml(t('filterAll')) + '</option>';
    items.forEach(function (val) {
      html += '<option value="' + escapeHtml(val) + '">' + escapeHtml(val) + '</option>';
    });
    sel.innerHTML = html;
    if (prev && items.indexOf(prev) !== -1) sel.value = prev;
  }

  function csvCell(val) {
    var s = String(val == null ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadCsv() {
    var header = ['ent_num', 'name', 'designation_year', 'municipalities', 'cve_mun', 'states', 'programs', 'city_state_raw', 'address_count'];
    var lines = [header.join(',')];
    filteredEntities.forEach(function (ent) {
      var cves = [];
      (ent.locations || []).forEach(function (l) {
        if (l.cve_mun && cves.indexOf(l.cve_mun) === -1) cves.push(l.cve_mun);
      });
      var raws = [];
      (ent.locations || []).forEach(function (l) {
        if (l.cityStateRaw && raws.indexOf(l.cityStateRaw) === -1) raws.push(l.cityStateRaw);
      });
      lines.push([
        csvCell(ent.ent_num),
        csvCell(ent.name),
        csvCell(ent.designationYear || ''),
        csvCell((ent.municipalities || []).join(' | ')),
        csvCell(cves.join(' | ')),
        csvCell((ent.states || []).join(' | ')),
        csvCell((ent.programs || []).join(' | ')),
        csvCell(raws.join(' | ')),
        csvCell(ent.addressCount)
      ].join(','));
    });

    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, 'ofac_mexico_filtrado.csv');
  }

  function downloadJson() {
    var payload = {
      metadata: metadata,
      filteredCount: filteredEntities.length,
      entities: filteredEntities
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, 'ofac_mexico_filtrado.json');
  }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    document.getElementById('search-input').addEventListener('input', applyFilters);
    document.getElementById('filter-mun').addEventListener('change', applyFilters);
    document.getElementById('filter-state').addEventListener('change', applyFilters);
    document.getElementById('filter-prog').addEventListener('change', applyFilters);
    document.getElementById('filter-year').addEventListener('change', applyFilters);

    document.getElementById('btn-clear').addEventListener('click', function () {
      document.getElementById('search-input').value = '';
      document.getElementById('filter-mun').value = '';
      document.getElementById('filter-state').value = '';
      document.getElementById('filter-prog').value = '';
      document.getElementById('filter-year').value = '';
      if (mapInstance) mapInstance.resetView();
      applyFilters();
    });

    document.getElementById('btn-csv').addEventListener('click', downloadCsv);
    document.getElementById('btn-json').addEventListener('click', downloadJson);

    document.querySelectorAll('[data-map-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-map-mode');
        if (mode !== 'polygons' && mode !== 'circles') return;
        mapMode = mode;
        document.querySelectorAll('[data-map-mode]').forEach(function (b) {
          var isAct = b.getAttribute('data-map-mode') === mapMode;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-pressed', String(isAct));
        });
        var agg = computeAggregations(filteredEntities, getActiveFilters());
        renderMap(agg);
      });
    });

    document.querySelectorAll('th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-sort');
        if (sortState.key === key) {
          sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
        } else {
          sortState.key = key;
          sortState.dir = 'asc';
        }
        sortEntities();
        renderTable();
      });
    });

    if (window.ObservatorioI18n) {
      window.ObservatorioI18n.onChange(function () {
        populateDropdowns();
        applyFilters();
      });
    }
  }

  function init() {
    bindEvents();
    Promise.all([
      fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
      fetch(MUN_GEO_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(STATES_GEO_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ])
      .then(function (results) {
        var data = results[0];
        munGeojson = results[1];
        statesGeojson = results[2];
        metadata = data.metadata || {};
        allEntities = data.entities || [];
        document.getElementById('cutoff-date').textContent = metadata.cutoffDate || '—';
        populateDropdowns();
        applyFilters();
      })
      .catch(function (err) {
        console.error(err);
        document.getElementById('ofac-tbody').innerHTML =
          '<tr><td colspan="7">' + escapeHtml(t('errorLoading')) + '</td></tr>';
        document.getElementById('results-count').textContent = t('errorLoading');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
