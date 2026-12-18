import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEarningsToCoins,
  calculateGiftSendXp,
  calculateRocketProgress,
  canSendVoiceMessage,
  CHAT_BUBBLE_RECOMMENDED_SPEC,
  EARNINGS_CONVERSION_PRESETS,
  findPresetBadge,
  formatRoomBanRemaining,
  generateStandardNumericId,
  getActiveRoomBan,
  getDisplayUserId,
  getLevelBadgeSpec,
  getLevelFromXp,
  getRoomUserPermissions,
  getStaffCapabilities,
  getVoiceRoomParticipantCount,
  isSpecialNumericPattern,
  LEVEL_TIER_GROUPS,
  MAX_LEVEL,
  PRESET_BADGES_CATALOG,
  resolveStaffCapabilityTier,
  totalXpForLevel,
  VOICE_MESSAGE_MIN_LEVEL,
  xpStepForNextLevel,
} from './tomoxEngine.ts';

test('Level progression supports LV 1 through LV 1000 cleanly', () => {
  assert.equal(MAX_LEVEL, 1000);
  assert.equal(LEVEL_TIER_GROUPS[0].minLevel, 1);
  assert.equal(LEVEL_TIER_GROUPS[LEVEL_TIER_GROUPS.length - 1].maxLevel, 1000);

  assert.equal(xpStepForNextLevel(1), 100);
  assert.equal(xpStepForNextLevel(2), 500);
  assert.ok(xpStepForNextLevel(10) > xpStepForNextLevel(5));

  for (const lv of [1, 2, 14, 15, 30, 100, 300, 500, 1000]) {
    const xp = totalXpForLevel(lv);
    const info = getLevelFromXp(xp);
    assert.equal(info.level, lv, `Expected round-trip level ${lv}`);
  }
  assert.equal(getLevelFromXp(totalXpForLevel(1000) + 999999).level, 1000);
});

test('Level badge specs unlock crystal diamond at LV 100+ and tier-4 outer wings at LV 300+', () => {
  const lv1 = getLevelBadgeSpec(1);
  const lv14 = getLevelBadgeSpec(14);
  const lv15 = getLevelBadgeSpec(15);
  const lv100 = getLevelBadgeSpec(100);
  const lv300 = getLevelBadgeSpec(300);
  const lv1000 = getLevelBadgeSpec(1000);

  assert.equal(lv1.isGroupOne, true);
  assert.equal(lv14.isGroupOne, true);
  assert.equal(lv15.isGroupOne, false);
  assert.equal(lv14.hasCrystalDiamond, false);
  assert.equal(lv100.hasCrystalDiamond, true);
  assert.equal(lv300.wingTier, 4);
  assert.equal(lv1000.level, 1000);
  assert.equal(lv1000.wingTier, 4);
  assert.equal(lv1000.hasCrystalDiamond, true);
});

test('Gift XP calculation awards 50 XP per 1000 gift units with carry-over', () => {
  const r1 = calculateGiftSendXp(400, 700, 50);
  assert.equal(r1.xpAwarded, 50);
  assert.equal(r1.nextProgressUnits, 100);
  assert.equal(r1.unitsToNextBonus, 900);

  const r2 = calculateGiftSendXp(100, 2000, 50);
  assert.equal(r2.xpAwarded, 100);
  assert.equal(r2.nextProgressUnits, 100);
});

test('Standard 6-7 digit numeric IDs avoid vanity patterns and respect VIP Special ID priority', () => {
  assert.equal(isSpecialNumericPattern('777777'), true);
  assert.equal(isSpecialNumericPattern('123456'), true);
  assert.equal(isSpecialNumericPattern('654321'), true);
  assert.equal(isSpecialNumericPattern('240000'), true);

  for (let i = 0; i < 25; i++) {
    const id = generateStandardNumericId();
    assert.match(id, /^\d{6,7}$/);
    assert.equal(isSpecialNumericPattern(id), false);
  }

  assert.deepEqual(
    getDisplayUserId({ uid: 'u1', numericId: '482915', specialId: '7777' }),
    { value: '7777', isSpecial: true },
  );
  assert.deepEqual(
    getDisplayUserId({ uid: 'u1', numericId: '482915' }),
    { value: '482915', isSpecial: false },
  );
});

test('Official preset badges catalog resolves Arabic & English badges accurately', () => {
  assert.ok(PRESET_BADGES_CATALOG.length >= 60);
  assert.equal(findPresetBadge('TOP 1')?.style, 'winged_gold');
  assert.equal(findPresetBadge('TOP 20')?.style, 'violet_crystal');
  assert.equal(findPresetBadge('الدعم الفني')?.label, 'الدعم الفني');
  assert.equal(findPresetBadge('نجم اليوم')?.style, 'star_medallion');
  assert.equal(findPresetBadge('ar_developer')?.label, 'المطور');
});

test('Voice messages strictly require LV 46+ and rocket progress advances across LV 1..5', () => {
  assert.equal(VOICE_MESSAGE_MIN_LEVEL, 46);
  assert.equal(canSendVoiceMessage(null), false);
  assert.equal(canSendVoiceMessage({ level: 1 }), false);
  assert.equal(canSendVoiceMessage({ level: 45 }), false);
  assert.equal(canSendVoiceMessage({ level: 46 }), true);
  assert.equal(canSendVoiceMessage({ level: 120 }), true);

  const r1 = calculateRocketProgress(2500);
  assert.equal(r1.level, 1);
  assert.equal(r1.progressPercent, 50);

  const r3 = calculateRocketProgress(15000 + 9750);
  assert.equal(r3.level, 3);
  assert.equal(r3.progressPercent, 39);

  assert.equal(CHAT_BUBBLE_RECOMMENDED_SPEC.widthPx, 480);
  assert.equal(CHAT_BUBBLE_RECOMMENDED_SPEC.heightPx, 180);

  assert.equal(
    getVoiceRoomParticipantCount({
      seats: [
        { occupantUid: 'host1' },
        { occupantUid: 'u2' },
        { occupantUid: null },
      ],
      listeners: [{ uid: 'host1' }, { uid: 'u3' }],
    }),
    3,
  );
});

test('Voice room scoped admin permissions and 6h/24h/permanent room bans work accurately', () => {
  const room = {
    hostUid: 'host_1',
    moderatorUids: ['host_1', 'admin_mics'],
    roomAdmins: [
      {
        uid: 'admin_mics',
        permissions: { manageMics: true, kickFromSeat: true, banUsers: false, editSettings: false },
      },
    ],
    bannedUsers: [
      { uid: 'bad_6h', bannedUntil: new Date(1_000_000 + 6 * 3600_000).toISOString() },
      { uid: 'expired_user', bannedUntil: new Date(500_000).toISOString() },
      { uid: 'perm_user', bannedUntil: null },
    ],
  };

  const hostPerms = getRoomUserPermissions(room, 'host_1');
  assert.equal(hostPerms.isHost, true);
  assert.equal(hostPerms.banUsers, true);
  assert.equal(hostPerms.editSettings, true);

  const adminPerms = getRoomUserPermissions(room, 'admin_mics');
  assert.equal(adminPerms.isHost, false);
  assert.equal(adminPerms.isAdmin, true);
  assert.equal(adminPerms.manageMics, true);
  assert.equal(adminPerms.kickFromSeat, true);
  assert.equal(adminPerms.banUsers, false);

  const guestPerms = getRoomUserPermissions(room, 'guest_9');
  assert.equal(guestPerms.isAdmin, false);
  assert.equal(guestPerms.manageMics, false);

  assert.ok(getActiveRoomBan(room, 'bad_6h', 1_000_000));
  assert.equal(getActiveRoomBan(room, 'expired_user', 1_000_000), null);
  assert.ok(getActiveRoomBan(room, 'perm_user', 1_000_000));
  assert.equal(formatRoomBanRemaining(null, 'ar'), 'حظر دائم');
  assert.equal(formatRoomBanRemaining(new Date(1_000_000 + 6 * 3600_000).toISOString(), 'en', 1_000_000), '6h');
});

test('Earnings-to-coins conversion applies exact 40% rate with 10M per-trade cap', () => {
  assert.deepEqual([...EARNINGS_CONVERSION_PRESETS], [
    40_000,
    100_000,
    300_000,
    400_000,
    1_000_000,
    3_000_000,
    10_000_000,
  ]);
  assert.equal(calculateEarningsToCoins(40_000, 100_000).outputCoins, 16_000);
  assert.equal(calculateEarningsToCoins(100_000, 200_000).outputCoins, 40_000);
  assert.equal(calculateEarningsToCoins(300_000, 500_000).outputCoins, 120_000);
  assert.equal(calculateEarningsToCoins(400_000, 500_000).outputCoins, 160_000);
  assert.equal(calculateEarningsToCoins(1_000_000, 2_000_000).outputCoins, 400_000);
  assert.equal(calculateEarningsToCoins(3_000_000, 5_000_000).outputCoins, 1_200_000);
  assert.equal(calculateEarningsToCoins(10_000_000, 25_000_000).outputCoins, 4_000_000);

  const overCap = calculateEarningsToCoins(10_500_000, 25_000_000);
  assert.equal(overCap.valid, false);
  assert.equal(overCap.reason, 'exceeds_max');

  const shortFunds = calculateEarningsToCoins(40_000, 20_000);
  assert.equal(shortFunds.valid, false);
  assert.equal(shortFunds.reason, 'insufficient_balance');
});

test('Scoped staff roles strictly separate owner, super_admin, support, and user capabilities', () => {
  const owner = getStaffCapabilities(resolveStaffCapabilityTier('user', true));
  assert.equal(owner.isOwner, true);
  assert.equal(owner.canManageEconomyAndRoles, true);
  assert.equal(owner.canUseAiEventBuilder, true);

  const superAdmin = getStaffCapabilities(resolveStaffCapabilityTier('super_admin', false));
  assert.equal(superAdmin.canAccessDashboard, true);
  assert.equal(superAdmin.canModerateUsersAndPosts, true);
  assert.equal(superAdmin.canHandleSupportTickets, false);
  assert.equal(superAdmin.canManageEconomyAndRoles, false);
  assert.equal(superAdmin.canUseAiEventBuilder, false);

  const support = getStaffCapabilities(resolveStaffCapabilityTier('support', false));
  assert.equal(support.canAccessDashboard, true);
  assert.equal(support.canHandleSupportTickets, true);
  assert.equal(support.canModerateUsersAndPosts, false);
  assert.equal(support.canManageEconomyAndRoles, false);
});



