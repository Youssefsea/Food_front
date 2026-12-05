
"use client";

import { ChevronRight, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import api, { getUserRole, isAuthenticated } from "@/lib/api";
import { useRouter } from "next/navigation";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function CustomerSignUpPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "customer",
  });

  // OTP: كل خانة لها قيمة مستقلة
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [step, setStep] = useState<1 | 2>(1);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [signUpMsg, setSignUpMsg] = useState("");

  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"name" | "email" | "phone" | "password" | "otp", string>>
  >({});

  // التأكد من أن جميع خانات OTP تحتوي على أرقام
  const isOtpComplete = otp.every((digit) => /^\d$/.test(digit));

  useEffect(() => {
    if (!isAuthenticated()) return;

    const role = getUserRole();

    if (role === "customer") router.replace("/customer/home");
    else if (role === "restaurant") router.replace("/restaurant/dashboard");
    else if (role === "admin") router.replace("/admin/payments");
  }, [router]);

  // إرسال رمز التحقق
  const sendOtp = async () => {
    try {
      const res = await api.post("/customer/send-otp", {
        email: formData.email,
        phone: formData.phone,
      });

      if (res.status === 200) return true;
    } catch (error) {
      const err = error as {
        response?: {
          data?: { error?: string };
          status?: number;
        };
      };

      if (err.response?.data?.error === "Email or phone already exists") {
        setErrorMsg("البريد الإلكتروني أو رقم الهاتف مسجل مسبقاً.");
      } else if (err.response?.status === 429) {
        setErrorMsg("تم إرسال الرمز مسبقاً، انتظر دقيقة قبل إعادة المحاولة.");
      } else {
        setErrorMsg("فشل إرسال رمز التحقق. يرجى المحاولة مرة أخرى.");
      }

      return false;
    }
  };

  // تسجيل حساب الزبون
  const signupForCustomer = async () => {
    try {
      const res = await api.post("/customer/signup", {
        ...formData,
        otp: otp.join(""),
      });

      if (res.status === 201) {
        setSignUpMsg("تم التسجيل بنجاح. يمكنك الآن تسجيل الدخول.");
        return 1;
      }
    } catch (error) {
      const err = error as {
        response?: { data?: { error?: string } };
      };

      if (err.response?.data?.error === "Invalid or expired OTP") {
        setErrorMsg("رمز التحقق غير صحيح أو منتهي الصلاحية.");
      } else {
        setErrorMsg("فشل تسجيل الاشتراك. يرجى التحقق من بياناتك.");
      }

      return 0;
    }
  };

  // التعامل مع تغيير بيانات التسجيل
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });

    setFieldErrors((prev) => ({
      ...prev,
      [e.target.name]: undefined,
    }));
  };

  // التحقق من بيانات الخطوة الأولى
  const validateStepOne = () => {
    const nextErrors: typeof fieldErrors = {};

    if (formData.name.trim().length < 3) {
      nextErrors.name = "الاسم يجب أن يكون 3 أحرف على الأقل";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      nextErrors.email = "البريد الإلكتروني غير صالح";
    }

    if (!/^0\d{10,}$/.test(formData.phone.replace(/\s/g, ""))) {
      nextErrors.phone = "رقم الهاتف غير صالح";
    }

    if (formData.password.length < 6) {
      nextErrors.password = "كلمة المرور يجب أن تكون 6 أحرف على الأقل";
    }

    setFieldErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  // التعامل مع إرسال رمز التحقق
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    setErrorMsg("");

    if (!validateStepOne()) return;

    setIsLoading(true);

    const success = await sendOtp();

    setIsLoading(false);

    if (success) {
      setOtp(["", "", "", "", "", ""]);
      setStep(2);
    }
  };

  // لصق رمز التحقق بالكامل في أي خانة
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();

    const pastedCode = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);

    if (!pastedCode) return;

    const digits = Array.from({ length: 6 }, (_, i) => pastedCode[i] || "");

    setOtp(digits);

    setFieldErrors((prev) => ({
      ...prev,
      otp: undefined,
    }));

    setErrorMsg("");

    // الانتقال للخانة التالية بعد اللصق
    const nextIndex = Math.min(pastedCode.length, 5);

    otpRefs.current[nextIndex]?.focus();
  };

  // تغيير قيمة إحدى خانات OTP
  const handleOtpChange = (value: string, index: number) => {
    const digits = value.replace(/\D/g, "");

    // دعم إدخال أو Autofill الرمز بالكامل مرة واحدة
    if (digits.length > 1) {
      const pastedDigits = digits.slice(0, 6);

      const nextOtp = Array.from(
        { length: 6 },
        (_, i) => pastedDigits[i] || ""
      );

      setOtp(nextOtp);

      setFieldErrors((prev) => ({
        ...prev,
        otp: undefined,
      }));

      setErrorMsg("");

      otpRefs.current[Math.min(pastedDigits.length, 5)]?.focus();

      return;
    }

    const nextOtp = [...otp];

    // تحديث الخانة الحالية
    nextOtp[index] = digits.slice(0, 1);

    setOtp(nextOtp);

    setFieldErrors((prev) => ({
      ...prev,
      otp: undefined,
    }));

    setErrorMsg("");

    // الانتقال تلقائياً للخانة التالية
    if (digits && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // التعامل مع لوحة المفاتيح
  const handleOtpKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    const nextOtp = [...otp];

    // Backspace
    if (e.key === "Backspace") {
      e.preventDefault();

      if (nextOtp[index]) {
        // حذف الرقم الحالي
        nextOtp[index] = "";
        setOtp(nextOtp);
      } else if (index > 0) {
        // الرجوع للخانة السابقة وحذف رقمها
        nextOtp[index - 1] = "";
        setOtp(nextOtp);

        otpRefs.current[index - 1]?.focus();
      }

      return;
    }

    // Delete
    if (e.key === "Delete") {
      e.preventDefault();

      nextOtp[index] = "";
      setOtp(nextOtp);

      return;
    }

    // السهم الأيسر
    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    }

    // السهم الأيمن
    if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  // إرسال التسجيل بعد التحقق
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setErrorMsg("");

    if (!isOtpComplete) {
      setFieldErrors((prev) => ({
        ...prev,
        otp: "أدخل رمز التحقق المكون من 6 أرقام",
      }));

      return;
    }

    setIsLoading(true);

    const result = await signupForCustomer();

    if (result === 1) {
      setTimeout(() => {
        setIsLoading(false);
        router.push("/login");
      }, 2000);
    } else {
      setIsLoading(false);
    }
  };

  // إعادة إرسال الرمز
  const handleResendOtp = async () => {
    setErrorMsg("");
    setSignUpMsg("");
    setOtp(["", "", "", "", "", ""]);

    setIsLoading(true);

    await sendOtp();

    setIsLoading(false);

    otpRefs.current[0]?.focus();
  };

  return (
    <div className="min-h-screen bg-background flex flex-col" dir="rtl">
      <div className="h-2 bg-gradient-to-r from-primary to-secondary" />

      <header className="flex items-center justify-between px-4 py-4 max-w-lg mx-auto w-full">
        {step === 2 ? (
          <button
            onClick={() => {
              setStep(1);
              setErrorMsg("");
            }}
            className="p-2 rounded-full hover:bg-primary/10 transition-colors"
          >
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-dark">
              <ChevronRight className="w-4 h-4" />
              رجوع
            </span>
          </button>
        ) : (
          <Link
            href="/signup"
            className="p-2 rounded-full hover:bg-primary/10 transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-dark" />
          </Link>
        )}

        <span className="text-dark font-bold text-base">تسجيل زبون</span>

        <div className="w-10" />
      </header>

      <main className="flex-1 px-4 py-4 max-w-lg mx-auto w-full">
        <div className="bg-surface rounded-card shadow-card p-6">
          <p className="text-xs sm:text-sm text-muted text-right mb-4">
            {step === 1 ? "الخطوة 1 من 2" : "الخطوة 2 من 2"}
          </p>

          {step === 1 ? (
            <>
              <h1 className="text-2xl font-bold text-dark mb-1">
                إنشاء حساب
              </h1>

              <p className="text-sm text-muted mb-6">
                أدخل بياناتك للتسجيل كزبون.{" "}
                <Link href="/login" className="text-primary font-semibold">
                  لديك حساب؟
                </Link>
              </p>

              <form onSubmit={handleSendOtp} className="space-y-4">
                <Input
                  label="الاسم الكامل"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="أحمد محمد"
                  required
                  error={fieldErrors.name}
                  className="bg-transparent outline-none"
                />

                <Input
                  label="البريد الإلكتروني"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="example@email.com"
                  required
                  error={fieldErrors.email}
                  className="bg-transparent outline-none"
                />

                <Input
                  label="رقم الهاتف"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="01012345678"
                  required
                  error={fieldErrors.phone}
                  className="bg-transparent outline-none"
                />

                <Input
                  label="كلمة المرور"
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  required
                  error={fieldErrors.password}
                  className="bg-transparent outline-none"
                />

                {errorMsg && (
                  <p className="text-sm text-secondary text-center bg-secondary/10 rounded-input px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isLoading}
                >
                  إرسال رمز التحقق
                </Button>

                <p className="text-center text-muted text-xs">
                  بالتسجيل أنت توافق على{" "}
                  <Link href="/terms" className="text-dark underline">
                    الشروط والأحكام
                  </Link>
                </p>
              </form>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center mb-6">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Mail className="w-8 h-8 text-primary" />
                </div>

                <h1 className="text-xl font-bold text-dark mb-1">
                  التحقق من البريد
                </h1>

                <p className="text-sm text-muted text-center">
                  تم إرسال رمز مكون من 6 أرقام إلى
                  <br />
                  <span className="font-semibold text-dark">
                    {formData.email}
                  </span>
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-2 text-right">
                    رمز التحقق
                  </label>

                  <div
                    className="flex justify-center gap-2"
                    dir="ltr"
                    onPaste={handleOtpPaste}
                  >
                    {Array.from({ length: 6 }).map((_, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete={
                          index === 0 ? "one-time-code" : "off"
                        }
                        maxLength={index === 0 ? 6 : 1}
                        value={otp[index] || ""}
                        onChange={(e) =>
                          handleOtpChange(e.target.value, index)
                        }
                        onKeyDown={(e) =>
                          handleOtpKeyDown(e, index)
                        }
                        aria-label={`الخانة ${index + 1} من رمز التحقق`}
                        className="w-10 h-12 rounded-input border border-muted/30 bg-transparent text-dark text-center text-2xl font-semibold focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all"
                      />
                    ))}
                  </div>

                  {fieldErrors.otp && (
                    <p className="text-xs text-secondary mt-2 text-right">
                      {fieldErrors.otp}
                    </p>
                  )}
                </div>

                {errorMsg && (
                  <p className="text-sm text-secondary text-center bg-secondary/10 rounded-input px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                {signUpMsg && (
                  <p className="text-sm text-accent text-center bg-accent/10 rounded-input px-3 py-2">
                    {signUpMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isLoading}
                  disabled={!isOtpComplete}
                >
                  تسجيل
                </Button>

                <p className="text-center text-muted text-sm">
                  لم يصلك الرمز؟{" "}
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isLoading}
                    className="text-primary font-semibold disabled:opacity-50"
                  >
                    إعادة الإرسال
                  </button>
                </p>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
