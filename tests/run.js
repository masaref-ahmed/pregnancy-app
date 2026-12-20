#!/usr/bin/env node
/*
 * Regression tests for the code-review fixes.
 * Static source assertions run with plain node (no install needed).
 * UI assertions run only when playwright is installed (`npm i playwright`).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0, skip = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (detail ? '  | ' + detail : '')); }
}
function skipped(name, why) { skip++; console.log('SKIP ' + name + '  | ' + why); }

const receiver = read('src/com/instinct/pregnancy/ReminderReceiver.java');
const boot = read('src/com/instinct/pregnancy/ReminderBoot.java');
const activity = read('src/com/instinct/pregnancy/MainActivity.java');
const manifest = read('AndroidManifest.xml');
const tools2 = read('assets/app/tools2.js');
const tools3 = read('assets/app/tools3.js');

// 1. cancel() must reuse the exact PendingIntent the alarm was set with
ok('1a cancel uses the same action (ACT_FIRE) and requestCode as the alarm',
  /firePi\(Context c, int code\)[\s\S]{0,220}setAction\(ACT_FIRE\)[\s\S]{0,220}getBroadcast\(c, code, i, flags\)/.test(receiver));
ok('1b cancel clears the old medicine text so a re-used code cannot show a stale name',
  /remove\("med_name_" \+ code\)[\s\S]{0,120}remove\("med_dose_" \+ code\)/.test(receiver) &&
  /remove\("med_time_" \+ code\)/.test(receiver));

// 2. exact alarms, one shot + reschedule, local wall clock
ok('2a medicine alarms use setExactAndAllowWhileIdle',
  /setExactAndAllowWhileIdle\(AlarmManager\.RTC_WAKEUP/.test(receiver));
ok('2b medicine alarms no longer use setInexactRepeating',
  !/scheduleAt[\s\S]{0,600}setInexactRepeating/.test(receiver));
ok('2c the next dose is scheduled after each fire',
  /scheduleAt\(c, am, code, Integer\.parseInt\(hm\[0\]\)/.test(receiver));
ok('2d schedule time is computed from the local calendar (DST safe)',
  /Calendar\.getInstance\(\)[\s\S]{0,200}set\(Calendar\.HOUR_OF_DAY, hour\)/.test(receiver));
ok('2e exact-alarm permission is declared',
  /USE_EXACT_ALARM/.test(manifest) && /SCHEDULE_EXACT_ALARM/.test(manifest));

// 3. reminders come back after update / timezone / clock change
ok('3a manifest listens for package replace, time and timezone changes',
  /MY_PACKAGE_REPLACED/.test(manifest) && /TIMEZONE_CHANGED/.test(manifest) && /TIME_SET/.test(manifest));
ok('3b the boot receiver reschedules whatever action wakes it',
  /onReceive[\s\S]{0,400}scheduleAll\(c, meds\)/.test(boot) && /scheduleWater/.test(boot));

// 4. ultrasound image picking works end to end
ok('4a window.__picked is defined in the app', /window\.__picked\s*=\s*function/.test(tools2));
ok('4b the picked image lands in the scan form preview', /__picked[\s\S]{0,220}s-prev/.test(tools2));
ok('4c native decode is sampled (inSampleSize)', /inSampleSize/.test(activity) && /inJustDecodeBounds/.test(activity));
ok('4d out-of-memory while decoding is caught', /catch \(OutOfMemoryError/.test(activity));
ok('4e EXIF rotation is applied', /ExifInterface/.test(activity) && /postRotate/.test(activity));

// 5. no calls into native methods that do not exist
const jsAll = ['assets/app/tools.js', 'assets/app/tools2.js', 'assets/app/tools3.js', 'assets/app/index.html']
  .map(read).join('\n');
ok('5a Native.setReminder is gone from the app code', !/Native\.setReminder/.test(jsAll));
ok('5b Native.reminderInfo is gone from the app code', !/Native\.reminderInfo/.test(jsAll));

// 6. Notification.Action.Builder(null, ...) needs API 23
ok('6a minSdk is 23 or higher', /minSdkVersion="(\d+)"/.test(manifest) && Number(RegExp.$1) >= 23,
  (manifest.match(/minSdkVersion="(\d+)"/) || [])[0]);

// version bump + no backup (item 18/16 groundwork, checked here so it cannot regress)
ok('v1 versionCode is bumped above 1', Number((manifest.match(/versionCode="(\d+)"/) || [0, '1'])[1]) > 1);
ok('v2 android:allowBackup is false', /allowBackup="false"/.test(manifest));


// ---- part 2: logic fixes (7-15) ----
const indexHtml = read('assets/app/index.html');
const tools = read('assets/app/tools.js');

ok('7a a scan with no weeks does not change the due date', /function eddScan\(\)\{if\(!S\.scanDate\)return null;[^}]*if\(!ga\)return null;/.test(indexHtml));
ok('7b re-dating only when the scan differs from the period by more than 7 days', /Math\.abs\(diffDays\(el,es\)\)>7/.test(indexHtml));
ok('8a esc() no longer rewrites digit ranges', !/function esc\(s\)\{return fixBidi/.test(indexHtml));
ok('8b the bidi fix survives as dataText() for dataset strings', /function dataText\(s\)\{return fixBidi\(s\);\}/.test(indexHtml));
ok('9a contraction stats only look at the last two hours', /now-c\.s<=2\*60\*60\*1000/.test(tools));
ok('9b 5-1-1 needs an hour of sustained pattern', /span>=60\*60\*1000/.test(tools));
ok('10 gain card compares the reading against the week it was taken', /weekAtDate\(lw\.d\)/.test(read('assets/app/tools2.js')));
ok('11 checklist ids are unique', /baby_bag/.test(tools) && /hosp_bag/.test(tools) && !/\['bag',/.test(tools));
ok('11b the old saved "bag" tick is migrated', /r\.checklist\['bag'\]/.test(indexHtml));
ok('12a the week card follows the opened week', /curWeek&&curWeek>=1&&curWeek<=40/.test(read('assets/app/tools2.js')));
ok('12b crown-heel wording only from week 20', /n>=20[\s\S]{0,160}من الراس للكعب/.test(read('assets/app/tools2.js')));
ok('14a a future or 300+ day old period date is refused', /checkLmp/.test(indexHtml) && /أقدم من ٣٠٠ يوم/.test(indexHtml));
ok('14b implausible pre-pregnancy weight/height is refused', /checkProfile/.test(indexHtml) && /بين ٣٠ و٢٠٠/.test(indexHtml));
ok('14c water reminder under 15 minutes is refused', /أقل مدة للتذكير ١٥ دقيقة/.test(read('assets/app/tools3.js')));
ok('15 corrupt stored state is sanitised on load', /function sanitize\(r\)/.test(indexHtml) && /sanitize\(r\);/.test(indexHtml));


const t2 = read('assets/app/tools2.js');
ok('13a the doctor PDF paginates instead of using a fixed two pages', /function pdfPages\(\)/.test(t2) && !/var pages=\[pdfPage1\(\),pdfPage2\(\)\]/.test(t2));
ok('13b rows spill onto a continuation page before the paper ends', /if\(y\+need>Y_LIMIT\)\{ flush\(false\); \}/.test(t2));
ok('13c every page gets a page-number footer', /num\(k\+1\)/.test(t2) && /num\(total\)/.test(t2));
const pdfFn = (t2.split('function pdfPages()')[1] || '').split('function wrapText')[0];
ok('13d the PDF canvas draws notes without HTML escaping', !/esc\(/.test(pdfFn) && /String\(v\.note\|\|/.test(pdfFn));


// ---- part 3: security and build (16-18) ----
const buildSh = read('build.sh');
ok('16a universal file access from file:// is off', /setAllowUniversalAccessFromFileURLs\(false\)/.test(activity) && !/setAllowUniversalAccessFromFileURLs\(true\)/.test(activity));
ok('16b shared file names are sanitised', /safeFileName/.test(activity));
ok('16c ShareProvider.query returns OpenableColumns', /MatrixCursor/.test(read('src/com/instinct/pregnancy/ShareProvider.java')));
ok('18a the keystore password is not in build.sh or README', !/pregapp2026/.test(buildSh) && !/pregapp2026/.test(read('README.md')));
ok('18b the build fails instead of creating a new keystore', /exit 1/.test(buildSh) && !/keytool -genkeypair/.test(buildSh));
ok('18c build paths are overridable instead of hardcoded', /JAVA_HOME:-/.test(buildSh) && /ANDROID_SDK:-/.test(buildSh));
ok('18d versionCode increments on every build', /version\.code/.test(buildSh));
ok('18e git ignores the keystore, the password file and build output', /\.jks/.test(read('.gitignore')) && /\.keystore\.pass/.test(read('.gitignore')));


// ---- part 4: design and UX (19-21) ----
ok('19a muted text is darker on the light themes', /--muted:#6F5A4E/.test(indexHtml) && /--muted:#4C605B/.test(indexHtml));
ok('19b accent is dark enough for white button text', /--accent:#B4552F/.test(indexHtml) && /--accent:#0B6E62/.test(indexHtml) && /--accent:#8A6A24/.test(indexHtml));
ok('20 a reading of 140/90 or higher shows a pre-eclampsia warning', /140\|\|\+lb\.di>=90/.test(read('assets/app/tools.js')) && /تسمم الحمل/.test(read('assets/app/tools.js')));
ok('21a Arabic decimal separator in numbers', /\\u066B/.test(indexHtml));
ok('21b the overdue line has a space before the number', /فات الموعد بـ '\+num/.test(indexHtml));
ok('21c the delete button is a 40px tap target', /\.del\{width:40px;height:40px/.test(indexHtml));
ok('21d no horizontal scrolling on narrow screens', /overflow-x:hidden/.test(indexHtml) && /max-width:340px/.test(indexHtml));
ok('21e the water screen has a working cup counter', /cupsToday/.test(read('assets/app/tools3.js')) && /btnCup/.test(read('assets/app/tools3.js')));


ok('17a scan images are written to files, not into the saved state', /saveScanImage/.test(activity) && /getFilesDir\(\), \"scans\"/.test(activity));
ok('17b the app stores only the file path on a scan', /imgPath/.test(t2) && /Native\.saveScanImage/.test(t2));
ok('17c stored images are read back through the bridge', /readScanImage/.test(activity) && /loadScanImages/.test(t2));
ok('17d deleting a scan deletes its file', /deleteScanImage/.test(activity) && /deleteScanImage\(v\.imgPath\)/.test(t2));
ok('17e reading a path outside the scans dir is refused', /startsWith\(dir\.getCanonicalPath\(\)\)/.test(activity));


ok('22a nothing calls the removed reminder card any more', !/bindReminder\(\)/.test(indexHtml) && !/reminderCard\(\)/.test(indexHtml));
ok('22b the page scroller is not clamped (no overflow-x on html/body)', !/html,body\{overflow-x:hidden\}/.test(indexHtml) && /overscroll-behavior-y:auto/.test(indexHtml));
ok('22c the webview allows vertical scrolling', /setOverScrollMode\(View\.OVER_SCROLL_IF_CONTENT_SCROLLS\)/.test(activity) && /setVerticalScrollBarEnabled\(true\)/.test(activity));

(async () => {
  // UI checks need a browser; run them only when playwright is present
  let chromium = null;
  try { chromium = require('playwright').chromium; } catch (e) { /* not installed */ }
  if (!chromium) {
    skipped('U1 kick counter, meds and scans screens render', 'playwright not installed');
    return finish();
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.join(ROOT, 'assets/app/index.html'));
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('preg.state.v1', JSON.stringify({ name: 'مريم', lmp: '2026-05-15', scanDate: '', scanW: 0, scanD: 0, theme: 'a' }));
  });
  await page.reload();
  for (const r of ['kicks', 'contra', 'vitals', 'meds', 'scans', 'pdf', 'card', 'checklist']) {
    await page.evaluate((route) => go(route), r);
    const len = await page.evaluate(() => document.getElementById('main').innerHTML.length);
    ok('U-' + r + ' screen renders', len > 200, len);
  }
  ok('U window.__picked accepts an image', await page.evaluate(() => {
    let called = false;
    try { window.__picked('data:image/jpeg;base64,AAAA'); called = true; } catch (e) { called = false; }
    return called;
  }));
  ok('U no JS errors on any screen', errors.length === 0, errors.slice(0, 3).join(' ; '));
  await browser.close();
  finish();
})();

function finish() {
  console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + skip + ' skipped');
  process.exit(fail === 0 ? 0 : 1);
}
