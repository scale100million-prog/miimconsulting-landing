import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, Minus, Plus, Search, Star, X, Zap } from 'lucide-react';
import LeadFormModal, { type LeadFormValues, type UtmParams } from './components/LeadFormModal';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'wistia-player': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        'media-id'?: string;
        aspect?: string;
      };
    }
  }
}

const CTA_LINK = 'https://calendly.com/miim-info/30min';

const fadeInUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

function CtaButton({
  children,
  darkBg = false,
  onClick,
}: {
  children: React.ReactNode;
  darkBg?: boolean;
  onClick: () => void;
}) {
  return (
    <div
      className={`inline-flex p-[4px] rounded-full shadow-[0_10px_28px_rgba(251,191,36,0.28)] ${
        darkBg ? 'bg-white/10 border border-white/20' : 'bg-white/90 border border-[#E2E4F0]'
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center justify-center bg-[#FBBF24] text-[#1A1A2E] font-bold text-[14px] md:text-[16px] rounded-full px-8 py-[12px] md:px-[50px] md:py-[17px] shadow-[0_10px_28px_rgba(251,191,36,0.45),0_4px_12px_rgba(0,0,0,0.12)] hover:shadow-[0_14px_34px_rgba(251,191,36,0.55),0_6px_16px_rgba(0,0,0,0.16)] transition-all duration-200 hover:scale-[1.02] cursor-pointer text-center"
      >
        {children}
      </button>
    </div>
  );
}

function SectionPill({ label }: { label: string }) {
  return (
    <div className="flex justify-center">
      <div className="inline-flex items-center gap-2.5 bg-white border border-[#E8E8F0] rounded-full px-[20px] py-[6px]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5]" />
        <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#6B6B8A]">{label}</span>
        <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5]" />
      </div>
    </div>
  );
}

const EXTS = ['.jpeg', '.jpg', '.png'];

function ScreenshotSlot({
  basePath,
  alt,
  isAfter = false,
  onOpen,
}: {
  basePath: string;
  alt: string;
  isAfter?: boolean;
  onOpen: (resolvedSrc: string | null) => void;
}) {
  const [extIndex, setExtIndex] = useState(0);
  const failed = extIndex >= EXTS.length;
  const currentSrc = failed ? null : `${basePath}${EXTS[extIndex]}`;

  return (
    <button
      type="button"
      onClick={() => onOpen(currentSrc)}
      className={`relative aspect-video w-full rounded-[10px] bg-white overflow-hidden transition-colors cursor-pointer ${
        isAfter
          ? 'border-[1.5px] border-[#4F46E5]/55 shadow-[0_4px_14px_rgba(79,70,229,0.12)] hover:border-[#4F46E5]'
          : 'border border-[#D4D6E4] shadow-sm hover:border-[#4F46E5]/60'
      }`}
    >
      {!failed && currentSrc ? (
        <img src={currentSrc} alt={alt} onError={() => setExtIndex((i) => i + 1)} className="w-full h-full object-cover" />
      ) : (
        <div className={`w-full h-full bg-[#FAFBFD] flex items-center justify-center text-[10px] font-mono p-2 text-center ${isAfter ? 'text-[#4F46E5]/80' : 'text-[#8A8CA8]'}`}>
          Save {basePath}.jpeg
        </div>
      )}
    </button>
  );
}

const CASE_STUDIES = [
  {
    brand: 'Manka Creations',
    category: 'Handcrafted Jewellery',
    days: '60 days',
    domain: 'mankacreations.com',
    beforeImg: '/images/manka-before',
    afterImg: '/images/manka-after',
    metrics: [
      { label: 'REVENUE', before: '₹22.8K', after: '₹348K', growth: '+1,426% Growth' },
      { label: 'ORDERS', before: '23', after: '364', growth: '+1,483% Growth' },
      { label: 'CONVERSION RATE', before: '1.2%', after: '4.31%', growth: '+259% Growth' },
      { label: 'SESSIONS', before: '2,268', after: '6,739', growth: '+197% Growth' },
    ],
  },
  {
    brand: 'TitanPan',
    category: 'Cookware — D2C',
    days: '30 days',
    domain: 'gettitanpan.com',
    beforeImg: '/images/titanpan-before',
    afterImg: '/images/titanpan-after',
    metrics: [
      { label: 'REVENUE', before: '$52K', after: '$239K', growth: '+360% Growth' },
      { label: 'ORDERS', before: '179', after: '1,559', growth: '+771% Growth' },
      { label: 'CONVERSION RATE', before: '0.87%', after: '27.13%', growth: '+3,018% Growth' },
      { label: 'SESSIONS', before: '19K', after: '37K', growth: '+95% Growth' },
    ],
  },
  {
    brand: 'Derma Relief',
    category: 'Health and Wellness',
    days: '30 days',
    domain: 'getdermarelief.com',
    beforeImg: '/images/derma-before',
    afterImg: '/images/derma-after',
    metrics: [
      { label: 'REVENUE', before: '$3,083', after: '$12,500', growth: '+305% Growth' },
      { label: 'ORDERS', before: '84', after: '310', growth: '+269% Growth' },
      { label: 'CONVERSION RATE', before: '1.47%', after: '4.39%', growth: '+199% Growth' },
      { label: 'SESSIONS', before: '2,709', after: '6,329', growth: '+134% Growth' },
    ],
  },
  {
    brand: 'Auybovan',
    category: 'Skincare',
    days: '60 days',
    domain: 'auybovan.com',
    beforeImg: '/images/auybovan-before',
    afterImg: '/images/auybovan-after',
    metrics: [
      { label: 'REVENUE', before: '$20.9K', after: '$144K', growth: '+589% Growth' },
      { label: 'ORDERS', before: '261', after: '1,854', growth: '+610% Growth' },
      { label: 'CONVERSION RATE', before: '0.84%', after: '4.98%', growth: '+493% Growth' },
      { label: 'SESSIONS', before: '31K', after: '36K', growth: '+16% Growth' },
    ],
  },
];

const WHAT_YOU_SEE = [
  {
    title: 'ROAS (Return on Ad Spend)',
    problem: 'You raise the budget and your ROAS falls. The bigger month turns out to be the less profitable one.',
    solution: '→ We raise your budget step by step and check your ROAS at every level, so it holds as you scale.',
  },
  {
    title: 'CAC (Cost to Acquire One Customer)',
    problem: 'Every new customer costs more than the last one, so more sales bring in less profit.',
    solution: '→ Your cost per customer stays steady as you grow. One healthcare brand went from 300 to 1,800 new customers a month, and their CAC did not go up.',
  },
  {
    title: 'CPR (Cost Per Result)',
    problem: 'CPR jumps overnight and nobody can tell you why. Your team wants to test something new. Your agency sends a report full of clicks.',
    solution: '→ You get the exact cause and the fix in writing every time your numbers move.',
  },
];

const WHAT_IS_CAUSING_IT = [
  {
    title: 'Performance Tracking',
    problem: 'Meta Ads Manager, Google Analytics, and your store dashboard each show a different number for the same sales. Meta learns from that bad data and spends your money on people who never buy.',
    solution: '→ We fix your tracking so all three dashboards show the same numbers, and Meta spends on people who buy.',
  },
  {
    title: 'Conversion Rate',
    problem: 'Visitors click your ad and leave without ordering. You paid for the click and got nothing back.',
    solution: '→ We fix every step from ad to checkout where people drop off. Manka Creations went from a 1.2% to a 4.31% conversion rate in 60 days.',
  },
  {
    title: 'Creative Fatigue',
    problem: 'One good ad carries the month. When it wears out, your results go down with it and you start from zero.',
    solution: '→ Your next winning ad is already running before the current one wears out.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'My ROAS drops every time I raise the budget. Why?',
    a: (
      <>
        Because the account underneath your ads was built for a smaller budget. Broken tracking, a leaking checkout, and worn-out ads all hold up at low spend and all break the day you scale. <strong>CAR™</strong> fixes all three first, then raises your budget step by step while your ROAS holds.
      </>
    ),
  },
  {
    q: 'My cost per customer keeps going up and nobody can tell me why.',
    a: (
      <>
        Your Meta, Google, and store dashboards show different numbers, so everyone is guessing. We fix your tracking so all three agree. From then on, every time your cost moves, you get the exact cause and the fix in writing, plus a daily live dashboard and a weekly written explanation.
      </>
    ),
  },
  {
    q: 'I already tried an in-house team and an agency. Why would this be different?',
    a: (
      <>
        They changed the ads and left the cause alone. Your tracking, pages, and checkout stayed broken, so the same problem came back. We start at the leak, not the budget. Your Growth Audit hands you a fix list that is yours to keep, so you can verify the problem before you pay us anything.
      </>
    ),
  },
  {
    q: "People click my ads but don't buy.",
    a: (
      <>
        Most brands lose more money between the click and the order than anywhere else. We map every step from ad to checkout and fix the pages where buyers drop off. Manka Creations went from a 1.2% to a 4.31% conversion rate in 60 days.
      </>
    ),
  },
  {
    q: 'My winning ad dies in a week and my results crash with it.',
    a: (
      <>
        That happens when nobody plans the next ad. You get new static ads and video briefs every month on a fixed testing plan, so your next winner is already running before the current one wears out.
      </>
    ),
  },
  {
    q: 'Do I need to spend more on ads to see results?',
    a: (
      <>
        No. We fix the leaks first, so the money you already spend brings in more orders. Your budget goes up last, once nothing is leaking.
      </>
    ),
  },
  {
    q: 'How fast will I see results?',
    a: (
      <>
        <strong>CAR™</strong> is built in 30 days. By the end of it, you get more orders at the same cost per result or lower.
      </>
    ),
  },
];

export default function App() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(10 * 60);
  const [modal, setModal] = useState<{ title: string; src: string | null } | null>(null);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [leadFormValues, setLeadFormValues] = useState<LeadFormValues>({
    name: '',
    countryCode: '+91',
    phoneNumber: '',
    email: '',
    salesChannel: '',
    adSpend: '',
  });
  const [utms, setUtms] = useState<UtmParams>({
    utm_source: '',
    utm_campaign: '',
    utm_content: '',
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setUtms({
      utm_source: params.get('utm_source') ?? '',
      utm_campaign: params.get('utm_campaign') ?? '',
      utm_content: params.get('utm_content') ?? '',
    });
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedTime = `${minutes}:${seconds < 10 ? `0${seconds}` : seconds}`;

  return (
    <div className="min-h-screen w-full bg-white text-[#1A1A2E] font-sans antialiased overflow-x-hidden">
      <section
        className="w-full px-5 md:px-[48px] pt-[18px] pb-[28px] md:pt-[24px] md:pb-[40px]"
        style={{ background: 'linear-gradient(180deg, #FFFDF0 0%, #FFFFFF 100%)' }}
      >
        <div className="w-full flex flex-col items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center justify-center md:gap-2.5 bg-white border-[1.5px] border-[#4F46E5] rounded-full px-4 py-2 md:px-[24px] md:py-[10px] shadow-[0_2px_10px_rgba(26,26,46,0.06)] mb-[22px] md:mb-[28px] max-w-[340px] sm:max-w-[700px]"
          >
            <Star className="hidden md:block w-3.5 h-3.5 text-[#4F46E5] fill-[#4F46E5] shrink-0" />
            <span className="text-[11.5px] sm:text-[13px] font-semibold text-[#4A4B65] text-center leading-[1.35]">
              For D2C Brands Doing{' '}
              <span className="whitespace-nowrap">₹1L+/Month</span> in Revenue
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.11, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-[330px] sm:max-w-[680px] md:max-w-[1100px] mx-auto text-center font-extrabold text-[21px] sm:text-[44px] md:text-[72px] lg:text-[76px] leading-[1.28] md:leading-[1.05] tracking-[-0.015em] md:tracking-[-0.025em] mb-[14px] md:mb-[24px]"
          >
            <span className="text-[#1A1A2E]">Boost Your </span>
            <span className="text-[#4F46E5]">D2C ROAS</span>
            <br className="sm:hidden" />
            <span className="hidden sm:inline"> </span>
            <span className="text-[#1A1A2E]">With Proven Meta &amp; Google Ads</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.19, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-[335px] sm:max-w-[600px] md:max-w-[680px] mx-auto text-center text-[13px] sm:text-[16px] md:text-[19px] text-[#4A4B65] leading-[1.65] md:leading-[1.75] mb-[24px] md:mb-[48px]"
          >
            Scale your monthly revenue profitably—without raising your CPC, hurting your margins, or guessing at ad&nbsp;creatives.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.27, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[960px] mx-auto rounded-[16px] md:rounded-[20px] border-[2px] md:border-[3px] border-white ring-1 ring-[#DCDFE9] shadow-[0_16px_44px_rgba(26,26,46,0.16)] md:shadow-[0_24px_64px_rgba(26,26,46,0.18)] aspect-video overflow-hidden bg-[#121222] mb-[22px] md:mb-[36px]"
          >
            <wistia-player media-id="jbu6iwojsn" aspect="1.7777777777777777"></wistia-player>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full flex justify-center"
          >
            <CtaButton onClick={() => setIsLeadModalOpen(true)}>Book Your Growth Audit</CtaButton>
          </motion.div>
        </div>
      </section>

      <section className="w-full bg-[#F2F3F9] px-4 md:px-[48px] pt-[36px] pb-[56px] md:pt-[44px] md:pb-[80px]">
        <div className="w-full flex flex-col items-center">
          <motion.h2
            {...fadeInUp}
            className="max-w-[960px] mx-auto text-center font-extrabold text-[25px] sm:text-[42px] md:text-[54px] leading-[1.2] md:leading-[1.12] tracking-[-0.02em] text-[#1A1A2E] mb-8 md:mb-[44px]"
          >
            D2C Brands Whose Ads Stopped Scaling.
            <span className="block mt-1.5 md:mt-2">
              Here Is What Happened After We Installed <strong>CAR™</strong>.
            </span>
          </motion.h2>

          <div className="w-full max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
            {CASE_STUDIES.map((cs, idx) => (
              <motion.div
                key={cs.brand}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.6, delay: (idx % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="bg-[#ECEFFF] border border-[#A5B4FC] rounded-[22px] p-5 sm:p-7 shadow-[0_8px_30px_rgba(26,26,46,0.06)] flex flex-col transition-all duration-200 hover:border-[#4F46E5] hover:shadow-[0_12px_36px_rgba(79,70,229,0.18)]"
              >
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-extrabold text-[20px] sm:text-[22px] text-[#1A1A2E] leading-tight tracking-[-0.01em]">{cs.brand}</h3>
                    <p className="text-[11px] uppercase font-bold tracking-[0.14em] text-[#6B6B8A] mt-1">{cs.category}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#4F46E5]/10 border border-[#4F46E5]/25 text-[#4F46E5] text-[12px] font-bold shrink-0">
                    <Calendar className="w-3.5 h-3.5" />
                    {cs.days}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 mb-5">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-[0.14em] text-[#6B6B8A] mb-2">BEFORE FIX</span>
                    <ScreenshotSlot basePath={cs.beforeImg} alt={`${cs.brand} Before Fix`} onOpen={(src) => setModal({ title: `${cs.brand} — Before Fix`, src })} />
                    <span className="mt-2 inline-flex items-center justify-center gap-1 text-[10.5px] font-medium text-[#6B6B8A]">
                      <Search className="w-3 h-3" />
                      Click to view full screenshot
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase font-bold tracking-[0.14em] text-[#4F46E5] mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5]" />
                      AFTER FIX
                    </span>
                    <ScreenshotSlot basePath={cs.afterImg} alt={`${cs.brand} After Fix`} isAfter onOpen={(src) => setModal({ title: `${cs.brand} — After Fix`, src })} />
                    <span className="mt-2 inline-flex items-center justify-center gap-1 text-[10.5px] font-medium text-[#6B6B8A]">
                      <Search className="w-3 h-3" />
                      Click to view full screenshot
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5 mt-auto">
                  {cs.metrics.map((m) => (
                    <div key={m.label} className="bg-white border border-[#6366F1] rounded-[14px] p-4 sm:p-5">
                      <p className="text-[10.5px] font-mono uppercase font-semibold tracking-[0.14em] text-[#6B6B8A] mb-2.5">{m.label}</p>
                      <div className="flex flex-wrap items-baseline gap-2 pb-3 border-b border-[#E3E5F0] tabular-nums">
                        <span className="text-[14px] font-mono text-[#9090AA] line-through">{m.before}</span>
                        <span className="text-[13px] text-[#9090AA]">→</span>
                        <span className="text-[20px] sm:text-[22px] font-extrabold text-[#4F46E5]">{m.after}</span>
                      </div>
                      <p className="text-[11.5px] font-bold text-[#059669] mt-2.5">{m.growth}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-[#C7D2FE] pt-4 mt-5 flex items-center justify-between text-[11.5px] font-mono text-[#8A8CA8]">
                  <span>Case Study Store</span>
                  <span className="font-bold text-[#1A1A2E]">{cs.domain}</span>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div {...fadeInUp} className="w-full flex justify-center mt-8 md:mt-[44px]">
            <CtaButton onClick={() => setIsLeadModalOpen(true)}>Book Your Growth Audit</CtaButton>
          </motion.div>
        </div>
      </section>

      <section className="w-full bg-[#0F0F1A] px-5 md:px-[48px] py-[56px] md:py-[80px]">
        <div className="w-full flex flex-col items-center">
          <motion.h2
            {...fadeInUp}
            className="max-w-[1140px] mx-auto text-center font-extrabold text-[25px] sm:text-[42px] md:text-[40px] lg:text-[46px] leading-[1.2] md:leading-[1.15] tracking-[-0.02em] text-white mb-5 md:mb-[28px]"
          >
            ROAS Falling. CAC Climbing. CPR Jumping.
            <span className="block mt-1.5 md:mt-2 text-[#818CF8]">
              Here Is What <strong>CAR™</strong> Does About Each One.
            </span>
          </motion.h2>

          <motion.p {...fadeInUp} className="max-w-[680px] mx-auto text-center text-[15px] md:text-[17px] text-[#9090AA] leading-[1.7] md:leading-[1.8] mb-8 md:mb-[44px]">
            Three numbers show your ads have hit a ceiling. Three leaks underneath your account cause them. <strong className="text-white">CAR™</strong> fixes all six.
          </motion.p>

          <div className="w-full max-w-[700px] mx-auto">
            <div className="mb-4 md:mb-[20px]"><SectionPill label="WHAT YOU SEE" /></div>
            <div className="flex flex-col gap-4 md:gap-[20px]">
              {WHAT_YOU_SEE.map((item) => (
                <motion.div key={item.title} {...fadeInUp} className="bg-[#16162A] border border-white/15 rounded-[20px] md:rounded-[24px] p-5 md:p-[28px] text-center transition-all duration-200 hover:border-[#818CF8]/80 hover:shadow-[0_10px_30px_rgba(129,140,248,0.16)]">
                  <h3 className="text-white font-bold text-[17px] md:text-[19px] mb-2.5 md:mb-[12px]">{item.title}</h3>
                  <p className="text-[#9090AA] text-[15px] md:text-[17px] leading-[1.65] md:leading-[1.8] mb-3 md:mb-[14px]">{item.problem}</p>
                  <p className="text-[#818CF8] text-[15px] md:text-[17px] leading-[1.65] md:leading-[1.8] font-medium">{item.solution}</p>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="w-full max-w-[700px] mx-auto mt-8 md:mt-[44px]">
            <div className="mb-4 md:mb-[20px]"><SectionPill label="WHAT IS CAUSING IT" /></div>
            <div className="flex flex-col gap-4 md:gap-[20px]">
              {WHAT_IS_CAUSING_IT.map((item) => (
                <motion.div key={item.title} {...fadeInUp} className="bg-[#16162A] border border-white/15 rounded-[20px] md:rounded-[24px] p-5 md:p-[28px] text-center transition-all duration-200 hover:border-[#818CF8]/80 hover:shadow-[0_10px_30px_rgba(129,140,248,0.16)]">
                  <h3 className="text-white font-bold text-[17px] md:text-[19px] mb-2.5 md:mb-[12px]">{item.title}</h3>
                  <p className="text-[#9090AA] text-[15px] md:text-[17px] leading-[1.65] md:leading-[1.8] mb-3 md:mb-[14px]">{item.problem}</p>
                  <p className="text-[#818CF8] text-[15px] md:text-[17px] leading-[1.65] md:leading-[1.8] font-medium">{item.solution}</p>
                </motion.div>
              ))}
            </div>
          </div>

          <motion.p {...fadeInUp} className="max-w-[700px] mx-auto text-center text-[15px] md:text-[17px] text-[#9090AA] leading-[1.7] md:leading-[1.8] mt-6 md:mt-[28px]">
            Three numbers you can see. Three leaks you can&apos;t. <strong className="text-white font-bold">CAR™ fixes all six before your budget goes up.</strong>
          </motion.p>

          <motion.div {...fadeInUp} className="w-full flex justify-center mt-8 md:mt-[44px]">
            <CtaButton darkBg onClick={() => setIsLeadModalOpen(true)}>Book Your Growth Audit</CtaButton>
          </motion.div>
        </div>
      </section>

      <section className="w-full bg-[#F2F3F9] px-5 md:px-[48px] py-[56px] md:py-[80px]">
        <motion.h2 {...fadeInUp} className="max-w-[960px] mx-auto text-center font-extrabold text-[25px] sm:text-[42px] md:text-[54px] leading-[1.2] md:leading-[1.12] tracking-[-0.02em] text-[#1A1A2E] mb-8 md:mb-[40px]">
          Frequently Asked Questions
        </motion.h2>

        <div className="w-full max-w-[860px] mx-auto flex flex-col gap-[12px]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <motion.div
                key={item.q}
                {...fadeInUp}
                className="w-full bg-white rounded-[16px] border border-[#DCDFE9] px-5 py-4 md:px-[28px] md:py-[24px] shadow-[0_2px_10px_rgba(26,26,46,0.03)] transition-all duration-200 hover:border-[#4F46E5]/70 hover:shadow-[0_8px_24px_rgba(79,70,229,0.10)]"
              >
                <button type="button" onClick={() => setOpenFaqIndex(isOpen ? null : idx)} aria-expanded={isOpen} className="w-full flex items-center justify-between text-left gap-4 cursor-pointer">
                  <span className="font-bold text-[15.5px] md:text-[17px] text-[#1A1A2E] leading-[1.45] md:leading-[1.5]">{item.q}</span>
                  <span className="shrink-0 text-[#4F46E5]">{isOpen ? <Minus className="w-5 h-5" /> : <Plus className="w-5 h-5" />}</span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="overflow-hidden">
                      <p className="pt-3 md:pt-[16px] text-[14.5px] md:text-[16px] text-[#4A4B65] leading-[1.65] md:leading-[1.75]">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section className="w-full bg-white px-5 md:px-[48px] pt-[56px] pb-[108px] md:pt-[80px] md:pb-[126px]">
        <motion.div {...fadeInUp} className="w-full flex justify-center items-center">
          <CtaButton onClick={() => setIsLeadModalOpen(true)}>Book Your Growth Audit</CtaButton>
        </motion.div>
      </section>

      {modal && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div className="bg-white rounded-[20px] max-w-[1000px] w-full p-4 sm:p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-[15px] sm:text-[17px] text-[#1A1A2E]">{modal.title}</h4>
              <button type="button" onClick={() => setModal(null)} className="text-[#6B6B8A] hover:text-[#1A1A2E] p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="aspect-video w-full rounded-[12px] bg-[#F3F4F8] border border-[#DCDFE9] overflow-hidden flex items-center justify-center text-[13px] text-[#6B6B8A]">
              {modal.src ? <img src={modal.src} alt={modal.title} className="w-full h-full object-contain" /> : 'Save the image in public/images/ to view full size'}
            </div>
          </div>
        </div>
      )}

      <LeadFormModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        values={leadFormValues}
        onChange={setLeadFormValues}
        utms={utms}
        calendlyBaseUrl={CTA_LINK}
      />

      <footer className="fixed bottom-0 left-0 right-0 z-50 h-[76px] sm:h-[92px] bg-white/[0.97] backdrop-blur-[16px] border-t-2 border-[#DCDFE9] shadow-[0_-4px_24px_rgba(0,0,0,0.08)] px-4 sm:px-[44px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-[42px] h-[42px] sm:w-[52px] sm:h-[52px] rounded-full bg-[#4F46E5]/15 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-[#4F46E5]" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1 sm:gap-1.5 text-[#4F46E5]">
              <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
              <span className="text-[18px] sm:text-[24px] font-bold font-mono leading-none">{formattedTime}</span>
            </div>
            <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.08em] sm:tracking-[0.12em] text-[#9090AA] mt-1 whitespace-nowrap">LIMITED-TIME OFFER</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsLeadModalOpen(true)}
          className="px-4 sm:px-[48px] py-[10px] sm:py-[16px] text-[13px] sm:text-[16px] font-bold bg-[#FBBF24] text-[#1A1A2E] rounded-full shadow-[0_8px_24px_rgba(251,191,36,0.42),0_4px_12px_rgba(0,0,0,0.12)] hover:shadow-[0_12px_30px_rgba(251,191,36,0.55),0_6px_16px_rgba(0,0,0,0.16)] transition-all duration-200 hover:scale-[1.03] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Book Your Growth Audit
        </button>
      </footer>
    </div>
  );
}