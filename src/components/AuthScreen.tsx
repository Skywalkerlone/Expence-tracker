
import { useState } from 'react';
import {
  Wallet,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  Sparkles,
  TrendingUp,
  Target,
  PiggyBank,
  Users,
  Coins,
  ShieldCheck,
} from 'lucide-react';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from 'motion/react';

import { apiRequest, setAuthToken } from '../api';
import type { AuthUser } from '../types';
import { ToggleSwitch } from './ToggleSwitch';

interface AuthScreenProps {
  dark: boolean;
  onToggleDark: (next: boolean) => void;
  onAuthenticated: (user: AuthUser) => void;
}

// --------------------------------------------------
// ANIMATION CONFIGURATION
// --------------------------------------------------

const smoothEase = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  hidden: {
    opacity: 0,
    y: 35,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: smoothEase,
    },
  },
};

const fadeLeft = {
  hidden: {
    opacity: 0,
    x: -45,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.8,
      ease: smoothEase,
    },
  },
};

const fadeRight = {
  hidden: {
    opacity: 0,
    x: 45,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.8,
      ease: smoothEase,
    },
  },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
    },
  },
};

const cardVariant = {
  hidden: {
    opacity: 0,
    y: 35,
    scale: 0.96,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.55,
      ease: smoothEase,
    },
  },
};

const viewportSettings = {
  once: false,
  amount: 0.2,
};

// --------------------------------------------------
// LANDING PAGE FEATURES
// --------------------------------------------------

const features = [
  {
    icon: Sparkles,
    title: 'AI coach per category',
    description:
      'Tailored tips for food, transport, rent and every other category you spend in.',
  },
  {
    icon: TrendingUp,
    title: 'Insights read aloud',
    description:
      'Listen to your monthly money briefing while you commute or cook.',
  },
  {
    icon: Target,
    title: 'Budgets that warn early',
    description:
      'See how much is left in each category before you overspend.',
  },
  {
    icon: PiggyBank,
    title: 'Savings vaults',
    description:
      'Set targets, deposit or withdraw any amount, and watch progress grow.',
  },
  {
    icon: Users,
    title: 'Split bills',
    description:
      'Split costs among friends and track who still owes you.',
  },
];

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export function AuthScreen({
  dark,
  onToggleDark,
  onAuthenticated,
}: AuthScreenProps) {
  const [showAuth, setShowAuth] = useState(false);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const shouldReduceMotion = useReducedMotion();

  const transitionDuration = shouldReduceMotion ? 0 : 0.45;

  function openAuth() {
    setShowAuth(true);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goHome() {
    setShowAuth(false);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint =
        mode === 'login' ? '/auth/login' : '/auth/register';

      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password };

      const res = await apiRequest<{
        token: string;
        user: AuthUser;
      }>(endpoint, {
        method: 'POST',
        body: payload,
      });

      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to authenticate.'
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // PAGE TRANSITIONS
  // --------------------------------------------------

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!showAuth ? (

        // ==================================================
        // LANDING PAGE
        // ==================================================

        <motion.div
          key="landing"
          initial={{
            opacity: 0,
            y: shouldReduceMotion ? 0 : 15,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          exit={{
            opacity: 0,
            y: shouldReduceMotion ? 0 : -15,
          }}
          transition={{
            duration: transitionDuration,
            ease: 'easeInOut',
          }}
          className="min-h-screen bg-[#080e1c] text-white overflow-hidden"
        >

          {/* ================================================
              HERO SECTION
          ================================================= */}

          <section className="relative overflow-hidden bg-gradient-to-br from-[#06485a] via-[#101c50] to-[#37348c]">

            {/* Background glow */}
            <motion.div
              animate={shouldReduceMotion ? {} : {
                x: [0, 30, 0],
                y: [0, -20, 0],
                scale: [1, 1.1, 1],
              }}
              transition={{
                duration: 12,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute -top-40 -right-20 w-96 h-96 bg-blue-500/20 rounded-full blur-[100px] pointer-events-none"
            />

            <motion.div
              animate={shouldReduceMotion ? {} : {
                x: [0, -25, 0],
                y: [0, 20, 0],
              }}
              transition={{
                duration: 10,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute bottom-0 left-0 w-80 h-80 bg-cyan-400/10 rounded-full blur-[100px] pointer-events-none"
            />

            {/* HEADER */}

            <motion.header
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between"
            >
              <button
                type="button"
                onClick={goHome}
                className="flex items-center gap-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <Wallet className="w-5 h-5 text-white" />
                </span>

                <span className="text-lg font-extrabold tracking-tight">
                  CashFlow
                </span>
              </button>

              <div className="flex items-center gap-4">
                <ToggleSwitch
                  id="landing-theme-switch"
                  checked={dark}
                  onChange={onToggleDark}
                  label={dark ? 'Dark' : 'Light'}
                />

                <motion.button
                  type="button"
                  onClick={openAuth}
                  whileHover={shouldReduceMotion ? {} : {
                    scale: 1.04,
                  }}
                  whileTap={shouldReduceMotion ? {} : {
                    scale: 0.96,
                  }}
                  className="hidden sm:flex items-center gap-2 bg-white text-slate-900 px-4 py-2 rounded-lg text-xs font-bold hover:bg-blue-50 transition-colors"
                >
                  Sign In
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </motion.header>

            {/* HERO CONTENT */}

            <main className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-16 lg:pb-20">

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">

                {/* HERO TEXT */}

                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={staggerContainer}
                  className="space-y-6"
                >
                  <motion.div variants={fadeLeft}>
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-cyan-300/20 bg-cyan-300/10 text-cyan-200 text-[11px] font-semibold">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI money coach that talks back
                    </div>
                  </motion.div>

                  <motion.h1
                    variants={fadeLeft}
                    className="text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight leading-[1.08] max-w-xl"
                  >
                    Know where
                    <br />
                    every{' '}
                    <span className="text-cyan-300">
                      naira
                    </span>{' '}
                    goes.
                  </motion.h1>

                  <motion.p
                    variants={fadeLeft}
                    className="text-sm sm:text-base text-blue-100/75 leading-relaxed max-w-md"
                  >
                    Track spending, plan budgets, grow savings
                    vaults and split bills. Then let AI explain
                    your month out loud.
                  </motion.p>

                  <motion.div
                    variants={fadeLeft}
                    className="flex flex-wrap items-center gap-4 pt-2"
                  >
                    <motion.button
                      type="button"
                      onClick={openAuth}
                      whileHover={shouldReduceMotion ? {} : {
                        scale: 1.04,
                        y: -3,
                      }}
                      whileTap={shouldReduceMotion ? {} : {
                        scale: 0.96,
                      }}
                      className="group flex items-center gap-2.5 px-5 py-3 rounded-xl bg-white text-slate-900 text-sm font-bold shadow-xl shadow-black/10 hover:bg-cyan-50 transition-colors"
                    >
                      Open my dashboard

                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </motion.button>

                    <span className="text-xs text-blue-100/60 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Private financial workspace
                    </span>
                  </motion.div>
                </motion.div>

                {/* FINANCIAL ILLUSTRATION */}

                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={fadeRight}
                  className="relative max-w-lg w-full mx-auto"
                >
                  <motion.div
                    animate={shouldReduceMotion ? {} : {
                      scale: [1, 1.08, 1],
                      opacity: [0.5, 0.8, 0.5],
                    }}
                    transition={{
                      duration: 6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute inset-5 bg-cyan-400/20 blur-[70px] rounded-full"
                  />

                  <div className="relative h-[260px] sm:h-[320px] rounded-2xl border-2 border-white/15 bg-gradient-to-br from-blue-300/10 via-indigo-900/40 to-green-300/40 backdrop-blur-3xl overflow-hidden shadow-4xl">

                    {/* Decorative rings */}

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        rotate: 360,
                      }}
                      transition={{
                        duration: 45,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                      className="absolute w-48 h-48 rounded-full border border-white/10 top-12 left-1/2 -translate-x-1/2"
                    />

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        rotate: -360,
                      }}
                      transition={{
                        duration: 60,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                      className="absolute w-64 h-64 rounded-full border border-white/10 top-6 left-1/2 -translate-x-1/2"
                    />

                    {/* Silver coin */}

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        y: [0, -14, 0],
                        rotate: [0, 12, 0],
                      }}
                      transition={{
                        duration: 5,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute top-9 left-[28%] w-12 h-12 rounded-full bg-gradient-to-br from-slate-100 via-slate-400 to-slate-700 border-2 border-white/40 shadow-xl flex items-center justify-center z-10"
                    >
                      <Coins className="w-6 h-6 text-slate-800" />
                    </motion.div>

                    {/* Gold coin */}

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        y: [0, 12, 0],
                        rotate: [0, -15, 0],
                      }}
                      transition={{
                        duration: 4.5,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute bottom-14 right-[27%] w-11 h-11 rounded-full bg-gradient-to-br from-yellow-100 via-yellow-400 to-amber-700 border-2 border-white/40 shadow-xl flex items-center justify-center z-10"
                    >
                      <span className="text-amber-950 font-black text-lg">
                        ₦
                      </span>
                    </motion.div>

                    {/* Floating cards */}

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        y: [0, -8, 0],
                        rotate: [-18, -14, -18],
                      }}
                      transition={{
                        duration: 6,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute top-[35%] left-[17%] w-20 h-12 rounded-xl border border-white/20 bg-white/10 backdrop-blur-sm"
                    />

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        y: [0, 10, 0],
                        rotate: [15, 20, 15],
                      }}
                      transition={{
                        duration: 7,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute top-[29%] right-[21%] w-16 h-14 rounded-xl border border-white/20 bg-white/10 backdrop-blur-sm"
                    />

                    {/* Main wallet */}

                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={shouldReduceMotion ? {} : {
                          y: [0, -12, 0],
                          rotate: [-8, -5, -8],
                        }}
                        transition={{
                          duration: 5,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="relative w-32 h-32 rounded-[30px] bg-gradient-to-br from-cyan-300/30 to-indigo-400/20 border border-white/30 backdrop-blur-md shadow-2xl flex items-center justify-center"
                      >
                        <Wallet className="w-16 h-16 text-white drop-shadow-lg" />

                        <motion.div
                          animate={shouldReduceMotion ? {} : {
                            scale: [1, 1.15, 1],
                          }}
                          transition={{
                            duration: 2.5,
                            repeat: Infinity,
                          }}
                          className="absolute -top-4 -right-4 w-10 h-10 rounded-full bg-cyan-300 flex items-center justify-center shadow-lg"
                        >
                          <TrendingUp className="w-5 h-5 text-slate-900" />
                        </motion.div>
                      </motion.div>
                    </div>

                    {/* Decorative dots */}

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        opacity: [0.2, 0.8, 0.2],
                      }}
                      transition={{
                        duration: 3,
                        repeat: Infinity,
                      }}
                      className="absolute top-8 right-[36%] w-7 h-7 rounded-full border border-white/20 bg-white/5"
                    />

                    <motion.div
                      animate={shouldReduceMotion ? {} : {
                        opacity: [0.2, 0.8, 0.2],
                      }}
                      transition={{
                        duration: 4,
                        repeat: Infinity,
                      }}
                      className="absolute bottom-12 left-[35%] w-6 h-6 rounded-full border border-white/20 bg-white/5"
                    />
                  </div>

                  {/* ALLOWANCE CARD */}

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.8,
                      duration: 0.7,
                    }}
                    className="relative sm:absolute sm:-bottom-5 sm:left-[-15px] mt-4 sm:mt-0 inline-flex flex-col gap-1 px-4 py-3 rounded-xl bg-slate-900/80 border border-white/15 backdrop-blur-xl shadow-xl"
                  >
                    <span className="text-[10px] text-slate-400">
                      Daily allowance
                    </span>

                    <span className="text-lg font-extrabold text-white">
                      ₦4,850 / day
                    </span>
                  </motion.div>

                  {/* SMART INSIGHTS BADGE */}

                  <motion.div
                    animate={shouldReduceMotion ? {} : {
                      y: [0, -7, 0],
                    }}
                    transition={{
                      duration: 4,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="hidden sm:block absolute -top-5 -right-4 px-3 py-2 rounded-xl bg-cyan-400/15 border border-cyan-200/20 backdrop-blur-xl"
                  >
                    <span className="text-xs text-cyan-100 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Smart money insights
                    </span>
                  </motion.div>
                </motion.div>
              </div>
            </main>
          </section>

          {/* ================================================
              FEATURES SECTION
          ================================================= */}

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewportSettings}
            variants={staggerContainer}
            className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
          >
            <motion.div
              variants={fadeUp}
              className="mb-8 sm:mb-10"
            >
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Everything you need to
                <br />
                stay ahead of your money
              </h2>

              <p className="text-sm text-slate-400 mt-3 max-w-md">
                One workspace for smarter spending, better
                saving habits and financial clarity.
              </p>
            </motion.div>

            {/* FEATURE CARDS */}

            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={viewportSettings}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              {features.map((feature) => {
                const Icon = feature.icon;

                return (
                  <motion.div
                    key={feature.title}
                    variants={cardVariant}
                    whileHover={shouldReduceMotion ? {} : {
                      y: -6,
                      scale: 1.015,
                      transition: {
                        duration: 0.25,
                      },
                    }}
                    whileTap={shouldReduceMotion ? {} : {
                      scale: 0.98,
                    }}
                    className="group rounded-xl border border-slate-700/60 bg-[#101827] p-5 hover:border-cyan-400/40 hover:bg-[#142034] transition-colors duration-300"
                  >
                    <motion.div
                      whileHover={shouldReduceMotion ? {} : {
                        scale: 1.12,
                        rotate: 5,
                      }}
                      className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center mb-4 shadow-lg shadow-blue-500/10"
                    >
                      <Icon className="w-5 h-5 text-white" />
                    </motion.div>

                    <h3 className="text-sm font-bold text-white mb-2">
                      {feature.title}
                    </h3>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      {feature.description}
                    </p>
                  </motion.div>
                );
              })}
            </motion.div>
          </motion.section>

          {/* ================================================
              BOTTOM CTA
          ================================================= */}

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewportSettings}
            variants={fadeUp}
            className="max-w-6xl mx-auto px-5 sm:px-8 pb-16"
          >
            <motion.div
              whileHover={shouldReduceMotion ? {} : {
                scale: 1.01,
              }}
              className="rounded-2xl border border-blue-400/20 bg-gradient-to-r from-blue-900/30 to-cyan-900/20 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5"
            >
              <div>
                <h3 className="text-lg font-bold text-white">
                  Your money deserves a better plan.
                </h3>

                <p className="text-sm text-slate-400 mt-1">
                  Take control of your finances with CashFlow.
                </p>
              </div>

              <motion.button
                type="button"
                onClick={openAuth}
                whileHover={shouldReduceMotion ? {} : {
                  scale: 1.05,
                  y: -3,
                }}
                whileTap={shouldReduceMotion ? {} : {
                  scale: 0.96,
                }}
                className="shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-bold hover:brightness-110 transition-all"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </motion.div>
          </motion.section>

          {/* ================================================
              FOOTER
          ================================================= */}

          <motion.footer
            initial="hidden"
            whileInView="visible"
            viewport={viewportSettings}
            variants={fadeUp}
            className="border-t border-slate-800/80 px-5 py-6"
          >
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-300">
                <Wallet className="w-4 h-4 text-cyan-400" />
                CashFlow
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                © {new Date().getFullYear()} CashFlow. Your data stays private to your account.
              </p>
            </div>
          </motion.footer>
        </motion.div>

      ) : (

        // ==================================================
        // AUTHENTICATION PAGE
        // ==================================================

        <motion.div
          key="authentication"
          initial={{
            opacity: 0,
            x: shouldReduceMotion ? 0 : 25,
          }}
          animate={{
            opacity: 1,
            x: 0,
          }}
          exit={{
            opacity: 0,
            x: shouldReduceMotion ? 0 : -25,
          }}
          transition={{
            duration: transitionDuration,
            ease: 'easeInOut',
          }}
          className="min-h-screen flex flex-col justify-between bg-[#f4f6f9] dark:bg-[#0f172a] px-4 py-8"
        >
          {/* AUTH HEADER */}

          <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-3 group"
            >
              <span className="h-10 w-10 rounded-xl bg-gb-gradient text-white grid place-items-center shadow-sm">
                <Wallet className="w-5 h-5" />
              </span>

              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                CashFlow
              </span>
            </button>

            <div className="flex items-center gap-3">
              <motion.button
                type="button"
                onClick={goHome}
                whileHover={shouldReduceMotion ? {} : {
                  x: -3,
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-500 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </motion.button>

              <ToggleSwitch
                id="auth-theme-switch"
                checked={dark}
                onChange={onToggleDark}
                label={dark ? 'Dark' : 'Light'}
              />
            </div>
          </header>

          {/* AUTH CONTENT */}

          <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto py-8">

            {/* LEFT CONTENT */}

            <motion.div
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="lg:col-span-6 space-y-5"
            >
              <motion.p
                variants={fadeLeft}
                className="text-sm font-semibold text-blue-600 dark:text-blue-400"
              >
                Personal Finance & AI Briefing
              </motion.p>

              <motion.h1
                variants={fadeLeft}
                className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Track every spend, build{' '}
                <span className="text-gb-gradient">
                  smart vaults
                </span>
                , and hear what matters.
              </motion.h1>

              <motion.p
                variants={fadeLeft}
                className="text-base text-slate-600 dark:text-slate-400 max-w-lg leading-relaxed"
              >
                Sign in to your personal workspace for category-by-category AI coaching, generative insights, real save-up vaults, and spoken financial briefings.
              </motion.p>

              <motion.div
                variants={staggerContainer}
                className="grid grid-cols-3 gap-4 pt-2 max-w-md"
              >
                {[
                  ['AI Insights', 'Category Coach'],
                  ['Audio Mode', 'Voice Briefing'],
                  ['Multi-User', 'Private Vaults'],
                ].map(([label, value]) => (
                  <motion.div
                    key={label}
                    variants={cardVariant}
                    whileHover={shouldReduceMotion ? {} : {
                      y: -4,
                    }}
                    className="cf-card p-3.5"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {label}
                    </div>

                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {value}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            {/* RIGHT AUTH CARD */}

            <motion.div
              initial={{
                opacity: 0,
                x: shouldReduceMotion ? 0 : 35,
                scale: shouldReduceMotion ? 1 : 0.97,
              }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
              }}
              transition={{
                duration: 0.7,
                ease: smoothEase,
              }}
              className="lg:col-span-6"
            >
              <div className="cf-card p-6 sm:p-8 max-w-md w-full mx-auto">

                {/* LOGIN / REGISTER SWITCH */}

                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 mb-6 relative">

                  {(['login', 'register'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setMode(item);
                        setError('');
                      }}
                      className={`relative flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        mode === item
                          ? 'bg-gb-gradient text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item === 'login' ? 'Sign In' : 'Create Account'}
                    </button>
                  ))}
                </div>

                {/* AUTH HEADING */}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={mode}
                    initial={{
                      opacity: 0,
                      y: shouldReduceMotion ? 0 : 8,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      y: shouldReduceMotion ? 0 : -8,
                    }}
                    transition={{
                      duration: 0.2,
                    }}
                  >
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                      {mode === 'login'
                        ? 'Welcome back'
                        : 'Create your CashFlow account'}
                    </h2>

                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                      {mode === 'login'
                        ? 'Enter your email and password to open your ledger.'
                        : 'Your name will greet you across your dashboard and AI briefings.'}
                    </p>
                  </motion.div>
                </AnimatePresence>

                {/* ERROR MESSAGE */}

                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{
                        opacity: 0,
                        height: 0,
                        y: -8,
                      }}
                      animate={{
                        opacity: 1,
                        height: 'auto',
                        y: 0,
                      }}
                      exit={{
                        opacity: 0,
                        height: 0,
                        y: -8,
                      }}
                      className="mb-4 overflow-hidden"
                    >
                      <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
                        {error}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* AUTH FORM */}

                <form
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >

                  <AnimatePresence initial={false}>
                    {mode === 'register' && (
                      <motion.div
                        initial={{
                          opacity: 0,
                          height: 0,
                        }}
                        animate={{
                          opacity: 1,
                          height: 'auto',
                        }}
                        exit={{
                          opacity: 0,
                          height: 0,
                        }}
                        transition={{
                          duration: 0.25,
                        }}
                        className="overflow-hidden"
                      >
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                          Your Name
                        </label>

                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Samuel"
                          className="cf-input w-full px-3.5 py-2.5 text-sm"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                      Email Address
                    </label>

                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="cf-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                      Password
                    </label>

                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="cf-input w-full px-3.5 py-2.5 pr-10 text-sm"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-blue-500 cursor-pointer"
                      >
                        {showPassword
                          ? <EyeOff className="w-4 h-4" />
                          : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* SUBMIT BUTTON */}

                  <motion.button
                    type="submit"
                    disabled={loading}
                    whileHover={shouldReduceMotion ? {} : {
                      scale: 1.015,
                    }}
                    whileTap={shouldReduceMotion ? {} : {
                      scale: 0.98,
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gb-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {loading
                        ? mode === 'login'
                          ? 'Signing in...'
                          : 'Creating account...'
                        : mode === 'login'
                          ? 'Sign In'
                          : 'Create Account'}
                    </span>

                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </form>
              </div>
            </motion.div>
          </main>

          {/* AUTH FOOTER */}

          <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500 dark:text-slate-400">
            CashFlow Personal Finance Workspace
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
