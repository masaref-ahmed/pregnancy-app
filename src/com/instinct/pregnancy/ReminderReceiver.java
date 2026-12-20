package com.instinct.pregnancy;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class ReminderReceiver extends BroadcastReceiver {
    private static final String CH = "pregnancy_reminders";
    public static final String ACT_FIRE = "com.instinct.pregnancy.FIRE";
    public static final String ACT_TAKEN = "com.instinct.pregnancy.TAKEN";
    public static final String ACT_MISSED = "com.instinct.pregnancy.MISSED";
    public static final String ACT_WATER = "com.instinct.pregnancy.WATER";
    public static final String ACT_TEST = "com.instinct.pregnancy.TEST";
    private static final int WATER_CODE = 9001;
    private static final int TEST_ID = 9002;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("pregnancy_app", Context.MODE_PRIVATE);
    }

    private static PendingIntent pi(Context c, int code, String action) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(action);
        i.putExtra("code", code);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, code * 10 + action.hashCode() % 10, i, flags);
    }

    /** Builds exactly the same PendingIntent the alarm was scheduled with, so cancel really cancels it. */
    private static PendingIntent firePi(Context c, int code) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ACT_FIRE);
        i.putExtra("code", code);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, code, i, flags);
    }

    private static void cancel(AlarmManager am, Context c, int code) {
        am.cancel(firePi(c, code));
        // drop the old medicine's text so a re-used code cannot show a stale name
        prefs(c).edit().remove("med_name_" + code).remove("med_dose_" + code).remove("med_time_" + code).apply();
    }

    /** Exact alarm when the OS allows it, best-effort otherwise. */
    private static void setExact(AlarmManager am, long at, PendingIntent p) {
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                return;
            }
            if (Build.VERSION.SDK_INT >= 23) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, at, p);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        }
    }

    /** json: [{"code":1001,"name":"...","dose":"...","time":"09:00"}, ...] */
    public static void scheduleAll(Context c, String json) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        SharedPreferences p = prefs(c);
        String old = p.getString("med_codes", "");
        for (String s : old.split(",")) {
            if (s.length() > 0) {
                try { cancel(am, c, Integer.parseInt(s)); } catch (Exception ignored) { }
            }
        }
        List<Integer> codes = new ArrayList<>();
        SharedPreferences.Editor ed = p.edit();
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                int code = o.getInt("code");
                String time = o.getString("time");
                String name = o.optString("name", "دواء");
                String dose = o.optString("dose", "");
                String[] hm = time.split(":");
                int h = Integer.parseInt(hm[0]);
                int m = hm.length > 1 ? Integer.parseInt(hm[1]) : 0;
                ed.putString("med_name_" + code, name).putString("med_dose_" + code, dose);
                scheduleAt(c, am, code, h, m);
                codes.add(code);
            }
        } catch (Exception ignored) { }
        StringBuilder sb = new StringBuilder();
        for (int code : codes) {
            if (sb.length() > 0) sb.append(",");
            sb.append(code);
        }
        ed.putString("med_codes", sb.toString()).putString("med_sched", json).apply();
    }

    private static void scheduleAt(Context c, AlarmManager am, int code, int hour, int minute) {
        prefs(c).edit().putString("med_time_" + code, hour + ":" + minute).apply();
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) cal.add(Calendar.DAY_OF_MONTH, 1);
        setExact(am, cal.getTimeInMillis(), firePi(c, code));
    }

    public static void scheduleWater(Context c, int minutes, int fromHour, int toHour, boolean on) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ACT_WATER);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent p = PendingIntent.getBroadcast(c, WATER_CODE, i, flags);
        am.cancel(p);
        SharedPreferences.Editor ed = prefs(c).edit();
        ed.putBoolean("water_on", on).putInt("water_every", minutes)
          .putInt("water_from", fromHour).putInt("water_to", toHour).apply();
        if (!on || minutes < 1) return;
        long first = System.currentTimeMillis() + minutes * 60L * 1000L;
        am.setInexactRepeating(AlarmManager.RTC_WAKEUP, first, minutes * 60L * 1000L, p);
    }

    private static boolean inWaterWindow(Context c) {
        int from = prefs(c).getInt("water_from", 8);
        int to = prefs(c).getInt("water_to", 22);
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (from == to) return true;
        if (from < to) return h >= from && h < to;
        return h >= from || h < to;
    }

    private static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(CH, "تنبيهات الحمل", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("الدواء والمية");
            nm.createNotificationChannel(ch);
        }
    }

    private static Notification.Builder base(Context c) {
        channel(c);
        if (Build.VERSION.SDK_INT >= 26) return new Notification.Builder(c, CH);
        return new Notification.Builder(c);
    }

    private static PendingIntent open(Context c) {
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, 0, open, flags);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction() == null ? ACT_FIRE : intent.getAction();
        SharedPreferences p = prefs(c);
        int code = intent.getIntExtra("code", 0);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);

        if (ACT_TAKEN.equals(action) || ACT_MISSED.equals(action)) {
            String stamp = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            String line = code + "|" + stamp + "|" + (ACT_TAKEN.equals(action) ? "taken" : "missed") + "\n";
            p.edit().putString("med_log", p.getString("med_log", "") + line).apply();
            if (nm != null) nm.cancel(code);
            return;
        }
        if (nm == null) return;

        if (ACT_WATER.equals(action)) {
            if (!inWaterWindow(c)) return;
            Notification.Builder b = base(c)
                    .setSmallIcon(android.R.drawable.ic_menu_agenda)
                    .setContentTitle("كوباية مية")
                    .setContentText("اشربي مية دلوقتي.")
                    .setAutoCancel(true)
                    .setContentIntent(open(c));
            try { nm.notify(WATER_CODE, b.build()); } catch (Exception ignored) { }
            return;
        }
        if (ACT_TEST.equals(action)) {
            Notification.Builder b = base(c)
                    .setSmallIcon(android.R.drawable.ic_popup_reminder)
                    .setContentTitle("الإشعارات شغالة")
                    .setContentText("كده هينبهك في معاد الدوا والمية.")
                    .setAutoCancel(true)
                    .setContentIntent(open(c));
            try { nm.notify(TEST_ID, b.build()); } catch (Exception ignored) { }
            return;
        }

        String name = p.getString("med_name_" + code, "دواء");
        String dose = p.getString("med_dose_" + code, "");
        Notification.Builder b = base(c)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("وقت " + name)
                .setContentText(dose.length() > 0 ? dose : "خدي الجرعة دلوقتي.")
                .setAutoCancel(true)
                .setContentIntent(open(c))
                .addAction(new Notification.Action.Builder(null, "خدته", pi(c, code, ACT_TAKEN)).build())
                .addAction(new Notification.Action.Builder(null, "فوتّه", pi(c, code, ACT_MISSED)).build());
        try { nm.notify(code, b.build()); } catch (Exception ignored) { }
        // one-shot exact alarms: schedule tomorrow's dose right after this one fires
        String t = p.getString("med_time_" + code, "");
        if (t.length() > 0) {
            String[] hm = t.split(":");
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                try { scheduleAt(c, am, code, Integer.parseInt(hm[0]), Integer.parseInt(hm[1])); } catch (Exception ignored) { }
            }
        }
    }
}
