package com.instinct.pregnancy;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.media.ExifInterface;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

public class MainActivity extends Activity {
    private static final int REQ_FILE = 1001;
    private static final int REQ_CAMERA = 1002;
    private static final int REQ_NOTIF = 1003;

    private WebView web;
    private SharedPreferences prefs;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraUri;

    public class StateBridge {
        @JavascriptInterface
        public String loadState() {
            return prefs.getString("app_state", "");
        }
        @JavascriptInterface
        public void saveState(String json) {
            prefs.edit().putString("app_state", json == null ? "" : json).apply();
        }
    }

    public class ShareBridge {
        @JavascriptInterface
        public boolean available() { return true; }

        @JavascriptInterface
        public void shareImage(String base64, String text) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File f = new File(getCacheDir(), "week-card.png");
                FileOutputStream out = new FileOutputStream(f);
                out.write(bytes);
                out.close();
                shareUri(ShareProvider.uriFor(MainActivity.this, f.getName()), "image/png", text);
            } catch (Exception e) {
                toast("مش قادر أجهّز الصورة");
            }
        }

        @JavascriptInterface
        public String saveScanImage(String base64, String name) {
            try {
                File dir = new File(getFilesDir(), "scans");
                if (!dir.exists()) dir.mkdirs();
                String safe = safeFileName(name);
                if (!safe.contains(".")) safe = safe + ".jpg";
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File f = new File(dir, safe);
                FileOutputStream out = new FileOutputStream(f);
                out.write(bytes);
                out.close();
                return f.getAbsolutePath();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String readScanImage(String path) {
            try {
                if (path == null || path.length() == 0) return "";
                File dir = new File(getFilesDir(), "scans");
                File f = new File(path);
                if (!f.getCanonicalPath().startsWith(dir.getCanonicalPath())) return "";
                if (!f.exists() || f.length() > 8L * 1024 * 1024) return "";
                java.io.FileInputStream in = new java.io.FileInputStream(f);
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                in.close();
                return "data:image/jpeg;base64," + Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void deleteScanImage(String path) {
            try {
                File dir = new File(getFilesDir(), "scans");
                File f = new File(path == null ? "" : path);
                if (f.getCanonicalPath().startsWith(dir.getCanonicalPath()) && f.exists()) f.delete();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void shareFile(String base64, String mime, String name, String text) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String safe = safeFileName(name);
                File f = new File(getCacheDir(), safe);
                FileOutputStream out = new FileOutputStream(f);
                out.write(bytes);
                out.close();
                shareUri(ShareProvider.uriFor(MainActivity.this, f.getName()), mime, text);
            } catch (Exception e) {
                toast("مش قادر أجهّز الملف");
            }
        }

        @JavascriptInterface
        public void setMeds(String json) {
            ReminderReceiver.scheduleAll(MainActivity.this, json);
        }

        @JavascriptInterface
        public void setWater(int minutes, int fromHour, int toHour, boolean on) {
            ReminderReceiver.scheduleWater(MainActivity.this, minutes, fromHour, toHour, on);
            if (on) ensureNotifPermission();
        }

        @JavascriptInterface
        public boolean notifGranted() {
            if (Build.VERSION.SDK_INT < 33) return true;
            return checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void askNotif() {
            ensureNotifPermission();
        }

        @JavascriptInterface
        public void testNotification() {
            ensureNotifPermission();
            Intent i = new Intent(MainActivity.this, ReminderReceiver.class);
            i.setAction(ReminderReceiver.ACT_TEST);
            sendBroadcast(i);
        }

        @JavascriptInterface
        public String medLog() {
            return prefs.getString("med_log", "");
        }

        @JavascriptInterface
        public void clearMedLog() {
            prefs.edit().putString("med_log", "").apply();
        }
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show(); }
        });
    }

    private void shareUri(Uri uri, String mime, String text) {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        if (text != null && text.length() > 0) send.putExtra(Intent.EXTRA_TEXT, text);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, "شاركي");
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(chooser);
        } catch (Exception e) {
            toast("مفيش تطبيق يفتح ده");
        }
    }

    private void ensureNotifPermission() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            runOnUiThread(new Runnable() {
                public void run() {
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
                }
            });
        }
    }


    /** Only a plain file name ever reaches the cache dir. */
    static String safeFileName(String name) {
        String n = name == null ? "" : name;
        n = n.replaceAll(".*[/\\\\]", "");
        n = n.replaceAll("[^A-Za-z0-9._-]", "_");
        if (n.length() == 0 || n.equals(".") || n.equals("..")) n = "share.bin";
        if (n.length() > 64) n = n.substring(n.length() - 64);
        return n;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#FBF4EF"));
        web.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        web.setVerticalScrollBarEnabled(true);
        web.setHorizontalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= 16) {
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(false);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("file://") || url.startsWith("about:"))) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) { }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = cb;
                try {
                    if (params.isCaptureEnabled()) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Images.Media.TITLE, "sonar");
                        cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                        Intent take = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        if (cameraUri != null) take.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                        startActivityForResult(take, REQ_CAMERA);
                    } else {
                        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                        pick.addCategory(Intent.CATEGORY_OPENABLE);
                        pick.setType("image/*");
                        startActivityForResult(Intent.createChooser(pick, "اختاري صورة"), REQ_FILE);
                    }
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        prefs = getSharedPreferences("pregnancy_app", MODE_PRIVATE);
        web.addJavascriptInterface(new StateBridge(), "Android");
        web.addJavascriptInterface(new ShareBridge(), "Native");

        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIF);
        }

        setContentView(web);
        web.loadUrl("file:///android_asset/app/index.html");
    }


    /** Decode at a bounded size so a 12MP camera shot cannot blow the heap. */
    private Bitmap decodeSampled(Uri uri, int max) throws Exception {
        BitmapFactory.Options probe = new BitmapFactory.Options();
        probe.inJustDecodeBounds = true;
        InputStream in = getContentResolver().openInputStream(uri);
        BitmapFactory.decodeStream(in, null, probe);
        if (in != null) in.close();
        int sample = 1;
        int big = Math.max(probe.outWidth, probe.outHeight);
        while (big / sample > max * 2) sample *= 2;
        BitmapFactory.Options opt = new BitmapFactory.Options();
        opt.inSampleSize = sample;
        try {
            in = getContentResolver().openInputStream(uri);
            Bitmap bmp = BitmapFactory.decodeStream(in, null, opt);
            if (in != null) in.close();
            if (bmp == null) return null;
            int w = bmp.getWidth(), h = bmp.getHeight();
            if (w > max || h > max) {
                float k = Math.min((float) max / w, (float) max / h);
                Bitmap scaled = Bitmap.createScaledBitmap(bmp, Math.round(w * k), Math.round(h * k), true);
                if (scaled != bmp) bmp.recycle();
                bmp = scaled;
            }
            return bmp;
        } catch (OutOfMemoryError oom) {
            return null;
        }
    }

    /** EXIF orientation in degrees, 0 when unknown. */
    private int exifRotation(Uri uri) {
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            ExifInterface exif = new ExifInterface(in);
            if (in != null) in.close();
            int o = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            if (o == ExifInterface.ORIENTATION_ROTATE_90) return 90;
            if (o == ExifInterface.ORIENTATION_ROTATE_180) return 180;
            if (o == ExifInterface.ORIENTATION_ROTATE_270) return 270;
        } catch (Exception ignored) { }
        return 0;
    }
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILE && req != REQ_CAMERA) return;
        if (filePathCallback == null) return;
        Uri uri = null;
        if (res == RESULT_OK) {
            if (req == REQ_CAMERA) uri = cameraUri;
            else if (data != null && data.getData() != null) uri = data.getData();
        }
        if (uri == null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
            return;
        }
        try {
            Bitmap src = decodeSampled(uri, 1000);
            if (src == null) throw new Exception("no bitmap");
            int rot = exifRotation(uri);
            if (rot != 0) {
                Matrix mtx = new Matrix();
                mtx.postRotate(rot);
                Bitmap rotated = Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), mtx, true);
                if (rotated != src) { src.recycle(); src = rotated; }
            }
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            src.compress(Bitmap.CompressFormat.JPEG, 82, bos);
            String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            web.evaluateJavascript("window.__picked && window.__picked('data:image/jpeg;base64," + b64 + "')", null);
        } catch (Exception e) {
            toast("مش قادر أقرا الصورة");
            web.evaluateJavascript("window.__picked && window.__picked(null)", null);
        }
        filePathCallback.onReceiveValue(null);
        filePathCallback = null;
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == REQ_NOTIF && res.length > 0 && res[0] != PackageManager.PERMISSION_GRANTED) {
            toast("من غير إذن الإشعارات مش هقدر أفكّرك.");
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__back&&window.__back())?1:0", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"\"1\"".equals(value) && !"1".equals(value)) {
                    MainActivity.super.onBackPressed();
                }
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }
}
