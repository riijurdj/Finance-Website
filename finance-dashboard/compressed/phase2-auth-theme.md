# compressed/phase2-auth-theme.md
Scope: Landing (`/`), Login, Register ONLY — every other page unchanged, deliberately (see checkpoint.md's Decisions section, corrected mid-session from a full site-wide plan)
Files: client/src/styles/authTheme.css (new, scoped `.auth-theme` token set + `.auth-glass`/`.auth-glow-btn` utilities + `auth-fade-in` keyframe), client/src/pages/{Landing,Login,Register}.jsx (rewritten to wrap in `.auth-theme`, inline-style token references)
Source: Updated Design.md (repo root) — dark values literal (bg #020814, accent #00F0FF), light values a symmetric derivation (crisp border+shadow vs. blur-halo), not from the old 16_ui_ux_design_system.md palette
Font: @fontsource/exo-2 (400/500/700), imported only inside authTheme.css — which only these 3 already-lazy-loaded route chunks import, so the font payload is zero-cost for every other page
Pattern reference: client/src/styles/chatWidget.css (same self-contained scoped-stylesheet pattern, same "don't touch the global tokens" discipline)
Gotcha: no new global Tailwind color/radius keys were added — arbitrary values (`rounded-[16px]`) and inline `style={{ color: 'rgb(var(--auth-accent))' }}` used instead, specifically to guarantee zero visual effect on any page outside these 3
