"use client"

import {
  Rocket, Target, CheckCheck,
  Eye, BarChart2, TrendingUp, Handshake,
  Crown, PenTool, Megaphone, LineChart,
  Sprout, ShieldCheck, Zap,
} from "lucide-react"

// ─── Shared CSS (injected once) ───────────────────────────────────────────────
const CSS = `
  @keyframes orbitGlowPulse {
    0%,100%{transform:translate(-50%,-50%) scale(1);opacity:.6}
    50%{transform:translate(-50%,-50%) scale(1.3);opacity:1}
  }
  @keyframes orbitArcSpin {
    from{transform:translate(-50%,-50%) rotate(0deg)}
    to{transform:translate(-50%,-50%) rotate(360deg)}
  }
  @keyframes orbitSparkle {
    0%,100%{opacity:0;transform:scale(.5)}
    50%{opacity:1;transform:scale(1.5)}
  }
  @keyframes orbitCenterPulse {
    0%,100%{transform:translate(-50%,-50%) scale(1);opacity:.5}
    50%{transform:translate(-50%,-50%) scale(1.4);opacity:0}
  }
  @keyframes orbitDashMove {
    from{stroke-dashoffset:0}
    to{stroke-dashoffset:-24}
  }

  /* ── Vision orbit (20 s) ── */
  @keyframes vOrbit  {0%{transform:rotate(0deg)   translateX(90px)}100%{transform:rotate(360deg)  translateX(90px)}}
  @keyframes vCounter{0%{transform:rotate(0deg)}                    100%{transform:rotate(-360deg)}}
  .v-i1{animation:vOrbit   20s linear infinite}
  .v-i2{animation:vOrbit   20s linear infinite -5s}
  .v-i3{animation:vOrbit   20s linear infinite -10s}
  .v-i4{animation:vOrbit   20s linear infinite -15s}
  .v-i1 .oc{animation:vCounter 20s linear infinite}
  .v-i2 .oc{animation:vCounter 20s linear infinite -5s}
  .v-i3 .oc{animation:vCounter 20s linear infinite -10s}
  .v-i4 .oc{animation:vCounter 20s linear infinite -15s}

  /* ── Mission orbit (22 s) ── */
  @keyframes mOrbit  {0%{transform:rotate(0deg)   translateX(90px)}100%{transform:rotate(360deg)  translateX(90px)}}
  @keyframes mCounter{0%{transform:rotate(0deg)}                    100%{transform:rotate(-360deg)}}
  .m-i1{animation:mOrbit   22s linear infinite}
  .m-i2{animation:mOrbit   22s linear infinite -5.5s}
  .m-i3{animation:mOrbit   22s linear infinite -11s}
  .m-i4{animation:mOrbit   22s linear infinite -16.5s}
  .m-i1 .oc{animation:mCounter 22s linear infinite}
  .m-i2 .oc{animation:mCounter 22s linear infinite -5.5s}
  .m-i3 .oc{animation:mCounter 22s linear infinite -11s}
  .m-i4 .oc{animation:mCounter 22s linear infinite -16.5s}

  /* ── Promise orbit (18 s) ── */
  @keyframes pOrbit  {0%{transform:rotate(0deg)   translateX(90px)}100%{transform:rotate(360deg)  translateX(90px)}}
  @keyframes pCounter{0%{transform:rotate(0deg)}                    100%{transform:rotate(-360deg)}}
  .p-i1{animation:pOrbit   18s linear infinite}
  .p-i2{animation:pOrbit   18s linear infinite -4.5s}
  .p-i3{animation:pOrbit   18s linear infinite -9s}
  .p-i4{animation:pOrbit   18s linear infinite -13.5s}
  .p-i1 .oc{animation:pCounter 18s linear infinite}
  .p-i2 .oc{animation:pCounter 18s linear infinite -4.5s}
  .p-i3 .oc{animation:pCounter 18s linear infinite -9s}
  .p-i4 .oc{animation:pCounter 18s linear infinite -13.5s}

  /* ── Widget wander drifts (each takes a different path) ── */
  @keyframes wander1 {
    0%  {transform:translate(0px,   0px)}
    12% {transform:translate(38px, -28px)}
    25% {transform:translate(52px,  18px)}
    38% {transform:translate(22px,  46px)}
    50% {transform:translate(-30px, 38px)}
    63% {transform:translate(-52px,  8px)}
    75% {transform:translate(-28px,-34px)}
    88% {transform:translate(14px, -48px)}
    100%{transform:translate(0px,   0px)}
  }
  @keyframes wander2 {
    0%  {transform:translate(0px,   0px)}
    10% {transform:translate(-44px,-22px)}
    22% {transform:translate(-60px, 16px)}
    36% {transform:translate(-20px, 50px)}
    50% {transform:translate( 36px, 44px)}
    65% {transform:translate( 58px,  4px)}
    78% {transform:translate( 32px,-40px)}
    90% {transform:translate(-12px,-52px)}
    100%{transform:translate(0px,   0px)}
  }
  @keyframes wander3 {
    0%  {transform:translate(0px,   0px)}
    15% {transform:translate(-24px,-44px)}
    28% {transform:translate( 30px,-56px)}
    42% {transform:translate( 56px,-10px)}
    55% {transform:translate( 40px, 42px)}
    68% {transform:translate(-10px, 52px)}
    82% {transform:translate(-50px, 20px)}
    92% {transform:translate(-36px,-30px)}
    100%{transform:translate(0px,   0px)}
  }
  .ow-wander1{animation:wander1 18s cubic-bezier(.45,.05,.55,.95) infinite}
  .ow-wander2{animation:wander2 24s cubic-bezier(.45,.05,.55,.95) infinite 3s}
  .ow-wander3{animation:wander3 20s cubic-bezier(.45,.05,.55,.95) infinite 7s}

  @media(prefers-reduced-motion:reduce){
    *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important}
  }
`

// ─── Arc ring helper ──────────────────────────────────────────────────────────
function Arc({ sz, clr1, clr2, dur, rev }: {
  sz: number; clr1: string; clr2: string; dur: number; rev?: boolean
}) {
  return (
    <div style={{
      position: "absolute", top: "50%", left: "50%",
      width: sz, height: sz,
      borderRadius: "50%",
      border: "2px solid transparent",
      borderTopColor: clr1, borderRightColor: clr2,
      animation: `orbitArcSpin ${dur}s linear infinite ${rev ? "reverse" : ""}`,
      transform: "translate(-50%,-50%)",
    }} />
  )
}

// ─── Sparkle particle helper ──────────────────────────────────────────────────
function Particle({ x, y, color, delay }: { x: string; y: string; color: string; delay: string }) {
  return (
    <div style={{
      position: "absolute", left: x, top: y,
      width: 4, height: 4, borderRadius: "50%",
      background: color, boxShadow: `0 0 8px ${color}`,
      animation: `orbitSparkle 2.5s ease-in-out infinite ${delay}`,
    }} />
  )
}

// ─── SVG connector lines helper ───────────────────────────────────────────────
function Connectors() {
  return (
    <svg style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
         viewBox="0 0 320 320">
      {[["160","160","160","30"],["160","160","290","160"],["160","160","160","290"],["160","160","30","160"]].map(([x1,y1,x2,y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
          stroke="rgba(236,72,153,0.1)" strokeWidth="1"
          strokeDasharray="6 6"
          style={{ animation: "orbitDashMove 2s linear infinite" }}
        />
      ))}
    </svg>
  )
}

// ─── Orbit item wrapper ───────────────────────────────────────────────────────
function OrbitItem({ cls, iconBg, iconColor, Icon, label }: {
  cls: string; iconBg: string; iconColor: string; Icon: React.ElementType; label: string
}) {
  return (
    <div className={cls} style={{ position: "absolute", top: "50%", left: "50%", width: 0, height: 0, zIndex: 5 }}>
      <div className="oc" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "8px 10px", whiteSpace: "nowrap", cursor: "default" }}>
        <div style={{ width: 26, height: 26, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: iconBg, color: iconColor, flexShrink: 0 }}>
          <Icon size={13} />
        </div>
        <span style={{ fontSize: "0.62rem", fontWeight: 700, color: "#E2E8F0", letterSpacing: "0.02em" }}>{label}</span>
      </div>
    </div>
  )
}

// ─── Center core helper ───────────────────────────────────────────────────────
function CenterCore({ bg, border, glow, pulseColor, Icon, line1, line2 }: {
  bg: string; border: string; glow: string; pulseColor: string; Icon: React.ElementType; line1: string; line2?: string
}) {
  return (
    <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 10 }}>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        width: 90, height: 90,
        transform: "translate(-50%,-50%)", borderRadius: "50%",
        background: `radial-gradient(circle, ${pulseColor}, transparent)`,
        animation: "orbitCenterPulse 2s ease-in-out infinite",
      }} />
      <div style={{
        position: "relative", width: 80, height: 80,
        borderRadius: "50%", background: bg,
        border: `2px solid ${border}`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        color: "white",
        boxShadow: `0 0 30px ${glow}, 0 0 60px ${glow.replace("0.3", "0.1")}, inset 0 0 20px ${glow.replace("0.3", "0.1")}`,
        backdropFilter: "blur(10px)",
      }}>
        <Icon size={22} style={{ marginBottom: 4 }} />
        <p style={{ fontWeight: 700, fontSize: "0.8rem", lineHeight: 1, textAlign: "center", margin: 0 }}>{line1}</p>
        {line2 && <p style={{ fontWeight: 700, fontSize: "0.7rem", lineHeight: 1.1, margin: 0 }}>{line2}</p>}
      </div>
    </div>
  )
}

// ─── VISION widget ────────────────────────────────────────────────────────────
function VisionWidget() {
  return (
    <div style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
      <div style={{ position: "absolute", top: "50%", left: "50%", width: 200, height: 200, transform: "translate(-50%,-50%)", background: "radial-gradient(circle,rgba(168,85,247,0.18) 0%,transparent 70%)", borderRadius: "50%", animation: "orbitGlowPulse 3s ease-in-out infinite .5s" }} />
      <Arc sz={210} clr1="rgba(168,85,247,0.4)"  clr2="rgba(59,130,246,0.2)"  dur={8}  />
      <Arc sz={170} clr1="rgba(59,130,246,0.3)"  clr2="rgba(236,72,153,0.2)"  dur={12} rev />
      <Arc sz={130} clr1="rgba(236,72,153,0.25)" clr2="rgba(168,85,247,0.15)" dur={6}  />
      <Particle x="20%" y="15%" color="#A855F7" delay="0s"   />
      <Particle x="80%" y="25%" color="#EC4899" delay="1s"   />
      <Particle x="65%" y="85%" color="#3B82F6" delay="2s"   />
      <Particle x="15%" y="75%" color="#F97316" delay="0.5s" />
      <Particle x="50%" y="10%" color="#A855F7" delay="1.5s" />
      <CenterCore
        bg="linear-gradient(135deg,rgba(168,85,247,0.3),rgba(59,130,246,0.2))"
        border="rgba(168,85,247,0.5)" glow="rgba(168,85,247,0.3)" pulseColor="rgba(168,85,247,0.3)"
        Icon={Rocket} line1="Vision"
      />
      <OrbitItem cls="v-i1" iconBg="rgba(168,85,247,0.2)" iconColor="#A855F7" Icon={Eye}       label="Predictable" />
      <OrbitItem cls="v-i2" iconBg="rgba(236,72,153,0.2)" iconColor="#EC4899" Icon={BarChart2}  label="Measurable"  />
      <OrbitItem cls="v-i3" iconBg="rgba(249,115,22,0.2)" iconColor="#F97316" Icon={TrendingUp} label="Growth"      />
      <OrbitItem cls="v-i4" iconBg="rgba(59,130,246,0.2)" iconColor="#3B82F6" Icon={Handshake}  label="Trusted"     />
      <Connectors />
    </div>
  )
}

// ─── MISSION widget ───────────────────────────────────────────────────────────
function MissionWidget() {
  return (
    <div style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
      <div style={{ position: "absolute", top: "50%", left: "50%", width: 200, height: 200, transform: "translate(-50%,-50%)", background: "radial-gradient(circle,rgba(236,72,153,0.15) 0%,transparent 70%)", borderRadius: "50%", animation: "orbitGlowPulse 3s ease-in-out infinite" }} />
      <Arc sz={210} clr1="rgba(236,72,153,0.4)"  clr2="rgba(168,85,247,0.2)"  dur={8}  />
      <Arc sz={170} clr1="rgba(168,85,247,0.3)"  clr2="rgba(59,130,246,0.2)"  dur={12} rev />
      <Arc sz={130} clr1="rgba(59,130,246,0.25)" clr2="rgba(236,72,153,0.15)" dur={6}  />
      <Particle x="20%" y="18%" color="#EC4899" delay="0s"   />
      <Particle x="82%" y="28%" color="#A855F7" delay="0.8s" />
      <Particle x="70%" y="82%" color="#3B82F6" delay="1.6s" />
      <Particle x="12%" y="72%" color="#F97316" delay="0.4s" />
      <Particle x="50%" y="8%"  color="#EC4899" delay="1.2s" />
      <CenterCore
        bg="linear-gradient(135deg,rgba(236,72,153,0.3),rgba(168,85,247,0.3))"
        border="rgba(236,72,153,0.5)" glow="rgba(236,72,153,0.3)" pulseColor="rgba(236,72,153,0.3)"
        Icon={Target} line1="Mission"
      />
      <OrbitItem cls="m-i1" iconBg="rgba(168,85,247,0.2)" iconColor="#A855F7" Icon={Crown}    label="Strategy"   />
      <OrbitItem cls="m-i2" iconBg="rgba(236,72,153,0.2)" iconColor="#EC4899" Icon={PenTool}  label="Content"    />
      <OrbitItem cls="m-i3" iconBg="rgba(249,115,22,0.2)" iconColor="#F97316" Icon={Megaphone} label="Perf. Ads" />
      <OrbitItem cls="m-i4" iconBg="rgba(59,130,246,0.2)" iconColor="#3B82F6" Icon={LineChart} label="Sales Track"/>
      <Connectors />
    </div>
  )
}

// ─── BRAND PROMISE widget ─────────────────────────────────────────────────────
function PromiseWidget() {
  return (
    <div style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
      <div style={{ position: "absolute", top: "50%", left: "50%", width: 220, height: 220, transform: "translate(-50%,-50%)", background: "radial-gradient(circle,rgba(249,115,22,0.15) 0%,rgba(236,72,153,0.08) 40%,transparent 70%)", borderRadius: "50%", animation: "orbitGlowPulse 4s ease-in-out infinite" }} />
      <Arc sz={210} clr1="rgba(249,115,22,0.4)"  clr2="rgba(236,72,153,0.2)"  dur={8}  />
      <Arc sz={170} clr1="rgba(168,85,247,0.3)"  clr2="rgba(59,130,246,0.2)"  dur={12} rev />
      <Arc sz={130} clr1="rgba(59,130,246,0.25)" clr2="rgba(249,115,22,0.15)" dur={6}  />
      <Particle x="25%" y="20%" color="#F97316" delay="0s"   />
      <Particle x="75%" y="30%" color="#F97316" delay="1.2s" />
      <Particle x="60%" y="80%" color="#F97316" delay="0.6s" />
      <Particle x="30%" y="70%" color="#F97316" delay="1.8s" />
      <CenterCore
        bg="linear-gradient(135deg,rgba(249,115,22,0.25),rgba(236,72,153,0.2))"
        border="rgba(249,115,22,0.5)" glow="rgba(249,115,22,0.25)" pulseColor="rgba(249,115,22,0.25)"
        Icon={CheckCheck} line1="Brand" line2="Promise"
      />
      <OrbitItem cls="p-i1" iconBg="rgba(249,115,22,0.2)" iconColor="#F97316" Icon={Sprout}     label="Brand Growth" />
      <OrbitItem cls="p-i2" iconBg="rgba(168,85,247,0.2)" iconColor="#A855F7" Icon={Target}      label="Real Results" />
      <OrbitItem cls="p-i3" iconBg="rgba(236,72,153,0.2)" iconColor="#EC4899" Icon={ShieldCheck}  label="Reliability"  />
      <OrbitItem cls="p-i4" iconBg="rgba(59,130,246,0.2)" iconColor="#3B82F6" Icon={Zap}          label="Engine"       />
      <Connectors />
    </div>
  )
}

// ─── Widget with label ───────────────────────────────────────────────────────
function Labeled({ children, title, sub, color }: {
  children: React.ReactNode; title: string; sub: string; color: string
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      {children}
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", letterSpacing: "0.06em", textTransform: "uppercase", color }}>{title}</p>
        <p style={{ margin: "3px 0 0", fontSize: "0.67rem", color: "rgba(255,255,255,0.38)", letterSpacing: "0.05em" }}>{sub}</p>
      </div>
    </div>
  )
}

// ─── CSS injector (shared) ────────────────────────────────────────────────────
function InjectCSS() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />
}

// ─── Individual floating exports ──────────────────────────────────────────────
export function FloatingVision({ className = "ow-wander1" }: { className?: string }) {
  return (
    <>
      <InjectCSS />
      <div className={className}>
        <Labeled title="Vision" sub="Predictable · Measurable · Trusted" color="#A855F7">
          <VisionWidget />
        </Labeled>
      </div>
    </>
  )
}

export function FloatingMission({ className = "ow-wander2" }: { className?: string }) {
  return (
    <>
      <InjectCSS />
      <div className={className}>
        <Labeled title="Mission" sub="Strategy · Content · Performance" color="#EC4899">
          <MissionWidget />
        </Labeled>
      </div>
    </>
  )
}

export function FloatingPromise({ className = "ow-wander3" }: { className?: string }) {
  return (
    <>
      <InjectCSS />
      <div className={className}>
        <Labeled title="Brand Promise" sub="Growth · Results · Reliability" color="#F97316">
          <PromiseWidget />
        </Labeled>
      </div>
    </>
  )
}

// ─── PUBLIC EXPORT (original, grouped) ────────────────────────────────────────
export function OrbitWidgets() {
  return (
    <>
      <InjectCSS />
      <div
        style={{ fontFamily: "Inter, sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, width: "100%" }}
      >
        {/* Row: Vision + Mission side by side */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "center", gap: 24 }}>
          <div className="ow-wander1">
            <Labeled title="Vision" sub="Predictable · Measurable · Trusted" color="#A855F7">
              <VisionWidget />
            </Labeled>
          </div>
          <div className="ow-wander2">
            <Labeled title="Mission" sub="Strategy · Content · Performance" color="#EC4899">
              <MissionWidget />
            </Labeled>
          </div>
        </div>
        {/* Row: Brand Promise centred */}
        <div className="ow-wander3">
          <Labeled title="Brand Promise" sub="Growth · Results · Reliability" color="#F97316">
            <PromiseWidget />
          </Labeled>
        </div>
      </div>
    </>
  )
}
