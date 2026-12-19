import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, PhoneCall, AlertCircle, Building2, Lock } from "lucide-react";
import { requestWebsiteOTP, userLogin, serviceLogin } from "../utils/api";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { translations } from "../utils/translations";

const Login = () => {
  const { language } = useLanguage();
  const t = translations[language];
  const [loginMode, setLoginMode] = useState("user"); // 'user' or 'service'
  const [mobile, setMobile] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [browserId, setBrowserId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Service Provider Login fields
  const [serviceId, setServiceId] = useState("");
  const [password, setPassword] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    if (!challenge) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((challenge.deadline - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (!seconds) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  const resetCode = () => {
    setChallenge(null);
    setOtp("");
    setBrowserId("");
    setError("");
  };

  const handleRequestCode = async (e) => {
    e.preventDefault();
    resetCode();
    setLoading(true);
    try {
      const result = await requestWebsiteOTP(mobile);
      setSecondsLeft(result.expires_in);
      setChallenge({
        id: result.challenge_id, code: result.otp, deadline: Date.now() + result.expires_in * 1000,
      });
    } catch (err) {
      setBrowserId(err.browserId || "");
      setError(err.browserId ? t.login.browserApproval : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUserLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await userLogin(mobile, challenge.id, otp);
      login(response.user, response.token, response.refresh);
      if (response.user.role === "admin") {
        navigate("/admin-dashboard");
      } else {
        navigate("/user-dashboard");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleServiceLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Validate service ID format (7-digit pin)
      if (!/^(100|200|300|400|500)\d{4}$/.test(serviceId)) {
        throw new Error(
          "Invalid Service ID. Must be a 7-digit pin (e.g., 1004782)",
        );
      }

      const response = await serviceLogin(serviceId, password);

      // Login user with token
      login(response.user, response.token, response.refresh);

      // Redirect based on role from response
      const role = response.user.role;
      switch (role) {
        case "admin":
          navigate("/admin-dashboard");
          break;
        case "hospital":
          navigate("/hospital-dashboard");
          break;
        case "fire":
          navigate("/fire-dashboard");
          break;
        case "ngo":
          navigate("/ngo-dashboard");
          break;
        case "police":
          navigate("/police-dashboard");
          break;
        default:
          navigate("/user-dashboard");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleLoginMode = () => {
    setLoginMode(loginMode === "user" ? "service" : "user");
    resetCode();
    setServiceId("");
    setPassword("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-dark-950 via-dark-900 to-dark-950 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="w-20 h-20 bg-gradient-to-br from-red-500 to-red-700 rounded-full flex items-center justify-center shadow-2xl">
              <Shield className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">SafeNow</h1>
          <p className="text-gray-400 text-lg">{t.login.yourSafetyPriority}</p>
        </div>

        {/* Login Card */}
        <div className="card p-8 shadow-2xl">
          {loginMode === "user" ? (
            <form onSubmit={challenge ? handleUserLogin : handleRequestCode}>
              <h2 className="text-2xl font-bold text-white mb-2">
                {challenge ? t.login.enterCode : t.login.title}
              </h2>
              <p className="text-gray-400 mb-6">
                {challenge ? `${t.login.mobileNumberLabel} · ${mobile}` : t.login.websiteCodeHint}
              </p>
              {error && (
                <div role="alert" className="mb-4 p-4 bg-red-500/10 border border-red-500 rounded-lg">
                  <p className="text-red-400 text-sm">{error}</p>
                  {browserId && (
                    <p className="mt-2 text-sm text-gray-300">
                      {t.login.browserId} <code className="select-all break-all">{browserId}</code>
                    </p>
                  )}
                </div>
              )}
              {challenge ? (
                <div className="mb-6">
                  <div className="mb-5 rounded-lg border border-gray-700 p-4 text-center">
                    {secondsLeft > 0 ? (
                      <>
                        <p className="text-sm text-gray-300">{t.login.websiteCode}</p>
                        <p className="my-2 text-3xl tracking-widest font-mono text-white">{challenge.code}</p>
                        <p className="text-sm text-gray-400">
                          {t.login.expiresIn} {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                        </p>
                      </>
                    ) : <p role="status" className="text-gray-300">{t.login.codeExpired}</p>}
                  </div>
                  <label htmlFor="website-otp" className="block text-gray-300 text-sm font-semibold mb-2">
                    {t.login.enterCode}
                  </label>
                  <input
                    id="website-otp"
                    autoFocus
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="input-field"
                    disabled={loading || !secondsLeft}
                    required
                  />
                </div>
              ) : (
                <div className="mb-6">
                  <label htmlFor="login-mobile" className="block text-gray-300 text-sm font-semibold mb-2">
                    {t.login.mobilePlaceholder}
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <PhoneCall className="w-5 h-5 text-gray-500" />
                    </div>
                    <input
                      id="login-mobile"
                      type="tel"
                      disabled={loading}
                      value={mobile}
                      onChange={(e) => {
                        setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                        setBrowserId("");
                        setError("");
                      }}
                      className="input-field pl-12"
                      maxLength="10"
                      required
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || mobile.length !== 10 || (challenge && (otp.length !== 6 || !secondsLeft))}
                className="w-full btn-primary py-3 text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {challenge
                  ? (loading ? t.login.loggingIn : t.login.verifyCode)
                  : (loading ? t.login.generatingCode : t.login.showCode)}
              </button>
              {challenge && (
                <div className="mt-4 flex justify-between gap-4 text-sm text-primary-400">
                  <button type="button" disabled={loading} onClick={resetCode}>{t.login.changeNumber}</button>
                  <button type="button" disabled={loading} onClick={handleRequestCode}>{t.login.newCode}</button>
                </div>
              )}
            </form>
          ) : (
            // SERVICE PROVIDER LOGIN
            <form onSubmit={handleServiceLogin}>
              <h2 className="text-2xl font-bold text-white mb-2">
                {t.login.serviceProviderLogin}
              </h2>
              <p className="text-gray-400 mb-6">
                {t.login.loginWithCredentials}
              </p>

              {/* Demo Service Provider Credentials */}
              <div className="mb-6 p-4 bg-gradient-to-r from-orange-500/10 to-red-500/10 border border-orange-500/30 rounded-lg">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Building2 className="w-5 h-5 text-orange-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-white font-semibold mb-3 text-sm">
                      Demo Service Provider Accounts
                    </h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                      <div className="bg-dark-800/50 px-3 py-2 rounded border border-dark-700">
                        <p className="text-xs text-gray-400 mb-1">Admin</p>
                        <p className="text-orange-400 font-mono text-xs">
                          <span className="text-gray-500">ID:</span> 4001923{" "}
                          <span className="text-gray-500 mx-2">|</span>{" "}
                          <span className="text-gray-500">Pass:</span> admin123
                        </p>
                      </div>
                      <div className="bg-dark-800/50 px-3 py-2 rounded border border-dark-700">
                        <p className="text-xs text-gray-400 mb-1">Hospital</p>
                        <p className="text-orange-400 font-mono text-xs">
                          <span className="text-gray-500">ID:</span> 1004782{" "}
                          <span className="text-gray-500 mx-2">|</span>{" "}
                          <span className="text-gray-500">Pass:</span>{" "}
                          hospital123
                        </p>
                      </div>
                      <div className="bg-dark-800/50 px-3 py-2 rounded border border-dark-700">
                        <p className="text-xs text-gray-400 mb-1">
                          Fire Department
                        </p>
                        <p className="text-orange-400 font-mono text-xs">
                          <span className="text-gray-500">ID:</span> 3006147{" "}
                          <span className="text-gray-500 mx-2">|</span>{" "}
                          <span className="text-gray-500">Pass:</span> fire123
                        </p>
                      </div>
                      <div className="bg-dark-800/50 px-3 py-2 rounded border border-dark-700">
                        <p className="text-xs text-gray-400 mb-1">Police</p>
                        <p className="text-orange-400 font-mono text-xs">
                          <span className="text-gray-500">ID:</span> 5001234{" "}
                          <span className="text-gray-500 mx-2">|</span>{" "}
                          <span className="text-gray-500">Pass:</span> police123
                        </p>
                      </div>
                      <div className="bg-dark-800/50 px-3 py-2 rounded border border-dark-700">
                        <p className="text-xs text-gray-400 mb-1">NGO</p>
                        <p className="text-orange-400 font-mono text-xs">
                          <span className="text-gray-500">ID:</span> 2003891{" "}
                          <span className="text-gray-500 mx-2">|</span>{" "}
                          <span className="text-gray-500">Pass:</span> ngo123
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mb-4 p-4 bg-red-500/10 border border-red-500 rounded-lg flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-gray-300 text-sm font-semibold mb-2">
                  {t.login.serviceId}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Building2 className="w-5 h-5 text-gray-500" />
                  </div>
                  <input
                    type="text"
                    value={serviceId}
                    onChange={(e) =>
                      setServiceId(
                        e.target.value.replace(/\D/g, "").slice(0, 7),
                      )
                    }
                    placeholder="1004782"
                    className="input-field pl-12"
                    maxLength="7"
                    required
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {t.login.serviceIdHint}
                </p>
              </div>

              <div className="mb-6">
                <label className="block text-gray-300 text-sm font-semibold mb-2">
                  {t.login.password}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="w-5 h-5 text-gray-500" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.login.enterPassword}
                    className="input-field pl-12"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !serviceId || !password}
                className="w-full btn-primary py-3 text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    {t.login.loggingInText}
                  </>
                ) : (
                  t.login.login
                )}
              </button>
            </form>
          )}

          {/* Toggle between User and Service Login */}
          <div className="mt-6 text-center border-t border-gray-700 pt-6">
            <button
              type="button"
              onClick={toggleLoginMode}
              disabled={loading}
              className="text-primary-500 hover:text-primary-400 transition-colors font-semibold text-sm"
            >
              {loginMode === "user"
                ? t.login.loginAsServiceProvider
                : t.login.backToUserLogin}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 mb-12">
          <p className="text-gray-500 text-sm">{t.login.termsAndPrivacy}</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
