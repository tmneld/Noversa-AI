import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "ar" | "en" | "fr" | "es";

type TranslationKey =
  | "nav.chat" | "nav.analytics" | "nav.tools" | "nav.history" | "nav.settings"
  | "sidebar.newConversation" | "sidebar.myFiles" | "sidebar.sharedWithMe"
  | "sidebar.personalWorkspace" | "sidebar.newOrg" | "sidebar.loading"
  | "sidebar.logout" | "sidebar.batchProcess"
  | "login.title" | "login.noAccount" | "login.signupLink" | "login.emailLabel"
  | "login.passwordLabel" | "login.submit" | "login.submitting"
  | "login.errorTitle" | "login.errorDesc"
  | "register.title" | "register.hasAccount" | "register.signinLink"
  | "register.nameLabel" | "register.emailLabel" | "register.passwordLabel"
  | "register.namePlaceholder" | "register.passwordPlaceholder"
  | "register.submit" | "register.submitting"
  | "register.errorTitle" | "register.errorDesc"
  | "chat.emptyTitle" | "chat.emptySubtitle" | "chat.placeholder"
  | "chat.dropHere" | "chat.uploading" | "chat.ready" | "chat.send"
  | "chat.greeting"
  | "prompt.compress" | "prompt.protect" | "prompt.merge"
  | "prompt.extract" | "prompt.convert" | "prompt.images"
  | "tab.profile" | "tab.security" | "tab.subscription" | "tab.appearance" | "tab.invoices"
  | "appearance.themeMode" | "appearance.accentColor" | "appearance.preview"
  | "appearance.language" | "appearance.dark" | "appearance.light"
  | "lang.ar" | "lang.en" | "lang.fr" | "lang.es";

type Translations = Record<TranslationKey, string>;

const translations: Record<Language, Translations> = {
  ar: {
    "nav.chat": "المساعد",
    "nav.analytics": "الإحصائيات",
    "nav.tools": "الأدوات",
    "nav.history": "السجل",
    "nav.settings": "الإعدادات",
    "sidebar.newConversation": "محادثة جديدة",
    "sidebar.myFiles": "ملفاتي",
    "sidebar.sharedWithMe": "مشارَك معي",
    "sidebar.personalWorkspace": "مساحة شخصية",
    "sidebar.newOrg": "مؤسسة جديدة",
    "sidebar.loading": "جارٍ تحميل المساحة...",
    "sidebar.logout": "تسجيل الخروج",
    "sidebar.batchProcess": "معالجة دفعية",
    "login.title": "تسجيل الدخول",
    "login.noAccount": "ليس لديك حساب؟",
    "login.signupLink": "أنشئ حساباً مجاناً",
    "login.emailLabel": "البريد الإلكتروني",
    "login.passwordLabel": "كلمة المرور",
    "login.submit": "دخول",
    "login.submitting": "جارٍ تسجيل الدخول...",
    "login.errorTitle": "فشل تسجيل الدخول",
    "login.errorDesc": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    "register.title": "إنشاء حساب جديد",
    "register.hasAccount": "لديك حساب بالفعل؟",
    "register.signinLink": "سجّل الدخول",
    "register.nameLabel": "الاسم الكامل",
    "register.emailLabel": "البريد الإلكتروني",
    "register.passwordLabel": "كلمة المرور",
    "register.namePlaceholder": "محمد أحمد",
    "register.passwordPlaceholder": "•••••••• (٨ أحرف على الأقل)",
    "register.submit": "إنشاء الحساب",
    "register.submitting": "جارٍ إنشاء الحساب...",
    "register.errorTitle": "فشل إنشاء الحساب",
    "register.errorDesc": "حدث خطأ، حاول مرة أخرى",
    "chat.emptyTitle": "كيف أقدر أساعدك اليوم؟",
    "chat.emptySubtitle": "ارفع ملف PDF أو Word وأخبرني بما تريد",
    "chat.placeholder": "اسألني عن ملفاتك...",
    "chat.dropHere": "أفلت الملف هنا",
    "chat.uploading": "جارٍ الرفع…",
    "chat.ready": "جاهز",
    "chat.send": "إرسال",
    "chat.greeting": "مرحباً، {name} 👋",
    "prompt.compress": "اضغط لي الـ PDF",
    "prompt.protect": "حمّل الملف بكلمة مرور",
    "prompt.merge": "ادمج لي ملفين PDF",
    "prompt.extract": "استخرج صفحات معينة",
    "prompt.convert": "حوّل PDF إلى Word",
    "prompt.images": "استخرج الصور من الـ PDF",
    "tab.profile": "الملف الشخصي",
    "tab.security": "الأمان",
    "tab.subscription": "الاشتراك",
    "tab.appearance": "المظهر",
    "tab.invoices": "الفواتير",
    "appearance.themeMode": "وضع السمة",
    "appearance.accentColor": "لون التمييز",
    "appearance.preview": "معاينة",
    "appearance.language": "لغة الواجهة",
    "appearance.dark": "داكن",
    "appearance.light": "فاتح",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.es": "Español",
  },
  en: {
    "nav.chat": "Assistant",
    "nav.analytics": "Analytics",
    "nav.tools": "Tools",
    "nav.history": "History",
    "nav.settings": "Settings",
    "sidebar.newConversation": "New Conversation",
    "sidebar.myFiles": "My Files",
    "sidebar.sharedWithMe": "Shared with me",
    "sidebar.personalWorkspace": "Personal workspace",
    "sidebar.newOrg": "New Organization",
    "sidebar.loading": "Loading workspace...",
    "sidebar.logout": "Log out",
    "sidebar.batchProcess": "Batch Process",
    "login.title": "Sign In",
    "login.noAccount": "Don't have an account?",
    "login.signupLink": "Sign up for free",
    "login.emailLabel": "Email address",
    "login.passwordLabel": "Password",
    "login.submit": "Sign in",
    "login.submitting": "Signing in...",
    "login.errorTitle": "Login failed",
    "login.errorDesc": "Incorrect email or password",
    "register.title": "Create your account",
    "register.hasAccount": "Already have an account?",
    "register.signinLink": "Sign in",
    "register.nameLabel": "Full Name",
    "register.emailLabel": "Email address",
    "register.passwordLabel": "Password",
    "register.namePlaceholder": "John Smith",
    "register.passwordPlaceholder": "•••••••• (at least 8 characters)",
    "register.submit": "Create Account",
    "register.submitting": "Creating account...",
    "register.errorTitle": "Registration failed",
    "register.errorDesc": "Something went wrong, please try again",
    "chat.emptyTitle": "How can I help you today?",
    "chat.emptySubtitle": "Upload a PDF or Word file and tell me what you need",
    "chat.placeholder": "Ask me about your files...",
    "chat.dropHere": "Drop file here",
    "chat.uploading": "Uploading…",
    "chat.ready": "Ready",
    "chat.send": "Send",
    "chat.greeting": "Hello, {name} 👋",
    "prompt.compress": "Compress a PDF",
    "prompt.protect": "Password protect a file",
    "prompt.merge": "Merge two PDFs",
    "prompt.extract": "Extract specific pages",
    "prompt.convert": "Convert PDF to Word",
    "prompt.images": "Extract images from PDF",
    "tab.profile": "Profile",
    "tab.security": "Security",
    "tab.subscription": "Subscription",
    "tab.appearance": "Appearance",
    "tab.invoices": "Invoices",
    "appearance.themeMode": "Theme Mode",
    "appearance.accentColor": "Accent Color",
    "appearance.preview": "Preview",
    "appearance.language": "Interface Language",
    "appearance.dark": "Dark",
    "appearance.light": "Light",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.es": "Español",
  },
  fr: {
    "nav.chat": "Assistant",
    "nav.analytics": "Analytiques",
    "nav.tools": "Outils",
    "nav.history": "Historique",
    "nav.settings": "Paramètres",
    "sidebar.newConversation": "Nouvelle conversation",
    "sidebar.myFiles": "Mes fichiers",
    "sidebar.sharedWithMe": "Partagé avec moi",
    "sidebar.personalWorkspace": "Espace personnel",
    "sidebar.newOrg": "Nouvelle organisation",
    "sidebar.loading": "Chargement de l'espace...",
    "sidebar.logout": "Se déconnecter",
    "sidebar.batchProcess": "Traitement par lot",
    "login.title": "Connexion",
    "login.noAccount": "Pas de compte ?",
    "login.signupLink": "Inscrivez-vous gratuitement",
    "login.emailLabel": "Adresse e-mail",
    "login.passwordLabel": "Mot de passe",
    "login.submit": "Se connecter",
    "login.submitting": "Connexion en cours...",
    "login.errorTitle": "Échec de la connexion",
    "login.errorDesc": "E-mail ou mot de passe incorrect",
    "register.title": "Créez votre compte",
    "register.hasAccount": "Vous avez déjà un compte ?",
    "register.signinLink": "Se connecter",
    "register.nameLabel": "Nom complet",
    "register.emailLabel": "Adresse e-mail",
    "register.passwordLabel": "Mot de passe",
    "register.namePlaceholder": "Jean Dupont",
    "register.passwordPlaceholder": "•••••••• (au moins 8 caractères)",
    "register.submit": "Créer un compte",
    "register.submitting": "Création en cours...",
    "register.errorTitle": "Échec de l'inscription",
    "register.errorDesc": "Une erreur s'est produite, veuillez réessayer",
    "chat.emptyTitle": "Comment puis-je vous aider ?",
    "chat.emptySubtitle": "Téléchargez un fichier PDF ou Word et décrivez votre besoin",
    "chat.placeholder": "Posez-moi une question sur vos fichiers...",
    "chat.dropHere": "Déposez le fichier ici",
    "chat.uploading": "Téléchargement…",
    "chat.ready": "Prêt",
    "chat.send": "Envoyer",
    "chat.greeting": "Bonjour, {name} 👋",
    "prompt.compress": "Compresser un PDF",
    "prompt.protect": "Protéger un fichier par mot de passe",
    "prompt.merge": "Fusionner deux PDFs",
    "prompt.extract": "Extraire des pages spécifiques",
    "prompt.convert": "Convertir PDF en Word",
    "prompt.images": "Extraire les images du PDF",
    "tab.profile": "Profil",
    "tab.security": "Sécurité",
    "tab.subscription": "Abonnement",
    "tab.appearance": "Apparence",
    "tab.invoices": "Factures",
    "appearance.themeMode": "Mode du thème",
    "appearance.accentColor": "Couleur d'accentuation",
    "appearance.preview": "Aperçu",
    "appearance.language": "Langue de l'interface",
    "appearance.dark": "Sombre",
    "appearance.light": "Clair",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.es": "Español",
  },
  es: {
    "nav.chat": "Asistente",
    "nav.analytics": "Analíticas",
    "nav.tools": "Herramientas",
    "nav.history": "Historial",
    "nav.settings": "Configuración",
    "sidebar.newConversation": "Nueva conversación",
    "sidebar.myFiles": "Mis archivos",
    "sidebar.sharedWithMe": "Compartido conmigo",
    "sidebar.personalWorkspace": "Espacio personal",
    "sidebar.newOrg": "Nueva organización",
    "sidebar.loading": "Cargando espacio...",
    "sidebar.logout": "Cerrar sesión",
    "sidebar.batchProcess": "Procesamiento por lotes",
    "login.title": "Iniciar sesión",
    "login.noAccount": "¿No tienes cuenta?",
    "login.signupLink": "Regístrate gratis",
    "login.emailLabel": "Correo electrónico",
    "login.passwordLabel": "Contraseña",
    "login.submit": "Iniciar sesión",
    "login.submitting": "Iniciando sesión...",
    "login.errorTitle": "Error al iniciar sesión",
    "login.errorDesc": "Correo o contraseña incorrectos",
    "register.title": "Crea tu cuenta",
    "register.hasAccount": "¿Ya tienes cuenta?",
    "register.signinLink": "Iniciar sesión",
    "register.nameLabel": "Nombre completo",
    "register.emailLabel": "Correo electrónico",
    "register.passwordLabel": "Contraseña",
    "register.namePlaceholder": "Juan García",
    "register.passwordPlaceholder": "•••••••• (mínimo 8 caracteres)",
    "register.submit": "Crear cuenta",
    "register.submitting": "Creando cuenta...",
    "register.errorTitle": "Error al registrarse",
    "register.errorDesc": "Algo salió mal, por favor inténtalo de nuevo",
    "chat.emptyTitle": "¿Cómo puedo ayudarte hoy?",
    "chat.emptySubtitle": "Sube un archivo PDF o Word y dime qué necesitas",
    "chat.placeholder": "Pregúntame sobre tus archivos...",
    "chat.dropHere": "Suelta el archivo aquí",
    "chat.uploading": "Subiendo…",
    "chat.ready": "Listo",
    "chat.send": "Enviar",
    "chat.greeting": "Hola, {name} 👋",
    "prompt.compress": "Comprimir un PDF",
    "prompt.protect": "Proteger archivo con contraseña",
    "prompt.merge": "Combinar dos PDFs",
    "prompt.extract": "Extraer páginas específicas",
    "prompt.convert": "Convertir PDF a Word",
    "prompt.images": "Extraer imágenes del PDF",
    "tab.profile": "Perfil",
    "tab.security": "Seguridad",
    "tab.subscription": "Suscripción",
    "tab.appearance": "Apariencia",
    "tab.invoices": "Facturas",
    "appearance.themeMode": "Modo de tema",
    "appearance.accentColor": "Color de acento",
    "appearance.preview": "Vista previa",
    "appearance.language": "Idioma de la interfaz",
    "appearance.dark": "Oscuro",
    "appearance.light": "Claro",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.es": "Español",
  },
};

const STORAGE_KEY = "noversa-lang";

interface LanguageContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: TranslationKey) => string;
  dir: "rtl" | "ltr";
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ar" || saved === "en" || saved === "fr" || saved === "es") return saved;
    return "en";
  });

  const setLang = (l: Language) => {
    setLangState(l);
    localStorage.setItem(STORAGE_KEY, l);
  };

  const t = (key: TranslationKey): string => translations[lang][key] ?? key;

  const dir: "rtl" | "ltr" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.setAttribute("dir", dir);
    document.documentElement.setAttribute("lang", lang);
  }, [dir, lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, dir }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
