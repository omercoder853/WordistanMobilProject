import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "./AuthContext";
import { statsApi } from "@/api/StatsApi";
import { syncEvents } from "@/services/SyncEvents";
import { statsSQLite } from "@/storage/StatsSQLite";
import { storage } from "@/storage/storage";
import { STORAGE_KEYS } from "@/constants/StorageKeys";

export const UserStatsContext = createContext();

const getUTCDateString = (offsetDays = 0) => {
    return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
};

export const UserStatsProvider = ({ children }) => {
    const { isLogin, user } = useAuth();
    const [statsLoading , setStatsLoading] = useState(false);

    const [userStats, setUserStats] = useState(null);
    const [levelUpInfo, setLevelUpInfo] = useState(null);
    const [streakInfo, setStreakInfo] = useState(null);
    const prevLevelRef = useRef(null);
    const prevStreakRef = useRef(null);
    const lastStreakModalKeyRef = useRef(null);

    const triggerStreakModalOnce = useCallback(async (info, dateKey) => {
        const modalKey = `${info.type}:${dateKey}:${info.newStreak}:${info.oldStreak}`;
        if (lastStreakModalKeyRef.current === modalKey) return;
        lastStreakModalKeyRef.current = modalKey;

        const saved = await storage.get(STORAGE_KEYS.SESSION.STREAK_MODAL_STATE);
        if (saved?.key === modalKey) return;

        await storage.set(STORAGE_KEYS.SESSION.STREAK_MODAL_STATE, { key: modalKey });
        setStreakInfo(info);
    }, []);

    // Level-up ve Streak kontrolü: userStats değiştiğinde eski değerlerle karşılaştır
    useEffect(() => {
        if (!userStats) return;

        const currentLevel = userStats.level || 1;
        if (prevLevelRef.current !== null && currentLevel > prevLevelRef.current) {
            setLevelUpInfo({
                oldLevel: prevLevelRef.current,
                newLevel: currentLevel,
            });
        }
        if (prevLevelRef.current === null || currentLevel > prevLevelRef.current) {
            prevLevelRef.current = currentLevel;
        }

        const currentStreak = userStats.current_streak || 0;
        const lastDate = userStats.last_activity_date
            ? String(userStats.last_activity_date).slice(0, 10)
            : null;
        const yesterdayUTC = getUTCDateString(-1);

        // Uygulama açılışında / veri geldiğinde süresi dolmuş seriyi tespit et (XP kaydı gerekmeden)
        if (currentStreak > 0 && lastDate && lastDate < yesterdayUTC) {
            const targetUserId = userStats.user_id || user?.id || user?.sub;
            if (targetUserId) {
                statsSQLite.resetBrokenStreak(targetUserId);
            }
            prevStreakRef.current = 0;
            triggerStreakModalOnce(
                { type: 'broken', oldStreak: currentStreak, newStreak: 0 },
                lastDate
            );
            setUserStats(prev => (prev && prev.current_streak !== 0 ? { ...prev, current_streak: 0 } : prev));
            return;
        }

        const todayUTC = getUTCDateString(0);
        if (prevStreakRef.current !== null && currentStreak > prevStreakRef.current && lastDate === todayUTC) {
            triggerStreakModalOnce(
                { type: 'up', oldStreak: prevStreakRef.current, newStreak: currentStreak },
                todayUTC
            );
        }
        prevStreakRef.current = currentStreak;
    }, [userStats, user, triggerStreakModalOnce]);

    const fetchAndSetStats = useCallback(async () => {
        setStatsLoading(true);
        const result = await statsApi.fetchStats()
        if (result.ok) {
            setUserStats(result.data)
        }
        setStatsLoading(false);
    }, []);

    const dismissLevelUp = useCallback(async () => {
        setLevelUpInfo(null);
        await fetchAndSetStats();
    }, [fetchAndSetStats]);

    const dismissStreakModal = useCallback(() => {
        setStreakInfo(null);
    }, []);

    // Session hydration: /login veya /me verisi geldiğinde SQLite üzerinden güncel ve korumalı state'i yükle
    useEffect(() => {
        const unsubscribe = syncEvents.onSessionHydrated(async (freshStats) => {
            console.log("💧 User Stats Context : Session hydrated with fresh stats");
            if (freshStats) {
                const userId = freshStats.user_id || user?.id || user?.sub;
                const localStats = userId ? await statsSQLite.getUserStats(userId) : null;
                if (localStats) {
                    const { level, xp_for_next, required_xp_for_level } = statsApi.calculateLevelFields(localStats.total_xp);
                    setUserStats({ ...localStats, level, xp_for_next, required_xp_for_level });
                } else {
                    setUserStats(freshStats);
                }
            }
        });
        return unsubscribe;
    }, [user]);

    // Sync tamamlandığında yerel SQLite'taki güncel istatistikleri oku (0 network isteği)
    useEffect(() => {
        const unsubscribe = syncEvents.onSyncComplete(async () => {
            console.log("🔄 User Stats Context : Sync completed, reloading from local SQLite...");
            const userId = user?.id || user?.sub;
            if (userId) {
                const localStats = await statsSQLite.getUserStats(userId);
                if (localStats) {
                    const { level, xp_for_next, required_xp_for_level } = statsApi.calculateLevelFields(localStats.total_xp);
                    setUserStats({ ...localStats, level, xp_for_next, required_xp_for_level });
                }
            }
        });
        return unsubscribe;
    }, [user]);

    useEffect(() => {
        if (!isLogin) {
            setUserStats(null);
            setLevelUpInfo(null);
            setStreakInfo(null);
            prevLevelRef.current = null;
            prevStreakRef.current = null;
            lastStreakModalKeyRef.current = null;
        } else {
            const loadLocalStats = async () => {
                const userId = user?.id || user?.sub;
                if (userId) {
                    const localStats = await statsSQLite.getUserStats(userId);
                    if (localStats) {
                        const { level, xp_for_next, required_xp_for_level } = statsApi.calculateLevelFields(localStats.total_xp);
                        setUserStats(prev => prev || { ...localStats, level, xp_for_next, required_xp_for_level });
                    }
                }
            };
            loadLocalStats();
        }
    }, [isLogin, user]);

    const incTranslated = useCallback(async () => {
        const result = await statsApi.incTranslated()
        if (result) setUserStats(result)
    }, [])

    const incSaved = useCallback(async () => {
        const result = await statsApi.incSaved()
        if (result) setUserStats(result)
    }, [])

    const incDictCreated = useCallback(async () => {
        const result = await statsApi.incDictCreated()
        if (result) setUserStats(result)
    }, [])

    const incXP = useCallback(async (amount, type = 'game_session') => {
        const result = await statsApi.incXP(amount, type)
        if (result) setUserStats(result)
    }, [])


    return (
        <UserStatsContext.Provider value={{
            userStats, setUserStats, fetchAndSetStats,
            incSaved, incTranslated, incDictCreated, incXP,
            levelUpInfo, dismissLevelUp,
            streakInfo, dismissStreakModal,
            statsLoading
        }}>
            {children}
        </UserStatsContext.Provider>
    );
};

export const useUserStats = () => {
    const context = useContext(UserStatsContext);
    return context;
};
