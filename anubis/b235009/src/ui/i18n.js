export const STRINGS = {
  ar: {
    title: 'ختم أنوبيس', subtitle: 'SEAL OF ANUBIS',
    play: 'ابدأ الرحلة', options: 'الإعدادات', controls: 'التحكم', film: 'وضع الفيلم',
    back: 'رجوع', resume: 'أكمل', restart: 'من الأول', totitle: 'القائمة الرئيسية',
    quality: 'الجودة', music: 'الموسيقى', sfx: 'المؤثرات', language: 'اللغة', shake: 'اهتزاز الشاشة', touch: 'التحكم باللمس',
    low: 'منخفضة', medium: 'متوسطة', high: 'عالية', ultra: 'فائقة', on: 'مفتوح', off: 'مقفول', auto: 'تلقائي',
    bossName: 'حارس الختم',
    pauseTitle: 'توقف',
    loading: 'بيتحمّل…',
    hintMove: 'التحرك · WASD أو الأصابع',
    hintCombat: 'ضربة خفيفة · تقيلة · دحرجة · صد · جرعة',
    filmState: 'البوت بيلعب',
    controlsTitle: 'التحكم',
    c_move: 'التحرك', c_cam: 'الكاميرا', c_light: 'ضربة خفيفة', c_heavy: 'ضربة تقيلة',
    c_roll: 'دحرجة', c_block: 'صد', c_flask: 'جرعة', c_lock: 'تثبيت الهدف', c_pause: 'توقف', c_debug: 'شاشة خلف الكواليس',
    sub_1: '«الختم اتكسر… ومحدش رجع من هنا»',
    sub_2: '«أنا حارس الختم. محدش يعدّي.»',
    sub_3: '«الظلام… هو اللي بيرد عليك.»',
    sub_4: '«روح في سلام… الختم اتقفل تاني.»',
    victory: 'الختم اتقفل', restartHint: 'اضغط للعب تاني',
    noFlasks: 'مفيش جرعات', exhausted: 'تعبان',
  },
  en: {
    title: 'Seal of Anubis', subtitle: 'SEAL OF ANUBIS',
    play: 'Begin', options: 'Options', controls: 'Controls', film: 'Film mode',
    back: 'Back', resume: 'Resume', restart: 'Restart', totitle: 'Main menu',
    quality: 'Quality', music: 'Music', sfx: 'Effects', language: 'Language', shake: 'Camera shake', touch: 'Touch controls',
    low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', on: 'On', off: 'Off', auto: 'Auto',
    bossName: 'The Seal Keeper',
    pauseTitle: 'Paused',
    loading: 'Loading…',
    hintMove: 'Move · WASD or touch',
    hintCombat: 'Light · Heavy · Roll · Block · Flask',
    filmState: 'bot fight',
    controlsTitle: 'Controls',
    c_move: 'Move', c_cam: 'Camera', c_light: 'Light attack', c_heavy: 'Heavy attack',
    c_roll: 'Roll', c_block: 'Block', c_flask: 'Flask', c_lock: 'Lock on', c_pause: 'Pause', c_debug: 'Behind the scenes',
    sub_1: '"The seal is broken… and nobody has come back."',
    sub_2: '"I am the Seal Keeper. None may pass."',
    sub_3: '"The dark is the only thing that answers you."',
    sub_4: '"Rest now… the seal is closed again."',
    victory: 'The seal is closed', restartHint: 'Tap to play again',
    noFlasks: 'No flasks left', exhausted: 'Exhausted',
  },
};
export class I18n {
  constructor(lang = 'ar') { this.lang = lang; this.listeners = []; }
  t(key) { return (STRINGS[this.lang] && STRINGS[this.lang][key]) || STRINGS.ar[key] || key; }
  set(lang) {
    this.lang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    this.listeners.forEach((f) => f(lang));
  }
  onChange(f) { this.listeners.push(f); }
}
