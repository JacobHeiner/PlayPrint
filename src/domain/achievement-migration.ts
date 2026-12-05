/** Migration may run only after this account's remote preferences were restored successfully. */
export function isAchievementMigrationDataRestored(restoredUid: string, activeUid: string) {
  return !!activeUid && restoredUid === activeUid;
}
