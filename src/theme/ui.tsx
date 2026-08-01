import { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/**
 * Custos brand palette + type — ported from the dapp (src/app/globals.css,
 * tailwind.config.js). Dark background #0c1215, primary accent #0094FF, and the
 * signature blue→magenta gradient border used on pills and cards.
 */
export const C = {
  bg: "#0c1215",
  card: "#121212",
  cardBorder: "rgba(255,255,255,0.08)",
  text: "#EAF9FF",
  textDim: "#8E9A9A",
  accent: "#0094FF",
  accent2: "#19B1D2",
  accentDim: "#0E5C6E",
  danger: "#E5484D",
  success: "#30A46C",
  overlay: "rgba(0,0,0,0.6)",
  // Blue → magenta, the dapp's border-gradient / border-gradient2.
  gradient: ["#0094FF", "#a02294"] as const,
};

/** Bundled fonts (loaded in _layout.tsx). Onest for body, Londrina for brand. */
export const FONT = {
  body: "Onest",
  brand: "LondrinaOutline",
} as const;

/**
 * A rounded element with the dapp's 1px blue→magenta gradient border. Renders
 * the gradient as a thin outer layer and masks it with an inset surface.
 */
export function GradientBorder({
  children,
  radius = 999,
  style,
  fill = C.card,
  borderWidth = 1,
}: {
  children: ReactNode;
  radius?: number;
  style?: ViewStyle;
  fill?: string;
  borderWidth?: number;
}) {
  return (
    <LinearGradient
      colors={C.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[{ borderRadius: radius, padding: borderWidth }, style]}
    >
      <View style={{ borderRadius: radius - borderWidth, backgroundColor: fill, overflow: "hidden" }}>
        {children}
      </View>
    </LinearGradient>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "danger" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const color = variant === "ghost" ? C.text : "#02121A";

  // Ghost = gradient-bordered pill on the dark surface (matches the dapp).
  if (variant === "ghost") {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled || loading}
        style={({ pressed }) => [{ opacity: pressed || disabled ? 0.7 : 1 }, style]}
      >
        <GradientBorder radius={14}>
          <View style={[s.btn, { backgroundColor: "transparent" }]}>
            {loading ? (
              <ActivityIndicator color={color} />
            ) : (
              <Text style={[s.btnLabel, { color }]}>{label}</Text>
            )}
          </View>
        </GradientBorder>
      </Pressable>
    );
  }

  const bg = variant === "danger" ? C.danger : C.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: pressed || disabled ? 0.7 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[s.btnLabel, { color }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  gradient = true,
}: {
  children: ReactNode;
  style?: ViewStyle;
  gradient?: boolean;
}) {
  if (gradient) {
    return (
      <GradientBorder radius={16} borderWidth={1}>
        <View style={[s.cardInner, style]}>{children}</View>
      </GradientBorder>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

/** Brand wordmark in Londrina Outline. */
export function Brand({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.brand, style]}>{children}</Text>;
}

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.screen, style]}>{children}</View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, padding: 20 },
  card: {
    backgroundColor: C.card,
    borderColor: C.cardBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  cardInner: { backgroundColor: C.card, borderRadius: 15, padding: 16 },
  btn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  btnLabel: { fontSize: 16, fontWeight: "700", fontFamily: FONT.body },
  brand: {
    color: C.text,
    fontFamily: FONT.brand,
    fontSize: 40,
    letterSpacing: 2,
  },
});
