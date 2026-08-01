import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";

import { Button, C, Card, FONT } from "@/theme/ui";
import { walletState } from "@/lib/walletState";
import {
  PendingUpload,
  getPending,
  removePending,
  retryPending,
} from "@/lib/pipeline";
import { getEvidence, EvidenceRecord } from "@/lib/evidence";
import { ipfsUrl } from "@/lib/config";
import { DEFAULT_CHAIN_KEY } from "@/lib/chains";

export default function Evidence() {
  const address = walletState.getAddress();
  const authenticated = !!address;
  const [records, setRecords] = useState<EvidenceRecord[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPending(await getPending());
      if (authenticated && address) {
        setRecords(
          await getEvidence({ chainKey: DEFAULT_CHAIN_KEY, userAddress: address })
        );
      } else {
        setRecords([]);
      }
    } catch (e: any) {
      setError(e?.message ?? "Couldn't read on-chain evidence.");
    } finally {
      setLoading(false);
    }
  }, [authenticated, address]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function retryOne(id: string) {
    setBusyId(id);
    try {
      await retryPending(id);
      await load();
    } finally {
      setBusyId(null);
    }
  }

  function discard(item: PendingUpload) {
    Alert.alert(
      "Discard evidence?",
      `"${item.name}" hasn't been secured yet. Discarding removes it permanently.`,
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
      data={records}
      keyExtractor={(r, i) => `${r.fileHash}-${r.timestamp}-${i}`}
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
        <View style={{ gap: 12 }}>
          {/* Pending drafts */}
          {pending.length > 0 && (
            <>
              <Text style={s.section}>Pending drafts · {pending.length}</Text>
              {pending.map((item) => (
                <Card key={item.id} style={{ gap: 8 }}>
                  <Text style={s.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={s.meta}>
                    Queued {new Date(item.createdAt).toLocaleString()}
                  </Text>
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
              ))}
            </>
          )}

          {/* My wallet header */}
          <View style={s.rowBetween}>
            <Text style={s.section}>My wallet · on-chain</Text>
            {authenticated && loading && <ActivityIndicator color={C.accent} />}
          </View>

          {!authenticated && (
            <Card style={{ gap: 8, alignItems: "flex-start" }}>
              <Text style={s.body}>
                Log in inside the main Custos app to view the evidence anchored to
                your wallet. Recordings you make while logged in are attributed to
                it; otherwise they go to the shared guest bucket.
              </Text>
            </Card>
          )}

          {error && <Text style={s.error}>{error}</Text>}
        </View>
      }
      ListEmptyComponent={
        authenticated && !loading ? (
          <Card style={{ marginTop: 8 }}>
            <Text style={s.empty}>
              No on-chain records for this wallet yet. Record evidence while
              connected and it will appear here with its IPFS hash.
            </Text>
          </Card>
        ) : null
      }
      renderItem={({ item }) => (
        <Card style={{ gap: 6 }}>
          <View style={s.rowBetween}>
            <Text style={s.name} numberOfLines={1}>
              Evidence
            </Text>
            {item.isGuest && (
              <View style={s.tag}>
                <Text style={s.tagText}>GUEST</Text>
              </View>
            )}
          </View>
          <Text style={s.meta}>{new Date(item.timestamp).toLocaleString()}</Text>
          <Text style={s.link} onPress={() => Linking.openURL(ipfsUrl(item.fileHash))}>
            IPFS: {item.fileHash.slice(0, 24)}…
          </Text>
        </Card>
      )}
    />
  );
}

const s = StyleSheet.create({
  c: { padding: 20, gap: 12 },
  section: { color: C.textDim, fontSize: 12, fontWeight: "800", letterSpacing: 1, fontFamily: FONT.body, textTransform: "uppercase" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: C.text, fontSize: 15, fontWeight: "700", flexShrink: 1, fontFamily: FONT.body },
  meta: { color: C.textDim, fontSize: 12, fontFamily: FONT.body },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20, fontFamily: FONT.body },
  link: { color: C.accent, fontSize: 13, fontFamily: FONT.body },
  error: { color: C.danger, fontSize: 13, fontFamily: FONT.body },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  empty: { color: C.textDim, fontSize: 14, lineHeight: 20, textAlign: "center", fontFamily: FONT.body },
  tag: { backgroundColor: C.accentDim, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  tagText: { color: C.text, fontSize: 10, fontWeight: "800", fontFamily: FONT.body },
});
