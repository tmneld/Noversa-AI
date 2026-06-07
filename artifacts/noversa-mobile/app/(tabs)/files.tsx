import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  I18nManager,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  useListFiles,
  useDeleteFile,
  useUpdateFile,
  useSearchFiles,
  useListFolders,
  getSearchFilesQueryKey,
} from "@workspace/api-client-react";
import type { UserFile, Folder } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Swipeable } from "react-native-gesture-handler";
import { useColors } from "@/hooks/useColors";
import { InputModal } from "@/components/InputModal";
import { EmptyState } from "@/components/EmptyState";

const RTL = I18nManager.isRTL;
type FeatherName = ComponentProps<typeof Feather>["name"];

function getErrorMessage(error: unknown, fallback = "An error occurred"): string {
  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    if (e["data"] && typeof e["data"] === "object") {
      const d = e["data"] as Record<string, unknown>;
      if (typeof d["error"] === "string") return d["error"];
    }
    if (typeof e["message"] === "string") return e["message"];
  }
  return fallback;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function getFileIcon(mime: string): FeatherName {
  if (mime === "application/pdf") return "file-text";
  if (mime.startsWith("image/")) return "image";
  if (mime.includes("word") || mime.includes("document")) return "file-text";
  if (mime.includes("excel") || mime.includes("spreadsheet")) return "grid";
  if (mime.includes("powerpoint") || mime.includes("presentation")) return "monitor";
  return "file";
}

function stripHtml(html: string): string {
  return html.replace(/<\/?[^>]+(>|$)/g, "").trim();
}

interface RenameModalState {
  visible: boolean;
  file: UserFile | null;
  values: string[];
}

interface TagModalState {
  visible: boolean;
  file: UserFile | null;
  values: string[];
}

function FileCard({
  file,
  colors,
  selected,
  selecting,
  snippet,
  onRename,
  onDelete,
  onShare,
  onTagAdd,
  onTagRemove,
  onSelect,
}: {
  file: UserFile;
  colors: ReturnType<typeof useColors>;
  selected: boolean;
  selecting: boolean;
  snippet?: string;
  onRename: (file: UserFile) => void;
  onDelete: (file: UserFile) => void;
  onShare: (file: UserFile) => void;
  onTagAdd: (file: UserFile) => void;
  onTagRemove: (file: UserFile, tag: string) => void;
  onSelect: (file: UserFile) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const icon = getFileIcon(file.mimeType ?? "");

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      {selecting && (
        <Pressable
          onPress={() => onSelect(file)}
          style={[
            styles.checkWrap,
            { borderColor: selected ? colors.primary : colors.mutedForeground },
            selected && { backgroundColor: colors.primary },
          ]}
        >
          {selected && <Feather name="check" size={12} color="#fff" />}
        </Pressable>
      )}

      <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
        <Feather name={icon} size={20} color={colors.primary} />
      </View>

      <Pressable
        style={styles.cardContent}
        onPress={selecting ? () => onSelect(file) : undefined}
        onLongPress={selecting ? undefined : () => { Haptics.selectionAsync(); onSelect(file); }}
        delayLongPress={400}
      >
        <Text style={[styles.cardName, { color: colors.foreground }]} numberOfLines={1}>
          {file.displayName ?? file.originalName}
        </Text>
        <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
          {formatBytes(file.sizeBytes)} · {formatDate(file.createdAt)}
        </Text>

        {snippet ? (
          <Text style={[styles.snippetText, { color: colors.mutedForeground }]} numberOfLines={2}>
            {stripHtml(snippet)}
          </Text>
        ) : null}

        <View style={[styles.tagsRow, { flexDirection: RTL ? "row-reverse" : "row" }]}>
          {file.tags.map((tag) => (
            <Pressable
              key={tag}
              style={[styles.tag, { backgroundColor: colors.muted }]}
              onPress={() => !selecting && onTagRemove(file, tag)}
            >
              <Text style={[styles.tagText, { color: colors.mutedForeground }]}>{tag}</Text>
              {!selecting && <Feather name="x" size={10} color={colors.mutedForeground} />}
            </Pressable>
          ))}
          {!selecting && (
            <Pressable
              style={[styles.tagAdd, { borderColor: colors.border }]}
              onPress={() => onTagAdd(file)}
            >
              <Feather name="plus" size={11} color={colors.mutedForeground} />
              <Text style={[styles.tagAddText, { color: colors.mutedForeground }]}>tag</Text>
            </Pressable>
          )}
        </View>
      </Pressable>

      {!selecting && (
        <Pressable
          onPress={() => setMenuOpen((v) => !v)}
          style={({ pressed }) => [styles.moreBtn, { opacity: pressed ? 0.6 : 1 }]}
          hitSlop={10}
        >
          <Feather name="more-vertical" size={18} color={colors.mutedForeground} />
        </Pressable>
      )}

      {menuOpen && !selecting && (
        <View style={[styles.menu, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable style={styles.menuItem} onPress={() => { setMenuOpen(false); onRename(file); }}>
            <Feather name="edit-2" size={15} color={colors.foreground} />
            <Text style={[styles.menuText, { color: colors.foreground }]}>Rename</Text>
          </Pressable>
          <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
          <Pressable style={styles.menuItem} onPress={() => { setMenuOpen(false); onShare(file); }}>
            <Feather name="share" size={15} color={colors.foreground} />
            <Text style={[styles.menuText, { color: colors.foreground }]}>Share / Download</Text>
          </Pressable>
          <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
          <Pressable style={styles.menuItem} onPress={() => { setMenuOpen(false); onDelete(file); }}>
            <Feather name="trash-2" size={15} color={colors.destructive} />
            <Text style={[styles.menuText, { color: colors.destructive }]}>Delete</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function SwipeableFileCard(props: {
  file: UserFile;
  colors: ReturnType<typeof useColors>;
  selected: boolean;
  selecting: boolean;
  snippet?: string;
  onRename: (file: UserFile) => void;
  onDelete: (file: UserFile) => void;
  onShare: (file: UserFile) => void;
  onTagAdd: (file: UserFile) => void;
  onTagRemove: (file: UserFile, tag: string) => void;
  onSelect: (file: UserFile) => void;
}) {
  const { file, colors, selecting, onShare, onDelete } = props;
  const swipeRef = useRef<Swipeable>(null);

  if (selecting) return <FileCard {...props} />;

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable
        onPress={() => { swipeRef.current?.close(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onShare(file); }}
        style={[styles.swipeAction, { backgroundColor: "#3B82F6" }]}
      >
        <Feather name="share" size={18} color="#fff" />
        <Text style={styles.swipeActionText}>Share</Text>
      </Pressable>
      <Pressable
        onPress={() => { swipeRef.current?.close(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onDelete(file); }}
        style={[styles.swipeAction, { backgroundColor: colors.destructive }]}
      >
        <Feather name="trash-2" size={18} color="#fff" />
        <Text style={styles.swipeActionText}>Delete</Text>
      </Pressable>
    </View>
  );

  return (
    <Swipeable ref={swipeRef} renderRightActions={renderRightActions} rightThreshold={60} friction={2}>
      <FileCard {...props} />
    </Swipeable>
  );
}

function FolderPickerModal({
  visible,
  folders,
  onSelect,
  onCancel,
  colors,
}: {
  visible: boolean;
  folders: Folder[];
  onSelect: (folderId: number | null) => void;
  onCancel: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFillObject}>
      <Pressable style={styles.modalOverlay} onPress={onCancel} />
      <View style={[styles.folderModal, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.folderModalTitle, { color: colors.foreground }]}>Move to folder</Text>
        <Pressable style={styles.folderRow} onPress={() => onSelect(null)}>
          <Feather name="inbox" size={16} color={colors.mutedForeground} />
          <Text style={[styles.folderName, { color: colors.foreground }]}>No folder (remove)</Text>
        </Pressable>
        <View style={[styles.folderDivider, { backgroundColor: colors.border }]} />
        {folders.map((f) => (
          <Pressable key={f.id} style={styles.folderRow} onPress={() => onSelect(f.id)}>
            <Feather name="folder" size={16} color={f.color ?? colors.primary} />
            <Text style={[styles.folderName, { color: colors.foreground }]}>{f.name}</Text>
            <Text style={[styles.folderCount, { color: colors.mutedForeground }]}>{f.fileCount}</Text>
          </Pressable>
        ))}
        <Pressable style={[styles.folderCancelBtn, { borderColor: colors.border }]} onPress={onCancel}>
          <Text style={[styles.folderCancelText, { color: colors.mutedForeground }]}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

function BulkActionBar({
  count,
  colors,
  onDelete,
  onDownload,
  onTag,
  onMove,
  onCancel,
  insets,
}: {
  count: number;
  colors: ReturnType<typeof useColors>;
  onDelete: () => void;
  onDownload: () => void;
  onTag: () => void;
  onMove: () => void;
  onCancel: () => void;
  insets: { bottom: number };
}) {
  const slideAnim = useRef(new Animated.Value(120)).current;
  useEffect(() => {
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }).start();
  }, []);
  const bottom = Platform.OS === "web" ? 84 : insets.bottom + 62;

  return (
    <Animated.View
      style={[
        styles.bulkBar,
        { bottom, backgroundColor: colors.card, borderColor: colors.border, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <Text style={[styles.bulkCount, { color: colors.foreground }]}>{count} selected</Text>
      <View style={[styles.bulkActions, { flexDirection: RTL ? "row-reverse" : "row" }]}>
        <Pressable
          onPress={onDownload}
          style={({ pressed }) => [styles.bulkIconBtn, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name="download" size={16} color={colors.foreground} />
        </Pressable>
        <Pressable
          onPress={onTag}
          style={({ pressed }) => [styles.bulkIconBtn, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name="tag" size={16} color={colors.foreground} />
        </Pressable>
        <Pressable
          onPress={onMove}
          style={({ pressed }) => [styles.bulkIconBtn, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name="folder" size={16} color={colors.foreground} />
        </Pressable>
        <Pressable
          onPress={onDelete}
          style={({ pressed }) => [
            styles.bulkBtn,
            { backgroundColor: colors.destructive, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Feather name="trash-2" size={15} color="#fff" />
          <Text style={styles.bulkBtnText}>Delete</Text>
        </Pressable>
        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [styles.bulkCancelBtn, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name="x" size={16} color={colors.foreground} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

export default function FilesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [bulkTagModal, setBulkTagModal] = useState(false);
  const [bulkTagValue, setBulkTagValue] = useState<string[]>([""]);
  const selecting = selectedIds.size > 0;

  const { data: files, isLoading, isError, refetch } = useListFiles();
  const { data: folders } = useListFolders();
  const searchParams = { q: debouncedQuery.trim().length >= 1 ? debouncedQuery : ".", limit: 50 };
  const { data: searchData, isFetching: searchFetching } = useSearchFiles(searchParams, {
    query: {
      enabled: debouncedQuery.trim().length >= 1,
      queryKey: getSearchFilesQueryKey(searchParams),
    },
  });
  const deleteMutation = useDeleteFile();
  const updateMutation = useUpdateFile();

  const [renameModal, setRenameModal] = useState<RenameModalState>({ visible: false, file: null, values: [""] });
  const [tagModal, setTagModal] = useState<TagModalState>({ visible: false, file: null, values: [""] });
  const [sharing, setSharing] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 50 : insets.bottom + 50;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const isSearchMode = debouncedQuery.trim().length >= 1;

  const displayFiles = useMemo<UserFile[]>(() => {
    if (isSearchMode && searchData) return searchData.hits.map((h) => h.file);
    return files ?? [];
  }, [isSearchMode, searchData, files]);

  const snippetMap = useMemo<Record<number, string>>(() => {
    if (!isSearchMode || !searchData) return {};
    return Object.fromEntries(searchData.hits.map((h) => [h.file.id, h.snippet]));
  }, [isSearchMode, searchData]);

  const handleSelect = useCallback((file: UserFile) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(file.id)) next.delete(file.id);
      else next.add(file.id);
      return next;
    });
  }, []);

  const handleCancelSelect = useCallback(() => setSelectedIds(new Set()), []);

  const handleBulkDelete = useCallback(() => {
    const count = selectedIds.size;
    Alert.alert("Delete files", `Delete ${count} selected ${count === 1 ? "file" : "files"}? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBulkDeleting(true);
          const results = await Promise.allSettled(
            Array.from(selectedIds).map((id) => deleteMutation.mutateAsync({ id })),
          );
          const failed = results.filter((r) => r.status === "rejected").length;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          queryClient.invalidateQueries({ queryKey: ["/api/files"] });
          setSelectedIds(new Set());
          setBulkDeleting(false);
          if (failed > 0) Alert.alert("Partial failure", `${failed} file(s) could not be deleted.`);
        },
      },
    ]);
  }, [selectedIds, deleteMutation, queryClient]);

  const handleBulkDownload = useCallback(async () => {
    if (!domain) { Alert.alert("Error", "Domain not configured"); return; }
    if (selectedIds.size > 3) { Alert.alert("Limit", "Download up to 3 files at a time."); return; }
    setBulkBusy(true);
    const filesToShare = displayFiles.filter((f) => selectedIds.has(f.id));
    try {
      for (const file of filesToShare) {
        const url = `https://${domain}/api/files/${file.id}/download`;
        const fileName = file.displayName ?? file.originalName;
        const response = await fetch(url, { credentials: "include" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await response.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
        const localUri = `${FileSystem.cacheDirectory ?? ""}${safeFileName}`;
        await FileSystem.writeAsStringAsync(localUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(localUri, { mimeType: file.mimeType ?? "application/octet-stream", dialogTitle: `Share ${fileName}`, UTI: file.mimeType ?? "public.data" });
        }
      }
      setSelectedIds(new Set());
    } catch (error: unknown) {
      Alert.alert("Download failed", getErrorMessage(error, "Could not download files"));
    } finally {
      setBulkBusy(false);
    }
  }, [selectedIds, displayFiles, domain]);

  const handleBulkTag = useCallback(async () => {
    const tag = bulkTagValue[0]?.trim().toLowerCase();
    if (!tag) return;
    setBulkTagModal(false);
    setBulkBusy(true);
    try {
      const filesToTag = displayFiles.filter((f) => selectedIds.has(f.id));
      await Promise.all(
        filesToTag.map((f) => {
          const updated = f.tags.includes(tag) ? f.tags : [...f.tags, tag];
          return updateMutation.mutateAsync({ id: f.id, data: { tags: updated } });
        }),
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      setSelectedIds(new Set());
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Could not tag files"));
    } finally {
      setBulkBusy(false);
      setBulkTagValue([""]);
    }
  }, [bulkTagValue, selectedIds, displayFiles, updateMutation, queryClient]);

  const handleBulkMove = useCallback(async (folderId: number | null) => {
    setShowFolderPicker(false);
    setBulkBusy(true);
    try {
      const filesToMove = displayFiles.filter((f) => selectedIds.has(f.id));
      await Promise.all(
        filesToMove.map((f) => updateMutation.mutateAsync({ id: f.id, data: { folderId } })),
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      setSelectedIds(new Set());
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Could not move files"));
    } finally {
      setBulkBusy(false);
    }
  }, [selectedIds, displayFiles, updateMutation, queryClient]);

  const handleRename = (file: UserFile) => {
    setRenameModal({ visible: true, file, values: [file.displayName ?? file.originalName] });
  };

  const confirmRename = async () => {
    const { file, values } = renameModal;
    if (!file || !values[0]?.trim()) return;
    setRenameModal((s) => ({ ...s, visible: false }));
    try {
      await updateMutation.mutateAsync({ id: file.id, data: { displayName: values[0].trim() } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Could not rename file"));
    }
  };

  const handleTagAdd = (file: UserFile) => { setTagModal({ visible: true, file, values: [""] }); };

  const confirmTagAdd = async () => {
    const { file, values } = tagModal;
    if (!file || !values[0]?.trim()) return;
    setTagModal((s) => ({ ...s, visible: false }));
    const newTag = values[0].trim().toLowerCase();
    if (file.tags.includes(newTag)) return;
    try {
      await updateMutation.mutateAsync({ id: file.id, data: { tags: [...file.tags, newTag] } });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Could not add tag"));
    }
  };

  const handleTagRemove = async (file: UserFile, tag: string) => {
    try {
      await updateMutation.mutateAsync({ id: file.id, data: { tags: file.tags.filter((t) => t !== tag) } });
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    } catch (error: unknown) {
      Alert.alert("Error", getErrorMessage(error, "Could not remove tag"));
    }
  };

  const handleDelete = (file: UserFile) => {
    Alert.alert("Delete file", `Delete "${file.displayName ?? file.originalName}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteMutation.mutateAsync({ id: file.id });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            queryClient.invalidateQueries({ queryKey: ["/api/files"] });
          } catch (error: unknown) {
            Alert.alert("Error", getErrorMessage(error, "Could not delete file"));
          }
        },
      },
    ]);
  };

  const handleShare = async (file: UserFile) => {
    if (!domain) { Alert.alert("Error", "Domain not configured"); return; }
    setSharing(true);
    try {
      const url = `https://${domain}/api/files/${file.id}/download`;
      const fileName = file.displayName ?? file.originalName;
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const localUri = `${FileSystem.cacheDirectory ?? ""}${safeFileName}`;
      await FileSystem.writeAsStringAsync(localUri, base64, { encoding: FileSystem.EncodingType.Base64 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(localUri, { mimeType: file.mimeType ?? "application/octet-stream", dialogTitle: `Share ${fileName}`, UTI: file.mimeType ?? "public.data" });
      } else {
        Alert.alert("Not available", "Sharing is not available on this device");
      }
    } catch (error: unknown) {
      Alert.alert("Download failed", getErrorMessage(error, "Could not download file"));
    } finally {
      setSharing(false);
    }
  };

  const isSearchLoading = isSearchMode && searchFetching;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <View style={[styles.headerTop, { flexDirection: RTL ? "row-reverse" : "row" }]}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Files</Text>
            <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
              {selecting
                ? `${selectedIds.size} selected`
                : `${displayFiles.length} ${displayFiles.length === 1 ? "file" : "files"}${isSearchMode ? " found" : ""}`}
            </Text>
          </View>
          {selecting ? (
            <Pressable
              onPress={() => {
                const allSelected = displayFiles.every((f) => selectedIds.has(f.id));
                setSelectedIds(allSelected ? new Set() : new Set(displayFiles.map((f) => f.id)));
              }}
              style={[styles.selectAllBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.selectAllText, { color: colors.primary }]}>
                {displayFiles.every((f) => selectedIds.has(f.id)) ? "Deselect all" : "Select all"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={[styles.searchRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="Search files…"
            placeholderTextColor={colors.mutedForeground}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCapitalize="none"
            autoCorrect={false}
            textAlign={RTL ? "right" : "left"}
          />
          {isSearchLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {(sharing || bulkBusy || bulkDeleting) && (
        <View style={[styles.sharingBanner, { backgroundColor: colors.primary }]}>
          <ActivityIndicator size="small" color="#fff" />
          <Text style={styles.sharingText}>
            {bulkDeleting ? "Deleting…" : "Working…"}
          </Text>
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : isError ? (
        <EmptyState
          icon="alert-circle"
          title="Failed to load files"
          subtitle="Check your connection and try again."
          action={
            <Pressable onPress={() => refetch()} style={[styles.retryBtn, { borderColor: colors.border }]}>
              <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
            </Pressable>
          }
        />
      ) : isSearchMode && displayFiles.length === 0 && !isSearchLoading ? (
        <EmptyState icon="search" title="No results" subtitle={`No files matched "${debouncedQuery}".`} />
      ) : !isSearchMode && displayFiles.length === 0 ? (
        <EmptyState icon="inbox" title="No files yet" subtitle="Upload files from the AI chat tab to see them here." />
      ) : (
        <FlatList
          data={displayFiles}
          keyExtractor={(f) => String(f.id)}
          renderItem={({ item }) => (
            <SwipeableFileCard
              file={item}
              colors={colors}
              selected={selectedIds.has(item.id)}
              selecting={selecting}
              snippet={snippetMap[item.id]}
              onRename={handleRename}
              onDelete={handleDelete}
              onShare={handleShare}
              onTagAdd={handleTagAdd}
              onTagRemove={handleTagRemove}
              onSelect={handleSelect}
            />
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: bottomPad + (selecting ? 80 : 0) }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            !isSearchMode ? (
              <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />
            ) : undefined
          }
        />
      )}

      {selecting && (
        <BulkActionBar
          count={selectedIds.size}
          colors={colors}
          onDelete={handleBulkDelete}
          onDownload={handleBulkDownload}
          onTag={() => { setBulkTagValue([""]); setBulkTagModal(true); }}
          onMove={() => setShowFolderPicker(true)}
          onCancel={handleCancelSelect}
          insets={insets}
        />
      )}

      <FolderPickerModal
        visible={showFolderPicker}
        folders={folders ?? []}
        onSelect={handleBulkMove}
        onCancel={() => setShowFolderPicker(false)}
        colors={colors}
      />

      <InputModal
        visible={bulkTagModal}
        title={`Tag ${selectedIds.size} file${selectedIds.size === 1 ? "" : "s"}`}
        fields={[{ label: "Tag name", placeholder: "e.g. invoice, contract", autoCapitalize: "none" }]}
        values={bulkTagValue}
        onChangeValues={setBulkTagValue}
        onConfirm={handleBulkTag}
        onCancel={() => setBulkTagModal(false)}
        confirmLabel="Apply"
      />

      <InputModal
        visible={renameModal.visible}
        title="Rename file"
        fields={[{ label: "Display name", placeholder: "Enter new name", autoCapitalize: "none" }]}
        values={renameModal.values}
        onChangeValues={(values) => setRenameModal((s) => ({ ...s, values }))}
        onConfirm={confirmRename}
        onCancel={() => setRenameModal((s) => ({ ...s, visible: false }))}
        confirmLabel="Rename"
      />

      <InputModal
        visible={tagModal.visible}
        title="Add tag"
        fields={[{ label: "Tag name", placeholder: "e.g. invoice, contract", autoCapitalize: "none" }]}
        values={tagModal.values}
        onChangeValues={(values) => setTagModal((s) => ({ ...s, values }))}
        onConfirm={confirmTagAdd}
        onCancel={() => setTagModal((s) => ({ ...s, visible: false }))}
        confirmLabel="Add"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  header: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  headerTop: { alignItems: "center", justifyContent: "space-between", paddingTop: 4 },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 1 },
  selectAllBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  selectAllText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  searchRow: {
    flexDirection: RTL ? "row-reverse" : "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", paddingVertical: 0 },
  sharingBanner: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 10 },
  sharingText: { color: "#fff", fontSize: 14, fontFamily: "Inter_500Medium" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 9, borderRadius: 20, borderWidth: 1, marginTop: 4 },
  retryText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  swipeActions: { flexDirection: "row", alignItems: "stretch", marginBottom: 10, borderRadius: 14, overflow: "hidden" },
  swipeAction: { width: 72, alignItems: "center", justifyContent: "center", gap: 4 },
  swipeActionText: { color: "#fff", fontSize: 11, fontFamily: "Inter_500Medium" },
  card: {
    flexDirection: RTL ? "row-reverse" : "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  iconWrap: { width: 42, height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  cardContent: { flex: 1, gap: 3 },
  cardName: { fontSize: 15, fontFamily: "Inter_500Medium" },
  cardMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  snippetText: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17, marginTop: 2 },
  tagsRow: { gap: 6, flexWrap: "wrap", marginTop: 4, alignItems: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  tagAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  tagAddText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  moreBtn: { paddingTop: 2 },
  menu: {
    position: "absolute",
    right: 12,
    top: 46,
    minWidth: 160,
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  menuText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  menuDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },
  bulkBar: {
    position: "absolute",
    left: 16,
    right: 16,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: RTL ? "row-reverse" : "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 12,
    gap: 8,
  },
  bulkCount: { fontSize: 13, fontFamily: "Inter_500Medium" },
  bulkActions: { gap: 6, alignItems: "center" },
  bulkIconBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  bulkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  bulkBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff" },
  bulkCancelBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  modalOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  folderModal: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 4,
    paddingBottom: 36,
  },
  folderModalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginBottom: 12 },
  folderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  folderDivider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  folderName: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  folderCount: { fontSize: 13, fontFamily: "Inter_400Regular" },
  folderCancelBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  folderCancelText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});
