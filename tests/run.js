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
