<?php
/*
 * Trein live — server
 * - NS-proxy: de app vraagt NS-data via deze server (API-sleutel blijft hier)
 * - Pushmeldingen: cron draait elke minuut, controleert jouw trein en stuurt een
 *   Web Push (VAPID, zonder payload) naar je iPhone/Android, ook als die vergrendeld is.
 * Geen extra pakketten nodig: alleen PHP 7.4+ met openssl (en bij voorkeur curl).
 */

// ===== INSTELLINGEN staan in config.php (naast dit bestand) =====
// Zo kun je api.php altijd vervangen door een nieuwe versie zonder je sleutels opnieuw in te vullen.
if (is_file(__DIR__ . '/config.php')) require __DIR__ . '/config.php';
foreach (['NS_KEY' => '', 'APP_CODE' => '', 'CRON_KEY' => '', 'CONTACT' => 'mailto:jij@example.com'] as $k => $v) if (!defined($k)) define($k, $v);
if (NS_KEY === '' && PHP_SAPI !== 'cli') { http_response_code(500); header('Content-Type: application/json'); echo '{"error":"config.php ontbreekt of NS_KEY is leeg"}'; exit; }

const NS_BASE = 'https://gateway.apiportal.ns.nl/reisinformatie-api/api';
const DATA = __DIR__ . '/data';
date_default_timezone_set('Europe/Amsterdam');

if (!is_dir(DATA)) {
  mkdir(DATA, 0700, true);
  file_put_contents(DATA . '/.htaccess', "Require all denied\nDeny from all\n");
}

/* ---------- hulpfuncties ---------- */
function jload($f, $d) { $p = DATA . "/$f"; if (!is_file($p)) return $d; $j = json_decode(file_get_contents($p), true); return is_array($j) ? $j : $d; }
function jsave($f, $v) { file_put_contents(DATA . "/$f", json_encode($v, JSON_UNESCAPED_UNICODE), LOCK_EX); }
function out($v, $code = 200) { http_response_code($code); header('Content-Type: application/json'); header('Cache-Control: no-store'); echo json_encode($v, JSON_UNESCAPED_UNICODE); exit; }
function b64u($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function T($s) { if (!$s) return null; $t = strtotime($s); return $t ?: null; }
function mfile($ep) { return 'm_' . md5($ep) . '.json'; }

function http($method, $url, $headers = [], $body = null) {
  if (function_exists('curl_init')) {
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 15]);
    if ($body !== null) curl_setopt($c, CURLOPT_POSTFIELDS, $body);
    $r = curl_exec($c); $s = curl_getinfo($c, CURLINFO_RESPONSE_CODE); curl_close($c);
    return [$s, $r === false ? '' : $r];
  }
  $ctx = stream_context_create(['http' => ['method' => $method, 'header' => implode("\r\n", $headers), 'content' => $body ?? '', 'ignore_errors' => true, 'timeout' => 15]]);
  $r = @file_get_contents($url, false, $ctx); $s = 0;
  foreach ($http_response_header ?? [] as $h) if (preg_match('#^HTTP/\S+ (\d+)#', $h, $m)) $s = (int)$m[1];
  return [$s, $r === false ? '' : $r];
}

/* ---------- NS API met korte cache ---------- */
function ns($path, $ttl = 20) {
  if (!preg_match('#^/v[23]/(journey|departures|arrivals|stations|disruptions)(\?[\w=&%.\-:+]*)?$#', $path)) return [400, '{"error":"pad niet toegestaan"}'];
  if (strpos($path, '/v2/stations') === 0) $ttl = 86400;
  $cf = DATA . '/c_' . md5($path) . '.json';
  if (is_file($cf) && time() - filemtime($cf) < $ttl) return [200, file_get_contents($cf)];
  [$s, $b] = http('GET', NS_BASE . $path, ['Ocp-Apim-Subscription-Key: ' . NS_KEY, 'Accept: application/json']);
  if ($s == 200) file_put_contents($cf, $b, LOCK_EX);
  return [$s, $b];
}
function nsj($path, $ttl = 20) { [$s, $b] = ns($path, $ttl); return $s == 200 ? json_decode($b, true) : null; }
// spoorwijziging: gepland en actueel spoor verschillen
function trkchg($x) { $p = (string)($x['plannedTrack'] ?? ''); $a = (string)($x['actualTrack'] ?? ''); return ($p !== '' && $a !== '' && $p !== $a) ? [$p, $a] : null; }
// NS geeft de rit van de vervoersdag; na middernacht soms die van vannacht (bijna 24 u vooruit) of van gisteren
function journey($nr, $ttl = 20) {
  $q = fn($t) => nsj('/v2/journey?train=' . rawurlencode($nr) . ($t ? '&dateTime=' . rawurlencode(gmdate('Y-m-d\TH:i:s\Z', $t)) : ''), $ttl) ?? [];
  $j = $q(null); $st = stops($j); $now = time(); if (!$st) return $j;
  $t0 = $st[0]['pd'] ?? $st[0]['pa']; $e = end($st); $t1 = $e['pa'] ?? $e['pd'];
  $shift = ($t0 && $t0 - $now > 36000) ? -86400 : (($t1 && $now - $t1 > 50400) ? 86400 : 0);
  if ($shift) { $alt = $q($t0 + $shift); $as = stops($alt); if ($as) { $a0 = $as[0]['pd'] ?? $as[0]['pa']; if (abs($a0 - $now) < abs($t0 - $now)) return $alt; } }
  return $j;
}
function stops($j) {
  $o = [];
  foreach ($j['payload']['stops'] ?? [] as $s) {
    if (($s['status'] ?? '') === 'PASSING') continue;
    $a = $s['arrivals'][0] ?? []; $d = $s['departures'][0] ?? [];
    $pa = T($a['plannedTime'] ?? null); $pd = T($d['plannedTime'] ?? null);
    $o[] = ['name' => $s['stop']['name'] ?? '?', 'uic' => $s['stop']['uicCode'] ?? '', 'pa' => $pa, 'aa' => T($a['actualTime'] ?? null) ?? $pa, 'pd' => $pd, 'ad' => T($d['actualTime'] ?? null) ?? $pd, 'tch' => trkchg($a) ?: trkchg($d), 'cx' => !empty($a['cancelled']) || !empty($d['cancelled'])];
  }
  return $o;
}

/* ---------- spoorinfra: ProRail via PDOK (CC0), geocode 118 Geldermalsen–Dordrecht ---------- */
function pdok_items($coll) {
  $url = "https://api.pdok.nl/prorail/spoorwegen/ogc/v1/collections/$coll/items?f=json&limit=1000&bbox=4.64,51.78,5.30,51.91";
  $out = [];
  for ($i = 0; $i < 15 && $url; $i++) {
    [$s, $b] = http('GET', $url, ['Accept: application/geo+json, application/json']);
    if ($s != 200) break;
    $j = json_decode($b, true);
    foreach ($j['features'] ?? [] as $ft) { $p = $ft['properties'] ?? []; if ((int)($p['geocode_nr'] ?? $p['geocode_nr_begin'] ?? 0) === 118 || (int)($p['geocode_nr_eind'] ?? 0) === 118) $out[] = $p + ['_c' => $coll === 'spooras' ? null : ($ft['geometry']['coordinates'] ?? null)]; }
    $url = null; foreach ($j['links'] ?? [] as $l) if (($l['rel'] ?? '') === 'next') { $url = $l['href']; break; }
  }
  return $out;
}
function infra() {
  $f = DATA . '/infra.json';
  if (is_file($f) && time() - filemtime($f) < 30 * 86400) { $j = json_decode(file_get_contents($f), true); if ($j && isset($j['sp'])) return $j; }
  $pts = [];
  foreach (pdok_items('kilometrering') as $p) if ($p['_c']) $pts[(string)$p['km_geocode']] = [round($p['_c'][1], 6), round($p['_c'][0], 6), (float)$p['km_geocode']];
  $pts = array_values($pts); usort($pts, fn($a, $b) => $a[2] <=> $b[2]);
  $ow = [];
  foreach (pdok_items('overweg') as $p) {
    if (($p['levenscyclus_status'] ?? 'Bestaand') !== 'Bestaand') continue;
    $ow[] = [(float)$p['km_geocode'], (float)$p['latitude'], (float)$p['longitude'], $p['overweg_type'] ?? '', $p['karakter'] ?? '', $p['locatieaanduiding'] ?? ''];
  }
  $ws = [];
  foreach (pdok_items('wissel') as $p) {
    if (($p['levenscyclus_status'] ?? 'Bestaand') !== 'Bestaand') continue;
    $ws[($p['naam'] ?? '') . '@' . round($p['km_geocode'], 2)] = [(float)$p['km_geocode'], (float)$p['latitude'], (float)$p['longitude'], (string)($p['naam'] ?? ''), $p['max_snelheid_afbuigend'] ?? null];
  }
  // sporen: elk spooras-deel van lijn 118 als km-interval [van, tot, naam]
  $sp = [];
  [$sst, $sb] = http('GET', 'https://api.pdok.nl/prorail/spoorwegen/ogc/v1/collections/spooras/items?f=json&limit=1000&kmlint_begin=Gdm-Ddr', ['Accept: application/geo+json, application/json']);
  $spf = $sst == 200 ? array_map(fn($f) => $f['properties'] ?? [], json_decode($sb, true)['features'] ?? []) : [];
  foreach ($spf as $p) {
    if (($p['levenscyclus_status'] ?? 'Bestaand') !== 'Bestaand' || !isset($p['km_geocode_van'], $p['km_geocode_tot'])) continue;
    $sp[] = [round(min($p['km_geocode_van'], $p['km_geocode_tot']), 3), round(max($p['km_geocode_van'], $p['km_geocode_tot']), 3), (string)($p['naam'] ?? '')];
  }
  $r = ['pts' => $pts, 'ow' => $ow, 'ws' => array_values($ws), 'sp' => $sp];
  if (count($pts) > 50) file_put_contents($f, json_encode($r), LOCK_EX);
  return $r;
}

/* ---------- Web Push (VAPID, zonder payload) ---------- */
function vapid() {
  $p = DATA . '/vapid.pem';
  if (!is_file($p)) {
    $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    openssl_pkey_export($k, $pem); file_put_contents($p, $pem, LOCK_EX); chmod($p, 0600);
  }
  $k = openssl_pkey_get_private(file_get_contents($p));
  $d = openssl_pkey_get_details($k)['ec'];
  return [$k, "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT)];
}
function der2raw($der) {
  $p = 2; if (ord($der[1]) & 0x80) $p = 2 + (ord($der[1]) & 0x7f);
  $lr = ord($der[$p + 1]); $r = substr($der, $p + 2, $lr); $p += 2 + $lr;
  $ls = ord($der[$p + 1]); $s = substr($der, $p + 2, $ls);
  return str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT) . str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
}
function vapid_header($ep) {
  [$k, $pub] = vapid(); $u = parse_url($ep);
  $h = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
  $c = b64u(json_encode(['aud' => $u['scheme'] . '://' . $u['host'], 'exp' => time() + 43200, 'sub' => CONTACT]));
  openssl_sign("$h.$c", $sig, $k, OPENSSL_ALGO_SHA256);
  return 'Authorization: vapid t=' . "$h.$c." . b64u(der2raw($sig)) . ', k=' . b64u($pub);
}
function push($ep, $msgs) {
  $f = mfile($ep); jsave($f, array_slice(array_merge(jload($f, []), $msgs), -10));
  [$s] = http('POST', $ep, ['TTL: 300', 'Urgency: high', vapid_header($ep), 'Content-Length: 0'], '');
  return $s;
}

/* ---------- aansluitingen: vertraagde NS-trein waarvoor wachten zin heeft ---------- */
function feeders($uic, $dep, $back, $ovt = 3, $maxw = 15) {
  if (!$uic || !$dep) return []; $now = time(); $o = ['name' => 'Geldermalsen'];
  if ($now < $dep - 1500 || $now > $dep + $maxw * 60) return [];
  $j = nsj('/v2/arrivals?uicCode=' . $uic . '&maxJourneys=40', 60); $out = [];
  foreach ($j['payload']['arrivals'] ?? [] as $a) {
    $nr = (string)($a['product']['number'] ?? ''); if (!$nr || !empty($a['cancelled'])) continue;
    if (stripos($a['product']['operatorName'] ?? '', 'qbuzz') !== false) continue;   // alleen overstappers van andere treinen
    $pa = T($a['plannedDateTime'] ?? null); $aa = T($a['actualDateTime'] ?? null) ?? $pa; if (!$pa) continue;
    if ($pa < $dep - 1200 || $pa + $ovt * 60 > $dep) continue;                       // volgens plan een aansluiting
    $wait = $aa + $ovt * 60 - $dep;                                                    // hoe lang wij moeten wachten
    if ($wait <= 0 || $wait > $maxw * 60) continue;
    $out[] = ['nr' => $nr, 'cat' => $a['product']['shortCategoryName'] ?? ($a['trainCategory'] ?? 'trein'), 'from' => $a['origin'] ?? '', 'aa' => $aa, 'pa' => $pa,
              'tr' => $a['actualTrack'] ?? ($a['plannedTrack'] ?? ''), 'wait' => $wait, 'dep' => $dep, 'stn' => $o['name'], 'back' => $back];
  }
  return $out;
}

/* ---------- verstoringsdetectie op de hele lijn (elke 2 minuten) ---------- */

/* ---------- dagboek: vertragingen, uitval, NS-meldingen en brugopeningen per dag ---------- */
function histFile($t) { return 'hist-' . date('Y-m-d', $t) . '.json'; }
function histLoad($t) { $h = jload(histFile($t), []); return $h + ['trains' => [], 'disr' => [], 'bridges' => [], 'cx' => []]; }
function histSave($t, $h) { jsave(histFile($t), $h);
  foreach (glob(DATA . '/hist-*.json') ?: [] as $f) if (filemtime($f) < $t - 60 * 86400) @unlink($f); }   // 60 dagen bewaren
function histTrains($ALL, $cx, $now) {
  $h = histLoad($now);
  foreach ($ALL as $nr => $st) {
    $d0 = $st[0]['ad'] ?? $st[0]['pd']; if (!$d0 || $d0 > $now) continue;   // alleen ritten die echt vertrokken zijn
    $t = $h['trains'][$nr] ?? ['from' => $st[0]['name'], 'to' => end($st)['name'], 'dep' => $st[0]['pd'], 'max' => 0, 'maxAt' => '', 'maxT' => 0, 'end' => null];
    foreach ($st as $q) {
      foreach ([['aa', 'pa'], ['ad', 'pd']] as [$a, $p]) if ($q[$a] !== null && $q[$p] !== null && $q[$a] <= $now + 60) {
        $d = (int)round(($q[$a] - $q[$p]) / 60); if ($d > $t['max']) { $t['max'] = $d; $t['maxAt'] = $q['name']; $t['maxT'] = $q[$a]; } }
    }
    $l = end($st); if ($l['aa'] !== null && $l['aa'] <= $now) $t['end'] = (int)round(($l['aa'] - $l['pa']) / 60);
    $h['trains'][$nr] = $t;
  }
  foreach ($cx as $n0 => $c) if (empty($h['cx'][$n0])) $h['cx'][$n0] = ['t' => $now, 'txt' => $c[2]];
  histSave($now, $h);
}
function histDisr($now) {
  $d = nsj('/v3/disruptions?isActive=true', 300); if (!is_array($d)) return;
  $names = ['Dordrecht Stadspolders','Sliedrecht','Hardinxveld','Gorinchem','Arkel','Leerdam','Beesd','Geldermalsen','Merwedelingelijn'];
  $h = histLoad($now); $ch = false;
  foreach ($d as $x) { $js = json_encode($x, JSON_UNESCAPED_UNICODE); $hit = false; foreach ($names as $n) if (strpos($js, $n) !== false) { $hit = true; break; } if (!$hit) continue;
    $id = $x['id'] ?? md5($js); $ts = $x['timespans'][0] ?? [];
    $e = $h['disr'][$id] ?? ['title' => $x['title'] ?? '', 'type' => $x['type'] ?? '', 'first' => $now, 'cause' => $ts['cause']['label'] ?? '', 'sit' => $ts['situation']['label'] ?? ''];
    $e['last'] = $now; $h['disr'][$id] = $e; $ch = true; }
  if ($ch) histSave($now, $h);
}
/* beweegbare spoorbruggen op de lijn (NDW open data, DATEX II brugopeningen) */
const BRUGGEN = [['Wantijbrug (Dordrecht)', 51.8060, 4.6900, 1200], ['Baanhoekbrug (Merwede)', 51.8150, 4.7300, 1800], ['Merwedekanaal (Gorinchem–Arkel)', 51.8520, 4.9800, 2200]];
function ndwBridges($ttl = 60) {
  $f = DATA . '/ndw_brug.xml';
  if (!is_file($f) || time() - filemtime($f) > $ttl) { [$s, $b] = http('GET', 'https://opendata.ndw.nu/brugopeningen.xml.gz'); if ($s == 200 && $b) { $x = @gzdecode($b); file_put_contents($f, $x !== false ? $x : $b); } }
  $xml = @file_get_contents($f); if (!$xml) return [];
  $out = [];
  if (preg_match_all('#<(?:\w+:)?situationRecord\b[^>]*\bid="([^"]+)"[^>]*>(.*?)</(?:\w+:)?situationRecord>#s', $xml, $m, PREG_SET_ORDER))
    foreach ($m as [, $id, $r]) {
      if (!preg_match('#<(?:\w+:)?latitude>\s*([\d.]+)#', $r, $la) || !preg_match('#<(?:\w+:)?longitude>\s*([\d.]+)#', $r, $lo)) continue;
      $lat = (float)$la[1]; $lon = (float)$lo[1]; $best = null;
      foreach (BRUGGEN as [$n, $bl, $bo, $rad]) { $dx = ($lon - $bo) * 111320 * cos(deg2rad($bl)); $dy = ($lat - $bl) * 110540; $dist = sqrt($dx * $dx + $dy * $dy); if ($dist <= $rad && (!$best || $dist < $best[1])) $best = [$n, (int)$dist]; }
      if (!$best) continue;
      preg_match('#<(?:\w+:)?overallStartTime>([^<]+)<#', $r, $a); preg_match('#<(?:\w+:)?overallEndTime>([^<]+)<#', $r, $e);
      preg_match('#<(?:\w+:)?(?:value|name)\b[^>]*>([^<]{3,80})<#', $r, $nm);
      $out[$id] = ['brug' => $best[0], 'afstand' => $best[1], 'lat' => $lat, 'lon' => $lon, 'start' => isset($a[1]) ? strtotime($a[1]) : null, 'end' => isset($e[1]) ? strtotime($e[1]) : null, 'naam' => $nm[1] ?? ''];
    }
  return $out;
}
function histBridges($now) {
  $b = ndwBridges(); if (!$b) return []; $h = histLoad($now); $ch = false; $ev = [];
  foreach ($b as $id => $o) { if (!$o['start'] || $o['start'] > $now) continue;
    $prev = $h['bridges'][$id] ?? null; $end = $o['end'] && $o['end'] <= $now ? $o['end'] : null;
    if (!$prev || $prev['end'] !== $end) {
      if (!$prev && !$end && $now - $o['start'] < 900) $ev[] = ['title' => '🌉 ' . preg_replace('/ \(.*\)/', '', $o['brug']) . ' open', 'body' => 'Sinds ' . date('H:i', $o['start']) . ($o['end'] ? ', verwacht dicht ' . date('H:i', $o['end']) : '') . ' · treinen kunnen hier wachten'];
      if ($prev && $prev['end'] === null && $end) $ev[] = ['title' => '✅ ' . preg_replace('/ \(.*\)/', '', $o['brug']) . ' weer dicht', 'body' => 'Was ' . max(1, round(($end - $o['start']) / 60)) . ' min open (' . date('H:i', $o['start']) . '–' . date('H:i', $end) . ')'];
      $h['bridges'][$id] = ['brug' => $o['brug'], 'start' => $o['start'], 'end' => $end, 'naam' => $o['naam']]; $ch = true; } }
  foreach ($h['bridges'] as $id => &$o) if ($o['end'] === null && !isset($b[$id])) { $o['end'] = $now; $ch = true; $ev[] = ['title' => '✅ ' . preg_replace('/ \(.*\)/', '', $o['brug']) . ' weer dicht', 'body' => 'Was ' . max(1, round(($now - $o['start']) / 60)) . ' min open (' . date('H:i', $o['start']) . '–' . date('H:i', $now) . ')']; } unset($o);   // niet meer in de feed = weer dicht
  if ($ch) histSave($now, $h);
  return $ev;
}
function lineAnomalies() {
  $names = ['Dordrecht','Dordrecht Stadspolders','Sliedrecht Baanhoek','Sliedrecht','Hardinxveld Blauwe Zoom','Hardinxveld-Giessendam','Boven-Hardinxveld','Gorinchem','Arkel','Leerdam','Beesd','Geldermalsen'];
  $stn = nsj('/v2/stations', 86400); $uic = [];
  foreach ($stn['payload'] ?? [] as $s) if (in_array($s['namen']['lang'] ?? '', $names)) $uic[$s['namen']['lang']] = $s['UICCode'];
  $now = time(); $nrs = []; $cx = [];
  foreach (['Dordrecht','Geldermalsen','Gorinchem'] as $t) {
    if (empty($uic[$t])) continue;
    foreach (['arrivals' => 'origin', 'departures' => 'direction'] as $kind => $fld) {
      $j = nsj("/v2/$kind?uicCode={$uic[$t]}&maxJourneys=30", 60);
      foreach ($j['payload'][$kind] ?? [] as $d) {
        $p = T($d['plannedDateTime'] ?? null); $n0 = (string)($d['product']['number'] ?? '');
        if (in_array($d[$fld] ?? '', $names) && $p < $now + 4200) $nrs[$n0] = 1;
        // uitgevallen rit (bijv. dienstregelingswijziging)
        if ($kind === 'departures' && !empty($d['cancelled']) && in_array($d['direction'] ?? '', $names) && $n0 && $p > $now - 300 && $p < $now + 5400 && empty($cx[$n0])) {
          $why = implode(' · ', array_filter(array_map(fn($m) => $m['message'] ?? '', $d['messages'] ?? [])));
          $cx[$n0] = ["cx-$n0", "$n0 rijdt niet", "$t → {$d['direction']} " . date('H:i', $p) . ($why ? " · $why" : ''), $n0];
        }
      }
    }
  }
  unset($nrs['']);
  $hist = jload('line.json', []); $base = $hist['_base'] ?? []; unset($hist['_base']); $out = [];
  $ALL = []; foreach (array_slice(array_keys($nrs), 0, 14) as $nr) { $x = stops(journey($nr, 60)); if ($x) $x = array_values(array_filter($x, fn($q) => empty($q['cx']))); if ($x && count($x) >= 2) $ALL[$nr] = $x; }   // vervallen stations/ritten niet meetellen
  try { histTrains($ALL, $cx, $now); } catch (Throwable $e) {}
  // wachten op een tegenligger (kruisen op enkelspoor) = verklaard, geen verstoring
  $xw = function ($nr, $st, $si) use ($ALL, $now) {
    $q0 = $st[$si] ?? null; if (!$q0 || $q0['pd'] === null) return false; $dirT = end($st)['name'];
    foreach ($ALL as $n2 => $o) { if ($n2 == $nr || end($o)['name'] === $dirT) continue;
      foreach ($o as $z) if ($z['name'] === $q0['name'] && $z['aa'] !== null && $z['aa'] >= $q0['pd'] - 120 && $z['aa'] <= max($q0['pd'], $now) + 900) return true; }
    return false; };
  foreach ($ALL as $nr => $st) {
    $cur = null; $dwell = false;
    foreach ($st as $i => $s) {
      if ($s['aa'] !== null && $s['ad'] !== null && $now >= $s['aa'] && $now < $s['ad']) { $cur = $i; $dwell = true; break; }
      if (($s['aa'] ?? $s['ad']) > $now) { $cur = $i; break; }
    }
    if ($cur === null) continue;
    $s = $st[$cur];
    $dl = $dwell ? (($s['ad'] - $s['pd']) / 60) : ($s['pa'] !== null ? ($s['aa'] - $s['pa']) / 60 : 0);
    $h = array_values(array_filter($hist[$nr] ?? [], fn($q) => $now - $q[0] <= 480)); $h[] = [$now, $dl]; $hist[$nr] = $h;
    // verwacht vertrek bij aankomst onthouden (incl. vertraging en wachten op kruising)
    $bk = "$nr|{$s['name']}"; if ($dwell && $s['ad'] && empty($base[$bk])) $base[$bk] = [$s['ad'], $now];
    $minDl = min(array_map(fn($q) => $q[1], array_filter($h, fn($q) => $now - $q[0] <= 360)));
    $dir = end($st)['name'];
    if ($dwell && $xw($nr, $st, $cur)) continue;
    if (!$dwell && $cur > 0 && $xw($nr, $st, $cur - 1)) continue;
    if ($dwell) {
      $stood = $now - $s['aa']; $exp = $base[$bk][0] ?? $s['ad'];
      if ($now - $exp > 120) $out[] = ["an-$nr-{$s['name']}", 'Mogelijke verstoring', "$nr → $dir staat al " . gmdate('i:s', $stood) . " stil in {$s['name']}, verwacht vertrek was " . date('H:i', $exp) . " (incl. vertraging)", $nr];
    } elseif ($cur > 0 && $dl - $minDl >= 2) {
      $out[] = ["an-$nr-{$st[$cur-1]['name']}", 'Mogelijke verstoring', "$nr → $dir: vertraging loopt op tussen {$st[$cur-1]['name']} en {$s['name']} (+" . round($minDl) . " → +" . round($dl) . " min)", $nr];
    }
  }
  foreach ($hist as $k => $h) if (!$h || $now - end($h)[0] > 900) unset($hist[$k]);
  foreach ($base as $k => $b) if ($now - $b[1] > 3600) unset($base[$k]);
  $hist['_base'] = $base; jsave('line.json', $hist);
  return array_merge(array_values($cx), $out);
}

/* ---------- dienstherinneringen ---------- */
function tmin($t) { return preg_match('/(\d{1,2})[:.](\d{2})/', (string)$t, $m) ? (int)$m[1] * 60 + (int)$m[2] : null; }
function dienstItems($d) {
  if (empty($d['date']) || empty($d['items'])) return [];
  $base = strtotime($d['date'] . ' 00:00:00'); $st = tmin($d['start'] ?? '') ?? tmin($d['items'][0]['dep'] ?? '') ?? 0; $o = [];
  foreach ($d['items'] as $i => $it) {
    $f = function ($t) use ($base, $st) { $m = tmin($t); if ($m === null) return null; if ($m < $st - 180) $m += 1440; return $base + $m * 60; };
    $s = $f($it['dep'] ?? null); if ($s === null) continue; $e = $f($it['arr'] ?? null) ?? $s; if ($e < $s) $e += 86400;
    $o[] = $it + ['i' => $i, 's' => $s, 'e' => $e];
  }
  return $o;
}
function stName($c) {
  $m = ['ddr' => 'Dordrecht', 'gdm' => 'Geldermalsen', 'gr' => 'Gorinchem', 'ldm' => 'Leerdam', 'sdt' => 'Sliedrecht', 'hdg' => 'Hardinxveld-Giessendam', 'akl' => 'Arkel'];
  if (!preg_match('/^([A-Za-z]+)(\d*)$/', trim((string)$c), $x)) return [$c, ''];
  return [$m[strtolower($x[1])] ?? $x[1], $x[2]];
}
// huidige stap en wat daarna komt, als stille melding op het vergrendelscherm (vervangt de vorige)
function dienstStap($d, $now) {
  $it = dienstItems($d); if (!$it) return null; $lbl = ['pauze' => 'Pauze', 'opstap' => 'Opstap', 'afstap' => 'Afstap', 'combineren' => 'Combineren', 'splitsen' => 'Ontkoppelen', 'rangeren' => 'Rangeren', 'leeglopen' => 'Leeglopen', 'afsluiten' => 'Afsluiten', 'controle' => 'Technische controle', 'reserve' => 'Reserve'];
  $nm = function ($x) use ($lbl) { $t = $x['type'] ?? 'overig';
    if ($t === 'rit' || ($t === 'rangeren' && !empty($x['from']))) { $a = $x['from'] ?? ''; $b = $x['to'] ?? ''; return ($t === 'rit' ? 'Rit ' : 'Rangeren ') . ($x['nr'] ?? '') . ($a ? " $a → $b" : ''); }
    $l = $x['label'] ?? ($lbl[$t] ?? ucfirst($t)); return $l; };
  $cur = null; $nx = null;
  foreach ($it as $k => $x) { if ($x['s'] <= $now && $now < $x['e']) { $cur = $x; $nx = $it[$k + 1] ?? null; break; } if ($x['s'] > $now) { $nx = $x; break; } }
  if (!$cur && !$nx) return null;
  if (!$cur && $nx['s'] - $now > 3 * 3600) return null;   // dienst nog niet in zicht
  $last = max(array_column($it, 'e'));
  $GLOBALS['dsW'] = ['cur' => $cur ? ['naam' => $nm($cur), 'van' => date('H:i', $cur['s']), 'tot' => date('H:i', $cur['e']), 'type' => $cur['type'] ?? '', 'note' => $cur['note'] ?? ''] : null,
                     'next' => $nx ? ['naam' => $nm($nx), 'van' => date('H:i', $nx['s']), 'tot' => date('H:i', $nx['e']), 'type' => $nx['type'] ?? '', 'note' => $nx['note'] ?? ''] : null, 'einde' => date('H:i', $last), 'eindeTs' => $last];
  $title = $cur ? 'Nu: ' . $nm($cur) . ' tot ' . date('H:i', $cur['e']) : 'Straks: ' . $nm($nx) . ' om ' . date('H:i', $nx['s']);
  $body = ($cur && $nx ? 'Daarna ' . date('H:i', $nx['s']) . ' ' . $nm($nx) : ($cur ? 'Laatste stap van je dienst' : '')) . (!empty($cur['note']) ? ' · ' . $cur['note'] : '') . ' · dienst tot ' . date('H:i', $last);
  return ['k' => 'ds-' . $d['date'] . '-' . ($cur ? 'c' . $cur['i'] : 'n' . $nx['i']), 'title' => $title, 'body' => ltrim($body, ' ·')];
}
function dienstReminders($d, $now) {
  $it = dienstItems($d); $ev = []; $lbl = ['pauze' => 'Pauze', 'opstap' => 'Opstap', 'afstap' => 'Afstap', 'combineren' => 'Combineren', 'splitsen' => 'Splitsen', 'rangeren' => 'Rangeren', 'leeglopen' => 'Leeglopen', 'afsluiten' => 'Afsluiten'];
  foreach ($it as $k => $x) {
    $t = $x['type'] ?? 'overig'; $name = $x['label'] ?? ($lbl[$t] ?? ucfirst($t)); $key = 'dn-' . $d['date'] . '-' . $x['i'];
    $lead = $t === 'opstap' ? 900 : 300;
    if ($t !== 'rit' && $x['s'] - $now <= $lead && $x['s'] - $now > -60)
      $ev[] = ["$key-s", "$name over " . max(0, round(($x['s'] - $now) / 60)) . ' min', $name . ' om ' . date('H:i', $x['s']) . (!empty($x['note']) ? ' · ' . $x['note'] : '')];
    if ($t === 'pauze' && $x['e'] - $now <= 300 && $x['e'] - $now > -60) {
      $nx = null; foreach ($it as $y) if ($y['s'] >= $x['e'] && ($y['type'] ?? '') === 'rit') { $nx = $y; break; }
      [$fn, $fs] = $nx ? stName($nx['from'] ?? '') : ['', ''];
      $ev[] = ["$key-e", 'Pauze voorbij over ' . max(0, round(($x['e'] - $now) / 60)) . ' min', $nx ? "Daarna {$nx['nr']} uit $fn" . ($fs ? " sp $fs" : '') . ' om ' . date('H:i', $nx['s']) : 'Einde pauze ' . date('H:i', $x['e'])];
    }
    if ($t === 'rit' && $k > 0 && !in_array($it[$k - 1]['type'] ?? '', ['rit', 'pauze']) && $x['s'] - $now <= 300 && $x['s'] - $now > -60) {
      [$fn, $fs] = stName($x['from'] ?? ''); [$tn] = stName($x['to'] ?? '');
      $ev[] = ["$key-r", "Vertrek {$x['nr']} over " . max(0, round(($x['s'] - $now) / 60)) . ' min', "$fn" . ($fs ? " sp $fs" : '') . " → $tn om " . date('H:i', $x['s'])];
    }
  }
  foreach ($ev as &$e) $e[1] = str_replace(' over 0 min', ' nu', $e[1]);
  return $ev;
}

/* ---------- controle per minuut ---------- */
function cron() {
  jsave('cron_last.json', ['t' => time()]);
  $now = time(); $dis = null; $byTrain = []; $changes = []; $sent = 0; $lineEv = null;
  // dagboek: altijd bijhouden, ook als niemand een trein volgt
  $brEv = []; try { $brEv = histBridges($now); } catch (Throwable $e) {}
  if ((int)date('i') % 2 === 0) { $lineEv = lineAnomalies(); if ((int)date('i') % 6 === 0) try { histDisr($now); } catch (Throwable $e) {} }
  $subs = jload('subs.json', []); if (!$subs) return ['subs' => 0];
  if ($brEv) foreach ($subs as $ep => $x) if (($x['brug'] ?? true) !== false) { push($ep, array_map(fn($m) => $m + ['tag' => 'brug-' . md5($m['title'] . $m['body']), 'icon' => 'brug-192.png'], $brEv)); $sent++; }
  foreach ($subs as $ep => $s) if (!empty($s['train'])) $byTrain[$s['train']][] = $ep;

  foreach ($byTrain as $train => $eps) {
    $j = journey($train, 20); $st = $j ? stops($j) : [];
    if (!$st) continue;
    $first = $st[0]; $last = end($st);
    if ($now < ($first['pd'] ?? 0) - 1800 || $now > ($last['aa'] ?? 0) + 900) continue; // rit niet actief: geen NS-calls verspillen

    $next = null; foreach ($st as $i => $s) if (($s['aa'] ?? $s['ad']) > $now) { $next = $i; break; }
    $ended = $next === null; $cur = 0;
    if (!$ended) { $s = $st[$next]; $cur = $s['pa'] !== null ? (int)round(($s['aa'] - $s['pa']) / 60) : (int)round((($s['ad'] ?? 0) - ($s['pd'] ?? 0)) / 60); }
    $ev = []; $xinfo = '';

    // collega's die ongewoon lang stilstaan (elke 2 minuten)
    if ($lineEv === null) $lineEv = [];
    foreach ($lineEv as [$k, $t, $b, $nr]) if ($nr !== (string)$train || strpos($k, 'cx-') === 0) $ev[] = [$k, ($nr === (string)$train ? 'Jouw rit · ' : '') . $t, $b];
    // route aangepast: vervallen stations (eerder keren, later beginnen of overslaan)
    $cxs = array_values(array_filter($st, fn($q) => !empty($q['cx'])));
    if ($cxs) {
      $ok = array_values(array_filter($st, fn($q) => empty($q['cx'])));
      $endN = $ok ? end($ok)['name'] : ''; $begN = $ok ? $ok[0]['name'] : ''; $p = [];
      if ($endN && $endN !== end($st)['name']) $p[] = "keert in $endN (gepland " . end($st)['name'] . ")";
      if ($begN && $begN !== $st[0]['name']) $p[] = "begint in $begN (gepland {$st[0]['name']})";
      $mid = array_filter(array_column($cxs, 'name'), fn($n) => $ok && $n !== end($st)['name'] && $n !== $st[0]['name']);
      if ($mid && !$p) $p[] = 'vervalt: ' . implode(', ', $mid);
      if ($p) $ev[] = ['rt-' . $train . '-' . md5(implode('|', array_column($cxs, 'name'))), "Route gewijzigd · $train", implode(' · ', $p)];
    }
    // spoorwijzigingen op de stations die nog komen
    foreach ($st as $s) if (!empty($s['tch']) && ($s['ad'] ?? $s['aa']) > $now - 30) {
      [$tp, $ta] = $s['tch']; $arr = $s['pa'] !== null;
      $ev[] = ["sp-$train-{$s['name']}-$ta", "Spoorwijziging {$s['name']}", ($arr ? 'Je komt binnen' : 'Je vertrekt') . " op spoor $ta i.p.v. $tp · " . date('H:i', $arr ? $s['aa'] : $s['ad'])];
    }
    // storingen op stations van deze rit (cache 5 min)
    if ($dis === null) { $d = nsj('/v3/disruptions?isActive=true', 300); $dis = is_array($d) ? $d : []; }
    $names = array_column($st, 'name');
    foreach ($dis as $d) {
      $js = json_encode($d, JSON_UNESCAPED_UNICODE);
      foreach ($names as $n) if (strpos($js, $n) !== false) {
        $ev[] = ['d-' . ($d['id'] ?? md5($d['title'] ?? '')), '⚠ ' . ($d['title'] ?? 'Storing'), $d['timespans'][0]['situation']['label'] ?? '']; break;
      }
    }
    // eerstvolgende kruising (tegentrein richting ons vertrekstation, ±6 min)
    if (!$ended) {
      foreach (array_slice($st, $next, 3) as $s) {
        if (!$s['uic'] || $s['pd'] === null) continue;
        if (preg_match('/Baanhoek|Blauwe Zoom|Arkel/', $s['name'])) continue;   // één spoor: hier kan niet gekruist worden
        $dj = nsj('/v2/departures?uicCode=' . $s['uic'] . '&maxJourneys=25', 60); $found = false;
        foreach ($dj['payload']['departures'] ?? [] as $d) {
          $nr = (string)($d['product']['number'] ?? '');
          // tegenrichting, ook korte ritten (71xx naar Gorinchem): richting ligt aan de andere kant van dit station dan ons eindpunt
          $L = ['Dordrecht','Dordrecht Stadspolders','Sliedrecht Baanhoek','Sliedrecht','Hardinxveld Blauwe Zoom','Hardinxveld-Giessendam','Boven-Hardinxveld','Gorinchem','Arkel','Leerdam','Beesd','Geldermalsen'];
          $iD = array_search($d['direction'] ?? '', $L, true); $iS = array_search($s['name'], $L, true); $iE = array_search(end($st)['name'], $L, true);
          if ($nr === (string)$train || !empty($d['cancelled']) || $iD === false || $iS === false || $iE === false || $iD === $iS || ($iD <=> $iS) !== -($iE <=> $iS)) continue;
          $p = T($d['plannedDateTime'] ?? null); $a = T($d['actualDateTime'] ?? null) ?? $p; $ref = $s['pa'] ?? $s['pd'];
          if (!$p || abs($p - $ref) > 360) continue;
          $found = true; $dl = (int)round(($a - $p) / 60);
          $xinfo = "Kruising {$s['name']}: $nr " . ($dl > 0 ? "+$dl min" : 'op tijd') . ($a > $s['pd'] ? ' · jij wacht' : '');
          if ($dl >= 2 && $a > $s['pd']) $ev[] = ["x-$nr-$dl", "Wachten op kruising in {$s['name']}", "Trein $nr → {$d['direction']} heeft +$dl min · wachttijd ±" . gmdate('i:s', max(0, $a - $s['pd']))];
          break;
        }
        if ($found) break;
      }
    }
    // keren op het eindstation
    $turn = null;
    if ($last['aa'] && $last['aa'] - $now < 1200 && $last['uic']) {
      $dj = nsj('/v2/departures?uicCode=' . $last['uic'] . '&maxJourneys=25', 60);
      foreach ($dj['payload']['departures'] ?? [] as $d) {
        $nr = (string)($d['product']['number'] ?? ''); $p = T($d['plannedDateTime'] ?? null);
        if (!$nr || $nr === (string)$train || ($d['direction'] ?? '') !== $first['name'] || !empty($d['cancelled'])) continue;
        if ($p < $last['pa'] + 60 || $p > $last['pa'] + 2700) continue;
        if (!$turn || $p < $turn['p']) $turn = ['nr' => $nr, 'dir' => $d['direction'], 'p' => $p, 'a' => T($d['actualDateTime'] ?? null) ?? $p];
      }
    }

    // Geldermalsen: aansluitende NS-trein vertraagd vóór ons vertrek terug (ook al vóór aankomst, via de keerrit)
    $gdm = null;
    if (($first['name'] ?? '') === 'Geldermalsen') $gdm = [$first['uic'], $first['pd'], (string)$train];
    elseif (($last['name'] ?? '') === 'Geldermalsen' && $turn) $gdm = [$last['uic'], $turn['p'], $turn['nr']];
    $fdAll = $gdm ? feeders($gdm[0], $gdm[1], $gdm[2]) : [];
    foreach ($eps as $ep) {
      $sub = $subs[$ep]; $msgs = []; $seen = $sub['seen'] ?? [];
      foreach ($ev as [$k, $t, $b]) if (!in_array($k, $seen)) { $seen[] = $k; $msgs[] = ['title' => $t, 'body' => $b]; }
      $ld = $sub['lastDelay'] ?? null;
      if (!$ended) {
        if ($ld !== null && abs($cur - $ld) >= 2 && $cur >= 2) $msgs[] = ['title' => "Trein $train: +$cur min", 'body' => $st[$next]['name'] . ' verwacht ' . date('H:i', $st[$next]['aa'] ?? $st[$next]['ad']) . " (was +$ld)"];
        if ($ld === null || abs($cur - $ld) >= 2) $ld = $cur;
      }
      if (!$ended && !empty($sub['status'])) {
        $k = "st-$train-$next-$cur";
        if (!in_array($k, $seen)) {
          $seen[] = $k; $n = $st[$next];
          $msgs[] = ['tag' => 'status', 'title' => "▶ {$n['name']} " . date('H:i', $n['aa'] ?? $n['ad']) . ' · ' . ($cur > 0 ? "+$cur min" : ($cur < 0 ? "$cur min" : 'op tijd')),
                     'body' => trim(($xinfo ? "$xinfo\n" : '') . "Trein $train → {$last['name']} " . date('H:i', $last['aa']))];
        }
      }
      $ovt = (int)($sub['ovt'] ?? 3); $maxw = (int)($sub['maxw'] ?? 10);
      foreach ($fdAll as $fd) {
        $w = $fd['aa'] + $ovt * 60 - $fd['dep']; if ($w <= 0 || $w > $maxw * 60) continue;
        $k = "fd-{$fd['back']}-{$fd['nr']}-" . (int)floor($w / 120);
        if (in_array($k, $seen)) continue; $seen[] = $k;
        $msgs[] = ['title' => "Overstappers onderweg in {$fd['stn']}", 'body' => "{$fd['cat']} {$fd['nr']} uit {$fd['from']} komt " . date('H:i', $fd['aa']) . ' binnen (+' . round(($fd['aa'] - $fd['pa']) / 60) . ')' . ($fd['tr'] ? " spoor {$fd['tr']}" : '') . ". Jij vertrekt " . date('H:i', $fd['dep']) . " ({$fd['back']}) · wachten ±" . ceil($w / 60) . " min (incl. $ovt min overstap)"];
      }
      $newTrain = null;
      if ($turn) {
        $k = "turn-$train-{$turn['nr']}";
        if (!in_array($k, $seen)) { $seen[] = $k; $msgs[] = ['title' => "Keert in {$last['name']}", 'body' => "Verder als {$turn['nr']} → {$turn['dir']}, vertrek " . date('H:i', $turn['a'])]; }
        if ($ended && !empty($sub['auto']) && $now > $last['aa'] + 30) { $newTrain = $turn['nr']; $ld = null; $msgs[] = ['title' => "Doorgeschakeld naar {$turn['nr']}", 'body' => "Vertrek {$last['name']} " . date('H:i', $turn['a'])]; }
      }
      $gone = false;
      if ($msgs) { $s = push($ep, $msgs); $sent++; $gone = in_array($s, [404, 410]); }
      $changes[$ep] = ['seen' => array_slice($seen, -200), 'lastDelay' => $ld, 'train' => $newTrain, 'gone' => $gone];
    }
  }
  // dienst herkennen: nog geen dienst voor vandaag, gevolgde rit is onderweg en staat in het archief
  $today = date('Y-m-d');
  foreach ($subs as $ep => $sub) {
    $tr = (string)($sub['train'] ?? ''); if ($tr === '') continue;
    $dd = $sub['dienst']['date'] ?? ''; $hasToday = $dd === $today || ($dd === date('Y-m-d', $now - 6 * 3600) && dienstItems($sub['dienst']) && max(array_column(dienstItems($sub['dienst']), 'e')) > $now);
    if ($hasToday) continue;
    $tp = jload('tpl_' . md5($ep) . '.json', []); if (!$tp) continue;
    $c = array_values(array_filter($tp, fn($t) => in_array($tr, $t['rit'])));
    if (!$c) continue;
    $st = stops(journey($tr, 20)); if (!$st) continue;
    $dep = $st[0]['ad'] ?? $st[0]['pd']; $arr = end($st)['aa'] ?? end($st)['pa'];
    if (!$dep || $now < $dep || $now > $arr + 300) continue;                       // rit moet echt onderweg zijn
    $key = "rc-$today-$tr"; $seen = $changes[$ep]['seen'] ?? ($sub['seen'] ?? []);
    if (in_array($key, $seen)) continue; $seen[] = $key;
    $ids = array_column($c, 'id');
    $msg = count($ids) === 1 ? ['title' => "Dienst {$ids[0]} herkend", 'body' => "Rit $tr hoort bij {$ids[0]}. Tik om te controleren en toe te voegen."]
                             : ['title' => 'Dienst herkend?', 'body' => "Rit $tr past bij " . implode(' of ', $ids) . '. Tik om te kiezen.'];
    $s = push($ep, [$msg]); $sent++;
    $changes[$ep] = ['seen' => array_slice($seen, -200), 'lastDelay' => $changes[$ep]['lastDelay'] ?? ($sub['lastDelay'] ?? null), 'train' => $changes[$ep]['train'] ?? null, 'gone' => in_array($s, [404, 410])];
  }
  // dienstherinneringen voor alle toestellen met een dienst
  foreach ($subs as $ep => $sub) {
    if (empty($sub['dienst'])) continue;
    $seen = $changes[$ep]['seen'] ?? ($sub['seen'] ?? []); $msgs = [];
    foreach (dienstReminders($sub['dienst'], $now) as [$k, $t, $b]) if (!in_array($k, $seen)) { $seen[] = $k; $msgs[] = ['title' => $t, 'body' => $b]; }
    if (!empty($sub['status']) && ($ds = dienstStap($sub['dienst'], $now)) && !in_array($ds['k'], $seen)) { $seen[] = $ds['k']; $msgs[] = ['tag' => 'dienst', 'title' => $ds['title'], 'body' => $ds['body']]; }
    if (!$msgs) continue;
    $s = push($ep, $msgs); $sent++;
    $changes[$ep] = ['seen' => array_slice($seen, -200), 'lastDelay' => $changes[$ep]['lastDelay'] ?? ($sub['lastDelay'] ?? null), 'train' => $changes[$ep]['train'] ?? null, 'gone' => in_array($s, [404, 410])];
  }
  // opnieuw inlezen en alleen wijzigingen terugschrijven (de app kan intussen iets aangepast hebben)
  $fresh = jload('subs.json', []);
  foreach ($changes as $ep => $c) {
    if (!isset($fresh[$ep])) continue;
    if ($c['gone']) { unset($fresh[$ep]); @unlink(DATA . '/' . mfile($ep)); continue; }
    $fresh[$ep]['seen'] = $c['seen']; $fresh[$ep]['lastDelay'] = $c['lastDelay'];
    if ($c['train']) $fresh[$ep]['train'] = $c['train'];
  }
  jsave('subs.json', $fresh);
  return ['subs' => count($fresh), 'treinen' => count($byTrain), 'pushes' => $sent];
}

/* ---------- routes ---------- */
$a = PHP_SAPI === 'cli' ? ($argv[1] ?? '') : ($_GET['a'] ?? '');
if (PHP_SAPI !== 'cli') {
  header('Access-Control-Allow-Origin: *');
  header('Access-Control-Allow-Headers: X-Token, Content-Type');
  if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
}
function auth() { if (APP_CODE === '' || !hash_equals(APP_CODE, $_SERVER['HTTP_X_TOKEN'] ?? '')) out(['error' => 'Verkeerde servercode'], 403); }
function body() { return json_decode(file_get_contents('php://input'), true) ?: []; }

switch ($a) {
  case 'track':
    out(infra());
  case 'rain':   // Buienradar radar-nowcast (gratis, elke 5 min, 2 uur vooruit), 4 min cache
    $pts = array_slice(array_filter(explode(';', $_GET['pts'] ?? '')), 0, 14); $res = [];
    foreach ($pts as $pt) {
      [$la, $lo] = array_map('floatval', explode(',', $pt) + [0, 0]);
      $f = sys_get_temp_dir() . '/tl_rain_' . md5(round($la, 3) . ',' . round($lo, 3));
      if (is_file($f) && time() - filemtime($f) < 240) { $txt = file_get_contents($f); }
      else {
        $txt = @file_get_contents('https://gpsgadget.buienradar.nl/data/raintext?lat=' . round($la, 2) . '&lon=' . round($lo, 2), false, stream_context_create(['http' => ['timeout' => 6, 'header' => "User-Agent: TreinLive\r\n"]]));
        if ($txt !== false) @file_put_contents($f, $txt); else $txt = is_file($f) ? file_get_contents($f) : '';
      }
      $rows = [];
      foreach (preg_split('/\r?\n/', trim((string)$txt)) as $l) if (preg_match('/^(\d+)\|(\d\d:\d\d)/', $l, $m)) $rows[] = [$m[2], (int)$m[1] ? round(pow(10, ((int)$m[1] - 109) / 32), 2) : 0];
      $res[] = $rows;
    }
    header('Cache-Control: max-age=120'); out(['src' => 'Buienradar', 'r' => $res]);
  case 'vapid':
    out(['key' => b64u(vapid()[1])]);
  case 'ns':
    auth(); [$s, $b] = ns($_GET['p'] ?? '');
    http_response_code($s ?: 502); header('Content-Type: application/json'); header('Cache-Control: no-store'); echo $b; exit;
  case 'subscribe':
    auth(); $in = body(); $ep = $in['sub']['endpoint'] ?? '';
    if (!preg_match('#^https://#', $ep)) out(['error' => 'ongeldige subscription'], 400);
    $subs = jload('subs.json', []);
    $subs[$ep] = ['sub' => $in['sub'], 'train' => preg_replace('/\D/', '', $in['train'] ?? ''), 'auto' => !empty($in['auto']), 'status' => !empty($in['status']), 'seen' => $subs[$ep]['seen'] ?? [], 'lastDelay' => null, 't' => time()];
    jsave('subs.json', $subs);
    $s = push($ep, [['title' => 'Pushmeldingen staan aan', 'body' => 'Je krijgt nu meldingen voor trein ' . $subs[$ep]['train'] . ', ook als je telefoon vergrendeld is.']]);
    out(['ok' => true, 'push' => $s]);
  case 'train':
    auth(); $in = body(); $ep = $in['endpoint'] ?? ''; $subs = jload('subs.json', []);
    if (!isset($subs[$ep])) out(['error' => 'onbekend toestel, zet push opnieuw aan'], 404);
    $t = preg_replace('/\D/', '', $in['train'] ?? '');
    if ($t !== $subs[$ep]['train']) $subs[$ep]['lastDelay'] = null;
    $subs[$ep]['train'] = $t; $subs[$ep]['auto'] = !empty($in['auto']); $subs[$ep]['status'] = !empty($in['status']);
    if (isset($in['ovt'])) $subs[$ep]['ovt'] = max(1, min(10, (int)$in['ovt'])); if (isset($in['maxw'])) $subs[$ep]['maxw'] = max(1, min(15, (int)$in['maxw'])); jsave('subs.json', $subs); out(['ok' => true]);
  case 'dienst':
    auth(); $in = body(); $ep = $in['endpoint'] ?? ''; $subs = jload('subs.json', []);
    if (!isset($subs[$ep])) out(['error' => 'onbekend toestel, zet push opnieuw aan'], 404);
    $d = $in['dienst'] ?? null;
    $subs[$ep]['dienst'] = is_array($d) ? ['id' => (string)($d['id'] ?? ''), 'date' => (string)($d['date'] ?? ''), 'start' => (string)($d['start'] ?? ''), 'items' => array_slice($d['items'] ?? [], 0, 60)] : null;
    jsave('subs.json', $subs); out(['ok' => true]);
  case 'templates':
    auth(); $in = body(); $ep = $in['endpoint'] ?? ''; $subs = jload('subs.json', []);
    if (!isset($subs[$ep])) out(['error' => 'onbekend toestel, zet push opnieuw aan'], 404);
    $tp = [];
    foreach (array_slice($in['templates'] ?? [], 0, 80) as $t) {
      if (empty($t['id']) || empty($t['items'])) continue;
      $tp[] = ['id' => (string)$t['id'], 'date' => (string)($t['date'] ?? ''), 'rit' => array_values(array_unique(array_map('strval', array_column(array_filter($t['items'], fn($i) => ($i['type'] ?? '') === 'rit'), 'nr'))))];
    }
    jsave('tpl_' . md5($ep) . '.json', $tp); out(['ok' => true, 'n' => count($tp)]);
  case 'widget':   // voor de Scriptable-widget op je vergrendelscherm: huidige dienststap en wat daarna
    auth(); $subs = jload('subs.json', []); $now = time(); $best = null;
    foreach ($subs as $x) if (!empty($x['dienst']['items']) && ($best === null || ($x['dienst']['date'] ?? '') > ($best['date'] ?? ''))) $best = $x['dienst'];
    $GLOBALS['dsW'] = null; $r = $best ? dienstStap($best, $now) : null;
    out(['now' => $now, 'dienst' => $best ? ($best['id'] ?? '') : '', 'datum' => $best['date'] ?? '', 'stap' => $r ? $GLOBALS['dsW'] : null]);
  case 'health':   // controle achtergrondmeldingen: draait de cron, kent de server dit toestel?
    auth(); $in = body(); $ep = $in['endpoint'] ?? ''; $subs = jload('subs.json', []); $c = jload('cron_last.json', []); $x = $subs[$ep] ?? null;
    $r = ['now' => time(), 'cron' => $c['t'] ?? null, 'known' => (bool)$x, 'train' => $x['train'] ?? '', 'status' => !empty($x['status']), 'dienst' => !empty($x['dienst']['items']), 'dienstDate' => $x['dienst']['date'] ?? ''];
    if ($x && !empty($in['test'])) $r['push'] = push($ep, [['title' => 'Testmelding Trein live', 'body' => 'Komt deze binnen terwijl de app dicht is? Dan werken achtergrondmeldingen.']]);
    out($r);
  case 'unsubscribe':
    auth(); $in = body(); $subs = jload('subs.json', []); unset($subs[$in['endpoint'] ?? '']); jsave('subs.json', $subs); out(['ok' => true]);
  case 'latest':
    $ep = $_GET['ep'] ?? ''; $subs = jload('subs.json', []);
    if (!isset($subs[$ep])) out(['msgs' => []]);
    $f = mfile($ep); $m = jload($f, []); jsave($f, []); out(['msgs' => $m]);
  case 'history':   // dagboek van één dag: api.php?a=history&d=2026-12-16
    auth(); $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['d'] ?? '') ? $_GET['d'] : date('Y-m-d'); $t = strtotime("$d 12:00");
    $days = array_map(fn($f) => substr(basename($f), 5, 10), glob(DATA . '/hist-*.json') ?: []); sort($days);
    out(['dag' => $d, 'dagen' => $days] + histLoad($t));
  case 'bruggen':   // controle: welke brugmeldingen rond de lijn staat er nu in de NDW-feed
    auth(); out(['bruggen' => BRUGGEN, 'gevonden' => array_values(ndwBridges(300))]);
  case 'testpush':   // testmelding vanaf je computer: api.php?a=testpush&k=CRON_KEY&t=Titel&b=Tekst
    if (CRON_KEY === '' || !hash_equals(CRON_KEY, $_GET['k'] ?? '')) out(['error' => 'cron-sleutel'], 403);
    $t = substr(trim($_GET['t'] ?? '') ?: 'Testmelding Trein live', 0, 80); $b = substr(trim($_GET['b'] ?? '') ?: 'Verstuurd vanaf je computer om ' . date('H:i:s'), 0, 200);
    $res = []; foreach (jload('subs.json', []) as $ep => $x) $res[] = ['trein' => $x['train'] ?? '', 'status' => push($ep, [['title' => $t, 'body' => $b]])];
    out(['verstuurd' => count($res), 'resultaat' => $res, 'ok' => 'status 201 = aangekomen bij Apple']);
  case 'cron':
    if (PHP_SAPI !== 'cli' && (CRON_KEY === '' || !hash_equals(CRON_KEY, $_GET['k'] ?? ''))) out(['error' => 'cron-sleutel'], 403);
    out(cron());
  default:
    out(['ok' => true, 'app' => 'Trein live server']);
}
