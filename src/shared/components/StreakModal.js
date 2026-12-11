import { useEffect, useRef } from 'react';
import { View, Modal, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import LottieView from 'lottie-react-native';
import { useUserStats } from '@/contextapis/UserStatsContext';
import { useAchievements } from '@/contextapis/AchievementsContext';
import { useTheme } from '@/contextapis/ThemeContext';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function StreakModal() {
    const { t } = useTranslation();
    const { colors, isDark } = useTheme();
    const { streakInfo, dismissStreakModal, levelUpInfo } = useUserStats();
    const { newAchievement } = useAchievements();
    const lottieRef = useRef(null);

    const shouldShow = !!streakInfo && !levelUpInfo && !newAchievement;
    const isBroken = streakInfo?.type === 'broken';

    useEffect(() => {
        if (!shouldShow) return;

        if (isBroken) {
            lottieRef.current?.play(30, 0);
        } else {
            lottieRef.current?.play(0, 60);
        }
    }, [shouldShow, isBroken]);

    if (!shouldShow) return null;

    const oldStreak = streakInfo?.oldStreak || 0;
    const newStreak = streakInfo?.newStreak || 0;

    const gradientColors = isBroken
        ? ['#64748B', '#475569']
        : ['#F97316', '#EF4444'];

    const cardBg = isDark ? colors.common.card : '#FFFFFF';
    const cardBorder = isBroken
        ? (isDark ? '#334155' : '#E2E8F0')
        : (isDark ? 'rgba(249, 115, 22, 0.35)' : '#FFEDD5');
    const titleColor = isDark ? colors.common.textPrimary : '#1E1B4B';
    const subColor = isDark ? colors.common.textSecondary : '#64748B';
    const animCircleBg = isBroken
        ? (isDark ? 'rgba(100, 116, 139, 0.14)' : '#F1F5F9')
        : (isDark ? 'rgba(249, 115, 22, 0.14)' : '#FFF7ED');

    return (
        <Modal statusBarTranslucent transparent visible={shouldShow} animationType="fade">
            <View style={styles.overlay}>
                {!isBroken && (
                    <LottieView
                        source={require('../assets/anim_confetti.json')}
                        autoPlay
                        loop={false}
                        style={styles.confetti}
                        resizeMode="cover"
                    />
                )}

                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            shadowColor: isBroken ? '#0F172A' : '#F97316',
                        },
                    ]}
                >
                    <LinearGradient
                        colors={gradientColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.badge}
                    >
                        <Ionicons
                            name={isBroken ? 'flame-outline' : 'flame'}
                            size={16}
                            color="#FFFFFF"
                            style={{ marginRight: 6 }}
                        />
                        <Text style={styles.badgeText}>
                            {isBroken ? t('streakBrokenTitle') : t('streakUpTitle')}
                        </Text>
                    </LinearGradient>

                    <View style={[styles.animWrapper, { backgroundColor: animCircleBg, borderColor: cardBorder }]}>
                        <LottieView
                            ref={lottieRef}
                            source={require('../assets/anim_streak_activation.json')}
                            speed={0.4}
                            autoPlay={false}
                            loop={false}
                            style={styles.flameAnim}
                            resizeMode="contain"
                        />
                    </View>

                    <View
                        style={[
                            styles.countPill,
                            {
                                backgroundColor: isBroken
                                    ? (isDark ? 'rgba(100, 116, 139, 0.2)' : '#F1F5F9')
                                    : (isDark ? 'rgba(249, 115, 22, 0.2)' : '#FFF7ED'),
                                borderColor: isBroken ? '#64748B' : '#FB923C',
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.countValue,
                                { color: isBroken ? (isDark ? '#CBD5E1' : '#475569') : '#EA580C' },
                            ]}
                        >
                            {isBroken ? `${oldStreak} → 0` : `${newStreak}`}
                        </Text>
                        <Text
                            style={[
                                styles.countLabel,
                                { color: isBroken ? subColor : '#F97316' },
                            ]}
                        >
                            {t('days')} {t('streak')}
                        </Text>
                    </View>

                    <Text style={[styles.message, { color: titleColor }]}>
                        {isBroken
                            ? t('streakBrokenMessage', { streak: oldStreak })
                            : t('streakUpMessage', { streak: newStreak })}
                    </Text>

                    <Text style={[styles.subText, { color: subColor }]}>
                        {isBroken ? t('streakBrokenSub') : t('streakUpSub')}
                    </Text>

                    <TouchableOpacity
                        onPress={dismissStreakModal}
                        activeOpacity={0.85}
                        style={{ width: '100%' }}
                    >
                        <LinearGradient
                            colors={gradientColors}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.button}
                        >
                            <Text style={styles.buttonText}>
                                {isBroken ? t('streakStartFresh') : t('keepGoing')}
                            </Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    confetti: {
        position: 'absolute',
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
    },
    card: {
        width: width * 0.86,
        borderRadius: 28,
        padding: 24,
        alignItems: 'center',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 24,
        elevation: 15,
        borderWidth: 1.5,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 20,
        marginBottom: 18,
    },
    badgeText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 13,
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
    animWrapper: {
        width: 136,
        height: 136,
        borderRadius: 68,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 14,
    },
    flameAnim: {
        width: 112,
        height: 112,
    },
    countPill: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 12,
    },
    countValue: {
        fontSize: 22,
        fontWeight: '900',
    },
    countLabel: {
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    message: {
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
        marginTop: 4,
    },
    subText: {
        fontSize: 13,
        textAlign: 'center',
        marginTop: 6,
        marginBottom: 20,
        lineHeight: 19,
    },
    button: {
        width: '100%',
        paddingVertical: 14,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '800',
    },
});
