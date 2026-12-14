const fs = require("fs");
const path = require("path");
const { withDangerousMod, withInfoPlist, withXcodeProject } = require("@expo/config-plugins");

const NATIVE_SOURCE = `#import <Foundation/Foundation.h>
#import <PushKit/PushKit.h>
#import "RNVoipPushNotificationManager.h"
#import "RNCallKeep.h"

@interface SamparkVoipPushManager : NSObject <PKPushRegistryDelegate>
@property(nonatomic, strong) PKPushRegistry *registry;
+ (instancetype)shared;
- (void)start;
@end

@implementation SamparkVoipPushManager

+ (instancetype)shared {
  static SamparkVoipPushManager *manager;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    manager = [[SamparkVoipPushManager alloc] init];
  });
  return manager;
}

+ (void)load {
  dispatch_async(dispatch_get_main_queue(), ^{
    [[SamparkVoipPushManager shared] start];
  });
}

- (void)start {
  if (self.registry) return;
  self.registry = [[PKPushRegistry alloc] initWithQueue:dispatch_get_main_queue()];
  self.registry.delegate = self;
  self.registry.desiredPushTypes = [NSSet setWithObject:PKPushTypeVoIP];
}

- (void)pushRegistry:(PKPushRegistry *)registry
didUpdatePushCredentials:(PKPushCredentials *)credentials
             forType:(PKPushType)type {
  [RNVoipPushNotificationManager didUpdatePushCredentials:credentials forType:type];
}

- (void)pushRegistry:(PKPushRegistry *)registry
didInvalidatePushTokenForType:(PKPushType)type {
  NSLog(@"[Sampark] PushKit token invalidated; waiting for a new token.");
}

- (void)pushRegistry:(PKPushRegistry *)registry
didReceiveIncomingPushWithPayload:(PKPushPayload *)payload
             forType:(PKPushType)type
withCompletionHandler:(void (^)(void))completion {
  NSDictionary *data = payload.dictionaryPayload ?: @{};
  NSString *pushType = [data[@"type"] isKindOfClass:[NSString class]] ? data[@"type"] : nil;\n  NSString *callId = [data[@"callId"] isKindOfClass:[NSString class]] ? data[@"callId"] : nil;
  NSString *callerId = [data[@"callerId"] isKindOfClass:[NSString class]] ? data[@"callerId"] : @"Sampark";
  NSString *callerName = [data[@"callerName"] isKindOfClass:[NSString class]] ? data[@"callerName"] : @"Sampark user";
  NSString *invitationId = [data[@"callInvitationId"] isKindOfClass:[NSString class]] ? data[@"callInvitationId"] : nil;
  BOOL hasVideo = [data[@"video"] respondsToSelector:@selector(boolValue)] && [data[@"video"] boolValue];
  NSUUID *uuid = callId.length ? [[NSUUID alloc] initWithUUIDString:callId] : nil;

  if (![pushType isEqualToString:@"incoming_call"] || !uuid || !invitationId.length) {
    NSLog(@"[Sampark] Invalid VoIP call payload; cannot report a CallKit call.");
    [RNVoipPushNotificationManager didReceiveIncomingPushWithPayload:payload forType:type];
    completion();
    return;
  }

  [RNCallKeep reportNewIncomingCall:uuid.UUIDString.lowercaseString
                             handle:callerId
                         handleType:@"generic"
                           hasVideo:hasVideo
                localizedCallerName:callerName
                   supportsHolding:YES
                      supportsDTMF:NO
                  supportsGrouping:NO
                supportsUngrouping:NO
                        fromPushKit:YES
                            payload:data
              withCompletionHandler:completion];

  [RNVoipPushNotificationManager didReceiveIncomingPushWithPayload:payload forType:type];
}

@end
`;

module.exports = function withSamparkVoipPush(config) {
  config = withInfoPlist(config, (mod) => {
    const modes = new Set(mod.modResults.UIBackgroundModes || []);
    modes.add("voip");
    modes.add("audio");
    modes.add("remote-notification");
    mod.modResults.UIBackgroundModes = Array.from(modes);
    return mod;
  });

  config = withDangerousMod(config, ["ios", async (mod) => {
    const appName = mod.modRequest.projectName;
    const appDirectory = path.join(mod.modRequest.platformProjectRoot, appName);
    fs.mkdirSync(appDirectory, { recursive: true });
    fs.writeFileSync(path.join(appDirectory, "SamparkVoipPushManager.m"), NATIVE_SOURCE);
    return mod;
  }]);

  config = withXcodeProject(config, (mod) => {
    const project = mod.modResults;
    const sourcePath = mod.modRequest.projectName + "/SamparkVoipPushManager.m";
    const target = project.getFirstTarget();
    const alreadyAdded = project.hash.project.objects.PBXSourcesBuildPhase &&
      JSON.stringify(project.hash.project.objects.PBXSourcesBuildPhase).includes("SamparkVoipPushManager.m");
    if (!alreadyAdded) {
      project.addSourceFile(sourcePath, { target: target.uuid });
    }
    return mod;
  });

  return config;
};
