const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withCallKeepMicrophone(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error("Sampark CallKeep plugin: Android application manifest entry not found.");
    }

    application.service = application.service ?? [];
    let service = application.service.find(
      (item) => item.$?.["android:name"] === "io.wazo.callkeep.VoiceConnectionService"
    );

    if (!service) {
      service = {
        $: {
          "android:name": "io.wazo.callkeep.VoiceConnectionService",
          "android:permission": "android.permission.BIND_TELECOM_CONNECTION_SERVICE",
          "android:exported": "true"
        },
        "intent-filter": [
          { action: [{ $: { "android:name": "android.telecom.ConnectionService" } }] }
        ]
      };
      application.service.push(service);
    }

    service.$["android:foregroundServiceType"] = "phoneCall|microphone";
    return config;
  });
};
