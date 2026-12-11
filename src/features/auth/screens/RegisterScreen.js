import React, { useState, useRef, useEffect } from "react";
import { View, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback, Keyboard, Animated, BackHandler } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contextapis/AuthContext";
import { useTheme } from "@/contextapis/ThemeContext";
import useTimer from "@/hooks/useTimer";
import styles from "../styles/styles";

import LogoArea from "../components/RegisterHeader";
import RegisterStepper from "../components/RegisterStepper";
import NavigationButtons from "../components/NavigationButtons";
import Step1Personal from "../components/Step1Personal";
import Step2Preferences from "../components/Step2Preferences";
import Step3Account from "../components/Step3Account";
import Step4Verification from "../components/Step4Verification";

export default function RegisterScreen() {
    const navigation = useNavigation();
    const { t } = useTranslation();
    const { colors, isDark } = useTheme();
    const aColors = colors.auth;
    const { registerData, register, verifyOTP, resendOTP, appLanguage, changeAppLanguage } = useAuth();

    // Adım Yönetimi (0: Kişisel, 1: Tercihler, 2: Hesap, 3: E-posta doğrulama)
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [otpLoading, setOtpLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const { timer: resendTimer, timeLeft: resendCountdown } = useTimer();
    const [otpCode, setOtpCode] = useState("");
    const [verificationEmail, setVerificationEmail] = useState("");

    // Başlangıç tarihi
    const maxDate = new Date();
    maxDate.setFullYear(maxDate.getFullYear() - 12);

    // Birleşik Form Verisi
    const [formData, setFormData] = useState({
        first_name: registerData["first_name"] || "",
        last_name: registerData["last_name"] || "",
        birth_date: registerData["birth_date"] || maxDate.toISOString().split("T")[0],
        gender: registerData["gender"] || null,
        nick_name: registerData["nick_name"] || "",
        avatar_url: registerData["avatar_url"] || "avatar_1",
        language: appLanguage || "en",
        email: "",
        password: "",
        password_confirm: "",
    });

    const updateFormField = (field, value) => {
        setFormData((prev) => ({
            ...prev,
            [field]: value,
        }));
    };

    // Geçiş Animasyonu: Fade ve Slide
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const slideAnim = useRef(new Animated.Value(0)).current;

    const emailRef = useRef("");

    const animateTransition = (direction, callback) => {
        const slideOut = direction === "next" ? -25 : 25;
        const slideIn = direction === "next" ? 25 : -25;

        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 120,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: slideOut,
                duration: 120,
                useNativeDriver: true,
            }),
        ]).start(() => {
            callback();
            slideAnim.setValue(slideIn);
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 180,
                    useNativeDriver: true,
                }),
                Animated.spring(slideAnim, {
                    toValue: 0,
                    friction: 6,
                    tension: 50,
                    useNativeDriver: true,
                }),
            ]).start();
        });
    };

    // Validasyon Mantıkları
    // Adım 1 Validasyonu
    const nameRegex = /^[a-zA-ZğüşıöçĞÜŞİÖÇ]{3,}(\s[a-zA-ZğüşıöçĞÜŞİÖÇ]{2,})*$/;
    const validName = nameRegex.test((formData.first_name || "").trim());
    const validSurname = nameRegex.test((formData.last_name || "").trim());
    const step0Valid = validName && validSurname && !!formData.birth_date && !!formData.gender;
    const step0Error = (!validName && formData.first_name.length > 0) || (!validSurname && formData.last_name.length > 0);

    // Adım 2 Validasyonu
    const usernameValid = (formData.nick_name || "").length >= 4 && !formData.nick_name.includes(" ");
    const step1Valid = usernameValid && !!formData.language;
    const step1Error = formData.nick_name.length > 0 && !usernameValid;

    // Adım 3 Validasyonu
    const emailRegex = /^\S+@\S+\.[a-z]{2,}$/;
    const validEmail = emailRegex.test((formData.email || "").trim());
    const newPassword = (formData.password || "").trim();
    const passwordRequirements = {
        hasMinimumLength: newPassword.length >= 6,
        hasLowercase: /[a-zçğıöşü]/.test(newPassword),
        hasUppercase: /[A-ZÇĞİÖŞÜ]/.test(newPassword),
        hasSpecialCharacter: /[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s]/.test(newPassword),
        hasWhitespace : !newPassword.includes(" ")
    };
    const validPassword = Object.values(passwordRequirements).every(Boolean);
    const validPasswordConfirm = validPassword && formData.password.trim() === (formData.password_confirm || "").trim();
    const step2Valid = validEmail && validPassword && validPasswordConfirm;
    const step2Error = (!validEmail && formData.email.length > 0) ||
        (!validPassword && formData.password.length > 0) ||
        (!validPasswordConfirm && formData.password_confirm.length > 0);

    // Mevcut adımın geçerlilik ve hata durumları
    let isCurrentValid = false;
    let hasActiveError = false;

    if (currentStep === 0) {
        isCurrentValid = step0Valid;
        hasActiveError = step0Error;
    } else if (currentStep === 1) {
        isCurrentValid = step1Valid;
        hasActiveError = step1Error;
    } else if (currentStep === 2) {
        isCurrentValid = step2Valid;
        hasActiveError = step2Error;
    } else if (currentStep === 3) {
        isCurrentValid = /^\d{6}$/.test(otpCode);
        hasActiveError = otpCode.length > 0 && !isCurrentValid;
    }

    // Android Geri Tuşu Yönetimi
    useEffect(() => {
        const onBackPress = () => {
            if (currentStep > 0) {
                handleBack();
                return true;
            }
            navigation.navigate("Login");
            return true;
        };

        const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
        return () => subscription.remove();
    }, [currentStep]);

    // Navigasyon Aksiyonları
    const handleBack = () => {
        if (currentStep > 0) {
            animateTransition("back", () => setCurrentStep((prev) => prev - 1));
        } else {
            navigation.navigate("Login");
        }
    };

    const handleNext = () => {
        if (currentStep < 2) {
            animateTransition("next", () => setCurrentStep((prev) => prev + 1));
        } else if (currentStep === 2) {
            handleRegister();
        } else {
            handleVerifyOTP();
        }
    };

    const handleRegister = async () => {
        if (emailRef.current.trim() === formData.email.trim()) {
            animateTransition("next", () => setCurrentStep(3));
            return;
        }
        setLoading(true);
        const payload = {
            first_name: formData.first_name.trim(),
            last_name: formData.last_name.trim(),
            birth_date: formData.birth_date,
            gender: formData.gender,
            nick_name: formData.nick_name.trim(),
            avatar_url: formData.avatar_url,
            email: formData.email.trim(),
            password: formData.password.trim(),
            password_confirm: formData.password_confirm.trim(),
        };
        try {
            const ok = await register(payload);
            if (ok) {
                emailRef.current = payload.email
                setVerificationEmail(payload.email);
                setOtpCode("");
                resendTimer.set(60);
                resendTimer.start();
                animateTransition("next", () => setCurrentStep(3));
            }
        } catch (error) {
            console.error("❌ Register Screen : Registration failed:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async () => {
        if (!/^\d{6}$/.test(otpCode) || otpLoading) return;
        setOtpLoading(true);
        try {
            await verifyOTP(verificationEmail,otpCode);
        } catch (error) {
            console.error("❌ Register Screen : OTP verification failed:", error);
        } finally {
            setOtpLoading(false);
        }
    };

    const handleResendOTP = async () => {
        if (resendCountdown > 0 || resendLoading) return;
        setResendLoading(true);
        try {
            const ok = await resendOTP(verificationEmail);
            if (ok) {
                resendTimer.set(60);
                resendTimer.start();
            }
        } catch (error) {
            console.error("❌ Register Screen : OTP resend failed:", error);
        } finally {
            setResendLoading(false);
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.auth.background }}>
            <StatusBar style={isDark ? "light" : "dark"} backgroundColor={colors.auth.background} />
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingVertical: 20 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
                        <View style={[styles.mainContainer, { backgroundColor: aColors.cardBg, borderColor: aColors.cardBorder }]}>
                            {/* Sabit Logo */}
                            <LogoArea />

                            {/* Dinamik Form Alanı (Yumuşak Slide & Fade Animasyonuyla) */}
                            <Animated.View style={{ opacity: fadeAnim, transform: [{ translateX: slideAnim }] }}>
                                {currentStep === 0 && (
                                    <Step1Personal
                                        formData={formData}
                                        updateFormField={updateFormField}
                                    />
                                )}
                                {currentStep === 1 && (
                                    <Step2Preferences
                                        formData={formData}
                                        updateFormField={updateFormField}
                                        changeAppLanguage={changeAppLanguage}
                                    />
                                )}
                                {currentStep === 2 && (
                                    <Step3Account
                                        formData={formData}
                                        updateFormField={updateFormField}
                                    />
                                )}
                                {currentStep === 3 && (
                                    <Step4Verification
                                        email={verificationEmail}
                                        otpCode={otpCode}
                                        setOtpCode={setOtpCode}
                                        resendCountdown={resendCountdown}
                                        resendLoading={resendLoading}
                                        onResend={handleResendOTP}
                                    />
                                )}
                            </Animated.View>

                            {/* Sabit Stepper (Adımlar değiştikçe çizgi ve daire animasyonlarıyla akar) */}
                            <RegisterStepper
                                currentStepIndex={currentStep}
                                totalSteps={4}
                                isCurrentValid={isCurrentValid}
                                hasError={hasActiveError}
                            />

                            {/* Sabit Butonlar */}
                            <NavigationButtons
                                isFirst={currentStep === 0}
                                isLast={currentStep >= 2}
                                onBack={handleBack}
                                onNext={handleNext}
                                disabled={!isCurrentValid}
                                loading={currentStep === 2 ? loading : currentStep === 3 ? otpLoading : false}
                                nextLabel={currentStep === 3 ? t("verifyEmail") : undefined}
                            />
                        </View>
                    </TouchableWithoutFeedback>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}