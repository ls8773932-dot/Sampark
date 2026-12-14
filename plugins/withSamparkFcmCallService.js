const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require("@expo/config-plugins");

const JAVA_SOURCE = `package com.sampark.chat;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class SamparkCallMessagingService extends FirebaseMessagingService {
  private static final String CHANNEL_ID = "sampark_incoming_calls";

  @Override
  public void onMessageReceived(RemoteMessage remoteMessage) {
    Map<String, String> data = remoteMessage.getData();
    if (!"incoming_call".equals(data.get("type"))) return;

    String invitationId = data.get("callInvitationId");
    String callId = data.get("callId");
    if (invitationId == null || callId == null) return;

    createChannel();
    Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
    if (launchIntent == null) return;
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    for (Map.Entry<String, String> entry : data.entrySet()) {
      launchIntent.putExtra("sampark_call_" + entry.getKey(), entry.getValue());
    }

    int requestCode = callId.hashCode();
    PendingIntent fullScreenIntent = PendingIntent.getActivity(
      this,
      requestCode,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
    );

    String caller = data.get("callerName");
    if (caller == null || caller.trim().isEmpty()) caller = "Sampark user";
    boolean video = "true".equals(data.get("video"));
    String title = video ? "Incoming video call" : "Incoming voice call";

    Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.sym_call_incoming)
      .setContentTitle(title)
      .setContentText(caller + " is calling you")
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(true)
      .setFullScreenIntent(fullScreenIntent, true)
      .setContentIntent(fullScreenIntent)
      .build();

    NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (manager != null) manager.notify(requestCode, notification);
  }

  private void createChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationManager manager = getSystemService(NotificationManager.class);
    if (manager == null) return;
    NotificationChannel channel = new NotificationChannel(
      CHANNEL_ID,
      "Incoming calls",
      NotificationManager.IMPORTANCE_HIGH
    );
    channel.setDescription("Incoming Sampark voice and video calls");
    channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    channel.setSound(android.provider.Settings.System.DEFAULT_NOTIFICATION_URI, null);
    manager.createNotificationChannel(channel);
  }
}
`;

module.exports = function withSamparkFcmCallService(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest["uses-permission"] = manifest["uses-permission"] || [];
    for (const permission of [
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.USE_FULL_SCREEN_INTENT"
    ]) {
      if (!manifest["uses-permission"].some((item) => item.$["android:name"] === permission)) {
        manifest["uses-permission"].push({ $: { "android:name": permission } });
      }
    }
    const application = manifest.application && manifest.application[0];
    if (!application) throw new Error("Sampark FCM plugin: Android application entry missing.");
    application.service = application.service || [];
    const name = "com.sampark.chat.SamparkCallMessagingService";
    if (!application.service.some((item) => item.$["android:name"] === name)) {
      application.service.push({
        $: {
          "android:name": name,
          "android:exported": "false"
        },
        "intent-filter": [{
          action: [{ $: { "android:name": "com.google.firebase.MESSAGING_EVENT" } }]
        }]
      });
    }
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    const dependency = 'implementation "com.google.firebase:firebase-messaging:24.1.2"';
    if (!mod.modResults.contents.includes("firebase-messaging")) {
      mod.modResults.contents = mod.modResults.contents.replace(
       /dependencies\s*\{/ ,
        (match) => match + "\n    " + dependency
      );
    }
    return mod;
  });

  return withDangerousMod(config, ["android", async (mod) => {
    const javaDir = path.join(
      mod.modRequest.platformProjectRoot,
      "app/src/main/java/com/sampark/chat"
    );
    fs.mkdirSync(javaDir, { recursive: true });
    fs.writeFileSync(path.join(javaDir, "SamparkCallMessagingService.java"), JAVA_SOURCE);
    return mod;
  }]);
};
