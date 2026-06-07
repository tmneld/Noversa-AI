import { useRef } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings, Bot } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NoversaSettings {
  displayName: string;
  theme: "dark" | "light" | "high-contrast";
  accentColor: "indigo" | "violet" | "emerald" | "rose" | "blue" | "cyan" | "orange" | "amber";
  fontSize: number;
  fontFamily: string;
  tabSize: 2 | 4;
  wordWrap: boolean;
  lineHeight: "compact" | "normal" | "relaxed";
  autoSave: boolean;
  showMinimap: boolean;
  lineNumbers: "on" | "off" | "relative";
  avatarDataUrl?: string;
}

export const DEFAULT_SETTINGS: NoversaSettings = {
  displayName: "",
  theme: "dark",
  accentColor: "indigo",
  fontSize: 14,
  fontFamily: "'JetBrains Mono', monospace",
  tabSize: 2,
  wordWrap: true,
  lineHeight: "normal",
  autoSave: true,
  showMinimap: false,
  lineNumbers: "on",
  avatarDataUrl: undefined,
};

const SETTINGS_KEY = "noversa-latex-settings";

export function loadSettings(): NoversaSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: NoversaSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export const ACCENT_CSS: Record<NoversaSettings["accentColor"], { "400": string; "500": string; "600": string }> = {
  indigo:  { "400": "#818cf8", "500": "#6366f1", "600": "#4f46e5" },
  violet:  { "400": "#a78bfa", "500": "#8b5cf6", "600": "#7c3aed" },
  emerald: { "400": "#34d399", "500": "#10b981", "600": "#059669" },
  rose:    { "400": "#fb7185", "500": "#f43f5e", "600": "#e11d48" },
  blue:    { "400": "#60a5fa", "500": "#3b82f6", "600": "#2563eb" },
  cyan:    { "400": "#22d3ee", "500": "#06b6d4", "600": "#0891b2" },
  orange:  { "400": "#fb923c", "500": "#f97316", "600": "#ea580c" },
  amber:   { "400": "#fbbf24", "500": "#f59e0b", "600": "#d97706" },
};

export function applyAccentCssVars(accentColor: NoversaSettings["accentColor"]) {
  const accent = ACCENT_CSS[accentColor] ?? ACCENT_CSS.indigo;
  let styleEl = document.getElementById("noversa-accent-vars") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "noversa-accent-vars";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `:root { --accent-400: ${accent["400"]}; --accent-500: ${accent["500"]}; --accent-600: ${accent["600"]}; }`;
}

const ACCENT_COLORS: { value: NoversaSettings["accentColor"]; label: string; hex: string }[] = [
  { value: "indigo",  label: "Indigo",  hex: "#6366f1" },
  { value: "violet",  label: "Violet",  hex: "#8b5cf6" },
  { value: "blue",    label: "Blue",    hex: "#3b82f6" },
  { value: "cyan",    label: "Cyan",    hex: "#06b6d4" },
  { value: "emerald", label: "Emerald", hex: "#10b981" },
  { value: "rose",    label: "Rose",    hex: "#f43f5e" },
  { value: "orange",  label: "Orange",  hex: "#f97316" },
  { value: "amber",   label: "Amber",   hex: "#f59e0b" },
];

const THEMES: { value: NoversaSettings["theme"]; label: string }[] = [
  { value: "dark",           label: "Dark" },
  { value: "light",          label: "Light" },
  { value: "high-contrast",  label: "HC" },
];

const FONT_FAMILIES: { value: string; label: string }[] = [
  { value: "'JetBrains Mono', monospace",  label: "JetBrains Mono" },
  { value: "'Fira Code', monospace",        label: "Fira Code" },
  { value: "'Cascadia Code', monospace",    label: "Cascadia Code" },
  { value: "Consolas, monospace",           label: "Consolas" },
  { value: "'Courier New', monospace",      label: "Courier New" },
  { value: "monospace",                     label: "System Mono" },
];

const LINE_HEIGHTS: { value: NoversaSettings["lineHeight"]; label: string }[] = [
  { value: "compact",  label: "Compact" },
  { value: "normal",   label: "Normal" },
  { value: "relaxed",  label: "Relaxed" },
];

interface SettingsPanelProps {
  settings: NoversaSettings;
  email?: string;
  onSettingsChange: (updated: NoversaSettings) => void;
}

export function SettingsPanel({ settings, email, onSettingsChange }: SettingsPanelProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);

  function update<K extends keyof NoversaSettings>(key: K, value: NoversaSettings[K]) {
    const updated = { ...settings, [key]: value };
    onSettingsChange(updated);
    saveSettings(updated);
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      update("avatarDataUrl", dataUrl);
    };
    reader.readAsDataURL(file);
  }

  const initials = (settings.displayName || email || "?")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-gray-400 hover:text-white"
          title="Settings"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="bg-gray-900 border-gray-700 text-white w-80 overflow-y-auto"
      >
        <SheetHeader className="mb-6">
          <SheetTitle className="text-white text-lg">Settings</SheetTitle>
        </SheetHeader>

        <div className="space-y-8">

          {/* Profile */}
          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
              Profile
            </h3>
            <div className="flex items-center gap-4 mb-4">
              <button
                className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center text-white font-bold text-lg shrink-0 hover:opacity-80 transition-opacity"
                style={{ background: "var(--accent-600, #4f46e5)" }}
                onClick={() => avatarInputRef.current?.click()}
                title="Upload avatar"
              >
                {settings.avatarDataUrl ? (
                  <img
                    src={settings.avatarDataUrl}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <div className="text-xs text-gray-500">Click avatar to upload photo</div>
            </div>
            <div className="space-y-3">
              <div>
                <Label className="text-gray-300 text-xs mb-1 block">Display Name</Label>
                <Input
                  value={settings.displayName}
                  onChange={(e) => update("displayName", e.target.value)}
                  placeholder="Your name"
                  className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500 h-8 text-sm"
                />
              </div>
              <div>
                <Label className="text-gray-300 text-xs mb-1 block">Email</Label>
                <Input
                  value={email ?? ""}
                  readOnly
                  className="bg-gray-800 border-gray-700 text-gray-400 h-8 text-sm cursor-not-allowed"
                />
              </div>
            </div>
          </section>

          {/* Appearance */}
          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
              Appearance
            </h3>
            <div className="space-y-5">

              {/* Theme */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Editor Theme</Label>
                <div className="flex gap-2">
                  {THEMES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => update("theme", t.value)}
                      className={cn(
                        "flex-1 py-1.5 px-2 rounded text-xs border transition-colors",
                        settings.theme === t.value
                          ? "text-white"
                          : "border-gray-700 text-gray-400 hover:border-gray-500"
                      )}
                      style={settings.theme === t.value ? {
                        borderColor: "var(--accent-500)",
                        backgroundColor: "color-mix(in srgb, var(--accent-500) 20%, transparent)"
                      } : {}}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent color */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Accent Color</Label>
                <div className="grid grid-cols-8 gap-1.5">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => update("accentColor", c.value)}
                      title={c.label}
                      className={cn(
                        "w-7 h-7 rounded-full transition-all",
                        settings.accentColor === c.value
                          ? "ring-2 ring-white ring-offset-2 ring-offset-gray-900 scale-110"
                          : "opacity-60 hover:opacity-100"
                      )}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-600 mt-1.5">
                  {ACCENT_COLORS.find(c => c.value === settings.accentColor)?.label}
                </p>
              </div>

              {/* Font size */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">
                  Font Size — {settings.fontSize}px
                </Label>
                <input
                  type="range"
                  min={11}
                  max={22}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) => update("fontSize", Number(e.target.value))}
                  className="w-full"
                  style={{ accentColor: "var(--accent-500)" }}
                />
                <div className="flex justify-between text-xs text-gray-600 mt-1">
                  <span>11</span><span>22</span>
                </div>
              </div>

            </div>
          </section>

          {/* Editor */}
          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
              Editor
            </h3>
            <div className="space-y-5">

              {/* Font family */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Font Family</Label>
                <div className="space-y-1">
                  {FONT_FAMILIES.map((f) => (
                    <button
                      key={f.value}
                      onClick={() => update("fontFamily", f.value)}
                      className={cn(
                        "w-full text-left px-3 py-1.5 rounded text-xs border transition-colors",
                        settings.fontFamily === f.value
                          ? "text-white"
                          : "border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-300"
                      )}
                      style={{
                        fontFamily: f.value,
                        ...(settings.fontFamily === f.value ? {
                          borderColor: "var(--accent-500)",
                          backgroundColor: "color-mix(in srgb, var(--accent-500) 15%, transparent)"
                        } : {})
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab size */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Tab Size</Label>
                <div className="flex gap-2">
                  {([2, 4] as const).map((size) => (
                    <button
                      key={size}
                      onClick={() => update("tabSize", size)}
                      className={cn(
                        "flex-1 py-1.5 rounded text-xs border transition-colors",
                        settings.tabSize === size
                          ? "text-white"
                          : "border-gray-700 text-gray-400 hover:border-gray-500"
                      )}
                      style={settings.tabSize === size ? {
                        borderColor: "var(--accent-500)",
                        backgroundColor: "color-mix(in srgb, var(--accent-500) 20%, transparent)"
                      } : {}}
                    >
                      {size} spaces
                    </button>
                  ))}
                </div>
              </div>

              {/* Line height */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Line Height</Label>
                <div className="flex gap-2">
                  {LINE_HEIGHTS.map((l) => (
                    <button
                      key={l.value}
                      onClick={() => update("lineHeight", l.value)}
                      className={cn(
                        "flex-1 py-1.5 rounded text-xs border transition-colors",
                        settings.lineHeight === l.value
                          ? "text-white"
                          : "border-gray-700 text-gray-400 hover:border-gray-500"
                      )}
                      style={settings.lineHeight === l.value ? {
                        borderColor: "var(--accent-500)",
                        backgroundColor: "color-mix(in srgb, var(--accent-500) 20%, transparent)"
                      } : {}}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-gray-300 text-xs">Word Wrap</Label>
                  <Switch
                    checked={settings.wordWrap}
                    onCheckedChange={(v) => update("wordWrap", v)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-gray-300 text-xs">Show Minimap</Label>
                  <Switch
                    checked={settings.showMinimap ?? false}
                    onCheckedChange={(v) => update("showMinimap", v)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-gray-300 text-xs">Auto-Save</Label>
                  <Switch
                    checked={settings.autoSave}
                    onCheckedChange={(v) => update("autoSave", v)}
                  />
                </div>
              </div>

              {/* Line numbers */}
              <div>
                <Label className="text-gray-300 text-xs mb-2 block">Line Numbers</Label>
                <div className="flex gap-2">
                  {(["on", "relative", "off"] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => update("lineNumbers", v)}
                      className={cn(
                        "flex-1 py-1.5 rounded text-xs border transition-colors capitalize",
                        (settings.lineNumbers ?? "on") === v
                          ? "text-white"
                          : "border-gray-700 text-gray-400 hover:border-gray-500"
                      )}
                      style={(settings.lineNumbers ?? "on") === v ? {
                        borderColor: "var(--accent-500)",
                        backgroundColor: "color-mix(in srgb, var(--accent-500) 20%, transparent)"
                      } : {}}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

            </div>
          </section>

          {/* AI */}
          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
              AI
            </h3>
            <div className="flex items-center gap-3 bg-gray-800 rounded-lg px-4 py-3">
              <Bot className="h-5 w-5 shrink-0" style={{ color: "var(--accent-400, #818cf8)" }} />
              <div>
                <div className="text-sm font-medium text-white">NovaTeX AI</div>
                <div className="text-xs text-gray-500 mt-0.5">gpt-chat-latest · Azure AI Foundry</div>
              </div>
            </div>
          </section>

        </div>
      </SheetContent>
    </Sheet>
  );
}
