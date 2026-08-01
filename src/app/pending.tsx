import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";

import { Button, C, Card, FONT } from "@/theme/ui";
import {
  PendingUpload,
  flushPending,
  getPending,
  removePending,
  retryPending,
} from "@/lib/pipeline";

export default function Pending() {
  const [items, setItems] = useState<PendingUpload[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flushing, setFlushing] = useState(false);

  const load = useCallback(async () => {
    setItems(await getPending());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function retryAll() {
    setFlushing(true);
    try {
      const recovered = await flushPending();
      await load();
      Alert.alert(
        "Retry finished",
        recovered
          ? `${recovered} upload${recovered === 1 ? "" : "s"} secured.`
          : "Still can't reach the network — items remain queued."
      );
    } finally {
      setFlushing(false);
    }
  }

  async function retryOne(id: string) {
    setBusyId(id);
    try {
      const ok = await retryPending(id);
      await load();
      if (!ok) Alert.alert("Still queued", "Couldn't upload yet — try again when online.");
    } finally {
      setBusyId(null);
    }
  }

  function discard(item: PendingUpload) {
    Alert.alert(
      "Discard evidence?",
      `"${item.name}" hasn't been secured yet. Discarding removes it from the queue permanently.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: async () => {
            await removePending(item.id);
            await load();
          },
        },
      ]
    );
  }

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={s.c}
      data={items}
      keyExtractor={(i) => i.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={C.accent}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ListHeaderComponent={
        items.length ? (
          <Button
            label={flushing ? "Retrying…" : `Retry all (${items.length})`}
            onPress={retryAll}
            loading={flushing}
            style={{ marginBottom: 4 }}
          />
        ) : null
      }
      ListEmptyComponent={
        <Card style={{ marginTop: 40 }}>
          <Text style={s.empty}>
            Nothing queued. Evidence that can't reach the network is held here and
            uploaded automatically once you're back online.
          </Text>
        </Card>
      }
      renderItem={({ item }) => (
        <Card style={{ gap: 8 }}>
          <View style={s.rowBetween}>
            <Text style={s.name} numberOfLines={1}>
              {item.name}
            </Text>
            {item.reason ? (
              <View style={s.tag}>
                <Text style={s.tagText}>HIDDEN</Text>
              </View>
            ) : null}
          </View>
          <Text style={s.meta}>Queued {new Date(item.createdAt).toLocaleString()}</Text>
          <Text style={s.meta}>{item.mimeType}</Text>
          <View style={s.actions}>
            {busyId === item.id ? (
              <ActivityIndicator color={C.accent} style={{ flex: 1 }} />
            ) : (
              <Button
                label="Retry"
                onPress={() => retryOne(item.id)}
                style={{ flex: 1, height: 44 }}
              />
            )}
            <Button
              label="Discard"
              variant="danger"
              onPress={() => discard(item)}
              style={{ flex: 1, height: 44 }}
            />
          </View>
        </Card>
      )}
    />
  );
}

const s = StyleSheet.create({
  c: { padding: 20, gap: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: C.text, fontSize: 15, fontWeight: "700", flexShrink: 1, fontFamily: FONT.body },
  meta: { color: C.textDim, fontSize: 12, fontFamily: FONT.body },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  empty: { color: C.textDim, fontSize: 14, lineHeight: 20, textAlign: "center", fontFamily: FONT.body },
  tag: {
    backgroundColor: C.accentDim,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagText: { color: C.text, fontSize: 10, fontWeight: "800", fontFamily: FONT.body },
});
