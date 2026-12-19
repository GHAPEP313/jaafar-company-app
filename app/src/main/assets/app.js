// شركة جعفر — عميل خادم الأدوات + منطق الواجهة (بدون مكتبات خارجية).
//
// عقد الخادم:
//   POST /api/<employee> {"task":"..."}  -> 202 {"ok":true,"status":"running","job":{...}}
//   GET  /api/jobs                       -> {"ok":true,"jobs":[job,...]} (الأحدث أولاً)
//   GET  /api/jobs/<id>                  -> {"ok":true,"job":{...}}
//   GET  /api/status                     -> {"ok":true,"result":{"employees":[{id,role,tool,ready,note}]}}
//   GET  /api/health                     -> مفتوح بدون رمز
//   كل باقي /api/* يحتاج Authorization: Bearer <accessToken>
// job: {id, employee, task, status: running|done|failed, created_at,
//       finished_at, elapsed_ms, result, error}
// رابط الخادم من localStorage.backendUrl أو الافتراضي https://company.jaafarai.cv
// الرمز من localStorage.accessToken (ينحفظ من شاشة الإعدادات فقط، ولا يُسجَّل أبداً).
'use strict';

/* ================= سجلّ الموظفين ================= */
// أيقونات SVG خطّية بسيطة (stroke=currentColor) — تُرسم داخل .avatar
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  design: '<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  megaphone: '<path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  ops: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 6h7M6 8.5v7a2.5 2.5 0 0 0 2.5 2.5h7"/>',
  calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8.5 6.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01M8.5 19h.01M12 19h.01M15.5 19h.01"/>',
  secretary: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  memory: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  hr: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.3c2 .7 3.3 2.3 3.7 4.7"/>',
  office: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 21v-4h6v4M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/>',
  home: '<path d="m3 10.5 9-7.5 9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09c.2.7.8 1.3 1 1.51.3.2.9.36 1.87.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.2.6.8 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.7.2-1.3.8-1.51 1z"/>',
  play: '<path d="M6 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h3a1 1 0 0 1 1 1v11"/><path d="M2 21h20"/><path d="M8 7h.01M12 7h.01M8 11h.01M12 11h.01M8 15h.01M12 15h.01"/>'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

// id = مسار الخادم /api/<id> — page = ملف الصفحة داخل employees/
const EMPLOYEES = [
  { id: 'research', page: 'researcher.html', name: 'الباحث', role: 'بحث ومصادر',
    tool: 'Agent Reach', icon: 'search', hue: '#0ea5e9', hue2: '#0369a1',
    desc: 'بيبحث على يوتيوب وGitHub والويب العام وبيجمع نتائج بروابطها، بدون حسابات.',
    limits: ['النتائج من مصادر عامة فقط — ما بيدخل حسابات خاصة ولا صفحات مقفولة.',
             'بيجيب روابط وعناوين، وانت بتتحقق من المصدر قبل ما تعتمد عليه.'],
    examples: ['ابحث عن أحدث فيديوهات يوتيوب عن أدوات AI للمونتاج',
               'ابحث في GitHub عن مكتبات تحويل صوت لنص مفتوحة المصدر'],
    placeholder: 'اكتب شو بدك يبحث عنه… مثال: ابحث عن أحدث أدوات تحويل صوت لنص' },
  { id: 'design', page: 'designer.html', name: 'المصمم', role: 'هوية وواجهات',
    tool: 'UI UX Pro Max', icon: 'design', hue: '#a855f7', hue2: '#7e22ce',
    desc: 'بيقترح نظام تصميم كامل: ألوان، خطوط، أسلوب وتخطيط صفحات وواجهات عربية RTL.',
    limits: ['بيعطيك مواصفات واقتراح تصميم كنص — ما بينشر شي ولا بيبني تطبيق كامل لحالو.',
             'صفحتا روقان وسُقيا المحليتان معاينة جاهزة من شغل سابق، مو نتيجة مهمتك.'],
    examples: ['صمّم هوية بصرية لمطعم شامي: ألوان وخطوط وأسلوب صفحة هبوط',
               'اقترح تخطيط شاشة رئيسية لتطبيق توصيل عربي'],
    placeholder: 'اكتب شو بدك يصمّم… مثال: هوية بصرية لمقهى مختص' },
  { id: 'critique', page: 'art.html', name: 'المدير الفني', role: 'نقد بصري وتجربة استخدام',
    tool: 'Impeccable', icon: 'eye', hue: '#ec4899', hue2: '#be185d',
    desc: 'بينقد أي تصميم أو صفحة بتصفلو ياها: ملاحظات بصرية وUX مرتبة بالأولوية.',
    limits: ['بينقد وبيقترح بس — ما بيعدّل ملفاتك بنفسو.',
             'نقدو مبني على وصفك للنص؛ إذا ما شاف الصفحة فعلياً بيقلك هيك صراحة.'],
    examples: ['انقد صفحة هبوط مطعم: عنوان كبير وزر طلب أخضر وقائمة طويلة',
               'راجع شاشة تسجيل دخول وقلّي شو بيحسّن تجربة المستخدم'],
    placeholder: 'اوصف التصميم أو الصفحة اللي بدك ينقدها…' },
  { id: 'marketing', page: 'marketing.html', name: 'التسويق', role: 'عروض ورسائل تسويقية',
    tool: 'Marketing Skills', icon: 'megaphone', hue: '#f59e0b', hue2: '#b45309',
    desc: 'بيكتب عروض بيع وتسعير مقترح ورسائل تسويقية وبيعالج اعتراضات الزبائن.',
    limits: ['كل شي مسودات واقتراحات — ما بينشر ولا بيطلق إعلانات ولا بيصرف أي مبلغ.',
             'الأرقام والأسعار اقتراحات تقديرية، القرار النهائي عندك.'],
    examples: ['اكتب عرض إطلاق لخدمة تصميم شعارات مع تسعير بثلاث باقات',
               'اكتب رد على اعتراض: سعرك غالي مقارنة بالمنافسين'],
    placeholder: 'اكتب المنتج أو الخدمة وشو بدك من التسويق…' },
  { id: 'ops', page: 'ops.html', name: 'التشغيل', role: 'أتمتة وسير عمل',
    tool: 'n8n + n8n-mcp', icon: 'ops', hue: '#10b981', hue2: '#047857',
    desc: 'بيجهّز مسودات سير عمل (workflow) على n8n لربط خطوات شغلك المتكررة.',
    limits: ['المسودات غير مفعّلة — ما بيشغّل أتمتة ولا بيربط حسابات بدون موافقتك.',
             'أي تفعيل فعلي بيحتاج مراجعتك للمسودة أولاً.'],
    examples: ['جهّز مسودة workflow: طلب جديد يوصلني تنبيه وينحفظ بجدول',
               'اقترح أتمتة لمتابعة طلبات الزبائن اليومية'],
    placeholder: 'اوصف العملية المتكررة اللي بدك تأتمتها…' },
  { id: 'accounting', page: 'accountant.html', name: 'المحاسب', role: 'فواتير وحسابات',
    tool: 'Anthropic document-skills', icon: 'calc', hue: '#14b8a6', hue2: '#0f766e',
    desc: 'بيحسب فواتير وخطط أرقام وميزانيات من المعطيات اللي بتعطيه ياها.',
    limits: ['مو محاسب قانوني — راجع الأرقام بنفسك قبل أي اعتماد رسمي.',
             'ما بيدفع ولا بيحوّل ولا بيرتبط بأي حساب بنكي.'],
    examples: ['احسب فاتورة: 4 طلبات بسعر 120 و3 طلبات بسعر 80 مع خصم 10%',
               'اعمل خطة شهر: هدف 165 طلب ومتوسط سعر 95، شو الإيراد المتوقع؟'],
    placeholder: 'اكتب الأرقام والمعطيات اللي بدك يحسبها…' },
  { id: 'secretary', page: 'secretary.html', name: 'السكرتير', role: 'مسودات وتنظيم',
    tool: 'OpenClaw', icon: 'secretary', hue: '#6366f1', hue2: '#4338ca',
    desc: 'بيكتب مسودات ردود ورسائل وبينظّم مهامك وملاحظاتك كنص جاهز للمراجعة.',
    limits: ['مسودات فقط حالياً — ما بيرسل واتساب ولا أي رسالة لأي حدا.',
             'متصل بـGemini عبر OpenClaw لكتابة المسودات؛ الإرسال نفسه مو مربوط وبيضل بإيدك انت.'],
    examples: ['اكتب مسودة رد واتساب لزبون بيسأل عن سعر التصميم',
               'رتّب مهام اليوم حسب الأولوية: فواتير، اجتماع، مراجعة تصميم'],
    placeholder: 'اكتب شو بدك يجهّزلك كمسودة…' },
  { id: 'memory', page: 'memory.html', name: 'الذاكرة', role: 'حفظ واسترجاع معلومات',
    tool: 'MemPalace', icon: 'memory', hue: '#8b5cf6', hue2: '#6d28d9',
    desc: 'بيحفظ معلومات بذاكرة الشركة على الخادم وبيسترجعها بسؤال لاحقاً.',
    limits: ['الذاكرة الحالية على الخادم تجريبية — لا تحط فيها كلمات سر أو أسرار.',
             'بيسترجع اللي انحفظ فيها بس، مو ذاكرة محادثاتك برا الشركة.'],
    examples: ['احفظ: موعد إطلاق قناة التقنية كل سبت',
               'شو حفظنا عن مواعيد الإطلاق؟'],
    placeholder: 'اكتب معلومة للحفظ، أو سؤال للاسترجاع…' },
  { id: 'hr', page: 'hr.html', name: 'الموارد البشرية', role: 'أدوار وفريق',
    tool: 'Agency Agents', icon: 'hr', hue: '#f97316', hue2: '#c2410c',
    desc: 'بيعرف كتالوج وكالات وأدوار جاهزة وبيقترح مين ينضم للفريق وبيحلّل فجوات الأدوار.',
    limits: ['بيقترح أدوار ووكالات بس — ما بيوظّف فعلياً ولا بيتواصل مع أي شخص.',
             'أي إضافة للفريق قرارها عندك.'],
    examples: ['شو الأدوار الناقصة بفريق فيديو يوتيوب؟',
               'اقترح وكيل مناسب لكتابة سكربتات تقنية بالعربي'],
    placeholder: 'اسأل عن أدوار أو فجوات بالفريق…' },
  { id: 'script', page: 'script.html', name: 'كاتب السيناريو', role: 'سكربت شامي ومصادر',
    tool: 'نموذج الشركة', icon: 'secretary', hue: '#f43f5e', hue2: '#881337',
    desc: 'بيكتب سكربت شامي بهوك أول ثانيتين ومشاهد مرقمة ومصادر لكل ادعاء.',
    limits: ['لا أرقام مخترعة؛ غير المجرّب يعلَّم «لم نجرّبه».','النتيجة ملف مسودة بانتظار موافقتك.'],
    examples: ['سكربت شورت عن أداة ذكاء اصطناعي للمونتاج'], placeholder: 'اكتب موضوع الفيديو…' },
  { id: 'scenes', page: 'scenes.html', name: 'مصمم المشاهد', role: 'ستوري بورد وتحريك',
    tool: 'Storyboard', icon: 'design', hue: '#06b6d4', hue2: '#155e75',
    desc: 'بيعمل ستوري بورد وبرومبت صورة وتحريك كامل لكل مشهد بهوية كحلي/سماوي.',
    limits: ['توليد الصور المدفوع بموافقتك لكل توليد.','النتيجة ملفات مرفقة.'],
    examples: ['مشاهد فيديو عن أداة ذكاء اصطناعي'], placeholder: 'اوصف الفيديو ومشاهده…' },
  { id: 'editor', page: 'editor.html', name: 'الممنتج', role: 'مونتاج وتحريك كامل',
    tool: 'FFmpeg + Remotion', icon: 'film', hue: '#ef4444', hue2: '#7f1d1d',
    desc: 'بيرندر فيديو MP4 بتحريك كامل وكابشن وتصدير عمودي أو أفقي.',
    limits: ['Kling والتوليد المدفوع بموافقتك لكل توليد.','النشر بموافقتك.'],
    examples: ['مونتاج شورت عن أداة ذكاء اصطناعي'], placeholder: 'اكتب مهمة المونتاج…' },
  { id: 'audio', page: 'audio.html', name: 'مهندس الصوت', role: 'مصعب وكابشن كاراوكي',
    tool: 'ElevenLabs + Whisper', icon: 'megaphone', hue: '#84cc16', hue2: '#365314',
    desc: 'بيجهّز خطة تعليق مصعب وملف كابشن SRT بتوقيت، بدون موسيقى.',
    limits: ['توليد مصعب بموافقتك ورصيد كافٍ.','أجواء طبيعية فقط.'],
    examples: ['تعليق صوتي وكابشن لسكربت الشورت'], placeholder: 'الصق نص التعليق…' },
  { id: 'youtube', page: 'youtube.html', name: 'مدير يوتيوب', role: 'حزم نشر وقناة',
    tool: 'vidIQ + Agent Reach', icon: 'play', hue: '#dc2626', hue2: '#450a0a',
    desc: 'بيجهّز عناوين ووصف ومصغرة وجدول 3 شورت وطويل أسبوعياً.',
    limits: ['النشر والجدولة بموافقتك وكعبور صاحبة القناة.','لا إعدادات قناة بدون موافقة.'],
    examples: ['حزمة نشر فيديو عن أداة مونتاج'], placeholder: 'اكتب موضوع الفيديو…' },
  { id: 'social', page: 'social.html', name: 'مدير سوشيال', role: 'خطة فيس وانستا',
    tool: 'تقويم محتوى', icon: 'hr', hue: '#3b82f6', hue2: '#1e3a8a',
    desc: 'بيعمل خطة وتقويم ترويج وإعادة تدوير فيديوهات القناة.',
    limits: ['النشر بموافقتك؛ لا إعلانات مدفوعة بلا صرف صريح.'],
    examples: ['خطة سوشيال لترويج فيديو القناة'], placeholder: 'اكتب الحملة أو الفيديو…' },
  { id: 'socialdesign', page: 'socialdesign.html', name: 'مصمم سوشيال', role: 'منشورات وريلز وستوري',
    tool: 'تصميم منشورات', icon: 'design', hue: '#d946ef', hue2: '#701a75',
    desc: 'بيصمّم منشورات بهوية موحدة وكابشن عربي وهاشتاغات كملفات.',
    limits: ['النشر بموافقتك لكل منشور.'],
    examples: ['تصميم منشور عن فيديو القناة الجديد'], placeholder: 'اوصف المنشور…' },
  { id: 'office', page: 'office.html', name: 'المكتب', role: 'المكتب ثلاثي الأبعاد',
    tool: 'Three.js', icon: 'office', hue: '#06b6d4', hue2: '#155e75',
    desc: 'المكتب 3D بيعرض حالة الموظفين الحية من الخادم: مين جاهز ومين عم يشتغل على مهمة.',
    limits: ['الحالة حية من الخادم وبتتحدث كل 5 ثواني؛ بدون ربط أو إنترنت بتظهر غير معروفة.',
             'نتيجة مهمة الخادم نصية، وحالة المشهد بتتحدث من المهام الجارية والجاهزية.'],
    examples: ['اوصف توزيع مكاتب الفريق بالمكتب ثلاثي الأبعاد',
               'اقترح تحسينات على إضاءة وألوان المكتب'],
    placeholder: 'اكتب مهمة عن المكتب… أو افتح المكتب 3D من الزر فوق' }
];
const EMP_BY_ID = {};
EMPLOYEES.forEach(function (e) { EMP_BY_ID[e.id] = e; });

/* ================= أدوات صغيرة ================= */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// epoch قد يكون بالثواني أو بالميلّي ثانية — نميّز بالحجم
function epochToMs(v) {
  const n = Number(v);
  if (!isFinite(n) || n <= 0) return null;
  return n > 1e12 ? n : n * 1000;
}
function fmtTime(v) {
  const ms = epochToMs(v);
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return 'اليوم ' + time;
  const y = new Date(now.getTime() - 86400000);
  if (d.toDateString() === y.toDateString()) return 'أمس ' + time;
  return d.toLocaleDateString('ar', { day: 'numeric', month: 'numeric' }) + ' ' + time;
}
function fmtElapsed(ms) {
  const n = Number(ms);
  if (!isFinite(n) || n < 0) return '';
  const s = Math.round(n / 1000);
  if (s < 60) return s + ' ثانية';
  const m = Math.floor(s / 60);
  return m + ' دقيقة' + (s % 60 ? ' و' + (s % 60) + ' ثانية' : '');
}
function runningFor(job) {
  const ms = epochToMs(job && job.created_at);
  if (!ms) return '';
  return fmtElapsed(Date.now() - ms);
}

/* ================= عميل الخادم ================= */
const CompanyAPI = {
  DEFAULT_BACKEND: 'https://company.jaafarai.cv',
  getStoredBackend() { return (localStorage.getItem('backendUrl') || '').trim().replace(/\/$/, ''); },
  getBackend() { return this.getStoredBackend() || this.DEFAULT_BACKEND; },
  setBackend(url) {
    const u = (url || '').trim().replace(/\/$/, '');
    if (u) localStorage.setItem('backendUrl', u); else localStorage.removeItem('backendUrl');
  },
  getToken() { return (localStorage.getItem('accessToken') || '').trim(); },
  setToken(token) {
    const t = (token || '').trim();
    if (t) localStorage.setItem('accessToken', t); else localStorage.removeItem('accessToken');
  },
  clearToken() { localStorage.removeItem('accessToken'); },
  hasToken() { return !!this.getToken(); },
  authHeaders(extra) {
    const headers = Object.assign({}, extra || {});
    const token = this.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return headers;
  },

  // طلب عام: يرجع {ok, status, data} أو {ok:false, error:'رسالة عربية'}
  async request(path, opts) {
    opts = opts || {};
    const base = (opts.base || this.getBackend()).replace(/\/$/, '');
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, opts.timeout || 15000);
    try {
      const res = await fetch(base + path, {
        method: opts.method || 'GET',
        headers: opts.auth === false
          ? (opts.headers || {})
          : this.authHeaders(opts.headers),
        body: opts.body != null ? JSON.stringify(opts.body) : undefined,
        signal: ctrl.signal
      });
      const data = await res.json().catch(function () { return null; });
      if (res.status === 401) {
        return { ok: false, status: 401, data: data,
                 error: 'رمز الوصول غلط أو ناقص — اربط التطبيق من الإعدادات.' };
      }
      if (!res.ok || !data || data.ok === false) {
        let msg = (data && data.error) || '';
        if (!msg && res.status === 404) {
          msg = 'الخادم ما عرف هالمسار (404) — يمكن نسخة الخادم الجديدة لسا ما انتشرت.';
        }
        if (!msg) msg = 'الخادم رد بخطأ (HTTP ' + res.status + ').';
        return { ok: false, status: res.status, data: data, error: msg };
      }
      return { ok: true, status: res.status, data: data };
    } catch (e) {
      const msg = e && e.name === 'AbortError'
        ? 'انتهت مهلة الاتصال بالخادم — جرّب مرة تانية.'
        : 'ما قدرنا نوصل للخادم — تأكد من الإنترنت وحاول مرة تانية.';
      return { ok: false, status: 0, error: msg };
    } finally { clearTimeout(timer); }
  },

  async pair(code, baseUrl) {
    const base = (baseUrl || this.getBackend()).replace(/\/$/, '');
    const r = await this.request('/api/pair', {
      method: 'POST', auth: false, base: base,
      headers: { 'Content-Type': 'application/json' },
      body: { code: (code || '').trim() }
    });
    const result = r.data && r.data.result;
    if (!r.ok || !result || !result.token) {
      return { ok: false, status: r.status, error: r.error || 'فشل الربط — تأكد من الكود.' };
    }
    this.setBackend(result.server_url || base);
    this.setToken(result.token);
    return { ok: true, server_url: this.getBackend() };
  },

  async health() {
    // /api/health مفتوح على الخادم؛ ما بينبعت معو رمز. يكفي رد 200 مهما كان جسمه.
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 10000);
    try {
      const res = await fetch(this.getBackend() + '/api/health', { signal: ctrl.signal });
      return { configured: true, ok: res.ok, status: res.status,
               error: res.ok ? undefined : 'الخادم رد بخطأ (HTTP ' + res.status + ').' };
    } catch (e) {
      return { configured: true, ok: false, status: 0,
               error: e && e.name === 'AbortError'
                 ? 'انتهت مهلة الاتصال بالخادم.'
                 : 'ما قدرنا نوصل للخادم — تأكد من الإنترنت.' };
    } finally { clearTimeout(timer); }
  },

  async status() {
    if (!this.hasToken()) {
      return { configured: true, ok: false, status: 401, error: 'رمز الوصول غلط أو ناقص' };
    }
    const r = await this.request('/api/status', { timeout: 10000 });
    return { configured: true, ok: r.ok, status: r.status, data: r.data, error: r.error };
  },

  // إرسال مهمة: الخادم يرجع فوراً 202 مع job بحالة running
  async submitJob(employeeId, task) {
    if (!this.hasToken()) {
      return { ok: false, status: 401,
               error: 'التطبيق لسا مو مربوط بالخادم — روح للإعدادات واربطو بكود الربط.' };
    }
    const r = await this.request('/api/' + encodeURIComponent(employeeId), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { task: task }
    });
    if (!r.ok) return r;
    const job = r.data.job;
    if (job && job.id) return { ok: true, status: r.status, job: job };
    // توافق احتياطي لو ردّ خادم أقدم بنتيجة فورية بدون job
    if (r.data.result != null) {
      return { ok: true, status: r.status, job: {
        id: 'local-' + Date.now(), employee: employeeId, task: task,
        status: 'done', created_at: Math.floor(Date.now() / 1000),
        finished_at: Math.floor(Date.now() / 1000), result: r.data.result, error: null
      } };
    }
    return { ok: false, status: r.status,
             error: 'الخادم رد بدون ما ينشئ مهمة — ما انحسبت المهمة مشتغلة.' };
  },

  async listJobs() {
    if (!this.hasToken()) {
      return { ok: false, status: 401,
               error: 'التطبيق لسا مو مربوط بالخادم — اربطو من الإعدادات لتشوف المهام.' };
    }
    const r = await this.request('/api/jobs');
    if (!r.ok) return r;
    const jobs = Array.isArray(r.data.jobs) ? r.data.jobs : [];
    return { ok: true, status: r.status, jobs: jobs };
  },

  async getJob(id) {
    const r = await this.request('/api/jobs/' + encodeURIComponent(id), { timeout: 10000 });
    if (!r.ok) return r;
    if (!r.data.job) return { ok: false, status: r.status, error: 'الخادم ما رجّع بيانات المهمة.' };
    return { ok: true, status: r.status, job: r.data.job };
  }
};

/* ================= نسخة محلية احتياطية للعرض ================= */
// للعرض فقط عند تعذّر الوصول للخادم — مصدر الحقيقة دائماً الخادم.
const JobsCache = {
  KEY: 'companyJobsCacheV1',
  MAX: 30,
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  },
  save(jobs) {
    let list = (jobs || []).slice(0, this.MAX);
    while (list.length) {
      try {
        localStorage.setItem(this.KEY, JSON.stringify(list));
        return;
      } catch (e) {
        list = list.slice(0, Math.floor(list.length / 2)); // مساحة ممتلئة: قلّص
      }
    }
  },
  merge(jobs) {
    // دمج حسب id مع تفضيل نسخة الخادم الأحدث، وترتيب الأحدث أولاً
    const byId = {};
    this.load().forEach(function (j) { if (j && j.id) byId[j.id] = j; });
    (jobs || []).forEach(function (j) { if (j && j.id) byId[j.id] = j; });
    const merged = Object.keys(byId).map(function (k) { return byId[k]; })
      .sort(function (a, b) { return (epochToMs(b.created_at) || 0) - (epochToMs(a.created_at) || 0); });
    this.save(merged);
    return merged;
  },
  upsert(job) { return this.merge([job]); },
  replace(jobs) {
    // قائمة خادم ناجحة = مصدر الحقيقة؛ الكاش بيصير نسختها (لا مهام شبحية قديمة)
    const list = (jobs || []).slice();
    this.save(list);
    return list;
  }
};

/* ================= عرض المهام ================= */
const STATUS_META = {
  running: { label: 'جارية', cls: 'running' },
  done: { label: 'تمت', cls: 'done' },
  failed: { label: 'فشلت', cls: 'failed' }
};

function resultText(job) {
  const r = job && job.result;
  if (r == null) return '';
  if (typeof r === 'string') return r;
  if (typeof r.text === 'string' && r.text.trim()) return r.text;
  return '';
}
function resultDetails(job) {
  // تفاصيل قابلة للطي: كل حقول النتيجة ما عدا النص الرئيسي
  const r = job && job.result;
  if (!r || typeof r !== 'object') return '';
  const copy = {};
  Object.keys(r).forEach(function (k) { if (k !== 'text' && k !== 'files' && k !== 'employee_result') copy[k] = r[k]; });
  if (!Object.keys(copy).length) return '';
  try { return JSON.stringify(copy, null, 2); } catch (e) { return ''; }
}

function jobCardHTML(job, opts) {
  opts = opts || {};
  const emp = EMP_BY_ID[job.employee] || { name: job.employee || 'موظف', icon: 'office', hue: '#0e7490', hue2: '#155e75' };
  const meta = STATUS_META[job.status] || { label: job.status || 'غير معروفة', cls: 'running' };
  const expanded = opts.expanded !== false;
  let h = '<article class="job ' + meta.cls + '" data-job-id="' + esc(job.id) + '">';
  h += '<div class="job-top">';
  if (opts.showEmployee) {
    h += '<span class="job-emp"><span class="mini-avatar" style="--hue:' + emp.hue + ';--hue2:' + emp.hue2 + '">' +
         icon(emp.icon) + '</span>' + esc(emp.name) + '</span>';
  }
  h += '<span class="pill ' + meta.cls + '">' +
       (job.status === 'running' ? '<span class="spinner"></span>' : '') + esc(meta.label) + '</span>';
  h += '<span class="job-time">' + esc(fmtTime(job.created_at)) + '</span></div>';
  h += '<p class="job-task">' + esc(job.task || '') + '</p>';

  const metaBits = [];
  if (job.status === 'running') {
    const since = runningFor(job);
    metaBits.push('بلّشت من ' + (since || 'لحظات') + ' — فيك تطلع وترجع، النتيجة بتنحفظ عند الخادم');
  } else if (job.elapsed_ms != null && fmtElapsed(job.elapsed_ms)) {
    metaBits.push('أخدت ' + fmtElapsed(job.elapsed_ms));
  }
  if (metaBits.length) h += '<div class="job-meta">' + esc(metaBits.join(' · ')) + '</div>';

  if (job.status === 'running') {
    h += '<div class="job-wait"><span class="spinner dark"></span>الموظف عم يشتغل على مهمتك… عم حدّث الحالة تلقائياً.</div>';
  } else if (job.status === 'failed') {
    h += '<div class="job-error">❌ ' + esc(job.error || 'فشلت المهمة بدون سبب مذكور من الخادم.') + '</div>';
  } else if (job.status === 'done') {
    const text = resultText(job);
    if (text && expanded) {
      h += '<div class="job-result">' + esc(text) + '</div>';
    } else if (text) {
      h += '<details class="more" data-key="res"><summary>عرض النتيجة</summary>' +
           '<div class="job-result">' + esc(text) + '</div></details>';
    } else {
      h += '<div class="job-wait">وصلت نتيجة من الخادم بدون نص رئيسي — شوف التفاصيل تحت.</div>';
    }
  }
  const files = (job.result && job.result.files) || [];
  if (files.length) {
    h += '<div class="job-files">' + files.map(function (f) {
      return '<button type="button" class="file-btn" data-download="' + esc(f.download || '') +
        '" data-name="' + esc(f.name || 'file') + '">⬇ ' + esc(f.name || 'ملف النتيجة') + '</button>';
    }).join('') + '</div>';
  }
  const details = resultDetails(job);
  if (details) {
    h += '<details class="more" data-key="det"><summary>تفاصيل النتيجة</summary><pre>' +
         esc(details) + '</pre></details>';
  }
  h += '</article>';
  return h;
}

async function downloadResultFile(btn) {
  const path = btn.getAttribute('data-download'); if (!path) return;
  btn.disabled = true;
  try {
    const res = await fetch(CompanyAPI.getBackend() + path,
      { headers: { 'Authorization': 'Bearer ' + CompanyAPI.getToken() } });
    if (!res.ok) throw new Error('download failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = btn.getAttribute('data-name') || 'result';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  } catch (e) { btn.textContent = 'تعذّر التنزيل — جرّب مجدداً'; }
  btn.disabled = false;
}
document.addEventListener('click', function (ev) {
  const btn = ev.target.closest && ev.target.closest('[data-download]');
  if (btn) downloadResultFile(btn);
});
function renderJobs(container, jobs, opts) {
  opts = opts || {};
  if (!jobs.length) {
    container.innerHTML = '<div class="empty">' + esc(opts.emptyText || 'لسا ما في مهام.') + '</div>';
    return;
  }
  container.innerHTML = jobs.map(function (job, i) {
    return jobCardHTML(job, { showEmployee: opts.showEmployee, expanded: i === 0 });
  }).join('');
}

// تحديث بطاقة وحدة بمكانها بدون ما نطوي تفاصيل فتحها المستخدم
function updateJobCard(container, job, opts) {
  const el = container.querySelector('[data-job-id="' + CSS.escape(String(job.id)) + '"]');
  if (!el) return false;
  const openKeys = Array.prototype.map.call(
    el.querySelectorAll('details[open]'),
    function (d) { return d.getAttribute('data-key'); });
  const expanded = !el.previousElementSibling;
  const tmp = document.createElement('div');
  tmp.innerHTML = jobCardHTML(job, { showEmployee: opts && opts.showEmployee, expanded: expanded });
  const fresh = tmp.firstChild;
  openKeys.forEach(function (k) {
    const d = fresh.querySelector('details[data-key="' + k + '"]');
    if (d) d.setAttribute('open', '');
  });
  el.replaceWith(fresh);
  return true;
}

/* ================= استطلاع مهمة جارية ================= */
// يستطلع GET /api/jobs/<id> كل ثانيتين حتى done/failed.
// أخطاء الشبكة المؤقتة ما بتوقف الاستطلاع ولا بتغيّر حالة المهمة.
const pollers = {};
function pollJob(jobId, onUpdate) {
  if (pollers[jobId]) return pollers[jobId];
  let stopped = false;
  let failures = 0;
  const startedAt = Date.now();
  const MAX_MS = 30 * 60 * 1000;
  function stop() { stopped = true; delete pollers[jobId]; }
  async function tick() {
    if (stopped) return;
    const r = await CompanyAPI.getJob(jobId);
    if (stopped) return;
    if (r.ok) {
      failures = 0;
      JobsCache.upsert(r.job);
      onUpdate(r.job, null);
      if (r.job.status === 'done' || r.job.status === 'failed') { stop(); return; }
    } else {
      failures++;
      onUpdate(null, r.error);
      if (r.status === 401 || r.status === 404) { stop(); return; }
    }
    if (Date.now() - startedAt > MAX_MS) {
      onUpdate(null, 'المهمة لسا جارية عند الخادم من زمان — حدّث الصفحة لاحقاً لتشوف نتيجتها.');
      stop();
      return;
    }
    setTimeout(tick, 2000);
  }
  setTimeout(tick, 2000);
  pollers[jobId] = stop;
  return stop;
}

/* ================= عناصر واجهة مشتركة ================= */
function topbarHTML(active, prefix) {
  prefix = prefix || '';
  return '<header class="topbar"><div class="topbar-in">' +
    '<a class="logo" href="' + prefix + 'index.html" aria-label="الرئيسية">' + icon('building') + '</a>' +
    '<div class="brand"><b>شركة جعفر</b><span>10 موظفين AI — وانت المدير التنفيذي</span></div>' +
    '<span class="server-pill" id="serverPill"><span class="dot pulse"></span>عم نتحقق…</span>' +
    '</div></header>';
}
function bottomNavHTML(active, prefix) {
  prefix = prefix || '';
  function item(key, href, ic, label) {
    return '<a href="' + href + '"' + (active === key ? ' class="active"' : '') + '>' +
      icon(ic) + '<span>' + label + '</span></a>';
  }
  return '<nav class="bottom-nav"><div class="bottom-nav-in">' +
    item('home', prefix + 'index.html', 'home', 'الرئيسية') +
    item('office', prefix + 'office.html', 'office', 'المكتب 3D') +
    item('settings', prefix + 'settings.html', 'gear', 'الإعدادات') +
    '</div></nav>';
}
function setServerPill(state, label) {
  const pill = document.getElementById('serverPill');
  if (!pill) return;
  const dotCls = state === 'ok' ? 'ok' : state === 'bad' ? 'bad' : state === 'warn' ? 'warn' : 'pulse';
  pill.innerHTML = '<span class="dot ' + dotCls + '"></span>' + esc(label);
}
// فحص حي للخادم: health مفتوح + status بالرمز إن وُجد. يرجع خريطة جاهزية أو null
async function checkServer() {
  const health = await CompanyAPI.health();
  if (!health.ok) {
    setServerPill('bad', 'الخادم ما بيرد');
    return { reachable: false, readiness: null };
  }
  if (!CompanyAPI.hasToken()) {
    setServerPill('warn', 'الخادم شغال — لسا ما ارتبط التطبيق');
    return { reachable: true, readiness: null, noToken: true };
  }
  const st = await CompanyAPI.status();
  if (!st.ok) {
    setServerPill('warn', st.status === 401 ? 'الرمز مرفوض' : 'تعذّر فحص الجاهزية');
    return { reachable: true, readiness: null, statusError: st.error };
  }
  setServerPill('ok', 'الخادم متصل');
  const employees = (st.data && st.data.result && st.data.result.employees) ||
                    (st.data && st.data.employees) || [];
  const readiness = {};
  employees.forEach(function (e) { if (e && e.id) readiness[e.id] = e; });
  return { reachable: true, readiness: readiness };
}
function readinessHTML(info) {
  if (!info) return '<span class="dot"></span>الجاهزية غير معروفة بعد';
  if (info.ready) return '<span class="dot ok"></span>جاهز للشغل';
  return '<span class="dot warn"></span>' + esc(info.note || 'مو جاهز بالكامل حالياً');
}
function noTokenBanner(prefix) {
  if (CompanyAPI.hasToken()) return '';
  return '<div class="banner warn"><b>التطبيق لسا مو مربوط بالخادم.</b> ' +
    'المهام ما بتشتغل بدون ربط — روح <a href="' + prefix + 'settings.html">للإعدادات</a> ' +
    'وحط كود الربط اللي بيولّدو زعبور.</div>';
}

/* ================= الصفحة الرئيسية ================= */
async function initHomePage() {
  document.body.insertAdjacentHTML('afterbegin', topbarHTML('home', ''));
  document.body.insertAdjacentHTML('beforeend', bottomNavHTML('home', ''));

  const grid = document.getElementById('empGrid');
  const jobsBox = document.getElementById('recentJobs');
  const bannerBox = document.getElementById('banner');
  bannerBox.innerHTML = noTokenBanner('');

  grid.innerHTML = EMPLOYEES.map(function (e) {
    return '<a class="emp-card" href="employees/' + e.page + '" data-emp="' + e.id +
      '" style="--hue:' + e.hue + ';--hue2:' + e.hue2 + '">' +
      '<span class="busy-badge" hidden>عندو مهمة جارية</span>' +
      '<span class="avatar">' + icon(e.icon) + '</span>' +
      '<h3>' + esc(e.name) + '</h3>' +
      '<div class="tool">' + esc(e.tool) + '</div>' +
      '<p class="desc">' + esc(e.desc) + '</p>' +
      '<div class="ready-row" data-ready><span class="dot pulse"></span>عم نتحقق من الجاهزية…</div>' +
      '</a>';
  }).join('');

  let currentJobs = JobsCache.load();
  let listPollTimer = null;

  function paintJobs(fromCache, errorMsg) {
    const note = document.getElementById('jobsNote');
    if (fromCache && currentJobs.length) {
      note.textContent = '⚠️ ' + (errorMsg || 'تعذّر الوصول للخادم') +
        ' — هاي آخر نسخة محفوظة محلياً للعرض فقط.';
      note.hidden = false;
    } else if (errorMsg && !currentJobs.length) {
      note.textContent = '';
      note.hidden = true;
      jobsBox.innerHTML = '<div class="empty">❌ ' + esc(errorMsg) + '</div>';
      paintStats(null);
      paintBusy();
      return;
    } else {
      note.hidden = true;
    }
    renderJobs(jobsBox, currentJobs.slice(0, 8), {
      showEmployee: true,
      emptyText: CompanyAPI.hasToken()
        ? 'لسا ما في مهام — افتح أي موظف وكلّفو بأول مهمة.'
        : 'اربط التطبيق بالخادم من الإعدادات لتظهر مهامك هون.'
    });
    paintStats(currentJobs);
    paintBusy();
  }
  function paintBusy() {
    const busy = {};
    currentJobs.forEach(function (j) { if (j.status === 'running') busy[j.employee] = true; });
    grid.querySelectorAll('[data-emp]').forEach(function (card) {
      const badge = card.querySelector('.busy-badge');
      if (badge) badge.hidden = !busy[card.getAttribute('data-emp')];
    });
  }
  function paintStats(jobs) {
    const running = jobs ? jobs.filter(function (j) { return j.status === 'running'; }).length : 0;
    document.getElementById('statRunning').textContent = jobs ? String(running) : '—';
    document.getElementById('statJobs').textContent = jobs ? String(jobs.length) : '—';
  }
  function scheduleListPoll() {
    if (listPollTimer) { clearTimeout(listPollTimer); listPollTimer = null; }
    if (!currentJobs.some(function (j) { return j.status === 'running'; })) return;
    listPollTimer = setTimeout(async function () {
      const r = await CompanyAPI.listJobs();
      if (r.ok) {
        currentJobs = JobsCache.replace(r.jobs);
        paintJobs(false);
      }
      scheduleListPoll();
    }, 2000);
  }

  async function refresh() {
    const server = await checkServer();
    if (server.readiness) {
      let readyCount = 0;
      EMPLOYEES.forEach(function (e) {
        const info = server.readiness[e.id];
        if (info && info.ready) readyCount++;
        const row = grid.querySelector('[data-emp="' + e.id + '"] [data-ready]');
        if (row) row.innerHTML = readinessHTML(info);
      });
      document.getElementById('statReady').textContent = readyCount + '/10';
    } else {
      document.getElementById('statReady').textContent = '—';
      grid.querySelectorAll('[data-ready]').forEach(function (row) {
        row.innerHTML = readinessHTML(null);
      });
      if (server.statusError) {
        bannerBox.innerHTML = '<div class="banner err"><b>تعذّر فحص جاهزية الموظفين:</b> ' +
          esc(server.statusError) + '</div>' + noTokenBanner('');
      }
    }
    if (!CompanyAPI.hasToken()) { paintJobs(true, 'التطبيق مو مربوط بالخادم بعد'); return; }
    const r = await CompanyAPI.listJobs();
    if (r.ok) {
      currentJobs = JobsCache.replace(r.jobs);
      paintJobs(false);
      scheduleListPoll();
    } else {
      paintJobs(true, r.error);
    }
  }

  // عرض النسخة المحلية فوراً ريثما يرد الخادم
  if (currentJobs.length) paintJobs(true, 'عم نحدّث من الخادم…');
  document.getElementById('refreshBtn').addEventListener('click', refresh);
  refresh();
  setInterval(checkServer, 30000);
}

/* ================= صفحة موظف ================= */
async function initEmployeePage() {
  const emp = EMP_BY_ID[document.body.getAttribute('data-employee')];
  if (!emp) return;
  document.title = emp.name + ' — شركة جعفر';
  document.body.insertAdjacentHTML('afterbegin', topbarHTML('', '../'));
  document.body.insertAdjacentHTML('beforeend', bottomNavHTML('', '../'));

  document.getElementById('empHead').innerHTML =
    '<span class="avatar lg" style="--hue:' + emp.hue + ';--hue2:' + emp.hue2 + '">' + icon(emp.icon) + '</span>' +
    '<div><h1>' + esc(emp.name) + '</h1>' +
    '<div class="tool">' + esc(emp.tool) + ' · /api/' + esc(emp.id) + '</div>' +
    '<div class="ready-row" id="empReady" style="margin-top:4px"><span class="dot pulse"></span>عم نتحقق من الجاهزية…</div></div>';

  document.getElementById('empAbout').innerHTML =
    '<h2>شو بيشتغل ' + esc(emp.name) + '؟</h2><p>' + esc(emp.desc) + '</p>' +
    '<ul class="limits">' + emp.limits.map(function (l) {
      return '<li><b>حدّو:</b> ' + esc(l) + '</li>';
    }).join('') + '</ul>';

  const taskInput = document.getElementById('task');
  taskInput.placeholder = emp.placeholder;
  const chips = document.getElementById('chips');
  chips.innerHTML = emp.examples.map(function (ex) {
    return '<button type="button" class="chip">' + esc(ex) + '</button>';
  }).join('');
  chips.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      taskInput.value = chip.textContent;
      taskInput.focus();
    });
  });

  if (emp.id === 'design') {
    document.getElementById('empExtra').innerHTML =
      '<a class="btn ghost" href="../landing-roqan.html">معاينة صفحة روقان المحلية</a>' +
      '<a class="btn ghost" href="../landing-suqya.html">معاينة صفحة سُقيا المحلية</a>';
  }
  if (emp.id === 'office') {
    document.getElementById('empExtra').innerHTML =
      '<a class="btn" href="../office.html">' + icon('office') + 'افتح المكتب ثلاثي الأبعاد — حالة حية</a>';
  }
  document.getElementById('banner').innerHTML = noTokenBanner('../');

  const jobsBox = document.getElementById('empJobs');
  const note = document.getElementById('jobsNote');
  const msg = document.getElementById('runMsg');
  const runBtn = document.getElementById('run');
  let myJobs = JobsCache.load().filter(function (j) { return j.employee === emp.id; });

  function paint(fromCache, errorMsg) {
    if (fromCache && myJobs.length) {
      note.textContent = '⚠️ ' + (errorMsg || 'تعذّر الوصول للخادم') +
        ' — هاي آخر نسخة محفوظة محلياً للعرض فقط.';
      note.hidden = false;
    } else if (errorMsg && !myJobs.length) {
      note.hidden = true;
      jobsBox.innerHTML = '<div class="empty">❌ ' + esc(errorMsg) + '</div>';
      return;
    } else {
      note.hidden = true;
    }
    renderJobs(jobsBox, myJobs.slice(0, 5), {
      showEmployee: false,
      emptyText: 'لسا ما كلّفت ' + emp.name + ' بأي مهمة — اكتب مهمة فوق وكبس تشغيل.'
    });
  }

  function watchJob(job) {
    if (!job || job.status !== 'running') return;
    pollJob(job.id, function (updated, err) {
      if (updated) {
        const i = myJobs.findIndex(function (j) { return j.id === updated.id; });
        if (i >= 0) myJobs[i] = updated; else myJobs.unshift(updated);
        note.hidden = true;
        if (!updateJobCard(jobsBox, updated, { showEmployee: false })) paint(false);
        if (updated.status === 'done') {
          msg.className = 'msg ok';
          msg.textContent = '✅ خلصت المهمة — النتيجة تحت.';
        } else if (updated.status === 'failed') {
          msg.className = 'msg err';
          msg.textContent = '❌ فشلت المهمة — السبب مكتوب ببطاقتها تحت.';
        }
      } else if (err) {
        msg.className = 'msg warn';
        msg.textContent = '⚠️ ' + err + ' (المهمة ممكن تكون لسا جارية عند الخادم)';
      }
    });
  }

  async function loadHistory() {
    const server = await checkServer();
    const readyRow = document.getElementById('empReady');
    if (server.readiness) {
      readyRow.innerHTML = readinessHTML(server.readiness[emp.id]);
    } else {
      readyRow.innerHTML = readinessHTML(null);
    }
    if (!CompanyAPI.hasToken()) { paint(true, 'التطبيق مو مربوط بالخادم بعد'); return; }
    const r = await CompanyAPI.listJobs();
    if (r.ok) {
      const all = JobsCache.replace(r.jobs);
      myJobs = all.filter(function (j) { return j.employee === emp.id; });
      paint(false);
      // متابعة أي مهمة جارية تلقائياً حتى لو طلع المستخدم ورجع
      myJobs.forEach(watchJob);
    } else {
      paint(true, r.error);
    }
  }

  runBtn.addEventListener('click', async function () {
    const task = taskInput.value.trim();
    if (!task) {
      msg.className = 'msg err';
      msg.textContent = 'اكتب المهمة أولاً.';
      taskInput.focus();
      return;
    }
    runBtn.disabled = true;
    runBtn.innerHTML = '<span class="spinner"></span>عم ابعت المهمة للخادم…';
    msg.className = 'msg';
    msg.textContent = '';
    const r = await CompanyAPI.submitJob(emp.id, task);
    runBtn.disabled = false;
    runBtn.innerHTML = icon('play') + 'تشغيل المهمة';
    if (!r.ok) {
      msg.className = 'msg err';
      msg.textContent = '❌ ما انبعتت المهمة: ' + r.error;
      return;
    }
    // الخادم أنشأ المهمة فعلياً — نعرضها بحالتها الحقيقية ونستطلعها
    JobsCache.upsert(r.job);
    myJobs = [r.job].concat(myJobs.filter(function (j) { return j.id !== r.job.id; }));
    paint(false);
    taskInput.value = '';
    if (r.job.status === 'running') {
      msg.className = 'msg warn';
      msg.textContent = '⏳ انبعتت المهمة و' + emp.name + ' عم يشتغل عليها — فيك تطلع وترجع، النتيجة بتنحفظ.';
      watchJob(r.job);
    } else if (r.job.status === 'done') {
      msg.className = 'msg ok';
      msg.textContent = '✅ خلصت المهمة — النتيجة تحت.';
    } else if (r.job.status === 'failed') {
      msg.className = 'msg err';
      msg.textContent = '❌ فشلت المهمة — السبب ببطاقتها تحت.';
    }
    jobsBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if (myJobs.length) paint(true, 'عم نحدّث من الخادم…');
  loadHistory();
}

/* ================= إقلاع ================= */
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    const page = document.body && document.body.getAttribute('data-page');
    if (page === 'home') initHomePage();
    else if (page === 'employee') initEmployeePage();
    else if (page === 'settings') {
      document.body.insertAdjacentHTML('afterbegin', topbarHTML('settings', ''));
      document.body.insertAdjacentHTML('beforeend', bottomNavHTML('settings', ''));
      checkServer();
    }
  });
}
// للفحص الآلي خارج المتصفح فقط
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CompanyAPI, JobsCache, EMPLOYEES, esc, epochToMs, fmtElapsed, resultText, jobCardHTML };
}
