export type Language = 'kh' | 'en';

export interface Translations {
  // Brand & Common
  brand: string;
  brand_tagline: string;
  search_placeholder: string;
  save: string;
  saving: string;
  saved: string;
  cancel: string;
  edit: string;
  delete: string;
  refresh: string;
  actions: string;
  status: string;
  paid: string;
  unpaid: string;
  pending: string;
  vacant: string;
  occupied: string;
  maintenance: string;
  sign_out: string;
  landlord: string;
  month: string;
  usd: string;
  khr: string;
  exchange_rate: string;
  close: string;
  confirm: string;
  filter: string;
  all: string;
  view_all: string;
  unit: string;
  room: string;
  tenant: string;

  // Shared UI states
  no_results: string;
  no_residents_match: string;
  reset_filters: string;
  loading: string;
  fixed: string;
  verified: string;
  copy_account_number: string;

  // Sidebar Groups & Items
  nav_overview_group: string;
  nav_dashboard: string;
  nav_management_group: string;
  nav_utilities: string;
  nav_rooms: string;
  nav_tenants: string;
  nav_maintenance: string;
  nav_finances_group: string;
  nav_payments: string;
  nav_expenses: string;
  nav_reports: string;
  nav_system_group: string;
  nav_settings: string;

  // Expenses & Maintenance
  expenses_title: string;
  expenses_subtitle: string;
  expenses_btn_add: string;
  expenses_kpi_total: string;
  expenses_kpi_net_flow: string;
  expenses_kpi_master_bills: string;
  expenses_kpi_repairs: string;
  maintenance_title: string;
  maintenance_subtitle: string;
  maintenance_btn_add: string;

  // Dashboard Overview
  dash_title: string;
  dash_subtitle: string;
  dash_property_badge: string;
  dash_btn_add_tenant: string;
  dash_btn_record_meters: string;
  dash_kpi_total_rooms: string;
  dash_kpi_total_rooms_sub: string;
  dash_kpi_occupancy: string;
  dash_kpi_occupancy_sub: string;
  dash_kpi_monthly_billed: string;
  dash_kpi_monthly_billed_sub: string;
  dash_kpi_unpaid: string;
  dash_kpi_unpaid_sub: string;
  dash_quick_meters_title: string;
  dash_quick_meters_desc: string;
  dash_quick_rooms_title: string;
  dash_quick_rooms_desc: string;
  dash_quick_tenants_title: string;
  dash_quick_tenants_desc: string;
  dash_quick_payments_title: string;
  dash_quick_payments_desc: string;
  dash_units_table_title: string;
  dash_revenue_summary_title: string;
  dash_rev_room_rent: string;
  dash_rev_electricity: string;
  dash_rev_water: string;
  dash_rev_garbage: string;
  dash_rev_total: string;
  dash_aba_card_title: string;
  dash_aba_account_name: string;
  dash_aba_account_number: string;
  dash_aba_exchange_rate: string;
  dash_kpi_net_cash_flow: string;
  dash_kpi_net_cash_flow_sub: string;
  dash_kpi_operating_expenses: string;
  dash_kpi_pending_repairs: string;
  dash_kpi_pending_repairs_sub: string;
  dash_kpi_collected_revenue: string;
  dash_kpi_collected_revenue_sub: string;
  dash_recent_transactions_title: string;

  // Meters & Utilities
  meters_title: string;
  meters_subtitle: string;
  meters_guide_title: string;
  meters_guide_step1: string;
  meters_guide_step2: string;
  meters_guide_step3: string;
  meters_btn_rates: string;
  meters_btn_save: string;
  meters_btn_mark_paid: string;
  meters_btn_mark_unpaid: string;
  meters_view_table: string;
  meters_view_cards: string;
  meters_col_room_tenant: string;
  meters_col_rent: string;
  meters_col_electricity: string;
  meters_col_water: string;
  meters_col_total_due: string;
  meters_col_status: string;
  meters_btn_invoice: string;
  meters_total_billed: string;
  meters_unpaid_rooms: string;
  meters_collected: string;
  meters_total_electricity: string;
  meters_total_water: string;
  meters_rate_modal_title: string;
  meters_rate_khr_per_kwh: string;
  meters_rate_khr_per_m3: string;
  meters_rate_garbage_fee: string;

  // Rooms Management
  rooms_title: string;
  rooms_subtitle: string;
  rooms_btn_add: string;
  rooms_view_grid: string;
  rooms_view_list: string;
  rooms_filter_all: string;
  rooms_filter_vacant: string;
  rooms_filter_occupied: string;
  rooms_col_number: string;
  rooms_col_floor: string;
  rooms_col_type: string;
  rooms_col_rent: string;
  rooms_col_tenant: string;
  rooms_col_status: string;
  rooms_btn_manage_meters: string;
  rooms_ready_to_rent: string;
  rooms_no_tenant: string;
  rooms_kpi_total: string;
  rooms_kpi_occupancy: string;
  rooms_kpi_vacant: string;
  rooms_kpi_occupied: string;
  rooms_kpi_revenue: string;
  rooms_kpi_paid: string;
  rooms_kpi_meters: string;
  rooms_btn_invoice: string;
  rooms_btn_checkin: string;
  rooms_btn_edit: string;
  rooms_bill_paid: string;
  rooms_bill_unpaid: string;
  rooms_type_fan: string;
  rooms_type_ac: string;
  rooms_type_mezzanine: string;
  rooms_type_studio: string;
  rooms_floor_all: string;
  rooms_floor_ground: string;
  rooms_floor_1: string;
  rooms_floor_2: string;

  // Tenants / Residents Management
  tenants_title: string;
  tenants_subtitle: string;
  tenants_btn_register: string;
  tenants_col_name: string;
  tenants_col_room: string;
  tenants_col_phone: string;
  tenants_col_national_id: string;
  tenants_col_lease_end: string;
  tenants_col_deposit: string;
  tenants_col_payment_status: string;
  tenants_btn_move_out: string;
  tenants_btn_edit: string;
  tenants_confirm_move_out: string;
  tenants_kpi_total: string;
  tenants_kpi_active: string;
  tenants_kpi_paid: string;
  tenants_kpi_pending: string;

  // Payments & Invoices
  payments_title: string;
  payments_subtitle: string;
  payments_btn_generate_monthly: string;
  payments_col_invoice_id: string;
  payments_col_room_tenant: string;
  payments_col_period: string;
  payments_col_amount: string;
  payments_col_method: string;
  payments_btn_mark_paid: string;
  payments_btn_mark_unpaid: string;
  payments_btn_view_khqr: string;
  payments_btn_copy_telegram: string;
  payments_copied_telegram: string;
  payments_modal_khqr_title: string;
  payments_modal_khqr_desc: string;

  // Settings
  settings_title: string;
  settings_subtitle: string;
  settings_tab_property: string;
  settings_tab_tariffs: string;
  settings_tab_banking: string;
  settings_field_prop_name: string;
  settings_field_address: string;
  settings_field_phone: string;
  settings_field_elec_rate: string;
  settings_field_water_rate: string;
  settings_field_garbage_fee: string;
  settings_field_exchange_rate: string;
  settings_field_aba_name: string;
  settings_field_aba_number: string;
  settings_field_province: string;
  settings_field_khan: string;
  settings_field_sangkat: string;
  settings_field_street: string;
  settings_field_owner_name: string;
  settings_preview_title: string;
  settings_preview_desc: string;
  settings_btn_save: string;
  settings_saved_success: string;
}

export const translations: Record<Language, Translations> = {
  kh: {
    // Brand & Common
    brand: 'Dormify',
    brand_tagline: 'គ្រប់គ្រងផ្ទះជួល',
    search_placeholder: 'ស្វែងរកបន្ទប់, អ្នកជួល...',
    save: 'រក្សាទុក',
    saving: 'កំពុងរក្សាទុក...',
    saved: 'បានរក្សាទុក!',
    cancel: 'បោះបង់',
    edit: 'កែសម្រួល',
    delete: 'លុប',
    refresh: 'ផ្ទុកឡើងវិញ',
    actions: 'សកម្មភាព',
    status: 'ស្ថានភាព',
    paid: 'បង់រួច',
    unpaid: 'មិនទាន់បង់',
    pending: 'រង់ចាំទូទាត់',
    vacant: 'បន្ទប់ទំនេរ',
    occupied: 'មានអ្នកជួល',
    maintenance: 'ជួសជុល',
    sign_out: 'ចាកចេញ',
    landlord: 'ម្ចាស់ផ្ទះ',
    month: 'ខែ',
    usd: 'ដុល្លារ ($)',
    khr: 'រៀល (៛)',
    exchange_rate: 'អត្រាប្តូរប្រាក់',
    close: 'បិទ',
    confirm: 'បញ្ជាក់',
    filter: 'តម្រង',
    all: 'ទាំងអស់',
    view_all: 'មើលទាំងអស់',
    unit: 'បន្ទប់',
    room: 'បន្ទប់',
    tenant: 'អ្នកជួល',

    // Shared UI states
    no_results: 'រកមិនឃើញលទ្ធផល',
    no_residents_match: 'គ្មានអ្នកជួលត្រូវនឹងការស្វែងរក ឬតម្រងរបស់អ្នកទេ។',
    reset_filters: 'លុបតម្រងឡើងវិញ',
    loading: 'កំពុងផ្ទុក...',
    fixed: 'ថេរ',
    verified: 'បានផ្ទៀងផ្ទាត់',
    copy_account_number: 'ចម្លងលេខគណនី',

    // Sidebar (100% Clean Khmer, no messy English in brackets)
    nav_overview_group: 'ទិដ្ឋភាពទូទៅ',
    nav_dashboard: 'ផ្ទាំងគ្រប់គ្រង',
    nav_management_group: 'ការគ្រប់គ្រង',
    nav_utilities: 'កុងទ័រភ្លើង-ទឹក',
    nav_rooms: 'បន្ទប់ជួល',
    nav_tenants: 'អ្នកជួល',
    nav_maintenance: 'ការជួសជុល',
    nav_finances_group: 'ហិរញ្ញវត្ថុ',
    nav_payments: 'ការទូទាត់',
    nav_expenses: 'ការចំណាយ',
    nav_reports: 'របាយការណ៍',
    nav_system_group: 'ប្រព័ន្ធ',
    nav_settings: 'ការកំណត់',

    // Expenses & Maintenance
    expenses_title: 'ការគ្រប់គ្រងការចំណាយ',
    expenses_subtitle: 'កត់ត្រាថ្លៃភ្លើង-ទឹកមេ ថ្លៃជួសជុល សម្ភារៈ និងតាមដានលំហូរសាច់ប្រាក់សុទ្ធ',
    expenses_btn_add: 'បន្ថែមការចំណាយ',
    expenses_kpi_total: 'ចំណាយសរុបខែនេះ',
    expenses_kpi_net_flow: 'លំហូរសាច់ប្រាក់សុទ្ធ',
    expenses_kpi_master_bills: 'ថ្លៃភ្លើង-ទឹកមេ',
    expenses_kpi_repairs: 'ថ្លៃជួសជុល & សម្អាត',
    maintenance_title: 'ការគ្រប់គ្រងការជួសជុល & ថែទាំ',
    maintenance_subtitle: 'តាមដានសំណើជួសជុលបន្ទប់ កម្រិតអាទិភាព និងចំណាយជាក់ស្ដែង',
    maintenance_btn_add: 'បង្កើតសំណើជួសជុល',

    // Dashboard Overview
    dash_title: 'ទិដ្ឋភាពទូទៅនៃផ្ទះជួល',
    dash_subtitle: 'តាមដានស្ថានភាពបន្ទប់ ចំណូលប្រចាំខែ និងអ្នកជួល',
    dash_property_badge: 'ផ្ទះជួល',
    dash_btn_add_tenant: '+ ចុះឈ្មោះអ្នកជួលថ្មី',
    dash_btn_record_meters: 'កត់ត្រាកុងទ័រភ្លើង-ទឹក',
    dash_kpi_total_rooms: 'បន្ទប់សរុប',
    dash_kpi_total_rooms_sub: '{occupied} មានអ្នកជួល · {vacant} នៅទំនេរ',
    dash_kpi_occupancy: 'អត្រាស្នាក់នៅ',
    dash_kpi_occupancy_sub: '{occupied} / {total} បន្ទប់មានអ្នកជួល',
    dash_kpi_monthly_billed: 'ចំណូលសរុបខែនេះ',
    dash_kpi_monthly_billed_sub: 'គិតតាមអត្រា {rate} ៛/$1',
    dash_kpi_unpaid: 'បន្ទប់មិនទាន់បង់ប្រាក់',
    dash_kpi_unpaid_sub: 'រង់ចាំការទូទាត់ខែនេះ',
    dash_quick_meters_title: 'កុងទ័រភ្លើង និង ទឹក',
    dash_quick_meters_desc: 'កត់ត្រាលេខកុងទ័រ និងគណនាវិក្កយបត្រ',
    dash_quick_rooms_title: 'គ្រប់គ្រងបន្ទប់ជួល',
    dash_quick_rooms_desc: 'មើលស្ថានភាពបន្ទប់ តម្លៃ និងគ្រឿងបរិក្ខារ',
    dash_quick_tenants_title: 'បញ្ជីអ្នកជួល & កិច្ចសន្យា',
    dash_quick_tenants_desc: 'ព័ត៌មានអ្នកជួល លេខទូរស័ព្ទ និងកិច្ចសន្យា',
    dash_quick_payments_title: 'វិក្កយបត្រ & ABA KHQR',
    dash_quick_payments_desc: 'តាមដានការបង់ប្រាក់ និងបង្កាន់ដៃផ្ទេរ',
    dash_units_table_title: 'បញ្ជីបន្ទប់ និងអ្នកស្នាក់នៅបច្ចុប្បន្ន',
    dash_revenue_summary_title: 'សង្ខេបចំណូលប្រចាំខែ',
    dash_rev_room_rent: 'ថ្លៃជួលបន្ទប់',
    dash_rev_electricity: 'ថ្លៃភ្លើង',
    dash_rev_water: 'ថ្លៃទឹក',
    dash_rev_garbage: 'ថ្លៃសំរាម',
    dash_rev_total: 'ចំណូលសរុប',
    dash_aba_card_title: 'គណនី ABA KHQR ទទួលប្រាក់',
    dash_aba_account_name: 'ឈ្មោះម្ចាស់គណនី៖',
    dash_aba_account_number: 'លេខគណនី ABA៖',
    dash_aba_exchange_rate: 'អត្រាប្តូរប្រាក់៖',
    dash_kpi_net_cash_flow: 'លំហូរសាច់ប្រាក់សុទ្ធ',
    dash_kpi_net_cash_flow_sub: 'ចំណូលប្រមូលបាន ដក ចំណាយប្រតិបត្តិការ',
    dash_kpi_operating_expenses: 'ចំណាយប្រតិបត្តិការខែនេះ',
    dash_kpi_pending_repairs: 'ការជួសជុលរង់ចាំ',
    dash_kpi_pending_repairs_sub: 'សំណើជួសជុលមិនទាន់បញ្ចប់',
    dash_kpi_collected_revenue: 'ចំណូលជាក់ស្ដែងប្រមូលបាន',
    dash_kpi_collected_revenue_sub: 'ពីវិក្កយបត្របានទូទាត់រួច',
    dash_recent_transactions_title: 'ប្រតិបត្តិការហិរញ្ញវត្ថុថ្មីៗ',

    // Meters & Utilities
    meters_title: 'កត់ត្រាកុងទ័រភ្លើង-ទឹក',
    meters_subtitle: 'កត់លេខកុងទ័រប្រចាំខែ គណនាថ្លៃភ្លើងទឹក និងផ្ញើវិក្កយបត្រ ABA KHQR ជូនអ្នកជួល',
    meters_guide_title: 'របៀបប្រើប្រាស់ងាយៗ៖',
    meters_guide_step1: '១. វាយលេខកុងទ័រថ្មី',
    meters_guide_step2: '២. ចុច "រក្សាទុកកុងទ័រ"',
    meters_guide_step3: '៣. ចុច "វិក្កយបត្រ" ដើម្បីផ្ញើ ABA KHQR',
    meters_btn_rates: 'ថ្លៃភ្លើង-ទឹក & ABA',
    meters_btn_save: 'រក្សាទុកកុងទ័រ',
    meters_btn_mark_paid: 'កត់ថាបានបង់',
    meters_btn_mark_unpaid: 'ប្តូរជាមិនទាន់បង់',
    meters_view_table: 'តារាង',
    meters_view_cards: 'កាតបន្ទប់',
    meters_col_room_tenant: 'បន្ទប់ និង អ្នកជួល',
    meters_col_rent: 'ថ្លៃបន្ទប់',
    meters_col_electricity: 'កុងទ័រភ្លើង (kWh)',
    meters_col_water: 'កុងទ័រទឹក (m³)',
    meters_col_total_due: 'សរុបត្រូវបង់',
    meters_col_status: 'ស្ថានភាព',
    meters_btn_invoice: 'វិក្កយបត្រ & ABA',
    meters_total_billed: 'ចំណូលសរុបខែនេះ',
    meters_unpaid_rooms: 'បន្ទប់មិនទាន់បង់',
    meters_collected: 'ប្រមូលបានរួច',
    meters_total_electricity: 'ភ្លើងសរុប',
    meters_total_water: 'ទឹកសរុប',
    meters_rate_modal_title: 'កំណត់អត្រាតម្លៃ និង គណនី ABA',
    meters_rate_khr_per_kwh: 'ថ្លៃភ្លើង (៛ / kWh)',
    meters_rate_khr_per_m3: 'ថ្លៃទឹក (៛ / m³)',
    meters_rate_garbage_fee: 'ថ្លៃសំរាម (៛ / ខែ)',

    // Rooms Management
    rooms_title: 'ការគ្រប់គ្រងបន្ទប់ជួល',
    rooms_subtitle: 'គ្រប់គ្រងបន្ទប់ តម្លៃប្រចាំខែ និងអ្នកស្នាក់នៅ',
    rooms_btn_add: '+ បន្ថែមបន្ទប់ថ្មី',
    rooms_view_grid: 'ក្រឡា',
    rooms_view_list: 'បញ្ជី',
    rooms_filter_all: 'បន្ទប់ទាំងអស់',
    rooms_filter_vacant: 'បន្ទប់ទំនេរ',
    rooms_filter_occupied: 'មានអ្នកជួល',
    rooms_col_number: 'លេខបន្ទប់',
    rooms_col_floor: 'ជាន់',
    rooms_col_type: 'ប្រភេទបន្ទប់',
    rooms_col_rent: 'ថ្លៃជួល / ខែ',
    rooms_col_tenant: 'អ្នកជួលបច្ចុប្បន្ន',
    rooms_col_status: 'ស្ថានភាព',
    rooms_btn_manage_meters: 'កុងទ័រភ្លើង-ទឹក',
    rooms_ready_to_rent: 'បន្ទប់ទំនេរ រួចរាល់សម្រាប់ជួល',
    rooms_no_tenant: 'គ្មានអ្នកជួល',
    rooms_kpi_total: 'បន្ទប់ជួលសរុប',
    rooms_kpi_occupancy: 'អត្រាស្នាក់នៅ',
    rooms_kpi_vacant: 'បន្ទប់ទំនេរ',
    rooms_kpi_occupied: 'មានអ្នកជួល',
    rooms_kpi_revenue: 'ចំណូលថ្លៃបន្ទប់សរុប',
    rooms_kpi_paid: 'ប្រមូលបានខែនេះ',
    rooms_kpi_meters: 'កុងទ័រភ្លើង-ទឹកខែនេះ',
    rooms_btn_invoice: 'វិក្កយបត្រ & KHQR',
    rooms_btn_checkin: 'ដាក់អ្នកជួលថ្មី',
    rooms_btn_edit: 'កែប្រែ',
    rooms_bill_paid: 'បានបង់រួច',
    rooms_bill_unpaid: 'មិនទាន់បង់',
    rooms_type_fan: 'បន្ទប់កង្ហារ',
    rooms_type_ac: 'បន្ទប់ម៉ាស៊ីនត្រជាក់',
    rooms_type_mezzanine: 'បន្ទប់មានឡៅតឿ',
    rooms_type_studio: 'បន្ទប់ស្ទូឌីយោ',
    rooms_floor_all: 'គ្រប់ជាន់ទាំងអស់',
    rooms_floor_ground: 'ជាន់ផ្ទាល់ដី',
    rooms_floor_1: 'ជាន់ទី ១',
    rooms_floor_2: 'ជាន់ទី ២',

    // Tenants / Residents Management
    tenants_title: 'ការគ្រប់គ្រងអ្នកជួល',
    tenants_subtitle: 'បញ្ជីឈ្មោះអ្នកជួល លេខទូរស័ព្ទ អត្តសញ្ញាណប័ណ្ណ និងកិច្ចសន្យា',
    tenants_btn_register: '+ ចុះឈ្មោះអ្នកជួលថ្មី',
    tenants_col_name: 'ឈ្មោះអ្នកជួល',
    tenants_col_room: 'បន្ទប់',
    tenants_col_phone: 'លេខទូរស័ព្ទ',
    tenants_col_national_id: 'អត្តសញ្ញាណប័ណ្ណ',
    tenants_col_lease_end: 'ផុតកំណត់កិច្ចសន្យា',
    tenants_col_deposit: 'ប្រាក់កក់ ($)',
    tenants_col_payment_status: 'ស្ថានភាពទូទាត់',
    tenants_btn_move_out: 'ចាកចេញ',
    tenants_btn_edit: 'កែសម្រួល',
    tenants_confirm_move_out: 'តើអ្នកប្រាកដថាចង់រៀបចំឱ្យអ្នកជួលរូបនេះចាកចេញពីបន្ទប់មែនទេ?',
    tenants_kpi_total: 'អ្នកជួលសរុប',
    tenants_kpi_active: 'កំពុងស្នាក់នៅ',
    tenants_kpi_paid: 'បង់ប្រាក់រួច',
    tenants_kpi_pending: 'មិនទាន់បង់',

    // Payments & Invoices
    payments_title: 'ការទូទាត់ និង វិក្កយបត្រ',
    payments_subtitle: 'តាមដានការបង់ប្រាក់ប្រចាំខែ ផ្ទៀងផ្ទាត់ការផ្ទេរតាម ABA KHQR និងចេញបង្កាន់ដៃ',
    payments_btn_generate_monthly: 'ចេញវិក្កយបត្រប្រចាំខែ',
    payments_col_invoice_id: 'លេខវិក្កយបត្រ',
    payments_col_room_tenant: 'បន្ទប់ & អ្នកជួល',
    payments_col_period: 'ខែទូទាត់',
    payments_col_amount: 'ចំនួនទឹកប្រាក់',
    payments_col_method: 'វិធីសាស្ត្របង់',
    payments_btn_mark_paid: 'កត់ថាបានបង់',
    payments_btn_mark_unpaid: 'មិនទាន់បង់',
    payments_btn_view_khqr: 'វិក្កយបត្រ / KHQR',
    payments_btn_copy_telegram: 'ចម្លងសារផ្ញើតាម Telegram',
    payments_copied_telegram: 'បានចម្លងរួចរាល់!',
    payments_modal_khqr_title: 'វិក្កយបត្រ និង QR Code ទទួលប្រាក់',
    payments_modal_khqr_desc: 'ស្កេនដើម្បីបង់ប្រាក់តាមរយៈ ABA ឬធនាគារ Bakong នានាក្នុងប្រទេសកម្ពុជា',

    // Settings
    settings_title: 'ការកំណត់ប្រព័ន្ធ',
    settings_subtitle: 'ព័ត៌មានផ្ទះជួល អត្រាតម្លៃភ្លើង-ទឹក និងគណនី ABA KHQR',
    settings_tab_property: 'ព័ត៌មានផ្ទះជួល',
    settings_tab_tariffs: 'ថ្លៃភ្លើង-ទឹក & អត្រាប្តូរប្រាក់',
    settings_tab_banking: 'គណនី ABA ទទួលប្រាក់',
    settings_field_prop_name: 'ឈ្មោះផ្ទះ/អគារជួល',
    settings_field_address: 'អាសយដ្ឋានទីតាំង',
    settings_field_phone: 'លេខទូរស័ព្ទទំនាក់ទំនង',
    settings_field_elec_rate: 'ថ្លៃភ្លើង (៛ / kWh)',
    settings_field_water_rate: 'ថ្លៃទឹក (៛ / m³)',
    settings_field_garbage_fee: 'ថ្លៃសំរាម (៛ / ខែ)',
    settings_field_exchange_rate: 'អត្រាប្តូរប្រាក់ (៛ / $1)',
    settings_field_aba_name: 'ឈ្មោះម្ចាស់គណនី ABA',
    settings_field_aba_number: 'លេខគណនី ABA',
    settings_field_province: 'រាជធានី / ខេត្ត',
    settings_field_khan: 'ខណ្ឌ / ស្រុក',
    settings_field_sangkat: 'សង្កាត់ / ឃុំ',
    settings_field_street: 'ផ្លូវ និងលេខផ្ទះ',
    settings_field_owner_name: 'ឈ្មោះម្ចាស់ផ្ទះ / អ្នកគ្រប់គ្រង',
    settings_preview_title: 'កាតគំរូវិក្កយបត្រផ្ទាល់',
    settings_preview_desc: 'របៀបដែលព័ត៌មាន និងកូដ KHQR នឹងបង្ហាញជូនអ្នកជួល',
    settings_btn_save: 'រក្សាទុកការកំណត់',
    settings_saved_success: 'បានរក្សាទុកការកំណត់ដោយជោគជ័យ!',
  },
  en: {
    // Brand & Common
    brand: 'Dormify',
    brand_tagline: 'Rental Property Management',
    search_placeholder: 'Search rooms, tenants...',
    save: 'Save',
    saving: 'Saving...',
    saved: 'Saved!',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    refresh: 'Refresh',
    actions: 'Actions',
    status: 'Status',
    paid: 'Paid',
    unpaid: 'Unpaid',
    pending: 'Pending',
    vacant: 'Vacant',
    occupied: 'Occupied',
    maintenance: 'Maintenance',
    sign_out: 'Sign Out',
    landlord: 'Landlord',
    month: 'Month',
    usd: 'USD ($)',
    khr: 'KHR (៛)',
    exchange_rate: 'Exchange Rate',
    close: 'Close',
    confirm: 'Confirm',
    filter: 'Filter',
    all: 'All',
    view_all: 'View All',
    unit: 'Unit',
    room: 'Room',
    tenant: 'Tenant',

    // Shared UI states
    no_results: 'No results found',
    no_residents_match: 'No residents match your current search or filters.',
    reset_filters: 'Reset Filters',
    loading: 'Loading...',
    fixed: 'Fixed',
    verified: 'Verified',
    copy_account_number: 'Copy Account Number',

    // Sidebar
    nav_overview_group: 'Overview',
    nav_dashboard: 'Dashboard',
    nav_management_group: 'Management',
    nav_utilities: 'Utilities & Meters',
    nav_rooms: 'Rooms',
    nav_tenants: 'Tenants',
    nav_maintenance: 'Maintenance',
    nav_finances_group: 'Finances',
    nav_payments: 'Payments & KHQR',
    nav_expenses: 'Expenses',
    nav_reports: 'Reports',
    nav_system_group: 'System',
    nav_settings: 'Settings',

    // Expenses & Maintenance
    expenses_title: 'Expense Management',
    expenses_subtitle: 'Track property expenses, master bills, repairs, and net cash flow',
    expenses_btn_add: 'Add Expense',
    expenses_kpi_total: 'Total Expenses This Month',
    expenses_kpi_net_flow: 'Net Cash Flow',
    expenses_kpi_master_bills: 'Master Utility Bills',
    expenses_kpi_repairs: 'Maintenance & Repairs',
    maintenance_title: 'Maintenance Management',
    maintenance_subtitle: 'Track room repair tickets, priorities, and actual repair costs',
    maintenance_btn_add: 'New Maintenance Request',

    // Dashboard Overview
    dash_title: 'Rental Property Overview',
    dash_subtitle: 'Monitor occupancy rate, monthly billing, and rental unit status',
    dash_property_badge: 'Rental Property',
    dash_btn_add_tenant: '+ Register Tenant',
    dash_btn_record_meters: 'Record Meters',
    dash_kpi_total_rooms: 'Total Units',
    dash_kpi_total_rooms_sub: '{occupied} occupied · {vacant} vacant',
    dash_kpi_occupancy: 'Occupancy Rate',
    dash_kpi_occupancy_sub: '{occupied} / {total} units occupied',
    dash_kpi_monthly_billed: 'Total Expected Revenue',
    dash_kpi_monthly_billed_sub: 'at rate {rate} ៛/$1',
    dash_kpi_unpaid: 'Awaiting Payment',
    dash_kpi_unpaid_sub: 'Uncollected balance this month',
    dash_quick_meters_title: 'Electricity & Water',
    dash_quick_meters_desc: 'Record meter numbers & calculate bills',
    dash_quick_rooms_title: 'Manage Rooms',
    dash_quick_rooms_desc: 'View room availability, price & facilities',
    dash_quick_tenants_title: 'Tenant Registry & Leases',
    dash_quick_tenants_desc: 'Tenant info, phone numbers & agreements',
    dash_quick_payments_title: 'Invoices & ABA KHQR',
    dash_quick_payments_desc: 'Track payments and transfer slips',
    dash_units_table_title: 'Current Units & Occupants',
    dash_revenue_summary_title: 'Monthly Revenue Summary',
    dash_rev_room_rent: 'Room Rent',
    dash_rev_electricity: 'Electricity',
    dash_rev_water: 'Water',
    dash_rev_garbage: 'Garbage',
    dash_rev_total: 'Total Revenue',
    dash_aba_card_title: 'ABA KHQR Receiving Account',
    dash_aba_account_name: 'Account Name:',
    dash_aba_account_number: 'ABA Account Number:',
    dash_aba_exchange_rate: 'Exchange Rate:',
    dash_kpi_net_cash_flow: 'Net Cash Flow',
    dash_kpi_net_cash_flow_sub: 'Collected revenue minus operating expenses',
    dash_kpi_operating_expenses: 'Monthly Expenses',
    dash_kpi_pending_repairs: 'Pending Repairs',
    dash_kpi_pending_repairs_sub: 'Open maintenance requests',
    dash_kpi_collected_revenue: 'Collected Revenue',
    dash_kpi_collected_revenue_sub: 'From settled invoices',
    dash_recent_transactions_title: 'Recent Transactions',

    // Meters & Utilities
    meters_title: 'Utility Meter Readings',
    meters_subtitle: 'Record monthly electric & water readings, calculate bills, and send ABA KHQR invoices',
    meters_guide_title: 'Quick 3 Steps:',
    meters_guide_step1: '1. Enter new meter readings',
    meters_guide_step2: '2. Click "Save Readings"',
    meters_guide_step3: '3. Click "Invoice" to send ABA KHQR',
    meters_btn_rates: 'Rates & ABA Account',
    meters_btn_save: 'Save Readings',
    meters_btn_mark_paid: 'Mark Paid',
    meters_btn_mark_unpaid: 'Mark Unpaid',
    meters_view_table: 'Table View',
    meters_view_cards: 'Card View',
    meters_col_room_tenant: 'Room & Tenant',
    meters_col_rent: 'Room Rent',
    meters_col_electricity: 'Electricity (kWh)',
    meters_col_water: 'Water (m³)',
    meters_col_total_due: 'Total Due',
    meters_col_status: 'Status',
    meters_btn_invoice: 'Invoice & ABA',
    meters_total_billed: 'Total Expected Revenue',
    meters_unpaid_rooms: 'Awaiting Payment',
    meters_collected: 'Collected',
    meters_total_electricity: 'Electricity Usage',
    meters_total_water: 'Water Usage',
    meters_rate_modal_title: 'Configure Tariffs & ABA Account',
    meters_rate_khr_per_kwh: 'Electricity Tariff (៛ / kWh)',
    meters_rate_khr_per_m3: 'Water Tariff (៛ / m³)',
    meters_rate_garbage_fee: 'Garbage Fee (៛ / month)',

    // Rooms Management
    rooms_title: 'Rooms Management',
    rooms_subtitle: 'Manage room inventory, monthly rates, availability, and active tenants',
    rooms_btn_add: '+ Add New Room',
    rooms_view_grid: 'Grid View',
    rooms_view_list: 'List View',
    rooms_filter_all: 'All Rooms',
    rooms_filter_vacant: 'Vacant',
    rooms_filter_occupied: 'Occupied',
    rooms_col_number: 'Room No.',
    rooms_col_floor: 'Floor',
    rooms_col_type: 'Room Type',
    rooms_col_rent: 'Rent / Month',
    rooms_col_tenant: 'Current Tenant',
    rooms_col_status: 'Status',
    rooms_btn_manage_meters: 'Utilities & Meters',
    rooms_ready_to_rent: 'Vacant (Ready to rent)',
    rooms_no_tenant: 'No active tenant',
    rooms_kpi_total: 'Total Units',
    rooms_kpi_occupancy: 'Occupancy Rate',
    rooms_kpi_vacant: 'Vacant Units',
    rooms_kpi_occupied: 'Occupied Units',
    rooms_kpi_revenue: 'Monthly Room Revenue',
    rooms_kpi_paid: 'Collected This Month',
    rooms_kpi_meters: 'Meters Recorded',
    rooms_btn_invoice: 'Invoice & KHQR',
    rooms_btn_checkin: 'Check-in Tenant',
    rooms_btn_edit: 'Edit Room',
    rooms_bill_paid: 'Paid',
    rooms_bill_unpaid: 'Unpaid',
    rooms_type_fan: 'Fan Room',
    rooms_type_ac: 'Air-Con Room',
    rooms_type_mezzanine: 'Mezzanine Room',
    rooms_type_studio: 'Studio',
    rooms_floor_all: 'All Floors',
    rooms_floor_ground: 'Ground Floor',
    rooms_floor_1: '1st Floor',
    rooms_floor_2: '2nd Floor',

    // Tenants / Residents Management
    tenants_title: 'Tenants Directory',
    tenants_subtitle: 'Manage active tenants, contact numbers, national IDs, and lease agreements',
    tenants_btn_register: '+ Register New Tenant',
    tenants_col_name: 'Tenant Name',
    tenants_col_room: 'Room',
    tenants_col_phone: 'Phone Number',
    tenants_col_national_id: 'National ID / Passport',
    tenants_col_lease_end: 'Lease End Date',
    tenants_col_deposit: 'Deposit ($)',
    tenants_col_payment_status: 'Payment Status',
    tenants_btn_move_out: 'Move Out',
    tenants_btn_edit: 'Edit',
    tenants_confirm_move_out: 'Are you sure you want to mark this tenant as moved out?',
    tenants_kpi_total: 'Total Tenants',
    tenants_kpi_active: 'Active Residents',
    tenants_kpi_paid: 'Paid Rent',
    tenants_kpi_pending: 'Unpaid / Pending',

    // Payments & Invoices
    payments_title: 'Payments & Invoices',
    payments_subtitle: 'Track rent collection, verify ABA KHQR transfers, and issue payment receipts',
    payments_btn_generate_monthly: 'Generate Monthly Invoices',
    payments_col_invoice_id: 'Invoice #',
    payments_col_room_tenant: 'Room & Tenant',
    payments_col_period: 'Billing Month',
    payments_col_amount: 'Amount Due',
    payments_col_method: 'Payment Method',
    payments_btn_mark_paid: 'Mark as Paid',
    payments_btn_mark_unpaid: 'Mark as Unpaid',
    payments_btn_view_khqr: 'Invoice / KHQR',
    payments_btn_copy_telegram: 'Copy for Telegram',
    payments_copied_telegram: 'Copied to clipboard!',
    payments_modal_khqr_title: 'Invoice & ABA KHQR Code',
    payments_modal_khqr_desc: 'Scan with ABA Mobile or any Bakong-enabled banking app in Cambodia',

    // Settings
    settings_title: 'System Settings',
    settings_subtitle: 'Property profile, utility tariffs, exchange rate, and ABA KHQR bank credentials',
    settings_tab_property: 'Property Details',
    settings_tab_tariffs: 'Tariffs & Exchange Rate',
    settings_tab_banking: 'ABA KHQR Receiving Account',
    settings_field_prop_name: 'Property / Building Name',
    settings_field_address: 'Property Address',
    settings_field_phone: 'Contact Phone Number',
    settings_field_elec_rate: 'Electricity Tariff (៛ / kWh)',
    settings_field_water_rate: 'Water Tariff (៛ / m³)',
    settings_field_garbage_fee: 'Garbage Fee (៛ / month)',
    settings_field_exchange_rate: 'Exchange Rate (៛ / $1 USD)',
    settings_field_aba_name: 'ABA Account Name',
    settings_field_aba_number: 'ABA Account Number',
    settings_field_province: 'Province / Capital',
    settings_field_khan: 'Khan / District',
    settings_field_sangkat: 'Sangkat / Commune',
    settings_field_street: 'Street & House Number',
    settings_field_owner_name: 'Owner / Manager Name',
    settings_preview_title: 'Live Invoice Preview',
    settings_preview_desc: 'How your property branding & ABA KHQR appear to tenants',
    settings_btn_save: 'Save Changes',
    settings_saved_success: 'Settings updated successfully!',
  }
};
