export const demos = {
  manager: "Ask Manager by voice where to change the terminal font size and follow the radar ping to the setting",
  "organize-tabs": "Ask Manager by voice to organize the open tabs, watch nine chats move into the groups Checkout, Docs and Storefront and read the reply",
  dictation: "Test the microphone in Voice settings, then lower the delay for holding Space and reset it",
  hosts: "Watch a saved host go from Offline through Connecting to Online in the sidebar host picker",
  "past-chat": "Ask Manager to find a past chat about checkout and open it in a pane beside Manager",
  "tab-groups": "Create the purple group Storefront in the vertical tab rail, then collapse and expand it below pinned Manager",
  vibe: "A glowing record spins against a night sky, then Vibe Mode ends and the workspace returns with a summary",
  cua: "Take control of an isolated desktop, finish a sum on its calculator and hand control back",
  split: "Drag the shipping tests tab to split the checkout chat and swap the two panes",
  "quick-terminal": "Run bun test in Quick Terminal, find three shipping checks and return to two side-by-side chats",
  timeline: "A checkout chat shows a subagent review overlapping two tests, with a crosshair to inspect timings",
  ports: "A terminal shows the test exit status as forward and reverse tunnels reconnect",
  upload: "Drop a CSV file into a remote terminal, get its quoted remote path and read the file",
  roam: "A test run in a remote terminal continues after the connection drops and comes back",
  microvm: "Set the limits of a microVM for a workspace, create it, run a task in it, then suspend and resume it",
  board: "Ask another agent about shipping on the workspace board, read the reply in its thread and pin the post",
  sweep: "Keep one idle workspace, snooze another and read the archive confirmation",
  schedules: "Inspect a recurring schedule and a heartbeat that returns to an existing agent",
  explorer: "Expand the source and test folders beside a checkout conversation",
  stroll: "Running agents walk the promenade while idle agents rest by the water",
  graph: "Follow agent activity through the Sortie operations room, Guild Hall and the UNIX 3D landscape",
  freeze: "Open the pause menu beside Multi-send, freeze and resume a chat, then suspend it to disk and resume again",
  sidebar: "Expand tool categories in the sidebar and open Tools & categories in Settings",
  "hive-text": "Switch a Hive run from the honeycomb to the Text outline and back",
  arena: "Ask two agents the same checkout question and watch a third judge their answers",
  spydr: "Launch a checkout review in Hive, follow four parallel tasks and approve the combined result",
  "spydr-timeline": "Open Hive, switch from Activity to the Execution timeline and right-click the Shipping task to see its menu",
  sortie: "Show live stats of a fleet, open a Libvirt machine to see its hardware and network, then find Open Sortie Manager",
  triage: "Investigate a crash, review the issue, request a fix and inspect the changes before opening a pull request",
  resources: "Check CPU and memory use, open Auto-optimize and inspect the log of scheduling decisions",
  reload: "Reload the daemon from a terminal and continue testing in the same shell",
  "frame-timing": "Hover over the frame counter for timing details, then open quick settings, select 360 FPS and toggle Motion",
  themes: "Switch a shipping conversation from Dark to Light, Aero, Liquid Glass, Windows 2000, XP Luna and Mac OS 9 Platinum",
  zen: "Enter Zen Mode as the panels slide away and the window turns to paper, then restore the full workspace",
};

export type Demo = keyof typeof demos;

/**
 * What goes on, waits or ends when an agent is paused. `pause` and `resume` are the names of the buttons in the app.
 * Each row holds the state before, during and after the pause. A state that starts with `-` has ended, one with `~` waits.
 */
export const pauses = {
  memory: {
    caption: "Everything waits in memory",
    pause: "Freeze in memory",
    resume: "Resume",
    rows: [
      ["Conversation", "Active", "~Waits", "Goes on"],
      ["Running commands", "Active", "~Wait", "Go on"],
      ["Computer", "On", "Stays on", "On"],
    ],
  },
  disk: {
    caption: "The conversation survives a restart",
    pause: "Suspend to disk",
    resume: "Resume from disk",
    rows: [
      ["Conversation", "Active", "~Saved", "Goes on"],
      ["Running commands", "Active", "-End", "-"],
      ["Computer", "On", "~Can restart", "On"],
    ],
  },
};

export type Pause = keyof typeof pauses;

/** The themes that visitors can try on, first the one shown at the start. The id is the `hexu-ui --theme` value. */
export const looks = [
  {
    id: "macos9",
    name: "Mac OS 9 Platinum",
    shot: "macos9",
    alt: "A shipping review in Mac OS 9 Platinum with a striped title bar and beveled panels",
    text: "A striped title bar, raised buttons and fine black borders give the whole workspace the Platinum look.",
  },
  {
    id: "vista-aero",
    name: "Windows Vista Aero",
    shot: "vista-aero",
    alt: "hexu in the Windows Vista Aero theme",
    text: "Dark sapphire glass over teal and emerald aurora ribbons, with diagonal streaks and a hard line of gloss across the controls.",
  },
  {
    id: "liquid-glass",
    name: "macOS Liquid Glass",
    shot: "liquid-glass",
    alt: "hexu in the macOS Liquid Glass theme",
    text: "Light frosted crystal over a soft, blurred glow, with iridescent rims and capsule-shaped controls.",
  },
  {
    id: "winxp",
    name: "Windows XP Luna",
    shot: "winxp",
    alt: "hexu in Windows XP Luna with an agent reviewing checkout totals",
    text: "Blue title bars, cream panels and a classic menu bar bring Luna to your workspace.",
  },
  {
    id: "win2k",
    name: "Windows 2000",
    shot: "windows-2000",
    alt: "hexu in the Windows 2000 theme with gray beveled controls and a blue title bar",
    text: `Beveled buttons, a menu bar, a status bar and square window controls, with icons from <a href="https://github.com/maci0/win2kcss">win2kcss</a>.`,
  },
  {
    id: "light",
    name: "Light",
    shot: "hero-light",
    alt: "hexu in the light theme with a conversation beside its diff",
    text: "White panels, light gray chrome and tinted diffs. Choose Auto to switch between Light and Dark with your system.",
  },
  {
    id: "dark",
    name: "Dark",
    shot: "hero-dark",
    alt: "hexu in the dark theme with a conversation beside its diff",
    text: "Near-black panels with the same layout and diff colors as Light.",
  },
];

/** The strips of the hero from left to right. Their screenshots show the same conversation at the same size. */
export const slices = [
  { id: "liquid-glass", short: "Glass" },
  { id: "dark", short: "Dark" },
  { id: "light", short: "Light" },
];

export const visualAskWidgets = [
  {
    id: "annotator",
    name: "Circle & Point",
    subtitle: "Screenshot & UI Annotator",
    summary: "Draw freehand circles, arrows, bounding boxes, and numbered pin callouts directly over a screenshot. Returns normalized [0.0..1.0] coordinates and pin notes.",
    sample: '{"boxes":1,"pins":[{"number":1,"note":"Tighten CTA padding"}]}',
  },
  {
    id: "nudger",
    name: "Layout Nudger",
    subtitle: "Direct Manipulation Tweaker",
    summary: "Drag card edges and padding handles in a live preview while synced sliders, numeric readouts, and accent swatches update in real time.",
    sample: '{"width":270,"padding":18,"cornerRadius":12,"accentTint":"#38BDF8"}',
  },
  {
    id: "tradeoff",
    name: "2D Tradeoff Pad",
    subtitle: "Nudge the Dot",
    summary: "Drag a crosshair puck across four customizable axes and optional anchors to communicate nuance between competing priorities.",
    sample: '{"x":0.69,"y":0.74}',
  },
  {
    id: "ab_picker",
    name: "Swipe Diff & Variants",
    subtitle: "Visual A/B Picker",
    summary: "Drag a vertical Before/After curtain, compare Side by Side, star 2–4 Variants with zoom controls, or click Annotate to hand off into Circle & Point.",
    sample: '{"selectedVariantId":"variant_b","mode":"swipe","zoom":1}',
  },
  {
    id: "sketchpad",
    name: "Flow Sketchpad",
    subtitle: "Drag Nodes & Wires",
    summary: "Rearrange rounded architecture nodes on a dot grid, connect curved arrows, attach sticky notes, cross out skipped steps, and undo edits.",
    sample: '{"nodes":4,"edges":3,"crossedOut":["cache"]}',
  },
  {
    id: "priority_board",
    name: "Priority Board",
    subtitle: "Now / Next / Skip",
    summary: "Drag task cards across and within customizable columns or reorder with keyboard arrow keys for fast, accessible triage.",
    sample: '{"columns":{"do_now":["fix_race","wire_tests"],"next":["glass_blur"]}}',
  },
  {
    id: "motion_curve",
    name: "Motion Curve",
    subtitle: "Feel the Easing",
    summary: "Sculpt cubic-bezier handles and duration with presets (Snappy, Spring, Gentle, Linear) and an automatic manual scrub fallback when Motion is off.",
    sample: '{"bezier":[0.2,0.9,0.25,1],"durationMs":2200}',
  },
] as const;

export const vibe = `<div class="vibe" data-mode="full" hidden>
  <div class="vibe-frame">
    <div class="disc">
      <video width="2304" height="1504" muted playsinline loop preload="none" poster="{{poster vibe-full}}" data-src="demos/vibe.webm" aria-label="A spinning record in Vibe Mode"></video>
      <button type="button" class="minimize" data-vibe="dock" aria-label="Minimize Vibe Mode"></button>
    </div>
    <div class="dock">
      {{frame vibe-dock | Vibe Mode minimized to the glowing orb in the footer | 800px}}
      <button type="button" class="orb" data-vibe="restore" aria-label="Restore Vibe Mode" aria-expanded="false"></button>
      <button type="button" class="orb-options" data-vibe="menu">Vibe options</button>
    </div>
    <div class="orb-menu">
      {{frame vibe-menu | The orb menu offers Restore and Exit Vibe Mode | 800px}}
      <button type="button" data-vibe="restore" aria-label="Restore Vibe Mode"></button>
      <button type="button" data-vibe="end" aria-label="Exit Vibe Mode"></button>
    </div>
    <div class="ended">{{frame vibe-end | Checkout conversation after ending Vibe Mode | 800px}}</div>
  </div>
  <button type="button" class="sound" aria-pressed="false">Sound off</button>
  <audio preload="none" loop src="assets/vibe.mp3"></audio>
</div>`;
