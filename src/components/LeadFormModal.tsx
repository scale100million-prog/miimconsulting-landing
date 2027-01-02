import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, X } from 'lucide-react';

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
  salesChannel: string;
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

type FieldErrors = Partial<
  Record<'name' | 'phone' | 'email' | 'salesChannel' | 'adSpend', string>
>;

const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzj_5GUrJulx93Yz0NXnWdb3hsg3Zf8yl0uJ7TpeYyFbiiPRaUCreskphi931kiDH4B/exec';

const OWN_WEBSITE_OPTION = 'Own website (Shopify, WooCommerce, etc.)';
const AMAZON_FLIPKART_OPTION = 'Amazon / Flipkart';
const NOT_RUNNING_ADS_OPTION = 'Not running ads yet';

const SALES_CHANNEL_OPTIONS = [
  OWN_WEBSITE_OPTION,
  AMAZON_FLIPKART_OPTION,
  'Instagram / WhatsApp only',
  'Not selling yet',
];

const AD_SPEND_OPTIONS = [
  NOT_RUNNING_ADS_OPTION,
  'Under ₹50,000',
  '₹50,000 – ₹2 Lakh',
  '₹2 Lakh – ₹5 Lakh',
  '₹5 Lakh+',
];

const REQUEST_TIMEOUT_MS = 8000;
const LEAD_REDIRECT_DELAY_MS = 300;

function normalizeCountryCode(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return '';
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

function validateForm(values: LeadFormValues): {
  errors: FieldErrors;
  formattedPhone: string;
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

  if (!SALES_CHANNEL_OPTIONS.includes(values.salesChannel)) {
    errors.salesChannel = 'Please select where you sell right now.';
  }

  if (!AD_SPEND_OPTIONS.includes(values.adSpend)) {
    errors.adSpend = 'Please select your monthly ad spend.';
  }

  return {
    errors,
    formattedPhone: `${normalizedCode}${phoneDigits}`,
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
  const [unqualifiedFirstName, setUnqualifiedFirstName] = useState<string | null>(
    null
  );
  const submittingRef = useRef(false);
  const leadFiredRef = useRef(false);
  const unqualifiedFiredRef = useRef(false);

  const handleClose = () => {
    if (submittingRef.current) return;
    setUnqualifiedFirstName(null);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) {
        setUnqualifiedFirstName(null);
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

  const handleSelectChannel = (option: string) => {
    onChange({ ...values, salesChannel: option });
    if (errors.salesChannel) {
      setErrors((prev) => ({ ...prev, salesChannel: undefined }));
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const { errors: validationErrors, formattedPhone } = validateForm(values);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    const trimmedName = values.name.trim();
    const firstName = trimmedName.split(/\s+/)[0] || trimmedName;
    const trimmedEmail = values.email.trim();
    const isQualified =
      values.salesChannel === OWN_WEBSITE_OPTION ||
      values.salesChannel === AMAZON_FLIPKART_OPTION;

    let isSuccess = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          name: trimmedName,
          phone: formattedPhone,
          email: trimmedEmail,
          adSpend: values.adSpend,
          sales_channel: values.salesChannel,
          monthly_ad_spend: values.adSpend,
          qualified: isQualified,
          utm_source: utms.utm_source,
          utm_campaign: utms.utm_campaign,
          utm_content: utms.utm_content,
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        const data: unknown = await response.json();
        if (
          typeof data === 'object' &&
          data !== null &&
          'ok' in data &&
          (data as { ok?: unknown }).ok === true
        ) {
          isSuccess = true;
        }
      }
    } catch {
      isSuccess = false;
    } finally {
      window.clearTimeout(timeoutId);
    }

    if (!isQualified) {
      if (!unqualifiedFiredRef.current && typeof window.fbq === 'function') {
        unqualifiedFiredRef.current = true;
        window.fbq('trackCustom', 'UnqualifiedLead');
      }
      submittingRef.current = false;
      setIsSubmitting(false);
      setUnqualifiedFirstName(firstName);
      return;
    }

    if (isSuccess) {
      if (!leadFiredRef.current && typeof window.fbq === 'function') {
        leadFiredRef.current = true;
        window.fbq('track', 'Lead');
      }
      await new Promise((resolve) =>
        window.setTimeout(resolve, LEAD_REDIRECT_DELAY_MS)
      );
    }

    const calendlyUrl = buildCalendlyUrl(
      calendlyBaseUrl,
      trimmedName,
      trimmedEmail,
      utms
    );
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
          aria-labelledby={
            unqualifiedFirstName ? 'lead-unqualified-title' : 'lead-form-title'
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={handleClose}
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
              onClick={handleClose}
              aria-label="Close popup"
              disabled={isSubmitting}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B6B8A] hover:text-[#1A1A2E] hover:bg-[#F2F3F9] transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            {unqualifiedFirstName ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex flex-col items-center text-center py-4 px-1"
              >
                <div className="w-14 h-14 rounded-full bg-[#059669]/10 border border-[#059669]/25 flex items-center justify-center mb-4">
                  <Check className="w-7 h-7 text-[#059669]" strokeWidth={2.5} />
                </div>
                <h2
                  id="lead-unqualified-title"
                  className="font-extrabold text-[22px] sm:text-[24px] leading-[1.2] tracking-[-0.02em] text-[#1A1A2E]"
                >
                  Thanks, {unqualifiedFirstName}!
                </h2>
                <p className="text-[14.5px] sm:text-[15px] text-[#4A4B65] leading-[1.6] mt-3 max-w-[380px]">
                  We&apos;ve got your details. Our growth audit is built for brands
                  that sell on their own website or on Amazon / Flipkart. If we
                  can help you, our team will message you on WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full mt-6 inline-flex items-center justify-center bg-[#FBBF24] text-[#1A1A2E] font-bold text-[15px] sm:text-[16px] rounded-full px-6 py-[14px] sm:py-[16px] shadow-[0_10px_28px_rgba(251,191,36,0.45),0_4px_12px_rgba(0,0,0,0.12)] hover:shadow-[0_14px_34px_rgba(251,191,36,0.55),0_6px_16px_rgba(0,0,0,0.16)] transition-all duration-200 hover:scale-[1.01] cursor-pointer"
                >
                  Close
                </button>
              </motion.div>
            ) : (
              <>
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
                    <span
                      id="lead-sales-channel-label"
                      className="block text-[13px] font-bold text-[#1A1A2E] mb-1.5"
                    >
                      Where do you sell right now?
                    </span>
                    <div
                      role="radiogroup"
                      aria-labelledby="lead-sales-channel-label"
                      className="flex flex-col gap-2"
                    >
                      {SALES_CHANNEL_OPTIONS.map((option) => {
                        const isSelected = values.salesChannel === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => handleSelectChannel(option)}
                            className={`w-full min-h-[48px] rounded-[12px] border px-3.5 py-2.5 flex items-center gap-3 text-left text-[15px] leading-[1.35] transition-colors cursor-pointer focus:outline-none focus:ring-2 ${
                              isSelected
                                ? 'border-[#4F46E5] bg-[#ECEFFF] text-[#1A1A2E] font-semibold focus:ring-[#4F46E5]/20'
                                : errors.salesChannel
                                  ? 'border-red-500 bg-white text-[#1A1A2E] hover:bg-[#FAFBFD] focus:ring-red-500/20'
                                  : 'border-[#DCDFE9] bg-white text-[#1A1A2E] hover:border-[#4F46E5]/60 hover:bg-[#FAFBFD] focus:ring-[#4F46E5]/20'
                            }`}
                          >
                            <span
                              className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'border-[#4F46E5] bg-[#4F46E5]'
                                  : 'border-[#C5C8DA] bg-white'
                              }`}
                            >
                              {isSelected && (
                                <span className="w-[7px] h-[7px] rounded-full bg-white" />
                              )}
                            </span>
                            <span>{option}</span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.salesChannel && (
                      <p className="text-[12.5px] font-medium text-red-600 mt-1">
                        {errors.salesChannel}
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
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
