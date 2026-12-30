import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, X } from 'lucide-react';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export interface LeadFormValues {
  name: string;
  countryCode: string;
  phoneNumber: string;
  email: string;
  store: string;
  adSpend: string;
}

export interface UtmParams {
  utm_source: string;
  utm_campaign: string;
  utm_content: string;
}

interface LeadFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  values: LeadFormValues;
  onChange: (next: LeadFormValues) => void;
  utms: UtmParams;
  calendlyBaseUrl: string;
}

type FieldErrors = Partial<Record<'name' | 'phone' | 'email' | 'store' | 'adSpend', string>>;

const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzj_5GUrJulx93Yz0NXnWdb3hsg3Zf8yl0uJ7TpeYyFbiiPRaUCreskphi931kiDH4B/exec';

const AD_SPEND_OPTIONS = [
  'Under ₹1 Lakh',
  '₹1–3 Lakh',
  '₹3–10 Lakh',
  'Above ₹10 Lakh',
];

const BLOCKED_DOMAINS = [
  'instagram.com',
  'facebook.com',
  'fb.com',
  'wa.me',
  'whatsapp.com',
  'youtube.com',
  'youtu.be',
  'linkedin.com',
  'twitter.com',
  'x.com',
  't.me',
  'linktr.ee',
  'google.com',
  'gmail.com',
  'yahoo.com',
  'amazon.in',
  'amazon.com',
  'flipkart.com',
  'meesho.com',
  'indiamart.com',
  'justdial.com',
  'example.com',
  'test.com',
];

const DNS_CHECK_TIMEOUT_MS = 3000;
// Max time to wait for the Google Sheet save before redirecting.
// The save keeps running in the background (keepalive) after this.
const SHEET_SAVE_MAX_WAIT_MS = 1500;
// Minimum time between firing the Meta Lead event and redirecting,
// so the pixel request has time to leave the browser.
const LEAD_MIN_DELAY_MS = 800;

function generateEventId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to fallback
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readCookie(name: string): string {
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : '';
}

function getMetaClickIds(): { fbp: string; fbc: string } {
  const fbp = readCookie('_fbp');
  let fbc = readCookie('_fbc');
  if (!fbc) {
    const fbclid = new URLSearchParams(window.location.search).get('fbclid');
    if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  }
  return { fbp, fbc };
}

function normalizeCountryCode(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return '';
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

function validateWebsiteUrl(raw: string): {
  error?: string;
  cleanedUrl: string;
  hostname: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      error: 'Please enter your website URL.',
      cleanedUrl: '',
      hostname: '',
    };
  }

  const invalidResult = {
    error: 'Enter a valid website, like yourbrand.com',
    cleanedUrl: '',
    hostname: '',
  };

  if (/\s/.test(trimmed) || trimmed.includes('@')) {
    return invalidResult;
  }

  const hasHttpProtocol = /^https?:\/\//i.test(trimmed);
  const hasOtherScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  const candidate = hasHttpProtocol
    ? trimmed
    : hasOtherScheme
      ? trimmed
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return invalidResult;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return invalidResult;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    !hostname.includes('.') ||
    hostname.startsWith('.') ||
    hostname.endsWith('.') ||
    hostname.includes('..') ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.startsWith('[') ||
    hostname.includes(':') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    /^[\d.]+$/.test(hostname)
  ) {
    return invalidResult;
  }

  const labels = hostname.split('.');
  const allLabelsValid = labels.every(
    (label) =>
      label.length > 0 &&
      label.length <= 63 &&
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
  );
  if (!allLabelsValid) {
    return invalidResult;
  }

  const tld = labels[labels.length - 1] ?? '';
  const validTld =
    /^[a-z]{2,}$/i.test(tld) || /^xn--[a-z0-9-]*[a-z0-9]$/i.test(tld);
  if (!validTld) {
    return invalidResult;
  }

  const isBlocked = BLOCKED_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );
  if (isBlocked) {
    return {
      error: 'Please enter your own website, not a social media or marketplace link.',
      cleanedUrl: '',
      hostname: '',
    };
  }

  const portPart = parsed.port ? `:${parsed.port}` : '';
  const pathPart =
    parsed.pathname === '/' && !parsed.search && !parsed.hash
      ? ''
      : parsed.pathname;

  return {
    cleanedUrl: `${parsed.protocol}//${hostname}${portPart}${pathPart}${parsed.search}${parsed.hash}`,
    hostname,
  };
}

async function checkDomainExists(hostname: string): Promise<boolean> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort();
  }, DNS_CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`,
      { signal: controller.signal }
    );
    if (!response.ok) return true;
    const data: unknown = await response.json();
    if (
      typeof data === 'object' &&
      data !== null &&
      'Status' in data &&
      (data as { Status?: unknown }).Status === 3
    ) {
      return false;
    }
    return true;
  } catch {
    return true;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function validateForm(values: LeadFormValues): {
  errors: FieldErrors;
  formattedPhone: string;
  cleanedStoreUrl: string;
  storeHostname: string;
} {
  const errors: FieldErrors = {};

  if (!values.name.trim()) {
    errors.name = 'Please enter your full name.';
  }

  const normalizedCode = normalizeCountryCode(values.countryCode);
  const rawPhone = values.phoneNumber.trim();
  const hasInvalidPhoneChars = /[^0-9\s\-()]/.test(rawPhone);
  const phoneDigits = rawPhone.replace(/\D/g, '');

  if (!/^\+\d{1,4}$/.test(normalizedCode)) {
    errors.phone = 'Enter a valid country code.';
  } else if (hasInvalidPhoneChars || !phoneDigits) {
    errors.phone = 'Enter a valid WhatsApp number.';
  } else if (normalizedCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      errors.phone = 'Enter a valid 10-digit WhatsApp number.';
    }
  } else if (phoneDigits.length < 6 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid WhatsApp number.';
  }

  const trimmedEmail = values.email.trim();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.';
  }

  const websiteCheck = validateWebsiteUrl(values.store);
  if (websiteCheck.error) {
    errors.store = websiteCheck.error;
  }

  if (!AD_SPEND_OPTIONS.includes(values.adSpend)) {
    errors.adSpend = 'Please select your monthly ad spend.';
  }

  return {
    errors,
    formattedPhone: `${normalizedCode}${phoneDigits}`,
    cleanedStoreUrl: websiteCheck.cleanedUrl,
    storeHostname: websiteCheck.hostname,
  };
}

function buildCalendlyUrl(
  baseUrl: string,
  name: string,
  email: string,
  utms: UtmParams
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('name', name);
  url.searchParams.set('email', email);
  if (utms.utm_source) url.searchParams.set('utm_source', utms.utm_source);
  if (utms.utm_campaign) url.searchParams.set('utm_campaign', utms.utm_campaign);
  if (utms.utm_content) url.searchParams.set('utm_content', utms.utm_content);
  return url.toString();
}

export default function LeadFormModal({
  isOpen,
  onClose,
  values,
  onChange,
  utms,
  calendlyBaseUrl,
}: LeadFormModalProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const leadFiredRef = useRef(false);
  const websiteInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const updateField = <K extends keyof LeadFormValues>(
    field: K,
    value: LeadFormValues[K],
    errorKey: keyof FieldErrors
  ) => {
    onChange({ ...values, [field]: value });
    if (errors[errorKey]) {
      setErrors((prev) => ({ ...prev, [errorKey]: undefined }));
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const {
      errors: validationErrors,
      formattedPhone,
      cleanedStoreUrl,
      storeHostname,
    } = validateForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.store) {
        websiteInputRef.current?.focus();
      }
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    const domainExists = await checkDomainExists(storeHostname);
    if (!domainExists) {
      submittingRef.current = false;
      setIsSubmitting(false);
      setErrors({
        store: "We couldn't find this website. Please check the spelling.",
      });
      websiteInputRef.current?.focus();
      return;
    }

    const trimmedName = values.name.trim();
    const trimmedEmail = values.email.trim();
    const calendlyUrl = buildCalendlyUrl(
      calendlyBaseUrl,
      trimmedName,
      trimmedEmail,
      utms
    );

    // 1. Fire the Meta Lead event immediately — it no longer depends on
    //    the Google Sheet response (Apps Script is often slower than the
    //    old 8s timeout, which made Meta miss real leads).
    const eventId = generateEventId();
    const leadFiredAt = Date.now();
    if (!leadFiredRef.current) {
      leadFiredRef.current = true;
      try {
        if (typeof window.fbq === 'function') {
          window.fbq(
            'track',
            'Lead',
            { content_name: 'MIIM Lead Form', ad_spend: values.adSpend },
            { eventID: eventId }
          );
        }
      } catch {
        // never let tracking break the form
      }
    }

    // 2. Save to the Google Sheet in the background.
    const { fbp, fbc } = getMetaClickIds();
    const sheetSave = fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        name: trimmedName,
        phone: formattedPhone,
        email: trimmedEmail,
        store: cleanedStoreUrl,
        adSpend: values.adSpend,
        utm_source: utms.utm_source,
        utm_campaign: utms.utm_campaign,
        utm_content: utms.utm_content,
        event_id: eventId,
        fbp,
        fbc,
        page_url: window.location.href,
      }),
      keepalive: true,
    }).catch(() => undefined);

    // 3. Wait for the save to finish or the max wait, whichever is first,
    //    and make sure the pixel request has had time to send.
    await Promise.race([
      sheetSave,
      new Promise((resolve) => window.setTimeout(resolve, SHEET_SAVE_MAX_WAIT_MS)),
    ]);
    const elapsed = Date.now() - leadFiredAt;
    if (elapsed < LEAD_MIN_DELAY_MS) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, LEAD_MIN_DELAY_MS - elapsed)
      );
    }

    window.location.href = calendlyUrl;
  };

  const handleInputKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const inputBaseClass =
    'w-full rounded-[12px] border bg-white px-3.5 py-3 text-[16px] leading-[1.3] text-[#1A1A2E] placeholder:text-[#9090AA] transition-colors focus:outline-none focus:ring-2';

  const getBorderClass = (hasError: boolean) =>
    hasError
      ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
      : 'border-[#DCDFE9] focus:border-[#4F46E5] focus:ring-[#4F46E5]/20';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-form-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={() => {
            if (!submittingRef.current) onClose();
          }}
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[480px] max-h-[calc(100dvh-24px)] overflow-y-auto bg-white rounded-[20px] shadow-[0_24px_64px_rgba(26,26,46,0.28)] border border-[#E2E4F0] p-5 sm:p-7 font-sans text-[#1A1A2E]"
          >
            <button
              type="button"
              onClick={() => {
                if (!submittingRef.current) onClose();
              }}
              aria-label="Close popup"
              disabled={isSubmitting}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B6B8A] hover:text-[#1A1A2E] hover:bg-[#F2F3F9] transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8 mb-5">
              <h2
                id="lead-form-title"
                className="font-extrabold text-[22px] sm:text-[24px] leading-[1.2] tracking-[-0.02em] text-[#1A1A2E]"
              >
                Book Your Growth Audit
              </h2>
              <p className="text-[14.5px] sm:text-[15px] text-[#4A4B65] leading-[1.55] mt-1.5">
                Tell us about your brand, then pick a time for your free audit.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="lead-name"
                  className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="lead-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={values.name}
                  onChange={(e) => updateField('name', e.target.value, 'name')}
                  onKeyDown={handleInputKeyDown}
                  className={`${inputBaseClass} ${getBorderClass(Boolean(errors.name))}`}
                />
                {errors.name && (
                  <p className="text-[12.5px] font-medium text-red-600 mt-1">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lead-phone"
                  className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                >
                  WhatsApp Number
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    id="lead-country-code"
                    type="tel"
                    inputMode="tel"
                    aria-label="Country code"
                    value={values.countryCode}
                    onChange={(e) =>
                      updateField('countryCode', e.target.value, 'phone')
                    }
                    onKeyDown={handleInputKeyDown}
                    className={`w-[78px] shrink-0 rounded-[12px] border bg-[#FAFBFD] px-3 py-3 text-[16px] leading-[1.3] text-center font-semibold text-[#1A1A2E] transition-colors focus:outline-none focus:ring-2 ${getBorderClass(
                      Boolean(errors.phone)
                    )}`}
                  />
                  <input
                    id="lead-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="9876543210"
                    value={values.phoneNumber}
                    onChange={(e) =>
                      updateField('phoneNumber', e.target.value, 'phone')
                    }
                    onKeyDown={handleInputKeyDown}
                    className={`flex-1 min-w-0 ${inputBaseClass} ${getBorderClass(
                      Boolean(errors.phone)
                    )}`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-[12.5px] font-medium text-red-600 mt-1">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lead-email"
                  className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="lead-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@yourbrand.com"
                  value={values.email}
                  onChange={(e) =>
                    updateField('email', e.target.value, 'email')
                  }
                  onKeyDown={handleInputKeyDown}
                  className={`${inputBaseClass} ${getBorderClass(Boolean(errors.email))}`}
                />
                {errors.email && (
                  <p className="text-[12.5px] font-medium text-red-600 mt-1">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lead-store"
                  className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                >
                  Website URL
                </label>
                <input
                  ref={websiteInputRef}
                  id="lead-store"
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="url"
                  placeholder="yourbrand.com"
                  value={values.store}
                  onChange={(e) =>
                    updateField('store', e.target.value, 'store')
                  }
                  onKeyDown={handleInputKeyDown}
                  className={`${inputBaseClass} ${getBorderClass(Boolean(errors.store))}`}
                />
                {errors.store && (
                  <p className="text-[12.5px] font-medium text-red-600 mt-1">
                    {errors.store}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lead-ad-spend"
                  className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                >
                  Monthly Ad Spend
                </label>
                <div className="relative">
                  <select
                    id="lead-ad-spend"
                    value={values.adSpend}
                    onChange={(e) =>
                      updateField('adSpend', e.target.value, 'adSpend')
                    }
                    onKeyDown={handleInputKeyDown}
                    className={`${inputBaseClass} appearance-none pr-10 ${getBorderClass(
                      Boolean(errors.adSpend)
                    )} ${values.adSpend ? 'text-[#1A1A2E]' : 'text-[#9090AA]'}`}
                  >
                    <option value="">Select monthly ad spend</option>
                    {AD_SPEND_OPTIONS.map((option) => (
                      <option
                        key={option}
                        value={option}
                        className="text-[#1A1A2E]"
                      >
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#6B6B8A] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
                {errors.adSpend && (
                  <p className="text-[12.5px] font-medium text-red-600 mt-1">
                    {errors.adSpend}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center bg-[#FBBF24] text-[#1A1A2E] font-bold text-[15px] sm:text-[16px] rounded-full px-6 py-[14px] sm:py-[16px] shadow-[0_10px_28px_rgba(251,191,36,0.45),0_4px_12px_rgba(0,0,0,0.12)] hover:shadow-[0_14px_34px_rgba(251,191,36,0.55),0_6px_16px_rgba(0,0,0,0.16)] transition-all duration-200 hover:scale-[1.01] cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {isSubmitting ? 'Please wait...' : 'Continue to Pick a Time'}
                </button>
                <p className="text-center text-[12.5px] text-[#6B6B8A] mt-3">
                  We will message you on WhatsApp about your call.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
