package com.instinct.pregnancy;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class ReminderBoot extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        SharedPreferences p = c.getSharedPreferences("pregnancy_app", Context.MODE_PRIVATE);
        String meds = p.getString("med_sched", "");
        if (meds.length() > 2) ReminderReceiver.scheduleAll(c, meds);
        if (p.getBoolean("water_on", false)) {
            ReminderReceiver.scheduleWater(c, p.getInt("water_every", 120), p.getInt("water_from", 8), p.getInt("water_to", 22), true);
        }
    }
}
