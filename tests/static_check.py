#!/usr/bin/env python3
"""Static consistency checks for a machine without Gradle. usage: python3 tests/static_check.py"""
import re, sys, json, pathlib, xml.etree.ElementTree as ET
A = pathlib.Path(__file__).resolve().parent.parent; M = A / 'app/src/main'; R = M / 'res'; W = M / 'assets/web'; PKG = 'com.eastasia.festivalwidget'
NS = '{http://schemas.android.com/apk/res/android}'; bad = []; n = 0
def ok(c, msg):
    global n; n += 1
    if not c: bad.append(msg)
kt = {p.name: p.read_text() for p in (M / 'java').rglob('*.kt')}; allkt = '\n'.join(kt.values())
for p in (M / 'java').rglob('*.kt'):
    t = p.read_text(); ok(t.startswith('package ' + PKG + '\n') and str(p.parent).endswith(PKG.replace('.', '/')), f'package {p}')
    body = re.sub(r'"""(?:.|\n)*?"""|"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\])\'|//[^\n]*|/\*(?:.|\n)*?\*/', '', t)
    for a, b in ('{}', '()', '[]'): ok(body.count(a) == body.count(b), f'unbalanced {a}{b} {p.name}')
    for i in re.findall(r'^import ([\w.]+)$', t, re.M): ok(re.search(r'\b' + i.split('.')[-1] + r'\b', re.sub(r'^import .*$', '', t, flags=re.M)), f'unused import {i} in {p.name}')
g = (A / 'app/build.gradle.kts').read_text(); ok(f'applicationId = "{PKG}"' in g and f'namespace = "{PKG}"' in g and 'minSdk = 26' in g, 'gradle ids'); ok(not re.search(r'[Pp]assword|keystore/|\.jks', g), 'signing secrets')
ok(re.findall(r'implementation\("([^:"]+:[^:"]+)', g) == ['androidx.core:core-ktx', 'androidx.webkit:webkit'], 'dependencies')
m = ET.parse(M / 'AndroidManifest.xml').getroot(); perms = [e.get(NS + 'name') for e in m.iter('uses-permission')]; ok('android.permission.INTERNET' not in perms, 'INTERNET')
for t in ('activity', 'service', 'receiver'):
    for e in m.iter(t): c = e.get(NS + 'name'); ok(re.search(r'class ' + c.lstrip('.') + r'\b', allkt), 'manifest class ' + c)
# resources: every R.x.y / @x/y must exist, all locales complete, placeholders equal
have = {}
for f in R.rglob('*.xml'):
    d = f.parent.name; ET.parse(f)
    if d.startswith('values'):
        for e in ET.parse(f).getroot(): have.setdefault({'string': 'string', 'color': 'color', 'style': 'style'}[e.tag], set()).add(e.get('name').replace('.', '_'))
    else: have.setdefault(d.split('-')[0], set()).add(f.stem)
    have.setdefault('id', set()).update(re.findall(r'@\+id/(\w+)', f.read_text()))
used = set(re.findall(r'(?<!android\.)\bR\.(\w+)\.(\w+)', allkt))
for f in [*R.rglob('*.xml'), M / 'AndroidManifest.xml']: used |= {(a, b.replace('.', '_')) for a, b in re.findall(r'"@(\w+)/([\w.]+)"', f.read_text())}
for a, b in sorted(used): ok(b in have.get(a, ()), f'missing resource {a}/{b}')
def strings(d): return {e.get('name'): e.text for e in ET.parse(R / d / 'strings.xml').getroot()}
base = strings('values'); ph = lambda s: sorted(re.findall(r'%\d\$\w', s))
for d in ('values-zh-rTW', 'values-ja', 'values-ko'):
    s = strings(d); ok(s.keys() == base.keys(), f'{d} keys')
    for k in base: ok(ph(s.get(k, '')) == ph(base[k]), f'{d} placeholders {k}')
for k in base: ok(('string', k) in used, 'unused string ' + k)
# packs <-> Kotlin
ids = re.findall(r'"([\w-]+)"', re.search(r'val IDS = listOf\((.*?)\)', kt['PackRepo.kt']).group(1)); ok(sorted(ids) == sorted(p.parent.name for p in W.glob('packs/*/pack.json')), 'pack ids')
js = '\n'.join(p.read_text() for p in W.rglob('*.js'))
for i in ids:
    for e in json.loads((W / f'packs/{i}/pack.json').read_text())['effects']: ok(f'"{e["id"]}" -> ' in kt['PackRepo.kt'] or e['id'] == 'fireworks', 'native icon ' + e['id']); ok(f'register("{e["id"]}"' in js, 'effect ' + e['id'])
# lunar tables identical in JS and Kotlin
tab = lambda t: [re.findall(r'0x[0-9a-f]{5}\b', b) for b in re.split(r'\bKR\b', re.sub(r'(?s)/\*.*?\*/|//[^\n]*', '', t), maxsplit=1)]
a, b = tab((W / 'core/lunar.js').read_text()), tab(kt['LunarCalendar.kt'])
for x, y in zip(a, b): ok(x[:201] == y[:201] and len(x[:201]) == 201, 'lunar table mismatch')
# host bridge: every host.x used in JS exists in Kotlin, every FestivalApp.x used in Kotlin exists in JS
for f in set(re.findall(r'host\.(\w+)\(', js)): ok(re.search(r'@JavascriptInterface\s+fun ' + f + r'\(', allkt), 'bridge ' + f)
api = js[js.index('window.FestivalApp = {'):]
for f in set(re.findall(r'FestivalApp\.(\w+)\(', allkt)): ok(re.search(r'\b' + f + r':', api), 'web api ' + f)
# offline + brand + glow rules
src = [p for p in A.rglob('*') if p.is_file() and p.suffix in {'.kt', '.kts', '.xml', '.js', '.css', '.html', '.svg', '.json', '.ps1', '.md', '.properties'}]
for p in src:
    t = p.read_text(errors='ignore'); ok(not re.search(r'\bbing|microsoft|必应|必應', t, re.I), f'brand in {p.relative_to(A)}'); ok(not re.search(r'christmas|圣诞|聖誕', t, re.I) or p.suffix == '.md', f'old theme in {p.relative_to(A)}')
    if W in p.parents: ok(not [u for u in re.findall(r'https?://[^\s"\')]+', t) if 'www.w3.org' not in u], f'url in {p.name}')
ok('shadowBlur' not in re.sub(r'(?s)/\*.*?\*/', '', js), 'shadowBlur used')
# light strings were replaced by the firecracker scene
for i in ids:
    p = json.loads((W / f'packs/{i}/pack.json').read_text()); e = [x['id'] for x in p['effects']]
    ok('lights' not in json.dumps(p), 'lights left in pack ' + i); ok(('firecracker' in e) == i.startswith('zh'), 'firecracker pack ' + i); ok(all(f['recommend'] in e for f in p['festivals']), 'recommend ' + i)
for p in src:
    if p.name not in ('static_check.py', 'DELIVERY_REPORT.md'): ok(not re.search(r'["\'=/_]lights\b|\blights:\[|彩灯|彩燈', p.read_text(errors='ignore')), f'lights reference in {p.relative_to(A)}')
# panel: measured, never estimated; no plain View spacer (it swallows the height of the rows below)
fc = kt['FloatingControllerView.kt']; ok('estCardHeight' not in fc and 'addView(View(context)' not in fc and 'addView(Space(context)' in fc, 'panel layout rules')
# interact mode: one place changes the flag, every exit path reaches exitInteractMode()
sv = kt['OverlayService.kt']; body = lambda name: (lambda t: t[:t.index('\n    }\n')])(sv[sv.index('fun ' + name + '('):])
ok(len(re.findall(r'\.flags = ', sv)) == 2 and sv.count('FLAG_NOT_TOUCHABLE') == 2, 'touchable flag written elsewhere')
for f in ('openMainActivityFromOverlay', 'hideFabFromOverlay', 'onDestroy', 'applyVisibilityAndPowerState'): ok('exitInteractMode()' in body(f), 'interact exit missing in ' + f)
ok(re.search(r'ACTION_STOP\) \{\s+exitInteractMode\(\)', sv) and 'onExitInteract = { exitInteractMode() }' in sv and 'setOnClickListener { exitInteractMode() }' in sv and 'postDelayed(interactTimeout, INTERACT_IDLE_MS)' in sv and 'INTERACT_IDLE_MS = 30_000L' in sv, 'interact exits')
# opacity: 80 % default on both sides, window alpha is reported after it changes
wp = kt['WidgetPrefs.kt']; ok('DEFAULT_OPACITY = 0.8f' in wp and "getFloat(KEY_OPACITY, DEFAULT_OPACITY)" in wp and 'opacity: 0.8, opacitySet: false' in js and 'state.opacitySet = true' in js, 'opacity default')
for f in ('enterInteractMode', 'exitInteractMode'): ok(body(f).index('setOverlayTouchable(') < body(f).index('pushInteractToWeb()'), 'window alpha pushed too early in ' + f)
# app name: one per pack, same in the native strings; the placeholder is gone
for i, d in {'zh-CN': 'values', 'zh-TW': 'values-zh-rTW', 'ja': 'values-ja', 'ko': 'values-ko'}.items():
    nm = json.loads((W / f'packs/{i}/pack.json').read_text())['appName']; s = strings(d); ok(s['app_name'] == nm and s['notif_title'].startswith(nm + ' '), 'app name ' + i)
for p in src:
    if p.name not in ('NAMES.md', 'DELIVERY_REPORT.md'): ok(not re.search('节日动效|節日動效|季節エフェクト', p.read_text(errors='ignore')), f'placeholder name in {p.relative_to(A)}')
ok('福满屏' in (A / 'README.md').read_text().split('\n')[0] and 'pack.appName' in (W / 'core/share.js').read_text() and 'R.id.widget_brand' in kt['FestivalAppWidget.kt'], 'app name places')
# music and extra packs: same defaults on both sides, every setting saved and loaded, no audio files, permissions unchanged
ok('musicApp: true, musicOverlay: true, extraPacks: false' in js and 'val musicApp: Boolean = true' in wp and 'val musicOverlay: Boolean = true' in wp and 'getBoolean(KEY_MUSIC_APP, true)' in wp and 'getBoolean(KEY_MUSIC_OVERLAY, true)' in wp, 'music defaults')
for k, c in {'musicApp': 'MUSIC_APP', 'musicOverlay': 'MUSIC_OVERLAY', 'extraPacks': 'EXTRA_PACKS'}.items(): ok(f'obj.put("{k}"' in wp and f'obj.optBoolean("{k}"' in wp and f'.putBoolean(KEY_{c}, state.{k})' in wp, 'setting ' + k)
ex = lambda t, r: sorted(re.findall(r'"(\w+)"', re.search(r, t).group(1))); ok(ex(js, r'EXTRA = \[(.*?)\]') == ex(kt['PackRepo.kt'], r'EXTRA_IDS = setOf\((.*?)\)') == ['ja', 'ko'], 'extra packs differ')
# one-time change of defaults: behind the only access to the store, forces 80 %, forgets the old "off", marks itself done in the same edit
mg = wp[wp.index('private fun migrate('):]; mg = mg[:mg.index('\n    }\n')]
ok('.also { migrate(it) }' in wp and sum(t.count('getSharedPreferences(') for t in kt.values()) == 1 and '@Synchronized\n    private fun migrate(' in wp, 'migration can be bypassed')
ok('KEY_DEFAULTS_VERSION, 0) >= DEFAULTS_VERSION) return' in mg and mg.count('sp.edit()') == 1 and all(x in mg for x in ('.putFloat(KEY_OPACITY, DEFAULT_OPACITY)', '.putBoolean(KEY_OPACITY_SET, false)', '.remove(KEY_MUSIC_OVERLAY)', '.putInt(KEY_DEFAULTS_VERSION, DEFAULTS_VERSION)')), 'migration content')
ok(wp.count('KEY_DEFAULTS_VERSION') == 3, 'migration flag written elsewhere')
ok(not [p for p in M.rglob('*') if p.suffix.lower() in {'.mp3', '.ogg', '.wav', '.m4a', '.mid', '.aac', '.flac'}], 'audio file'); ok(js.count('music.set(') == 1, 'music decided in one place')
ok(sorted(p.split('.')[-1] for p in perms) == ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'POST_NOTIFICATIONS', 'SYSTEM_ALERT_WINDOW', 'VIBRATE'], 'permissions ' + str(perms))
ok(re.findall(r'<h3 data-t="(\w+)"', (W / 'index.html').read_text()) == ['festivalSection', 'effects', 'musicSection', 'display', 'packTitle'], 'sheet order')
print(f'{"FAIL" if bad else "PASS"} {n - len(bad)}/{n} static checks'); [print('  -', b) for b in bad]; sys.exit(bool(bad))
