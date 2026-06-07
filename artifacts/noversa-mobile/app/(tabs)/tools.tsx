import React, { useMemo, useState } from "react";
import type { ComponentProps } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

type FeatherName = ComponentProps<typeof Feather>["name"];

const TOOL_GRADIENTS = {
  brand:   ["#745BF1", "#BF5BF1"] as const,
  blue:    ["#3B82F6", "#6366F1"] as const,
  amber:   ["#F59E0B", "#EF4444"] as const,
  green:   ["#10B981", "#059669"] as const,
  gold:    ["#F59E0B", "#D97706"] as const,
  violet:  ["#8B5CF6", "#7C3AED"] as const,
  cyan:    ["#06B6D4", "#0891B2"] as const,
  red:     ["#EF4444", "#DC2626"] as const,
  cobalt:  ["#3B82F6", "#2563EB"] as const,
  teal:    ["#10B981", "#14B8A6"] as const,
  orange:  ["#F97316", "#EA580C"] as const,
  rose:    ["#F43F5E", "#E11D48"] as const,
  pink:    ["#EC4899", "#DB2777"] as const,
  indigo:  ["#6366F1", "#4F46E5"] as const,
  sky:     ["#0EA5E9", "#0284C7"] as const,
  lime:    ["#84CC16", "#65A30D"] as const,
  fuchsia: ["#D946EF", "#C026D3"] as const,
  slate:   ["#64748B", "#475569"] as const,
};

type CategoryId = "organize" | "convert-pdf" | "convert-office" | "security" | "image" | "advanced";

interface Category {
  id: CategoryId;
  label: string;
  icon: FeatherName;
}

const CATEGORIES: Category[] = [
  { id: "organize",       label: "Organize",   icon: "layers" },
  { id: "convert-pdf",    label: "PDF",        icon: "refresh-cw" },
  { id: "convert-office", label: "Office",     icon: "briefcase" },
  { id: "security",       label: "Security",   icon: "shield" },
  { id: "image",          label: "Images",     icon: "image" },
  { id: "advanced",       label: "Advanced",   icon: "zap" },
];

interface Tool {
  id: string;
  name: string;
  description: string;
  icon: FeatherName;
  prompt: string;
  gradient: readonly [string, string];
  category: CategoryId;
}

const TOOLS: Tool[] = [
  // ── Organize ──────────────────────────────────────────────────────────────
  { id: "merge_pdf",      name: "Merge PDFs",      description: "Combine multiple PDFs into one",        icon: "git-merge",   prompt: "I'd like to merge multiple PDF files into one.",            gradient: TOOL_GRADIENTS.blue,    category: "organize" },
  { id: "split_pdf",      name: "Split PDF",       description: "Split a PDF into separate files",       icon: "scissors",    prompt: "I'd like to split a PDF into separate files.",              gradient: TOOL_GRADIENTS.amber,   category: "organize" },
  { id: "rotate_pdf",     name: "Rotate PDF",      description: "Rotate pages to the correct orientation", icon: "rotate-cw", prompt: "I'd like to rotate pages in a PDF.",                        gradient: TOOL_GRADIENTS.violet,  category: "organize" },
  { id: "extract_pages",  name: "Extract Pages",   description: "Pull out specific pages from a PDF",    icon: "copy",        prompt: "I'd like to extract specific pages from a PDF.",            gradient: TOOL_GRADIENTS.cyan,    category: "organize" },
  { id: "delete_pages",   name: "Delete Pages",    description: "Remove unwanted pages from a PDF",      icon: "trash-2",     prompt: "I'd like to delete specific pages from a PDF.",             gradient: TOOL_GRADIENTS.red,     category: "organize" },
  { id: "compress_pdf",   name: "Compress PDF",    description: "Reduce file size while keeping quality",icon: "minimize-2",  prompt: "I'd like to compress a PDF to reduce its file size.",       gradient: TOOL_GRADIENTS.brand,   category: "organize" },

  // ── Convert — PDF ─────────────────────────────────────────────────────────
  { id: "pdf_to_word",    name: "PDF to Word",     description: "Convert PDF to an editable DOCX file",  icon: "file-text",   prompt: "Convert my PDF to a Word document.",                        gradient: TOOL_GRADIENTS.indigo,  category: "convert-pdf" },
  { id: "pdf_to_jpg",     name: "PDF to JPG",      description: "Convert each PDF page to a JPG image",  icon: "image",       prompt: "Convert my PDF pages to JPG images.",                       gradient: TOOL_GRADIENTS.rose,    category: "convert-pdf" },
  { id: "pdf_to_png",     name: "PDF to PNG",      description: "Convert each PDF page to a PNG image",  icon: "image",       prompt: "Convert my PDF pages to PNG images.",                       gradient: TOOL_GRADIENTS.pink,    category: "convert-pdf" },
  { id: "word_to_pdf",    name: "Word to PDF",     description: "Convert DOC/DOCX to PDF",               icon: "file-text",   prompt: "Convert my Word document to PDF.",                          gradient: TOOL_GRADIENTS.sky,     category: "convert-pdf" },
  { id: "images_to_pdf",  name: "Images to PDF",   description: "Merge multiple images into one PDF",    icon: "image",       prompt: "Merge my images into a single PDF.",                        gradient: TOOL_GRADIENTS.fuchsia, category: "convert-pdf" },

  // ── Convert — Office ──────────────────────────────────────────────────────
  { id: "powerpoint_to_pdf", name: "PowerPoint to PDF", description: "Convert PPTX presentation to PDF",    icon: "monitor",  prompt: "Convert my PowerPoint to PDF.",                            gradient: TOOL_GRADIENTS.orange,  category: "convert-office" },
  { id: "powerpoint_to_png", name: "PowerPoint to PNG", description: "Export each slide as a PNG image",    icon: "image",    prompt: "Convert my PowerPoint slides to PNG images.",              gradient: TOOL_GRADIENTS.rose,    category: "convert-office" },
  { id: "excel_to_pdf",      name: "Excel to PDF",      description: "Convert XLSX spreadsheet to PDF",     icon: "grid",     prompt: "Convert my Excel spreadsheet to PDF.",                     gradient: TOOL_GRADIENTS.green,   category: "convert-office" },
  { id: "excel_to_csv",      name: "Excel to CSV",      description: "Export each sheet to a CSV file",     icon: "grid",     prompt: "Convert my Excel file to CSV.",                            gradient: TOOL_GRADIENTS.teal,    category: "convert-office" },
  { id: "word_to_text",      name: "Word to Text",      description: "Extract plain text from DOC/DOCX",    icon: "type",     prompt: "Convert my Word document to plain text.",                  gradient: TOOL_GRADIENTS.slate,   category: "convert-office" },

  // ── Security & Edit ───────────────────────────────────────────────────────
  { id: "protect_pdf",    name: "Protect PDF",     description: "Add password protection to a PDF",      icon: "lock",        prompt: "I'd like to add password protection to a PDF.",             gradient: TOOL_GRADIENTS.green,   category: "security" },
  { id: "unlock_pdf",     name: "Unlock PDF",      description: "Remove password from a protected PDF",  icon: "unlock",      prompt: "I'd like to remove the password from a protected PDF.",    gradient: TOOL_GRADIENTS.gold,    category: "security" },
  { id: "redact_pdf",     name: "Redact PDF",      description: "Black out sensitive text permanently",  icon: "eye-off",     prompt: "Redact sensitive content from my PDF.",                     gradient: TOOL_GRADIENTS.slate,   category: "security" },
  { id: "annotate_pdf",   name: "Annotate PDF",    description: "Highlight words or add annotations",    icon: "edit-3",      prompt: "I'd like to annotate or highlight text in a PDF.",          gradient: TOOL_GRADIENTS.orange,  category: "security" },

  // ── Image Tools ───────────────────────────────────────────────────────────
  { id: "remove_bg",      name: "Remove Background", description: "AI-powered background removal",       icon: "scissors",    prompt: "Remove the background from my image.",                      gradient: TOOL_GRADIENTS.fuchsia, category: "image" },
  { id: "convert_image",  name: "Convert Image",   description: "Convert between PNG, JPG, WebP, GIF",   icon: "layers",      prompt: "Convert my image to a different format.",                   gradient: TOOL_GRADIENTS.indigo,  category: "image" },
  { id: "resize_image",   name: "Resize Image",    description: "Scale image to specific dimensions",    icon: "maximize-2",  prompt: "Resize my image.",                                          gradient: TOOL_GRADIENTS.cyan,    category: "image" },
  { id: "crop_image",     name: "Crop Image",      description: "Trim image to a specific area",         icon: "crop",        prompt: "Crop my image.",                                            gradient: TOOL_GRADIENTS.pink,    category: "image" },

  // ── Advanced ──────────────────────────────────────────────────────────────
  { id: "ai_ocr",         name: "AI OCR (PDF)",    description: "Make scanned PDFs text-searchable",     icon: "search",      prompt: "Extract text from my scanned PDF using OCR.",               gradient: TOOL_GRADIENTS.lime,    category: "advanced" },
  { id: "ocr_image",      name: "OCR Image",       description: "Extract text from any image or photo",  icon: "search",      prompt: "Extract text from my image using OCR.",                     gradient: TOOL_GRADIENTS.sky,     category: "advanced" },
  { id: "watermark_pdf",  name: "Watermark PDF",   description: "Add a text watermark to every page",    icon: "droplet",     prompt: "I'd like to add a watermark to a PDF.",                     gradient: TOOL_GRADIENTS.cobalt,  category: "advanced" },
  { id: "number_pages",   name: "Number Pages",    description: "Add page numbers to a PDF",             icon: "hash",        prompt: "I'd like to add page numbers to a PDF.",                    gradient: TOOL_GRADIENTS.teal,    category: "advanced" },
];

function ToolCard({
  tool,
  onPress,
}: {
  tool: Tool;
  onPress: (tool: Tool) => void;
}) {
  const colors = useColors();

  return (
    <Pressable
      onPress={() => onPress(tool)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <LinearGradient
        colors={tool.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.iconWrap}
      >
        <Feather name={tool.icon} size={20} color="#fff" />
      </LinearGradient>
      <View style={styles.cardText}>
        <Text style={[styles.cardName, { color: colors.foreground }]}>
          {tool.name}
        </Text>
        <Text style={[styles.cardDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
          {tool.description}
        </Text>
      </View>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </Pressable>
  );
}

function CategoryPill({
  category,
  active,
  onPress,
}: {
  category: { id: string; label: string; icon: FeatherName };
  active: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
      {active ? (
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.pill}
        >
          <Feather name={category.icon} size={13} color="#fff" />
          <Text style={[styles.pillText, { color: "#fff" }]}>{category.label}</Text>
        </LinearGradient>
      ) : (
        <View style={[styles.pill, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
          <Feather name={category.icon} size={13} color={colors.mutedForeground} />
          <Text style={[styles.pillText, { color: colors.foreground }]}>{category.label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function ToolsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 50 : insets.bottom + 50;

  const [activeCategory, setActiveCategory] = useState<CategoryId | "all">("all");

  const filteredTools = useMemo(() => {
    if (activeCategory === "all") return TOOLS;
    return TOOLS.filter((t) => t.category === activeCategory);
  }, [activeCategory]);

  const handleToolPress = (tool: Tool) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(tabs)", params: { prompt: tool.prompt } });
  };

  const handleCategoryPress = (id: CategoryId | "all") => {
    Haptics.selectionAsync();
    setActiveCategory(id);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Tools</Text>
        <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
          {TOOLS.length}+ tools — PDF, Office, images & OCR
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
        style={{ flexGrow: 0 }}
      >
        <CategoryPill
          category={{ id: "all", label: `All (${TOOLS.length})`, icon: "grid" }}
          active={activeCategory === "all"}
          onPress={() => handleCategoryPress("all")}
        />
        {CATEGORIES.map((cat) => (
          <CategoryPill
            key={cat.id}
            category={cat}
            active={activeCategory === cat.id}
            onPress={() => handleCategoryPress(cat.id)}
          />
        ))}
      </ScrollView>

      <FlatList
        data={filteredTools}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => (
          <ToolCard tool={item} onPress={handleToolPress} />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: bottomPad }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
  pillRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    flexDirection: "row",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 12.5,
    fontFamily: "Inter_600SemiBold",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardText: { flex: 1, gap: 3 },
  cardName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  cardDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
});
