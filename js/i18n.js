(function () {
  var STORAGE_KEY = 'observatorio_mx_lang';

  var TRANSLATIONS = {
    es: {
      siteTitle: 'Observatorio de mercados ilícitos y criminalidad en México',
      siteShort: 'Observatorio Mx',
      navHome: 'Inicio',
      navOfac: 'OFAC',
      navContribute: 'Contribuir',
      constructionBanner: 'Sitio en construcción — Versión 1: datos municipales de empresas y organizaciones en México sancionadas por OFAC.',
      homeTitle: 'Observatorio de mercados ilícitos y criminalidad en México',
      homeLead: 'Repositorio abierto para el análisis espacial de delitos de alto impacto y formas de gobernanza criminal a nivel municipal en México (2016–2023), integrando fuentes oficiales, solicitudes de transparencia y bases privadas.',
      homeSectionsHeading: 'Secciones del observatorio',
      badgeAvailable: 'Disponible',
      badgeSoon: 'Próximamente',
      badgeExpanding: 'En construcción',
      cardOpen: 'Explorar sección →',
      cardSoonHint: 'Base de datos en preparación',
      cardContributeCta: '¿Tienes datos verificables? →',
      secOfacTitle: 'Empresas y organizaciones en México sancionadas por OFAC (EE. UU.)',
      secOfacDesc: 'Análisis municipal, mapa interactivo, estadística descriptiva y buscador de empresas y organizaciones con domicilio en México sancionadas por el Departamento del Tesoro de EE. UU.',
      secHuachicolTitle: 'Extracción ilegal de hidrocarburos (huachicol tradicional)',
      secHuachicolDesc: 'Registros municipales de tomas clandestinas y robo de hidrocarburos para el análisis de mercados ilícitos energéticos.',
      secMigrantesTitle: 'Sitios de hospedaje de migrantes',
      secMigrantesDesc: 'Conteos municipales de sitios que alojaron a personas migrantes (2016–2023). Se presentará solo información agregada, sin nombres ni domicilios.',
      secHomicidiosTitle: 'Homicidios',
      secHomicidiosDesc: 'Series municipales de homicidios dolosos para contrastar dinámicas territoriales de violencia letal.',
      secPoliciasTitle: 'Asesinato de policías',
      secPoliciasDesc: 'Registros municipales de agresiones letales contra elementos policiales como indicador de confrontación armada.',
      secMoreTitle: 'Más temas en construcción',
      secMoreDesc: 'El observatorio irá incorporando gradualmente otros mercados ilícitos y delitos determinantes para la operación del crimen organizado a nivel municipal.',
      footerLeft: 'Observatorio de mercados ilícitos y criminalidad en México · Sitio estático en GitHub Pages',
      footerRight: 'Código abierto · Costo $0',

      // OFAC page
      ofacBreadcrumb: 'Empresas y organizaciones sancionadas (OFAC)',
      ofacTitle: 'Empresas y organizaciones en México sancionadas por OFAC (EE. UU.)',
      ofacLegalLabel: 'Aviso legal:',
      ofacLegalText: 'Aparecer en la lista OFAC no equivale a una condena penal en México.',
      ofacSourceLabel: 'Fuentes:',
      ofacSourceText: 'OFAC, Departamento del Tesoro de EE. UU. · Catálogo municipal y de localidades: INEGI (AGEEML / Marco Geoestadístico).',
      ofacCutoffLabel: 'Fecha de corte:',
      statsTitle: 'Estadística descriptiva',
      statsSubtitle: 'Se recalcula automáticamente con los filtros activos',
      statTotalCompanies: 'Total de empresas',
      statTotalCompaniesSub: 'Empresas u organizaciones únicas (ent_num)',
      statMunicipalities: 'Municipios con presencia',
      statMunicipalitiesSub: 'Municipios identificados con clave INEGI',
      statMean: 'Media por municipio',
      statMeanSub: 'Entre municipios con al menos una empresa',
      statMedian: 'Mediana por municipio',
      statMedianSub: 'Entre municipios con al menos una empresa',
      statMax: 'Municipio con el máximo',
      statConcentration: 'Concentración Top 5',
      statConcentrationSub: '% de empresas con presencia en los 5 municipios principales',
      statUnidentified: 'Sin municipio identificado',
      statUnidentifiedSub: 'Registros de domicilio sin municipio asignable',
      statTopPrograms: 'Programas más frecuentes:',
      mapTitle: 'Mapa municipal de presencia (OFAC)',
      mapSubtitle: 'Pasa el cursor para ver detalles; haz clic en un municipio para filtrar la tabla',
      mapModePolygons: 'Polígonos',
      mapModeCircles: 'Círculos',
      mapLegendTitle: 'Empresas por municipio (escala secuencial):',
      mapNoCoords: 'Sin municipios identificados para ubicar en el mapa con los filtros actuales.',
      popupMunicipality: 'Municipio',
      popupState: 'Estado',
      popupInegi: 'Clave INEGI',
      popupCompanies: 'Empresas',
      popupClickHint: 'Clic en el círculo para filtrar/quitar filtro',
      chartMunTitle: 'Conteo por municipio (Top 20)',
      chartMunNote: 'Cada empresa cuenta una vez por municipio donde tenga al menos un domicilio; una empresa puede contabilizarse en más de un municipio o programa.',
      chartProgTitle: 'Conteo por programa de sanción',
      chartProgNote: 'Cuando una empresa tiene múltiples programas, cada uno se cuenta por separado; una empresa puede contabilizarse en más de un municipio o programa.',
      chartYearTitle: 'Empresas designadas por año',
      chartYearNote: 'Año de inclusión en la lista OFAC (sdn_advanced.xml), no el año de los hechos. Clic en una barra para filtrar.',
      chartXAxisCompanies: 'Número de empresas',
      chartClickHint: 'Clic en una barra para filtrar',
      progSeeOfac: 'ver OFAC',
      progGlossaryTitle: 'Significado de los programas de sanción:',
      progGlossaryOther: 'Para cualquier otro código no listado, ver OFAC en',
      tableTitle: 'Listado de empresas y organizaciones',
      searchLabel: 'Buscar',
      searchPlaceholder: 'Nombre, municipio, estado, programa o texto original...',
      filterMunLabel: 'Municipio',
      filterStateLabel: 'Estado',
      filterProgLabel: 'Programa',
      filterYearLabel: 'Año de designación',
      filterAll: 'Todos',
      btnClearFilters: 'Limpiar filtros',
      btnDownloadCsv: 'Descargar CSV filtrado',
      btnDownloadJson: 'Descargar JSON',
      colName: 'Empresa u organización',
      colYear: 'Año de designación',
      colMun: 'Municipio(s) [INEGI]',
      colState: 'Estado(s)',
      colProg: 'Programa(s)',
      colRaw: 'Ciudad/Estado original (OFAC)',
      colAddresses: 'Domicilios MX',
      resultsShowing: 'Mostrando {shown} de {total} empresas',
      emptyTable: 'No se encontraron empresas con los filtros seleccionados.',
      loadingData: 'Cargando datos...',
      errorLoading: 'No se pudieron cargar los datos de OFAC.',

      // Contribute page
      contributeTitle: 'Contribuir con datos al observatorio',
      contributeLead: 'Este sitio es 100% estático y nadie puede escribir directamente en la base de datos. Todas las contribuciones pasan por un proceso de revisión y moderación antes de incorporarse.',
      contributeRulesTitle: 'Criterios obligatorios para aportar información',
      contributeRule1: 'Los datos deben estar agregados por municipio (idealmente con clave INEGI de 5 dígitos) y año.',
      contributeRule2: 'Toda aportación debe incluir una fuente verificable (enlace oficial, solicitud de transparencia o documento público).',
      contributeRule3: 'No se aceptan datos personales ni nombres de personas físicas.',
      contributeRule4: 'Todas las propuestas se revisan manualmente vía GitHub Issues antes de integrarse al repositorio.',
      contributeBtn: 'Enviar aporte mediante GitHub Issues →',
      contributeFormatTitle: 'Formato común esperado (formato largo municipal)',
      contributeFormatDesc: 'Las secciones municipales futuras utilizan un esquema tabular uniforme para facilitar la integración de nuevas series anuales sin modificar el código del sitio:'
    },
    en: {
      siteTitle: 'Observatory of Illicit Markets and Crime in Mexico',
      siteShort: 'Observatory Mx',
      navHome: 'Home',
      navOfac: 'OFAC',
      navContribute: 'Contribute',
      constructionBanner: 'Under construction — Version 1: municipal data on companies and organizations in Mexico sanctioned by OFAC.',
      homeTitle: 'Observatory of Illicit Markets and Crime in Mexico',
      homeLead: 'Open repository for spatial analysis of high-impact crimes and forms of criminal governance at the municipal level in Mexico (2016–2023), integrating official repositories, transparency requests, and private datasets.',
      homeSectionsHeading: 'Observatory sections',
      badgeAvailable: 'Available',
      badgeSoon: 'Coming soon',
      badgeExpanding: 'Under construction',
      cardOpen: 'Explore section →',
      cardSoonHint: 'Dataset in preparation',
      cardContributeCta: 'Have verifiable data? →',
      secOfacTitle: 'Companies and organizations in Mexico sanctioned by OFAC (U.S.)',
      secOfacDesc: 'Municipal-level analysis, interactive map, descriptive statistics, and searchable directory of companies and organizations in Mexico sanctioned by the U.S. Department of the Treasury.',
      secHuachicolTitle: 'Illegal hydrocarbon extraction (traditional huachicol)',
      secHuachicolDesc: 'Municipal records of illegal pipeline taps and fuel theft for analyzing illicit energy markets.',
      secMigrantesTitle: 'Migrant lodging sites',
      secMigrantesDesc: 'Municipal counts of sites that housed migrants (2016–2023). Only aggregated information will be shown, without names or addresses.',
      secHomicidiosTitle: 'Homicides',
      secHomicidiosDesc: 'Municipal homicide series to contrast territorial dynamics of lethal violence.',
      secPoliciasTitle: 'Police officer killings',
      secPoliciasDesc: 'Municipal records of lethal attacks against police officers as an indicator of armed confrontation.',
      secMoreTitle: 'More topics under construction',
      secMoreDesc: 'The observatory will progressively incorporate additional illicit markets and crimes considered key to organized crime operations at the municipal level.',
      footerLeft: 'Observatory of Illicit Markets and Crime in Mexico · Static site on GitHub Pages',
      footerRight: 'Open source · $0 cost',

      // OFAC page
      ofacBreadcrumb: 'Sanctioned companies & organizations (OFAC)',
      ofacTitle: 'Companies and organizations in Mexico sanctioned by OFAC (U.S.)',
      ofacLegalLabel: 'Legal notice:',
      ofacLegalText: 'Being on the OFAC list does not amount to a criminal conviction in Mexico.',
      ofacSourceLabel: 'Sources:',
      ofacSourceText: 'OFAC, U.S. Department of the Treasury · Municipal & locality catalog: INEGI (AGEEML / Geostatistical Framework).',
      ofacCutoffLabel: 'Cutoff date:',
      statsTitle: 'Descriptive statistics',
      statsSubtitle: 'Recalculates automatically with active filters',
      statTotalCompanies: 'Total companies',
      statTotalCompaniesSub: 'Unique companies or organizations (ent_num)',
      statMunicipalities: 'Municipalities with presence',
      statMunicipalitiesSub: 'Identified municipalities with INEGI code',
      statMean: 'Mean per municipality',
      statMeanSub: 'Among municipalities with at least one company',
      statMedian: 'Median per municipality',
      statMedianSub: 'Among municipalities with at least one company',
      statMax: 'Municipality with maximum',
      statConcentration: 'Top 5 concentration',
      statConcentrationSub: '% of companies present in the top 5 municipalities',
      statUnidentified: 'Unidentified municipality',
      statUnidentifiedSub: 'Address records without an assignable municipality',
      statTopPrograms: 'Most frequent programs:',
      mapTitle: 'Municipal presence map (OFAC)',
      mapSubtitle: 'Hover for details; click a municipality to filter the table',
      mapModePolygons: 'Polygons',
      mapModeCircles: 'Circles',
      mapLegendTitle: 'Companies per municipality (sequential scale):',
      mapNoCoords: 'No identified municipalities to display on the map with current filters.',
      popupMunicipality: 'Municipality',
      popupState: 'State',
      popupInegi: 'INEGI Code',
      popupCompanies: 'Companies',
      popupClickHint: 'Click circle to toggle filter',
      chartMunTitle: 'Count by municipality (Top 20)',
      chartMunNote: 'Each company is counted once per municipality where it has at least one address; a company may be counted in more than one municipality or program.',
      chartProgTitle: 'Count by sanction program',
      chartProgNote: 'When a company has multiple programs, each is counted separately; a company may be counted in more than one municipality or program.',
      chartYearTitle: 'Companies designated by year',
      chartYearNote: 'Year of inclusion on the OFAC list (sdn_advanced.xml), not the year of underlying events. Click a bar to filter.',
      chartXAxisCompanies: 'Number of companies',
      chartClickHint: 'Click a bar to filter',
      progSeeOfac: 'see OFAC',
      progGlossaryTitle: 'Sanction program definitions:',
      progGlossaryOther: 'For any other unlisted code, see OFAC at',
      tableTitle: 'Directory of companies and organizations',
      searchLabel: 'Search',
      searchPlaceholder: 'Name, municipality, state, program, or raw text...',
      filterMunLabel: 'Municipality',
      filterStateLabel: 'State',
      filterProgLabel: 'Program',
      filterYearLabel: 'Designation year',
      filterAll: 'All',
      btnClearFilters: 'Clear filters',
      btnDownloadCsv: 'Download filtered CSV',
      btnDownloadJson: 'Download JSON',
      colName: 'Company or organization',
      colYear: 'Designation year',
      colMun: 'Municipality(ies) [INEGI]',
      colState: 'State(s)',
      colProg: 'Program(s)',
      colRaw: 'Original City/State (OFAC)',
      colAddresses: 'MX Addresses',
      resultsShowing: 'Showing {shown} of {total} companies',
      emptyTable: 'No companies found with the selected filters.',
      loadingData: 'Loading data...',
      errorLoading: 'Failed to load OFAC data.',

      // Contribute page
      contributeTitle: 'Contribute data to the observatory',
      contributeLead: 'This site is 100% static and nobody can write directly to the database. All contributions go through a review and moderation process before being incorporated.',
      contributeRulesTitle: 'Mandatory criteria for data submissions',
      contributeRule1: 'Data must be aggregated by municipality (ideally with the 5-digit INEGI code) and year.',
      contributeRule2: 'Every submission must include a verifiable source (official link, transparency request, or public document).',
      contributeRule3: 'Personal data and names of natural persons are not accepted.',
      contributeRule4: 'All proposals are manually reviewed via GitHub Issues before being merged into the repository.',
      contributeBtn: 'Submit contribution via GitHub Issues →',
      contributeFormatTitle: 'Expected common schema (municipal long format)',
      contributeFormatDesc: 'Future municipal sections use a uniform tabular schema so new annual series can be added without changing site code:'
    }
  };

  function safeGetLang() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'es' || saved === 'en') return saved;
    } catch (e) {
      // localStorage unavailable: fallback silently to Spanish
    }
    return 'es';
  }

  function safeSetLang(lang) {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      // Ignore storage errors
    }
  }

  var currentLang = safeGetLang();
  var listeners = [];

  function t(key, vars) {
    var dict = TRANSLATIONS[currentLang] || TRANSLATIONS.es;
    var text = dict[key] !== undefined ? dict[key] : (TRANSLATIONS.es[key] || key);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        text = text.replace('{' + k + '}', String(vars[k]));
      });
    }
    return text;
  }

  function applyDom() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key));
    });
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      var bLang = btn.getAttribute('data-lang');
      btn.classList.toggle('active', bLang === currentLang);
      btn.setAttribute('aria-pressed', String(bLang === currentLang));
    });
  }

  function setLang(lang) {
    if (lang !== 'es' && lang !== 'en') return;
    currentLang = lang;
    safeSetLang(lang);
    applyDom();
    listeners.forEach(function (fn) {
      try { fn(currentLang); } catch (e) { /* noop */ }
    });
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function init() {
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLang(btn.getAttribute('data-lang'));
      });
    });
    applyDom();
  }

  window.ObservatorioI18n = {
    t: t,
    getLang: function () { return currentLang; },
    setLang: setLang,
    onChange: onChange,
    applyDom: applyDom,
    init: init
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
