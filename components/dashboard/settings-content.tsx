'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Building2, CreditCard, Zap, Shield, Save, Check, MapPin, Phone, QrCode, Loader2, Droplets, Trash2, Eye, Info, Plus, Calendar, Send } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/language-context';
import { authClient } from '@/lib/auth/client';
import { utilityCostKhr } from '@/lib/billing/tariffs';


interface SettingsContentProps {
  title?: string;
  tier?: 'normal' | 'pro' | 'premium';
}

function cleanLocalizedName(raw: string | undefined | null, isKh: boolean, defaultFallback = ''): string {
  if (!raw) return defaultFallback;
  const hasKhmer = (str: string) => /[\u1780-\u17FF]/.test(str);
  if (raw.includes('(')) {
    const parts = raw.split(/\s*[\(\)]\s*/).filter(Boolean);
    if (parts.length >= 2) {
      const khPart = parts.find(p => hasKhmer(p));
      const enPart = parts.find(p => !hasKhmer(p));
      if (isKh && khPart) return khPart.trim();
      if (!isKh && enPart) return enPart.trim();
    }
  }
  return raw.replace(/\s*\([^)]*\)/g, '').trim();
}

export function SettingsContent({ title: _title, tier: _tier = 'normal' }: SettingsContentProps) {
  const { t, language } = useLanguage();
  const isKh = language === 'kh';
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [, setFetching] = useState(true);

  // Property Details
  // Empty until the real property loads — no invented owner details.
  const [propertyName, setPropertyName] = useState('');
  const [landlordName, setLandlordName] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [landlordEmail, setLandlordEmail] = useState('');
  const [province, setProvince] = useState('');
  const [khan, setKhan] = useState('');
  const [sangkat, setSangkat] = useState('');
  const [street, setStreet] = useState('');

  // Banking Details
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [exchangeRate, setExchangeRate] = useState('4100');

  // Tariffs & Utilities
  const [electricityRate, setElectricityRate] = useState('1000');
  const [waterRate, setWaterRate] = useState('2000');
  const [garbageFee, setGarbageFee] = useState('5000');
  const [electricTariffMode, setElectricTariffMode] = useState<'flat' | 'edc_tiered'>('flat');
  const [waterTariffMode, setWaterTariffMode] = useState<'flat' | 'ppwsa_tiered'>('flat');

  // Billing config
  const [defaultRent, setDefaultRent] = useState('65');
  const [billingDay, setBillingDay] = useState('1');
  const [graceDays, setGraceDays] = useState('0');
  const [lateFeeType, setLateFeeType] = useState<'none' | 'flat' | 'percent'>('none');
  const [lateFeeValue, setLateFeeValue] = useState('0');
  const [lateFeeCap, setLateFeeCap] = useState('');
  const [fixedFees, setFixedFees] = useState<{ label: string; amountUsd: string }[]>([]);
  const [firstBillUtilities, setFirstBillUtilities] = useState(true);
  const [telegramChatId, setTelegramChatId] = useState('');

  // The signed-in account's email — never hardcoded.
  useEffect(() => {
    authClient.getSession()
      .then(({ data }) => setLandlordEmail(data?.user?.email || ''))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/properties')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.currentProperty) {
          const p = data.currentProperty;
          if (p.name) setPropertyName(cleanLocalizedName(p.name, isKh, ''));
          if (p.phone) setLandlordPhone(p.phone);
          if (p.aba_account_name) setAccountName(p.aba_account_name.toUpperCase());
          if (p.aba_account_number) setAccountNumber(p.aba_account_number);
          if (p.electric_rate_khr) setElectricityRate(p.electric_rate_khr.toString());
          if (p.water_rate_khr) setWaterRate(p.water_rate_khr.toString());
          if (p.electric_tariff_mode === 'edc_tiered') setElectricTariffMode('edc_tiered');
          if (p.water_tariff_mode === 'ppwsa_tiered') setWaterTariffMode('ppwsa_tiered');
          if (p.garbage_fee_khr) setGarbageFee(p.garbage_fee_khr.toString());
          if (p.exchange_rate) setExchangeRate(p.exchange_rate.toString());
          if (p.default_rent_usd != null) setDefaultRent(p.default_rent_usd.toString());
          if (p.billing_day != null) setBillingDay(p.billing_day.toString());
          if (p.grace_days != null) setGraceDays(p.grace_days.toString());
          if (p.late_fee_type) setLateFeeType(p.late_fee_type);
          if (p.late_fee_value != null) setLateFeeValue(String(p.late_fee_value));
          if (p.late_fee_cap_usd != null) setLateFeeCap(String(p.late_fee_cap_usd));
          if (Array.isArray(p.fixed_fees)) {
            setFixedFees(
              p.fixed_fees.map((f: { label?: unknown; amountUsd?: unknown }) => ({
                label: String(f.label ?? ''),
                amountUsd: String(f.amountUsd ?? ''),
              }))
            );
          }
          setFirstBillUtilities(p.first_bill_include_utilities !== false);
          setTelegramChatId(p.telegram_chat_id ? String(p.telegram_chat_id) : '');
          if (p.province) setProvince(cleanLocalizedName(p.province, isKh, ''));
          if (p.khan) setKhan(cleanLocalizedName(p.khan, isKh, ''));
          if (p.sangkat) setSangkat(cleanLocalizedName(p.sangkat, isKh, ''));
          if (p.address) setStreet(p.address);
        }
      })
      .catch(console.error)
      .finally(() => setFetching(false));
  }, [isKh]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/properties', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: propertyName,
          abaAccountName: accountName,
          abaAccountNumber: accountNumber,
          phone: landlordPhone,
          electricRateKhr: parseInt(electricityRate, 10) || 1000,
          waterRateKhr: parseInt(waterRate, 10) || 2000,
          electricTariffMode,
          waterTariffMode,
          garbageFeeKhr: parseInt(garbageFee, 10) || 5000,
          exchangeRate: parseInt(exchangeRate, 10) || 4100,
          defaultRentUsd: parseFloat(defaultRent) || 65,
          billingDay: parseInt(billingDay, 10) || 1,
          graceDays: parseInt(graceDays, 10) || 0,
          lateFeeType,
          lateFeeValue: parseFloat(lateFeeValue) || 0,
          lateFeeCapUsd: lateFeeCap === '' ? null : parseFloat(lateFeeCap) || 0,
          fixedFees: fixedFees
            .filter(f => f.label.trim() && f.amountUsd !== '')
            .map(f => ({ label: f.label.trim(), amountUsd: parseFloat(f.amountUsd) || 0 })),
          firstBillIncludeUtilities: firstBillUtilities,
          telegramChatId,
          province,
          khan,
          sangkat,
          address: street,
        }),
      });
      if (res.ok) {
        setSaved(true);
        window.dispatchEvent(new Event('property-updated'));
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Live calculation for preview card
  const previewCalc = useMemo(() => {
    const rentUsd = parseFloat(defaultRent) || 0;
    const exRate = parseInt(exchangeRate, 10) || 4100;
    const elRate = parseInt(electricityRate, 10) || 1000;
    const wtRate = parseInt(waterRate, 10) || 2000;
    const gbFee = parseInt(garbageFee, 10) || 5000;
    const fixedUsd = fixedFees.reduce((sum, fee) => sum + (Number(fee.amountUsd) || 0), 0);

    const sampleKwh = 75;
    const sampleWaterM3 = 8;

    const elCostKhr = utilityCostKhr({
      kind: 'electric',
      usage: sampleKwh,
      mode: electricTariffMode,
      flatRateKhr: elRate,
    });
    const wtCostKhr = utilityCostKhr({
      kind: 'water',
      usage: sampleWaterM3,
      mode: waterTariffMode,
      flatRateKhr: wtRate,
    });
    const rentKhr = rentUsd * exRate;
    const fixedKhr = Math.round(fixedUsd * exRate);

    const totalKhr = rentKhr + elCostKhr + wtCostKhr + gbFee + fixedKhr;
    const totalUsd = (totalKhr / exRate).toFixed(2);

    return {
      rentUsd,
      rentKhr,
      sampleKwh,
      elCostKhr,
      sampleWaterM3,
      wtCostKhr,
      gbFee,
      fixedUsd,
      totalKhr,
      totalUsd,
      exRate
    };
  }, [exchangeRate, electricityRate, waterRate, garbageFee, defaultRent, electricTariffMode, waterTariffMode, fixedFees]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {t.settings_title}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <Building2 className="size-3.5" />
              {propertyName || t.dash_property_badge}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Check className="size-3" />
              {language === 'kh' ? 'ភ្ជាប់ជាមួយ ABA PayWay & Neon' : 'Connected to ABA & Neon'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {t.settings_subtitle}
          </p>
        </div>

        <Button
          onClick={handleSave}
          disabled={loading}
          className="h-9 px-5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-semibold shadow-sm gap-1.5 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : saved ? (
            <Check className="size-3.5" />
          ) : (
            <Save className="size-3.5" />
          )}
          {saved ? t.saved : t.settings_btn_save}
        </Button>
      </div>

      {/* Success Notification Banner */}
      {saved && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center justify-between animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <Check className="size-4 shrink-0" />
            <span>{t.settings_saved_success}</span>
          </div>
          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-normal">
            {language === 'kh' ? 'វិក្កយបត្រ និងកុងទ័រទាំងអស់ត្រូវបានធ្វើបច្ចុប្បន្នភាព' : 'Invoices & meters updated with new tariffs'}
          </span>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Settings (8 Columns) */}
        <form onSubmit={handleSave} className="lg:col-span-8 space-y-6">
          {/* SECTION 1: Property Profile & Location */}
          <Card className="p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border/40">
              <div className="size-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Building2 className="size-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {language === 'kh' ? 'ព័ត៌មានផ្ទះជួល & ទីតាំង' : 'Property Profile & Location'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'ព័ត៌មាននេះនឹងបង្ហាញនៅលើក្បាលវិក្កយបត្រជូនអ្នកជួល និងក្នុងប្រព័ន្ធ'
                    : 'This branding appears on tenant invoices and receipts'}
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_prop_name} *
                  </Label>
                  <Input
                    required
                    value={propertyName}
                    onChange={(e) => setPropertyName(e.target.value)}
                    placeholder={language === 'kh' ? 'ឧ. ផ្ទះជួល ហ្គ្រីន' : 'e.g. Green Residence'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_owner_name}
                  </Label>
                  <Input
                    value={landlordName}
                    onChange={(e) => setLandlordName(e.target.value)}
                    placeholder={language === 'kh' ? 'ឈ្មោះម្ចាស់ផ្ទះ' : 'Owner / Manager name'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Phone className="size-3 text-muted-foreground" />
                    {t.settings_field_phone} *
                  </Label>
                  <Input
                    required
                    value={landlordPhone}
                    onChange={(e) => setLandlordPhone(e.target.value)}
                    placeholder="012 345 678"
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <MapPin className="size-3 text-muted-foreground" />
                    {t.settings_field_province}
                  </Label>
                  <Input
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder={language === 'kh' ? 'រាជធានីភ្នំពេញ' : 'Phnom Penh'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                  />
                </div>
              </div>

              {/* Administrative Address Block */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_khan}
                  </Label>
                  <Input
                    value={khan}
                    onChange={(e) => setKhan(e.target.value)}
                    placeholder={language === 'kh' ? 'ខណ្ឌទួលគោក' : 'Toul Kork'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_sangkat}
                  </Label>
                  <Input
                    value={sangkat}
                    onChange={(e) => setSangkat(e.target.value)}
                    placeholder={language === 'kh' ? 'សង្កាត់បឹងកក់ ២' : 'Boeung Kak 2'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {t.settings_field_street}
                </Label>
                <Input
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder={language === 'kh' ? 'ផ្លូវ ៣១០ ផ្ទះលេខ ៤៥' : 'House 45, Street 310'}
                  className="h-9.5 text-xs rounded-xl bg-background border-border/80"
                />
              </div>
            </div>
          </Card>

          {/* SECTION 2: ABA KHQR Receiving Account */}
          <Card className="p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 shrink-0">
                  <CreditCard className="size-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    {language === 'kh' ? 'គណនីទទួលប្រាក់ ABA KHQR' : 'ABA KHQR Receiving Account'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {language === 'kh'
                      ? 'គណនីធនាគារសម្រាប់បង្កើតកូដ KHQR លើវិក្កយបត្រ'
                      : 'Bank account configured for Bakong KHQR code generation'}
                  </p>
                </div>
              </div>

              <Badge className="bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20 text-xs font-bold">
                ABA PayWay
              </Badge>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {language === 'kh' ? 'ធនាគារ' : 'Bank'}
                  </Label>
                  <div className="h-9.5 px-3 rounded-xl bg-muted/40 border border-border/80 flex items-center justify-between text-xs font-semibold text-foreground">
                    <span>ABA Bank</span>
                    <Badge variant="outline" className="text-xs text-muted-foreground">Bakong</Badge>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_aba_name} *
                  </Label>
                  <Input
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                    placeholder={language === 'kh' ? 'ឈ្មោះម្ចាស់គណនី' : 'ACCOUNT HOLDER NAME'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono uppercase tracking-wider font-semibold"
                  />
                  <p className="text-xs text-muted-foreground">
                    {language === 'kh' ? 'ឈ្មោះជាអក្សរឡាតាំងធំ ដូចក្នុងកាតធនាគារ' : 'Latin uppercase matching your ABA Bank account'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_aba_number} *
                  </Label>
                  <Input
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="000 123 456"
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono font-semibold"
                  />
                  <p className="text-xs text-muted-foreground">
                    {language === 'kh' ? 'លេខគណនី ABA ៩ ខ្ទង់' : '9-digit ABA Bank account number'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {t.settings_field_exchange_rate} *
                  </Label>
                  <div className="relative">
                    <Input
                      required
                      type="number"
                      value={exchangeRate}
                      onChange={(e) => setExchangeRate(e.target.value)}
                      placeholder="4100"
                      className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono font-semibold pr-16"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-medium text-muted-foreground">
                      ៛ / $1
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {language === 'kh' ? 'អត្រាប្តូរប្រាក់ផ្លូវការសម្រាប់វិក្កយបត្រ (ទីផ្សារ ~4,100)' : 'Exchange rate used for invoice conversions'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-border/40">
                <Label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <Send className="size-3 text-muted-foreground" />
                  {language === 'kh' ? 'ក្រុម Telegram ទទួលប្រាក់' : 'Telegram payment group'}
                </Label>
                <Input
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="-1001234567890"
                  className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'បញ្ចូលលេខសម្គាល់ក្រុម (chat id) ដែលមាន bot ABA PayWay និង bot របស់អ្នក។ សារទូទាត់នឹងកត់វិក្កយបត្រដោយស្វ័យប្រវត្តិ។'
                    : 'Paste the group chat id that contains the ABA PayWay bot. Payment messages are then matched to invoices automatically at /api/payments/telegram.'}
                </p>
              </div>
            </div>
          </Card>

          {/* SECTION 3: Utility Tariffs & Service Fees */}
          <Card className="p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border/40">
              <div className="size-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
                <Zap className="size-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {language === 'kh' ? 'អត្រាតម្លៃភ្លើង-ទឹក & សេវាប្រចាំខែ' : 'Electricity, Water & Monthly Tariffs'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'កំណត់តម្លៃគិតជាប្រាក់រៀលសម្រាប់គុណនឹងចំនួនកុងទ័រដែលប្រើប្រាស់'
                    : 'Rates configured in Khmer Riel multiplied by monthly meter readings'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
              {/* Electricity */}
              <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Zap className="size-3.5 text-amber-500" />
                    {t.settings_field_elec_rate}
                  </span>
                  <Badge variant="outline" className="text-xs text-muted-foreground">EDC</Badge>
                </div>
                <div className="relative">
                  <Input
                    required
                    type="number"
                    value={electricityRate}
                    onChange={(e) => setElectricityRate(e.target.value)}
                    placeholder="1000"
                    className="h-9 text-xs rounded-xl bg-background border-border font-mono font-semibold pr-16"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                    ៛ / kWh
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'ស្តង់ដារអគ្គិសនី: 800 - 1,200 ៛' : 'EDC standard: 800 - 1,200 ៛'}
                </p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={electricTariffMode === 'edc_tiered'} onChange={(e) => setElectricTariffMode(e.target.checked ? 'edc_tiered' : 'flat')} className="size-3.5 accent-[var(--primary)]" />
                  <span className="text-xs text-muted-foreground">{language === 'kh' ? 'លក់តាមតារាង EDC ផ្លូវការ (កម្រិតខ្ពស់ឡើង)' : 'Pass through official EDC tiers'}</span>
                </label>
              </div>

              {/* Water */}
              <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Droplets className="size-3.5 text-sky-500" />
                    {t.settings_field_water_rate}
                  </span>
                  <Badge variant="outline" className="text-xs text-muted-foreground">PPWSA</Badge>
                </div>
                <div className="relative">
                  <Input
                    required
                    type="number"
                    value={waterRate}
                    onChange={(e) => setWaterRate(e.target.value)}
                    placeholder="2000"
                    className="h-9 text-xs rounded-xl bg-background border-border font-mono font-semibold pr-16"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                    ៛ / m³
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'ស្តង់ដាររដ្ឋាករទឹក: 1,500 - 2,500 ៛' : 'PPWSA standard: 1,500 - 2,500 ៛'}
                </p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={waterTariffMode === 'ppwsa_tiered'} onChange={(e) => setWaterTariffMode(e.target.checked ? 'ppwsa_tiered' : 'flat')} className="size-3.5 accent-[var(--primary)]" />
                  <span className="text-xs text-muted-foreground">{language === 'kh' ? 'លក់តាមតារាង PPWSA ផ្លូវការ (កម្រិតខ្ពស់ឡើង)' : 'Pass through official PPWSA tiers'}</span>
                </label>
              </div>

              {/* Garbage */}
              <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Trash2 className="size-3.5 text-emerald-500" />
                    {t.settings_field_garbage_fee}
                  </span>
                  <Badge variant="outline" className="text-xs text-muted-foreground">{t.fixed}</Badge>
                </div>
                <div className="relative">
                  <Input
                    required
                    type="number"
                    value={garbageFee}
                    onChange={(e) => setGarbageFee(e.target.value)}
                    placeholder="5000"
                    className="h-9 text-xs rounded-xl bg-background border-border font-mono font-semibold pr-16"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                    ៛ / ខែ
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'សេវាប្រមូលសំរាមប្រចាំខែ' : 'Fixed monthly waste collection'}
                </p>
              </div>
            </div>
          </Card>

          {/* SECTION 3b: Billing Config */}
          <Card className="p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border/40">
              <div className="size-9 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-600 shrink-0">
                <Calendar className="size-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {language === 'kh' ? 'ការកំណត់វិក្កយបត្រ' : 'Billing Config'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'តម្លៃលំនាំដើមសម្រាប់បន្ទប់ថ្មី ថ្ងៃចេញវិក្កយបត្រ និងថ្លៃប្រចាំខែបន្ថែម'
                    : 'Defaults for new rooms, the monthly billing day, and recurring extra fees'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'ថ្លៃបន្ទប់លំនាំដើម ($/ខែ)' : 'Default room rent ($/mo)'}
                </Label>
                <Input
                  type="number"
                  step="0.5"
                  value={defaultRent}
                  onChange={(e) => setDefaultRent(e.target.value)}
                  placeholder="65"
                  className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'ប្រើនៅពេលបង្កើតបន្ទប់ថ្មី' : 'Applied to new rooms and invoices without a rent'}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'ថ្ងៃចេញវិក្កយបត្រ' : 'Billing day of month'}
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="28"
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value)}
                  placeholder="1"
                  className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'បង្ហាញជាកាលកំណត់នៅលើវិក្កយបត្រអ្នកជួល' : 'Shown as the due date on tenant invoices'}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'ថ្ងៃអនុគ្រោះមុនគិតថ្លៃយឺត' : 'Grace period (days)'}
                </Label>
                <Input
                  type="number"
                  min="0"
                  max="365"
                  value={graceDays}
                  onChange={(e) => setGraceDays(e.target.value)}
                  placeholder="0"
                  className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'ថ្ងៃបន្ថែមបន្ទាប់ពីកាលកំណត់ មុនពេលគិតថ្លៃយឺត'
                    : 'Extra days after the due date before a late fee applies'}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'គោលការណ៍ថ្លៃយឺត' : 'Late fee policy'}
                </Label>
                <select
                  value={lateFeeType}
                  onChange={(e) => setLateFeeType(e.target.value as 'none' | 'flat' | 'percent')}
                  className="h-9.5 w-full rounded-xl border border-border/80 bg-background px-3 text-xs"
                >
                  <option value="none">{language === 'kh' ? 'មិនគិតថ្លៃយឺត' : 'No late fee'}</option>
                  <option value="flat">{language === 'kh' ? 'ចំនួនថេរ (USD)' : 'Flat amount (USD)'}</option>
                  <option value="percent">{language === 'kh' ? 'ភាគរយនៃប្រាក់ជំពាក់' : 'Percent of balance'}</option>
                </select>
              </div>

              {lateFeeType !== 'none' && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {lateFeeType === 'percent'
                      ? (language === 'kh' ? 'ភាគរយ (%)' : 'Percentage (%)')
                      : (language === 'kh' ? 'ចំនួន (USD)' : 'Amount (USD)')}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lateFeeValue}
                    onChange={(e) => setLateFeeValue(e.target.value)}
                    placeholder={lateFeeType === 'percent' ? '5' : '10'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                  />
                </div>
              )}

              {lateFeeType !== 'none' && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    {language === 'kh' ? 'ដែនកំណត់អតិបរមា (USD)' : 'Maximum fee (USD)'}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lateFeeCap}
                    onChange={(e) => setLateFeeCap(e.target.value)}
                    placeholder={language === 'kh' ? 'ទុកទទេ = គ្មានដែនកំណត់' : 'Leave empty for no cap'}
                    className="h-9.5 text-xs rounded-xl bg-background border-border/80 font-mono"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">
                  {language === 'kh' ? 'ថ្លៃប្រចាំខែបន្ថែម' : 'Recurring fixed fees'}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFixedFees(prev => [...prev, { label: '', amountUsd: '' }])}
                  className="h-9 rounded-lg text-xs gap-1.5"
                >
                  <Plus className="size-3.5" /> {language === 'kh' ? 'បន្ថែម' : 'Add fee'}
                </Button>
              </div>

              {fixedFees.length === 0 ? (
                <p className="text-xs text-muted-foreground py-1">
                  {language === 'kh'
                    ? 'គ្មានថ្លៃបន្ថែម — ឧ. WiFi $5 ឬ ចំណតរថយន្ត $10'
                    : 'No extras yet — e.g. WiFi $5 or parking $10'}
                </p>
              ) : (
                <div className="space-y-2">
                  {fixedFees.map((fee, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={fee.label}
                        onChange={(e) => setFixedFees(prev => prev.map((f, i) => i === index ? { ...f, label: e.target.value } : f))}
                        placeholder={language === 'kh' ? 'ឈ្មោះ (WiFi, ចំណត...)' : 'Name (WiFi, parking…)'}
                        className="h-9 text-xs rounded-xl bg-background border-border/80 flex-1"
                      />
                      <Input
                        type="number"
                        step="0.5"
                        value={fee.amountUsd}
                        onChange={(e) => setFixedFees(prev => prev.map((f, i) => i === index ? { ...f, amountUsd: e.target.value } : f))}
                        placeholder="5.00"
                        className="h-9 text-xs rounded-xl bg-background border-border/80 font-mono w-24"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setFixedFees(prev => prev.filter((_, i) => i !== index))}
                        className="size-9 rounded-xl text-muted-foreground hover:text-rose-600"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <label className="flex items-center gap-2 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={firstBillUtilities}
                  onChange={(e) => setFirstBillUtilities(e.target.checked)}
                  className="size-3.5 accent-[var(--primary)]"
                />
                <span className="text-xs text-muted-foreground">
                  {language === 'kh'
                    ? 'គិតថ្លៃភ្លើង-ទឹក ក្នុងវិក្កយបត្រដំបូង'
                    : 'Include utilities on the first invoice'}
                </span>
              </label>
            </div>
          </Card>

          {/* SECTION 4: Security & Login Profile */}
          <Card className="p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border/40">
              <div className="size-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 shrink-0">
                <Shield className="size-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {language === 'kh' ? 'គណនីចូលប្រព័ន្ធ & សុវត្ថិភាព' : 'Account & Authentication'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {language === 'kh' ? 'គណនីម្ចាស់ផ្ទះភ្ជាប់ជាមួយ Google / Neon Auth' : 'Verified credentials powered by Neon Auth'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'អ៊ីមែលម្ចាស់ផ្ទះ' : 'Landlord Email'}
                </Label>
                <div className="h-9.5 px-3 rounded-xl bg-muted/40 border border-border/80 flex items-center font-mono text-muted-foreground text-xs">
                  {landlordEmail || '—'}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  {language === 'kh' ? 'សិទ្ធិប្រើប្រាស់' : 'Access Role'}
                </Label>
                <div className="h-9.5 px-3 rounded-xl bg-muted/40 border border-border/80 flex items-center justify-between text-xs text-foreground font-semibold">
                  <span>{language === 'kh' ? 'ម្ចាស់ផ្ទះជួល' : 'Property Owner'}</span>
                  <Badge className="bg-emerald-500/10 text-emerald-600 border-none text-xs">{t.verified}</Badge>
                </div>
              </div>
            </div>
          </Card>

          {/* Bottom Save Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="submit"
              disabled={loading}
              className="h-10 px-6 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-semibold shadow-sm gap-2 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {t.settings_btn_save}
            </Button>
          </div>
        </form>

        {/* Right Column: Live Interactive Invoice & KHQR Preview (4 Columns) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2">
                <Eye className="size-4 text-primary" />
                <h3 className="text-xs font-bold text-foreground">
                  {t.settings_preview_title}
                </h3>
              </div>
              <Badge variant="outline" className="text-xs text-muted-foreground font-normal">
                {language === 'kh' ? 'គំរូផ្សាយផ្ទាល់' : 'Live Preview'}
              </Badge>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.settings_preview_desc}
            </p>

            {/* Live Invoice Preview Box */}
            <div className="p-4 rounded-xl bg-muted/30 border border-border/60 space-y-3 text-xs">
              {/* Invoice Property Header */}
              <div className="border-b border-border/40 pb-2.5 space-y-0.5">
                <div className="font-bold text-sm text-foreground">
                  {propertyName || (language === 'kh' ? 'ផ្ទះជួលរបស់អ្នក' : 'Your property')}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Phone className="size-3" /> {landlordPhone || '—'}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {[street, sangkat, khan, province].filter(Boolean).join(', ') || '—'}
                </div>
              </div>

              {/* Sample Breakdown */}
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'ថ្លៃបន្ទប់ (បន្ទប់ ១០១):' : 'Room Rent (Room 101):'}</span>
                  <span className="font-mono font-medium text-foreground">${previewCalc.rentUsd.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>
                    {language === 'kh' ? 'ថ្លៃភ្លើង:' : 'Electricity:'}{' '}
                    {electricTariffMode === 'edc_tiered'
                      ? `${previewCalc.sampleKwh} kWh (EDC)`
                      : `${previewCalc.sampleKwh} kWh × ${(parseInt(electricityRate, 10) || 0).toLocaleString()} ៛`}
                  </span>
                  <span className="font-mono font-medium text-foreground">{previewCalc.elCostKhr.toLocaleString()} ៛</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>
                    {language === 'kh' ? 'ថ្លៃទឹក:' : 'Water:'}{' '}
                    {waterTariffMode === 'ppwsa_tiered'
                      ? `${previewCalc.sampleWaterM3} m³ (PPWSA)`
                      : `${previewCalc.sampleWaterM3} m³ × ${(parseInt(waterRate, 10) || 0).toLocaleString()} ៛`}
                  </span>
                  <span className="font-mono font-medium text-foreground">{previewCalc.wtCostKhr.toLocaleString()} ៛</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'សេវាសំរាម:' : 'Garbage Fee:'}</span>
                  <span className="font-mono font-medium text-foreground">{previewCalc.gbFee.toLocaleString()} ៛</span>
                </div>
                {previewCalc.fixedUsd > 0 && (
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{language === 'kh' ? 'កម្រៃថេរផ្សេងៗ:' : 'Fixed Fees:'}</span>
                    <span className="font-mono font-medium text-foreground">${previewCalc.fixedUsd.toFixed(2)}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-border/40 flex items-center justify-between font-bold text-xs text-foreground">
                  <span>{language === 'kh' ? 'សរុបត្រូវបង់:' : 'Total Due:'}</span>
                  <div className="text-right">
                    <span className="text-primary font-mono text-sm">${previewCalc.totalUsd}</span>
                    <div className="text-xs font-mono font-normal text-muted-foreground">
                      ≈ {previewCalc.totalKhr.toLocaleString()} ៛
                    </div>
                  </div>
                </div>
              </div>

              {/* Live ABA KHQR Code */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-500/20 text-center space-y-1.5">
                <div className="text-xs font-bold text-rose-600 flex items-center justify-center gap-1">
                  <QrCode className="size-3.5" /> ABA KHQR
                </div>
                <div className="flex justify-center py-1">
                  <div className="size-28 bg-white p-1 rounded-lg border border-border/80 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability. */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=https://checkout.payway.com.kh/khqr?acc=${accountNumber.replace(/\s/g, '')}&name=${encodeURIComponent(accountName)}&cur=USD`}
                      alt="ABA KHQR"
                      className="size-24 object-contain"
                    />
                  </div>
                </div>
                <div className="font-mono font-bold text-xs text-foreground uppercase tracking-wider">
                  {accountName || '—'}
                </div>
                <div className="text-xs font-mono text-muted-foreground">
                  {accountNumber ? `${accountNumber} · ABA Bank` : (language === 'kh' ? 'មិនទាន់កំណត់គណនី' : 'No ABA account set')}
                </div>
              </div>
            </div>
          </Card>

          {/* Quick Tariff Reference Helper */}
          <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Info className="size-3.5 text-primary" />
              <span>{language === 'kh' ? 'ឯកសារយោងអត្រាទីផ្សារ' : 'Phnom Penh Tariff Reference'}</span>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>• <strong>{language === 'kh' ? 'ភ្លើងរដ្ឋ EDC' : 'EDC Electricity'}</strong>: 800៛ - 1,200៛ / kWh</p>
              <p>• <strong>{language === 'kh' ? 'ទឹករដ្ឋ PPWSA' : 'PPWSA Water'}</strong>: 1,500៛ - 2,500៛ / m³</p>
              <p>• <strong>{language === 'kh' ? 'អត្រាប្តូរប្រាក់' : 'Exchange Rate'}</strong>: 4,050៛ - 4,120៛ / $1 USD</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
