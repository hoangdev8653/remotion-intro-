import React from "react";
import { SafeZoneWrapper } from "./SafeZoneWrapper";
import { ThemedIcon } from "../../components/IconLibrary";
import { getVariantIndex } from "../variantSelector";

export interface BaseLayoutProps {
  heroAsset?: React.ReactNode;
  secondaryAsset?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  themeStyles: any;
  customData?: any;
}

// ----------------------------------------------------
// Layout 01 — Hero Fullscreen
// ----------------------------------------------------
export const HeroFullscreenLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}
      
      {heroAsset && (
        <div style={{ flex: 1, width: "100%", margin: "16px 0", minHeight: 0, padding: "0 8px" }}>
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%", padding: "0 12px" }}>
        {title && <div style={{ marginBottom: 12 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85, fontSize: 32, lineHeight: 1.4 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 02 — Portrait Focus
// ----------------------------------------------------
export const PortraitFocusLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
  themeStyles,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {heroAsset && (
        <div
          style={{
            margin: "24px auto",
            width: 600,
            height: 640,
            borderRadius: 24,
            overflow: "hidden",
            border: `2.5px solid ${themeStyles?.primaryColor || themeStyles?.labelColor || "#ffcc00"}`,
            boxShadow: `0 20px 45px rgba(0, 0, 0, 0.5), 0 0 25px ${(themeStyles?.primaryColor || "#ffcc00")}33`,
          }}
        >
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%", padding: "0 12px" }}>
        {title && <div style={{ marginBottom: 12 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85, fontSize: 32, lineHeight: 1.4 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// ----------------------------------------------------
// Layout 03 — Timeline (4 Design Variants)
// ----------------------------------------------------
export const TimelineLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
  customData,
  themeStyles,
}) => {
  const events = customData?.events || [];
  const primaryColor = themeStyles?.primaryColor || themeStyles?.labelColor || "#ffcc00";
  const themeName = themeStyles?.name?.toLowerCase() || "patriotic";

  // Compute variant index (0: Vertical Line, 1: Floating Cards, 2: Zigzag Nodes, 3: Glassmorphism)
  const variantIndex = typeof customData?.variantIndex === "number"
    ? customData.variantIndex % 4
    : getVariantIndex(customData?.title || "timeline", 3, 4);

  return (
    <SafeZoneWrapper>
      <div>
        {badge && <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>{badge}</div>}
        {title && <div style={{ textAlign: "center", marginBottom: 24 }}>{title}</div>}
      </div>

      {/* VARIANT 0 — Vertical Progress Line (Classic) */}
      {variantIndex === 0 && (
        <div style={{ flex: 1, display: "flex", gap: 24, alignItems: "center", width: "100%" }}>
          <div style={{ flex: 1.2, display: "flex", flexDirection: "column", gap: 32, position: "relative", paddingLeft: 36 }}>
            <div
              style={{
                position: "absolute",
                left: 6,
                top: 10,
                bottom: 10,
                width: 3.5,
                background: `linear-gradient(to bottom, ${primaryColor}, transparent)`,
              }}
            />
            {events.map((ev: any, i: number) => (
              <div key={i} style={{ position: "relative" }}>
                <div
                  style={{
                    position: "absolute",
                    left: -38,
                    top: 6,
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    background: primaryColor,
                    border: "3px solid #000",
                    boxShadow: `0 0 12px ${primaryColor}aa`,
                  }}
                />
                <div style={{ fontSize: 32, fontWeight: 900, color: primaryColor, marginBottom: 6 }}>
                  {ev.time}
                </div>
                <div style={{ fontSize: 28, color: "#f4f4f5", lineHeight: 1.45 }}>
                  {ev.desc}
                </div>
              </div>
            ))}
          </div>
          {heroAsset && (
            <div style={{ flex: 0.8, height: 420, borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.12)" }}>
              {heroAsset}
            </div>
          )}
        </div>
      )}

      {/* VARIANT 1 — Floating Milestone Cards */}
      {variantIndex === 1 && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20, width: "100%", justifyContent: "center" }}>
          {events.map((ev: any, i: number) => (
            <div
              key={i}
              style={{
                background: "rgba(255, 255, 255, 0.04)",
                border: `1.5px solid ${primaryColor}44`,
                borderRadius: 16,
                padding: "20px 28px",
                display: "flex",
                alignItems: "center",
                gap: 24,
                boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
              }}
            >
              <div
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  background: `${primaryColor}22`,
                  color: primaryColor,
                  fontSize: 28,
                  fontWeight: 900,
                  whiteSpace: "nowrap",
                  border: `1px solid ${primaryColor}66`,
                }}
              >
                {ev.time}
              </div>
              <div style={{ fontSize: 26, color: "#ffffff", lineHeight: 1.4, flex: 1 }}>
                {ev.desc}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VARIANT 2 — Zigzag Flow Nodes */}
      {variantIndex === 2 && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 24, width: "100%", justifyContent: "center" }}>
          {events.map((ev: any, i: number) => (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: i % 2 === 0 ? "row" : "row-reverse",
                alignItems: "center",
                gap: 20,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: "50%",
                  background: primaryColor,
                  color: "#000",
                  fontSize: 24,
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: `0 0 20px ${primaryColor}88`,
                }}
              >
                0{i + 1}
              </div>
              <div
                style={{
                  flex: 1,
                  background: "rgba(10, 10, 15, 0.75)",
                  borderLeft: i % 2 === 0 ? `4px solid ${primaryColor}` : "none",
                  borderRight: i % 2 !== 0 ? `4px solid ${primaryColor}` : "none",
                  borderRadius: 12,
                  padding: "18px 24px",
                }}
              >
                <div style={{ fontSize: 28, fontWeight: 900, color: primaryColor, marginBottom: 4 }}>
                  {ev.time}
                </div>
                <div style={{ fontSize: 26, color: "#e4e4e7", lineHeight: 1.4 }}>
                  {ev.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VARIANT 3 — Glassmorphism Overlaid */}
      {variantIndex === 3 && (
        <div style={{ flex: 1, display: "flex", gap: 20, width: "100%", alignItems: "center" }}>
          {heroAsset && (
            <div style={{ flex: 1, height: 480, borderRadius: 20, overflow: "hidden", position: "relative" }}>
              {heroAsset}
            </div>
          )}
          <div
            style={{
              flex: 1.1,
              background: "rgba(0, 0, 0, 0.65)",
              backdropFilter: "blur(16px)",
              borderRadius: 20,
              border: `1px solid ${primaryColor}44`,
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            {events.map((ev: any, i: number) => (
              <div key={i}>
                <div style={{ fontSize: 26, fontWeight: 900, color: primaryColor }}>{ev.time}</div>
                <div style={{ fontSize: 24, color: "#e4e4e7", marginTop: 4, lineHeight: 1.35 }}>{ev.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ width: "100%", textAlign: "center", marginTop: 16 }}>
        {subtitle && <div style={{ opacity: 0.85, fontSize: 30 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 04 — Map Focus
// ----------------------------------------------------
export const MapFocusLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {heroAsset && (
        <div style={{ flex: 1.3, width: "100%", margin: "20px 0", minHeight: 0 }}>
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 05 — Split Story
// ----------------------------------------------------
export const SplitStoryLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  secondaryAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      <div style={{ flex: 1, display: "flex", gap: 20, margin: "25px 0", minHeight: 0 }}>
        <div style={{ flex: 1, height: "100%", borderRadius: 12, overflow: "hidden" }}>
          {heroAsset}
        </div>
        <div style={{ flex: 1, height: "100%", borderRadius: 12, overflow: "hidden" }}>
          {secondaryAsset}
        </div>
      </div>

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 06 — Document Focus
// ----------------------------------------------------
export const DocumentLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {heroAsset && (
        <div
          style={{
            flex: 1.1,
            width: "100%",
            margin: "25px 0",
            minHeight: 0,
            boxShadow: "0 20px 45px rgba(0,0,0,0.5)",
          }}
        >
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 07 — Statistic
// ----------------------------------------------------
export const StatisticLayout: React.FC<BaseLayoutProps> = ({
  title,
  subtitle,
  badge,
  customData,
  themeStyles,
}) => {
  const bigNumber = customData?.bigNumber || "100K+";
  const chartLabel = customData?.chartLabel || "Sự Kiện Lịch Sử";

  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          margin: "40px 0",
        }}
      >
        <div
          style={{
            fontFamily: "Montserrat, sans-serif",
            fontSize: 130,
            fontWeight: 900,
            color: themeStyles.highlightColor || "#ffcc00",
            textShadow: `0 0 25px ${(themeStyles.highlightColor || "#ffcc00")}55`,
            marginBottom: 10,
          }}
        >
          {bigNumber}
        </div>
        <div
          style={{
            fontSize: 32,
            fontWeight: "bold",
            color: "#a1a1aa",
            textAlign: "center",
            textTransform: "uppercase",
            letterSpacing: 2,
          }}
        >
          {chartLabel}
        </div>
      </div>

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 08 — Quote (4 Design Variants)
// ----------------------------------------------------
export const QuoteLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
  themeStyles,
  customData,
}) => {
  const quoteText = customData?.quoteText || (title ? (title as any).props?.text : "Một câu nói lịch sử vĩ đại.");
  const quoteAuthor = customData?.quoteAuthor || "Nhân vật";
  const primaryColor = themeStyles?.primaryColor || themeStyles?.labelColor || "#ffcc00";

  // Compute variant index (0: Center Portrait, 1: Big Kinetic, 2: Side Card Banner, 3: Vintage Parchment)
  const variantIndex = typeof customData?.variantIndex === "number"
    ? customData.variantIndex % 4
    : getVariantIndex(quoteText, 4, 4);

  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {/* VARIANT 0 — Portrait Center (Classic) */}
      {variantIndex === 0 && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            gap: 28,
            padding: "0 20px",
          }}
        >
          {heroAsset && (
            <div
              style={{
                width: 220,
                height: 220,
                borderRadius: 20,
                overflow: "hidden",
                border: `3px solid ${primaryColor}`,
                boxShadow: `0 15px 35px rgba(0,0,0,0.5), 0 0 20px ${primaryColor}44`,
              }}
            >
              {heroAsset}
            </div>
          )}

          <div style={{ position: "relative", textAlign: "center", maxWidth: "95%" }}>
            <span style={{ position: "absolute", left: -32, top: -24, fontSize: 90, opacity: 0.2, fontFamily: "serif", color: primaryColor }}>“</span>
            <div
              style={{
                fontFamily: themeStyles?.fontFamily || "serif",
                fontStyle: "italic",
                fontSize: 44,
                lineHeight: 1.45,
                color: "#ffffff",
                marginBottom: 16,
              }}
            >
              {quoteText}
            </div>
            <span style={{ position: "absolute", right: -32, bottom: -45, fontSize: 90, opacity: 0.2, fontFamily: "serif", color: primaryColor }}>”</span>
          </div>

          <div style={{ fontSize: 30, fontWeight: 900, color: primaryColor, letterSpacing: 1 }}>
            — {quoteAuthor}
          </div>
        </div>
      )}

      {/* VARIANT 1 — Big Kinetic Typography */}
      {variantIndex === 1 && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            padding: "0 10px",
            position: "relative",
          }}
        >
          {/* Giant background watermark quotes */}
          <div style={{ position: "absolute", fontSize: 240, opacity: 0.06, color: primaryColor, fontFamily: "serif", top: "10%" }}>“ ”</div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 900,
              textAlign: "center",
              lineHeight: 1.35,
              color: "#ffffff",
              textShadow: `0 0 30px ${primaryColor}33`,
              marginBottom: 30,
              fontFamily: themeStyles?.fontFamily || "sans-serif",
            }}
          >
            "{quoteText}"
          </div>
          <div style={{ padding: "10px 24px", borderRadius: 30, background: `${primaryColor}22`, border: `1.5px solid ${primaryColor}66`, color: primaryColor, fontSize: 28, fontWeight: 900 }}>
            {quoteAuthor}
          </div>
        </div>
      )}

      {/* VARIANT 2 — Side Card Banner */}
      {variantIndex === 2 && (
        <div style={{ flex: 1, display: "flex", gap: 24, alignItems: "center", width: "100%" }}>
          {heroAsset && (
            <div style={{ flex: 0.9, height: 420, borderRadius: 20, overflow: "hidden", border: `2px solid ${primaryColor}66` }}>
              {heroAsset}
            </div>
          )}
          <div
            style={{
              flex: 1.1,
              background: "rgba(255, 255, 255, 0.04)",
              border: `1.5px solid ${primaryColor}44`,
              borderRadius: 20,
              padding: "30px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            <div style={{ fontSize: 38, fontStyle: "italic", color: "#ffffff", lineHeight: 1.4 }}>
              "{quoteText}"
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: primaryColor }}>
              — {quoteAuthor}
            </div>
          </div>
        </div>
      )}

      {/* VARIANT 3 — Vintage Parchment Paper */}
      {variantIndex === 3 && (
        <div
          style={{
            flex: 1,
            margin: "20px 0",
            background: "linear-gradient(135deg, rgba(212, 175, 55, 0.08) 0%, rgba(20, 15, 10, 0.85) 100%)",
            border: `2px stroke ${primaryColor}`,
            borderStyle: "double",
            borderRadius: 16,
            padding: "36px 30px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            textAlign: "center",
            boxShadow: `inset 0 0 40px ${primaryColor}22, 0 15px 35px rgba(0,0,0,0.5)`,
          }}
        >
          <div style={{ fontSize: 24, letterSpacing: 4, color: primaryColor, textTransform: "uppercase", marginBottom: 20, fontWeight: 900 }}>
            ⚡ TRÍCH DẪN LỊCH SỬ ⚡
          </div>
          <div style={{ fontSize: 44, fontStyle: "italic", color: "#fefefe", lineHeight: 1.45, marginBottom: 24 }}>
            "{quoteText}"
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: primaryColor }}>
            — {quoteAuthor} —
          </div>
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%" }}>
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// Helper function to extract fields if passed as object
function customDataField(element: any, field: string): string | null {
  if (element && element.props && element.props.customData && element.props.customData[field]) {
    return element.props.customData[field];
  }
  if (element && element.props && element.props[field]) {
    return element.props[field];
  }
  return null;
}

// ----------------------------------------------------
// Layout 09 — Multi Asset
// ----------------------------------------------------
export const MultiAssetLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {heroAsset && (
        <div style={{ flex: 1.2, width: "100%", margin: "20px 0", minHeight: 0 }}>
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 10 — Geographic Journey
// ----------------------------------------------------
export const GeographicJourneyLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      {heroAsset && (
        <div style={{ flex: 1.2, width: "100%", margin: "20px 0", minHeight: 0 }}>
          {heroAsset}
        </div>
      )}

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 11 — Comparison
// ----------------------------------------------------
export const ComparisonLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  secondaryAsset,
  title,
  subtitle,
  badge,
}) => {
  return (
    <SafeZoneWrapper>
      {badge && <div style={{ display: "flex", justifyContent: "center" }}>{badge}</div>}

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 15, margin: "20px 0", minHeight: 0 }}>
        <div style={{ flex: 1, borderRadius: 12, overflow: "hidden", position: "relative" }}>
          <div style={{ position: "absolute", left: 15, top: 15, background: "rgba(0,0,0,0.6)", padding: "4px 12px", borderRadius: 4, fontSize: 18, color: "#fff", zIndex: 5 }}>TRƯỚC</div>
          {heroAsset}
        </div>
        <div style={{ flex: 1, borderRadius: 12, overflow: "hidden", position: "relative" }}>
          <div style={{ position: "absolute", left: 15, top: 15, background: "rgba(0,0,0,0.6)", padding: "4px 12px", borderRadius: 4, fontSize: 18, color: "#fff", zIndex: 5 }}>SAU</div>
          {secondaryAsset}
        </div>
      </div>

      <div style={{ textAlign: "center", width: "100%" }}>
        {title && <div style={{ marginBottom: 15 }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.85 }}>{subtitle}</div>}
      </div>
    </SafeZoneWrapper>
  );
};

// ----------------------------------------------------
// Layout 12 — Closing Scene (4 Interactive CTA Formats)
// ----------------------------------------------------
export const ClosingLayout: React.FC<BaseLayoutProps> = ({
  heroAsset,
  title,
  subtitle,
  themeStyles,
  customData,
}) => {
  const primaryColor = themeStyles?.primaryColor || themeStyles?.labelColor || "#ffcc00";
  const highlightColor = themeStyles?.highlightColor || "#ff5e62";
  const ctaLabel = customData?.ctaLabel || "Theo dõi ngay";

  // Compute CTA format (0: Bell Ringing 3D, 1: Interactive Profile Badge, 2: Neon Pulse, 3: Imperial Classic Seal)
  const ctaFormat = typeof customData?.ctaFormat === "number"
    ? customData.ctaFormat % 4
    : getVariantIndex(customData?.title || "outro", 5, 4);

  return (
    <SafeZoneWrapper>
      <div /> {/* Top Spacer */}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
          textAlign: "center",
          width: "100%",
          padding: "0 16px",
        }}
      >
        {heroAsset && (
          <div
            style={{
              width: 220,
              height: 220,
              borderRadius: 24,
              overflow: "hidden",
              border: `3px solid ${primaryColor}`,
              boxShadow: `0 15px 35px rgba(0, 0, 0, 0.5), 0 0 20px ${primaryColor}44`,
            }}
          >
            {heroAsset}
          </div>
        )}

        {title && <div style={{ width: "100%" }}>{title}</div>}
        {subtitle && <div style={{ opacity: 0.88, fontSize: 32, lineHeight: 1.45, width: "100%" }}>{subtitle}</div>}
      </div>

      {/* CTA FORMAT 0 — Bell Ringing 3D */}
      {ctaFormat === 0 && (
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: 20 }}>
          <div
            style={{
              padding: "18px 54px",
              borderRadius: 40,
              background: `linear-gradient(135deg, ${primaryColor}, ${highlightColor})`,
              fontSize: 30,
              fontWeight: 900,
              color: "#ffffff",
              boxShadow: `0 12px 30px ${primaryColor}66`,
              textTransform: "uppercase",
              letterSpacing: 2,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <span style={{ fontSize: 32 }}>🔔</span>
            {ctaLabel}
          </div>
        </div>
      )}

      {/* CTA FORMAT 1 — Interactive Profile Badge */}
      {ctaFormat === 1 && (
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: 20 }}>
          <div
            style={{
              padding: "16px 44px",
              borderRadius: 20,
              background: "rgba(255, 255, 255, 0.06)",
              border: `2px solid ${primaryColor}`,
              fontSize: 28,
              fontWeight: 900,
              color: primaryColor,
              display: "flex",
              alignItems: "center",
              gap: 16,
              boxShadow: `0 10px 30px ${primaryColor}33`,
            }}
          >
            <span style={{ padding: "6px 14px", borderRadius: 8, background: primaryColor, color: "#000", fontWeight: 900, fontSize: 24 }}>+ FOLLOW</span>
            <span>{ctaLabel}</span>
          </div>
        </div>
      )}

      {/* CTA FORMAT 2 — Neon Pulse Card */}
      {ctaFormat === 2 && (
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: 20 }}>
          <div
            style={{
              padding: "20px 56px",
              borderRadius: 16,
              background: "rgba(0, 0, 0, 0.8)",
              border: `2.5px solid ${highlightColor}`,
              fontSize: 30,
              fontWeight: 900,
              color: "#ffffff",
              boxShadow: `0 0 35px ${highlightColor}aa, inset 0 0 15px ${highlightColor}44`,
              textTransform: "uppercase",
              letterSpacing: 3,
            }}
          >
            ⚡ {ctaLabel} ⚡
          </div>
        </div>
      )}

      {/* CTA FORMAT 3 — Imperial Classic Seal */}
      {ctaFormat === 3 && (
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginTop: 20 }}>
          <div
            style={{
              padding: "18px 48px",
              borderRadius: 8,
              background: `linear-gradient(135deg, #e63946 0%, #8b0000 100%)`,
              border: `2px stroke ${primaryColor}`,
              fontSize: 28,
              fontWeight: 900,
              color: primaryColor,
              boxShadow: `0 10px 25px rgba(230, 57, 70, 0.5)`,
              textTransform: "uppercase",
              letterSpacing: 2,
            }}
          >
            📜 {ctaLabel}
          </div>
        </div>
      )}
    </SafeZoneWrapper>
  );
};
