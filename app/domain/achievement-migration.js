/** Migration may run only after this account's remote preferences were restored successfully. */
export function isAchievementMigrationDataRestored(restoredUid, activeUid) {
    return !!activeUid && restoredUid === activeUid;
}
