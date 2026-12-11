# Cambodia situation 2026 — what it means for this rental system

Research date: 10 Dec 2026. Every number below carries its source + date.
Uncertainty is stated where sources disagree; listing medians are *asking* prices.

---

## 1. Macroeconomy: a slow, tight year — tenants are stretched

| Fact | Value | Source |
|---|---|---|
| Real GDP growth 2025 → 2026 | 5.3% → **3.0–3.5%** (IMF Art. IV Sep 2026: 3.0%; World Bank Dec 2026: 3.5%); recovery to ~4.0% forecast 2027 | IMF 28 Sep 2026; World Bank Cambodia Economic Update 9 Dec 2026 |
| Inflation 2026 | **~5.6%**, easing to ~3.1% in 2027 (higher energy/food costs) | IMF Sep 2026 |
| Private consumption 2026 | **−1.2%** — households cutting spending | World Bank MPO Dec 2026 |
| Garment minimum wage 2026 | **$210/month** (from $208; +$2 by PM decision, Prakas 214/25, eff. 1 Jan 2026); plus $10 attendance + $7 transport/rent + $2–11 seniority → realistic take-home ~$219–238 for full-timers | MLVT Prakas 214/25 (17 Sep 2025); Xinhua 17–18 Sep 2025; HKTDC 27 Oct 2025 |
| Garment workforce | 1,500+ factories, **~900k–1.1M workers** (sources vary) | Xinhua Sep 2025; Manhattan SEZ analysis Jun 2026 |
| Tourism | 5.57M arrivals 2025 (−16.9% vs 2024's 6.70M); Jan–Sep 2026 only 2.46M (−43.7% YoY) — land-border disruption with Thailand since Jun 2025 | MOT via tourism statistics compilations Nov 2026 |
| USD/KHR | **~4,070–4,100** (NBC official 4,076 on 9 Dec 2026; GDT Dec 2026 table) — stable, peg-like | tax.gov.kh exchange-rate page (NBC rates) |
| Lending rates (Apr 2026) | KHR term loans ~**10.1%**; term deposits KHR 4.15% / USD 3.73% | NBC Economic & Monetary Statistics Apr 2026 |
| Remittances | Cut by **>60%** after migrant-worker repatriation from Thailand; returning workers flooded a cooling labour market | World Bank MPO Dec 2026 |

**Implication:** 2026 is a tenant-tight year. Expect slower rent growth, more payment
stretch, and higher churn if rents jump. Arrears features (late fees, reminders,
partial-payment handling) matter more than marketing features this year.

## 2. Rental market: two markets, soft at the top

### Condo / serviced-apartment market (asking prices, Phnom Penh)

- 1-bed median asking ~**$600/mo** (Rental Alert live listings, Dec 2026; middle half $390–650);
  2-bed median ~$850, falling **−4%** since Jun 2026.
- realestate.com.kh (Jun 2025 data): 1-bed condos dominate demand (**72% of rental demand**),
  average ~$350 citywide; BKK1 1-beds ~$800, Tonle Bassac/TTP ~$600, Toul Kork ~$500.
- Grade A serviced apartments: asking **$17.3/sqm/mo**, fell **13.5% QoQ** in Q3 2026
  under vacancy pressure (APS Market Pulse Q3 2026).
- Vacancy for modern apartments/condos estimated **12–16%** citywide (2026 estimate).
- Global Property Guide (Mar 2026): 1-bed ~$550, 2-bed ~$1,000 city averages; 2026 rent
  growth projected only **1–3%** nationwide.

### The room-building market (BONTOB's segment, $50–200)

- **Student rooms:** purpose-built student housing in Phnom Penh averages **$76–141/mo**
  (APS Insight Jul 2026; only 15–20 purpose-built projects exist — supply is thin).
  University guidance puts student accommodation ~$150–200/mo and total student living
  cost $300–400/mo (CamTech, Dec 2025).
- **Shared/cheap rooms:** students sharing pay as little as **~$30/mo** (Cambodianess,
  Sep 2026 — dorm sharing); subsidised dorms ~$20/mo bills+food.
- **Factory-worker rooms:** historically **<$100/mo** near Phnom Penh industrial zones
  (Boeung Tumpun, Steung Meanchey, Por Sen Chey, Chaom Chao); workers earning $170–300
  allocated $50–80 to rent; **2–6 people commonly share one 3×3 m room**; >10% only had
  a shared bathroom, a third of those without locks/lights (Teang Tnaut low-income rental
  study 2021; realestate.com.kh 2018). Rent rises coinciding with minimum-wage rises are
  a documented abuse (37% of surveyed workers had a rent increase; >60% of those coincided
  with a pay rise) — legally dubious under the Law on Special Lease.
- **Budget expat/long-stay rooms:** decent aircon rooms outside expat areas ~$65–150/mo
  (forums 2025–26, anecdotal — treat as directional).

**Implication:** Our $65 default rent sits inside the real room segment. The growth
segment is student accommodation (undersupplied, service-quality competition). Shared
occupancy (2–6 per room) is the norm at the bottom — but our tenancy model is
one-tenant-per-room; see §7.

## 3. Utilities: official tariffs confirmed; flat markup is the norm, disclosure is the issue

### Electricity (EDC residential, Prakas 0408, 12 Dec 2023 — still current)
380 KHR/kWh (1–10), 480 (11–50), 610 (51–200), 730 (>200). **100 kWh = 53,500 KHR.**
(Source: EAC schedule via inkhmer calculator notes.) Our `EDC_RESIDENTIAL_TIERS` matches.

### Water (PPWSA domestic — official site, "2020 to Present")
400 (0–7 m³), 720 (8–15), 960 (16–25), 1,250 (26–50), 1,900 (51–100), 2,200 (>100).
**60 m³ = 68,410 KHR.** Verified directly on ppwsa.com.kh house-connection page, Dec 2026.
⚠️ One secondary source (hasporealty, Jul 2026) claimed new blocks 550/770/2,000 from
"JICA Feb 2025" — **not corroborated** by PPWSA's own site or annual reports; treat as
unverified. Our `PPWSA_DOMESTIC_TIERS` matches the official table.

### Landlord practice
- Flat markup ~**1,000 KHR/kWh (~$0.25)** is common for electricity; water often billed
  per-m³ at a marked-up flat rate too. 2026 landlord guides flag **undisclosed markup as
  the #1 source of tenant utility disputes** — disclose in the lease or pass through
  (invest-cambodia.com landlord guide 2026; expatolog deposits guide Apr 2026).
- PPWSA has a dedicated **"Rent Room"** customer class (~5,746 connections in 2023) —
  room buildings are a recognised billing category (PPWSA house-connection page).

**Implication:** The tiered pass-through modes we built are the differentiator; the flat
default must stay disclosed. A per-property "pretax avg" hint is enough — no code change
needed. Note: at the OFFICIAL PPWSA block, a single room using ~7 m³ costs 2,800 KHR
(≈$0.69), while our typical flat water rate is 2,000 KHR/m³ — landlords using flat mode
collect ~7× the official cost on light-use rooms. That is standard market practice, but
it is exactly the undisclosed-markup dispute risk; the settings screen should keep the
official-mode toggle prominent.

## 4. Law & tax: contracts carry the weight; tax is simple but real

- **Leases <15 years** are ordinary short-term tenancies; ≥15 years can be registered on
  title (up to 50 years, renewable once). **Automatic renewal is the default** at term
  unless the contract says otherwise or notice is given (≥3 months before term for a
  building) — Global Property Guide landlord-tenant analysis (2025); Research Cambodia
  landlord guide (Jun 2026).
- **No fast eviction:** Cambodian law sets no suitable statutory notice period for
  end-of-lease eviction (undetermined leases: 1–2 months). Practitioners' advice is
  unanimous: termination/notice clauses must be *written into the contract*. In practice
  **the deposit is the enforcement mechanism**, sized to the term.
- **Deposit norms:** 1 month on 6-month terms, 2 months on 12-month terms, 5–6 months on
  multi-year terms; refundable without interest less documented damage (Research Cambodia
  Jun 2026; expatolog Apr 2026). Draft residential-lease regulation (long-discussed) would
  cap advance+deposit at 3 months and require refund within ~7 days of inspection — our
  deposit guidance already mirrors this.
- **Khmer contract:** leases must be in Khmer at minimum (English/Chinese alongside);
  verbal leases are technically valid but near-unenforceable (invest-cambodia 2026;
  Cambodia Kingdom rental-management guide Mar 2026).
- **Rental tax:** Immovable Property Rental Tax (IPRT) **10% of gross rent** for owners not
  under the self-assessment regime; register with the Khan tax office **within 15 days of
  signing**; a rental bill must be issued per payment (DFDL Real Estate Investment Guide
  2025). Withholding: rent paid to a resident lessor **10%**, services/management fees to
  non-residents **14%** (Prakas 518; return due by the 20th of the following month —
  Fourmi & Partners Sep 2026; DFDL Sep 2024). Patent tax (small taxpayer): 400,000 KHR/yr.
- **Foreign tenants:** passport + employment proof/labour card; sign + pay deposit and
  first month before move-in (Zagdim process guide 2026).

**Implication:** (a) Auto-renewal default means our "month_to_month after expiry" state is
legally realistic — renewals should be explicit, which we built. (b) IPRT 10% + "rental bill
per payment" is a real landlord obligation our invoices already satisfy structurally; a
tax-summary field (10% IPRT estimate on rent collected) is a candidate deferred feature —
needs user decision, amounts are landlord-specific. (c) Written Khmer lease + ID capture
at check-in is the compliance baseline; our create-tenant form still lacks lease-end/
deposit fields (known follow-up).

## 5. Payments: KHQR is mainstream; cash is dying even for rent-sized amounts

- **Bakong (NBC):** 1.33 billion transactions in 2025 (+118.7% volume YoY), KHR 899.1
  trillion value ≈ **4.5× GDP** (NBC FSR/Annual Report 2025).
- **KHQR:** 1.48 billion payments worth $105.6bn in 2025 (up from 601M in 2023); **4.5M+
  merchants** accept it (KIRA/NBC-sourced, Oct 2026; NBC Governor statements 2026).
- E-wallets: 17.9M accounts; wallet transactions 2.2 billion worth $170bn in 2025;
  cash-agent network shrank 37% (−21,000 agents) as app payments absorbed cash-in.
- FX mix: ~58% of Bakong transactions now in KHR but only ~32% of value — high-value
  payments (like rent) still skew USD.
- Cross-border KHQR links: 8 countries (TH, LA, VN, CN, MY, KR, JP, SG) + Alipay+/WeChat.

**Implication:** Tenants increasingly *expect* to pay rent by ABA/PayWay/KHQR transfer,
and businesses increasingly expect verifiable digital records (also improves bank-loan
access, per NBC/Khmer Times Oct 2026). Our portal's KHQR display + manual-confirmation
model fits; the deferred step is server-side KHQR generation + auto-reconciliation
(Phase D/F in the design doc). Cash recording must remain (workers, provinces).

## 6. Communication: phone-first, Telegram/Messenger close the deal

- Cambodia 2025 (DEBC/Ministry of Information via Better Cambodia Nov 2026): Facebook
  15.6M users, TikTok 10.7M, **Telegram 10M**, WhatsApp 9M, Messenger ~8.9M. DataReportal
  Digital 2026: Facebook ad reach 14.0M (>100% of adults — multi-account), TikTok 11.3M.
- Practitioner synthesis (TechFlow, Sep 2026): *"Facebook and TikTok create demand,
  Messenger and Telegram close it, Google verifies the seller."* Telegram users skew
  young (18–34) and urban — exactly the room-tenant demographic.
- 5.86M Cambodians (32.7%) remain offline — SMS/counter payment still needed for the rest.

**Implication:** Tenant reminders belong on **Telegram first** (bot or deep-link share),
Messenger second; the portal remains the record. This validates the deferred Phase C
(Telegram pre/post-due reminders) as the highest-value next build.

## 7. Implications for BONTOB — finding → product

| # | Finding (2026) | System implication | Status |
|---|---|---|---|
| 1 | Growth slowed to 3–3.5%, consumption −1.2%, inflation 5.6% | Arrears experience (late fees, reminders, partial payments) > growth features | Deferred: invoice credits/write-offs + Telegram reminders |
| 2 | Minimum wage $210 (+fringe ~$238 max); rooms $50–100 near factories | $65 default rent is realistic; rent-to-wage guardrail ≈ 1/3 of income is the affordability norm | Already modelled (deposit/rent guidance); no change |
| 3 | Student PBSA undersupplied, $76–141/mo, quality-driven competition | Student segment = growth market; per-tenant (not per-room) billing + semester terms fit | Partially fits; semester billing deferred |
| 4 | 2–6 workers share one 3×3 m room; shared bathrooms >10% | One-tenant-per-tenancy model is wrong for the cheapest segment — occupants ≠ tenant | **Open decision**: multi-occupant tenancy / occupant count field |
| 5 | Undisclosed utility markup = top dispute source | Keep flat markup disclosed + official tiered pass-through visible in settings | Built (Phase A); UI prominence is a small pass |
| 6 | Official PPWSA blocks unchanged since 2020 (verified Dec 2026) | `PPWSA_DOMESTIC_TIERS` correct; hasporealty "2025 blocks" unverified — do not adopt | **No code change** |
| 7 | Auto-renewal default; no fast eviction; deposit = enforcement | Renew-in-place + expiry badges + deposit sizing guidance are the right primitives | Built (landlord pass) |
| 8 | IPRT 10% gross rent; bill per payment; register ≤15 days | Monthly rental-tax estimate (10% of rent collected) is landlord-relevant | **Open decision** — deferred feature candidate |
| 9 | KHQR 1.48bn payments/yr, 4.5M merchants; verifiable records aid credit access | Server-generated KHQR + auto-match payments is the next payments step | Deferred Phase D/F |
| 10 | Telegram/Messenger close tenant communication; 33% offline | Telegram-first reminders; portal = record; keep cash/SMS paths | Deferred Phase C |

## 8. What did NOT change in code today

Research confirmed every tariff/lease/deposit assumption already in code
(EDC blocks, PPWSA blocks, deposit norms, 3-month cap). The one conflicting source
(hasporealty "JICA Feb 2025" PPWSA blocks 550/770/2,000) is contradicted by PPWSA's
own official tariff page, checked directly — **no tariff change made**.

## Sources

- IMF Article IV, Cambodia (Sep 2026) — imf.org news release 28 Sep 2026
- World Bank Cambodia Economic Update / MPO (9 Dec 2026) — worldbank.org
- MLVT Prakas 214/25 minimum wage 2026; Xinhua 17 Sep 2025; HKTDC Research 27 Oct 2025
- NBC FSR 2025 + Annual Report 2025; NBC Economic & Monetary Statistics Apr 2026; GDT exchange-rate page (NBC rates, Dec 2026)
- PPWSA official house-connection tariff page (accessed Dec 2026); PPWSA Annual Report 2025
- EAC tariff schedule (Prakas 0408.ME, 12 Dec 2023) via inkhmer EDC calculator notes
- APS Cambodia Market Pulse Q3 2026; APS Student Accommodation Insight (Jul 2026)
- realestate.com.kh Condominium Report (Jun 2025); Rental Alert live listings (Dec 2026)
- Global Property Guide, Cambodia Residential Analysis 2026 + Landlord & Tenant Law (2025)
- DFDL Real Estate Investment Guide 2025 (§7.4 IPRT) + Taxation of Leases update (Sep 2024)
- Fourmi & Partners withholding-tax rates (Sep 2026); PwC Tax Summaries (patent tax)
- Research Cambodia, Landlord's Guide to Cambodian Tenancy (Jun 2026)
- invest-cambodia.com landlord lease guide (2026); expatolog deposits & charges (Apr 2026)
- Teang Tnaut low-income rental housing study (2021); Cambodianess student housing (Sep 2026)
- KIRA Research Cambodia Digital Payments 2026 (Oct 2026); DEBC/DataReportal Digital 2026: Cambodia
- TechFlow Agency digital marketing synthesis (Sep 2026)
