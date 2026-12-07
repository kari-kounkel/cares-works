import React from 'react';
// Existing ownership notice retained; product name corrected at Kari’s direction.
const N={blue:'var(--fs-blue, #0080ff)',white:'#fff',muted:'var(--fs-muted, #556276)'};
export function SignatureFooter({product='FlowSuite Fleet'}) {
  return (
    <div style={{ textAlign: "center", padding: "40px 24px 32px" }}>
      <div style={{ display: "inline-block", padding: "10px 26px", background: `linear-gradient(135deg, ${N.blue}, #16a34a)`, borderRadius: 100, fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: "0.2em", color: N.white, fontWeight: 700, boxShadow: "0 6px 20px rgba(0,128,255,0.35)", marginBottom: 26 }}>
        BUILT FOR BUSINESS &nbsp;·&nbsp; BACKED BY CARES
      </div>
      <div style={{ maxWidth: 640, margin: "0 auto", fontFamily: "'DM Mono', monospace", fontSize: 10, letterSpacing: "0.06em", color: N.muted, lineHeight: 1.7 }}>
        {product} &mdash; proprietary software of Kari Hoglund Kounkel LLC &amp; CARES Consulting, Inc.<br />
        &copy; 2026. All rights reserved.
      </div>
    </div>
  );
}

