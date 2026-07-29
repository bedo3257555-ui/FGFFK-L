/* ==========================================================================
   BELGHAMDI TRACKER — application logic
   Vanilla ES6+, LocalStorage-backed, zero build step.
   ========================================================================== */
'use strict';

/* ---------------------------------------------------------------------- *
 *  STATE
 * ---------------------------------------------------------------------- */
const STORAGE_KEY = 'belghamdi:v1';

const DEFAULT_STATE = {
  settings: {
    theme: 'dark',
    accent: 'coral',
    fontScale: 1,
    lang: 'en',
    notifications: { workout: false, water: false, rest: true, pr: true, complete: true },
  },
  currentDayIndex: 0,
  history: [],          // finished sessions
  measurements: [],      // body measurements
  prs: {},               // exerciseName -> {weight, reps, est1rm, date}
  muscleLastTrained: {}, // muscleKey -> ISO timestamp
  activeSession: null,   // in-progress session (persists across refresh)
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return deepMerge(structuredClone(DEFAULT_STATE), parsed);
  } catch (e) {
    console.error('Failed to load state, starting fresh.', e);
    return structuredClone(DEFAULT_STATE);
  }
}
function deepMerge(base, extra) {
  for (const k in extra) {
    if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && base[k] && typeof base[k] === 'object') {
      deepMerge(base[k], extra[k]);
    } else {
      base[k] = extra[k];
    }
  }
  return base;
}

let STATE = loadState();
let saveTimeout = null;
function saveState() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE)); }
    catch (e) { toast(t('storage_save_fail_toast'), 'warn', 'triangle-exclamation'); }
  }, 120);
}

/* ---------------------------------------------------------------------- *
 *  I18N — interface translation (EN / AR)
 *  Note: exercise names, alt names and coaching notes come straight out of
 *  the source spreadsheet in English and are intentionally left as-is —
 *  only interface chrome and program-supplied labelAr fields are switched.
 * ---------------------------------------------------------------------- */
const I18N = {
  en: {
    brand_subtitle: 'Anterior × Posterior', nav_train: 'Train', nav_track: 'Track', nav_app: 'App',
    nav_dashboard: 'Dashboard', nav_workout: 'Workout', nav_statistics: 'Statistics', nav_history: 'History',
    nav_progress: 'Progress', nav_measurements: 'Measurements', nav_settings: 'Settings', streak_label: 'day streak',
    search_placeholder: 'Search exercises…', lang_toggle_title: 'Toggle language', theme_toggle_title: 'Toggle theme',
    notif_title: 'Notifications', search_eyebrow: 'Search', search_results_default: 'Results',
    search_results_for: 'Results for "{q}"', no_matches_title: 'No matches', no_matches_desc: 'Try a different exercise name.',
    go_to_day: 'Go to {day}',
    eyebrow_today_session: "Today's session", eyebrow_today_plan: "Today's plan",
    hero_start_btn: 'Start workout', hero_view_rest: 'View rest day',
    stat_workouts_logged: 'Workouts logged', stat_week_volume: "This week's volume",
    stat_current_streak: 'Current streak', stat_personal_records: 'Personal records',
    stat_first_one: "Let's get the first one in", stat_last: 'Last: {date}',
    week_sessions: '{n} sessions this week', stat_streak_longest: 'Longest: {n}',
    stat_pr_none: 'No PRs yet', stat_pr_latest: 'Latest: {date}',
    heatmap_title: 'Muscle heat map', heatmap_anterior: 'Anterior', heatmap_posterior: 'Posterior',
    heatmap_desc: 'Fatigue since last trained — brighter means more recently worked.',
    legend_fresh: 'Fresh', legend_recovering: 'Recovering', legend_trained_today: 'Trained today',
    recovery_title: 'Recovery status', recovery_all_fresh: 'All fresh', recovery_count: '{n} recovering',
    recovery_untrained: 'Untrained', recovery_now: 'now', recovery_rdy: 'rdy',
    today_exercises_title: "Today's exercises", today_count_pill: '{n} exercises', rest_day_pill: 'Rest day',
    rest_day_note_default: 'Recovery day — no lifting scheduled.',
    rest_day_note_empty: 'No exercises scheduled — let your muscles recover.',
    set_reps_rest: '{sets} sets × {reps} reps · rest {rest}',
    workout_eyebrow: 'Session', workout_desc: 'Follow the sets below, log every rep, keep an eye on rest.',
    warmup_btn: 'Warm-up protocol', rest_timer_label: 'rest timer', start_rest_btn: 'Start rest',
    pause_btn: 'Pause', session_time_label: 'session time',
    rest_day_title: 'Rest day', rest_day_panel_desc: 'Recovery is part of the program — no lifting today.',
    finish_desc: 'Finish to save this session to your history.', finish_btn: 'Finish workout',
    finish_summary: '{done} / {total} exercises logged',
    watch_video: 'Watch form video', warmup_sets_label: 'Warm-up sets', working_sets_label: 'Working sets',
    reps_label: 'Reps', rest_label: 'Rest', add_set_btn: 'Add set',
    day_chip_rest: 'Rest', day_chip_exercises: '{n} exercises', day_chip_today: ' · today',
    weight_reps_warn: 'Log weight and reps first.', finish_log_warn: 'Log at least one set before finishing.',
    workout_saved_toast: 'Workout saved to history.', rest_complete_toast: 'Rest complete — next set.',
    rest_finished_title: 'Rest finished', rest_finished_body: 'Time for your next set.',
    workout_completed_title: 'Workout completed', workout_completed_body: '{day} saved — {vol}kg total volume.',
    new_pr_title: 'New personal record!', new_pr_toast_title: 'New PR 🎉', nice_btn: 'Nice', close_btn: 'Close',
    track_eyebrow: 'Track', stats_title: 'Statistics', stats_desc: 'Volume, distribution and where your effort has gone.',
    stat_total_volume: 'Total volume lifted', stat_total_sets: 'Total sets logged', stat_avg_duration: 'Avg. session length',
    chart_weekly_volume: 'Weekly volume', chart_muscle_split: 'Volume by muscle group', chart_sets_per_type: 'Sets per session type',
    chart_volume_label: 'Volume (kg)', chart_sets_label: 'Sets', chart_no_data: 'No data yet',
    history_title: 'History', history_desc: 'Every logged session, most recent first.',
    history_empty_title: 'No sessions yet', history_empty_desc: "Finish a workout and it'll show up here.",
    set_word: 'Set', session_deleted_toast: 'Session deleted.',
    progress_title: 'Progress', progress_desc: 'Pick an exercise to see how your working weight has moved.',
    progress_select: 'Select an exercise', progress_no_pr: 'No PR yet', progress_pr_label: 'PR: {w}kg × {r}',
    progress_dataset_label: 'Working weight (kg)',
    prs_title: 'Personal records', th_exercise: 'Exercise', th_best_weight: 'Best weight', th_reps: 'Reps',
    th_est_1rm: 'Est. 1RM', th_date: 'Date', no_prs_logged: 'No personal records logged yet.',
    measurements_title: 'Measurements', measurements_desc: 'Log body weight and tape measurements over time.',
    label_date: 'Date', label_weight_kg: 'Weight (kg)', label_waist_cm: 'Waist (cm)', label_chest_cm: 'Chest (cm)',
    label_arm_cm: 'Arm (cm)', label_thigh_cm: 'Thigh (cm)', log_measurement_btn: 'Log measurement',
    chart_body_weight: 'Body weight', log_title: 'Log',
    th_weight: 'Weight', th_waist: 'Waist', th_chest: 'Chest', th_arm: 'Arm', th_thigh: 'Thigh',
    no_measurements_logged: 'No measurements logged yet.', enter_measurement_warn: 'Enter at least one measurement.',
    measurement_logged_toast: 'Measurement logged.',
    settings_title: 'Settings', settings_desc: 'Make it yours.', appearance_title: 'Appearance',
    theme_label: 'Theme', theme_desc: 'Dark or light interface', theme_dark: 'Dark', theme_light: 'Light',
    accent_label: 'Accent color', accent_desc: 'Used across charts, buttons and highlights',
    fontsize_label: 'Font size', fontsize_desc: 'Scale text across the app',
    font_small: 'Small', font_default: 'Default', font_large: 'Large',
    language_label: 'Language', language_desc: 'Interface labels — coaching notes stay bilingual',
    notifications_title: 'Notifications',
    notif_workout_label: 'Workout reminder', notif_workout_desc: 'A nudge on your scheduled training days',
    notif_water_label: 'Water reminder', notif_water_desc: 'Periodic reminders during a session',
    notif_rest_label: 'Rest finished', notif_rest_desc: 'Alert when your rest timer ends',
    notif_pr_label: 'New PR', notif_pr_desc: 'Celebrate a new personal record',
    notif_complete_label: 'Workout completed', notif_complete_desc: 'Confirmation when a session is saved',
    data_title: 'Data', export_label: 'Export data', export_desc: "Download everything you've logged",
    import_label: 'Import backup', import_desc: 'Restore from a previously exported JSON file',
    choose_file_btn: 'Choose file', reset_label: 'Reset all data',
    reset_desc: 'Clears workouts, measurements and settings on this device', reset_btn: 'Reset',
    storage_note: 'Everything is stored locally in this browser via LocalStorage — nothing is uploaded, nothing is lost on refresh.',
    reset_confirm: 'This clears every workout, measurement and setting on this device. Continue?',
    data_cleared_toast: 'All data cleared.', backup_restored_toast: 'Backup restored.',
    backup_error_toast: 'That file could not be read as a backup.',
    storage_save_fail_toast: 'Could not save — storage may be full.',
    exported_toast: 'Exported as {type}.', xlsx_fail_toast: 'Excel export library failed to load.',
    pdf_fail_toast: 'PDF export library failed to load.', notif_manage_toast: 'Manage notification preferences below.',
  },
  ar: {
    brand_subtitle: 'أمامي × خلفي', nav_train: 'تدريب', nav_track: 'تتبع', nav_app: 'التطبيق',
    nav_dashboard: 'الرئيسية', nav_workout: 'التمرين', nav_statistics: 'الإحصائيات', nav_history: 'السجل',
    nav_progress: 'التقدم', nav_measurements: 'القياسات', nav_settings: 'الإعدادات', streak_label: 'يوم متتالي',
    search_placeholder: 'ابحث عن تمرين…', lang_toggle_title: 'تغيير اللغة', theme_toggle_title: 'تغيير المظهر',
    notif_title: 'الإشعارات', search_eyebrow: 'بحث', search_results_default: 'النتائج',
    search_results_for: 'نتائج البحث عن "{q}"', no_matches_title: 'لا توجد نتائج', no_matches_desc: 'جرّب اسم تمرين مختلف.',
    go_to_day: 'اذهب إلى {day}',
    eyebrow_today_session: 'تمرين اليوم', eyebrow_today_plan: 'خطة اليوم',
    hero_start_btn: 'ابدأ التمرين', hero_view_rest: 'عرض يوم الراحة',
    stat_workouts_logged: 'التمارين المسجلة', stat_week_volume: 'حجم هذا الأسبوع',
    stat_current_streak: 'التتابع الحالي', stat_personal_records: 'الأرقام القياسية',
    stat_first_one: 'يلا نبدأ أول تمرين', stat_last: 'آخر تمرين: {date}',
    week_sessions: '{n} جلسة هذا الأسبوع', stat_streak_longest: 'الأطول: {n}',
    stat_pr_none: 'لا يوجد أرقام قياسية بعد', stat_pr_latest: 'آخر رقم: {date}',
    heatmap_title: 'خريطة العضلات الحرارية', heatmap_anterior: 'أمامي', heatmap_posterior: 'خلفي',
    heatmap_desc: 'الإجهاد منذ آخر تدريب — كلما كان أفتح كان تدريبه أحدث.',
    legend_fresh: 'مستريح', legend_recovering: 'يتعافى', legend_trained_today: 'تم تدريبه اليوم',
    recovery_title: 'حالة التعافي', recovery_all_fresh: 'كله مستريح', recovery_count: '{n} في تعافي',
    recovery_untrained: 'لم يُدرّب', recovery_now: 'الآن', recovery_rdy: 'جاهز',
    today_exercises_title: 'تمارين اليوم', today_count_pill: '{n} تمرين', rest_day_pill: 'يوم راحة',
    rest_day_note_default: 'يوم راحة — لا يوجد تدريب مجدول.',
    rest_day_note_empty: 'لا توجد تمارين مجدولة — خلي عضلاتك تستريح.',
    set_reps_rest: '{sets} مجموعة × {reps} عدة · راحة {rest}',
    workout_eyebrow: 'الجلسة', workout_desc: 'اتبع المجموعات بالأسفل، سجل كل عدة، وانتبه لوقت الراحة.',
    warmup_btn: 'بروتوكول الإحماء', rest_timer_label: 'مؤقت الراحة', start_rest_btn: 'ابدأ الراحة',
    pause_btn: 'إيقاف مؤقت', session_time_label: 'وقت الجلسة',
    rest_day_title: 'يوم راحة', rest_day_panel_desc: 'الراحة جزء من البرنامج — لا تدريب اليوم.',
    finish_desc: 'أنهِ التمرين لحفظ الجلسة في سجلك.', finish_btn: 'إنهاء التمرين',
    finish_summary: '{done} / {total} تمرين مسجل',
    watch_video: 'شاهد فيديو الأداء', warmup_sets_label: 'مجموعات الإحماء', working_sets_label: 'المجموعات الأساسية',
    reps_label: 'العدات', rest_label: 'الراحة', add_set_btn: 'أضف مجموعة',
    day_chip_rest: 'راحة', day_chip_exercises: '{n} تمرين', day_chip_today: ' · اليوم',
    weight_reps_warn: 'سجل الوزن والعدات أولاً.', finish_log_warn: 'سجل مجموعة واحدة على الأقل قبل الإنهاء.',
    workout_saved_toast: 'تم حفظ التمرين في السجل.', rest_complete_toast: 'انتهت الراحة — المجموعة التالية.',
    rest_finished_title: 'انتهت الراحة', rest_finished_body: 'حان وقت المجموعة التالية.',
    workout_completed_title: 'تم إنهاء التمرين', workout_completed_body: 'تم حفظ {day} — إجمالي الحجم {vol}كجم.',
    new_pr_title: 'رقم قياسي جديد!', new_pr_toast_title: 'رقم قياسي جديد 🎉', nice_btn: 'تمام', close_btn: 'إغلاق',
    track_eyebrow: 'تتبع', stats_title: 'الإحصائيات', stats_desc: 'الحجم والتوزيع وأين بذلت مجهودك.',
    stat_total_volume: 'إجمالي الحجم المرفوع', stat_total_sets: 'إجمالي المجموعات المسجلة', stat_avg_duration: 'متوسط مدة الجلسة',
    chart_weekly_volume: 'الحجم الأسبوعي', chart_muscle_split: 'الحجم حسب مجموعة العضلات', chart_sets_per_type: 'المجموعات حسب نوع الجلسة',
    chart_volume_label: 'الحجم (كجم)', chart_sets_label: 'مجموعات', chart_no_data: 'لا توجد بيانات بعد',
    history_title: 'السجل', history_desc: 'كل جلسة مسجلة، الأحدث أولاً.',
    history_empty_title: 'لا توجد جلسات بعد', history_empty_desc: 'أنهِ تمريناً وسيظهر هنا.',
    set_word: 'مجموعة', session_deleted_toast: 'تم حذف الجلسة.',
    progress_title: 'التقدم', progress_desc: 'اختر تمريناً لترى كيف تغير وزنك التدريبي.',
    progress_select: 'اختر تمريناً', progress_no_pr: 'لا يوجد رقم قياسي بعد', progress_pr_label: 'الرقم القياسي: {w}كجم × {r}',
    progress_dataset_label: 'الوزن التدريبي (كجم)',
    prs_title: 'الأرقام القياسية', th_exercise: 'التمرين', th_best_weight: 'أفضل وزن', th_reps: 'العدات',
    th_est_1rm: 'الرقم القياسي المقدر', th_date: 'التاريخ', no_prs_logged: 'لا توجد أرقام قياسية مسجلة بعد.',
    measurements_title: 'القياسات', measurements_desc: 'سجل وزن جسمك وقياساتك بمرور الوقت.',
    label_date: 'التاريخ', label_weight_kg: 'الوزن (كجم)', label_waist_cm: 'الخصر (سم)', label_chest_cm: 'الصدر (سم)',
    label_arm_cm: 'الذراع (سم)', label_thigh_cm: 'الفخذ (سم)', log_measurement_btn: 'سجل القياس',
    chart_body_weight: 'وزن الجسم', log_title: 'السجل',
    th_weight: 'الوزن', th_waist: 'الخصر', th_chest: 'الصدر', th_arm: 'الذراع', th_thigh: 'الفخذ',
    no_measurements_logged: 'لا توجد قياسات مسجلة بعد.', enter_measurement_warn: 'أدخل قياساً واحداً على الأقل.',
    measurement_logged_toast: 'تم تسجيل القياس.',
    settings_title: 'الإعدادات', settings_desc: 'خصصها كما تحب.', appearance_title: 'المظهر',
    theme_label: 'المظهر', theme_desc: 'واجهة داكنة أو فاتحة', theme_dark: 'داكن', theme_light: 'فاتح',
    accent_label: 'اللون المميز', accent_desc: 'يُستخدم في الرسوم البيانية والأزرار والتمييز',
    fontsize_label: 'حجم الخط', fontsize_desc: 'تكبير أو تصغير النص في التطبيق',
    font_small: 'صغير', font_default: 'افتراضي', font_large: 'كبير',
    language_label: 'اللغة', language_desc: 'تسميات الواجهة — الملاحظات التدريبية تبقى ثنائية اللغة',
    notifications_title: 'الإشعارات',
    notif_workout_label: 'تذكير بالتمرين', notif_workout_desc: 'تنبيه في أيام تدريبك المجدولة',
    notif_water_label: 'تذكير بشرب الماء', notif_water_desc: 'تذكيرات دورية أثناء الجلسة',
    notif_rest_label: 'انتهاء الراحة', notif_rest_desc: 'تنبيه عند انتهاء مؤقت الراحة',
    notif_pr_label: 'رقم قياسي جديد', notif_pr_desc: 'احتفل برقم قياسي جديد',
    notif_complete_label: 'اكتمال التمرين', notif_complete_desc: 'تأكيد عند حفظ الجلسة',
    data_title: 'البيانات', export_label: 'تصدير البيانات', export_desc: 'نزّل كل ما سجلته',
    import_label: 'استيراد نسخة احتياطية', import_desc: 'استعادة من ملف JSON تم تصديره سابقاً',
    choose_file_btn: 'اختر ملفاً', reset_label: 'إعادة تعيين كل البيانات',
    reset_desc: 'يمسح التمارين والقياسات والإعدادات من هذا الجهاز', reset_btn: 'إعادة تعيين',
    storage_note: 'كل شيء يُخزَّن محلياً في هذا المتصفح عبر LocalStorage — لا شيء يُرفع، ولا شيء يُفقد عند التحديث.',
    reset_confirm: 'سيؤدي هذا لمسح كل تمرين وقياس وإعداد في هذا الجهاز. هل تريد المتابعة؟',
    data_cleared_toast: 'تم مسح كل البيانات.', backup_restored_toast: 'تمت استعادة النسخة الاحتياطية.',
    backup_error_toast: 'تعذّرت قراءة هذا الملف كنسخة احتياطية.',
    storage_save_fail_toast: 'تعذّر الحفظ — قد تكون الذاكرة ممتلئة.',
    exported_toast: 'تم التصدير كـ {type}.', xlsx_fail_toast: 'فشل تحميل مكتبة تصدير Excel.',
    pdf_fail_toast: 'فشل تحميل مكتبة تصدير PDF.', notif_manage_toast: 'إدارة تفضيلات الإشعارات بالأسفل.',
  },
};
function t(key, vars) {
  const lang = STATE.settings.lang === 'ar' ? 'ar' : 'en';
  let str = (I18N[lang] && I18N[lang][key] !== undefined) ? I18N[lang][key] : I18N.en[key] || key;
  if (vars) Object.keys(vars).forEach(k => { str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]); });
  return str;
}
function dayLabel(day) { return (STATE.settings.lang === 'ar' && day.labelAr) ? day.labelAr : day.label; }
function resolvedDayLabel(dayId, fallback) { const d = PROGRAM.days.find(d => d.id === dayId); return d ? dayLabel(d) : fallback; }
function muscleLabel(key) { const m = MUSCLES[key]; return (STATE.settings.lang === 'ar' && m.labelAr) ? m.labelAr : m.label; }
function applyI18nToDOM() {
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $$('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

/* ---------------------------------------------------------------------- *
 *  UTIL
 * ---------------------------------------------------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const fmtNum = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${pad2(m)}:${pad2(s)}`;
}
function fmtDate(iso) {
  const d = new Date(iso);
  return { day: d.getDate(), mon: d.toLocaleDateString('en-US', { month: 'short' }), full: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) };
}
function parseRestSeconds(rangeStr) {
  const m = String(rangeStr).match(/(\d+)(?:~(\d+))?/);
  if (!m) return 90;
  const hi = m[2] ? Number(m[2]) : Number(m[1]);
  return hi * 60;
}
function epley1RM(weight, reps) { return weight * (1 + reps / 30); }

function toast(msg, type = '', icon = 'circle-check') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fa-solid fa-${icon}"></i><span>${msg}</span>`;
  $('#toast-stack').appendChild(el);
  setTimeout(() => { el.style.animation = 'fadeIn .2s ease reverse'; setTimeout(() => el.remove(), 200); }, 3600);
}

function browserNotify(title, body) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') new Notification(title, { body });
}

/* ---------------------------------------------------------------------- *
 *  DERIVED DATA HELPERS
 * ---------------------------------------------------------------------- */
function allExercises() {
  const list = [];
  PROGRAM.days.forEach(day => {
    if (day.type !== 'workout') return;
    day.exercises.forEach((ex, i) => list.push({ ...ex, dayId: day.id, dayLabel: day.label, exIndex: i }));
  });
  return list;
}
function uniqueExerciseNames() {
  return [...new Set(allExercises().map(e => e.name))];
}
function currentDay() { return PROGRAM.days[STATE.currentDayIndex % PROGRAM.days.length]; }
function dayById(id) { return PROGRAM.days.find(d => d.id === id); }

function sessionVolume(session) {
  let v = 0;
  session.exercises.forEach(e => e.sets.forEach(s => { if (s.done) v += (Number(s.weight) || 0) * (Number(s.reps) || 0); }));
  return v;
}
function sessionSetCount(session) {
  let c = 0;
  session.exercises.forEach(e => e.sets.forEach(s => { if (s.done) c++; }));
  return c;
}
function muscleVolumeTotals() {
  const totals = {};
  Object.keys(MUSCLES).forEach(m => totals[m] = 0);
  STATE.history.forEach(session => {
    session.exercises.forEach(e => {
      const vol = e.sets.reduce((acc, s) => s.done ? acc + (Number(s.weight) || 0) * (Number(s.reps) || 0) : acc, 0);
      (e.muscles || []).forEach(m => { totals[m] = (totals[m] || 0) + vol / (e.muscles.length || 1); });
    });
  });
  return totals;
}

/* ---------------------------------------------------------------------- *
 *  ROUTER / NAV
 * ---------------------------------------------------------------------- */
const VIEWS = ['dashboard', 'workout', 'statistics', 'history', 'progress', 'measurements', 'settings'];
let lastView = 'dashboard';
function showView(name) {
  lastView = name;
  VIEWS.forEach(v => { $(`#view-${v}`).hidden = v !== name; });
  $('#search-results').hidden = true;
  $$('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.view === name));
  $('#sidebar').classList.remove('open');
  $('#sidebar-scrim').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'dashboard') renderDashboard();
  if (name === 'workout') renderWorkout();
  if (name === 'statistics') renderStatistics();
  if (name === 'history') renderHistory();
  if (name === 'progress') renderProgress();
  if (name === 'measurements') renderMeasurements();
  if (typeof gsap !== 'undefined') {
    gsap.fromTo(`#view-${name}`, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .38, ease: 'power2.out' });
  }
}
$$('.nav-link').forEach(link => link.addEventListener('click', () => showView(link.dataset.view)));
$('#menu-btn').addEventListener('click', () => {
  $('#sidebar').classList.add('open');
  $('#sidebar-scrim').style.display = 'block';
});
$('#sidebar-scrim').addEventListener('click', () => { $('#sidebar').classList.remove('open'); $('#sidebar-scrim').style.display = 'none'; });

/* ---------------------------------------------------------------------- *
 *  MUSCLE HEAT MAP + RECOVERY
 * ---------------------------------------------------------------------- */
let heatmapView = 'front';
$$('.heatmap-toggle button').forEach(btn => btn.addEventListener('click', () => {
  heatmapView = btn.dataset.hview;
  $$('.heatmap-toggle button').forEach(b => b.classList.toggle('active', b === btn));
  $('#hm-front').style.display = heatmapView === 'front' ? '' : 'none';
  $('#hm-back').style.display = heatmapView === 'back' ? '' : 'none';
  paintHeatmap();
}));

function hoursSince(iso) { if (!iso) return Infinity; return (Date.now() - new Date(iso).getTime()) / 36e5; }

function paintHeatmap() {
  $$('.muscle-path').forEach(path => {
    const m = path.dataset.muscle;
    const hrs = hoursSince(STATE.muscleLastTrained[m]);
    let fill = 'var(--surface-3)', opacity = 1;
    if (hrs < 6) { fill = 'var(--accent)'; opacity = 1; }
    else if (hrs < 48) { fill = 'var(--accent-2)'; opacity = Math.max(.28, 1 - hrs / 48); }
    path.setAttribute('fill', fill);
    path.style.opacity = opacity;
  });
}

function renderRecoveryList() {
  const list = $('#recovery-list');
  list.innerHTML = '';
  const rows = Object.entries(MUSCLES).map(([key, m]) => {
    const hrs = hoursSince(STATE.muscleLastTrained[key]);
    const pct = hrs === Infinity ? 100 : Math.min(100, (hrs / 48) * 100);
    const status = hrs === Infinity ? 'untrained' : hrs < 6 ? 'trained_today' : hrs < 48 ? 'recovering' : 'fresh';
    const color = hrs === Infinity ? 'var(--surface-3)' : hrs < 6 ? 'var(--accent)' : hrs < 48 ? 'var(--accent-2)' : 'var(--accent-2)';
    return { key, m, hrs, pct, status, color };
  }).sort((a, b) => a.hrs - b.hrs);

  let recoveringCount = 0;
  rows.forEach(r => {
    if (r.status === 'recovering' || r.status === 'trained_today') recoveringCount++;
    const row = document.createElement('div');
    row.className = 'heatmap-row';
    row.innerHTML = `<span class="name">${muscleLabel(r.key)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${r.pct}%; background:${r.color};"></div></div>
      <span class="val">${r.status === 'untrained' ? '—' : r.status === 'trained_today' ? t('recovery_now') : r.hrs < 48 ? Math.round(48 - r.hrs) + 'h' : t('recovery_rdy')}</span>`;
    list.appendChild(row);
  });
  $('#recovery-summary').textContent = recoveringCount ? t('recovery_count', { n: recoveringCount }) : t('recovery_all_fresh');
}

/* ---------------------------------------------------------------------- *
 *  DASHBOARD
 * ---------------------------------------------------------------------- */
function computeStreak() {
  const dates = [...new Set(STATE.history.map(s => s.date))].sort();
  if (!dates.length) return { current: 0, longest: 0 };
  let longest = 1, run = 1;
  for (let i = 1; i < dates.length; i++) {
    const diff = (new Date(dates[i]) - new Date(dates[i - 1])) / 86400000;
    run = diff <= 2 ? run + 1 : 1; // allow a rest day gap
    longest = Math.max(longest, run);
  }
  const lastDiff = (new Date() - new Date(dates[dates.length - 1])) / 86400000;
  const current = lastDiff <= 2.5 ? run : 0;
  return { current, longest };
}

function renderDashboard() {
  const day = currentDay();
  const isRest = day.type === 'rest';
  $('#hero-orb').textContent = isRest ? '💤' : dayLabel(day).split(' ').map(w => w[0]).join('');
  $('#hero-orb').classList.toggle('rest', isRest);
  $('#hero-eyebrow').textContent = isRest ? t('eyebrow_today_plan') : t('eyebrow_today_session');
  $('#hero-title').textContent = dayLabel(day);
  $('#hero-sub').textContent = isRest
    ? (day.note || t('rest_day_note_default'))
    : `${t('today_count_pill', { n: day.exercises.length })} · ${[...new Set(day.exercises.flatMap(e => e.muscles))].slice(0, 3).map(m => muscleLabel(m)).join(', ')}`;
  $('#hero-start-btn').innerHTML = isRest ? `<i class="fa-solid fa-bed"></i> ${t('hero_view_rest')}` : `<i class="fa-solid fa-play"></i> ${t('hero_start_btn')}`;

  $('#stat-total-workouts').textContent = STATE.history.length;
  $('#stat-total-workouts-delta').textContent = STATE.history.length ? t('stat_last', { date: fmtDate(STATE.history[STATE.history.length - 1].date).full }) : t('stat_first_one');

  const weekAgo = Date.now() - 7 * 86400000;
  const weekVol = STATE.history.filter(s => new Date(s.date).getTime() >= weekAgo).reduce((a, s) => a + sessionVolume(s), 0);
  $('#stat-week-volume').innerHTML = `${fmtNum(weekVol)} <span style="font-size:13px;color:var(--text-faint);">kg</span>`;
  $('#stat-week-volume-delta').textContent = t('week_sessions', { n: STATE.history.filter(s => new Date(s.date).getTime() >= weekAgo).length });

  const streak = computeStreak();
  $('#stat-streak').innerHTML = `${streak.current} <span style="font-size:13px;color:var(--text-faint);">days</span>`;
  $('#stat-streak-note').textContent = t('stat_streak_longest', { n: streak.longest });
  $('#streak-count').textContent = streak.current;

  const prCount = Object.keys(STATE.prs).length;
  $('#stat-pr-count').textContent = prCount;
  const prDates = Object.values(STATE.prs).map(p => p.date).sort();
  $('#stat-pr-recent').textContent = prDates.length ? t('stat_pr_latest', { date: fmtDate(prDates[prDates.length - 1]).full }) : t('stat_pr_none');

  renderRecoveryList();
  paintHeatmap();

  const list = $('#today-list');
  list.innerHTML = '';
  if (isRest) {
    list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bed"></i><h4>${t('rest_day_title')}</h4><p>${day.note || t('rest_day_note_empty')}</p></div>`;
    $('#today-count-pill').textContent = t('rest_day_pill');
  } else {
    $('#today-count-pill').textContent = t('today_count_pill', { n: day.exercises.length });
    day.exercises.forEach((ex, i) => {
      const el = document.createElement('div');
      el.className = 'today-item';
      el.innerHTML = `<span class="idx num">${pad2(i + 1)}</span>
        <div class="info"><b>${ex.name}</b><span>${t('set_reps_rest', { sets: ex.sets, reps: ex.reps, rest: ex.rest })}</span></div>
        <div class="muscle-tags">${ex.muscles.map(m => `<span class="pill">${muscleLabel(m)}</span>`).join('')}</div>`;
      list.appendChild(el);
    });
  }
}
$('#hero-start-btn').addEventListener('click', () => {
  const day = currentDay();
  if (day.type !== 'rest') startOrResumeSession(day.id);
  showView('workout');
});

/* ---------------------------------------------------------------------- *
 *  WORKOUT SESSION
 * ---------------------------------------------------------------------- */
let selectedDayId = null;

function startOrResumeSession(dayId) {
  selectedDayId = dayId;
  if (!STATE.activeSession || STATE.activeSession.dayId !== dayId) {
    const day = dayById(dayId);
    STATE.activeSession = {
      dayId,
      startedAt: Date.now(),
      exercises: day.exercises.map(ex => ({
        name: ex.name, muscles: ex.muscles,
        sets: Array.from({ length: ex.sets }, () => ({ weight: '', reps: '', done: false })),
      })),
    };
    saveState();
  }
}

function renderDaySelector() {
  const wrap = $('#day-selector');
  wrap.innerHTML = '';
  PROGRAM.days.forEach((day, i) => {
    const chip = document.createElement('div');
    chip.className = 'day-chip' + (day.type === 'rest' ? ' rest' : '') + (selectedDayId === day.id ? ' active' : '');
    chip.innerHTML = `<b>${dayLabel(day)}</b><span>${day.type === 'rest' ? t('day_chip_rest') : t('day_chip_exercises', { n: day.exercises.length })}${i === STATE.currentDayIndex % PROGRAM.days.length ? t('day_chip_today') : ''}</span>`;
    chip.addEventListener('click', () => {
      selectedDayId = day.id;
      if (day.type !== 'rest') startOrResumeSession(day.id);
      renderWorkout();
    });
    wrap.appendChild(chip);
  });
}

function renderWorkout() {
  if (!selectedDayId) selectedDayId = currentDay().id;
  renderDaySelector();
  const day = dayById(selectedDayId);
  $('#workout-day-title').textContent = dayLabel(day);
  const isRest = day.type === 'rest';
  $('#rest-day-panel').hidden = !isRest;
  $('#finish-bar').hidden = isRest;
  $('#exercise-list').style.display = isRest ? 'none' : '';
  $('.session-bar').style.display = isRest ? 'none' : '';
  if (isRest) return;

  if (!STATE.activeSession || STATE.activeSession.dayId !== day.id) startOrResumeSession(day.id);
  const session = STATE.activeSession;

  const container = $('#exercise-list');
  container.innerHTML = '';
  day.exercises.forEach((ex, exIdx) => {
    const entry = session.exercises[exIdx];
    const card = document.createElement('div');
    card.className = 'card exercise-card anim-in';
    card.innerHTML = `
      <div class="exercise-head">
        <div class="exercise-title">
          <div class="exercise-num num">${pad2(exIdx + 1)}</div>
          <div>
            <h4>${ex.name}</h4>
            ${ex.video ? `<a href="${ex.video}" target="_blank" rel="noopener"><i class="fa-brands fa-youtube"></i> ${t('watch_video')}</a>` : ''}
          </div>
        </div>
        <div class="muscle-tags">${ex.muscles.map(m => `<span class="pill pill-accent">${muscleLabel(m)}</span>`).join('')}</div>
      </div>
      <div class="exercise-meta">
        <div class="meta-block">${t('warmup_sets_label')}<b>${ex.warmupSets === '0' ? '—' : ex.warmupSets}</b></div>
        <div class="meta-block">${t('working_sets_label')}<b>${ex.sets}</b></div>
        <div class="meta-block">${t('reps_label')}<b>${ex.reps}</b></div>
        <div class="meta-block">${t('rest_label')}<b>${ex.rest === '—' ? '—' : ex.rest + ' min'}</b></div>
      </div>
      ${ex.note ? `<div class="exercise-note"><i class="fa-solid fa-circle-info"></i> ${ex.note}</div>` : ''}
      <div class="alt-row">
        ${ex.alt1 !== '—' && ex.alt1 !== '*' ? `<span class="pill"><i class="fa-solid fa-shuffle"></i> ${ex.alt1}</span>` : ''}
        ${ex.alt2 !== '—' && ex.alt2 !== '*' ? `<span class="pill"><i class="fa-solid fa-shuffle"></i> ${ex.alt2}</span>` : ''}
      </div>
      <div class="set-table" data-ex="${exIdx}"></div>
      <button class="btn btn-outline btn-sm set-add" data-ex="${exIdx}"><i class="fa-solid fa-plus"></i> ${t('add_set_btn')}</button>
    `;
    container.appendChild(card);
    renderSetRows(card.querySelector('.set-table'), exIdx);
  });

  container.querySelectorAll('.set-add').forEach(btn => btn.addEventListener('click', () => {
    const exIdx = Number(btn.dataset.ex);
    session.exercises[exIdx].sets.push({ weight: '', reps: '', done: false });
    saveState();
    renderSetRows(container.querySelector(`.set-table[data-ex="${exIdx}"]`), exIdx);
    updateFinishSummary();
  }));

  updateFinishSummary();
}

function renderSetRows(tableEl, exIdx) {
  const entry = STATE.activeSession.exercises[exIdx];
  tableEl.innerHTML = '';
  entry.sets.forEach((set, sIdx) => {
    const row = document.createElement('div');
    row.className = 'set-row' + (set.done ? ' done' : '');
    row.innerHTML = `
      <span class="set-label">${sIdx + 1}</span>
      <input type="number" inputmode="decimal" placeholder="kg" value="${set.weight}" data-field="weight">
      <input type="number" inputmode="numeric" placeholder="reps" value="${set.reps}" data-field="reps">
      <button class="check-btn ${set.done ? 'checked' : ''}"><i class="fa-solid fa-check"></i></button>
    `;
    const [wIn, rIn] = row.querySelectorAll('input');
    wIn.addEventListener('input', () => { set.weight = wIn.value; saveState(); });
    rIn.addEventListener('input', () => { set.reps = rIn.value; saveState(); });
    row.querySelector('.check-btn').addEventListener('click', () => {
      if (!set.weight || !set.reps) { toast(t('weight_reps_warn'), 'warn', 'triangle-exclamation'); return; }
      set.done = !set.done;
      saveState();
      renderSetRows(tableEl, exIdx);
      updateFinishSummary();
      if (set.done) {
        const exDef = dayById(selectedDayId).exercises[exIdx];
        checkPR(exDef, set);
        if (exDef.rest !== '—') startRestForExercise(exDef.rest);
      }
    });
    tableEl.appendChild(row);
  });
}

function checkPR(exDef, set) {
  const w = Number(set.weight), r = Number(set.reps);
  const est = epley1RM(w, r);
  const prev = STATE.prs[exDef.name];
  if (!prev || est > prev.est1rm) {
    STATE.prs[exDef.name] = { weight: w, reps: r, est1rm: est, date: todayISO() };
    saveState();
    if (STATE.settings.notifications.pr) {
      $('#pr-modal-title').textContent = t('new_pr_title');
      $('#pr-modal-body').textContent = `${exDef.name} — ${w}kg × ${r} reps (est. 1RM ${fmtNum(est)}kg)`;
      $('#pr-modal').style.display = 'flex';
      browserNotify(t('new_pr_toast_title'), `${exDef.name}: ${w}kg × ${r}`);
    }
  }
}
$('#pr-modal-close').addEventListener('click', () => $('#pr-modal').style.display = 'none');

function updateFinishSummary() {
  const day = dayById(selectedDayId);
  if (!day || day.type === 'rest') return;
  const session = STATE.activeSession;
  const loggedCount = session.exercises.filter(e => e.sets.some(s => s.done)).length;
  $('#finish-summary').textContent = t('finish_summary', { done: loggedCount, total: day.exercises.length });
}

/* -- rest timer -- */
let restInterval = null, restRemaining = 0, restTotal = 90;
$('#rest-toggle-btn').addEventListener('click', () => {
  if (restInterval) { pauseRest(); return; }
  if (restRemaining <= 0) restRemaining = restTotal;
  restInterval = setInterval(tickRest, 1000);
  $('#rest-toggle-btn').innerHTML = `<i class="fa-solid fa-pause"></i> ${t('pause_btn')}`;
});
$('#rest-reset-btn').addEventListener('click', () => { pauseRest(); restRemaining = restTotal; updateRestUI(); });
function pauseRest() { clearInterval(restInterval); restInterval = null; $('#rest-toggle-btn').innerHTML = `<i class="fa-solid fa-play"></i> ${t('start_rest_btn')}`; }
function startRestForExercise(restRangeStr) {
  restTotal = parseRestSeconds(restRangeStr);
  restRemaining = restTotal;
  updateRestUI();
  clearInterval(restInterval);
  restInterval = setInterval(tickRest, 1000);
  $('#rest-toggle-btn').innerHTML = `<i class="fa-solid fa-pause"></i> ${t('pause_btn')}`;
}
function tickRest() {
  restRemaining--;
  updateRestUI();
  if (restRemaining <= 0) {
    pauseRest();
    toast(t('rest_complete_toast'), 'success', 'bell');
    if (STATE.settings.notifications.rest) browserNotify(t('rest_finished_title'), t('rest_finished_body'));
  }
}
function updateRestUI() {
  $('#rest-timer').textContent = fmtClock(restRemaining);
  const circumference = 119.4;
  const pct = restTotal ? restRemaining / restTotal : 0;
  $('#rest-ring-fg').setAttribute('stroke-dashoffset', String(circumference * (1 - pct)));
}
updateRestUI();

/* -- session elapsed timer -- */
setInterval(() => {
  if (STATE.activeSession && !$('#view-workout').hidden) {
    const el = Math.floor((Date.now() - STATE.activeSession.startedAt) / 1000);
    $('#session-elapsed').textContent = fmtClock(el);
  }
}, 1000);

/* -- finish workout -- */
$('#finish-workout-btn').addEventListener('click', () => {
  const day = dayById(selectedDayId);
  const session = STATE.activeSession;
  if (!session || sessionSetCount({ exercises: session.exercises }) === 0) {
    toast(t('finish_log_warn'), 'warn', 'triangle-exclamation');
    return;
  }
  const finished = {
    id: uid(), dayId: day.id, dayLabel: day.label, date: todayISO(),
    durationSec: Math.floor((Date.now() - session.startedAt) / 1000),
    exercises: session.exercises.map((e, i) => ({ ...e, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length),
  };
  STATE.history.push(finished);
  finished.exercises.forEach(e => (e.muscles || []).forEach(m => { STATE.muscleLastTrained[m] = new Date().toISOString(); }));
  if (day.id === currentDay().id) STATE.currentDayIndex = (STATE.currentDayIndex + 1) % PROGRAM.days.length;
  STATE.activeSession = null;
  saveState();
  toast(t('workout_saved_toast'), 'success', 'circle-check');
  if (STATE.settings.notifications.complete) browserNotify(t('workout_completed_title'), t('workout_completed_body', { day: dayLabel(day), vol: fmtNum(sessionVolume(finished)) }));
  showView('dashboard');
});

/* -- warm-up modal -- */
$('#warmup-btn').addEventListener('click', () => {
  const c = $('#warmup-content');
  const isAr = STATE.settings.lang === 'ar';
  const intro = isAr && PROGRAM.warmup.introAr ? PROGRAM.warmup.introAr : PROGRAM.warmup.intro;
  c.innerHTML = `
    <p style="font-size:12.5px;color:var(--text-dim);margin-bottom:14px;">${intro}</p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">
      ${PROGRAM.warmup.general.map(g => `<div class="today-item"><i class="fa-solid fa-person-running" style="color:var(--accent);width:20px;"></i><div class="info"><b>${g.name}</b><span>${g.reps}</span></div></div>`).join('')}
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${PROGRAM.warmup.protocols.map(p => `<div class="exercise-note" style="border-style:solid;"><b style="display:block;margin-bottom:4px;color:var(--text);">${isAr && p.levelAr ? p.levelAr : p.level} — ${p.sets}</b>${p.detail}</div>`).join('')}
    </div>`;
  $('#warmup-modal').style.display = 'flex';
});
$('#warmup-close').addEventListener('click', () => $('#warmup-modal').style.display = 'none');

/* ---------------------------------------------------------------------- *
 *  STATISTICS
 * ---------------------------------------------------------------------- */
let charts = {};
function destroyChart(key) { if (charts[key]) { charts[key].destroy(); delete charts[key]; } }
function chartTextColor() { return getComputedStyle(document.body).getPropertyValue('--text-dim').trim(); }
function chartGridColor() { return getComputedStyle(document.body).getPropertyValue('--border-soft').trim(); }

function renderStatistics() {
  const totalVolume = STATE.history.reduce((a, s) => a + sessionVolume(s), 0);
  const totalSets = STATE.history.reduce((a, s) => a + sessionSetCount(s), 0);
  const avgDur = STATE.history.length ? STATE.history.reduce((a, s) => a + s.durationSec, 0) / STATE.history.length / 60 : 0;
  $('#s-total-volume').textContent = `${fmtNum(totalVolume)} kg`;
  $('#s-total-sets').textContent = totalSets;
  $('#s-avg-duration').textContent = `${Math.round(avgDur)} min`;

  // weekly volume (last 8 weeks)
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const start = new Date(); start.setDate(start.getDate() - i * 7 - start.getDay());
    const end = new Date(start); end.setDate(start.getDate() + 7);
    const vol = STATE.history.filter(s => { const d = new Date(s.date); return d >= start && d < end; }).reduce((a, s) => a + sessionVolume(s), 0);
    weeks.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, vol });
  }
  destroyChart('volume');
  charts.volume = new Chart($('#chart-volume'), {
    type: 'bar',
    data: { labels: weeks.map(w => w.label), datasets: [{ label: t('chart_volume_label'), data: weeks.map(w => w.vol), backgroundColor: getComputedStyle(document.body).getPropertyValue('--accent').trim(), borderRadius: 6, maxBarThickness: 34 }] },
    options: baseChartOpts(),
  });

  const muscleTotals = muscleVolumeTotals();
  const entries = Object.entries(muscleTotals).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  destroyChart('split');
  charts.split = new Chart($('#chart-muscle-split'), {
    type: 'doughnut',
    data: {
      labels: entries.length ? entries.map(([k]) => muscleLabel(k)) : [t('chart_no_data')],
      datasets: [{ data: entries.length ? entries.map(([, v]) => v) : [1], backgroundColor: entries.length ? donutPalette(entries.length) : ['var(--surface-3)'], borderWidth: 0 }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: chartTextColor(), boxWidth: 10, font: { size: 11 } } } } },
  });

  const byType = {};
  STATE.history.forEach(s => { const key = resolvedDayLabel(s.dayId, s.dayLabel); byType[key] = (byType[key] || 0) + sessionSetCount(s); });
  destroyChart('type');
  charts.type = new Chart($('#chart-day-type'), {
    type: 'bar',
    data: { labels: Object.keys(byType).length ? Object.keys(byType) : [t('chart_no_data')], datasets: [{ label: t('chart_sets_label'), data: Object.keys(byType).length ? Object.values(byType) : [0], backgroundColor: getComputedStyle(document.body).getPropertyValue('--accent-2').trim(), borderRadius: 6, maxBarThickness: 40 }] },
    options: { ...baseChartOpts(), indexAxis: 'y' },
  });
}
function donutPalette(n) {
  const base = ['--accent', '--accent-2', '--gold', '--danger', '--warn'];
  const colors = [];
  for (let i = 0; i < n; i++) colors.push(getComputedStyle(document.body).getPropertyValue(base[i % base.length]).trim());
  return colors;
}
function baseChartOpts() {
  return {
    responsive: true, maintainAspectRatio: false,
    scales: {
      x: { ticks: { color: chartTextColor(), font: { size: 10.5 } }, grid: { color: chartGridColor() } },
      y: { ticks: { color: chartTextColor(), font: { size: 10.5 } }, grid: { color: chartGridColor() }, beginAtZero: true },
    },
    plugins: { legend: { display: false } },
  };
}

/* ---------------------------------------------------------------------- *
 *  HISTORY
 * ---------------------------------------------------------------------- */
function renderHistory() {
  const wrap = $('#history-list');
  wrap.innerHTML = '';
  if (!STATE.history.length) {
    wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-box-open"></i><h4>${t('history_empty_title')}</h4><p>${t('history_empty_desc')}</p></div>`;
    return;
  }
  [...STATE.history].reverse().forEach(session => {
    const d = fmtDate(session.date);
    const el = document.createElement('div');
    el.className = 'card history-item';
    el.innerHTML = `
      <div class="history-item-top">
        <div class="left">
          <div class="history-date"><b>${d.day}</b><span>${d.mon}</span></div>
          <div><b style="font-size:14px;">${resolvedDayLabel(session.dayId, session.dayLabel)}</b><div style="font-size:11.5px;color:var(--text-faint);margin-top:2px;">${sessionSetCount(session)} sets · ${fmtNum(sessionVolume(session))}kg · ${fmtClock(session.durationSec)}</div></div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button class="btn btn-outline btn-sm del-history" data-id="${session.id}"><i class="fa-solid fa-trash"></i></button>
          <i class="fa-solid fa-chevron-down chev"></i>
        </div>
      </div>
      <div class="history-detail">
        ${session.exercises.map(e => `
          <div style="margin-bottom:10px;">
            <b style="font-size:12.5px;">${e.name}</b>
            ${e.sets.map((s, i) => `<div class="mini-set-row"><span>${t('set_word')} ${i + 1}</span><b>${s.weight}kg × ${s.reps}</b></div>`).join('')}
          </div>`).join('')}
      </div>`;
    el.addEventListener('click', (ev) => { if (ev.target.closest('.del-history')) return; el.classList.toggle('open'); });
    el.querySelector('.del-history').addEventListener('click', () => {
      STATE.history = STATE.history.filter(s => s.id !== session.id);
      saveState(); renderHistory(); toast(t('session_deleted_toast'), '', 'trash');
    });
    wrap.appendChild(el);
  });
}

/* ---------------------------------------------------------------------- *
 *  PROGRESS
 * ---------------------------------------------------------------------- */
let progressExercise = null;
function renderProgress() {
  const names = uniqueExerciseNames();
  const picker = $('#progress-picker');
  picker.innerHTML = '';
  if (!progressExercise) progressExercise = names[0];
  names.forEach(n => {
    const chip = document.createElement('div');
    chip.className = 'tag-chip' + (n === progressExercise ? ' active' : '');
    chip.textContent = n;
    chip.addEventListener('click', () => { progressExercise = n; renderProgress(); });
    picker.appendChild(chip);
  });

  const points = [];
  STATE.history.forEach(s => s.exercises.forEach(e => {
    if (e.name !== progressExercise) return;
    const best = e.sets.reduce((m, st) => Math.max(m, Number(st.weight) || 0), 0);
    if (best > 0) points.push({ date: s.date, weight: best });
  }));
  points.sort((a, b) => new Date(a.date) - new Date(b.date));

  $('#progress-chart-title').textContent = progressExercise || t('progress_select');
  const pr = STATE.prs[progressExercise];
  $('#progress-pr').textContent = pr ? t('progress_pr_label', { w: pr.weight, r: pr.reps }) : t('progress_no_pr');

  destroyChart('progress');
  charts.progress = new Chart($('#chart-progress'), {
    type: 'line',
    data: { labels: points.map(p => fmtDate(p.date).full), datasets: [{ label: t('progress_dataset_label'), data: points.map(p => p.weight), borderColor: getComputedStyle(document.body).getPropertyValue('--accent').trim(), backgroundColor: 'transparent', tension: .35, pointRadius: 4, pointBackgroundColor: getComputedStyle(document.body).getPropertyValue('--accent').trim(), borderWidth: 2.5 }] },
    options: baseChartOpts(),
  });

  const tbody = $('#pr-table-body');
  tbody.innerHTML = '';
  const prEntries = Object.entries(STATE.prs).sort((a, b) => b[1].est1rm - a[1].est1rm);
  if (!prEntries.length) { tbody.innerHTML = `<tr><td colspan="5" style="color:var(--text-faint);text-align:center;padding:24px;">${t('no_prs_logged')}</td></tr>`; return; }
  prEntries.forEach(([name, pr]) => {
    tbody.innerHTML += `<tr><td>${name}</td><td class="num">${pr.weight}kg</td><td class="num">${pr.reps}</td><td class="num">${fmtNum(pr.est1rm)}kg</td><td>${fmtDate(pr.date).full}</td></tr>`;
  });
}

/* ---------------------------------------------------------------------- *
 *  MEASUREMENTS
 * ---------------------------------------------------------------------- */
$('#m-date').value = todayISO();
$('#add-measurement-btn').addEventListener('click', () => {
  const date = $('#m-date').value || todayISO();
  const rec = { id: uid(), date, weight: $('#m-weight').value, waist: $('#m-waist').value, chest: $('#m-chest').value, arm: $('#m-arm').value, thigh: $('#m-thigh').value };
  if (!rec.weight && !rec.waist && !rec.chest && !rec.arm && !rec.thigh) { toast(t('enter_measurement_warn'), 'warn', 'triangle-exclamation'); return; }
  STATE.measurements.push(rec);
  STATE.measurements.sort((a, b) => new Date(a.date) - new Date(b.date));
  saveState();
  ['m-weight', 'm-waist', 'm-chest', 'm-arm', 'm-thigh'].forEach(id => $('#' + id).value = '');
  toast(t('measurement_logged_toast'), 'success', 'ruler');
  renderMeasurements();
});

function renderMeasurements() {
  const rows = STATE.measurements;
  destroyChart('weight');
  charts.weight = new Chart($('#chart-weight'), {
    type: 'line',
    data: { labels: rows.map(r => fmtDate(r.date).full), datasets: [{ label: t('label_weight_kg'), data: rows.map(r => Number(r.weight) || null), borderColor: getComputedStyle(document.body).getPropertyValue('--accent').trim(), tension: .35, pointRadius: 3, borderWidth: 2.5, spanGaps: true }] },
    options: baseChartOpts(),
  });
  destroyChart('measurements');
  const series = ['waist', 'chest', 'arm', 'thigh'];
  const seriesLabels = { waist: t('th_waist'), chest: t('th_chest'), arm: t('th_arm'), thigh: t('th_thigh') };
  const colors = ['--accent-2', '--gold', '--danger', '--warn'];
  charts.measurements = new Chart($('#chart-measurements'), {
    type: 'line',
    data: { labels: rows.map(r => fmtDate(r.date).full), datasets: series.map((k, i) => ({ label: seriesLabels[k], data: rows.map(r => Number(r[k]) || null), borderColor: getComputedStyle(document.body).getPropertyValue(colors[i]).trim(), tension: .35, pointRadius: 3, borderWidth: 2, spanGaps: true })) },
    options: { ...baseChartOpts(), plugins: { legend: { display: true, position: 'bottom', labels: { color: chartTextColor(), boxWidth: 10, font: { size: 10.5 } } } } },
  });

  const tbody = $('#measure-table-body');
  tbody.innerHTML = '';
  if (!rows.length) { tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-faint);padding:24px;">${t('no_measurements_logged')}</td></tr>`; return; }
  [...rows].reverse().forEach(r => {
    tbody.innerHTML += `<tr><td>${fmtDate(r.date).full}</td><td>${r.weight || '—'}</td><td>${r.waist || '—'}</td><td>${r.chest || '—'}</td><td>${r.arm || '—'}</td><td>${r.thigh || '—'}</td>
      <td><button class="btn btn-outline btn-sm del-measure" data-id="${r.id}"><i class="fa-solid fa-trash"></i></button></td></tr>`;
  });
  $$('.del-measure').forEach(btn => btn.addEventListener('click', () => {
    STATE.measurements = STATE.measurements.filter(m => m.id !== btn.dataset.id);
    saveState(); renderMeasurements();
  }));
}

/* ---------------------------------------------------------------------- *
 *  SEARCH
 * ---------------------------------------------------------------------- */
$('#global-search').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) { $('#search-results').hidden = true; showView(lastView); return; }
  const matches = allExercises().filter(ex => ex.name.toLowerCase().includes(q));
  VIEWS.forEach(v => $(`#view-${v}`).hidden = true);
  $('#search-results').hidden = false;
  $('#search-query-label').textContent = t('search_results_for', { q: e.target.value });
  const list = $('#search-results-list');
  list.innerHTML = matches.length ? '' : `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i><h4>${t('no_matches_title')}</h4><p>${t('no_matches_desc')}</p></div>`;
  matches.forEach(ex => {
    const card = document.createElement('div');
    card.className = 'card exercise-card';
    const resolvedLabel = resolvedDayLabel(ex.dayId, ex.dayLabel);
    card.innerHTML = `<div class="exercise-title"><div>
        <h4>${ex.name}</h4><span style="font-size:11.5px;color:var(--text-faint);">${resolvedLabel}</span>
      </div></div>
      <div class="exercise-meta"><div class="meta-block">${t('working_sets_label')}<b>${ex.sets}</b></div><div class="meta-block">${t('reps_label')}<b>${ex.reps}</b></div><div class="meta-block">${t('rest_label')}<b>${ex.rest}</b></div></div>
      <div class="muscle-tags">${ex.muscles.map(m => `<span class="pill pill-accent">${muscleLabel(m)}</span>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" style="margin-top:12px;" data-day="${ex.dayId}"><i class="fa-solid fa-arrow-right"></i> ${t('go_to_day', { day: resolvedLabel })}</button>`;
    card.querySelector('button').addEventListener('click', () => { $('#global-search').value = ''; selectedDayId = ex.dayId; startOrResumeSession(ex.dayId); showView('workout'); });
    list.appendChild(card);
  });
});
/* ---------------------------------------------------------------------- *
 *  SETTINGS
 * ---------------------------------------------------------------------- */
function applySettings() {
  const s = STATE.settings;
  document.documentElement.setAttribute('data-theme', s.theme);
  document.documentElement.setAttribute('data-accent', s.accent);
  document.documentElement.style.setProperty('--font-scale', s.fontScale);
  document.documentElement.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = s.lang;
  $('#theme-btn i').className = s.theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
  $('#lang-label').textContent = s.lang === 'ar' ? 'AR' : 'EN';
  $$('.settings-row [data-theme-opt]').forEach(b => b.classList.toggle('active', b.dataset.themeOpt === s.theme));
  $$('.swatch').forEach(sw => sw.classList.toggle('selected', sw.dataset.accent === s.accent));
  $$('[data-font-opt]').forEach(b => b.classList.toggle('active', Number(b.dataset.fontOpt) === s.fontScale));
  $$('[data-lang-opt]').forEach(b => b.classList.toggle('active', b.dataset.langOpt === s.lang));
  $('#notif-workout').checked = s.notifications.workout;
  $('#notif-water').checked = s.notifications.water;
  $('#notif-rest').checked = s.notifications.rest;
  $('#notif-pr').checked = s.notifications.pr;
  $('#notif-complete').checked = s.notifications.complete;
  applyI18nToDOM();
}
function refreshCurrentView() {
  if (lastView === 'dashboard') renderDashboard();
  if (lastView === 'workout') renderWorkout();
  if (lastView === 'statistics') renderStatistics();
  if (lastView === 'history') renderHistory();
  if (lastView === 'progress') renderProgress();
  if (lastView === 'measurements') renderMeasurements();
}
function setLang(lang) { STATE.settings.lang = lang; saveState(); applySettings(); refreshCurrentView(); }
$('#theme-btn').addEventListener('click', () => { STATE.settings.theme = STATE.settings.theme === 'dark' ? 'light' : 'dark'; saveState(); applySettings(); });
$('#lang-btn').addEventListener('click', () => setLang(STATE.settings.lang === 'en' ? 'ar' : 'en'));
$$('[data-theme-opt]').forEach(b => b.addEventListener('click', () => { STATE.settings.theme = b.dataset.themeOpt; saveState(); applySettings(); }));
$$('.swatch').forEach(sw => sw.addEventListener('click', () => { STATE.settings.accent = sw.dataset.accent; saveState(); applySettings(); paintHeatmap(); }));
$$('[data-font-opt]').forEach(b => b.addEventListener('click', () => { STATE.settings.fontScale = Number(b.dataset.fontOpt); saveState(); applySettings(); }));
$$('[data-lang-opt]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.langOpt)));
['workout', 'water', 'rest', 'pr', 'complete'].forEach(key => {
  $(`#notif-${key}`).addEventListener('change', (e) => {
    STATE.settings.notifications[key] = e.target.checked;
    saveState();
    if (e.target.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  });
});
$('#notif-btn').addEventListener('click', () => { showView('settings'); toast(t('notif_manage_toast'), '', 'bell'); });

/* -- reset -- */
$('#reset-btn').addEventListener('click', () => {
  if (!confirm(t('reset_confirm'))) return;
  localStorage.removeItem(STORAGE_KEY);
  STATE = structuredClone(DEFAULT_STATE);
  saveState();
  applySettings();
  showView('dashboard');
  toast(t('data_cleared_toast'), '', 'trash');
});

/* ---------------------------------------------------------------------- *
 *  EXPORT / IMPORT
 * ---------------------------------------------------------------------- */
function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
function flattenHistory() {
  const rows = [];
  STATE.history.forEach(s => s.exercises.forEach(e => e.sets.forEach((set, i) => {
    rows.push({ date: s.date, day: s.dayLabel, exercise: e.name, set: i + 1, weight_kg: set.weight, reps: set.reps });
  })));
  return rows;
}
$$('[data-export]').forEach(btn => btn.addEventListener('click', () => {
  const type = btn.dataset.export;
  const stamp = todayISO();
  if (type === 'json') {
    downloadBlob(JSON.stringify(STATE, null, 2), `belghamdi-backup-${stamp}.json`, 'application/json');
  } else if (type === 'csv') {
    const rows = flattenHistory();
    const header = 'date,day,exercise,set,weight_kg,reps';
    const csv = [header, ...rows.map(r => [r.date, `"${r.day}"`, `"${r.exercise}"`, r.set, r.weight_kg, r.reps].join(','))].join('\n');
    downloadBlob(csv, `belghamdi-log-${stamp}.csv`, 'text/csv');
  } else if (type === 'xlsx') {
    if (typeof XLSX === 'undefined') { toast(t('xlsx_fail_toast'), 'warn', 'triangle-exclamation'); return; }
    const rows = flattenHistory();
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Workout Log');
    const wsM = XLSX.utils.json_to_sheet(STATE.measurements);
    XLSX.utils.book_append_sheet(wb, wsM, 'Measurements');
    XLSX.writeFile(wb, `belghamdi-log-${stamp}.xlsx`);
  } else if (type === 'pdf') {
    if (typeof jspdf === 'undefined') { toast(t('pdf_fail_toast'), 'warn', 'triangle-exclamation'); return; }
    const { jsPDF } = jspdf;
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('Belghamdi — Training Log', 14, 18);
    doc.setFontSize(9); doc.setTextColor(120);
    doc.text(`Exported ${stamp}`, 14, 24);
    let y = 34;
    doc.setTextColor(20);
    STATE.history.forEach(s => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFontSize(11); doc.text(`${s.date} — ${s.dayLabel}`, 14, y); y += 6;
      doc.setFontSize(9);
      s.exercises.forEach(e => {
        const setsStr = e.sets.map(st => `${st.weight}kg×${st.reps}`).join(', ');
        const line = `${e.name}: ${setsStr}`;
        doc.text(line.length > 95 ? line.slice(0, 95) + '…' : line, 18, y);
        y += 5;
        if (y > 280) { doc.addPage(); y = 20; }
      });
      y += 4;
    });
    if (!STATE.history.length) doc.text('No sessions logged yet.', 14, y);
    doc.save(`belghamdi-log-${stamp}.pdf`);
  }
  toast(t('exported_toast', { type: type.toUpperCase() }), 'success', 'download');
}));

$('#import-btn').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || typeof data !== 'object') throw new Error('bad shape');
      STATE = deepMerge(structuredClone(DEFAULT_STATE), data);
      saveState();
      applySettings();
      showView('dashboard');
      toast(t('backup_restored_toast'), 'success', 'circle-check');
    } catch (err) {
      toast(t('backup_error_toast'), 'warn', 'triangle-exclamation');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

/* ---------------------------------------------------------------------- *
 *  INIT
 * ---------------------------------------------------------------------- */
function init() {
  applySettings();
  showView('dashboard');
  if (STATE.activeSession) selectedDayId = STATE.activeSession.dayId;
  if ('Notification' in window && Notification.permission === 'granted') $('#notif-dot').style.display = 'none';
}
init();
