<#
.SYNOPSIS
    Descarga y procesa datos de OFAC (sdn.csv y add.csv) y el catálogo municipal/localidades del INEGI
    para el Observatorio de mercados ilícitos y criminalidad en México.
.DESCRIPTION
    Compatible con Windows PowerShell 5.1.
    - Descarga temporalmente sdn.csv y add.csv (Windows-1252, sin encabezados, nulos "-0-").
    - Filtra entidades (SDN_Type = "-0-") con al menos un domicilio en Mexico.
    - Descarga los municipios de México (con centroide lat/lng) desde INEGI wscatgeo v2.
    - Resuelve ciudad -> municipio con clave INEGI de 5 dígitos (cve_mun = CVE_ENT + CVE_MUN).
    - Guarda trazabilidad cruda de México en data/raw/, catálogo municipal completo en data/geo/municipios_inegi.json,
      versión reciente en data/ofac_mexico.json y copia fechada en data/ofac/historico/AAAA-MM-DD.json.
#>

[CmdletBinding()]
param(
    [string]$LocalSdnAdvancedXml = ''
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RepoRoot = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $RepoRoot 'data'
$RawDir = Join-Path $DataDir 'raw'
$GeoDir = Join-Path $DataDir 'geo'
$HistDir = Join-Path $DataDir 'ofac\historico'

foreach ($d in @($DataDir, $RawDir, $GeoDir, $HistDir)) {
    if (-not (Test-Path $d)) {
        New-Item -ItemType Directory -Path $d -Force | Out-Null
    }
}

$SdnUrl = 'https://www.treasury.gov/ofac/downloads/sdn.csv'
$AddUrl = 'https://www.treasury.gov/ofac/downloads/add.csv'
$SdnAdvUrl = 'https://www.treasury.gov/ofac/downloads/sanctions/1.0/sdn_advanced.xml'
$InegiMgeeUrl = 'https://gaia.inegi.org.mx/wscatgeo/v2/mgee/'
$InegiGeoMgemBase = 'https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgem/'
$InegiLocSearchBase = 'https://gaia.inegi.org.mx/wscatgeo/v2/localidades/buscar/'

$TempDir = Join-Path $env:TEMP ("ofac_mx_" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $TempDir -Force | Out-Null
$TmpSdn = Join-Path $TempDir 'sdn.csv'
$TmpAdd = Join-Path $TempDir 'add.csv'

function Remove-Accents {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return '' }
    $norm = $Text.Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $norm.ToCharArray()) {
        $cat = [System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch)
        if ($cat -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) {
            [void]$sb.Append($ch)
        }
    }
    return $sb.ToString().Normalize([System.Text.NormalizationForm]::FormC)
}

function Normalize-Key {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return '' }
    $t = (Remove-Accents $Text).ToLowerInvariant().Trim()
    $t = $t -replace '[^\p{L}\p{N}\s]', ' '
    $t = $t -replace '\s+', ' '
    return $t.Trim()
}

function Test-PointInRing {
    param([double]$X, [double]$Y, $Ring)
    $inside = $false
    $j = $Ring.Count - 1
    for ($i = 0; $i -lt $Ring.Count; $i++) {
        $xi = [double]$Ring[$i][0]; $yi = [double]$Ring[$i][1]
        $xj = [double]$Ring[$j][0]; $yj = [double]$Ring[$j][1]
        $denom = ($yj - $yi)
        if ([Math]::Abs($denom) -lt 1e-18) { $denom = 1e-18 }
        $intersect = (($yi -gt $Y) -ne ($yj -gt $Y)) -and ($X -lt ($xj - $xi) * ($Y - $yi) / $denom + $xi)
        if ($intersect) { $inside = -not $inside }
        $j = $i
    }
    return $inside
}

function Test-PointInGeom {
    param([double]$Lng, [double]$Lat, $Geometry)
    if ($Geometry.type -eq 'Polygon') {
        return (Test-PointInRing -X $Lng -Y $Lat -Ring $Geometry.coordinates[0])
    } elseif ($Geometry.type -eq 'MultiPolygon') {
        foreach ($p in $Geometry.coordinates) {
            if (Test-PointInRing -X $Lng -Y $Lat -Ring $p[0]) { return $true }
        }
    }
    return $false
}

function Get-InteriorScanlinePoint {
    param($Ring)
    $minY = [double]::PositiveInfinity; $maxY = [double]::NegativeInfinity
    foreach ($pt in $Ring) {
        $y = [double]$pt[1]
        if ($y -lt $minY) { $minY = $y }
        if ($y -gt $maxY) { $maxY = $y }
    }
    $midY = ($minY + $maxY) * 0.5
    $xs = New-Object System.Collections.Generic.List[double]
    $j = $Ring.Count - 1
    for ($i = 0; $i -lt $Ring.Count; $i++) {
        $x0 = [double]$Ring[$i][0]; $y0 = [double]$Ring[$i][1]
        $x1 = [double]$Ring[$j][0]; $y1 = [double]$Ring[$j][1]
        if ((($y0 -le $midY) -and ($y1 -gt $midY)) -or (($y1 -le $midY) -and ($y0 -gt $midY))) {
            $xInt = $x0 + ($midY - $y0) * ($x1 - $x0) / ($y1 - $y0)
            $xs.Add($xInt)
        }
        $j = $i
    }
    if ($xs.Count -ge 2) {
        $xs.Sort()
        $bestW = -1.0; $bestX = ($xs[0] + $xs[1]) * 0.5
        for ($k = 0; $k -lt ($xs.Count - 1); $k += 2) {
            $w = $xs[$k + 1] - $xs[$k]
            if ($w -gt $bestW) { $bestW = $w; $bestX = ($xs[$k] + $xs[$k + 1]) * 0.5 }
        }
        return @{ lat = [Math]::Round($midY, 6); lng = [Math]::Round($bestX, 6) }
    }
    return $null
}

function Get-PolygonCentroid {
    param($Geometry)
    # Calcula el centroide aproximado del anillo exterior principal y garantiza que caiga dentro del polígono
    $ring = $null
    if ($Geometry.type -eq 'Polygon') {
        $ring = $Geometry.coordinates[0]
    } elseif ($Geometry.type -eq 'MultiPolygon') {
        $bestCount = -1
        foreach ($poly in $Geometry.coordinates) {
            $outer = $poly[0]
            if ($outer.Count -gt $bestCount) {
                $bestCount = $outer.Count
                $ring = $outer
            }
        }
    }
    if (-not $ring -or $ring.Count -eq 0) { return @{ lat = $null; lng = $null } }

    $area = 0.0
    $cx = 0.0
    $cy = 0.0
    $n = $ring.Count
    for ($i = 0; $i -lt $n; $i++) {
        $j = ($i + 1) % $n
        $x0 = [double]$ring[$i][0]
        $y0 = [double]$ring[$i][1]
        $x1 = [double]$ring[$j][0]
        $y1 = [double]$ring[$j][1]
        $cross = ($x0 * $y1) - ($x1 * $y0)
        $area += $cross
        $cx += ($x0 + $x1) * $cross
        $cy += ($y0 + $y1) * $cross
    }
    $area *= 0.5
    $candLat = $null; $candLng = $null
    if ([Math]::Abs($area) -lt 1e-10) {
        $sumX = 0.0; $sumY = 0.0
        foreach ($pt in $ring) { $sumX += [double]$pt[0]; $sumY += [double]$pt[1] }
        $candLat = [Math]::Round($sumY / $n, 6)
        $candLng = [Math]::Round($sumX / $n, 6)
    } else {
        $candLat = [Math]::Round($cy / (6.0 * $area), 6)
        $candLng = [Math]::Round($cx / (6.0 * $area), 6)
    }
    if (-not (Test-PointInGeom -Lng $candLng -Lat $candLat -Geometry $Geometry)) {
        $scan = Get-InteriorScanlinePoint -Ring $ring
        if ($scan) { return $scan }
    }
    return @{ lat = $candLat; lng = $candLng }
}

try {
    $DownloadUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    $DownloadDate = (Get-Date).ToString('yyyy-MM-dd')

    Write-Host "[1/5] Descargando archivos OFAC..."
    Invoke-WebRequest -Uri $SdnUrl -OutFile $TmpSdn -UseBasicParsing -TimeoutSec 60
    Invoke-WebRequest -Uri $AddUrl -OutFile $TmpAdd -UseBasicParsing -TimeoutSec 60

    Write-Host "[2/5] Descargando catálogo municipal oficial INEGI (32 entidades)..."
    $StatesResp = Invoke-RestMethod -Uri $InegiMgeeUrl -TimeoutSec 30
    $StateNameByCode = @{}
    foreach ($st in $StatesResp.datos) {
        $StateNameByCode[$st.cve_ent] = $st.nomgeo
    }

    # Normalización de nombres oficiales de estados INEGI (32 entidades)
    $OfficialStateOverrides = @{
        '09' = 'Ciudad de México'
        '15' = 'Estado de México'
        '16' = 'Michoacán'
        '05' = 'Coahuila'
        '30' = 'Veracruz'
    }
    foreach ($code in @($StateNameByCode.Keys)) {
        if ($OfficialStateOverrides.ContainsKey($code)) {
            $StateNameByCode[$code] = $OfficialStateOverrides[$code]
        }
    }

    $AllMunicipalities = New-Object System.Collections.Generic.List[object]
    $MunByStateAndKey = @{}
    $MunByKeyGlobal = @{}
    $MunByCve = @{}

    foreach ($entCode in ($StateNameByCode.Keys | Sort-Object)) {
        $stName = $StateNameByCode[$entCode]
        $geoResp = Invoke-RestMethod -Uri ($InegiGeoMgemBase + $entCode) -TimeoutSec 30
        foreach ($feat in $geoResp.features) {
            $p = $feat.properties
            $cveMun = $p.cvegeo
            $munName = $p.nomgeo
            $cent = Get-PolygonCentroid -Geometry $feat.geometry
            $obj = [PSCustomObject]@{
                cve_mun   = $cveMun
                municipio = $munName
                estado    = $stName
                lat       = $cent.lat
                lng       = $cent.lng
            }
            $AllMunicipalities.Add($obj)
            $MunByCve[$cveMun] = $obj

            $mKey = Normalize-Key $munName
            $sk = "$entCode|$mKey"
            if (-not $MunByStateAndKey.ContainsKey($sk)) {
                $MunByStateAndKey[$sk] = $obj
            }
            if (-not $MunByKeyGlobal.ContainsKey($mKey)) {
                $MunByKeyGlobal[$mKey] = New-Object System.Collections.Generic.List[object]
            }
            $MunByKeyGlobal[$mKey].Add($obj)
        }
    }

    Write-Host ("   Catálogo municipal INEGI cargado: {0} municipios." -f $AllMunicipalities.Count)
    $GeoOutPath = Join-Path $GeoDir 'municipios_inegi.json'
    $GeoPayload = [PSCustomObject]@{
        source       = 'INEGI - Catálogo Único de Claves Geoestadísticas / Marco Geoestadístico (wscatgeo v2)'
        sourceUrl    = 'https://www.inegi.org.mx/app/ageeml/'
        downloadedAt = $DownloadUtc
        count        = $AllMunicipalities.Count
        municipalities = $AllMunicipalities
    }
    $GeoJson = $GeoPayload | ConvertTo-Json -Depth 4
    [System.IO.File]::WriteAllText($GeoOutPath, $GeoJson, (New-Object System.Text.UTF8Encoding($false)))

    Write-Host "[3/5] Leyendo OFAC en Windows-1252 y filtrando entidades en México..."
    $Enc1252 = [System.Text.Encoding]::GetEncoding(1252)
    $RawSdnLines = [System.IO.File]::ReadAllLines($TmpSdn, $Enc1252)
    $RawAddLines = [System.IO.File]::ReadAllLines($TmpAdd, $Enc1252)

    $AddHeaders = @('ent_num','add_num','address','city_state','country','remarks')
    $SdnHeaders = @('ent_num','name','sdn_type','program','title','call_sign','vess_type','tonnage','grt','vess_flag','vess_owner','remarks')

    $MxAddIndex = New-Object System.Collections.Generic.List[int]
    $MxEntSet = @{}
    for ($i = 0; $i -lt $RawAddLines.Count; $i++) {
        $line = $RawAddLines[$i]
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $row = $line | ConvertFrom-Csv -Header $AddHeaders
        $country = if ($row.country) { $row.country.Trim() } else { '' }
        if ($country -ieq 'Mexico') {
            $eid = $row.ent_num.Trim()
            $MxAddIndex.Add($i)
            $MxEntSet[$eid] = $true
        }
    }

    $MxSdnEntities = New-Object System.Collections.Generic.List[object]
    $MxSdnRawKeep = New-Object System.Collections.Generic.List[string]
    $MxEntityIdSet = @{}

    for ($i = 0; $i -lt $RawSdnLines.Count; $i++) {
        $line = $RawSdnLines[$i]
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $row = $line | ConvertFrom-Csv -Header $SdnHeaders
        $eid = $row.ent_num.Trim()
        if ($MxEntSet.ContainsKey($eid)) {
            $sdnType = if ($row.sdn_type) { $row.sdn_type.Trim() } else { '' }
            if ($sdnType -eq '-0-') {
                $MxSdnEntities.Add($row)
                $MxSdnRawKeep.Add($line)
                $MxEntityIdSet[$eid] = $true
            }
        }
    }

    $MxAddEntities = New-Object System.Collections.Generic.List[object]
    $MxAddRawKeep = New-Object System.Collections.Generic.List[string]
    foreach ($idx in $MxAddIndex) {
        $line = $RawAddLines[$idx]
        $row = $line | ConvertFrom-Csv -Header $AddHeaders
        $eid = $row.ent_num.Trim()
        if ($MxEntityIdSet.ContainsKey($eid)) {
            $MxAddEntities.Add($row)
            $MxAddRawKeep.Add($line)
        }
    }

    # Guardar crudos de México sin limpiar
    [System.IO.File]::WriteAllLines((Join-Path $RawDir 'sdn_mexico_raw.csv'), $MxSdnRawKeep, (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllLines((Join-Path $RawDir 'add_mexico_raw.csv'), $MxAddRawKeep, (New-Object System.Text.UTF8Encoding($false)))

    Write-Host ("   Empresas/organizaciones en México: {0} | Domicilios en México: {1}" -f $MxSdnEntities.Count, $MxAddEntities.Count)

    # Mapa de alias de estado -> clave de entidad (01..32)
    $StateAliasToEnt = @{
        'aguascalientes' = '01'; 'ags' = '01'
        'baja california' = '02'; 'bc' = '02'; 'b c' = '02'; 'baja california norte' = '02'
        'baja california sur' = '03'; 'bcs' = '03'; 'b c s' = '03'
        'campeche' = '04'; 'camp' = '04'
        'coahuila' = '05'; 'coahuila de zaragoza' = '05'; 'coah' = '05'
        'colima' = '06'; 'col' = '06'
        'chiapas' = '07'; 'chis' = '07'
        'chihuahua' = '08'; 'chih' = '08'
        'ciudad de mexico' = '09'; 'cdmx' = '09'; 'distrito federal' = '09'; 'df' = '09'; 'd f' = '09'; 'mexico city' = '09'
        'durango' = '10'; 'dgo' = '10'
        'guanajuato' = '11'; 'gto' = '11'
        'guerrero' = '12'; 'gro' = '12'
        'hidalgo' = '13'; 'hgo' = '13'
        'jalisco' = '14'; 'jal' = '14'
        'estado de mexico' = '15'; 'edo de mexico' = '15'; 'edo mex' = '15'; 'edomex' = '15'; 'state of mexico' = '15'; 'mex' = '15'
        'michoacan' = '16'; 'michoacan de ocampo' = '16'; 'mich' = '16'
        'morelos' = '17'; 'mor' = '17'
        'nayarit' = '18'; 'nay' = '18'
        'nuevo leon' = '19'; 'nl' = '19'; 'n l' = '19'
        'oaxaca' = '20'; 'oax' = '20'
        'puebla' = '21'; 'pue' = '21'
        'queretaro' = '22'; 'qro' = '22'; 'queretaro de arteaga' = '22'
        'quintana roo' = '23'; 'q roo' = '23'; 'qroo' = '23'
        'san luis potosi' = '24'; 'slp' = '24'; 's l p' = '24'
        'sinaloa' = '25'; 'sin' = '25'
        'sonora' = '26'; 'son' = '26'
        'tabasco' = '27'; 'tab' = '27'
        'tamaulipas' = '28'; 'tamps' = '28'; 'tam' = '28'
        'tlaxcala' = '29'; 'tlax' = '29'
        'veracruz' = '30'; 'veracruz de ignacio de la llave' = '30'; 'ver' = '30'
        'yucatan' = '31'; 'yuc' = '31'
        'zacatecas' = '32'; 'zac' = '32'
    }

    # Alcaldías de CDMX (solo se asignan si aparecen en City_State_Postal o en Address con Alcaldía/Delegación/Del.)
    $CdmxAlcaldias = $AllMunicipalities | Where-Object { $_.cve_mun.StartsWith('09') }

    # Variantes ortográficas / abreviaturas de ciudad/municipio (solo para comparar contra INEGI)
    $CitySpellFixes = @{
        'monterey'       = 'monterrey'
        'rosarito'       = 'playas de rosarito'
        'tlaquepaque'    = 'san pedro tlaquepaque'
        'cancun'         = 'cancún'
        'culiacan'       = 'culiacán'
        'mazatlan'       = 'mazatlán'
        'leon'           = 'león'
        'queretaro'      = 'querétaro'
        'ciudad juarez'  = 'ciudad juárez'
        'cd juarez'      = 'ciudad juárez'
        'ciudad obregon' = 'ciudad obregón'
        'cd obregon'     = 'ciudad obregón'
        'ciudad camargo' = 'camargo'
        'san jose del cabo' = 'san josé del cabo'
        'cabo san lucas' = 'cabo san lucas'
        'puerto vallarta' = 'puerto vallarta'
        'nuevo vallarta' = 'nuevo vallarta'
    }

    $LocSearchCache = @{}

    function Search-InegiLocality {
        param([string]$QueryText)
        $q = $QueryText.Trim()
        if ([string]::IsNullOrWhiteSpace($q)) { return @() }
        if ($LocSearchCache.ContainsKey($q)) { return $LocSearchCache[$q] }
        try {
            $url = $InegiLocSearchBase + [uri]::EscapeDataString($q)
            $resp = Invoke-RestMethod -Uri $url -TimeoutSec 15
            $datos = if ($resp -and $resp.datos) { @($resp.datos) } else { @() }
            $LocSearchCache[$q] = $datos
            return $datos
        } catch {
            $LocSearchCache[$q] = @()
            return @()
        }
    }

    function Resolve-MexicoLocation {
        param(
            [string]$CityStateRaw,
            [string]$AddressRaw
        )

        $rawCs = if ($CityStateRaw) { $CityStateRaw.Trim() } else { '' }
        $rawAddr = if ($AddressRaw) { $AddressRaw.Trim() } else { '' }

        if ([string]::IsNullOrWhiteSpace($rawCs) -or $rawCs -eq '-0-') {
            return [PSCustomObject]@{
                cve_mun      = $null
                municipio    = 'Sin municipio identificado'
                estado       = 'Sin estado identificado'
                cityStateRaw = if ($rawCs -eq '-0-') { '-0-' } else { '' }
                address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
                lat          = $null
                lng          = $null
            }
        }

        # Limpiar C.P. y dígitos postales al final o intermedios
        $clean = $rawCs -replace '(?i)\bC\.?\s*P\.?\s*\d{4,6}\b', ''
        $clean = $clean -replace '\b\d{5,6}\b', ''
        $clean = $clean -replace '\s+', ' '
        $clean = $clean.Trim(' ', ',', '.', ';')

        $entCode = $null
        $cityPart = $clean

        # Caso 1: Separado por coma (ej. "Culiacan, Sinaloa" o "Mexico, D.F.")
        if ($clean -match ',') {
            $parts = $clean -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }
            if ($parts.Count -ge 2) {
                $lastPartKey = Normalize-Key $parts[-1]
                if ($StateAliasToEnt.ContainsKey($lastPartKey)) {
                    $entCode = $StateAliasToEnt[$lastPartKey]
                    $cityPart = ($parts[0..($parts.Count - 2)] -join ', ').Trim()
                } elseif ($lastPartKey -eq 'mexico') {
                    # Regla estricta: "Mexico" a secas NO se asigna a Estado de México
                    $cityPart = ($parts[0..($parts.Count - 2)] -join ', ').Trim()
                }
            }
        } else {
            # Sin coma: verificar si termina en un alias de estado o es solo un estado (ej. "Mexico City D.F." o "Baja California")
            $wholeKey = Normalize-Key $clean
            if ($StateAliasToEnt.ContainsKey($wholeKey)) {
                $entCode = $StateAliasToEnt[$wholeKey]
                $cityPart = ''
            } else {
                # Buscar sufijo conocido de estado al final
                foreach ($alias in ($StateAliasToEnt.Keys | Sort-Object Length -Descending)) {
                    if ($wholeKey -match ("^(.+?)\s+" + [regex]::Escape($alias) + "$")) {
                        $entCode = $StateAliasToEnt[$alias]
                        $cityPart = $Matches[1].Trim()
                        break
                    }
                }
            }
        }

        # Caso especial CDMX (entCode = 09) o texto "Mexico City" / "Mexico, D.F."
        $cityKey = Normalize-Key $cityPart
        if ($entCode -eq '09' -or $cityKey -in @('mexico', 'mexico city', 'ciudad de mexico', 'cdmx', 'distrito federal', 'df', 'd f')) {
            $entCode = '09'
            $alcaldiaMatch = $null

            # 1) Buscar alcaldía escrita en City_State_Postal
            foreach ($alc in $CdmxAlcaldias) {
                $aKey = Normalize-Key $alc.municipio
                if ($cityKey -eq $aKey -or (Normalize-Key $clean) -match ("\b" + [regex]::Escape($aKey) + "\b")) {
                    $alcaldiaMatch = $alc
                    break
                }
            }

            # 2) Si no, buscar en Address SOLO precedida de "Alcaldía", "Delegación" o "Del."
            if (-not $alcaldiaMatch -and -not [string]::IsNullOrWhiteSpace($rawAddr) -and $rawAddr -ne '-0-') {
                $addrNorm = (Remove-Accents $rawAddr).ToLowerInvariant()
                foreach ($alc in $CdmxAlcaldias) {
                    $aKey = Normalize-Key $alc.municipio
                    if ($addrNorm -match ("(?:alcaldia|delegacion|del\.?)\s+" + [regex]::Escape($aKey) + "\b")) {
                        $alcaldiaMatch = $alc
                        break
                    }
                }
            }

            if ($alcaldiaMatch) {
                return [PSCustomObject]@{
                    cve_mun      = $alcaldiaMatch.cve_mun
                    municipio    = $alcaldiaMatch.municipio
                    estado       = 'Ciudad de México'
                    cityStateRaw = $rawCs
                    address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
                    lat          = $alcaldiaMatch.lat
                    lng          = $alcaldiaMatch.lng
                }
            }

            return [PSCustomObject]@{
                cve_mun      = $null
                municipio    = 'Sin municipio identificado'
                estado       = 'Ciudad de México'
                cityStateRaw = $rawCs
                address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
                lat          = $null
                lng          = $null
            }
        }

        # Si no hubo parte de ciudad (ej. solo el estado "Baja California" o "Sinaloa 82700")
        if ([string]::IsNullOrWhiteSpace($cityKey)) {
            $stLabel = if ($entCode) { $StateNameByCode[$entCode] } else { 'Sin estado identificado' }
            return [PSCustomObject]@{
                cve_mun      = $null
                municipio    = 'Sin municipio identificado'
                estado       = $stLabel
                cityStateRaw = $rawCs
                address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
                lat          = $null
                lng          = $null
            }
        }

        # Normalizar variantes ortográficas obvias para comparar
        $searchCityKey = if ($CitySpellFixes.ContainsKey($cityKey)) { Normalize-Key $CitySpellFixes[$cityKey] } else { $cityKey }
        $searchCityDisplay = if ($CitySpellFixes.ContainsKey($cityKey)) { $CitySpellFixes[$cityKey] } else { $cityPart }

        $matchedMun = $null

        # Paso A: Coincidencia exacta con municipio INEGI dentro del estado indicado
        if ($entCode) {
            $sk = "$entCode|$searchCityKey"
            if ($MunByStateAndKey.ContainsKey($sk)) {
                $matchedMun = $MunByStateAndKey[$sk]
            } elseif ($searchCityKey -match '^(ciudad|cd)\s+(.+)$') {
                # Ej. "Ciudad Juárez" -> "Juárez" en Chihuahua; "Ciudad Camargo" -> "Camargo" en Chihuahua
                $stripped = $Matches[2].Trim()
                if ($MunByStateAndKey.ContainsKey("$entCode|$stripped")) {
                    $matchedMun = $MunByStateAndKey["$entCode|$stripped"]
                }
            }
        } else {
            # Sin estado en City_State_Postal: solo si coincide de forma única en todo México
            if ($MunByKeyGlobal.ContainsKey($searchCityKey) -and $MunByKeyGlobal[$searchCityKey].Count -eq 1) {
                $matchedMun = $MunByKeyGlobal[$searchCityKey][0]
            }
        }

        # Paso B: Si no coincidió como municipio, buscar en localidades INEGI (coincidencia única en el estado o única nacional)
        if (-not $matchedMun) {
            $locHits = Search-InegiLocality -QueryText $searchCityDisplay
            if ($locHits.Count -eq 0 -and $searchCityDisplay -ne $cityPart) {
                $locHits = Search-InegiLocality -QueryText $cityPart
            }

            $exactHits = @($locHits | Where-Object { (Normalize-Key $_.nomgeo) -eq $searchCityKey })
            if ($entCode) {
                $inState = @($exactHits | Where-Object { $_.cve_ent -eq $entCode })
                $uniqueMuns = @($inState | Select-Object -ExpandProperty cve_mun -Unique)
                if ($uniqueMuns.Count -eq 1) {
                    $cve5 = "$entCode$($uniqueMuns[0])"
                    if ($MunByCve.ContainsKey($cve5)) { $matchedMun = $MunByCve[$cve5] }
                }
            } else {
                # Sin estado: aceptar únicamente si existe un único municipio (con población relevante o único en el país)
                $uniqueCve5 = @($exactHits | ForEach-Object { "$($_.cve_ent)$($_.cve_mun)" } | Select-Object -Unique)
                if ($uniqueCve5.Count -eq 1 -and $MunByCve.ContainsKey($uniqueCve5[0])) {
                    $matchedMun = $MunByCve[$uniqueCve5[0]]
                } else {
                    # Si hay varias localidades homónimas minúsculas (pob=0), verificar si solo una supera 10,000 hab. (ej. Cancún)
                    $majorHits = @($exactHits | Where-Object { [int]$_.pob_total -ge 10000 })
                    $majorCve5 = @($majorHits | ForEach-Object { "$($_.cve_ent)$($_.cve_mun)" } | Select-Object -Unique)
                    if ($majorCve5.Count -eq 1 -and $MunByCve.ContainsKey($majorCve5[0])) {
                        $matchedMun = $MunByCve[$majorCve5[0]]
                    }
                }
            }
        }

        if ($matchedMun) {
            return [PSCustomObject]@{
                cve_mun      = $matchedMun.cve_mun
                municipio    = $matchedMun.municipio
                estado       = $matchedMun.estado
                cityStateRaw = $rawCs
                address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
                lat          = $matchedMun.lat
                lng          = $matchedMun.lng
            }
        }

        # Paso C: Sin coincidencia única -> Sin municipio identificado (no inventar)
        $fallbackState = if ($entCode) { $StateNameByCode[$entCode] } else { 'Sin estado identificado' }
        return [PSCustomObject]@{
            cve_mun      = $null
            municipio    = 'Sin municipio identificado'
            estado       = $fallbackState
            cityStateRaw = $rawCs
            address      = if ($rawAddr -eq '-0-') { '' } else { $rawAddr }
            lat          = $null
            lng          = $null
        }
    }

    Write-Host "[4/5] Extrayendo año de designación (sdn_advanced.xml) y resolviendo ubicaciones..."
    $TmpXml = if ($LocalSdnAdvancedXml -and (Test-Path $LocalSdnAdvancedXml)) {
        $LocalSdnAdvancedXml
    } else {
        $p = Join-Path $TempDir 'sdn_advanced.xml'
        Invoke-WebRequest -Uri $SdnAdvUrl -OutFile $p -UseBasicParsing -TimeoutSec 180
        $p
    }

    $DesignationByEnt = @{}
    $xmlReader = [System.Xml.XmlReader]::Create($TmpXml)
    while ($xmlReader.Read()) {
        if ($xmlReader.NodeType -eq [System.Xml.XmlNodeType]::Element -and $xmlReader.LocalName -eq 'SanctionsEntry') {
            $pidAttr = $xmlReader.GetAttribute('ProfileID')
            if ($pidAttr -and $MxEntityIdSet.ContainsKey($pidAttr)) {
                $entryXml = [xml]$xmlReader.ReadOuterXml()
                $nsm = New-Object System.Xml.XmlNamespaceManager($entryXml.NameTable)
                $nsm.AddNamespace('s', $entryXml.DocumentElement.NamespaceURI)
                $events = $entryXml.SelectNodes('.//s:EntryEvent/s:Date', $nsm)
                foreach ($evDate in $events) {
                    $yrNode = $evDate.SelectSingleNode('s:Year', $nsm)
                    $moNode = $evDate.SelectSingleNode('s:Month', $nsm)
                    $dyNode = $evDate.SelectSingleNode('s:Day', $nsm)
                    if ($yrNode -and $yrNode.InnerText -match '^\d{4}$') {
                        $yr = [int]$yrNode.InnerText
                        $mo = if ($moNode) { $moNode.InnerText.PadLeft(2, '0') } else { '01' }
                        $dy = if ($dyNode) { $dyNode.InnerText.PadLeft(2, '0') } else { '01' }
                        $dtStr = "$yr-$mo-$dy"
                        if (-not $DesignationByEnt.ContainsKey($pidAttr) -or $dtStr -lt $DesignationByEnt[$pidAttr].date) {
                            $DesignationByEnt[$pidAttr] = @{ year = $yr; date = $dtStr }
                        }
                    }
                }
            }
        }
    }
    $xmlReader.Close()
    Write-Host ("   Fechas de designación encontradas para {0} de {1} empresas." -f $DesignationByEnt.Count, $MxSdnEntities.Count)

    $AddByEnt = @{}
    foreach ($a in $MxAddEntities) {
        $eid = $a.ent_num.Trim()
        if (-not $AddByEnt.ContainsKey($eid)) {
            $AddByEnt[$eid] = New-Object System.Collections.Generic.List[object]
        }
        $AddByEnt[$eid].Add($a)
    }

    $DetectedSeparators = New-Object System.Collections.Generic.HashSet[string]
    $EntitiesOut = New-Object System.Collections.Generic.List[object]

    foreach ($s in $MxSdnEntities) {
        $eid = $s.ent_num.Trim()
        $name = $s.name.Trim()
        $progRaw = if ($s.program) { $s.program.Trim() } else { '' }

        if ($progRaw -match '\]\s*\[') { [void]$DetectedSeparators.Add('] [') }
        elseif ($progRaw -match ';') { [void]$DetectedSeparators.Add(';') }

        $progList = @()
        if ($progRaw -and $progRaw -ne '-0-') {
            $progList = @(
                ($progRaw -split '\]\s*\[|;') |
                ForEach-Object { ($_ -replace '[\[\]]', '').Trim() } |
                Where-Object { $_ -ne '' -and $_ -ne '-0-' } |
                Select-Object -Unique
            )
        }

        $locs = New-Object System.Collections.Generic.List[object]
        $munSeen = @{}
        $stateSeen = @{}
        $munList = New-Object System.Collections.Generic.List[string]
        $stateList = New-Object System.Collections.Generic.List[string]

        foreach ($addrRow in $AddByEnt[$eid]) {
            $res = Resolve-MexicoLocation -CityStateRaw $addrRow.city_state -AddressRaw $addrRow.address
            $locs.Add($res)
            if (-not $munSeen.ContainsKey($res.municipio)) {
                $munSeen[$res.municipio] = $true
                $munList.Add($res.municipio)
            }
            if (-not $stateSeen.ContainsKey($res.estado)) {
                $stateSeen[$res.estado] = $true
                $stateList.Add($res.estado)
            }
        }

        $desInfo = if ($DesignationByEnt.ContainsKey($eid)) { $DesignationByEnt[$eid] } else { $null }
        $EntitiesOut.Add([PSCustomObject]@{
            ent_num         = $eid
            name            = $name
            designationYear = if ($desInfo) { $desInfo.year } else { $null }
            designationDate = if ($desInfo) { $desInfo.date } else { $null }
            programs        = $progList
            programsRaw     = $progRaw
            municipalities  = $munList
            states          = $stateList
            addressCount    = $locs.Count
            locations       = $locs
        })
    }

    $OutputPayload = [PSCustomObject]@{
        metadata = [PSCustomObject]@{
            source            = 'OFAC (U.S. Department of the Treasury)'
            sdnUrl            = $SdnUrl
            addUrl            = $AddUrl
            geoSource         = 'INEGI (wscatgeo v2 / AGEEML)'
            downloadedAtUtc   = $DownloadUtc
            cutoffDate        = $DownloadDate
            programSeparators = @($DetectedSeparators)
            totalEntities     = $EntitiesOut.Count
            totalLocations    = $MxAddEntities.Count
        }
        entities = $EntitiesOut
    }

    Write-Host "[5/5] Guardando JSON final, histórico fechado y metadatos..."
    $Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    $OutJsonText = $OutputPayload | ConvertTo-Json -Depth 6
    $MainJsonPath = Join-Path $DataDir 'ofac_mexico.json'
    $HistJsonPath = Join-Path $HistDir ("$DownloadDate.json")
    [System.IO.File]::WriteAllText($MainJsonPath, $OutJsonText, $Utf8NoBom)
    [System.IO.File]::WriteAllText($HistJsonPath, $OutJsonText, $Utf8NoBom)

    $MetaObj = [PSCustomObject]@{
        downloadedAtUtc   = $DownloadUtc
        cutoffDate        = $DownloadDate
        ofacSdnUrl        = $SdnUrl
        ofacAddUrl        = $AddUrl
        inegiSourceUrl    = 'https://www.inegi.org.mx/app/ageeml/'
        inegiApiUsed      = $InegiGeoMgemBase
        programSeparators = @($DetectedSeparators)
        rawEntitiesMexico = $MxSdnEntities.Count
        rawAddressesMexico = $MxAddEntities.Count
        municipalitiesCatalogCount = $AllMunicipalities.Count
    }
    [System.IO.File]::WriteAllText((Join-Path $RawDir 'metadata.json'), ($MetaObj | ConvertTo-Json -Depth 4), $Utf8NoBom)

    Write-Host "Listo. Archivos generados:"
    Write-Host " - $MainJsonPath"
    Write-Host " - $HistJsonPath"
    Write-Host " - $GeoOutPath"
    Write-Host " - $(Join-Path $RawDir 'metadata.json')"
}
finally {
    if (Test-Path $TempDir) {
        Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
