# Observatorio de mercados ilícitos y criminalidad en México

Sitio web: **https://anggelps.github.io/Observatorio-Mx/**

> [!NOTE]
> Sitio en construcción — Versión 1 centrada en empresas y organizaciones en México sancionadas por la OFAC (EE. UU.).

---

## Contexto

Este es un observatorio de mercados ilícitos y criminalidad en México. Se trata de un sitio estático en GitHub Pages. El objetivo de este ejercicio es tener información para el análisis espacial de delitos de alto impacto y observar las distintas formas de gobernanza criminal ante la evolución (dígase capacidad de adaptación) del crimen organizado en México a nivel municipal.

Si bien las distintas bases de datos contienen información para distintos periodos de tiempo, en lo general cumplen con el periodo que va de 2016 a 2023. Las bases de datos utilizadas aquí son bases de datos que provienen principalmente de tres fuentes: oficiales publicadas en repositorios y bases de datos, oficiales obtenidas mediante solicitudes de transparencia, y privadas (obtenidas mediante distintos métodos como LLM).

El sitio contiene información acerca de distintos mercados negros de gran valor económico para el crimen organizado, como son: narcotráfico, robo o introducción de hidrocarburos, mejor conocido como huachicol (en todas sus formas), tráfico de migrantes, empresas señaladas por la OFAC, asesinato de policías, entre otros mercados negros y delitos, considerados por especialistas en la materia, como determinantes para la operación del crimen organizado.

---

## Secciones del observatorio

| Sección | Estado | Ruta |
| --- | --- | --- |
| Empresas y organizaciones en México sancionadas por OFAC (EE. UU.) | Disponible | `secciones/ofac/` |
| Extracción ilegal de hidrocarburos (huachicol tradicional) | Próximamente | — |
| Sitios de hospedaje de migrantes | Próximamente | — |
| Homicidios | Próximamente | — |
| Asesinato de policías | Próximamente | — |
| Más temas en construcción | En expansión | — |
| Contribuir con datos (aportes moderados) | Disponible | `contribuir/` |

---

## Fuentes de datos y notas metodológicas

- **OFAC (Departamento del Tesoro de EE. UU. / U.S. Department of the Treasury)**:
  - Archivos oficiales `sdn.csv` y `add.csv` (`https://www.treasury.gov/ofac/downloads/`).
  - Se conservan únicamente empresas u organizaciones (`SDN_Type = "-0-"`) con al menos un domicilio en México (`Country = Mexico`).
  - **Nota legal:** *Aparecer en la lista OFAC no equivale a una condena penal en México.*
- **INEGI (Catálogo Único de Claves Geoestadísticas / Marco Geoestadístico)**:
  - Se utiliza el catálogo oficial de municipios y localidades (`CVE_ENT + CVE_MUN`) para asignar la clave municipal de 5 dígitos (`cve_mun`) y las coordenadas de centroide municipal en `data/geo/municipios_inegi.json`.
  - No se deduce la alcaldía de Ciudad de México a partir de la colonia; solo se asigna si aparece explícita en `City_State_Postal` o precedida de `Alcaldía` / `Delegación` / `Del.` en `Address`.
  - `"Mexico"` a secas en el campo de estado no se asigna a `Estado de México`.
- **Mapas base**: Leaflet con mosaicos estándar de **OpenStreetMap** y atribución `© OpenStreetMap contributors` (sin API key, oscurecidos mediante filtro CSS).
- **Trazabilidad e histórico**:
  - `data/raw/` conserva únicamente los registros originales de México sin limpiar (`sdn_mexico_raw.csv`, `add_mexico_raw.csv` y `metadata.json`), sin subir los CSV completos de OFAC ni el catálogo completo de localidades.
  - `data/ofac_mexico.json` contiene la versión más reciente procesada para la web.
  - `data/ofac/historico/AAAA-MM-DD.json` guarda una copia fechada de cada corrida.

---

## Formato común para secciones municipales (formato largo)

Para incorporar futuras secciones municipales y nuevas series anuales sin modificar el código base del sitio, los conjuntos tabulares seguirán un esquema en **formato largo**:

```text
cve_mun,municipio,estado,año,variable,valor,fuente,fecha_de_corte
```

- `cve_mun`: clave municipal oficial INEGI de 5 dígitos (`CVE_ENT + CVE_MUN`, p. ej. `25006`).
- `municipio`: nombre oficial del municipio (INEGI).
- `estado`: nombre oficial de la entidad federativa.
- `año`: año de referencia del dato (ej. `2016`–`2023` o subsecuentes).
- `variable`: identificador de la variable (ej. `tomas_clandestinas`, `homicidios_dolosos`).
- `valor`: valor numérico agregado a nivel municipal y anual.
- `fuente`: referencia verificable del dato.
- `fecha_de_corte`: fecha de descarga o corte en formato `AAAA-MM-DD`.

---

## Cómo usar

1. **Explorar el observatorio**: abre https://anggelps.github.io/Observatorio-Mx/ (o sirve la carpeta raíz con cualquier servidor estático local). Usa el selector **`ES | EN`** en el encabezado para cambiar de idioma.
2. **Actualizar los datos de OFAC (Windows PowerShell)**:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\update_ofac.ps1
   ```
   El script descarga temporalmente `sdn.csv` y `add.csv`, consulta el catálogo oficial del INEGI, actualiza `data/ofac_mexico.json`, crea la copia en `data/ofac/historico/AAAA-MM-DD.json`, actualiza `data/geo/municipios_inegi.json` y guarda los registros crudos de México en `data/raw/`.
3. **Aportar datos (moderado)**: consulta la página `contribuir/` o abre un Issue usando la plantilla `.github/ISSUE_TEMPLATE/aporte-de-datos.yml`. Solo se aceptan datos agregados por municipio y año con fuente verificable (sin datos personales ni nombres de personas físicas).
4. **Agregar una nueva sección**: crea una carpeta en `secciones/<tema>/`, reutiliza `js/mapa.js` (círculos proporcionales o mapa coroplético por `cve_mun`), registra la tarjeta en `js/sections.js` y añade los textos en `js/i18n.js`.

---

## English Summary

**Observatory of Illicit Markets and Crime in Mexico** is a 100% static, bilingual (`ES | EN`), \$0-cost web observatory hosted on GitHub Pages at https://anggelps.github.io/Observatorio-Mx/. It supports municipal-level spatial analysis of high-impact crimes and criminal governance in Mexico (primarily 2016–2023) using official repositories, transparency requests, and private datasets.

Version 1 launches with the **OFAC-sanctioned companies and organizations in Mexico** section (`secciones/ofac/`), featuring a reusable Leaflet municipal map (`js/mapa.js`) with a shared sequential color scale, dynamic descriptive statistics, interactive Chart.js charts, multi-filter search, CSV/JSON export, INEGI 5-digit municipal codes (`data/geo/municipios_inegi.json`), dated snapshots (`data/ofac/historico/`), and a moderated GitHub Issues contribution workflow (`contribuir/`). Being on the OFAC list does not amount to a criminal conviction in Mexico.
